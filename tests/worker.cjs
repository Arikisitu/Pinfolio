global.importScripts=()=>{};
const assert = require("node:assert/strict");
let click,
  message,
  inject = 0,
  connected = false,
  state,
  determine,
  filename;
global.chrome = {
  action: {
    onClicked: { addListener: (f) => (click = f) },
    setBadgeText: () => {},
  },
  tabs: {
    sendMessage: async () => {
      if (!connected) throw Error();
      return true;
    },
  },
  scripting: {
    executeScript: async () => {
      inject++;
      connected = true;
    },
  },
  runtime: {
    onMessage: { addListener: (f) => (message = f) },
    getURL: (x) => x,
  },
  downloads: {
    onDeterminingFilename: { addListener: (f) => (determine = f) },
    download: async ({ url, filename }) => {
      determine({ url }, (value) => assert.equal(value.filename, filename));
      return 7;
    },
    search: async () => [{ state, filename, error: "NETWORK_FAILED" }],
  },
};
require("../worker.js");
async function check() {
  await click({ id: 2 });
  await click({ id: 2 });
  assert.equal(inject, 1);
  connected = false;
  await click({ id: 2 });
  assert.equal(inject, 2);
  const save = () =>
    new Promise((reply) =>
      message({ filename: "x", url: "blob:x" }, { url: "engine.html" }, reply),
    );
  state = "complete";
  assert.equal(await save(), true);
  filename = "image.txt";
  const image = () =>
    new Promise((reply) =>
      message(
        { filename: "image.jpg", url: "blob:picture" },
        { url: "engine.html" },
        reply,
      ),
    );
  assert.deepEqual(await image(), { renamed: true });
  filename = "image.jpg";
  assert.equal(await image(), true);
  state = "interrupted";
  assert.equal((await save()).error, "NETWORK_FAILED");
  console.log("Worker reconnection and download state mocks passed");
}
check();
