// Trusted offscreen context; raw bytes never pass through the Pinterest page.
const notionUploads = new Map();
async function uploadNotionVideo(m, task) {
  const base = "https://api.notion.com/v1/";
  const headers = { Authorization: "Bearer " + m.token, "Notion-Version": "2025-09-03" };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function api(path, body) {
    for (let attempt = 0; attempt < 4; attempt++) {
      await task.check();
      const form = body instanceof FormData;
      const r = await fetch(base + path, {
        method: body ? "POST" : "GET", credentials: "omit", redirect: "error",
        headers: { ...headers, ...(body && !form ? {"Content-Type":"application/json"} : {}) },
        body: form ? body : body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.any([task.abort.signal, AbortSignal.timeout(120000)])
      });
      if (r.status === 429 && attempt < 3) {
        await wait(Math.max(1, Number(r.headers.get("Retry-After")) || 2 ** attempt) * 1000);
        continue;
      }
      if (!r.ok) throw Error("Notion file upload rejected (HTTP " + r.status + "). Check file size and connection permissions.");
      return r.json();
    }
    throw Error("Notion upload rate limit");
  }
  const bot = await api("users/me");
  const max = Number(bot.bot?.workspace_limits?.max_file_upload_size_in_bytes) || 5 * 1024 * 1024;
  const video = await bestVideo(m.pin, m.tab, task, { mp4Only: true, maxBytes: max });
  await task.check();
  task.label = "Uploading MP4 · " + (video.data.length / 1048576).toFixed(1) + " MB";
  await task.report();
  const filename = "pinterest-" + m.pin.id + ".mp4";
  const blob = new Blob([video.data], { type: "video/mp4" });
  const chunk = 10 * 1024 * 1024;
  const multipart = blob.size > 20 * 1024 * 1024;
  const count = multipart ? Math.ceil(blob.size / chunk) : 1;
  if (count > 1000) throw Error("Video too large to upload");
  const created = await api("file_uploads", { mode: multipart ? "multi_part" : "single_part", filename, content_type: "video/mp4", ...(multipart ? {number_of_parts:count} : {}) });
  if (!/^[0-9a-f-]{36}$/i.test(created.id)) throw Error("Notion did not create an upload");
  let sent;
  for (let i = 0; i < count; i++) {
    const form = new FormData();
    form.append("file", multipart ? blob.slice(i * chunk, (i+1)*chunk, "video/mp4") : blob, filename);
    if (multipart) form.append("part_number", String(i+1));
    sent = await api("file_uploads/" + created.id + "/send", form);
    if (multipart) { task.label = "Uploading MP4 · part " + (i+1) + "/" + count; await task.report(); }
  }
  if (multipart) sent = await api("file_uploads/" + created.id + "/complete", {});
  if (sent?.status !== "uploaded") throw Error("Notion did not confirm the uploaded MP4");
  return created.id;
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  // Only messages from a trusted extension context; never a Pinterest content script.
  if (sender.id !== chrome.runtime.id || sender.tab) return;
  if (m.notionUploadControl) {
    const task = notionUploads.get(m.jobId);
    if (task) {
      if (m.notionUploadControl === "cancel") task.abort.abort();
      task.paused = m.notionUploadControl === "pause";
      if (!task.paused) task.wake?.();
    }
    reply(!!task);
    return;
  }
  if (!m.notionUpload) return;
  if (!/^(?:\d{1,32}|e1_[A-Za-z0-9_-]{20,200})$/.test(m.pin?.id || "") || notionUploads.has(m.jobId)) {
    reply({error:"Invalid or duplicate MP4 job"}); return;
  }
  const task = {
    abort: new AbortController(), paused:false, label:"Downloading MP4",
    async check() {
      if (this.paused && !this.abort.signal.aborted) await new Promise(r => this.wake = r);
      if (this.abort.signal.aborted) throw Error("Sync stopped");
    },
    report() {
      return chrome.runtime.sendMessage({ tab:m.tab, jobId:m.jobId, status:this.paused ? "Paused · " + this.label : this.label, paused:this.paused, completed:m.completed, total:m.total }).catch(()=>{});
    }
  };
  notionUploads.set(m.jobId, task);
  const timer = setInterval(()=>task.report(), 10000);
  uploadNotionVideo(m, task).then(id=>reply({id}), e=>reply({error:e.message})).finally(()=>{ clearInterval(timer); notionUploads.delete(m.jobId); });
  return true;
});
