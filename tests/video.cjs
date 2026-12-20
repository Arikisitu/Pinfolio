const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const data = fs.readFileSync(process.argv[2]);
let checked = false;
const chrome = {
  runtime: {
    onMessage: { addListener() {} },
    async sendMessage(m) {
      if (!m.filename) return console.log(m.status, m.errors);
      assert.match(m.filename, /\.mp4$/);
      const response = await fetch(m.url);
      assert.equal(response.headers.get("content-type"), "video/mp4");
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), data);
      checked = true;
      return true;
    },
  },
};
const ctx = {
  chrome,
  Blob,
  URL,
  crypto,
  AbortController,
  AbortSignal,
  Uint8Array,
  fetch: async () => new Response(data),
};
vm.runInNewContext(fs.readFileSync(__dirname + "/../engine.js", "utf8"), ctx);
ctx
  .processJob({
    job: "Save",
    board: "Test",
    pins: [
      { video: true, sources: [{ url: "https://v1.pinimg.com/test.mp4" }] },
    ],
  })
  .then(() => assert.ok(checked));
