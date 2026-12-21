// All authenticated requests stay in trusted extension contexts.
const NS = (() => {
  const base = "https://api.notion.com/v1/";
  const version = "2025-09-03";
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const boardName = (s) =>
    String(s || "Inbox")
      .trim()
      .replace(/\s*,\s*/g, " · ")
      .slice(0, 95) || "Inbox";
  const norm = (s) => boardName(s).toLowerCase();
  const text = (s, link) => ({
    type: "text",
    text: {
      content: String(s).slice(0, 1900),
      ...(link ? { link: { url: link } } : {}),
    },
  });
  const rich = (s) => ({ rich_text: [text(s)] });
  const plain = (p) =>
    p?.rich_text?.map((t) => t.plain_text || t.text?.content).join("") || "";
  const poster = (s) =>
    s?.match(/\/([a-f0-9]{32})\.\w+(?:\?|$)/i)?.[1].toLowerCase();
  const safeImage = (u) => {
    try {
      const x = new URL(u);
      if (
        x.protocol === "https:" &&
        x.hostname === "i.pinimg.com" &&
        !x.username &&
        !x.password &&
        !x.port &&
        x.href.length <= 1900
      )
        return x.href;
    } catch {}
  };
  const schema = {
    Name: "title",
    "Pin ID": "rich_text",
    Board: "select",
    "Pinterest Link": "url",
    "Image URL": "url",
    "Board ID": "rich_text",
    "RSS Board": "rich_text",
    Saved: "date",
    Description: "rich_text",
    Type: "select",
    "Video reference": "url",
    "Pinterest Widget": "url",
    "Post link added": "url",
  };
  function parseId(value) {
    const s = value.trim().split(/[?#]/)[0].replace(/\/$/, "");
    const id = s.match(
      /([0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12})$/i,
    )?.[1];
    if (!id)
      throw Error(
        "Paste the full Notion database or page link, or the 32-character ID.",
      );
    return id.replaceAll("-", "");
  }
  function checkSchema(source) {
    const props = source.properties || {};
    const missing = [
      "Name",
      "Pin ID",
      "Board",
      "Pinterest Link",
      "Image URL",
    ].filter((k) => props[k]?.type !== schema[k]);
    if (missing.length)
      throw Error(
        "Check the database property types for " +
          missing.join(", ") +
          ". You can also create a new Pins database.",
      );
    return source;
  }
  let next = 0;
  async function request(token, path, body, method = body ? "POST" : "GET") {
    const canRetry = !body || path.endsWith("/query");
    for (let attempt = 0; attempt < 4; attempt++) {
      const now = Date.now(),
        at = Math.max(now, next);
      next = at + 360;
      if (at > now) await pause(at - now);
      let r;
      try {
        r = await fetch(base + path, {
          method,
          credentials: "omit",
          redirect: "error",
          headers: {
            "Notion-Version": version,
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(22000),
        });
      } catch {
        if (canRetry && attempt < 2) continue;
        throw Error(
          "Notion connection interrupted. Recheck the database before retrying.",
        );
      }
      if (r.status === 429 || (r.status >= 500 && canRetry)) {
        if (attempt < 3) {
          await pause(
            Math.max(1, Number(r.headers.get("Retry-After")) || 2 ** attempt) *
              1000,
          );
          continue;
        }
      }
      if (!r.ok) {
        const msg =
          {
            401: "Notion rejected this connection secret. Reconnect in settings.",
            403: "Notion access denied. Check read and insert permissions.",
            404: "Notion could not find this destination. Add the connection to the database or parent page.",
            400: "Notion rejected the properties or link. Check the database schema.",
            429: "Notion is busy. Retry shortly.",
          }[r.status] ||
          "Notion returned HTTP " +
            r.status +
            ". Check the destination before retrying.";
        const e = Error(msg);
        e.status = r.status;
        throw e;
      }
      return await r.json();
    }
  }
  async function connect(token, link, mode) {
    if (!token || /\s/.test(token))
      throw Error("Enter your Notion connection secret.");
    const id = parseId(link);
    if (mode === "direct") {
      const page = await request(token, "pages/" + id);
      await request(token, "blocks/" + id + "/children?page_size=100");
      return { token, id: page.id, mode: "direct", name: "Single-page media", url: page.url || "" };
    }
    let source, db;
    if (mode === "new") {
      const properties = Object.fromEntries(
        Object.entries(schema).map(([k, v]) => [
          k,
          { [v]: v === "select" ? { options: [] } : {} },
        ]),
      );
      db = await request(token, "databases", {
        parent: { type: "page_id", page_id: id },
        title: [text("Pins")],
        initial_data_source: { properties },
      });
    } else {
      try {
        source = await request(token, "data_sources/" + id);
      } catch (e) {
        if (![400, 404].includes(e.status)) throw e;
        db = await request(token, "databases/" + id);
      }
    }
    if (db) {
      if (db.data_sources?.length !== 1)
        throw Error("Use a single data source ID from the database settings.");
      source = await request(token, "data_sources/" + db.data_sources[0].id);
    }
    checkSchema(source);
    await request(token, "data_sources/" + source.id + "/query", {
      page_size: 1,
    });
    return {
      token,
      id: source.id,
      name: source.title?.map((x) => x.plain_text).join("") || "Pins",
      url: db?.url || source.url || "",
    };
  }
  function card(s, pin, board, identity, uploadId) {
    const id = pin.id,
      link = "https://www.pinterest.com/pin/" + id + "/",
      widget = "https://assets.pinterest.com/ext/embed.html?id=" + id;
    const img = safeImage(pin.cover),
      description = pin.description?.trim(),
      title =
        pin.title?.trim() ||
        description?.slice(0, 130) ||
        (id.startsWith("e1_") ? board + " · " + id.slice(-7) : "Pin " + id);
    const props = {
      Name: { title: [text(title)] },
      Board: { select: { name: board } },
      "Pin ID": rich(id),
      "Pinterest Link": { url: link },
    };
    const add = (k, v) => {
      if (s.properties[k]?.type === schema[k]) props[k] = v;
    };
    if (img) props["Image URL"] = { url: img };
    if (identity.id) add("Board ID", rich(identity.id));
    add("RSS Board", rich(identity.alias || board));
    add("Saved", { date: { start: new Date().toISOString().slice(0, 10) } });
    if (description) add("Description", rich(description));
    add("Type", {
      select: {
        name: pin.video ? "Video" : pin.video === false ? "Image" : "Pin",
      },
    });
    if (pin.video) add("Video reference", { url: link });
    if (!pin.video && /^\d+$/.test(id)) add("Pinterest Widget", { url: widget });
    if (img && s.properties.Preview?.type === "files") {
      props.Preview = { files: [{ name: "Preview", type: "external", external: { url: img } }] };
    }
    add("Post link added", { url: link });
    const para = (val, u) => ({
      object: "block",
      type: "paragraph",
      paragraph: { rich_text: [text(val, u)] },
    });
    const children = [
      para(
        pin.video ? "Watch video on Pinterest" : "Open original Pinterest post",
        link,
      ),
    ];
    if (description && description !== title) children.push(para(description));
    if (pin.video) {
      if (!uploadId) throw Error("A confirmed MP4 upload is required");
      children.unshift({ object: "block", type: "video", video: { type: "file_upload", file_upload: { id: uploadId } } });
    } else if (/^\d+$/.test(id))
      children.push({ object: "block", type: "embed", embed: { url: widget } });
    return {
      parent: { type: "data_source_id", data_source_id: s.id },
      properties: props,
      children,
      ...(img ? { cover: { type: "external", external: { url: img } } } : {}),
    };
  }
  async function sync(
    config,
    batches,
    notify = () => {},
    check = async () => {},
    uploadVideo,
  ) {
    if (config.mode === "direct") return syncDirect(config, batches, notify, check, uploadVideo);
    const api = (path, body) => request(config.token, path, body);
    const s = checkSchema(await api("data_sources/" + config.id));
    const known = new Set(),
      aliases = new Map();
    const keys = (name, id, img) =>
      [id && "id:" + id, poster(img) && "image:" + poster(img)]
        .filter(Boolean)
        .map((k) => JSON.stringify([norm(name), k]));
    let cursor;
    do {
      await check();
      const page = await api("data_sources/" + config.id + "/query", {
        page_size: 100,
        ...(cursor ? { start_cursor: cursor } : {}),
      });
      for (const row of page.results) {
        const p = row.properties,
          b = p.Board?.select?.name;
        if (!b) continue;
        const identity = {
          name: b,
          id: plain(p["Board ID"]),
          alias: plain(p["RSS Board"]),
        };
        for (const n of [b, identity.alias].filter(Boolean)) {
          if (!aliases.has(norm(n)) || identity.id)
            aliases.set(norm(n), identity);
          const id =
            plain(p["Pin ID"]) ||
            p["Pinterest Link"]?.url?.match(
              /\/pin\/(\d+|e1_[A-Za-z0-9_-]{20,200})/,
            )?.[1];
          keys(n, id, p["Image URL"]?.url).forEach((k) => known.add(k));
        }
      }
      cursor = page.has_more ? page.next_cursor : null;
      if (page.has_more && !cursor)
        throw Error("Incomplete duplicate check. Retry sync.");
    } while (cursor);
    const stats = {
      added: 0,
      skipped: 0,
      errors: [],
      completed: 0,
      total: batches.reduce((n, x) => n + x.pins.length, 0),
    };
    for (const batch of batches) {
      const identity = aliases.get(norm(batch.board)) || {};
      const board = identity.name || boardName(batch.board);
      for (const pin of batch.pins) {
        await check();
        if (!/^(?:\d{1,32}|e1_[A-Za-z0-9_-]{20,200})$/.test(pin.id))
          throw Error("Invalid Pinterest pin ID.");
        const tags = keys(board, pin.id, safeImage(pin.cover));
        if (tags.some((t) => known.has(t))) stats.skipped++;
        else {
          try {
            let uploadId;
            if (pin.video) {
              try {
                if (!uploadVideo) throw Error("Open Pinterest and use manual sync for MP4 uploads");
                uploadId = await uploadVideo(pin);
                if (!uploadId) throw Error("MP4 upload not confirmed");
              } catch (e) {
                await check();
                stats.errors.push({ link: "https://www.pinterest.com/pin/" + pin.id + "/", message: e.message });
                stats.completed++;
                await notify(stats);
                continue;
              }
              await check();
            }
            const result = await api("pages", card(s, pin, board, identity, uploadId));
            if (!result?.id)
              throw Error("Notion did not confirm the new page.");
            tags.forEach((t) => known.add(t));
            stats.added++;
          } catch (e) {
            if (e.status !== 400)
              throw Error(e.message + " " + stats.added + " added so far.");
            stats.errors.push({
              link: "https://www.pinterest.com/pin/" + pin.id + "/",
              message: e.message,
            });
          }
        }
        stats.completed++;
        await notify(stats);
      }
    }
    return stats;
  }

  async function syncDirect(config, batches, notify, check, uploadVideo) {
    const api = (path, body, method) => request(config.token, path, body, method);
    const stats = {added:0, skipped:0, errors:[], completed:0, total:batches.reduce((n,b)=>n+b.pins.length,0)};
    const label = b => (b[b.type]?.rich_text || []).map(t=>t.plain_text || t.text?.content || "").join("").trim();
    const heading = b => /^heading_[123]$/.test(b.type);
    const toggle = b => b.type === "toggle" || (heading(b) && b[b.type]?.is_toggleable);
    const media = b => b.type === "image" || b.type === "video";
    const normalize = value => String(value || "").normalize("NFKC").replace(/^\s*◌\s*/, "").trim().replace(/\s+/g, " ").toLowerCase();
    const aliases = new Map([
      ["flimmaking ideas", "filmmaking ideas"],
      ["ai things", "randoms"],
      ["places to visit india", "places to visit — india"],
    ]);
    const key = value => aliases.get(normalize(value)) || normalize(value);
    const videoTitle = "Video Pinterest", videoKey = key(videoTitle);
    async function children(id) {
      const all = []; let cursor;
      do {
        await check();
        const result = await api("blocks/" + id + "/children?page_size=100" + (cursor ? "&start_cursor=" + encodeURIComponent(cursor) : ""));
        all.push(...result.results);
        cursor = result.has_more ? result.next_cursor : null;
        if (result.has_more && !cursor) throw Error("Incomplete Notion block list");
      } while (cursor);
      return all;
    }
    async function append(id, blocks, after) {
      // Notion-Version 2025-09-03 uses the legacy 'after' anchor for block insertion.
      const result = await api("blocks/" + id + "/children",
        {children:blocks, ...(after ? {after} : {})}, "PATCH");
      if (result.results?.length !== blocks.length || result.results.some(b=>!b.id))
        throw Error("Notion did not confirm all new blocks");
      return result.results;
    }
    const sections = new Map();
    async function scan(id) {
      const siblings = await children(id);
      for (let i = 0; i < siblings.length; i++) {
        const b = siblings[i];
        if (b.type === "column_list" || b.type === "column") {
          await scan(b.id);
        } else if ((heading(b) || toggle(b)) && label(b) &&
                   !(toggle(b) && ["archive", "read more"].includes(normalize(label(b))))) {
          const k = key(label(b));
          if (!sections.has(k)) sections.set(k, []);
          sections.get(k).push({block:b, parent:id, siblings, index:i, legacy:toggle(b)});
        }
      }
    }
    if (!stats.total) return stats;
    await scan(config.id);
    const states = new Map(), indexKey = "directMedia:" + config.id;
    const stored = (await chrome.storage.local.get(indexKey))[indexKey] || {};
    async function stateFor(section) {
      const id = section.block.id;
      if (states.has(id)) return states.get(id);
      const seen = new Set(), blocks = new Set();
      let current = id, after = id, count = 0;
      function remember(b) {
        blocks.add(b.id);
        const url = b[b.type]?.external?.url || b[b.type]?.file?.url || "";
        if (b.type === "image") {
          const tag = poster(url) || safeImage(url);
          if (tag) seen.add("image:" + tag);
        } else {
          const match = url.match(/pinterest-(\d{1,32}|e1_[A-Za-z0-9_-]{20,200})\.mp4(?:[?&#/]|$)/i);
          if (match) seen.add("pin:" + match[1]);
        }
      }
      if (section.legacy) {
        for (let depth = 0; ; depth++) {
          if (depth >= 100) throw Error("Too many Read more levels");
          const contents = await children(current);
          const items = contents.filter(media);
          items.forEach(remember);
          count = items.length;
          const more = contents.filter(b=>toggle(b) && label(b)==="Read more");
          if (more.length > 1) throw Error("Duplicate Read more dropdown");
          if (!more.length) break;
          current = more[0].id;
        }
      } else {
        // A plain heading owns only its immediately following vertical media run
        // for insertion. Do not move or write inside unrelated blocks or data sources.
        for (const b of section.siblings.slice(section.index + 1)) {
          if (!media(b)) break;
          remember(b); after = b.id;
        }
      }
      for (const [pin, id] of Object.entries(stored[section.block.id] || {})) if (blocks.has(id)) seen.add("pin:" + pin);
      const state = {seen, current, after, count};
      states.set(section.block.id,state);
      return state;
    }
    for (const batch of batches) for (const pin of batch.pins) {
      await check();
      try {
        if (!/^(?:\d{1,32}|e1_[A-Za-z0-9_-]{20,200})$/.test(pin.id)) throw Error("Invalid pin ID");
        let title = pin.video ? videoTitle : boardName(batch.board);
        if (!pin.video && key(title) === videoKey) title = "Video Pinterest Photos";
        const k = key(title), candidates = sections.get(k) || [];
        const exact = candidates.filter(s=>normalize(label(s.block)) === normalize(title));
        const matches = exact.length ? exact : candidates;
        if (matches.length > 1) throw Error("More than one category named " + title + ". Use a unique heading.");
        let section = matches[0], state = section ? await stateFor(section) : null;
        const img = safeImage(pin.cover);
        const imgTag = img && "image:" + (poster(img) || img);
        if (state && (state.seen.has("pin:"+pin.id) || (!pin.video && imgTag && state.seen.has(imgTag)))) stats.skipped++;
        else {
          let block;
          if (pin.video) {
            if (!uploadVideo) throw Error("Manual Pinterest sync is required for MP4");
            const uploadId = await uploadVideo(pin);
            if (!uploadId) throw Error("MP4 upload not confirmed");
            block = {object:"block",type:"video",video:{type:"file_upload",file_upload:{id:uploadId}}};
          } else {
            if (!img) throw Error("No compatible Pinterest image");
            block = {object:"block",type:"image",image:{type:"external",external:{url:img}}};
          }
          await check();
          let added;
          if (!section) {
            // Create the heading and its first successful media block together.
            const newHeading = {object:"block",type:"heading_3",heading_3:{rich_text:[text(title)],is_toggleable:false}};
            const [created, first] = await append(config.id,[newHeading,block]);
            section = {block:created, parent:config.id, legacy:false};
            state = {seen:new Set(), after:first.id};
            sections.set(k,[section]);
            states.set(created.id,state);
            added = first;
          } else if (section.legacy) {
            if (state.count >= 12) {
              // Keep the existing toggle layout, including its pagination.
              const [group] = await append(state.current,[{object:"block",type:"toggle",toggle:{rich_text:[text("Read more")]}}]);
              state.current = group.id; state.count = 0;
            }
            [added] = await append(state.current,[block]);
            state.count++;
          } else {
            [added] = await append(section.parent,[block],state.after);
            state.after = added.id;
          }
          state.seen.add("pin:"+pin.id);
          if (!pin.video && imgTag) state.seen.add(imgTag);
          (stored[section.block.id] ||= {})[pin.id] = added.id;
          stats.added++;
          await chrome.storage.local.set({[indexKey]:stored});
        }
      } catch (e) {
        await check();
        stats.errors.push({link:"https://www.pinterest.com/pin/"+pin.id+"/",message:e.message});
      }
      stats.completed++;
      await notify(stats);
    }
    return stats;
  }
  return { sync, connect, boardName, parseId, card, request };
})();
