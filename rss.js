// Parse only the requested public board's RSS items. Never insert remote HTML.
function parseBoardFeed(xml, path) {
  if (/<!DOCTYPE/i.test(xml)) return null;
  const channel = new DOMParser()
    .parseFromString(xml, "application/xml")
    .querySelector("rss > channel");
  if (!channel) return null;
  const read = (el, key) =>
    el.querySelector(":scope > " + key)?.textContent.trim() || "";
  const home = new URL(read(channel, "link"));
  const canonical = (p) =>
    decodeURIComponent(p).toLowerCase().replace(/\/$/, "");
  if (
    !/(^|\.)pinterest\.com$/i.test(home.hostname) ||
    canonical(home.pathname) !== canonical(path)
  )
    return null;
  const pins = [];
  for (const item of channel.querySelectorAll(":scope > item")) {
    const href = read(item, "link");
    const id = href
      .match(
        /^https?:\/\/(?:[\w-]+\.)?pinterest\.com\/pin\/(e1_[A-Za-z0-9_-]{20,200}|(?:[^/]*--)?\d+)(?:[/?#]|$)/i,
      )?.[1]
      ?.replace(/^(?!e1_).*--/, "");
    if (!id) continue;
    const html = read(item, "description");
    const cover = html
      .match(/<img\b[^>]*\bsrc=["'](https:\/\/i\.pinimg\.com\/[^"']+)/i)?.[1]
      ?.replaceAll("&amp;", "&");
    const description = html
      .replace(/<[^>]*>/g, " ")
      .replaceAll("&amp;", "&")
      .replace(/\s+/g, " ")
      .trim();
    pins.push({ id, title: read(item, "title"), cover, description });
  }
  if (!pins.length && channel.querySelector("item")) return null;
  return { title: read(channel, "title"), pins };
}
chrome.runtime.onMessage.addListener((m, s, reply) => {
  if (m.parseFeed && !s.tab) {
    try {
      reply(parseBoardFeed(m.xml, m.path));
    } catch {
      reply(null);
    }
  }
});
