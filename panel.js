(() => {
  if (globalThis.pinfolioLive) return;
  globalThis.pinfolioLive = true;
  document.getElementById("pinfolio-root")?.remove();
  document.querySelectorAll("[data-pf-action]").forEach((n) => n.remove());
  const host = document.createElement("div");
  host.id = "pinfolio-root";
  document.documentElement.append(host);
  const root = host.attachShadow({ mode: "closed" });
  const icon = (name, size = 17) =>
    '<svg viewBox="0 0 24 24" width="' +
    size +
    '" height="' +
    size +
    '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    {
      download:
        "M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4",
      close: "M5 5l14 14M19 5 5 19",
      open: "M13 4h7v7M20 4 10 14M10 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5",
      eye: "M2 12Q12 -3 22 12Q12 27 2 12M15 12a3 3 0 1 0-6 0a3 3 0 1 0 6 0",
      check: "M5 12l5 5 9-10",
      copy: "M9 9h11v12H9zM5 16H3V3h11v2",
      sun: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0",
    }[name] +
    '"/></svg>';
  const lily =
    '<svg viewBox="0 0 64 64" width="34" height="34" aria-hidden="true"><path fill="#ff849d" d="M32 3Q11 26 32 52Q53 26 32 3"/><path fill="#ef123c" d="M32 55Q6 50 7 14Q34 25 32 55Q30 25 57 14Q58 50 32 55"/><path fill="#ac0026" d="M32 56Q9 57 1 30Q25 33 32 56Q39 33 63 30Q55 57 32 56"/><circle cx="32" cy="43" r="3" fill="#ffd084"/></svg>';
  const red =
    "background:#df052b;color:white;border:0;font:600 14px/1.2 system-ui;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:12px 15px;border-radius:14px;cursor:pointer;white-space:nowrap";
  root.innerHTML = `<style>
 :host{all:initial;color-scheme:light dark;--surface:light-dark(#fff,#191719);--ink:light-dark(#221d21,#fff9fb);--muted:light-dark(#6c656a,#c5b9c0);--soft:light-dark(#f4f2f3,#322d31);--line:light-dark(#ebe7e9,#41393e);--red:light-dark(#d90831,#ff7a91);font:14px/1.45 system-ui,sans-serif;color:var(--ink)}
 :host([data-dark]){--surface:#191719;--ink:#fff9fb;--muted:#c5b9c0;--soft:#322d31;--line:#41393e;--red:#ff7a91}
 :host([data-light]){--surface:#fff;--ink:#221d21;--muted:#6c656a;--soft:#f4f2f3;--line:#ebe7e9;--red:#d90831}
 *{box-sizing:border-box} [hidden]{display:none!important}button,a,input{color-scheme:inherit;font:inherit;color:inherit;cursor:pointer}button,a{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:0;background:var(--soft);padding:8px 12px;border-radius:11px;font-weight:600;text-decoration:none;transition:background .15s,filter .15s}
 button:disabled{opacity:.45;cursor:default}button:hover:not(:disabled),a:hover{filter:brightness(.91)}button:focus-visible,a:focus-visible{outline:3px solid #fc759b;outline-offset:1px}svg{flex:none}input{accent-color:#de052e;width:16px;height:16px;margin:0}
 #mask,#lightbox{position:fixed;inset:0;z-index:2147483646;display:grid;place-items:center;background:#100d1196;overscroll-behavior:contain}
 aside{background:var(--surface);width:min(1060px,96vw);height:min(940px,92vh);display:flex;flex-direction:column;border-radius:23px;box-shadow:0 18px 100px #10031255;overflow:hidden}
 header,nav,section,footer,.pair,.actions,.tools,label{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
 header,nav,section,footer{padding:0 26px}header{padding-block:19px 16px;flex-wrap:nowrap}
 header strong{font-size:21px;letter-spacing:-.9px}h2{margin:0 0 0 7px;border-left:1px solid var(--line);padding-left:16px;font-size:16px;font-weight:550;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-.3px}
 .spacer{flex:1}#close,#theme{padding:8px;background:transparent}#theme{font-size:12px;color:var(--muted)}
 nav{gap:7px}nav button{border:1.5px solid transparent;padding:7px 15px;border-radius:25px;font-size:13px}nav [aria-pressed=true]{border-color:var(--red);color:var(--red);background:light-dark(#fff2f5,#411523)}
 :host([data-dark]) nav [aria-pressed=true]{background:#411523}
 label{font-size:13px;margin-left:auto;cursor:pointer;gap:7px}label span,small{font-size:12px;color:var(--muted)}
 section{padding-block:17px;border-bottom:1px solid var(--line);justify-content:space-between}
 #total{font-size:14px;font-weight:650}#all,#none,#stop{font-size:12px;padding:6px 10px}
 .actions button{font-size:13px;padding:11px 14px;border-radius:12px}
 .primary,#hover{background:#df052b;color:#fff}#save{color:var(--red);background:var(--surface);border:1px solid var(--line)}
 main{display:flex;gap:14px;overflow-y:auto;align-items:flex-start;flex:1;overscroll-behavior:contain;padding:18px 24px;scrollbar-color:var(--line) transparent;scrollbar-width:thin}
 .column{flex:1;min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:14px}
 article{position:relative;border-radius:17px;background:var(--soft);isolation:isolate}
 .tile{padding:0;display:block;width:100%;border-radius:inherit;overflow:hidden;min-height:88px;background:transparent}
 .tile img{display:block;width:100%;height:auto;min-height:88px;object-fit:cover;max-height:480px}
 .tile[aria-pressed=true]{outline:2px solid #e60932;outline-offset:0}.tile[aria-pressed=false] img{opacity:.68}
 .mark,.tag{position:absolute;display:flex;align-items:center;justify-content:center;pointer-events:none;color:white}
 .mark{top:10px;left:10px;width:22px;height:22px;background:#20161e55;border:1.5px solid #fff;border-radius:50%}
 .tile[aria-pressed=true] .mark{background:#dc0930}.tile[aria-pressed=false] svg{opacity:0}
 .tag{bottom:11px;right:11px;background:#0a080acc;font-size:11px;font-weight:650;padding:5px 10px;border-radius:20px}
 .tools{position:absolute;bottom:10px;right:10px;gap:5px;opacity:0;pointer-events:none}
 article:hover .tools,article:focus-within .tools{opacity:1;pointer-events:auto}article:hover .tag,article:focus-within .tag{opacity:0}
 .tools button,.tools a,#hover{color:#191317;background:#fff;border-radius:12px;font-size:12px;padding:8px;box-shadow:0 2px 12px #0002}
 .tools button:last-child,#hover button:last-child{color:#fff;background:#df052b}
 #hover{position:fixed;z-index:2147483645;display:flex;gap:5px;background:none;box-shadow:none;padding:0}
 #hover button{background:white;padding:10px;border-radius:13px;box-shadow:0 2px 12px #0002}
 footer{border-top:1px solid var(--line);padding-block:12px;font-size:12px;color:var(--muted)}
 footer button{font-size:12px}#quality{font-weight:650;color:var(--red)}#load{margin-right:auto}
 output{position:fixed;bottom:20px;right:20px;z-index:2147483647;width:min(348px,92vw);background:#201a20f7;color:white;padding:18px;border-radius:18px;box-shadow:0 8px 38px #0003;max-height:45vh;overflow:auto}
 output button,output a{background:#ffffff20;color:white;font-size:13px}output a{display:block;margin:6px 0;overflow-wrap:anywhere}
 #dismiss{padding:5px;float:right}#state{display:block;padding-right:20px;white-space:pre-line}
 progress{width:100%;height:9px;accent-color:#fc2549;margin:12px 0}#pause{flex:1}
 #lightbox{z-index:2147483647;background:#110a0dea}#lightbox img{max-height:86vh;max-width:92vw;border-radius:12px}#back{position:absolute;right:22px;top:22px}
 #empty{margin:auto;color:var(--muted);text-align:center;padding:20px}
 @media(max-width:760px){header,nav,section,footer,main{padding-inline:14px}header{padding-block:10px}header strong{font-size:17px}h2{font-size:14px}label{margin-left:0}section{padding-block:10px}.actions button{font-size:12px;padding:9px}.tools{right:4px;bottom:5px;gap:3px}.tools a{font-size:0;gap:0}footer{padding-block:7px}#quality{display:none}aside{height:96vh}main{gap:10px}.column{gap:12px}nav button{padding:6px 10px}#theme{font-size:0;gap:0}}
 @media(max-height:560px){aside{overflow:auto}main{min-height:180px}}
 #notion{color:#fff;background:light-dark(#21191e,#543946);font-size:13px;padding:10px 13px}
 #category{background:var(--surface);width:145px;height:36px;border:1px solid var(--line);padding:5px 9px;border-radius:10px;cursor:text;font-size:13px}
 #prefs{padding:9px}#pfDestination{max-width:170px;height:36px;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:9px;padding:4px;cursor:pointer}#actionsNotion{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
 @media(max-width:680px){#category{width:100px}#copy,#meta{font-size:11px}#actionsNotion{width:100%}#notion{margin-left:auto}}
 </style>
 <div id="mask" hidden><aside role="dialog" aria-modal="true" aria-labelledby="board">
 <header>${lily}<strong>Pinfolio</strong><h2 id="board"></h2><div class="spacer"></div><button id="theme" title="Change appearance"></button><button id="close" aria-label="Close">${icon("close", 21)}</button></header>
 <nav><button>All</button><button>Photos</button><button>Videos</button><label><input type="checkbox" id="include">Include metadata <span>JSON + CSV</span></label></nav>
 <section><div class="pair"><b id="total"></b><button id="all">Select all</button><button id="none">Unselect all</button></div>
 <div class="actions"><button id="save" title="Download separate files">Save files</button><button id="zip" class="primary"></button><button id="pdf" class="primary"></button></div></section>
 <main></main><footer><small id="load"></small><button id="stop" hidden>Stop loading</button><div id="actionsNotion"><select id="pfDestination" aria-label="Notion destination" title="Choose a saved Notion destination"></select><input type="text" id="category" maxlength="95" aria-label="Notion board name" title="Notion board name"><button id="notion">Sync to Notion</button><button id="prefs" title="Add or manage Notion destinations" aria-label="Notion settings">⚙</button></div><button id="meta">Metadata</button><button id="copy">${icon("copy", 15)} Copy link</button></footer></aside></div>
 <div id="hover" hidden><button id="look" aria-label="Preview">${icon("eye")}</button><button id="one" aria-label="Download pin">${icon("download")}</button></div>
 <output hidden><button id="dismiss" aria-label="Dismiss">${icon("close", 16)}</button><strong id="state"></strong><progress></progress><div id="errors"></div><div class="pair" id="commands"><button id="pause">Pause</button><button id="cancel">Cancel</button></div></output>
 <div hidden id="lightbox"><button id="back" aria-label="Close preview">${icon("close")}</button><img alt="Pin preview"></div>`;
  const $ = (s) => root.querySelector(s),
    mask = $("#mask"),
    hover = $("#hover"),
    toast = $("output"),
    grid = $("main");
  let refreshAt = 0,
    mode = 0,
    path = "",
    current,
    info,
    board = "",
    busy = false,
    target,
    filter = 0,
    timer,
    signature = "",
    jobId,
    paused = false,
    lastJob,
    loading = null,
    expected = 0,
    boardPage = false,
    revision = 0;
  const pins = new Map(),
    excluded = new Set();
  function theme(n) {
    mode = n;
    host.toggleAttribute("data-dark", n === 2);
    host.toggleAttribute("data-light", n === 1);
    host.style.colorScheme = ["light dark", "light", "dark"][n];
    $("#theme").innerHTML = icon("sun") + ["Auto", "Light", "Dark"][mode];
  }
  chrome.storage.local.get("theme").then((r) => theme(r.theme || 0));
  $("#theme").onclick = () => {
    theme((mode + 1) % 3);
    chrome.storage.local.set({ theme: mode });
  };
  function close() {
    mask.hidden = true;
    hover.hidden = true;
    $("#lightbox").hidden = true;
    stopLoading();
  }
  $("#close").onclick = close;
  mask.onclick = (e) => {
    if (e.target === mask) close();
  };
  $("#lightbox").onclick = () => ($("#lightbox").hidden = true);
  const idOf = (a) =>
    a?.href
      ?.match(
        /\/pin\/(e1_[A-Za-z0-9_-]{20,200}|(?:[^/]*--)?\d+)(?:[/?#]|$)/,
      )?.[1]
      ?.replace(/^(?!e1_).*--/, "");
  const card = (a) =>
    a.closest('[data-test-id="pin"],[data-grid-item],article') || a;
  const boardMedia = new Map();
  function indexBoard(state) {
    for (const pin of Object.values(state?.pins || {})) {
      if (!pin.images || !pin.videos?.video_list) continue;
      const sources = Object.values(pin.videos.video_list)
        .filter((v) => v?.url?.startsWith("https://"))
        .map(({ url, width, height }) => ({ url, width, height }));
      if (!sources.length) continue;
      for (const x of Object.values(pin.images)) {
        if (x?.url) boardMedia.set(x.url, sources);
      }
    }
  }
  function collect(el, id, d) {
    const old = pins.get(id);
    const images = [...(d?.images || [])],
      sources = [...(d?.sources || [])];
    const img = el.matches("img")
      ? el
      : el.querySelector('img[src*="pinimg.com/"]');
    if (img)
      images.push({
        url: img.currentSrc || img.src,
        height: img.naturalHeight || img.height,
        width: img.naturalWidth || img.width,
      });
    if (!current && img && boardMedia.has(img.src))
      sources.push(...boardMedia.get(img.src));
    for (const v of el.matches("video")
      ? [el, ...el.querySelectorAll("source")]
      : el.querySelectorAll("video,video source")) {
      const url = v.currentSrc || v.src;
      if (url?.startsWith("https:"))
        sources.push({
          url,
          height: v.videoHeight || 0,
          width: v.videoWidth || parseInt(v.getAttribute("size")) || 0,
        });
      if (v.poster) images.push({ url: v.poster, width: 0 });
    }
    const video = !!(
      el.matches("video") ||
      old?.video ||
      d?.video ||
      sources.length ||
      el.querySelector(
        'video,[data-test-id*="video" i],[aria-label="Play video" i]',
      ) ||
      images.some((i) => i.url.includes("/videos/")) ||
      /\b\d{1,2}:\d\d\b/.test(el.textContent.slice(0, 100))
    );
    if (!images.length && !video && !current) return;
    const merge = (a, b = []) => [
      ...new Map([...b, ...a].map((x) => [x.url, x])).values(),
    ];
    if (!old || old.video !== video || (!old.images.length && images.length))
      revision++;
    pins.set(id, {
      id,
      slides: d?.slides || old?.slides || [],
      title:
        (current &&
          document.querySelector('meta[property="og:title"]')?.content) ||
        img?.alt?.trim() ||
        old?.title ||
        "",
      description:
        (current
          ? document.querySelector('[data-test-id="pin-description-container"]')
              ?.innerText ||
            document.querySelector('meta[property="og:description"]')?.content
          : el.querySelector('[data-test-id="pin-description"]')?.innerText) ||
        "",
      link: location.origin + "/pin/" + id + "/",
      video,
      images: merge(images, old?.images),
      sources: merge(sources, old?.sources),
    });
  }
  const pageKey = () =>
    location.pathname +
    "?" +
    ["tabId", "q", "section_id"]
      .map((k) => new URL(location.href).searchParams.get(k))
      .join("|");
  const visible = () =>
    [...pins.values()].filter((p) => !filter || p.video === (filter === 2));
  const chosen = () => visible().filter((p) => !excluded.has(p.id));
  const cover = (p) =>
    p.images.find((x) => x.width >= 200 && x.width <= 800) || p.images.at(-1);
  let embeddedCount = 0;
  function expectedCount() {
    const h = document.querySelector("h1");
    const label =
      document.querySelector(
        '[data-test-id="board-pin-count"],[data-test-id="board-header"]',
      ) || h?.parentElement?.parentElement;
    const m = [label?.innerText, h?.parentElement?.parentElement?.innerText]
      .map((t) => t?.slice(0, 450))
      .join(" ")
      .match(/([0-9][0-9,]*)\s+pins?\b/i);
    return Number(m?.[1].replaceAll(",", "")) || embeddedCount;
  }
  function scan() {
    if (!chrome.runtime?.id) {
      clearInterval(loop);
      close();
      host.remove();
      clearActions();
      return;
    }
    const next = pageKey();
    if (path !== next) {
      if (path) close();
      path = next;
      current = idOf(location);
      pins.clear();
      excluded.clear();
      filter = 0;
      signature = "";
      revision++;
      hover.hidden = true;
      clearActions();
      info = current ? PFdetect(document, current) : null;
      refreshAt = Date.now() + 1300;
      boardMedia.clear();
      embeddedCount = 0;
      try {
        const state = JSON.parse(
          document.querySelector("#__PWS_INITIAL_PROPS__")?.textContent || "{}",
        ).initialReduxState;
        if (!current) indexBoard(state);
        embeddedCount =
          Object.values(state?.boards || {}).find(
            (x) => x.url?.toLowerCase() === location.pathname.toLowerCase(),
          )?.pin_count || 0;
      } catch {}
    }
    if (current && refreshAt && Date.now() > refreshAt) {
      info = PFdetect(document, current);
      refreshAt = 0;
      signature = "";
    }
    const parts = location.pathname.split("/").filter(Boolean);
    const heading = document.querySelector("h1");
    boardPage =
      !current &&
      parts.length >= 2 &&
      !/^(search|ideas|pin|today|settings|business|shopping|explore|videos|notifications|topics)$/.test(
        parts[0],
      ) &&
      !parts[1].startsWith("_");
    board = current
      ? "Pin " + current
      : heading?.innerText?.trim() || parts.slice(1).join(" • ") || "Pinterest";
    expected = boardPage ? expectedCount() : 0;
    if (current) {
      if (info && !info.video && info.slides.length < 2)
        info.slides = PFgallery(document);
      const area =
        document.querySelector(
          '[data-test-id="closeup-visual-container"],[data-test-id="pin-closeup-image"]',
        ) ||
        document.querySelector(
          '[data-test-id="pin-closeup"],[data-test-id="closeup-body"],[data-test-id="closeup-body-landscape"]',
        ) ||
        document.querySelector('main video,main img[src*="pinimg.com"]')
          ?.parentElement ||
        document.createElement("div");
      collect(area, current, info);
    } else {
      const ids = new Set();
      for (const a of document.querySelectorAll('a[href*="/pin/"]')) {
        const id = idOf(a);
        if (
          id &&
          !ids.has(id) &&
          !a.closest(
            '[data-test-id*="more-ideas"],[data-test-id*="related-pins"],[data-test-id*="promoted-pin"]',
          )
        ) {
          collect(card(a), id);
          if (pins.has(id)) ids.add(id);
        }
      }
    }
    mountActions();
    const key = [
      board,
      revision,
      pins.size,
      pins.get(current)?.slides.length,
      expected,
    ].join(":");
    if (!mask.hidden && key !== signature) {
      signature = key;
      render();
    }
  }
  const actionHosts = new Map();
  function clearActions() {
    for (const el of actionHosts.values()) el.remove();
    actionHosts.clear();
  }
  function mount(name, anchor, items, before = false) {
    const old = actionHosts.get(name);
    if (old?.isConnected && old.parentNode === anchor?.parentNode) return;
    old?.remove();
    if (!anchor?.parentNode) return;
    const el = document.createElement("span");
    el.setAttribute("data-pf-action", name);
    el.style.cssText =
      "display:inline-flex;flex:none;vertical-align:middle;margin:4px 6px;align-self:center;max-width:100%";
    const shadow = el.attachShadow({ mode: "closed" });
    shadow.innerHTML =
      "<style>:host{all:initial}div{display:flex;gap:7px;align-items:center;flex-wrap:wrap}button{" +
      red +
      "}button:hover{background:#b00020}@media(max-width:800px){button{font-size:12px;padding:10px}button:not(:last-child){display:none}}</style><div></div>";
    for (const [title, action] of items) {
      const b = document.createElement("button");
      b.type = "button";
      b.title = title;
      b.setAttribute("aria-label", title);
      b.innerHTML =
        (title === "Select Pins" ? "" : icon("download")) +
        (title === "Download pin" ? "" : title);
      b.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        action();
      };
      shadow.querySelector("div").append(b);
    }
    if (before) anchor.before(el);
    else anchor.after(el);
    actionHosts.set(name, el);
  }
  function mountActions() {
    const search = document.querySelector(
      '[data-test-id="search-box-container"],[data-test-id="search-box"]',
    );
    if (search) mount("picker", search, [["Select Pins", () => openPicker()]]);
    if (current) {
      const save = document.querySelector(
        '[data-test-id*="closeup"] [data-test-id="save-button"],[data-test-id*="closeup"] [data-test-id="pin-save-button"],[data-test-id*="closeup"] button[aria-label="Save"]',
      );
      const node = save?.closest("button") || save;
      if (node)
        mount("pin", node, [
          ["Download pin", () => start("Save", [pins.get(current)])],
        ]);
    } else if (boardPage) {
      const share = document.querySelector(
        '[data-test-id="board-share-button"],[data-test-id="board-header"] [aria-label="Share"]',
      );
      const anchor =
        share?.closest("button") || share || document.querySelector("h1");
      mount(
        "board",
        anchor,
        [
          ["Download ZIP", () => openPicker("ZIP")],
          ["Download PDF", () => openPicker("PDF")],
          ["Select Pins", () => openPicker()],
        ],
        !!share,
      );
    }
  }
  function stopLoading() {
    const task = loading;
    if (!task) return;
    loading = null;
    if (task.key === pageKey())
      window.scrollTo({ top: task.y, behavior: "instant" });
    controls();
  }
  async function loadBoard(job) {
    if (loading || !boardPage || busy) return;
    const task = (loading = { key: path, y: scrollY });
    let stable = 0,
      previous = -1;
    controls();
    try {
      if (scrollY > 0) {
        window.scrollTo({ top: 0, behavior: "instant" });
        await delay(350);
      }
      while (loading === task && task.key === pageKey()) {
        scan();
        if ((expected && pins.size >= expected) || stable >= 6) break;
        const edge = document.scrollingElement.scrollHeight - innerHeight;
        const atEnd = scrollY >= edge - 4;
        stable = atEnd && previous === pins.size ? stable + 1 : 0;
        previous = pins.size;
        window.scrollBy({
          top: Math.max(200, innerHeight * 0.84),
          behavior: "instant",
        });
        await delay(atEnd ? 600 : 340);
      }
      if (loading !== task || task.key !== pageKey()) return;
      stopLoading();
      if (job && pins.size && (!expected || pins.size >= expected)) start(job);
    } finally {
      if (loading === task) stopLoading();
    }
  }
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  function openPicker(job) {
    refreshNotionDestinations();
    scan();
    hover.hidden = true;
    mask.hidden = false;
    if (job) {
      filter = 0;
      excluded.clear();
    }
    render();
    $("#close").focus({ preventScroll: true });
    if (boardPage && (!expected || pins.size < expected)) loadBoard(job);
    else if (job) start(job);
  }
  let notionDestinations=[], destinationRequest=0;
  function activeNotionDestination() {
    return notionDestinations.find(d=>d.id===$("#pfDestination").value);
  }
  function showNotionDestinations(list, selected) {
    notionDestinations=Array.isArray(list)?list:[];
    const options=notionDestinations.map(d=>new Option(d.label,d.id));
    if(!options.length)options.push(new Option("Add or unlock Notion…",""));
    else options.push(new Option("+ Add destination…","__add"));
    $("#pfDestination").replaceChildren(...options);
    $("#pfDestination").value=notionDestinations.some(d=>d.id===selected)?selected:(notionDestinations[0]?.id||"");
    controls();
  }
  async function refreshNotionDestinations(message={notion:"destinations"}) {
    const seq=++destinationRequest;
    try{
      const data=await chrome.runtime.sendMessage(message);
      if(seq!==destinationRequest)return;
      if(data?.error)throw Error(data.error);
      showNotionDestinations(data?.destinations,data?.active);
    }catch{
      if(seq!==destinationRequest)return;
      showNotionDestinations([],"");
    }
  }
  function controls() {
    const rows = visible(),
      n = rows.filter((p) => !excluded.has(p.id)).length;
    const locked = busy || !!loading;
    const category = $("#category");
    if (
      category.dataset.route !== path ||
      category.value === category.defaultValue
    ) {
      category.dataset.route = path;
      category.value = category.defaultValue = boardPage ? board : "Inbox";
    }
    const destination=activeNotionDestination();
    category.disabled = locked || !!destination?.board;
    if(destination?.board) category.value=destination.board;
    else if(category.dataset.routedBoard) category.value=category.defaultValue;
    category.dataset.routedBoard=destination?.board||"";
    $("#pfDestination").disabled=locked;
    $("#notion").disabled = locked || !n || !category.value.trim();
    $("#notion").title = "Send " + n + " selected pins to " + (destination?.label||"Notion");
    $("#total").textContent = n + " / " + rows.length + " pins selected";
    $("#all").disabled = n === rows.length || locked;
    $("#none").disabled = !n || locked;
    $("#stop").hidden = !loading;
    $("#load").textContent =
      (loading ? "Loading…  " : "") +
      pins.size +
      " pins collected" +
      (expected ? " of " + expected : "");
    if (!loading && boardPage && expected > pins.size)
      $("#load").textContent += " · Partial board";
    const single = pins.get(current);
    $("#save").textContent =
      single?.slides.length > 1 && !single.video
        ? "Download all " + single.slides.length + " images"
        : current
          ? "Download pin"
          : "Save files";
    for (const type of ["zip", "pdf"])
      $("#" + type).textContent =
        innerWidth <= 760
          ? "Download " + type.toUpperCase()
          : "Download " + n + " pin" + (n === 1 ? "" : "s") + " as ." + type;
    for (const b of root.querySelectorAll(".actions button,#meta"))
      b.disabled = locked || !n;
    for (const b of root.querySelectorAll("nav button,#include"))
      b.disabled = locked;
    $("#one").disabled = busy;
  }
  function preview(p) {
    const coverUrl = cover(p)?.url;
    if (!coverUrl) return;
    const img = $("#lightbox img");
    img.onerror = () => {
      img.onerror = null;
      img.src = coverUrl;
    };
    img.alt = p.title || "Pin preview";
    img.src = coverUrl.replace(/\.com\/\d+x[^/]*\//, ".com/736x/");
    $("#lightbox").hidden = false;
    $("#back").focus({ preventScroll: true });
  }
  const columns = () => (innerWidth <= 610 ? 2 : innerWidth <= 860 ? 3 : 4);
  function render(reset = false) {
    $("h2").textContent = board;
    const v = [...pins.values()].filter((p) => p.video).length;
    root.querySelectorAll("nav button").forEach((el, i) => {
      el.textContent =
        ["All", "Photos", "Videos"][i] +
        " (" +
        [pins.size, pins.size - v, v][i] +
        ")";
      el.setAttribute("aria-pressed", i === filter);
    });
    const top = reset ? 0 : grid.scrollTop;
    grid.replaceChildren();
    const rows = visible();
    if (!rows.length) {
      const el = document.createElement("div");
      el.id = "empty";
      el.textContent = loading
        ? "Collecting pins…"
        : "No matching pins yet. Scroll on Pinterest to load more.";
      grid.append(el);
    } else {
      const cols = Array.from({ length: columns() }, () => {
        const c = document.createElement("div");
        c.className = "column";
        grid.append(c);
        return { c, h: 0 };
      });
      for (const p of rows) {
        const x = cover(p);
        const col = cols.reduce((a, b) => (a.h <= b.h ? a : b));
        col.h += Math.min(2.2, x?.height / x?.width || 1.25) + 0.07;
        const tile = document.createElement("article");
        tile.innerHTML =
          '<button class="tile"><span class="mark">' +
          icon("check", 15) +
          '</span></button><div class="tools"><button title="Preview">' +
          icon("eye", 15) +
          '</button><a target="_blank" rel="noopener">' +
          icon("open", 14) +
          'Open</a><button title="Download pin">' +
          icon("download", 15) +
          "</button></div>";
        const btn = tile.firstChild;
        const title = p.title || (p.video ? "Video" : "Pin") + " " + p.id;
        btn.setAttribute("aria-label", title);
        btn.title = title;
        btn.setAttribute("aria-pressed", !excluded.has(p.id));
        if (x) {
          const img = new Image();
          img.loading = "lazy";
          img.alt = title;
          img.src = x.url;
          if (x.width && x.height) {
            img.width = x.width;
            img.height = x.height;
          }
          img.onerror = () => {
            img.onerror = null;
            const fallback = p.images.find((i) => i.url !== x.url);
            if (fallback) img.src = fallback.url;
          };
          btn.append(img);
        } else btn.append(document.createTextNode(title));
        if (p.video || p.slides.length > 1) {
          const tag = document.createElement("span");
          tag.className = "tag";
          tag.textContent = p.video ? "▷  Video" : p.slides.length + " images";
          btn.append(tag);
        }
        btn.onclick = () => {
          if (busy || loading) return;
          if (excluded.has(p.id)) excluded.delete(p.id);
          else excluded.add(p.id);
          btn.setAttribute("aria-pressed", !excluded.has(p.id));
          controls();
        };
        const tools = tile.lastChild;
        tools.firstChild.hidden = !x;
        tools.firstChild.onclick = () => preview(p);
        tools.children[1].href = p.link;
        tools.lastChild.onclick = () => start("Save", [p]);
        col.c.append(tile);
      }
    }
    grid.scrollTop = top;
    controls();
  }
  root.querySelectorAll("nav button").forEach(
    (b, i) =>
      (b.onclick = () => {
        filter = i;
        excluded.clear();
        render(true);
      }),
  );
  $("#all").onclick = () => {
    excluded.clear();
    render();
  };
  $("#none").onclick = () => {
    visible().forEach((p) => excluded.add(p.id));
    render();
  };
  $("#stop").onclick = stopLoading;
  $("#copy").onclick = async () => {
    const b = $("#copy"),
      old = b.innerHTML;
    try {
      await navigator.clipboard.writeText(
        location.origin + location.pathname + location.search,
      );
      b.textContent = "Copied";
    } catch {
      b.textContent = "Copy failed";
    }
    setTimeout(() => (b.innerHTML = old), 1800);
  };
  let previousColumns = columns();
  window.addEventListener("resize", () => {
    if (previousColumns !== columns()) {
      previousColumns = columns();
      if (!mask.hidden) render();
    }
  });
  function status(m) {
    if (m.jobId && jobId && m.jobId !== jobId) return;
    clearTimeout(timer);
    busy = !m.done;
    toast.hidden = false;
    $("#state").textContent = m.status;
    const bar = $("progress");
    bar.hidden = $("#commands").hidden = !busy;
    $("#dismiss").hidden = busy;
    if (m.total) {
      bar.max = m.total;
      bar.value = m.completed || 0;
    } else bar.removeAttribute("value");
    if (m.paused != null) paused = m.paused;
    $("#pause").textContent = paused ? "Resume" : "Pause";
    const errors = $("#errors");
    errors.replaceChildren();
    for (const err of m.errors || []) {
      const a = document.createElement("a");
      a.textContent = err.message + " · Open pin ↗";
      a.target = "_blank";
      a.rel = "noopener";
      a.href = err.link;
      errors.append(a);
    }
    if (m.done && m.errors?.length && lastJob) {
      const links = new Set(m.errors.map((e) => e.link)),
        retry = lastJob.pins.filter((p) => links.has(p.link));
      if (retry.length) {
        const b = document.createElement("button");
        b.textContent = "Retry " + retry.length + " pins";
        b.onclick = () => start(lastJob.job, retry, lastJob.board);
        errors.append(b);
      }
    }
    if (m.done) {
      timer = setTimeout(
        () => (toast.hidden = true),
        m.errors?.length ? 30000 : 5500,
      );
      jobId = null;
    }
    controls();
  }
  function start(job, batch = chosen(), name = board) {
    if (busy || loading || !batch.length || !batch[0]) return;
    jobId = crypto.randomUUID();
    paused = false;
    lastJob = {
      job,
      jobId,
      pins: batch,
      board: name,
      include: $("#include").checked,
    };
    $("#cancel").disabled = false;
    $("#pause").disabled = false;
    status({
      status:
        "Preparing " +
        batch.length +
        " pin" +
        (batch.length === 1 ? "" : "s") +
        "…",
      total: batch.length,
    });
    chrome.runtime
      .sendMessage(
        job === "Notion"
          ? {
              notion: "sync",
              destination: activeNotionDestination()?.id,
              jobId,
              board: name,
              pins: batch.map((p) => ({
                id: p.id,
                title: p.title.slice(0, 1900),
                description: p.description.slice(0, 1900),
                video: p.video,
                sources: p.sources || [],
                cover: [...p.images]
                  .filter((x) => x.url.startsWith("https://i.pinimg.com/"))
                  .sort((a, b) => b.width - a.width)[0]?.url,
              })),
            }
          : lastJob,
      )
      .catch((e) => status({ status: e.message, done: true }));
  }
  function control(command) {
    chrome.runtime
      .sendMessage({ command, jobId })
      .then((ok) => {
        if (ok === false && busy)
          status({ status: "No running download found.", done: true });
      })
      .catch((e) => status({ status: e.message, done: true }));
  }
  $("#pause").onclick = () => control(paused ? "resume" : "pause");
  $("#cancel").onclick = () => {
    $("#cancel").disabled = $("#pause").disabled = true;
    $("#state").textContent = "Cancelling…";
    control("cancel");
  };
  $("#category").oninput = () => {
    $("#notion").disabled =
      !$("#category").value.trim() || !chosen().length || busy || !!loading;
  };
  $("#prefs").onclick = () =>
    chrome.runtime.sendMessage({ notion: "settings" });
  $("#notion").onclick = () => {
    if(!activeNotionDestination()){
      chrome.runtime.sendMessage({notion:"settings"});
      return;
    }
    start("Notion", chosen(), $("#category").value.trim());
  };
  $("#pfDestination").onchange=()=>{
    const chosen=$("#pfDestination").value;
    if(chosen==="__add"){
      chrome.runtime.sendMessage({notion:"settings"});
      refreshNotionDestinations();
    } else if(chosen) refreshNotionDestinations({notion:"choose",destination:chosen});
    controls();
  };
  window.addEventListener("focus",()=>refreshNotionDestinations());
  refreshNotionDestinations();
  $("#dismiss").onclick = () => (toast.hidden = true);
  for (const [id, job] of Object.entries({
    save: "Save",
    meta: "Metadata",
    zip: "ZIP",
    pdf: "PDF",
  }))
    $("#" + id).onclick = () => start(job);
  $("#one").onclick = () => start("Save", [target]);
  $("#look").onclick = () => preview(target);
  document.addEventListener(
    "pointerover",
    (e) => {
      if (e.target === host || !mask.hidden || !chrome.runtime?.id) return;
      hover.hidden = true;
      const a =
        e.target.closest?.('a[href*="/pin/"]') ||
        e.target
          .closest?.('[data-test-id="pin"],[data-grid-item]')
          ?.querySelector('a[href*="/pin/"]');
      const id = idOf(a);
      if (
        current
          ? !e.target.closest?.(
              '[data-test-id*="closeup"],main video,main img',
            ) ||
            (id && id !== current)
          : !id
      )
        return;
      const el = current
        ? e.target.closest(
            'img,video,[data-test-id="closeup-visual-container"]',
          )
        : card(a);
      if (!el) return;
      if (!current) collect(el, id);
      target = pins.get(current || id);
      if (!target) return;
      const r = (el.querySelector("img,video") || el).getBoundingClientRect();
      hover.style.left =
        Math.max(3, Math.min(innerWidth - 90, r.right - 89)) + "px";
      hover.style.top =
        Math.max(3, Math.min(innerHeight - 50, r.bottom - 48)) + "px";
      $("#look").hidden = !cover(target);
      hover.hidden = false;
    },
    true,
  );
  document.addEventListener("scroll", () => (hover.hidden = true), true);
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") {
        if (!$("#lightbox").hidden) $("#lightbox").hidden = true;
        else close();
      }
    },
    true,
  );
  chrome.runtime.onMessage.addListener((m, s, reply) => {
    if (/^(?:\d+|e1_[A-Za-z0-9_-]{20,200})$/.test(m.lookup || "")) {
      const id = m.lookup;
      const field = m.gallery ? "slides" : "sources";
      const embedded = PFdetect(document, id, true)[field];
      if (m.gallery && embedded.length > 1) {
        reply(embedded);
        return;
      }
      // Same-origin browser navigation credentials stay with Pinterest.
      fetch("/pin/" + id + "/", {
        credentials: "same-origin",
        signal: AbortSignal.timeout(12000),
      })
        .then(async (r) => {
          if (!r.ok || !new URL(r.url).pathname.includes("/pin/" + id + "/"))
            return [];
          const html = await r.text();
          return PFdetect(
            new DOMParser().parseFromString(html, "text/html"),
            id,
          )[field];
        })
        .then(
          (found) => reply(m.gallery ? found : [...embedded, ...found]),
          () => reply(embedded),
        );
      return true;
    }
    if (m.toggle) {
      if (mask.hidden) openPicker();
      else close();
      reply(true);
    }
    if (m.status) status(m);
  });
  const loop = setInterval(scan, 900);
  scan();
})();
