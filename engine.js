async function get(url, pin = false, task) {
  const u = new URL(url);
  if (
    u.protocol !== "https:" ||
    !(pin ? /^(www|in)\.pinterest\.com$/ : /\.pinimg\.com$/).test(u.hostname)
  )
    throw Error("Unsupported source");
  let r;
  for (let attempt = 0; attempt < 2; attempt++) {
    await task?.check();
    try {
      r = await fetch(url, {
        credentials: "omit",
        redirect: "error",
        signal: task
          ? AbortSignal.any([task.abort.signal, AbortSignal.timeout(60000)])
          : AbortSignal.timeout(60000),
      });
      if (r.status < 500 || attempt) break;
    } catch (e) {
      if (attempt) throw e;
    }
    await new Promise((resolve) => setTimeout(resolve, 550));
  }
  if (!r.ok) throw Error("HTTP " + r.status + " • refresh the pin and retry");
  return r;
}
const bytes = async (u, task) =>
  new Uint8Array(await (await get(u, false, task)).arrayBuffer());
async function hls(url, depth = 0, task) {
  const s = await (await get(url, false, task)).text();
  if (
    depth > 3 ||
    !s.startsWith("#EXTM3U") ||
    /#EXT-X-(KEY|SESSION-KEY|BYTERANGE|DISCONTINUITY|MEDIA:.*TYPE=AUDIO)/.test(
      s,
    )
  )
    throw Error("Encrypted or unsupported HLS layout");
  const resolve = (p) => new URL(p.trim(), url).href;
  const variants = streams(s, url);
  if (variants.length) {
    let failure;
    for (const v of variants)
      try {
        return await hls(v.url, depth + 1, task);
      } catch (e) {
        failure = e;
      }
    throw failure;
  }
  if (!s.includes("#EXT-X-ENDLIST")) throw Error("Live HLS is unsupported");
  const init = s.match(/#EXT-X-MAP:URI="([^"]+)"/)?.[1];
  const parts = init ? [await bytes(resolve(init), task)] : [];
  const tx = new muxjs.mp4.Transmuxer();
  tx.on("data", (d) => {
    if (!parts.length) parts.push(d.initSegment);
    parts.push(d.data);
  });
  for (const line of s
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.startsWith("#"))) {
    const data = await bytes(resolve(line), task);
    if (init) parts.push(data);
    else {
      if (data[0] !== 71) throw Error("Unsupported HLS segment");
      tx.push(data);
      tx.flush();
    }
  }
  if (parts.length < 2) throw Error("No playable HLS segments");
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
function format(b) {
  const h = String.fromCharCode(...b.slice(0, 16));
  if (h.slice(4, 8) === "ftyp") {
    if (/avif|avis/.test(h)) return "avif";
    if (/heic|mif1/.test(h)) throw Error("Unsupported image encoding");
    return "mp4";
  }
  if (h.startsWith("\x1aE\xdf\xa3")) return "webm";
  if (h.startsWith("GIF8")) return "gif";
  if (h.startsWith("\xff\xd8")) return "jpg";
  if (h.startsWith("\x89PNG")) return "png";
  if (h.slice(8, 12) === "WEBP") return "webp";
  throw Error("Unrecognized media response");
}
const clean = (s) =>
  s
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .slice(0, 110)
    .replace(/^[. ]+|[. ]+$/g, "") || "Pins";
