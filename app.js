// Gospel Tube - website logic. No libraries, no build step.
(() => {
  const PAGE_SIZE = 48;
  const $ = (id) => document.getElementById(id);

  const state = {
    videos: [],
    languages: [],
    lang: localStorage.getItem("gt-lang") || "All",
    cat: "All",
    categories: [],
    query: "",
    sort: "new",
    shown: PAGE_SIZE,
  };

  // ---------- helpers ----------
  const escapeHtml = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const thumb = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

  function timeAgo(iso) {
    const t = Date.parse(iso);
    if (!t) return "";
    const s = Math.max(0, (Date.now() - t) / 1000);
    const units = [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]];
    for (const [name, secs] of units) {
      const n = Math.floor(s / secs);
      if (n >= 1) return `${n} ${name}${n > 1 ? "s" : ""} ago`;
    }
    return "just now";
  }

  function formatViews(n) {
    if (!n) return "";
    if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, "") + "B views";
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M views";
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K views";
    return n + " views";
  }

  const metaLine = (v) => [v.channel, formatViews(v.views), timeAgo(v.published)].filter(Boolean).join(" • ");

  // ---------- filtering ----------
  function filtered() {
    const words = state.query.toLowerCase().split(/\s+/).filter(Boolean);
    let list = state.videos.filter((v) => {
      if (state.cat !== "All" && v.category !== state.cat) return false;
      if (state.lang !== "All" && v.language !== state.lang) return false;
      if (!words.length) return true;
      const hay = `${v.title} ${v.channel} ${v.language} ${v.category} ${v.description}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    if (state.sort === "views") list = [...list].sort((a, b) => b.views - a.views);
    return list;
  }

  // ---------- rendering ----------
  function cardHtml(v) {
    return `
      <a class="card" href="#v=${v.id}">
        <div class="thumb">
          <img src="${thumb(v.id)}" alt="" loading="lazy" />
          <span class="tag">${escapeHtml(v.language)}</span>
        </div>
        <h3 title="${escapeHtml(v.title)}">${escapeHtml(v.title)}</h3>
        <div class="meta">${escapeHtml(metaLine(v))}</div>
      </a>`;
  }

  function renderCategories() {
    const cats = ["All", ...state.categories.filter((c) => state.videos.some((v) => v.category === c))];
    if (!cats.includes(state.cat)) state.cat = "All";
    $("cats").innerHTML = cats
      .map((c) => `<button class="cat${c === state.cat ? " active" : ""}" data-cat="${escapeHtml(c)}">${escapeHtml(c === "All" ? "Everything" : c)}</button>`)
      .join("");
    revealActive("cats");
  }

  // Language chips show how many videos match the chosen category.
  function renderLanguages() {
    const pool = state.cat === "All" ? state.videos : state.videos.filter((v) => v.category === state.cat);
    const counts = {};
    for (const v of pool) counts[v.language] = (counts[v.language] || 0) + 1;
    const langs = ["All", ...state.languages.filter((l) => counts[l] || l === state.lang)];
    if (!state.languages.includes(state.lang)) state.lang = "All";
    $("langs").innerHTML = langs
      .map((l) => {
        const n = l === "All" ? pool.length : counts[l] || 0;
        return `<button class="chip${l === state.lang ? " active" : ""}" data-lang="${escapeHtml(l)}">${escapeHtml(l === "All" ? "All languages" : l)}<small>${n}</small></button>`;
      })
      .join("");
    revealActive("langs");
  }

  // Make sure the selected chip is visible in the scrolling row.
  function revealActive(rowId) {
    const row = $(rowId);
    const btn = row.querySelector(".active");
    if (!btn) return;
    const left = btn.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft || left + btn.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = left - 20;
    }
  }

  function renderGrid() {
    const list = filtered();
    const page = list.slice(0, state.shown);
    $("grid").innerHTML = page.map(cardHtml).join("");
    $("empty").hidden = list.length > 0;
    $("more").hidden = list.length <= state.shown;
    const what = state.cat === "All" ? "Christian videos" : state.cat;
    let heading = state.lang === "All" ? `${what} – all languages` : `${what} – ${state.lang}`;
    if (state.query) heading = `Results for “${state.query}” in ${heading}`;
    $("heading").textContent = heading;
  }

  function openVideo(id) {
    const v = state.videos.find((x) => x.id === id) || { id, title: "", channel: "", language: "", description: "" };
    if (!$("browse").hidden) state.scroll = window.scrollY;
    $("browse").hidden = true;
    $("watch").hidden = false;

    const frame = document.createElement("iframe");
    frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&modestbranding=1`;
    frame.title = v.title || "YouTube video";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    $("playerFrame").replaceChildren(frame);

    $("watchTitle").textContent = v.title;
    $("watchInfo").textContent = [v.channel, v.language, v.category, formatViews(v.views), timeAgo(v.published)].filter(Boolean).join(" • ");
    $("watchYoutube").href = `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
    $("watchDesc").textContent = v.description || "";
    document.title = v.title ? `${v.title} – Gospel Tube` : "Gospel Tube";

    // Up next: same language first, then others; skip the current video.
    const same = state.videos.filter((x) => x.id !== id && x.language === v.language);
    const sameChannelFirst = [...same.filter((x) => x.channelId === v.channelId).slice(0, 6), ...same.filter((x) => x.channelId !== v.channelId)];
    const next = (sameChannelFirst.length ? sameChannelFirst : state.videos.filter((x) => x.id !== id)).slice(0, 20);
    $("upNextTitle").textContent = v.language ? `More ${v.language} videos` : "Up next";
    $("upNext").innerHTML = next
      .map(
        (x) => `
        <a class="mini" href="#v=${x.id}">
          <div class="thumb"><img src="${thumb(x.id)}" alt="" loading="lazy" /></div>
          <div><h3 title="${escapeHtml(x.title)}">${escapeHtml(x.title)}</h3><div class="meta">${escapeHtml(x.channel)}<br>${escapeHtml(timeAgo(x.published))}</div></div>
        </a>`
      )
      .join("");
    window.scrollTo({ top: 0 });
  }

  function closeVideo() {
    const wasWatching = !$("watch").hidden;
    $("playerFrame").replaceChildren(); // stops playback
    $("watch").hidden = true;
    $("browse").hidden = false;
    if (wasWatching) window.scrollTo({ top: state.scroll || 0 });
    document.title = "Gospel Tube – Christian gospel videos in every language";
  }

  function route() {
    const m = location.hash.match(/^#v=([\w-]{11})$/);
    if (m) openVideo(m[1]);
    else closeVideo();
  }

  function goBrowse() {
    if (location.hash) history.pushState("", "", location.pathname + location.search);
    closeVideo();
  }

  // ---------- events ----------
  $("cats").addEventListener("click", (e) => {
    const btn = e.target.closest(".cat");
    if (!btn) return;
    state.cat = btn.dataset.cat;
    state.shown = PAGE_SIZE;
    renderCategories();
    renderLanguages();
    renderGrid();
    goBrowse();
    window.scrollTo({ top: 0 });
  });

  $("langs").addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    state.lang = btn.dataset.lang;
    localStorage.setItem("gt-lang", state.lang);
    state.shown = PAGE_SIZE;
    renderLanguages();
    renderGrid();
    goBrowse();
    window.scrollTo({ top: 0 });
  });

  let typing;
  $("search").addEventListener("input", (e) => {
    clearTimeout(typing);
    typing = setTimeout(() => {
      state.query = e.target.value.trim();
      state.shown = PAGE_SIZE;
      renderGrid();
      if (!$("watch").hidden) goBrowse();
    }, 200);
  });
  $("searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    state.query = $("search").value.trim();
    state.shown = PAGE_SIZE;
    renderGrid();
    goBrowse();
  });

  $("sort").addEventListener("change", (e) => {
    state.sort = e.target.value;
    state.shown = PAGE_SIZE;
    renderGrid();
  });

  $("more").addEventListener("click", () => {
    state.shown += PAGE_SIZE;
    renderGrid();
  });

  document.querySelector(".brand").addEventListener("click", (e) => {
    e.preventDefault();
    state.query = "";
    $("search").value = "";
    state.shown = PAGE_SIZE;
    renderGrid();
    goBrowse();
  });

  window.addEventListener("hashchange", route);

  // ---------- start ----------
  fetch("data/videos.json", { cache: "no-cache" })
    .then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then((data) => {
      state.videos = data.videos || [];
      state.languages = data.languages || [...new Set(state.videos.map((v) => v.language))].sort();
      // Put English first, keep the rest alphabetical.
      state.languages.sort((a, b) => (a === "English" ? -1 : b === "English" ? 1 : a.localeCompare(b)));
      const ORDER = ["Worship & Songs", "Preaching & Sermons", "Street Preaching & Evangelism", "Testimonies & Missions", "Christian TV", "Bible Teaching", "Kids", "Movies & Series"];
      const found = data.categories || [...new Set(state.videos.map((v) => v.category))];
      state.categories = [...ORDER.filter((c) => found.includes(c)), ...found.filter((c) => !ORDER.includes(c))];
      renderCategories();
      $("status").hidden = true;
      if (data.updated) $("updated").textContent = "Videos updated " + timeAgo(data.updated) + ".";
      renderLanguages();
      renderGrid();
      route();
    })
    .catch((err) => {
      $("status").textContent = "Sorry, the videos could not be loaded. Please refresh the page. (" + err.message + ")";
    });
})();
