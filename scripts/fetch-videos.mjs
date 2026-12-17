// Gospel Tube - video fetcher
// Reads channels.json, downloads each channel's public YouTube feed,
// and writes data/videos.json for the website to show.
// No API key needed. Runs automatically every few hours on GitHub Actions.
// To run by hand:  node scripts/fetch-videos.mjs

import { readFile, writeFile, mkdir } from "node:fs/promises";

const CHANNELS_FILE = "channels.json";
const OUTPUT_FILE = "data/videos.json";
const FEED = (id) => `https://www.youtube.com/feeds/videos.xml?channel_id=${id}`;

function decode(s = "") {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}

function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1].trim()) : "";
}

function attr(xml, name, attribute) {
  const m = xml.match(new RegExp(`<${name}[^>]*\\b${attribute}="([^"]*)"`));
  return m ? decode(m[1]) : "";
}

async function fetchFeed(channel, tries = 3) {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(FEED(channel.id), {
        headers: { "User-Agent": "Mozilla/5.0 (GospelTube feed reader)" },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      const entries = xml.split("<entry>").slice(1);
      return entries
        .map((e) => ({
          id: tag(e, "yt:videoId"),
          title: tag(e, "title"),
          channel: channel.name,
          channelId: channel.id,
          language: channel.language,
          category: channel.category || "Other",
          published: tag(e, "published"),
          short: /\/shorts\//.test(attr(e, "link", "href")),
          views: Number(attr(e, "media:statistics", "views")) || 0,
          description: tag(e, "media:description").slice(0, 200),
        }))
        .map((v) => (v.short ? { ...v, description: "" } : v))
        .filter((v) => /^[\w-]{11}$/.test(v.id));
    } catch (err) {
      if (i === tries) throw err;
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
}

async function main() {
  const channels = JSON.parse(await readFile(CHANNELS_FILE, "utf8"));

  // Keep last good videos so a temporary YouTube hiccup never empties a channel.
  let previous = { videos: [] };
  try {
    previous = JSON.parse(await readFile(OUTPUT_FILE, "utf8"));
  } catch {}

  const videos = [];
  const report = [];
  const queue = [...channels];
  const workers = Array.from({ length: 8 }, async () => {
    while (queue.length) {
      const ch = queue.shift();
      try {
        const list = await fetchFeed(ch);
        videos.push(...list);
        report.push({ ...ch, ok: true, count: list.length });
      } catch (err) {
        const old = (previous.videos || []).filter((v) => v.channelId === ch.id).map((v) => ({ ...v, language: ch.language, category: ch.category || "Other", channel: ch.name }));
        videos.push(...old);
        report.push({ ...ch, ok: false, count: old.length, error: String(err.message || err) });
      }
    }
  });
  await Promise.all(workers);

  // Remove duplicates, newest first.
  const seen = new Set();
  const unique = videos
    .filter((v) => (seen.has(v.id) ? false : seen.add(v.id)))
    .sort((a, b) => (b.published || "").localeCompare(a.published || ""));

  const languages = [...new Set(channels.map((c) => c.language))].sort();
  const categories = [...new Set(channels.map((c) => c.category || "Other"))];

  await mkdir("data", { recursive: true });
  await writeFile(
    OUTPUT_FILE,
    JSON.stringify({ updated: new Date().toISOString(), languages, categories, videos: unique })
  );

  for (const r of report.sort((a, b) => a.language.localeCompare(b.language))) {
    console.log(`${r.ok ? "OK  " : "FAIL"} ${r.language.padEnd(11)} ${String(r.count).padStart(3)}  ${r.name}${r.error ? "  (" + r.error + ")" : ""}`);
  }
  console.log(`\nSaved ${unique.length} videos from ${channels.length} channels in ${languages.length} languages.`);

  if (unique.length === 0) {
    console.error("No videos at all - something is wrong.");
    process.exit(1);
  }
}

main();
