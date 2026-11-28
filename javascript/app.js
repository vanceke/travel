(function () {
  const DEFAULT_TITLE = "我的旅遊筆記";
  const SECTIONS = [
    ["overview", "行程總覽"],
    ["itinerary", "每日行程"],
    ["stay", "住宿"],
    ["transport", "交通"],
    ["food", "美食"],
    ["sights", "景點"],
    ["costs", "花費"],
    ["reflection", "心得"],
    ["album", "相簿"],
    ["misc", "其他"]
  ];

  const state = {
    site: null,
    trips: [],
    errors: [],
    carouselIndex: 0,
    touchX: null,
    composing: false
  };

  document.addEventListener("DOMContentLoaded", init);

  async function init() {
    bindShell();
    try {
      const site = await fetchJson("data/site.json");
      const manifest = await fetchJson("data/manifest.json");
      state.site = site;
      applySiteChrome();
      const loaded = await Promise.all(manifestPaths(manifest).map(loadTrip));
      loaded.forEach(function (result) {
        if (result.trip) state.trips.push(result.trip);
        else if (result.error) state.errors.push(result.error);
      });
      state.trips.sort(function (a, b) {
        return String(b.startDate).localeCompare(String(a.startDate));
      });
    } catch (error) {
      state.errors.push("讀不到 data/site.json 或 data/manifest.json。請用靜態伺服器開啟網站，不要直接點開檔案。");
    }
    render();
  }

  function manifestPaths(manifest) {
    const list = manifest && Array.isArray(manifest.trips) ? manifest.trips : [];
    return list.map(function (item) {
      return typeof item === "string" ? item : item && item.path;
    }).filter(Boolean);
  }

  async function fetchJson(path) {
    const response = await fetch(path);
    if (!response.ok) {
      throw new Error(path);
    }
    return response.json();
  }

  async function loadTrip(path) {
    try {
      const data = await fetchJson(path);
      return { trip: prepareTrip(data, path) };
    } catch (error) {
      return { error: "無法讀取 " + path + "。請確認 JSON 沒有多逗號，且路徑寫在 data/manifest.json。" };
    }
  }

  function prepareTrip(data, path) {
    const trip = Object.assign({}, data, {
      baseDir: path.replace(/\/[^/]*$/, "")
    });
    if (!trip.id) trip.id = trip.baseDir.split("/").pop();
    if (!trip.countrySlug) trip.countrySlug = trip.id;
    trip._searchText = TravelSearch.buildSearchDocument(trip).text;
    return trip;
  }

  function bindShell() {
    document.body.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeydown);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointerup", onPointerUp);
    window.addEventListener("popstate", function () {
      render();
    });
    document.getElementById("search-form").addEventListener("submit", onSearchSubmit);
    const searchInput = document.getElementById("search-input");
    searchInput.addEventListener("compositionstart", function () {
      state.composing = true;
    });
    searchInput.addEventListener("compositionend", function (event) {
      state.composing = false;
      onSearchInput(event);
    });
    searchInput.addEventListener("input", onSearchInput);
    document.getElementById("menu-button").addEventListener("click", toggleNav);
    document.getElementById("backdrop").addEventListener("click", closeNav);
    window.addEventListener("resize", function () {
      if (window.innerWidth > 860) closeNav();
      else syncNavA11y();
    });
    syncNavA11y();
  }

  let searchTimer = 0;

  function onSearchInput(event) {
    if (state.composing || event.isComposing) return;
    const q = event.target.value.trim();
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(function () {
      const route = parseRoute();
      if (!q) {
        if (route.name !== "search") return;
        history.pushState(null, "", "index.html");
        render({ keepScroll: true });
        return;
      }
      const href = searchHref(q);
      if (route.name === "search") history.replaceState(null, "", href);
      else history.pushState(null, "", href);
      render({ keepScroll: true });
    }, 160);
  }

  function onSearchSubmit(event) {
    event.preventDefault();
    window.clearTimeout(searchTimer);
    const q = document.getElementById("search-input").value.trim();
    if (!q) {
      history.pushState(null, "", "index.html");
    } else {
      history.pushState(null, "", searchHref(q));
    }
    closeNav();
    render();
  }

  function onClick(event) {
    const daysButton = event.target.closest("[data-days]");
    if (daysButton) {
      const open = daysButton.getAttribute("data-days") === "open";
      document.querySelectorAll("details.day").forEach(function (day) {
        day.open = open;
      });
      return;
    }

    const prev = event.target.closest("[data-carousel-prev]");
    const next = event.target.closest("[data-carousel-next]");
    const dot = event.target.closest("[data-carousel-go]");
    if (prev || next || dot) {
      event.preventDefault();
      if (dot) showSlide(Number(dot.getAttribute("data-carousel-go")));
      else showSlide(state.carouselIndex + (next ? 1 : -1));
      return;
    }

    const link = event.target.closest("a[href]");
    if (!link || link.target === "_blank") return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !isAppDocument(url.pathname)) return;
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
    event.preventDefault();
    history.pushState(null, "", url.pathname + url.search + url.hash);
    closeNav();
    render();
  }

  function onKeydown(event) {
    if (event.key === "Escape") {
      closeNav();
      return;
    }
    if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && event.target.closest(".carousel")) {
      event.preventDefault();
      showSlide(state.carouselIndex + (event.key === "ArrowRight" ? 1 : -1));
    }
  }

  function onPointerDown(event) {
    if (!event.target.closest(".slides")) return;
    state.touchX = event.clientX;
  }

  function onPointerUp(event) {
    if (state.touchX == null || !event.target.closest(".carousel")) {
      state.touchX = null;
      return;
    }
    const delta = event.clientX - state.touchX;
    state.touchX = null;
    if (Math.abs(delta) < 40) return;
    showSlide(state.carouselIndex + (delta < 0 ? 1 : -1));
  }

  function isAppDocument(pathname) {
    return pathname === "/" || pathname.endsWith("/") || pathname.endsWith("/index.html");
  }

  function parseRoute() {
    const params = new URLSearchParams(location.search);
    const trip = params.get("trip");
    const country = params.get("country");
    const q = params.get("q");
    if (trip) return { name: "trip", id: trip };
    if (country) return { name: "country", slug: country };
    if (q) return { name: "search", q: q };
    return { name: "home" };
  }

  function searchHref(q) {
    return "index.html?q=" + encodeURIComponent(q);
  }

  function countryHref(slug) {
    return "index.html?country=" + encodeURIComponent(slug);
  }

  function tripHref(id) {
    return "index.html?trip=" + encodeURIComponent(id);
  }

  function countries() {
    const map = new Map();
    state.trips.forEach(function (trip) {
      const slug = trip.countrySlug || "unknown";
      if (!map.has(slug)) {
        map.set(slug, { slug: slug, name: trip.country || slug, trips: [] });
      }
      map.get(slug).trips.push(trip);
    });
    return Array.from(map.values());
  }

  function findTrip(id) {
    return state.trips.find(function (trip) {
      return trip.id === id;
    }) || null;
  }

  function render(options) {
    const route = parseRoute();
    renderNav(route);
    document.getElementById("main").innerHTML = viewFor(route);
    syncTitle(route);
    syncSearchInput(route);
    state.carouselIndex = 0;
    if (!options || !options.keepScroll) scrollRoute();
  }

  function viewFor(route) {
    switch (route.name) {
      case "home":
        return viewHome();
      case "country":
        return viewCountry(route.slug);
      case "trip":
        return viewTrip(route.id);
      case "search":
        return viewSearch(route.q);
      default:
        return viewMissing("無法顯示這個頁面", "請從首頁重新選一篇行程。");
    }
  }

  function viewHome() {
    const site = state.site || {};
    const ordered = featuredFirst(state.trips);
    const cards = ordered.length
      ? '<div class="card-grid">' + ordered.map(function (trip, index) {
        return card(trip, { featured: index === 0 });
      }).join("") + "</div>"
      : '<p class="callout quiet">還沒有行程。請看 README 的「如何新增一篇旅遊文章」。</p>';
    return pageHead("最新行程", "最近的旅行", site.description || "") + errorBanner() + cards;
  }

  function viewCountry(slug) {
    const country = countries().find(function (item) {
      return item.slug === slug;
    });
    if (!country) {
      return viewMissing("找不到這個國家", "側欄只會列出行程資料裡寫過的國家。");
    }
    const cards = '<div class="card-grid">' + country.trips.map(function (trip) {
      return card(trip);
    }).join("") + "</div>";
    return pageHead("國家", country.name, country.trips.length + " 篇行程") + cards;
  }

  function viewSearch(q) {
    const results = TravelSearch.searchTrips(state.trips, q);
    const list = results.length
      ? '<div class="card-grid">' + results.map(function (result) {
        return card(result.trip, { snippet: result.snippet });
      }).join("") + "</div>"
      : '<p class="callout quiet">沒有符合「' + escapeHtml(q) + '」的行程。可以改搜國家、店名或景點。</p>';
    return pageHead("搜尋", "「" + q + "」", "找到 " + results.length + " 篇") + list;
  }

  function viewTrip(id) {
    const trip = findTrip(id);
    if (!trip) return viewMissing("找不到這篇行程", "請確認網址上的 trip 是否寫在行程資料的 id。");
    const country = countries().find(function (item) {
      return item.slug === trip.countrySlug;
    });
    const countryLink = country
      ? '<a href="' + countryHref(country.slug) + '">' + escapeHtml(country.name) + "</a>"
      : escapeHtml(trip.country || "");
    return '<article class="article">' +
      '<p class="crumbs"><a href="index.html">首頁</a> / ' + countryLink + " / " + escapeHtml(trip.title) + "</p>" +
      sectionNav() +
      '<section class="section" id="overview">' + renderOverview(trip) + "</section>" +
      '<section class="section" id="itinerary"><h2>每日行程</h2>' + renderItinerary(trip) + "</section>" +
      '<section class="section" id="stay"><h2>住宿資訊</h2>' + renderHotels(trip) + "</section>" +
      '<section class="section" id="transport"><h2>交通資訊</h2>' + renderTransport(trip.transport) + "</section>" +
      '<section class="section" id="food"><h2>美食推薦</h2>' + renderFood(trip.food) + "</section>" +
      '<section class="section" id="sights"><h2>景點介紹</h2>' + renderSights(trip.sights) + "</section>" +
      '<section class="section" id="costs"><h2>花費統計</h2>' + renderCosts(trip.costs) + "</section>" +
      '<section class="section" id="reflection"><h2>旅遊心得</h2>' + renderReflection(trip.reflection) + "</section>" +
      '<section class="section" id="album"><h2>相簿</h2>' + renderAlbum(trip) + "</section>" +
      '<section class="section" id="misc"><h2>其他</h2>' + renderMisc(trip.misc) + "</section>" +
      "</article>";
  }

  function viewMissing(title, text) {
    return '<header class="page-head"><h1>' + escapeHtml(title) + "</h1><p class=\"lede\">" +
      escapeHtml(text) + '</p><p><a href="index.html">回首頁</a></p></header>';
  }

  function pageHead(eyebrow, title, lede) {
    return '<header class="page-head"><p class="eyebrow">' + escapeHtml(eyebrow) + "</p><h1>" +
      escapeHtml(title) + "</h1>" + (lede ? '<p class="lede">' + escapeHtml(lede) + "</p>" : "") + "</header>";
  }

  function errorBanner() {
    if (!state.errors.length) return "";
    return '<div class="callout warning">' + state.errors.map(function (error) {
      return "<p>" + escapeHtml(error) + "</p>";
    }).join("") + "</div>";
  }

  function featuredFirst(trips) {
    return trips.slice().sort(function (a, b) {
      if (Boolean(a.featured) === Boolean(b.featured)) return 0;
      return a.featured ? -1 : 1;
    });
  }

  function card(trip, options) {
    const opts = options || {};
    const media = resolveMedia(trip, trip.cover);
    const image = media
      ? '<div class="card-media">' + badge(media) + '<img src="' + escapeHtml(media.src) + '" alt="' + escapeHtml(media.alt || trip.title) + '"></div>'
      : "";
    const copy = opts.snippet
      ? '<p class="snippet">' + escapeHtml(opts.snippet) + "</p>"
      : '<p class="summary">' + escapeHtml(trip.summary || "") + "</p>";
    return '<a class="card' + (opts.featured ? " featured" : "") + '" href="' + tripHref(trip.id) + '">' +
      image +
      '<div class="card-body"><p class="eyebrow">' + escapeHtml(trip.country || "") + "</p><h2>" +
      escapeHtml(trip.title || "未命名行程") + "</h2>" + metaHtml(trip) +
      copy + "</div></a>";
  }

  function metaHtml(trip) {
    const bits = [];
    if (trip.dateRange) bits.push("<span>" + escapeHtml(trip.dateRange) + "</span>");
    const length = dayNight(trip);
    if (length) bits.push('<span class="meta-length">' + escapeHtml(length) + "</span>");
    if (!bits.length) return "";
    return '<p class="meta">' + bits.join('<span aria-hidden="true">·</span>') + "</p>";
  }

  function dayNight(trip) {
    const parts = [];
    if (trip.dayCount) parts.push(trip.dayCount + " 天");
    if (trip.nightCount) parts.push(trip.nightCount + " 夜");
    return parts.join(" ");
  }

  function sectionNav() {
    return '<nav class="section-nav" aria-label="本篇目錄">' + SECTIONS.map(function (item) {
      return '<a href="#' + item[0] + '">' + item[1] + "</a>";
    }).join("") + "</nav>";
  }

  function renderOverview(trip) {
    const cover = figure(trip, trip.cover, "hero-frame");
    return '<p class="eyebrow">' + escapeHtml(trip.country || "") + "</p><h1>" + escapeHtml(trip.title || "") + "</h1>" +
      '<dl class="facts">' +
      fact("日期", trip.dateRange) +
      fact("天數", dayNight(trip)) +
      fact("估計總花費", trip.estimatedCost || "待補") +
      fact("同行", trip.group || "待補") +
      "</dl>" + cover + '<div class="prose">' + paragraphs(trip.intro) + "</div>";
  }

  function fact(label, value) {
    return "<div><dt>" + escapeHtml(label) + "</dt><dd>" + textOrPending(value) + "</dd></div>";
  }

  function renderItinerary(trip) {
    const days = trip.itinerary || [];
    if (!days.length) return '<p class="callout quiet">每日行程待補。</p>';
    const actions = '<div class="day-actions"><button type="button" data-days="open">全部展開</button><button type="button" data-days="close">全部收合</button></div>';
    return actions + days.map(function (day, index) {
      const slots = (day.slots || []).map(function (slot) {
        return renderSlot(trip, slot);
      }).join("");
      return '<details class="day' + (day.placeholder ? " is-placeholder" : "") + '"' + (index === 0 ? " open" : "") + ">" +
        "<summary><span class=\"day-label\">" + escapeHtml(day.label || "Day") + "</span>" +
        '<span class="day-heading"><span class="day-date">' + escapeHtml(day.dateLabel || "") + "</span>" +
        '<h3 class="day-title">' + escapeHtml(day.title || "") + "</h3></span>" +
        '<span class="chevron" aria-hidden="true"></span></summary>' +
        '<div class="day-body"><ol class="timeline">' + slots + "</ol></div></details>";
    }).join("");
  }

  function renderSlot(trip, slot) {
    const time = slot.time
      ? "<time>" + escapeHtml(slot.time) + "</time>"
      : '<time class="pending">—</time>';
    const transport = noteBlock("交通", slot.transport, "");
    const tips = noteBlock("提醒", slot.tips, " tip");
    const images = (slot.images || []).map(function (image) {
      return figure(trip, image, "frame");
    }).join("");
    return '<li class="slot">' + time + "<div><h4>" + escapeHtml(slot.title || "") + "</h4>" +
      paragraphs(slot.paragraphs) + transport + tips + images + "</div></li>";
  }

  function noteBlock(label, lines, extraClass) {
    if (!lines || !lines.length) return "";
    return '<div class="slot-note' + extraClass + '"><p class="note-label">' + label + "</p>" + paragraphs(lines) + "</div>";
  }

  function renderHotels(trip) {
    const hotels = trip.hotels || [];
    if (!hotels.length) return '<p class="callout quiet">住宿資訊待補。</p>';
    return '<div class="stack">' + hotels.map(function (hotel) {
      const booking = safeHttpUrl(hotel.booking);
      const bookingHtml = booking
        ? '<p><a href="' + escapeHtml(booking) + '" target="_blank" rel="noopener noreferrer">訂房連結</a></p>'
        : '<p class="pending">訂房連結待補</p>';
      return '<article class="info-card"><h3>' + escapeHtml(hotel.name || "飯店待補") + "</h3>" +
        line("地點", hotel.location) +
        line("入住", hotel.nights) +
        line("價位", hotel.price || "待補") +
        '<div class="pros-cons"><div><h4>優點</h4>' + bulletList(hotel.pros) + "</div><div><h4>缺點</h4>" +
        bulletList(hotel.cons) + "</div></div>" + bookingHtml + "</article>";
    }).join("") + "</div>";
  }

  function renderTransport(transport) {
    if (!transport) return '<p class="callout quiet">交通資訊待補。</p>';
    return '<p class="group-label">往返</p><div class="stack">' + blocks(transport.roundTrip) +
      '</div><p class="group-label">當地交通</p><div class="stack">' + blocks(transport.local) + "</div>";
  }

  function blocks(items) {
    if (!items || !items.length) return '<p class="callout quiet">待補。</p>';
    return items.map(function (item) {
      return '<article class="info-card"><h3>' + escapeHtml(item.title || "") + '</h3><div class="prose">' +
        paragraphs(item.paragraphs) + "</div></article>";
    }).join("");
  }

  function renderFood(food) {
    const meals = food || [];
    if (!meals.length) return '<p class="callout quiet">美食推薦待補。</p>';
    const scheduled = meals.filter(function (item) { return !item.optional; });
    const optional = meals.filter(function (item) { return item.optional; });
    return foodGroup("正餐", scheduled) + (optional.length ? foodGroup("順路可選，不是正餐", optional) : "");
  }

  function foodGroup(label, items) {
    return '<p class="group-label">' + escapeHtml(label) + '</p><div class="stack">' + items.map(function (item) {
      const tag = item.optional ? '<span class="tag">不在正餐</span>' : "";
      return '<article class="info-card"><h3>' + escapeHtml(item.name || "") + tag + "</h3>" +
        line("時段", item.when) +
        line("推薦", item.dishes || "待補") +
        line("價錢", item.price || "待補") +
        line("地點", item.location) +
        (item.notes ? '<p>' + escapeHtml(item.notes) + "</p>" : "") +
        "</article>";
    }).join("") + "</div>";
  }

  function renderSights(sights) {
    const list = sights || [];
    if (!list.length) return '<p class="callout quiet">景點介紹待補。</p>';
    return '<div class="stack">' + list.map(function (sight) {
      const tag = sight.optional ? '<span class="tag">不在主行程</span>' : "";
      return '<article class="info-card"><h3>' + escapeHtml(sight.name || "") + tag + "</h3>" +
        (sight.when ? '<p class="meta">' + escapeHtml(sight.when) + "</p>" : "") +
        '<p>' + escapeHtml(sight.text || "待補") + "</p></article>";
    }).join("") + "</div>";
  }

  function renderCosts(costs) {
    const data = costs || {};
    const items = data.items || [];
    const note = data.note ? '<p class="fine">' + escapeHtml(data.note) + "</p>" : "";
    const rows = items.map(function (item) {
      return "<tr><td>" + escapeHtml(item.item || "") + "</td><td>" + escapeHtml(item.amount || "待補") +
        "</td><td>" + escapeHtml(item.note || "") + "</td></tr>";
    }).join("");
    return note + '<div class="table-wrap"><table class="cost-table"><thead><tr><th>項目</th><th>金額</th><th>說明</th></tr></thead><tbody>' +
      rows + '<tr class="total"><td>估計總花費</td><td>' + escapeHtml(data.total || "待補") +
      "</td><td>尚未加總</td></tr></tbody></table></div>";
  }

  function renderReflection(reflection) {
    const data = reflection || {};
    if (data.placeholder || !(data.paragraphs || []).length) {
      return '<p class="callout quiet">旅遊心得待補。</p>';
    }
    return '<div class="prose">' + paragraphs(data.paragraphs) + "</div>";
  }

  function renderAlbum(trip) {
    const photos = trip.album || [];
    if (!photos.length) return '<p class="callout quiet">相簿待補。</p>';
    const slides = photos.map(function (photo, index) {
      const media = resolveMedia(trip, photo);
      if (!media) return "";
      return '<div class="slide' + (index === 0 ? " is-active" : "") + '" data-index="' + index + '">' +
        badge(media) + '<img src="' + escapeHtml(media.src) + '" alt="' + escapeHtml(media.alt || media.caption || "") + '"></div>';
    }).join("");
    const dots = photos.map(function (_, index) {
      return '<button type="button" class="dot' + (index === 0 ? " is-active" : "") + '" data-carousel-go="' +
        index + '" aria-label="第 ' + (index + 1) + ' 張"' + (index === 0 ? ' aria-current="true"' : "") + "></button>";
    }).join("");
    const first = photos[0].caption || photos[0].alt || "";
    return '<div class="carousel" data-count="' + photos.length + '" tabindex="0" aria-roledescription="carousel" aria-label="行程相簿">' +
      '<div class="slides">' + slides +
      '<button type="button" class="carousel-btn prev" data-carousel-prev aria-label="上一張">‹</button>' +
      '<button type="button" class="carousel-btn next" data-carousel-next aria-label="下一張">›</button></div>' +
      '<div class="dots">' + dots + "</div></div>" +
      '<p class="carousel-caption" id="carousel-caption">' + escapeHtml(first) + "</p>" +
      '<p class="fine">這些是示意圖。把實拍放進這篇行程的 images/，再改 trip.json 的檔名。</p>';
  }

  function renderMisc(misc) {
    const data = misc || {};
    return '<h3>注意事項</h3>' + (data.notes && data.notes.length ? '<div class="prose"><ul>' + data.notes.map(function (note) {
      return "<li>" + escapeHtml(note) + "</li>";
    }).join("") + "</ul></div>" : '<p class="callout quiet">注意事項待補。</p>') +
      "<h3>打包清單</h3>" + bulletList(data.packing) +
      (data.packingNote ? '<p class="fine">' + escapeHtml(data.packingNote) + "</p>" : "") +
      "<h3>手機網卡</h3><p>" + textOrPending(data.sim) + "</p>";
  }

  function showSlide(next) {
    const carousel = document.querySelector(".carousel");
    if (!carousel) return;
    const count = Number(carousel.getAttribute("data-count"));
    if (!count) return;
    const index = (next + count) % count;
    state.carouselIndex = index;
    carousel.querySelectorAll(".slide").forEach(function (slide) {
      slide.classList.toggle("is-active", Number(slide.dataset.index) === index);
    });
    carousel.querySelectorAll(".dot").forEach(function (dot) {
      const on = Number(dot.getAttribute("data-carousel-go")) === index;
      dot.classList.toggle("is-active", on);
      if (on) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
    const trip = findTrip(parseRoute().id);
    const caption = document.getElementById("carousel-caption");
    const photo = trip && trip.album ? trip.album[index] : null;
    if (caption && photo) caption.textContent = photo.caption || photo.alt || "";
  }

  function renderNav(route) {
    const home = document.querySelector('[data-route="home"]');
    const trip = route.name === "trip" ? findTrip(route.id) : null;
    const activeSlug = route.name === "country" ? route.slug : trip && trip.countrySlug;
    home.classList.toggle("is-active", route.name === "home");
    if (route.name === "home") home.setAttribute("aria-current", "page");
    else home.removeAttribute("aria-current");
    document.getElementById("country-nav").innerHTML = countries().map(function (country) {
      const active = country.slug === activeSlug;
      return '<a class="nav-link' + (active ? " is-active" : "") + '" href="' + countryHref(country.slug) + '"' +
        (active ? ' aria-current="page"' : "") + "><span>" + escapeHtml(country.name) +
        '</span><span class="count" aria-hidden="true">' + country.trips.length + "</span></a>";
    }).join("");
  }

  function syncTitle(route) {
    const siteTitle = (state.site && state.site.title) || DEFAULT_TITLE;
    let page = siteTitle;
    if (route.name === "trip") {
      const trip = findTrip(route.id);
      page = (trip ? trip.title : "找不到行程") + " · " + siteTitle;
    } else if (route.name === "country") {
      const country = countries().find(function (item) { return item.slug === route.slug; });
      page = (country ? country.name : "找不到國家") + " · " + siteTitle;
    } else if (route.name === "search") {
      page = "搜尋 · " + siteTitle;
    }
    document.title = page;
  }

  function syncSearchInput(route) {
    const input = document.getElementById("search-input");
    if (document.activeElement === input) return;
    input.value = route.name === "search" ? route.q : "";
  }

  function scrollRoute() {
    const id = decodeURIComponent(location.hash.replace(/^#/, ""));
    if (id) {
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }

  function applySiteChrome() {
    const site = state.site || {};
    const title = site.title || DEFAULT_TITLE;
    document.getElementById("site-title").textContent = title;
    document.getElementById("site-owner").textContent = site.owner || "";
    document.getElementById("copyright").textContent = "© " + new Date().getFullYear() + (site.owner ? " " + site.owner : "");
    const contact = site.contact || {};
    const line = document.getElementById("contact-line");
    const href = safeHttpUrl(contact.href);
    if (href && contact.label) {
      line.innerHTML = '聯絡：<a href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(contact.label) + "</a>";
    } else {
      line.textContent = "聯絡方式待補";
    }
    const meta = document.querySelector('meta[name="description"]');
    if (meta && site.description) meta.setAttribute("content", site.description);
  }

  function toggleNav() {
    const open = document.body.classList.toggle("nav-open");
    const button = document.getElementById("menu-button");
    button.setAttribute("aria-expanded", open ? "true" : "false");
    button.setAttribute("aria-label", open ? "關閉選單" : "開啟選單");
    document.getElementById("backdrop").hidden = !open;
    syncNavA11y();
  }

  function closeNav() {
    document.body.classList.remove("nav-open");
    const button = document.getElementById("menu-button");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-label", "開啟選單");
    document.getElementById("backdrop").hidden = true;
    syncNavA11y();
  }

  function syncNavA11y() {
    const sidebar = document.getElementById("sidebar");
    const mobile = window.matchMedia("(max-width: 860px)").matches;
    const closed = mobile && !document.body.classList.contains("nav-open");
    sidebar.inert = closed;
    if (closed) sidebar.setAttribute("aria-hidden", "true");
    else sidebar.removeAttribute("aria-hidden");
  }

  function figure(trip, image, frameClass) {
    const media = resolveMedia(trip, image);
    if (!media) return "";
    const caption = media.caption ? "<figcaption>" + escapeHtml(media.caption) + "</figcaption>" : "";
    return "<figure>" + '<div class="' + frameClass + '">' + badge(media) +
      '<img src="' + escapeHtml(media.src) + '" alt="' + escapeHtml(media.alt || media.caption || "") + '"></div>' +
      caption + "</figure>";
  }

  function badge(media) {
    return media.placeholder ? '<span class="badge">示意圖</span>' : "";
  }

  function resolveMedia(trip, image) {
    if (!image) return null;
    const item = typeof image === "string" ? { src: image } : image;
    const src = safeRelative(item.src);
    if (!src) return null;
    const full = /^(https?:)/i.test(src) ? src : trip.baseDir.replace(/\/$/, "") + "/" + src.replace(/^\//, "");
    return {
      src: full,
      alt: item.alt || "",
      caption: item.caption || "",
      placeholder: Boolean(item.placeholder)
    };
  }

  function safeRelative(path) {
    if (!path || typeof path !== "string") return "";
    const trimmed = path.trim();
    if (!trimmed || trimmed.charAt(0) === "\\" || /^javascript:/i.test(trimmed) || /^data:/i.test(trimmed)) return "";
    if (trimmed.slice(0, 2) === "//") return "";
    return trimmed;
  }

  function safeHttpUrl(href) {
    if (!href || typeof href !== "string") return "";
    const trimmed = href.trim();
    if (!/^https?:\/\//i.test(trimmed)) return "";
    try {
      const url = new URL(trimmed);
      if (url.protocol === "http:" || url.protocol === "https:") return url.href;
    } catch (error) {
      return "";
    }
    return "";
  }

  function paragraphs(list) {
    if (!list || !list.length) return "";
    return list.map(function (paragraph) {
      return "<p>" + escapeHtml(paragraph) + "</p>";
    }).join("");
  }

  function bulletList(items) {
    if (!items || !items.length) return '<p class="pending">待補</p>';
    return "<ul>" + items.map(function (item) {
      return "<li>" + escapeHtml(item) + "</li>";
    }).join("") + "</ul>";
  }

  function line(label, value) {
    return '<p><span class="k">' + escapeHtml(label) + "</span> " + textOrPending(value) + "</p>";
  }

  function textOrPending(value) {
    const text = value == null ? "" : String(value).trim();
    return text ? escapeHtml(text) : '<span class="pending">待補</span>';
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
})();
