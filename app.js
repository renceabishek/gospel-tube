// Gospel Tube - website logic. No libraries, no build step.
(() => {
  const PAGE_SIZE = 48;
  const $ = (id) => document.getElementById(id);

  const state = {
    videos: [],
    languages: [],
    lang: localStorage.getItem("gt-lang") || "All",
    autoLang: false,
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

  const regular = () => state.videos.filter((v) => !v.short);
  const allShorts = () => state.videos.filter((v) => v.short);
  const shortThumb = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

  const metaLine = (v) => [v.channel, formatViews(v.views), timeAgo(v.published)].filter(Boolean).join(" • ");
  const metaHtml = (parts) => parts.filter(Boolean).map(escapeHtml).join('<span class="dot">•</span>');
  const langLabel = (l) => (l === "All" ? "All languages" : l);

  // ---------- filtering ----------
  function filtered() {
    const words = state.query.toLowerCase().split(/\s+/).filter(Boolean);
    let list = regular().filter((v) => {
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
        <div class="card-body">
          <h3 title="${escapeHtml(v.title)}">${escapeHtml(v.title)}</h3>
          <div class="meta">${metaHtml([v.channel, formatViews(v.views), timeAgo(v.published)])}</div>
        </div>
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
    const pool = state.cat === "All" ? regular() : regular().filter((v) => v.category === state.cat);
    const counts = {};
    for (const v of pool) counts[v.language] = (counts[v.language] || 0) + 1;
    const langs = ["All", ...state.languages.filter((l) => counts[l] || l === state.lang)];
    if (!state.languages.includes(state.lang)) state.lang = "All";
    $("langs").innerHTML = langs
      .map((l) => {
        const n = l === "All" ? pool.length : counts[l] || 0;
        return `<button class="chip${l === state.lang ? " active" : ""}" data-lang="${escapeHtml(l)}">${escapeHtml(langLabel(l))}<small>${n}</small></button>`;
      })
      .join("");
    revealActive("langs");
    $("langBtnText").textContent = langLabel(state.lang);
    $("langList").innerHTML = langs
      .map((l) => {
        const n = l === "All" ? pool.length : counts[l] || 0;
        return `<button class="lang-opt${l === "All" ? " all" : ""}${l === state.lang ? " active" : ""}" data-lang="${escapeHtml(l)}" data-name="${escapeHtml(l.toLowerCase())}">${escapeHtml(langLabel(l))}<small>${n.toLocaleString()}</small></button>`;
      })
      .join("");
    filterLangList();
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

  // Row of Shorts on the home page (follows the chosen language and category).
  function renderShelf() {
    const list = allShorts().filter(
      (v) => (state.lang === "All" || v.language === state.lang) && (state.cat === "All" || v.category === state.cat)
    );
    $("shelf").hidden = !!state.query || list.length === 0;
    $("shelfRow").innerHTML = list
      .slice(0, 24)
      .map(
        (v) => `
        <a class="shelf-item" href="#shorts=${v.id}">
          <div class="sthumb"><img src="${shortThumb(v.id)}" alt="" loading="lazy" /><h3>${escapeHtml(v.title)}</h3></div>
        </a>`
      )
      .join("");
  }

  function renderGrid() {
    renderShelf();
    const list = filtered();
    const page = list.slice(0, state.shown);
    $("grid").innerHTML = page.map(cardHtml).join("");
    $("empty").hidden = list.length > 0;
    $("more").hidden = list.length <= state.shown;
    const what = state.cat === "All" ? (state.sort === "views" ? "Popular videos" : "Latest videos") : state.cat;
    $("heading").textContent = state.query ? `Results for “${state.query}”` : what;
    $("subheading").textContent = [
      langLabel(state.lang),
      state.query && state.cat !== "All" ? state.cat : "",
      `${list.length.toLocaleString()} video${list.length === 1 ? "" : "s"}`,
    ].filter(Boolean).join(" · ");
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
    $("watchInfo").innerHTML = metaHtml([v.channel, v.language, formatViews(v.views), timeAgo(v.published)]);
    $("watchYoutube").href = `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
    $("watchDesc").textContent = v.description || "";
    $("watchDescBox").hidden = !v.description;
    $("watchDescBox").open = false;
    document.body.classList.add("watching");
    setCollapsed(false);
    document.title = v.title ? `${v.title} – Gospel Tube` : "Gospel Tube";

    // Up next: same language first, then others; skip the current video.
    const same = regular().filter((x) => x.id !== id && x.language === v.language);
    const sameChannelFirst = [...same.filter((x) => x.channelId === v.channelId).slice(0, 6), ...same.filter((x) => x.channelId !== v.channelId)];
    const next = (sameChannelFirst.length ? sameChannelFirst : regular().filter((x) => x.id !== id)).slice(0, 20);
    $("upNextTitle").textContent = v.language ? `More ${v.language} videos` : "Up next";
    $("upNext").innerHTML = next
      .map(
        (x) => `
        <a class="mini" href="#v=${x.id}">
          <div class="thumb"><img src="${thumb(x.id)}" alt="" loading="lazy" /></div>
          <div><h3 title="${escapeHtml(x.title)}">${escapeHtml(x.title)}</h3><div class="meta">${escapeHtml(x.channel)}<br>${metaHtml([formatViews(x.views), timeAgo(x.published)])}</div></div>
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
    document.body.classList.remove("watching");
    if (wasWatching) window.scrollTo({ top: state.scroll || 0 });
    document.title = "Gospel Tube – Christian gospel videos in every language";
  }

  // ---------- Shorts (vertical, swipe up/down) ----------
  const SHORTS_BATCH = 15;
  const shorts = { list: [], rendered: 0, current: null, open: false, observer: null, moreObserver: null };

  function shortsLangOptions() {
    const counts = {};
    for (const v of allShorts()) counts[v.language] = (counts[v.language] || 0) + 1;
    const langs = state.languages.filter((l) => counts[l]);
    const lang = langs.includes(state.lang) ? state.lang : "All";
    $("shortsLang").innerHTML = ["All", ...langs]
      .map((l) => `<option value="${escapeHtml(l)}"${l === lang ? " selected" : ""}>${escapeHtml(l === "All" ? "All languages" : l)} (${l === "All" ? allShorts().length : counts[l]})</option>`)
      .join("");
    return lang;
  }

  function shortHtml(v) {
    return `
      <div class="short" data-id="${v.id}">
        <div class="short-frame">
          <img src="${shortThumb(v.id)}" alt="" loading="lazy" />
          <button class="short-play" aria-label="Play"><svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7L8 5Z"/></svg></button>
        </div>
        <div class="short-info">
          <h3>${escapeHtml(v.title)}</h3>
          <p>${escapeHtml([v.channel, v.language].filter(Boolean).join(" • "))}</p>
        </div>
      </div>`;
  }

  function renderMoreShorts() {
    const feed = $("shortsFeed");
    const next = shorts.list.slice(shorts.rendered, shorts.rendered + SHORTS_BATCH);
    if (!next.length) return;
    feed.insertAdjacentHTML("beforeend", next.map(shortHtml).join(""));
    shorts.rendered += next.length;
    const items = feed.querySelectorAll(".short");
    items.forEach((el) => shorts.observer.observe(el));
    shorts.moreObserver.disconnect();
    shorts.moreObserver.observe(items[items.length - 1]);
  }

  function playShort(el) {
    if (!el || shorts.current === el) return;
    stopShort();
    shorts.current = el;
    const id = el.dataset.id;
    const frame = document.createElement("iframe");
    frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&loop=1&playlist=${id}&rel=0&modestbranding=1`;
    frame.title = "YouTube Short";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    el.querySelector(".short-frame").appendChild(frame);
    el.classList.add("playing");
    $("shortsYt").href = `https://www.youtube.com/shorts/${id}`;
    history.replaceState("", "", `#shorts=${id}`);
  }

  function stopShort() {
    if (!shorts.current) return;
    shorts.current.querySelector("iframe")?.remove();
    shorts.current.classList.remove("playing");
    shorts.current = null;
  }

  function buildShorts(startId) {
    const lang = shortsLangOptions();
    shorts.list = allShorts().filter((v) => lang === "All" || v.language === lang);
    if (startId) {
      const start = state.videos.find((v) => v.id === startId);
      shorts.list = shorts.list.filter((v) => v.id !== startId);
      shorts.list.unshift(start || { id: startId, title: "", channel: "", language: "" });
    }
    shorts.rendered = 0;
    shorts.current = null;
    const feed = $("shortsFeed");
    feed.innerHTML = "";
    feed.scrollTop = 0;
    if (!shorts.list.length) {
      feed.innerHTML = `<div class="shorts-empty">No Shorts in this language yet. Choose another language above.</div>`;
      return;
    }
    renderMoreShorts();
  }

  function openShorts(startId) {
    if (!shorts.observer) {
      shorts.observer = new IntersectionObserver(
        (entries) => entries.forEach((e) => e.isIntersecting && e.intersectionRatio >= 0.6 && playShort(e.target)),
        { root: $("shortsFeed"), threshold: [0.6] }
      );
      shorts.moreObserver = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && renderMoreShorts(), {
        root: $("shortsFeed"),
        rootMargin: "200% 0px",
      });
    }
    if (shorts.open && (!startId || shorts.current?.dataset.id === startId)) return;
    if (!$("watch").hidden) closeVideo();
    shorts.open = true;
    $("shorts").hidden = false;
    document.body.classList.add("shorts-open");
    setNav("shorts");
    buildShorts(startId);
    $("shortsFeed").focus?.();
  }

  function closeShorts() {
    if (!shorts.open) return;
    stopShort();
    shorts.open = false;
    $("shorts").hidden = true;
    $("shortsFeed").innerHTML = "";
    document.body.classList.remove("shorts-open");
    setNav("home");
  }

  function stepShort(dir) {
    const feed = $("shortsFeed");
    feed.scrollBy({ top: dir * feed.clientHeight, behavior: "smooth" });
  }

  // ---------- sticky header: hide the top row while scrolling down on phones ----------
  const phone = matchMedia("(max-width: 760px)");
  let lastY = window.scrollY;
  let ticking = false;
  function setCollapsed(on) {
    $("appbar").classList.toggle("collapsed", !!on);
  }
  function onScroll() {
    const y = window.scrollY;
    $("appbar").classList.toggle("scrolled", y > 4);
    if (!phone.matches || document.body.classList.contains("watching") || document.activeElement === $("search")) {
      setCollapsed(false);
    } else if (y < 80) {
      setCollapsed(false);
    } else if (y > lastY + 8) {
      setCollapsed(true);
    } else if (y < lastY - 8) {
      setCollapsed(false);
    }
    if (Math.abs(y - lastY) > 8 || y < 80) lastY = y;
    ticking = false;
  }
  window.addEventListener("scroll", () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(onScroll);
    }
  }, { passive: true });

  // ---------- language sheet ----------
  function filterLangList() {
    const q = $("langFilter").value.trim().toLowerCase();
    $("langList").querySelectorAll(".lang-opt").forEach((b) => {
      b.hidden = !!q && !b.dataset.name.includes(q) && !(b.dataset.lang === "All" && "all languages".includes(q));
    });
  }
  function openLangSheet() {
    const d = $("langSheet");
    $("langFilter").value = "";
    filterLangList();
    if (typeof d.showModal === "function") d.showModal();
    else d.setAttribute("open", "");
    d.querySelector(".lang-opt.active")?.scrollIntoView({ block: "center" });
  }
  function closeLangSheet() {
    const d = $("langSheet");
    if (typeof d.close === "function") d.close();
    else d.removeAttribute("open");
  }
  function chooseLanguage(lang) {
    state.lang = lang;
    state.autoLang = false;
    localStorage.setItem("gt-lang", state.lang);
    state.shown = PAGE_SIZE;
    renderLanguages();
    renderGrid();
    showRegionNote();
    goBrowse();
    window.scrollTo({ top: 0 });
  }

  function setNav(which) {
    $("navHome").classList.toggle("active", which === "home");
    $("navShorts").classList.toggle("active", which === "shorts");
  }

  function route() {
    const m = location.hash.match(/^#v=([\w-]{11})$/);
    const s = location.hash.match(/^#shorts(?:=([\w-]{11}))?$/);
    if (s) {
      openShorts(s[1]);
      return;
    }
    closeShorts();
    if (m) openVideo(m[1]);
    else closeVideo();
  }

  function goBrowse() {
    if (location.hash) history.pushState("", "", location.pathname + location.search);
    closeShorts();
    closeVideo();
  }

  // ---------- regional language (automatic, no questions asked) ----------
  // 1) the visitor's browser language, 2) their approximate region from their internet address (GeoJS).
  const BROWSER_LANG = {
    ta: "Tamil", hi: "Hindi", ml: "Malayalam", te: "Telugu", kn: "Kannada", mr: "Marathi", gu: "Gujarati",
    bn: "Bengali", pa: "Punjabi", ur: "Urdu", ne: "Nepali", si: "Sinhala", or: "Odia", lus: "Mizo",
    es: "Spanish", pt: "Portuguese", fr: "French", de: "German", it: "Italian", nl: "Dutch", pl: "Polish",
    ro: "Romanian", ru: "Russian", uk: "Ukrainian", ko: "Korean", zh: "Chinese", ja: "Japanese",
    id: "Indonesian", ms: "Indonesian", tl: "Tagalog", fil: "Tagalog", vi: "Vietnamese", th: "Thai", my: "Burmese",
    ar: "Arabic", fa: "Persian", sw: "Swahili", am: "Amharic", zu: "Zulu", yo: "Yoruba", ig: "Igbo", ak: "Twi",
    rw: "Kinyarwanda", sn: "Shona", ln: "Lingala", ht: "Haitian Creole",
  };
  const INDIA_STATES = {
    "tamil nadu": "Tamil", puducherry: "Tamil", pondicherry: "Tamil", kerala: "Malayalam", lakshadweep: "Malayalam",
    "andhra pradesh": "Telugu", telangana: "Telugu", karnataka: "Kannada", maharashtra: "Marathi", goa: "Marathi",
    gujarat: "Gujarati", odisha: "Odia", orissa: "Odia", "west bengal": "Bengali", tripura: "Bengali",
    punjab: "Punjabi", mizoram: "Mizo", meghalaya: "Khasi", nagaland: "Nagamese", sikkim: "Nepali",
  };
  const COUNTRY_LANG = {
    IN: "Hindi", PK: "Urdu", NP: "Nepali", BD: "Bengali", LK: "Sinhala", MM: "Burmese", TH: "Thai",
    BR: "Portuguese", PT: "Portuguese", AO: "Portuguese", MZ: "Portuguese",
    FR: "French", BE: "French", CI: "French", SN: "French", CM: "French", BJ: "French", TG: "French", HT: "Haitian Creole",
    CD: "French", CG: "French", ZW: "Shona", DE: "German", AT: "German", CH: "German", IT: "Italian", NL: "Dutch", PL: "Polish",
    RO: "Romanian", MD: "Romanian", RU: "Russian", BY: "Russian", KZ: "Russian", UA: "Ukrainian",
    KR: "Korean", CN: "Chinese", TW: "Chinese", HK: "Chinese", MO: "Chinese", JP: "Japanese", ID: "Indonesian",
    PH: "Tagalog", VN: "Vietnamese", IR: "Persian", AF: "Persian", KE: "Swahili", TZ: "Swahili", RW: "Kinyarwanda",
    BI: "Kinyarwanda", ET: "Amharic", ZA: "Zulu", GH: "Twi",
  };
  for (const c of "ES MX AR CO CL PE VE EC GT CU BO DO HN PY SV NI CR PA UY PR GQ".split(" ")) COUNTRY_LANG[c] = "Spanish";
  for (const c of "EG SA AE JO LB SY IQ KW QA BH OM YE PS LY TN DZ MA SD".split(" ")) COUNTRY_LANG[c] = "Arabic";

  async function detectRegionalLanguage(available) {
    const ok = (l) => (l && available.includes(l) ? l : null);
    // Browser language (only if it is not English, since English is used everywhere).
    for (const tag of navigator.languages || [navigator.language || ""]) {
      const code = String(tag).toLowerCase().split("-")[0];
      if (code === "en") continue;
      const l = ok(BROWSER_LANG[code]);
      if (l) return l;
    }
    // Cached result from an earlier visit (kept for 7 days).
    try {
      const c = JSON.parse(localStorage.getItem("gt-geo") || "null");
      if (c && Date.now() - c.t < 7 * 864e5) return ok(c.lang);
    } catch {}
    // Approximate region from the internet address.
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      const geo = await fetch("https://get.geojs.io/v1/ip/geo.json", { signal: ctrl.signal }).then((r) => r.json());
      clearTimeout(timer);
      const country = String(geo.country_code || "").toUpperCase();
      const region = String(geo.region || "").toLowerCase();
      let lang = null;
      if (country === "IN") lang = ok(INDIA_STATES[region]) || ok("Hindi");
      else if (country === "LK" && /northern|eastern/.test(region)) lang = ok("Tamil");
      else if (country === "NG") lang = /lagos|oyo|ogun|osun|ondo|ekiti|kwara/.test(region) ? ok("Yoruba") : /anambra|enugu|imo|abia|ebonyi/.test(region) ? ok("Igbo") : ok("English");
      else lang = ok(COUNTRY_LANG[country]);
      if (!lang && ["US", "GB", "CA", "AU", "NZ", "IE", "SG", "UG", "ZM", "ZW", "JM", "TT", "MW", "LR", "SL"].includes(country)) lang = ok("English");
      localStorage.setItem("gt-geo", JSON.stringify({ t: Date.now(), lang }));
      return lang;
    } catch {
      return null;
    }
  }

  function showRegionNote() {
    const note = $("regionNote");
    if (!state.autoLang || state.lang === "All") {
      note.hidden = true;
      return;
    }
    note.hidden = false;
    note.innerHTML = `Showing <b>${escapeHtml(state.lang)}</b> videos for your region.<button id="showAllLangs">Show all languages</button>`;
  }

  // ---------- events ----------
  $("regionNote").addEventListener("click", (e) => {
    if (!e.target.closest("#showAllLangs")) return;
    state.lang = "All";
    state.autoLang = false;
    localStorage.setItem("gt-lang", "All");
    state.shown = PAGE_SIZE;
    renderLanguages();
    renderGrid();
    showRegionNote();
  });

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
    if (btn) chooseLanguage(btn.dataset.lang);
  });
  $("langList").addEventListener("click", (e) => {
    const btn = e.target.closest(".lang-opt");
    if (!btn) return;
    closeLangSheet();
    chooseLanguage(btn.dataset.lang);
  });
  $("langFilter").addEventListener("input", filterLangList);
  $("langFilter").addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault(); // otherwise the Enter key re-opens the sheet from the focused menu button
    const first = [...$("langList").querySelectorAll(".lang-opt")].find((b) => !b.hidden);
    if (first) first.click();
  });
  $("langSheetClose").addEventListener("click", closeLangSheet);
  $("langSheet").addEventListener("click", (e) => {
    if (e.target === $("langSheet")) closeLangSheet(); // tap on the dimmed backdrop
  });
  $("langBtn").addEventListener("click", openLangSheet);
  $("navLang").addEventListener("click", openLangSheet);
  $("navSearch").addEventListener("click", () => {
    if (shorts.open || !$("watch").hidden) goBrowse();
    setCollapsed(false);
    window.scrollTo({ top: 0 });
    $("search").focus();
  });
  $("backBtn").addEventListener("click", () => {
    goBrowse(); // returns to the list at the same scroll spot
  });
  $("watchShare").addEventListener("click", async () => {
    const url = $("watchYoutube").href;
    const title = $("watchTitle").textContent;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        $("watchShare").querySelector("span").textContent = "Link copied";
        setTimeout(() => ($("watchShare").querySelector("span").textContent = "Share"), 1800);
      }
    } catch {}
  });

  // Hide broken thumbnails so the placeholder shows instead of a broken-image icon.
  document.addEventListener("error", (e) => {
    if (e.target.tagName === "IMG") e.target.classList.add("broken");
  }, true);

  let typing;
  $("search").addEventListener("input", (e) => {
    $("searchClear").hidden = !e.target.value;
    clearTimeout(typing);
    typing = setTimeout(() => {
      state.query = e.target.value.trim();
      state.shown = PAGE_SIZE;
      renderGrid();
      if (!$("watch").hidden) goBrowse();
    }, 200);
  });
  $("searchClear").addEventListener("click", () => {
    $("search").value = "";
    $("searchClear").hidden = true;
    state.query = "";
    state.shown = PAGE_SIZE;
    renderGrid();
    $("search").focus();
  });
  $("searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    $("search").blur();
    state.query = $("search").value.trim();
    state.shown = PAGE_SIZE;
    renderGrid();
    goBrowse();
  });

  document.querySelector(".sort").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-sort]");
    if (!btn) return;
    state.sort = btn.dataset.sort;
    document.querySelectorAll(".sort button").forEach((b) => b.classList.toggle("active", b === btn));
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
    $("searchClear").hidden = true;
    state.shown = PAGE_SIZE;
    renderGrid();
    goBrowse();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // Shorts controls
  $("shortsClose").addEventListener("click", () => goBrowse());
  $("shortsUp").addEventListener("click", () => stepShort(-1));
  $("shortsDown").addEventListener("click", () => stepShort(1));
  $("shortsLang").addEventListener("change", (e) => {
    state.lang = e.target.value;
    state.autoLang = false;
    localStorage.setItem("gt-lang", state.lang);
    renderLanguages();
    renderGrid();
    showRegionNote();
    stopShort();
    buildShorts(null);
  });
  $("shortsFeed").addEventListener("click", (e) => {
    const btn = e.target.closest(".short-play");
    if (btn) {
      const el = btn.closest(".short");
      shorts.current = null;
      playShort(el);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (!shorts.open) return;
    if (e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); stepShort(1); }
    else if (e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); stepShort(-1); }
    else if (e.key === "Escape") goBrowse();
  });
  $("navHome").addEventListener("click", (e) => {
    e.preventDefault();
    const wasHome = !shorts.open && $("watch").hidden;
    goBrowse();
    window.scrollTo({ top: 0, behavior: wasHome ? "smooth" : "auto" });
  });

  window.addEventListener("hashchange", route);

  // ---------- start ----------
  fetch("data/videos.json", { cache: "no-cache" })
    .then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(async (data) => {
      state.videos = data.videos || [];
      state.languages = data.languages || [...new Set(state.videos.map((v) => v.language))].sort();
      // Put English first, keep the rest alphabetical.
      state.languages.sort((a, b) => (a === "English" ? -1 : b === "English" ? 1 : a.localeCompare(b)));
      const ORDER = ["Worship & Songs", "Preaching & Sermons", "Street Preaching & Evangelism", "Testimonies & Missions", "Christian TV", "Bible Teaching", "Kids", "Movies & Series"];
      const found = data.categories || [...new Set(state.videos.map((v) => v.category))];
      state.categories = [...ORDER.filter((c) => found.includes(c)), ...found.filter((c) => !ORDER.includes(c))];
      renderCategories();
      // First visit (no language chosen yet): pick the visitor's regional language automatically.
      if (!localStorage.getItem("gt-lang")) {
        const regional = await detectRegionalLanguage(state.languages);
        if (regional) {
          state.lang = regional;
          state.autoLang = true;
        }
      }
      showRegionNote();
      $("status").hidden = true;
      if (data.updated) $("updated").textContent = "Videos updated " + timeAgo(data.updated) + ".";
      renderLanguages();
      renderGrid();
      route();
    })
    .catch((err) => {
      $("status").innerHTML = "";
      $("status").textContent = "Sorry, the videos could not be loaded. Please refresh the page. (" + err.message + ")";
    });
})();