function streams(text, url) {
  return [...text.matchAll(/#EXT-X-STREAM-INF:(.*)\r?\n([^#\n]+)/g)]
    .map(([, attrs, path]) => {
      const [, w, h] = attrs.match(/RESOLUTION=(\d+)x(\d+)/) || [];
      return {
        url: new URL(path.trim(), url).href,
        width: +w || 0,
        height: +h || 0,
        rate: +(attrs.match(/BANDWIDTH=(\d+)/)?.[1] || 0),
        playlist: true,
      };
    })
    .sort(rank);
}
function pixels(v) {
  return v.width * (v.height || v.width) || 0;
}
function rank(a, b) {
  return pixels(b) - pixels(a) || (b.rate || 0) - (a.rate || 0);
}
async function measure(data, ext) {
  if (typeof document === "undefined") return null;
  const v = document.createElement("video"),
    url = URL.createObjectURL(new Blob([data], { type: "video/" + ext }));
  try {
    return await new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve(null), 7500);
      v.onloadedmetadata = () => {
        clearTimeout(timer);
        if (!v.videoWidth) return reject(Error("Missing video track"));
        resolve({ width: v.videoWidth, height: v.videoHeight });
      };
      v.onerror = () => {
        clearTimeout(timer);
        reject(Error("Browser cannot read this video"));
      };
      v.preload = "metadata";
      v.src = url;
    });
  } finally {
    v.removeAttribute("src");
    v.load();
    URL.revokeObjectURL(url);
  }
}
async function bestVideo(p, tab, task, { mp4Only = false, maxBytes = Infinity } = {}) {
  let error,
    best,
    hasSession = false;
  const candidates = new Map();
  function add(x) {
    if (!x?.url || !/^https:\/\/[\w.-]+\.pinimg\.com\//i.test(x.url)) return;
    if (!candidates.has(x.url) || pixels(x) > pixels(candidates.get(x.url)))
      candidates.set(x.url, x);
  }
  (p.sources || []).forEach(add);
  if (tab != null && p.id) {
    try {
      const session = await chrome.runtime.sendMessage({ tab, lookup: p.id });
      if (Array.isArray(session) && session.length) {
        hasSession = true;
        session.forEach(add);
      }
    } catch {}
  }
  const tried = new Set();
  async function compare() {
    const options = [];
    for (const x of candidates.values()) {
      if (tried.has(x.url)) continue;
      if (!/\.m3u8(\?|$)/i.test(x.url)) {
        options.push(x);
        continue;
      }
      try {
        const text = await (await get(x.url, false, task)).text();
        if (
          !text.startsWith("#EXTM3U") ||
          /#EXT-X-(KEY|SESSION-KEY|MEDIA:.*TYPE=AUDIO)/.test(text)
        )
          throw Error("Unsupported or protected stream");
        const variants = streams(text, x.url);
        options.push(
          ...(variants.length ? variants : [{ ...x, playlist: true }]),
        );
      } catch (e) {
        error = e;
      }
    }
    for (const x of options.sort(rank)) {
      if (tried.has(x.url)) continue;
      tried.add(x.url);
      try {
        const data = x.playlist
          ? await hls(x.url, 0, task)
          : await bytes(x.url, task);
        const ext = format(data);
        if (!["mp4", "webm"].includes(ext))
          throw Error("Source does not match requested media type");
        if (mp4Only && ext !== "mp4") throw Error("MP4 rendition unavailable");
        if (data.length > maxBytes) throw Error("Video exceeds the Notion workspace file-size limit");
        const dim = await measure(data, ext);
        if (mp4Only && !dim) throw Error("Could not verify playable MP4");
        const score = pixels(dim || x);
        if (
          !best ||
          score > best.score ||
          (score === best.score && data.length > best.data.length)
        ) {
          const base = new URL(x.url).pathname
            .split("/")
            .pop()
            .replace(/\.\w+$/, "");
          best = {
            data,
            score,
            name: clean(base || p.id) + "." + ext,
            resolution: dim ? dim.width + " × " + dim.height : "",
          };
        }
      } catch (e) {
        error = e;
      }
    }
  }
  if (hasSession) await compare();
  if (!best && p.id && typeof DOMParser !== "undefined") {
    try {
      const html = await (
        await get("https://www.pinterest.com/pin/" + p.id + "/", true, task)
      ).text();
      PFdetect(
        new DOMParser().parseFromString(html, "text/html"),
        p.id,
      ).sources.forEach(add);
    } catch (e) {
      error = e;
    }
  }
  if (!best) await compare();
  if (best) return best;
  throw error || Error("Video unavailable on this pin");
}
async function media(p, tab, task) {
  if (p.video) return bestVideo(p, tab, task);
  let error, best;
  const urls = new Set();
  const list = [...p.images].sort((a, b) => b.width - a.width);
  for (const { url } of list) {
    if (!/^https:\/\/[\w.-]+\.pinimg\.com\//i.test(url)) continue;
    urls.add(url.replace(/\.com\/\d+x[^/]*\//, ".com/originals/"));
  }
  for (const { url } of list) {
    if (/\.com\/\d+x[^/]*\//.test(url)) {
      urls.add(url.replace(/\.com\/\d+x[^/]*\//, ".com/1200x/"));
      urls.add(url.replace(/\.com\/\d+x[^/]*\//, ".com/736x/"));
    }
    urls.add(url);
  }
  for (const url of urls)
    try {
      const data = await bytes(url, task);
      const ext = format(data);
      if (!["jpg", "gif", "png", "webp", "avif"].includes(ext))
        throw Error("Image expected");
      const img = await createImageBitmap(new Blob([data]));
      const { width, height } = img;
      img.close();
      const area = width * height;
      if (!best || area > best.area) {
        const base = clean(
          new URL(url).pathname
            .split("/")
            .pop()
            .replace(/\.\w+$/, "") || p.id,
        );
        best = {
          area,
          data,
          resolution: width + " × " + height,
          name:
            (p.slide ? p.id + "-" + String(p.slide).padStart(2, "0") : base) +
            "." +
            ext,
        };
      }
      if (
        url.includes("/originals/") &&
        width >= Math.max(...list.map((o) => o.width || 0))
      )
        break;
    } catch (e) {
      error = e;
    }
  if (best) return best;
  throw error || Error("Image unavailable");
}
async function expand(pin, tab) {
  if (pin.video) return [pin];
  let slides = pin.slides || [];
  if (slides.length < 2 && tab != null) {
    try {
      const found = await chrome.runtime.sendMessage({
        tab,
        lookup: pin.id,
        gallery: true,
      });
      if (Array.isArray(found) && found.length > 1) slides = found;
    } catch {}
  }
  return slides.length > 1
    ? slides.map((images, i) => ({ ...pin, images, slide: i + 1 }))
    : [pin];
}
async function page(pdf, p, data) {
  if (data) {
    const bitmap = await createImageBitmap(new Blob([data]));
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const c = new OffscreenCanvas(
      Math.round(bitmap.width * scale),
      Math.round(bitmap.height * scale),
    );
    c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height);
    bitmap.close();
    const ratio = Math.min(520 / c.width, 720 / c.height);
    const jpeg = await c.convertToBlob({ type: "image/jpeg" });
    pdf.addImage(
      new Uint8Array(await jpeg.arrayBuffer()),
      "JPEG",
      (595 - c.width * ratio) / 2,
      36,
      c.width * ratio,
      c.height * ratio,
    );
  }
  pdf
    .setTextColor(14, 99, 77)
    .textWithLink(
      (p.video ? "Watch video   " : "Open pin   ") + p.link,
      36,
      795,
      { url: p.link },
    );
}
const jobs = new Map();
function manifests(board, pins) {
  const records = pins.map((p) => ({
    id: p.id,
    title: p.title || "",
    url: p.link,
    cover: p.images[0]?.url || "",
    video: p.video,
    videoSources: p.sources.map((s) => s.url),
  }));
  const cell = (x) => {
    let t = String(x ?? "");
    if (/^\s*[=+@-]/.test(t) || /^\d{15,}$/.test(t)) t = "'" + t;
    return '"' + t.replaceAll('"', '""') + '"';
  };
  const csv = [
    ["board", "pin_id", "title", "type", "pin_url", "cover_url", "video_urls"],
    ...records.map((p) => [
      board,
      p.id,
      p.title,
      p.video ? "video" : "photo",
      p.url,
      p.cover,
      p.videoSources.join(" "),
    ]),
  ]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
  return {
    "pins.json": fflate.strToU8(
      JSON.stringify({ board, pins: records }, null, 2),
    ),
    "pins.csv": fflate.strToU8("\ufeff" + csv),
  };
}
async function processJob({
  tab,
  job,
  pins,
  board,
  jobId = crypto.randomUUID(),
  include = false,
}) {
  const task = {
    jobId,
    tab,
    abort: new AbortController(),
    paused: false,
    completed: 0,
    label: "Preparing",
    async check() {
      if (this.paused && !this.abort.signal.aborted)
        await new Promise((resolve) => (this.wake = resolve));
      if (this.abort.signal.aborted) throw Error("USER_CANCELED");
    },
  };
  const report = (status, more = {}) => {
    if (status) task.label = status;
    return chrome.runtime.sendMessage({
      tab,
      jobId,
      status: task.paused && !more.done ? "Paused · " + task.label : task.label,
      paused: task.paused,
      total: pins.length,
      completed: task.completed,
      ...more,
    });
  };
  task.control = (command) => {
    if (command === "cancel") task.abort.abort();
    task.paused = command === "pause";
    if (!task.paused) task.wake?.();
    if (command !== "cancel") report();
  };
  jobs.set(jobId, task);
  const folder = "Pinfolio/" + clean(board) + "/";
  let recovered = 0;
  const recovery = Object.create(null);
  function pack(name, data) {
    recovered++;
    recovery[recovery[name] ? recovered + "-" + name : name] = data;
  }
  async function write(name, data) {
    await task.check();
    const type =
      {
        mp4: "video/mp4",
        webm: "video/webm",
        jpg: "image/jpeg",
        avif: "image/avif",
        gif: "image/gif",
        png: "image/png",
        webp: "image/webp",
        zip: "application/zip",
        pdf: "application/pdf",
        json: "application/json",
        csv: "text/csv",
      }[name.split(".").pop().toLowerCase()] || "application/octet-stream";
    if (recovered && type.startsWith("image/")) return pack(name, data);
    const url = URL.createObjectURL(new Blob([data], { type }));
    try {
      const result = await chrome.runtime.sendMessage({
        filename: folder + name,
        jobId,
        tab,
        url,
      });
      await task.check();
      if (result?.renamed && type.startsWith("image/")) {
        return pack(name, data);
      }
      if (result !== true)
        throw Error(result?.error || "Completion unconfirmed");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  // Build ZIP parts as Blobs to avoid retaining every raw file in the JS heap.
  const seen = new Set(),
    errors = [],
    names = new Set();
  let parts = [],
    archive,
    archiveBytes = 0,
    partNumber = 0;
  function append(name, data) {
    if (!archive)
      archive = new fflate.Zip((error, chunk) => {
        if (error) throw error;
        parts.push(new Blob([chunk]));
      });
    const file = new fflate.ZipPassThrough(clean(board) + "/" + name);
    archive.add(file);
    file.push(data, true);
    archiveBytes += data.byteLength;
    names.add(name);
  }
  async function flush(metadata, last) {
    if (!archive) return;
    for (const [name, data] of Object.entries(metadata)) append(name, data);
    archive.end();
    const suffix =
      last && !partNumber
        ? ""
        : "-part-" + String(partNumber + 1).padStart(2, "0");
    const zip = new Blob(parts, { type: "application/zip" });
    parts = [];
    archive = null;
    archiveBytes = 0;
    names.clear();
    await write(clean(board) + suffix + ".zip", zip);
    partNumber++;
  }
  let resolution = "",
    count = 0,
    skip = 0;
  const pdf = job === "PDF" ? new jspdf.jsPDF({ unit: "pt" }) : null;
  try {
    const metadata =
      include || job === "Metadata" ? manifests(board, pins) : {};
    if (job === "Metadata") {
      for (const [name, content] of Object.entries(metadata))
        await write(name, content);
      count = pins.length;
    } else {
      for (const [i, pin] of pins.entries()) {
        await task.check();
        task.completed = i;
        await report(
          (job === "ZIP"
            ? "Preparing ZIP"
            : job === "PDF"
              ? "Creating PDF"
              : "Downloading") +
            " · " +
            (i + 1) +
            " of " +
            pins.length,
        );

        const batch = await expand(pin, tab);
        for (const p of batch) {
          await task.check();
          if (p.slide) await report("Image " + p.slide + " of " + batch.length);
          try {
            let item = pdf && p.video ? null : await media(p, tab, task);
            await task.check();
            const hash = item
              ? String(
                  new Uint8Array(
                    await crypto.subtle.digest("SHA-256", item.data),
                  ),
                )
              : p.id;
            if (seen.has(hash)) {
              skip++;
              continue;
            }
            if (pdf) {
              if (count) pdf.addPage();
              try {
                let preview = item?.data;
                if (p.video && p.images.length) {
                  // PDF entries use a poster and a clickable link. Video downloads stay separate.
                  const poster = [...p.images].sort(
                    (a, b) => b.width - a.width,
                  )[0];
                  try {
                    const data = await bytes(poster.url, task);
                    if (
                      ["jpg", "png", "webp", "gif", "avif"].includes(
                        format(data),
                      )
                    )
                      preview = data;
                  } catch {}
                  await task.check();
                }
                await page(pdf, p, preview);
              } catch (e) {
                if (count) pdf.deletePage(count + 1);
                throw e;
              }
            } else if (job === "ZIP") {
              // Stay below classic ZIP entry and size boundaries, then continue.
              if (
                archive &&
                (names.size >= 60000 ||
                  archiveBytes + item.data.byteLength > 768 * 1024 * 1024)
              ) {
                try {
                  await flush(metadata, false);
                } catch (e) {
                  e.archiveError = true;
                  throw e;
                }
              }
              const name = names.has(item.name)
                ? p.id + "-" + item.name
                : item.name;
              append(name, item.data);
            } else await write(item.name, item.data);
            seen.add(hash);
            if (item?.resolution && pins.length === 1 && !p.slide)
              resolution = item.resolution;
            count++;
          } catch (e) {
            if (
              task.abort.signal.aborted ||
              /USER_CANCELED|Download cancelled/.test(e.message)
            )
              throw Error("USER_CANCELED");
            if (e.archiveError) throw e;
            errors.push({
              link: p.link,
              message: (p.slide ? "Slide " + p.slide + " · " : "") + e.message,
            });
          }
        }
      }
      await task.check();
      task.completed = pins.length;
      await report("Finishing download…");
      if (count && job === "ZIP") await flush(metadata, true);
      if (recovered)
        await write(
          clean(board) + "-images.zip",
          fflate.zipSync(recovery, { level: 0 }),
        );

      if (count && pdf)
        await write(clean(board) + ".pdf", pdf.output("arraybuffer"));
      if (count && job !== "ZIP")
        for (const [name, data] of Object.entries(metadata))
          await write(name, data);
    }
    await report(
      (job === "Metadata"
        ? "JSON and CSV saved"
        : count +
          " saved" +
          (count && job === "ZIP"
            ? partNumber > 1
              ? " in " + partNumber + " ZIP files"
              : " in one ZIP"
            : count && job === "PDF"
              ? " in one PDF"
              : "")) +
        (recovered
          ? " · Browser renamed an image. Extract the images ZIP."
          : "") +
        (resolution ? "  ·  " + resolution : "") +
        (skip
          ? "  ·  " + skip + (skip === 1 ? " duplicate" : " duplicates")
          : "") +
        (errors.length ? "  ·  " + errors.length + " unavailable" : ""),
      { done: true, errors },
    );
  } catch (e) {
    if (
      task.abort.signal.aborted ||
      /USER_CANCELED|Download cancelled/.test(e.message)
    ) {
      await report(
        "Download cancelled" +
          (job === "Save" && count ? " · " + count + " processed" : ""),
        { done: true, cancelled: true },
      );
      return;
    }
    await report(e.message, {
      done: true,
      errors: [{ link: pins[0].link, message: e.message }],
    });
  } finally {
    jobs.delete(jobId);
  }
}
chrome.runtime.onMessage.addListener((m, s, reply) => {
  if (m.engine && m.command) {
    const task = jobs.get(m.jobId);
    if (task?.tab === m.tab) task.control(m.command);
    reply(!!task);
    return;
  }
  if (m.engine) {
    reply(true);
    processJob(m);
  }
});
