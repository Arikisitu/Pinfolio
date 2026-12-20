var PFdetect = (doc, id, scopedOnly = false) => {
  let slides = [];
  const sources = [],
    images = [];
  function add(url, width = 0, video = true, height = 0) {
    if (!url || !/^https:\/\/[\w.-]+\.pinimg\.com\//i.test(url)) return;
    if (video && /\.(jpg|png|gif|webp|jpeg)(\?|$)/i.test(url)) return;
    (video ? sources : images).push({
      url,
      height: parseInt(height) || 0,
      width: parseInt(width) || 0,
    });
  }
  const canonical = doc.querySelector('link[rel="canonical"]')?.href;
  const matched =
    !scopedOnly && (!canonical || canonical.includes("/pin/" + id + "/"));
  if (matched)
    for (const m of doc.querySelectorAll(
      'meta[property^="og:video"],meta[property="og:image"]',
    ))
      add(m.content, 0, m.getAttribute("property") !== "og:image");
  let video =
    matched &&
    !!doc.querySelector(
      'meta[property="og:type"][content^="video"],meta[property="og:video"]',
    );
  function walk(x, active = false) {
    if (!x || typeof x !== "object") return;
    if (x["@type"] === "VideoObject") {
      if (!matched) return;
      if (x["@id"]?.includes("/pin/") && !x["@id"].includes("/pin/" + id + "/"))
        return;
      video = true;
      add(x.contentUrl, x.width, true, x.height);
    }
    if (
      x.__typename === "Pin" ||
      x.type === "pin" ||
      x.pinId ||
      x.pin_id ||
      (x.id &&
        (x.videos ||
          x.story_pin_data ||
          x.storyPinData ||
          x.carousel_data ||
          x.carouselData ||
          x.images))
    )
      active =
        [x.id, x.entityId, x.pinId, x.pin_id].some((v) => String(v) === id) ||
        x.seoUrl === "/pin/" + id + "/";
    if (active || (matched && x["@type"] === "ImageGallery")) {
      for (const [k, v] of Object.entries(x)) {
        if (
          !Array.isArray(v) ||
          v.length < 2 ||
          !/^(pages|carousel_?slots|carousel_?items|carousel_?images|carousel_?data|slides|image_?list|associatedMedia|itemListElement|image)$/i.test(
            k,
          )
        )
          continue;
        const group = v.map(PFimageSet);
        if (
          group.length > slides.length &&
          group.filter((a) => a.length).length >= 2
        )
          slides = group;
      }
    }
    if (active && x.url) {
      if (/\.(mp4|webm|m3u8)(\?|$)/i.test(x.url))
        add(x.url, x.width, true, x.height);
      else if (
        /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(x.url) &&
        !x.url.includes("/thumbnails/")
      )
        add(x.url, x.width, false);
    }
    for (const [key, v] of Object.entries(x)) walk(v, active || key === id);
  }
  for (const el of doc.querySelectorAll(
    'script[type="application/ld+json"],script[data-relay-completed-request],script[type="application/json"]',
  )) {
    let s = el.textContent;
    if (el.id === "__PWS_ROUTES__") continue;
    if (scopedOnly && !s.includes(id)) continue;
    try {
      if (el.hasAttribute("data-relay-completed-request")) {
        if (!s.includes(id)) continue;
        s = s.slice(s.indexOf('{"data":'), s.lastIndexOf("}") + 1);
      }
      walk(JSON.parse(s));
    } catch {}
  }
  if (matched)
    for (const v of doc.querySelectorAll(
      '[data-test-id*="closeup"] video,[data-test-id*="closeup"] video source',
    )) {
      add(
        v.getAttribute("src"),
        v.getAttribute("width"),
        true,
        v.getAttribute("height"),
      );
    }
  if (matched) {
    const dom = PFgallery(doc);
    if (dom.length > slides.length) slides = dom;
  }
  return { slides, sources, images, video: video || sources.length > 0 };
};

// Group size variants within a slide, never across unrelated pin records.
var PFimageSet = (node) => {
  const variants = new Map();
  function visit(x) {
    if (!x) return;
    if (typeof x === "string") x = { url: x };
    if (typeof x !== "object") return;
    if (
      typeof x.url === "string" &&
      /^https:\/\/[\w.-]+\.pinimg\.com\/(?!videos\/|.*(?:avatars|user_avatars))[^?#]+\.(?:jpe?g|webp|gif|png|avif)(?:\?|$)/i.test(
        x.url,
      )
    ) {
      const width =
        Number(x.width) || Number(x.url.match(/\.com\/(\d+)x/)?.[1]) || 0;
      variants.set(x.url, { url: x.url, width, height: Number(x.height) || 0 });
    }
    for (const [k, v] of Object.entries(x)) {
      if (
        /^(url|owner|pinner|user|author|avatar|related.*|board|link|tracking.*|attribution.*|product.*|video.*|thumbnail.*)$/i.test(
          k,
        )
      )
        continue;
      if (
        typeof v === "object" ||
        (typeof v === "string" && /image|src|original|^\d+$/i.test(k))
      )
        visit(v);
    }
  }
  visit(node);
  return [...variants.values()];
};
var PFgallery = (doc) => {
  const groups = [];
  const root =
    doc.querySelector(
      '[data-test-id="pin-closeup"],[data-test-id="closeup-body"],[data-test-id="closeup-visual-container"]',
    ) || doc.querySelector("main");
  if (!root) return [];
  const eligible = (img) =>
    !img.closest(
      'a[href*="/pin/"],[data-test-id*="related"],[data-test-id*="recommend"]',
    ) && /\.pinimg\.com\/(?:originals|\d+x[^/]*)\//.test(img.src);
  for (const img of root.querySelectorAll("img")) {
    if (!eligible(img)) continue;
    let parent = img.parentElement;
    for (
      let i = 0;
      i < 5 && parent && parent !== root;
      i++, parent = parent.parentElement
    ) {
      const imgs = [...parent.querySelectorAll("img")].filter(eligible);
      if (imgs.length < 2) continue;
      if (
        !parent.matches(
          '[data-test-id*="carousel" i],[data-test-id*="thumbnail" i],[data-test-id*="story" i],[aria-label*="slide" i],[role="tablist"]',
        ) &&
        !imgs.every(
          (el) =>
            el.closest("button,[role=button],[role=tab]") ||
            (el.parentElement.className === img.parentElement.className &&
              el.width > 0 &&
              el.width <= 110 &&
              el.width === img.width),
        )
      )
        continue;
      const slides = new Map();
      for (const el of imgs) {
        const key = new URL(el.src).pathname.replace(/^\/[^/]+\//, "/");
        const variants = PFimageSet([
          el.src,
          el.currentSrc,
          ...el.srcset.split(",").map((x) => x.trim().split(/\s+/)[0]),
        ]);
        if (variants.length) slides.set(key, variants);
      }
      if (slides.size > 1) groups.push([...slides.values()]);
      break;
    }
  }
  return groups.sort((a, b) => b.length - a.length)[0] || [];
};
