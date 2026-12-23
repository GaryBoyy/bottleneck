/* Bottleneck site script. Each page sets PAGE, ROOT and ARG before this file loads. */
(function(){
  "use strict";
  var PAGE = window.PAGE || "home", ROOT = window.ROOT || "", ARG = window.ARG || "";
  var CAT = {stock:"Stock", markets:"Markets", research:"Research", portfolio:"Portfolio"};
  var MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  var DOW = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  var MINUS = "−";
  var BUY = {Bought:1, Added:1};
  var tipOpen = null;
  var state = {cat:"all", q:"", sort:"w", mode:"ret", range:"year"};
  var YEAR = window.ASOF ? ASOF.slice(0, 4) : "";

  /* ---------- helpers ---------- */
  function $(id){ return document.getElementById(id); }
  function esc(s){ return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function parts(iso){ var p = iso.slice(0, 10).split("-"); return {y:+p[0], m:+p[1]-1, d:+p[2]}; }
  function toT(iso){ var p = parts(iso); return Date.UTC(p.y, p.m, p.d); }
  function fmtLong(iso){ var p = parts(iso); return MONTHS[p.m] + " " + p.d + ", " + p.y; }
  function fmtShort(iso){ var p = parts(iso); return MON[p.m] + " " + (p.d < 10 ? "0" : "") + p.d; }
  function fmtMid(iso){ var p = parts(iso); return MON[p.m] + " " + p.d + ", " + p.y; }
  function fmtDay(iso){ var p = parts(iso); return MON[p.m] + " " + p.d; }
  function signed(v, d){ var n = Math.abs(v).toFixed(d == null ? 1 : d), z = +n === 0; return (v > 0 && !z ? "+" : (v < 0 && !z ? MINUS : "")) + n + "%"; }
  function cls(v){ return v > 0 ? "up" : (v < 0 ? "down" : ""); }
  function cls0(v){ return cls(Math.round(v)); }

  /* ---------- motion: everything below is skipped when the visitor asks for reduced motion ---------- */
  var MOTION = !!(window.IntersectionObserver && window.requestAnimationFrame && window.matchMedia && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  if(MOTION) document.documentElement.classList.add("anim");
  /* Pages arrive with their content already in the HTML, hidden for a moment while this script loads. If the script
     was slow and the reader has already seen it, entrances are skipped so nothing they're reading disappears. */
  var ROOT_EL = $("root"), SEEN = false;
  if(ROOT_EL && ROOT_EL.children && ROOT_EL.children.length){
    SEEN = getComputedStyle(ROOT_EL).opacity !== "0";
    if(SEEN) document.documentElement.classList.add("vt");
  }
  if(ROOT_EL) ROOT_EL.setAttribute("data-live", "");
  function onView(els, cb, margin){
    if(!MOTION) return;
    if(SEEN) els = Array.prototype.filter.call(els, function(el){ if(el.getBoundingClientRect().top > window.innerHeight) return true; cb(el); return false; });
    var io = new IntersectionObserver(function(list){ list.forEach(function(en){ if(en.isIntersecting){ io.unobserve(en.target); cb(en.target); } }); }, {rootMargin: margin || "0px 0px -8% 0px"});
    Array.prototype.forEach.call(els, function(el){ io.observe(el); });
  }
  /* Runs once the opening animation has cleared, or right away when there is none. */
  function afterIntro(cb){ if(document.documentElement.classList.contains("intro")) document.addEventListener("introdone", cb, {once:true}); else cb(); }
  /* Headline text is wrapped so CSS can squeeze it from wide to condensed. */
  function sq(html){ return '<span class="sq">' + html + '</span>'; }
  /* Pin the headline's final line breaks while it squeezes, so no word hops between rows partway. */
  function pinLines(){
    if(!MOTION || !document.fonts || !document.fonts.check('720 20px Archivo')) return;
    document.querySelectorAll(".sq").forEach(function(s){
      var an = s.getAnimations ? s.getAnimations()[0] : null, tx = s.firstChild, txt = s.textContent;
      if(!an || !tx || tx.nodeType !== 3) return;
      var at = an.currentTime, rg = document.createRange(), rows = [], from = 0, last = null;
      an.currentTime = 899.9;
      for(var i = 0; i < txt.length; i++){
        if(txt.charAt(i) === " " || (i && txt.charAt(i - 1) !== " ")) continue;
        rg.setStart(tx, i); rg.setEnd(tx, i + 1);
        var x = rg.getBoundingClientRect().left;
        if(last !== null && x < last){ rows.push(txt.slice(from, i).trim()); from = i; }
        last = x;
      }
      rows.push(txt.slice(from));
      an.currentTime = at || 0;
      s.innerHTML = rows.map(esc).join(" <br>"); s.style.whiteSpace = "nowrap"; s.parentNode.style.overflowX = "clip";
      function free(){ s.textContent = txt; s.style.whiteSpace = ""; s.parentNode.style.overflowX = ""; }
      an.onfinish = free; an.oncancel = free;
    });
  }
  /* Filters glide: what stays slides to its new place, what leaves fades out, what arrives rises in. */
  function glide(box, sel, render){
    if(!MOTION || !box.animate || !box.children.length){ render(); return; }
    var each = Array.prototype.forEach, vh = window.innerHeight, old = {}, plan = [], late = 0;
    function near(r){ return r.bottom > -60 && r.top < vh + 60; }
    each.call(box.querySelectorAll(sel), function(el){ var r = el.getBoundingClientRect(); if(near(r) && !el.classList.contains("ghost")) old[el.getAttribute("data-g")] = {r:r, el:el}; });
    box.classList.add("gliding");
    render();
    each.call(box.querySelectorAll(sel), function(el){ if(near(el.getBoundingClientRect())) el.classList.add("in"); });
    var now = box.getBoundingClientRect();
    each.call(box.querySelectorAll(sel), function(el){
      var r = el.getBoundingClientRect(), g = el.getAttribute("data-g"), o = old[g];
      if(near(r)) plan.push({el:el, o:o, dx:o ? o.r.left - r.left : 0, dy:o ? o.r.top - r.top : 0});
      if(o) delete old[g];
    });
    var soft = "cubic-bezier(.2,.8,.2,1)";
    plan.forEach(function(p){
      if(!p.o) p.el.animate([{opacity:0, transform:"translateY(18px)"}, {opacity:1, transform:"none"}], {duration:380, delay:Math.min(late++ * 35, 245), fill:"backwards", easing:soft});
      else if(Math.abs(p.dx) + Math.abs(p.dy) > 1) p.el.animate([{transform:"translate(" + p.dx + "px," + p.dy + "px)"}, {transform:"none"}], {duration:520, easing:soft});
    });
    Object.keys(old).forEach(function(k){
      var o = old[k], c = o.el.cloneNode(true);
      c.className += " in ghost"; c.removeAttribute("href"); c.removeAttribute("data-g"); c.removeAttribute("data-k"); c.setAttribute("aria-hidden", "true");
      c.style.cssText = "position:absolute;margin:0;pointer-events:none;left:" + (o.r.left - now.left) + "px;top:" + (o.r.top - now.top) + "px;width:" + o.r.width + "px";
      box.appendChild(c);
      c.animate([{opacity:1, transform:"none"}, {opacity:0, transform:"scale(.97)"}], {duration:120, fill:"forwards", easing:"ease-out"}).onfinish = function(){ c.remove(); };
    });
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ box.classList.remove("gliding"); }); });
  }
  function easeOut(t){ return 1 - Math.pow(1 - t, 3); }
  function easeBack(t){ var c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function tween(ms, step, done, ease){
    var t0 = performance.now(), fn = ease || easeOut;
    function f(now){ var t = Math.min(1, (now - t0) / ms); step(fn(t)); if(t < 1) requestAnimationFrame(f); else if(done) done(); }
    requestAnimationFrame(f);
  }
  var NUM = /^([+\u2212-]?)(\d+(?:\.\d+)?)(.*)$/;
  function countUps(sel){
    if(!MOTION || SEEN) return;
    var els = Array.prototype.filter.call(document.querySelectorAll(sel), function(el){ return NUM.test(el.textContent); });
    els.forEach(function(el){ var m = el.textContent.match(NUM); el.setAttribute("data-final", el.textContent); el.textContent = m[1] + (0).toFixed((m[2].split(".")[1] || "").length) + m[3]; });
    afterIntro(function(){ onView(els, function(el){
      var txt = el.getAttribute("data-final"), m = txt.match(NUM); if(el.textContent === txt) return;
      var num = parseFloat(m[2]), dec = (m[2].split(".")[1] || "").length;
      tween(900, function(k){ el.textContent = m[1] + (num * k).toFixed(dec) + m[3]; }, function(){ el.textContent = txt; });
    }, "0px"); });
  }
  /* Page transitions: the clicked post title becomes the next page's headline. */
  if(MOTION){
    document.addEventListener("click", function(e){
      if(e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !e.target.closest) return;
      var a = e.target.closest("a[href]"); if(!a || a.getAttribute("href").indexOf("posts/") === -1) return;
      var t = a.querySelector(".ttl, .pt") || (a.parentNode && a.parentNode.classList && a.parentNode.classList.contains("latest-title") ? a : null);
      if(!t) return;
      document.querySelectorAll(".post-title").forEach(function(h){ h.style.viewTransitionName = "none"; });
      t.style.viewTransitionName = "post-title";
    });
    window.addEventListener("pageshow", function(){
      document.querySelectorAll(".ttl, .pt, .latest-title a").forEach(function(el){ el.style.viewTransitionName = ""; });
      document.querySelectorAll(".post-title").forEach(function(h){ h.style.viewTransitionName = ""; });
    });
  }

  /* Back and forward bring a page back exactly as it was left, so pick up a light or dark choice made since. */
  function syncTheme(){
    var html = document.documentElement, t = null; try { t = localStorage.getItem("bn-theme"); } catch(e){ return; }
    if(t === "light" || t === "dark") html.setAttribute("data-theme", t); else html.removeAttribute("data-theme");
    document.querySelectorAll("meta[name=theme-color]").forEach(function(m){ m.content = (t || (/dark/.test(m.media) ? "dark" : "light")) === "dark" ? "#0D1015" : "#F4F5F7"; });
  }
  window.addEventListener("pageshow", function(e){ if(e.persisted) syncTheme(); });
  window.addEventListener("storage", function(e){ if(e.key === "bn-theme") syncTheme(); });
  /* Paper shows everything: entrances finished, numbers at their final values. */
  window.addEventListener("beforeprint", function(){
    document.documentElement.classList.remove("anim");
    document.querySelectorAll("[data-final]").forEach(function(el){ el.textContent = el.getAttribute("data-final"); });
    document.querySelectorAll(".chart").forEach(function(b){ b.classList.remove("pre"); b.querySelectorAll(".ln").forEach(function(l){ l.style.strokeDashoffset = "0"; }); });
  });

  /* ---------- data ----------
     Post pages load only this script. The data files are fetched when a preview, a chart or search first needs them. */
  var FILES = {data:"SERIES", posts:"POSTS", search:"POST_TEXT"}, asked = {}, had = null;
  var POSTS = [], BY_ID = {}, TS = [], HOLD = {}, TRADES_BY_POST = {}, PRE_JOURNAL = [], KNOWN = {};
  function indexData(){
    var have = Object.keys(FILES).filter(function(n){ return window[FILES[n]]; }).join();
    if(have === had) return;
    had = have; YEAR = window.ASOF ? ASOF.slice(0, 4) : ""; BY_ID = {}; HOLD = {}; TRADES_BY_POST = {}; PRE_JOURNAL = []; KNOWN = {};
    POSTS = (window.POSTS || []).slice().sort(function(a,b){ return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
    POSTS.forEach(function(p, i){
      BY_ID[p.id] = p; p.idx = i;
      var tk = (p.tickers || []).slice();
      (p.spec || []).forEach(function(s){ if(tk.indexOf(s) === -1) tk.unshift(s); });
      p.allTickers = tk;
      var names = tk.map(function(t){ return window.THESES && THESES[t] ? THESES[t].name : ""; }).join(" ");
      p.hay = (p.title + " " + p.dek + " " + tk.join(" ") + " " + names + " " + ((window.POST_TEXT || {})[p.id] || "")).toLowerCase().replace(/\u2019/g, "'");
      tk.forEach(function(t){ KNOWN[t] = 1; });
    });
    Object.keys(window.THESES || {}).forEach(function(t){ KNOWN[t] = 1; });
    (window.HOLDINGS || []).forEach(function(h){ HOLD[h.t] = h; });
    TS = window.SERIES ? SERIES.dates.map(toT) : [];
    /* Trades attach to the first post on or after their date; earlier trades predate the journal. */
    var asc = POSTS.slice().reverse();
    (window.TRADES || []).forEach(function(tr){
      if(asc.length && tr.d < asc[0].date){ PRE_JOURNAL.push(tr); return; }
      for(var i = 0; i < asc.length; i++){
        if(asc[i].date >= tr.d){ (TRADES_BY_POST[asc[i].id] = TRADES_BY_POST[asc[i].id] || []).push(tr); return; }
      }
    });
  }
  function need(names, cb, fail){
    var left = names.length, bad = false;
    function one(ok){ if(!ok) bad = true; if(--left === 0){ if(!bad){ indexData(); cb(); } else if(fail) fail(); } }
    names.forEach(function(n){
      if(window[FILES[n]]){ one(true); return; }
      if(asked[n]){ asked[n].push(one); return; }
      asked[n] = [one];
      var el = document.createElement("script"); el.src = ROOT + "assets/" + n + ".js";
      el.onload = el.onerror = function(){ var q = asked[n], ok = !!window[FILES[n]]; delete asked[n]; if(!ok) el.remove(); q.forEach(function(f){ f(ok); }); };
      document.head.appendChild(el);
    });
  }
  indexData();
  function postUrl(p){ return ROOT + "posts/" + p.slug + ".html"; }
  function postUrlById(id){ var p = BY_ID[id]; return p ? postUrl(p) : ROOT + "index.html"; }
  function thesisUrl(t){ return ROOT + "thesis/" + t + ".html"; }
  function tickerHref(t){ return (window.THESES && THESES[t]) ? thesisUrl(t) : ROOT + "index.html#t-" + t; }
  function chipLink(t){ return '<a class="chip" href="' + tickerHref(t) + '" data-t="' + t + '">' + esc(t) + '</a>'; }

  function idxOn(iso){
    var lo = 0, hi = SERIES.dates.length - 1, ans = 0;
    while(lo <= hi){ var mid = (lo + hi) >> 1; if(SERIES.dates[mid] <= iso){ ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans;
  }
  function acctOn(iso){ return SERIES.acct[idxOn(iso)]; }
  function priceOn(t, iso){ var a = PRICES[t]; if(!a) return null; var v = a[idxOn(iso)]; return v == null ? null : v; }
  function lastPrice(t){ var a = PRICES[t]; if(!a) return null; for(var i = a.length - 1; i >= 0; i--) if(a[i] != null) return a[i]; return null; }
  function sinceChange(t, iso){ if(iso >= ASOF) return null; var p0 = priceOn(t, iso), p1 = lastPrice(t); return (p0 == null || p1 == null) ? null : (p1 / p0 - 1) * 100; }
  /* The last close before a year began: the point its returns are measured from. */
  function yearStart(y){ var i = 0; while(i + 1 < SERIES.dates.length && SERIES.dates[i + 1] < y + "-01-01") i++; return i; }
  function firstPriced(t, from){ var a = PRICES[t]; for(var i = from; a && i < a.length; i++) if(a[i] != null) return i; return -1; }
  function tradeBadge(tr){ return '<span class="trade ' + (BUY[tr.a] ? "buy" : "sell") + '">' + tr.a + " " + esc(tr.t) + '</span>'; }

  /* ---------- events & countdowns ---------- */
  function eventT(e){ return Date.parse(e.when.length === 10 ? e.when + "T00:00:00-05:00" : e.when); }
  function eventTime(e){
    if(e.timeLabel) return e.timeLabel;
    if(e.when.length === 10) return e.tentative ? "Date not confirmed" : "All day";
    var h = +e.when.slice(11, 13), m = e.when.slice(14, 16);
    return ((h % 12) || 12) + ":" + m + " " + (h < 12 ? "AM" : "PM") + " ET";
  }
  function eventDow(e){ var p = parts(e.when); return DOW[new Date(Date.UTC(p.y, p.m, p.d)).getUTCDay()]; }
  function countdown(e, now){
    var ms = eventT(e) - now, days = Math.ceil((eventT({when:e.when.slice(0, 10)}) - now) / 86400000);
    if(e.when.length === 10){
      if(ms <= -86400000) return {txt:"Done", past:true};
      if(days <= 0) return {txt:"Today", soon:true};
      return {txt:days === 1 ? "Tomorrow" : "In " + days + " days", soon:days <= 1};
    }
    if(ms <= 0) return {txt:"Done", past:true};
    var mins = Math.floor(ms / 60000), hrs = Math.floor(mins / 60), days2 = Math.floor(hrs / 24);
    if(hrs < 24) return {txt:"In " + hrs + " h " + (mins % 60) + " min", soon:true, live:true};
    if(days2 < 2) return {txt:"In 1 day, " + (hrs - 24) + " h", soon:true};
    return {txt:"In " + days + " days"};
  }
  function upcoming(now){ return (EVENTS.upcoming || []).filter(function(e){ return !countdown(e, now).past; }).sort(function(a,b){ return eventT(a) - eventT(b); }); }

  /* ---------- home ---------- */
  function renderLatest(){
    var p = POSTS[0];
    $("latest").innerHTML =
      '<p class="meta"><span class="cat new">Latest</span><span class="sep" aria-hidden="true"></span><time datetime="' + p.date + '">' + fmtMid(p.date) + '</time></p>' +
      '<h1 class="latest-title"><a href="' + postUrl(p) + '">' + sq(esc(p.title)) + '</a></h1>' +
      '<p class="dek">' + esc(p.dek) + '</p>' +
      '<a class="more" href="' + postUrl(p) + '">Read the post <span aria-hidden="true">&rarr;</span></a>';
  }
  function sparkPath(vals, w, h){
    var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals), pad = 3, n = vals.length - 1;
    var pts = vals.map(function(v, i){ return [(i / n) * w, pad + (1 - (v - min) / (max - min || 1)) * (h - pad * 2)]; });
    var line = pts.map(function(p, i){ return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("");
    return {line:line, area:line + "L" + w + " " + h + "L0 " + h + "Z"};
  }
  function renderSnapshot(){
    var year = SERIES.acct.slice(yearStart(YEAR)), every = year.length > 120 ? 3 : 1, vals = year.filter(function(v, i){ return i % every === 0 || i === year.length - 1; });
    var sp = sparkPath(vals, 200, 36);
    $("snapshot").innerHTML =
      '<p class="label"><span>Account</span><span>' + fmtDay(ASOF) + ' close</span></p>' +
      '<dl class="kpis">' +
        '<div class="kpi"><dt>Since start</dt><dd class="v ' + cls(SUMMARY.sinceStart) + '">' + signed(SUMMARY.sinceStart) + '</dd><dd class="cap">vs. money put in</dd></div>' +
        '<div class="kpi"><dt>' + YEAR + ' so far</dt><dd class="v ' + cls(SUMMARY.ytd) + '">' + signed(SUMMARY.ytd) + '</dd><dd class="cap">S&amp;P 500 ' + signed(SUMMARY.spxYtd) + '</dd>' +
          '<dd class="spark" aria-hidden="true"><svg viewBox="0 0 200 36" preserveAspectRatio="none" width="100%" height="36"><path d="' + sp.area + '" fill="var(--accent)" fill-opacity=".1"/><path d="' + sp.line + '" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg></dd></div>' +
      '</dl>' +
      '<a class="more" href="' + ROOT + 'portfolio.html">Full portfolio <span aria-hidden="true">&rarr;</span></a>';
  }
  /* A small price chart. o.from: first day shown. o.mark: a post's date, with the days before it drawn faintly. */
  function stockSpark(t, w, h, o){
    var a = PRICES[t], n = SERIES.dates.length - 1, i0 = firstPriced(t, o.from || 0), k = o.mark ? Math.max(i0, idxOn(o.mark)) : i0, lo = Infinity, hi = -Infinity, i;
    if(i0 < 0 || i0 >= n) return "";
    for(i = i0; i <= n; i++) if(a[i] != null){ lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); }
    var pad = o.mark ? 5 : 2;
    function X(i){ return pad + (i - i0) / (n - i0) * (w - pad * 2); }
    function Y(v){ return pad + (1 - (v - lo) / (hi - lo || 1)) * (h - pad * 2); }
    function path(f, g){ var d = ""; for(var j = f; j <= g; j++) if(a[j] != null) d += (d ? "L" : "M") + X(j).toFixed(1) + " " + Y(a[j]).toFixed(1); return d; }
    var s = '<svg class="sp" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true">';
    if(o.base) s += '<line x1="0" x2="' + w + '" y1="' + Y(a[i0]).toFixed(1) + '" y2="' + Y(a[i0]).toFixed(1) + '" class="sp-0"/>';
    if(k > i0) s += '<path class="sp-pre" d="' + path(i0, k) + '"/>';
    s += '<path class="sp-l" d="' + path(k, n) + '"/>';
    if(o.mark && a[k] != null) s += '<circle class="sp-d" cx="' + X(k).toFixed(1) + '" cy="' + Y(a[k]).toFixed(1) + '" r="3.5"/>';
    return s + '</svg>';
  }
  /* Two short lists side by side: the next three events and three posts to begin with. */
  function renderStart(){
    $("startGrid").innerHTML = START_HERE.map(function(id){
      var p = BY_ID[id]; return p ? '<li><a href="' + postUrl(p) + '"><span class="ttl">' + esc(p.title) + '</span></a></li>' : "";
    }).join("");
  }
  function renderNext(){
    var box = $("nextGrid"); if(!box) return;
    box.innerHTML = upcoming(Date.now()).slice(0, 3).map(function(e){
      var c = countdown(e, Date.now());
      return '<li><a href="' + ROOT + 'calendar.html#' + e.id + '"><span class="ttl">' + esc(e.title) + '</span><span class="when' + (c.soon ? " soon" : "") + '">' + (c.soon ? c.txt : fmtDay(e.when)) + '</span></a></li>';
    }).join("") || '<li class="empty">No upcoming events listed.</li>';
  }

  /* ---------- search ----------
     A ticker on its own (MU, $mu) finds the posts about that stock. Anything else finds whole words, or the
     start of a word once there are enough letters, so "mu" never matches "much" and "war" never matches "software". */
  var ALIAS = {GOOGL:["google", "alphabet"], META:["meta"], AMZN:["amazon"], MSFT:["microsoft"], ORCL:["oracle"]};
  var COMPANY = {GOOGL:"Google", META:"Meta", AMZN:"Amazon", MSFT:"Microsoft", ORCL:"Oracle"};
  var SMALL = {a:1, an:1, and:1, are:1, at:1, be:1, "for":1, "in":1, is:1, it:1, my:1, of:1, on:1, or:1, the:1, to:1};
  function wordRe(w, whole){ return new RegExp("(^|[^a-z0-9])" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + (whole ? "(?:'?s|es)?(?![a-z0-9])" : "")); }
  function parseQuery(q){
    var words = q.replace(/\u2019/g, "'").split(/\s+/).map(function(w){ return w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9%]+$/g, ""); }).filter(function(w){ return w.length > 1; });
    var tests = [], ticker = null;
    words.forEach(function(w){
      var T = w.toUpperCase(), lw = w.toLowerCase();
      if(words.length > 1 && SMALL[lw] && w !== T) return;
      if(KNOWN[T]){
        ticker = T;
        var also = (ALIAS[T] || []).map(function(n){ return wordRe(n, true); });
        tests.push(function(p){ return p.allTickers.indexOf(T) > -1 || also.some(function(re){ return re.test(p.hay); }); });
        return;
      }
      var re = wordRe(lw, w.length < 4);
      if(w.length < 4 && !POSTS.some(function(p){ return re.test(p.hay); })) re = wordRe(lw, false);
      tests.push(function(p){ return re.test(p.hay); });
    });
    return {on:tests.length > 0, ticker:tests.length === 1 ? ticker : null, test:function(p){ return tests.every(function(f){ return f(p); }); }};
  }
  var query = parseQuery("");
  function matches(p){ return (state.cat === "all" || p.cat === state.cat) && query.test(p); }
  var shown = [];
  function filterTimeline(){
    query = parseQuery(state.q);
    var next = POSTS.filter(matches);
    if(next.length === shown.length && next.every(function(p, i){ return p === shown[i]; })){ renderStatus(); return; } /* same posts: leave the page still */
    glide($("tl"), ".tl-card,.tl-mh", function(){
      renderTimeline(); drawSpine(); /* measure the line before anything starts moving */
      var line = $("tl").querySelector(".tl-svg"); if(MOTION && line && line.animate) line.animate([{opacity:.25}, {opacity:1}], {duration:420, easing:"ease-out"});
    });
  }
  /* One line under the search box: how many posts, and what they're about. */
  function renderStatus(){
    document.querySelectorAll("#seg button").forEach(function(b){ b.setAttribute("aria-pressed", String(b.getAttribute("data-cat") === state.cat)); });
    var box = $("activeFilter"), n = shown.length, t = query.ticker, posts = n + (n === 1 ? " post" : " posts");
    $("empty").hidden = n > 0;
    box.hidden = !query.on || !n;
    if(box.hidden){ box.innerHTML = ""; return; }
    var th = t && THESES[t], name = t && (th ? th.name : COMPANY[t] || t);
    box.innerHTML = '<span>' + (t ? posts + ' about ' + esc(name) + (name.toUpperCase() === t ? "" : ' (' + esc(t) + ')') : posts + (n === 1 ? ' mentions ' : ' mention ') + '\u201c' + esc(state.q) + '\u201d') + '</span>' +
      (th ? '<a class="more" href="' + thesisUrl(t) + '">Thesis page <span aria-hidden="true">&rarr;</span></a>' : '');
  }
  function renderTimeline(){
    shown = POSTS.filter(matches);
    var filtered = state.cat !== "all" || query.on;
    var longRun = +YEAR > +SERIES.dates[0].slice(0, 4) + 1, nowV = longRun ? SERIES.acct[SERIES.acct.length - 1] : SUMMARY.ytd;
    var html = '<svg class="tl-svg" aria-hidden="true"></svg>' +
      '<div class="tl-row"><div class="tl-now"><p><span class="label">Now</span> &nbsp;' + fmtMid(ASOF) + ' close &middot; ' + (longRun ? "since the start of " + (+SERIES.dates[0].slice(0, 4) + 1) : YEAR + " so far") + ' <strong class="' + cls(nowV) + '">' + signed(nowV) + '</strong></p></div></div>';
    var cur = "", newest = shown.length ? shown[0].date.slice(0, 7) : "";
    shown.forEach(function(p, k){
      var d = parts(p.date), key = d.y + "-" + d.m, first = key !== cur, full = query.on || p.date.slice(0, 7) === newest;
      if(first){ html += '<div class="tl-row"><h3 class="month-h tl-mh" data-g="m' + key + '">' + MONTHS[d.m] + " " + d.y + '</h3></div>'; cur = key; }
      var trades = (TRADES_BY_POST[p.id] || []).map(tradeBadge).join(""), since = "";
      (p.spec || []).forEach(function(t){ var c = sinceChange(t, p.date); if(c != null) since += '<span class="since ' + cls0(c) + '">' + esc(t) + " " + signed(c, 0) + ' since</span>'; });
      html += '<div class="tl-row"><a class="tl-card' + (first ? " first" : "") + (full ? "" : " slim") + '" href="' + postUrl(p) + '" data-k="' + k + '" data-g="' + p.id + '">' + (full
        ? '<div class="tl-meta"><time class="d" datetime="' + p.date + '">' + fmtShort(p.date) + '</time><span class="label">' + CAT[p.cat] + '</span>' + (trades ? '<span class="trades">' + trades + '</span>' : '') + '</div>' +
          '<h4 class="ttl">' + esc(p.title) + '</h4><p class="dk">' + esc(p.dek) + '</p>' + (since ? '<div class="tl-foot">' + since + '</div>' : '')
        : '<time class="d" datetime="' + p.date + '">' + fmtShort(p.date) + '</time><h4 class="ttl">' + esc(p.title) + '</h4>' + (trades || since ? '<div class="tl-foot">' + trades + since + '</div>' : '')) + '</a></div>';
    });
    html += '<div class="tl-row"><div class="tl-start"><p><span class="label">Start</span> &nbsp;' + fmtLong(SERIES.dates[0]) + ' close &middot; 0%</p>' +
      (!filtered && PRE_JOURNAL.length ? '<div class="trades" aria-label="Trades before the journal began">' + PRE_JOURNAL.map(tradeBadge).join("") + '</div>' : '') + '</div></div>';
    $("tl").innerHTML = html;
    renderStatus();
    if(!$("tl").classList.contains("gliding")) requestAnimationFrame(drawSpine);
    onView($("tl").querySelectorAll(".tl-card"), function(c){
      c.classList.add("in");
      var dot = document.querySelector('.tl-dot[data-k="' + c.getAttribute("data-k") + '"]'); if(dot) dot.classList.add("in");
    });
  }
  function drawSpine(){
    var tl = $("tl"); if(!tl) return;
    var svg = tl.querySelector(".tl-svg"); if(!svg) return;
    var W = parseFloat(getComputedStyle(tl).getPropertyValue("--spine")) || 220;
    var H = tl.offsetHeight;
    /* Resting position inside the timeline, unaffected by anything that is mid-animation. */
    function midY(el){ var y = el.offsetHeight / 2; for(var n = el; n && n !== tl; n = n.offsetParent) y += n.offsetTop; return y; }
    var anchors = [{date:ASOF, y:midY(tl.querySelector(".tl-now p")), kind:"now"}];
    tl.querySelectorAll(".tl-card").forEach(function(c){
      var p = shown[+c.getAttribute("data-k")];
      anchors.push({date:p.date, y:midY(c.querySelector(".d")), k:+c.getAttribute("data-k"), trade:!!(TRADES_BY_POST[p.id] || []).length});
    });
    anchors.push({date:SERIES.dates[0], y:midY(tl.querySelector(".tl-start p")), kind:"start"});
    var lo = Math.min(0, Math.min.apply(null, SERIES.acct)), hi = Math.max.apply(null, SERIES.acct), pad = W < 120 ? 6 : 14;
    function X(v){ return pad + (v - lo) / (hi - lo) * (W - pad * 2); }
    var pts = [], cardIn = {};
    tl.querySelectorAll(".tl-card.in").forEach(function(c){ cardIn[c.getAttribute("data-k")] = 1; });
    for(var i = 0; i < anchors.length; i++){
      var A = anchors[i]; pts.push([X(acctOn(A.date)), A.y, A.date, acctOn(A.date)]);
      var B = anchors[i + 1]; if(!B) break;
      var tA = toT(A.date), tB = toT(B.date); if(tA <= tB) continue;
      for(var j = idxOn(A.date); j >= 0 && TS[j] > tB; j--){ if(TS[j] >= tA) continue; pts.push([X(SERIES.acct[j]), A.y + (tA - TS[j]) / (tA - tB) * (B.y - A.y), SERIES.dates[j], SERIES.acct[j]]); }
    }
    var line = pts.map(function(p, i){ return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("");
    var x0 = X(0), s = "";
    [0, 50, 100, 150, 200].forEach(function(v){
      if(v < lo || v > hi) return;
      var x = X(v).toFixed(1);
      s += '<line x1="' + x + '" x2="' + x + '" y1="' + (anchors[0].y + 14) + '" y2="' + H + '" stroke="' + (v === 0 ? "var(--rule-2)" : "var(--grid)") + '" stroke-width="1"/>';
      if(W >= 120) s += '<text x="' + x + '" y="' + (anchors[0].y - 10) + '" text-anchor="middle" font-size="10" fill="var(--muted)">' + (v === 0 ? "0%" : "+" + v + "%") + '</text>';
    });
    s += '<defs><clipPath id="tlClip"><rect x="-40" y="0" width="' + (W + 80) + '" height="' + H + '"/></clipPath></defs>';
    s += '<path clip-path="url(#tlClip)" d="' + line + "L" + x0.toFixed(1) + " " + pts[pts.length - 1][1].toFixed(1) + "L" + x0.toFixed(1) + " " + pts[0][1].toFixed(1) + 'Z" fill="var(--accent)" fill-opacity=".07"/>';
    s += '<path class="tl-line" d="' + line + '" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
    anchors.forEach(function(A){
      var x = X(acctOn(A.date)), y = A.y, xs = x.toFixed(1), ys = y.toFixed(1);
      if(A.kind === "now"){ s += '<circle cx="' + xs + '" cy="' + ys + '" r="6" fill="var(--accent)" stroke="var(--bg)" stroke-width="3"/><line x1="' + (x + 8).toFixed(1) + '" x2="' + (W + 12) + '" y1="' + ys + '" y2="' + ys + '" stroke="var(--accent)" stroke-width="1"/>'; return; }
      if(A.kind === "start"){ s += '<circle cx="' + xs + '" cy="' + ys + '" r="4" fill="var(--bg)" stroke="var(--rule-2)" stroke-width="2"/><line x1="' + (x + 6).toFixed(1) + '" x2="' + (W + 12) + '" y1="' + ys + '" y2="' + ys + '" stroke="var(--rule-2)" stroke-width="1"/>'; return; }
      s += '<line x1="' + (x + 6).toFixed(1) + '" x2="' + (W + 12) + '" y1="' + ys + '" y2="' + ys + '" stroke="var(--rule-2)" stroke-width="1"/>';
      var dc = "tl-dot" + (!MOTION || cardIn[A.k] ? " in" : "");
      s += A.trade ? '<circle class="' + dc + '" data-k="' + A.k + '" cx="' + xs + '" cy="' + ys + '" r="5" fill="var(--accent)" stroke="var(--bg)" stroke-width="2"/>'
                   : '<circle class="' + dc + '" data-k="' + A.k + '" cx="' + xs + '" cy="' + ys + '" r="4" fill="var(--bg)" stroke="var(--accent)" stroke-width="2"/>';
    });
    if(MOTION) s += '<g class="tl-here" visibility="hidden"><circle r="5.5" fill="var(--accent)" stroke="var(--bg)" stroke-width="2.5"/>' + (W >= 120 ? '<text x="10" dy="0.32em"></text>' : '') + '</g>';
    svg.setAttribute("width", W); svg.setAttribute("height", H); svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.innerHTML = s;
    spine = null;
    if(MOTION){
      var cum = [0];
      for(var q = 1; q < pts.length; q++) cum.push(cum[q - 1] + Math.sqrt(Math.pow(pts[q][0] - pts[q - 1][0], 2) + Math.pow(pts[q][1] - pts[q - 1][1], 2)));
      spine = {pts:pts, cum:cum, total:cum[cum.length - 1], W:W, line:svg.querySelector(".tl-line"), clip:svg.querySelector("#tlClip rect"), here:svg.querySelector(".tl-here"), lab:svg.querySelector(".tl-here text")};
      spine.line.style.strokeDasharray = spine.total.toFixed(1);
      scrollSpine();
    }
  }
  /* The account line draws itself down the timeline as you read, with a dot marking where you are. */
  var spine = null, spineTick = false;
  function scrollSpine(){
    spineTick = false;
    if(!spine) return;
    var tl = $("tl"), r = tl.getBoundingClientRect(), P = spine.pts, n = P.length;
    var atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
    var target = atEnd ? Infinity : window.innerHeight * 0.62 - r.top, len, x, y, d, v;
    if(target <= P[0][1]){ len = 0; x = P[0][0]; y = P[0][1]; d = P[0][2]; v = P[0][3]; }
    else if(target >= P[n - 1][1]){ len = spine.total; x = P[n - 1][0]; y = P[n - 1][1]; d = P[n - 1][2]; v = P[n - 1][3]; }
    else {
      var i = 0; while(i < n - 2 && P[i + 1][1] <= target) i++;
      var a = P[i], b = P[i + 1], t = (target - a[1]) / Math.max(1e-6, b[1] - a[1]);
      len = spine.cum[i] + t * (spine.cum[i + 1] - spine.cum[i]); x = a[0] + t * (b[0] - a[0]); y = target; d = (t < 0.5 ? a : b)[2]; v = a[3] + t * (b[3] - a[3]);
    }
    spine.line.style.strokeDashoffset = (spine.total - len).toFixed(1);
    spine.clip.setAttribute("height", Math.max(0, y).toFixed(1));
    spine.here.setAttribute("visibility", len > 1 && len < spine.total - 1 ? "visible" : "hidden");
    spine.here.setAttribute("transform", "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ")");
    if(spine.lab){
      var left = x > spine.W - 96;
      spine.lab.setAttribute("x", left ? -10 : 10); spine.lab.setAttribute("text-anchor", left ? "end" : "start");
      spine.lab.textContent = fmtDay(d) + " \u00b7 " + signed(v, 0);
    }
  }
  function initHome(){
    var h = (location.hash || "").replace(/^#/, "");
    /* Old single-page links keep working. */
    if(h.indexOf("p-") === 0 && BY_ID[h]){ location.replace(postUrl(BY_ID[h])); return; }
    if(h === "map" || h === "theses" || h === "portfolio" || h === "calendar"){ location.replace(ROOT + h + ".html"); return; }
    if(h.indexOf("th-") === 0 && THESES[h.slice(3).toUpperCase()]){ location.replace(thesisUrl(h.slice(3).toUpperCase())); return; }
    renderLatest(); renderSnapshot(); renderNext(); renderStart();
    var hashQ = "";
    function applyHash(){
      var hh = (location.hash || "").replace(/^#/, ""), t = hh.indexOf("t-") === 0 ? hh.slice(2).toUpperCase() : "";
      if(t || hashQ || !shown.length){ state.q = t; $("q").value = t; } /* going back from a ticker's link also takes its filter away */
      hashQ = t;
      query = parseQuery(state.q); renderTimeline();
      if(t) window.scrollTo(0, $("timeline").getBoundingClientRect().top + window.scrollY - 70);
    }
    applyHash();
    window.addEventListener("hashchange", applyHash);
    $("tl").addEventListener("mouseover", function(e){
      var c = e.target.closest ? e.target.closest(".tl-card") : null;
      var on = document.querySelector(".tl-dot.on"); if(on) on.classList.remove("on");
      if(c){ var d = document.querySelector('.tl-dot[data-k="' + c.getAttribute("data-k") + '"]'); if(d) d.classList.add("on"); }
    });
    $("tl").addEventListener("mouseleave", function(){ var on = document.querySelector(".tl-dot.on"); if(on) on.classList.remove("on"); });
    document.querySelectorAll("#seg button").forEach(function(b){ b.addEventListener("click", function(){ state.cat = b.getAttribute("data-cat"); filterTimeline(); }); });
    var typing = 0;
    function search(){
      state.q = $("q").value.trim(); hashQ = "";
      if(location.hash.indexOf("#t-") === 0) history.replaceState(null, "", location.pathname);
      clearTimeout(typing); typing = setTimeout(filterTimeline, 120);
    }
    $("q").addEventListener("input", search);
    $("q").addEventListener("keydown", function(e){
      if(e.key === "Enter"){ e.preventDefault(); clearTimeout(typing); filterTimeline(); if(window.matchMedia("(pointer: coarse)").matches) $("q").blur(); }
      if(e.key === "Escape" && $("q").value){ e.preventDefault(); $("q").value = ""; search(); }
    });
    $("clearAll").addEventListener("click", function(){ state.cat = "all"; $("q").value = ""; search(); });
    if(document.fonts && document.fonts.ready) document.fonts.ready.then(drawSpine);
    if(MOTION) window.addEventListener("scroll", function(){ if(!spineTick){ spineTick = true; requestAnimationFrame(scrollSpine); } }, {passive:true});
    countUps("#snapshot .kpi .v");
    setInterval(renderNext, 30000);
  }

  /* ---------- post: reading progress ---------- */
  var progTick = false;
  function drawProgress(){
    progTick = false;
    var bar = $("progress"), art = $("article"); if(!bar || !art) return;
    var W = bar.clientWidth, start = art.getBoundingClientRect().top + window.scrollY - 80;
    var end = start + art.offsetHeight - window.innerHeight + 80;
    var p = Math.max(0, Math.min(1, (window.scrollY - start) / Math.max(1, end - start)));
    var hx = p * W, tail = Math.min(44, hx), s = "";
    if(hx > 2){
      [[1, "var(--ink-2)", .45], [3.5, "var(--accent)", 1], [6, "var(--ink-2)", .45]].forEach(function(l){
        s += '<path d="M0 ' + l[0] + 'H' + (hx - tail).toFixed(1) + 'C' + (hx - tail / 2).toFixed(1) + ' ' + l[0] + ' ' + (hx - tail / 2).toFixed(1) + ' 3.5 ' + hx.toFixed(1) + ' 3.5" fill="none" stroke="' + l[1] + '" stroke-opacity="' + l[2] + '" stroke-width="1.5"/>';
      });
    }
    bar.querySelector("svg").innerHTML = s;
    var mark = document.querySelector(".site-head .mark");
    if(MOTION && mark){
      var done = p >= 0.985;
      mark.classList.toggle("rest", done);
      mark.style.setProperty("--s", done ? "0" : p.toFixed(3));
    }
  }
  function initPost(){
    $("progress").hidden = false;
    window.addEventListener("scroll", function(){ if(!progTick){ progTick = true; requestAnimationFrame(drawProgress); } }, {passive:true});
    drawProgress();
    if(document.querySelector("[data-since]")) need(["data"], drawSince);
  }
  /* On a stock post: the price for two months before it, then everything since. */
  function drawSince(){
    document.querySelectorAll("[data-since]").forEach(function(el){
      var t = el.getAttribute("data-since"), d = el.getAttribute("data-d"), c = sinceChange(t, d); if(c == null) return;
      el.innerHTML = '<span class="since-v ' + cls0(c) + '">' + signed(c, 0) + '</span>';
      var w = Math.max(80, el.clientWidth - 72);
      el.insertAdjacentHTML("afterbegin", stockSpark(t, w, 44, {from:Math.max(0, idxOn(d) - 42), mark:d}));
      el.title = "Through " + fmtLong(ASOF);
    });
  }

  /* ---------- charts ---------- */
  function niceStep(range, target){ var raw = range / target, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag; return (f < 1.5 ? 1 : (f < 3 ? 2 : (f < 7 ? 5 : 10))) * mag; }
  /* opts.series: full-length values. opts.from: first day in view. Changing the view slides the same lines into place. */
  function lineChart(box, opts){
    var W = box.clientWidth; if(!W) return;
    var narrow = W < 560, H = opts.height ? opts.height(narrow) : (narrow ? 230 : 320), n = TS.length - 1, from = opts.from || 0;
    var m = {t:16, r: narrow ? 12 : (opts.endLabels ? 126 : 16), b:28, l:46}, iw = W - m.l - m.r, ih = H - m.t - m.b;
    var t0 = TS[from], t1 = TS[n], days = (t1 - t0) / 86400000;
    var all = []; opts.series.forEach(function(s){ for(var i = from; i <= n; i++) if(s.vals[i] != null) all.push(s.vals[i]); });
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), step = niceStep(hi - lo || 10, narrow ? 4 : 6);
    var y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step;
    function scaleX(a, b){ return function(t){ return m.l + (t - a) / (b - a) * iw; }; }
    function scaleY(a, b){ return function(v){ return m.t + (1 - (v - a) / (b - a)) * ih; }; }
    var X = scaleX(t0, t1), Y = scaleY(y0, y1);
    function path(arr, fx, fy){ var s = "", pen = false; for(var i = Math.max(0, fx === X ? from - 1 : 0); i <= n; i++){ if(arr[i] == null){ pen = false; continue; } s += (pen ? "L" : "M") + fx(TS[i]).toFixed(1) + " " + fy(arr[i]).toFixed(1); pen = true; } return s; }
    var clip = "clip-" + box.id, s = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><defs><clipPath id="' + clip + '"><rect x="' + (m.l - 1) + '" y="0" width="' + (iw + 6) + '" height="' + H + '"/></clipPath></defs><g class="axes">';
    for(var v = y0; v <= y1 + 1e-9; v += step){
      var yy = Y(v).toFixed(1), z = Math.abs(v) < 1e-9;
      s += '<line x1="' + m.l + '" x2="' + (m.l + iw) + '" y1="' + yy + '" y2="' + yy + '" stroke="' + (z ? "var(--rule-2)" : "var(--grid)") + '" stroke-width="1"/>';
      s += '<text x="' + (m.l - 8) + '" y="' + yy + '" dy="0.32em" text-anchor="end" font-size="11" fill="var(--muted)" style="font-variant-numeric:tabular-nums">' + (z ? "" : (v > 0 ? "+" : MINUS)) + Math.abs(+v.toFixed(1)) + '%</text>';
    }
    var ticks = [], p0 = parts(SERIES.dates[from]);
    if(days > 75){
      for(var mo = p0.m; ; mo++){
        var mt = Date.UTC(p0.y, mo, 1); if(mt > t1) break;
        if(mt >= t0) ticks.push([mt, mo % 12 === 0 && days > 370 ? String(p0.y + mo / 12) : MON[mo % 12]]);
      }
    } else for(var back = t1; back >= t0; back -= 7 * 86400000){ var bd = new Date(back); ticks.unshift([back, MON[bd.getUTCMonth()] + " " + bd.getUTCDate()]); }
    var skip = Math.ceil(ticks.length * (days > 75 ? 34 : 50) / iw);
    ticks.forEach(function(k, i){
      if(i % skip) return;
      var tx = X(k[0]), edge = tx > m.l + iw - 20;
      s += '<text x="' + tx.toFixed(1) + '" y="' + (H - 8) + '" font-size="11" fill="var(--muted)"' + (edge ? ' text-anchor="end"' : '') + '>' + k[1] + '</text><line x1="' + tx.toFixed(1) + '" x2="' + tx.toFixed(1) + '" y1="' + (m.t + ih) + '" y2="' + (m.t + ih + 4) + '" stroke="var(--rule-2)"/>';
    });
    s += '</g><g clip-path="url(#' + clip + ')">';
    opts.series.slice().reverse().forEach(function(se){ s += '<path class="ln" d="' + path(se.vals, X, Y) + '" fill="none" stroke="' + se.color + '" stroke-width="' + (se.main ? 2.25 : 2) + '" stroke-linejoin="round" stroke-linecap="round"/>'; });
    s += '</g>';
    if(opts.endLabels && !narrow){
      s += '<g class="ends">';
      var ends = opts.series.map(function(se){ return {se:se, y:Y(se.vals[n]), ly:Y(se.vals[n])}; }).sort(function(a, b){ return a.y - b.y; });
      for(var q = 1; q < ends.length; q++) ends[q].ly = Math.max(ends[q].ly, ends[q - 1].ly + 17);
      var over = ends[ends.length - 1].ly - (m.t + ih); if(over > 0) ends.forEach(function(e){ e.ly -= over; });
      ends.forEach(function(e){
        var ex = X(TS[n]);
        s += '<circle cx="' + ex.toFixed(1) + '" cy="' + e.y.toFixed(1) + '" r="4" fill="' + e.se.color + '" stroke="var(--surface)" stroke-width="2"/>';
        s += '<text x="' + (ex + 12) + '" y="' + e.ly.toFixed(1) + '" dy="0.32em" font-size="12" fill="' + (e.se.main ? "var(--ink)" : "var(--ink-2)") + '"><tspan font-weight="650" style="font-variant-numeric:tabular-nums">' + signed(e.se.vals[n], 1) + '</tspan><tspan dx="6" fill="var(--muted)">' + e.se.short + '</tspan></text>';
      });
      s += '</g>';
    }
    s += '<g class="hover" visibility="hidden"><line class="hx" y1="' + m.t + '" y2="' + (m.t + ih) + '" stroke="var(--ink-2)" stroke-width="1" stroke-opacity=".5"/>' +
      opts.series.map(function(se, i){ return '<circle class="h' + i + '" r="4" fill="' + se.color + '" stroke="var(--surface)" stroke-width="2"/>'; }).join("") + '</g>';
    s += '<rect class="hit" x="' + m.l + '" y="' + m.t + '" width="' + iw + '" height="' + ih + '" fill="transparent"/>';
    s += '<g class="marks">';
    (opts.marks || []).forEach(function(mk){ s += mk(X, Y, narrow, function(iso){ return toT(iso) >= t0; }); });
    s += '</g></svg><div class="tip" hidden></div>';
    box.innerHTML = s;
    var was = box._view, lines = box.querySelectorAll(".ln");
    box._view = {t0:t0, t1:t1, y0:y0, y1:y1, vals:opts.series.map(function(e){ return e.vals; })};
    if(MOTION && !box.getAttribute("data-drawn")){
      box.setAttribute("data-drawn", "1"); box.classList.add("pre");
      lines.forEach(function(pth){ var L = pth.getTotalLength(); pth.style.strokeDasharray = L.toFixed(1); pth.style.strokeDashoffset = L.toFixed(1); });
      Array.prototype.forEach.call(box.querySelector(".marks").children, function(el, i){ el.style.animationDelay = (0.9 + i * 0.09).toFixed(2) + "s"; });
      onView([box], function(){
        box.classList.remove("pre"); box.classList.add("go");
        lines.forEach(function(pth){ pth.style.strokeDashoffset = "0"; });
      }, "0px 0px -15% 0px");
    } else if(MOTION && opts.slide && was){
      var now = box._view; box.classList.remove("go"); box.classList.add("slide");
      tween(520, function(k){
        function mix(a, b){ return a + (b - a) * k; }
        var fx = scaleX(mix(was.t0, now.t0), mix(was.t1, now.t1)), fy = scaleY(mix(was.y0, now.y0), mix(was.y1, now.y1));
        opts.series.forEach(function(se, i){ lines[opts.series.length - 1 - i].setAttribute("d", path(se.vals.map(function(v, j){ return mix(was.vals[i][j], v); }), fx, fy)); });
      }, function(){ opts.series.forEach(function(se, i){ lines[opts.series.length - 1 - i].setAttribute("d", path(se.vals, X, Y)); }); box.classList.remove("slide"); }, function(t){ return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; });
    }
    var svg = box.querySelector("svg"), g = box.querySelector(".hover"), tip = box.querySelector(".tip"), cur = n;
    function place(i){
      tipOpen = {box:box, hide:hide};
      cur = Math.max(from, Math.min(n, i));
      var x = X(TS[cur]);
      g.setAttribute("visibility", "visible"); g.querySelector(".hx").setAttribute("x1", x); g.querySelector(".hx").setAttribute("x2", x);
      opts.series.forEach(function(se, k){
        var c = g.querySelector(".h" + k), val = se.vals[cur];
        if(val == null){ c.setAttribute("visibility", "hidden"); return; }
        c.setAttribute("visibility", "visible"); c.setAttribute("cx", x); c.setAttribute("cy", Y(val));
      });
      tip.hidden = false; tip.innerHTML = "";
      var td = document.createElement("p"); td.className = "td"; td.textContent = fmtMid(SERIES.dates[cur]); tip.appendChild(td);
      opts.series.forEach(function(se){
        if(se.vals[cur] == null) return;
        var row = document.createElement("div"); row.className = "tr";
        var k = document.createElement("span"); k.className = "key"; k.style.background = se.color;
        var vv = document.createElement("span"); vv.className = "tv"; vv.textContent = signed(se.vals[cur]);
        var l = document.createElement("span"); l.className = "tl"; l.textContent = se.label;
        row.appendChild(k); row.appendChild(vv); row.appendChild(l); tip.appendChild(row);
      });
      if(opts.tipExtra){ opts.tipExtra(cur).forEach(function(txt){ var r = document.createElement("div"); r.className = "tr"; r.textContent = txt; tip.appendChild(r); }); }
      var tw = tip.offsetWidth, left = x + 14;
      if(left + tw > W) left = x - tw - 14;
      tip.style.left = Math.max(0, left) + "px"; tip.style.top = (m.t + 4) + "px";
    }
    function hide(){ g.setAttribute("visibility", "hidden"); tip.hidden = true; }
    function nearest(clientX){
      var r = svg.getBoundingClientRect(), x = clientX - r.left, t = t0 + (x - m.l) / iw * (t1 - t0), best = 0, bd = Infinity;
      for(var i = from; i <= n; i++){ var dd = Math.abs(TS[i] - t); if(dd < bd){ bd = dd; best = i; } }
      return best;
    }
    var hit = box.querySelector(".hit");
    hit.addEventListener("pointermove", function(e){ place(nearest(e.clientX)); });
    hit.addEventListener("pointerdown", function(e){ place(nearest(e.clientX)); });
    /* A mouse leaving hides the values. A finger lifting keeps them until the next tap elsewhere. */
    hit.addEventListener("pointerleave", function(e){ if(e.pointerType !== "touch") hide(); });
    hit.addEventListener("pointercancel", hide);
    box.onkeydown = function(e){
      if(e.key === "ArrowLeft"){ e.preventDefault(); place(cur - 1); } else if(e.key === "ArrowRight"){ e.preventDefault(); place(cur + 1); }
      else if(e.key === "Home"){ e.preventDefault(); place(from); } else if(e.key === "End"){ e.preventDefault(); place(n); } else if(e.key === "Escape"){ hide(); }
    };
    box.onfocus = function(){ if(box.matches(":focus-visible")) place(cur); }; box.onblur = hide;
    return {X:X, Y:Y, m:m, iw:iw, ih:ih, n:n, svg:svg, clip:box.querySelector("clipPath rect"), hide:hide};
  }

  /* ---------- portfolio ---------- */
  function layerTotals(){
    return LAYERS.map(function(l){ var it = HOLDINGS.filter(function(h){ return h.layer === l; }); return {name:l, items:it, w:it.reduce(function(a, h){ return a + h.w; }, 0)}; }).sort(function(a,b){ return b.w - a.w; });
  }
  function monthTables(){
    var years = (window.PAST_YEARS || []).concat([{y:YEAR, m:MONTHLY, a:SUMMARY.ytd, x:SUMMARY.spxYtd, s:SUMMARY.smhYtd}]).reverse();
    var rows = [["Account", 1, "a"], ["SMH", 3, "s"], ["S&amp;P 500", 2, "x"]];
    return years.map(function(yr){
      function c(v, k){ return '<td class="' + (k || "") + ' ' + cls(v) + '">' + signed(v) + '</td>'; }
      var wide = '<table class="monthly"><caption class="sr">Monthly returns in ' + yr.y + '</caption><thead><tr><th scope="col">Month</th>' + yr.m.map(function(q){ return '<th scope="col">' + q[0] + '</th>'; }).join("") + '<th scope="col">' + yr.y + '</th></tr></thead><tbody>' +
        rows.map(function(r, i){ return '<tr' + (i ? '' : ' class="main"') + '><th scope="row">' + r[0] + '</th>' + yr.m.map(function(q){ return c(q[r[1]]); }).join("") + c(yr[r[2]], "ytd") + '</tr>'; }).join("") + '</tbody></table>';
      var tall = '<table class="monthly tall"><caption class="sr">Monthly returns in ' + yr.y + '</caption><thead><tr><th scope="col">Month</th>' + rows.map(function(r){ return '<th scope="col">' + r[0] + '</th>'; }).join("") + '</tr></thead><tbody>' +
        yr.m.map(function(q){ return '<tr><th scope="row">' + q[0] + '</th>' + rows.map(function(r){ return c(q[r[1]], r[1] === 1 ? "me" : ""); }).join("") + '</tr>'; }).join("") + '<tr class="main"><th scope="row">' + yr.y + '</th>' + rows.map(function(r){ return c(yr[r[2]]); }).join("") + '</tr></tbody></table>';
      return '<div class="table-wrap">' + wide + tall + '</div>';
    }).join("");
  }
  /* My rules, checked against the holdings each time the data changes. */
  function ruleNow(of){ return of === "cash" ? SUMMARY.cash : (of.indexOf("layer:") === 0 ? HOLDINGS.reduce(function(a, h){ return a + (h.layer === of.slice(6) ? h.w : 0); }, 0) : (HOLD[of] || {w:0}).w); }
  var RULE_CLS = {Kept:"ok", Broken:"broken", Due:"review"};
  function rulesHtml(){
    return '<ul class="rules">' + RULES.map(function(r){
      var lim = r.min != null ? r.min : r.max, st = r.status, gauge = '<span class="ru-g"></span>';
      if(lim != null){
        var v = ruleNow(r.of), ok = r.min != null ? v >= lim : v <= lim, top = Math.max(v, lim) * 1.2;
        st = ok ? "Kept" : (r.over || "Broken");
        gauge = '<span class="ru-g"><span class="ru-bar" aria-hidden="true"><i style="width:' + (v / top * 100).toFixed(1) + '%"></i><b style="left:' + (lim / top * 100).toFixed(1) + '%"></b></span><span class="ru-v">' + v.toFixed(1) + '%</span></span>';
      }
      return '<li><a href="' + postUrlById(r.post) + '"><span class="ru-t">' + esc(r.text) + '</span>' + gauge + '<span class="status ' + (RULE_CLS[st] || "") + '">' + st + '</span></a></li>';
    }).join("") + '</ul>';
  }
  function renderPortfolio(){
    var layers = layerTotals(), maxW = Math.max(SUMMARY.cash, layers[0].w);
    function bar(name, sub, w, c){ return '<div class="arow' + c + '"><div class="aname">' + esc(name) + '<span class="atk">' + sub + '</span></div><div class="abar" aria-hidden="true"><i style="width:' + (w / maxW * 100).toFixed(1) + '%"></i></div><div class="aval">' + w.toFixed(1) + '%</div></div>'; }
    var alloc = layers.map(function(l){ return bar(l.name, l.items.map(function(h){ return h.t; }).join(" · "), l.w, ""); }).join("") + bar("Cash", "Money market", SUMMARY.cash, " cash");
    var dec = DECISIONS.map(function(d, i){ return '<li><a href="' + postUrlById(d.post) + '"><span class="dnum">' + (i + 1) + '</span><span class="d">' + fmtDay(d.d) + '</span><span>' + esc(d.label) + '</span></a></li>'; }).join("");
    $("root").innerHTML =
      '<div class="page-head"><h1 class="page-title">' + sq("Portfolio") + '</h1><p class="asof">As of the ' + fmtLong(ASOF) + ' close</p></div>' +
      '<div class="kpi-strip">' +
        '<div class="tile"><span class="label">Since start</span><span class="v ' + cls(SUMMARY.sinceStart) + '">' + signed(SUMMARY.sinceStart) + '</span><span class="cap">Account value vs. money put in</span></div>' +
        '<div class="tile"><span class="label">' + YEAR + ' so far</span><span class="v ' + cls(SUMMARY.ytd) + '">' + signed(SUMMARY.ytd) + '</span><span class="cap">Time-weighted &middot; S&amp;P 500 ' + signed(SUMMARY.spxYtd) + '</span></div>' +
        '<div class="tile"><span class="label">Cash</span><span class="v">' + SUMMARY.cash.toFixed(1) + '%</span><span class="cap">Of the account</span></div>' +
        '<div class="tile"><span class="label">Positions</span><span class="v">' + SUMMARY.positions + '</span><span class="cap">Plus cash</span></div>' +
      '</div>' +
      '<section class="card" aria-labelledby="perfTitle"><div class="card-head"><div><h2 class="card-title" id="perfTitle">Return, and the decisions behind it</h2><p class="card-sub">Time-weighted. Each number opens the post about that move.</p></div>' +
        '<ul class="legend" aria-hidden="true"><li><span class="key" style="background:var(--accent)"></span>Account</li><li><span class="key" style="background:var(--ctx-1)"></span>Semiconductor ETF (SMH)</li><li><span class="key" style="background:var(--ctx-2)"></span>S&amp;P 500</li></ul></div>' +
        '<div class="chart-bar" id="chartBar"></div>' +
        '<div class="chart" id="chart" tabindex="0" role="img" aria-label="Line chart of time-weighted returns in ' + YEAR + ' with numbered decision points. Account ' + signed(SUMMARY.ytd) + ', semiconductor ETF ' + signed(SUMMARY.smhYtd) + ', S&amp;P 500 ' + signed(SUMMARY.spxYtd) + '. The decisions are listed below the chart."></div>' +
        '<ol class="decisions" aria-label="Decision points">' + dec + '</ol>' + monthTables() + '</section>' +
      '<section class="card" aria-labelledby="allocTitle"><div class="card-head"><h2 class="card-title" id="allocTitle">Where the money sits</h2><a class="more" href="' + ROOT + 'map.html">Bottleneck map <span aria-hidden="true">&rarr;</span></a></div><div class="sankey" id="moneyFlow"></div><div class="alloc">' + alloc + '</div></section>' +
      '<section class="card" aria-labelledby="ruleTitle"><div class="card-head"><h2 class="card-title" id="ruleTitle">My rules</h2><p class="card-sub">The mark on each bar is the limit</p></div>' + rulesHtml() + '</section>' +
      '<section class="card" aria-labelledby="holdTitle"><div class="card-head"><h2 class="card-title" id="holdTitle">Holdings</h2></div><div class="hold-wrap" id="holdWrap"></div></section>' +
      '<p class="note">' + (PARTIAL_NOTE ? esc(PARTIAL_NOTE) + " " : "") + 'Return vs. cost uses the brokerage cost basis. Time-weighted returns remove the effect of when cash was added.</p>';
    state.range = longest(); renderHoldings(); renderChartBar(); renderChart(); renderFlow(); countUps(".kpi-strip .tile .v");
    onView(document.querySelectorAll(".rules,.sankey"), function(el){ el.classList.add("in"); });
  }
  function renderHoldings(){
    var rows = HOLDINGS.slice().sort(function(a,b){ return state.sort === "r" ? b.r - a.r : b.w - a.w; }), from = yearStart(YEAR);
    var maxW = HOLDINGS.reduce(function(mx,h){ return Math.max(mx, h.w); }, SUMMARY.cash);
    function weight(w){ return '<td class="r"><div class="wcell"><span class="wbar" aria-hidden="true"><i style="width:' + (w / maxW * 100).toFixed(1) + '%"></i></span><span class="num">' + w.toFixed(1) + '%</span></div></td>'; }
    function sortable(key, label){ var on = state.sort === key; return '<th scope="col" class="r"' + (on ? ' aria-sort="descending"' : '') + '><button type="button" data-sort="' + key + '">' + label + '</button></th>'; }
    var body = rows.map(function(h){
      return '<tr data-row="' + h.t + '"><td class="tkr"><a href="' + thesisUrl(h.t) + '">' + h.t + '</a></td><td class="co">' + esc(h.name) + '</td><td class="ly">' + esc(h.layer) + '</td>' +
        '<td class="spk">' + stockSpark(h.t, 120, 26, {from:from}) + '</td>' + weight(h.w) + '<td class="r ret ' + cls(h.r) + '">' + signed(h.r) + '</td></tr>';
    }).join("") + '<tr class="cashrow"><td class="tkr">CASH</td><td class="co">Money market</td><td class="ly"></td><td class="spk"></td>' + weight(SUMMARY.cash) + '<td class="r ret"></td></tr>';
    $("holdWrap").innerHTML = '<table class="holdings"><thead><tr><th scope="col">Ticker</th><th scope="col">Company</th><th scope="col" class="ly">Layer</th><th scope="col" class="spk">Price in ' + YEAR + '</th>' + sortable("w", "Weight") + sortable("r", "Vs. cost") + '</tr></thead><tbody>' + body + '</tbody></table>';
    $("holdWrap").querySelectorAll("th button").forEach(function(b){ b.addEventListener("click", function(){ var k = b.getAttribute("data-sort"); state.sort = k; renderHoldings(); $("holdWrap").querySelector('[data-sort="' + k + '"]').focus({preventScroll:true}); }); });
    $("holdWrap").querySelectorAll("tr[data-row]").forEach(function(tr){ tr.addEventListener("click", function(e){ if(e.target.closest("a")) return; tr.querySelector("a").click(); }); });
  }

  /* The main chart: a view (return, or distance below the high), a range, and a replay of the year. */
  function rangeList(){
    return [["1M", "1M"], ["3M", "3M"], ["6M", "6M"], ["year", YEAR]].concat(yearStart(YEAR) > 0 ? [["all", "All"]] : []);
  }
  /* Early in a new year there is little to see in it, so the chart opens on everything instead. */
  function longest(){ var y = yearStart(YEAR); return y > 0 && SERIES.dates.length - y < 60 ? "all" : "year"; }
  function replayName(){ return longest() === "all" ? "Replay" : "Replay " + YEAR; }
  function rangeFrom(r){
    if(r === "all") return 0;
    if(r === "year") return yearStart(YEAR);
    var p = parts(ASOF), d = new Date(Date.UTC(p.y, p.m - parseInt(r, 10), Math.min(p.d, 28)));
    return idxOn(d.toISOString().slice(0, 10));
  }
  function chartVals(vals, from){
    if(state.mode === "dd"){ var top = 0; return vals.map(function(v){ top = Math.max(top, v); return ((1 + v / 100) / (1 + top / 100) - 1) * 100; }); }
    return vals.map(function(v){ return ((1 + v / 100) / (1 + vals[from] / 100) - 1) * 100; });
  }
  function renderChartBar(){
    var bar = $("chartBar"); if(!bar) return;
    function seg(name, key, list){ return '<div class="seg" role="group" aria-label="' + name + '">' + list.map(function(o){ return '<button type="button" data-' + key + '="' + o[0] + '" aria-pressed="' + (state[key] === o[0]) + '">' + o[1] + '</button>'; }).join("") + '</div>'; }
    bar.innerHTML = seg("What the chart shows", "mode", [["ret", "Return"], ["dd", "Below its high"]]) + seg("Time range", "range", rangeList()) +
      (MOTION ? '<button type="button" class="replay" id="replayBtn"><svg viewBox="0 0 12 12" aria-hidden="true"><path class="fl-pause" d="M2.5 2.5h7v7h-7z"/><path class="fl-play" d="M3 1.2v9.6L10.4 6z"/></svg><span>' + replayName() + '</span></button>' : '');
    bar.querySelectorAll(".seg button").forEach(function(b){ b.addEventListener("click", function(){
      stopReplay();
      ["mode", "range"].forEach(function(k){ if(b.hasAttribute("data-" + k)) state[k] = b.getAttribute("data-" + k); });
      bar.querySelectorAll(".seg button").forEach(function(x){ x.setAttribute("aria-pressed", String(state.mode === x.getAttribute("data-mode") || state.range === x.getAttribute("data-range"))); });
      renderChart(true);
    }); });
    if($("replayBtn")) $("replayBtn").addEventListener("click", function(){ if(playing) stopReplay(); else startReplay(); });
  }
  var chartNow = null, playing = null;
  function renderChart(slide){
    var box = $("chart"); if(!box) return;
    if(playing) stopReplay();
    var from = rangeFrom(state.range), acct = chartVals(SERIES.acct, from);
    chartNow = lineChart(box, {
      endLabels:true, from:from, slide:slide === true,
      series:[{vals:acct, color:"var(--accent)", label:"Account", short:"Account", main:true}, {vals:chartVals(SERIES.smh, from), color:"var(--ctx-1)", label:"SMH", short:"SMH"}, {vals:chartVals(SERIES.spx, from), color:"var(--ctx-2)", label:"S&P 500", short:"S&amp;P 500"}],
      marks:[function(X, Y, narrow, shows){
        var r = narrow ? 7 : 9, off = narrow ? 14 : 18, out = "";
        DECISIONS.forEach(function(d, i){
          if(!shows(d.d)) return;
          var x = X(toT(d.d)), y = Y(acct[idxOn(d.d)]) - off; if(y < r + 1) y += off * 2;
          var up = y < Y(acct[idxOn(d.d)]);
          out += '<a tabindex="-1" href="' + postUrlById(d.post) + '" aria-label="Decision ' + (i + 1) + ': ' + esc(d.label) + '"><line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (up ? y + r : y - r).toFixed(1) + '" y2="' + (up ? y + off - 3 : y - off + 3).toFixed(1) + '" stroke="var(--accent)" stroke-width="1"/>' +
            '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.5"/><text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" dy="0.35em" text-anchor="middle" font-size="' + (narrow ? 9 : 11) + '" font-weight="650" fill="var(--accent-ink)">' + (i + 1) + '</text></a>';
        });
        return out;
      }]
    });
  }
  /* Replay: the lines draw day by day, stopping for a moment at each decision. */
  function startReplay(){
    var bar = $("chartBar"), box = $("chart");
    state.mode = "ret"; state.range = longest(); renderChart();
    bar.querySelectorAll(".seg button").forEach(function(x){ x.setAttribute("aria-pressed", String(x.getAttribute("data-mode") === "ret" || x.getAttribute("data-range") === state.range)); });
    var c = chartNow, from = rangeFrom(state.range), acct = chartVals(SERIES.acct, from), full = c.clip.getAttribute("width"), me = {}, pos = from, hold = 0, last = 0;
    var todo = DECISIONS.map(function(d, i){ return {i:idxOn(d.d), label:d.label, d:d.d, n:i + 1}; }).filter(function(d){ return d.i >= from; }), marks = box.querySelectorAll(".marks > a"), next = 0;
    c.hide(); box.classList.remove("go", "pre"); box.classList.add("playing");
    box.querySelectorAll(".ln").forEach(function(l){ l.style.strokeDasharray = l.style.strokeDashoffset = ""; });
    var g = document.createElementNS("http://www.w3.org/2000/svg", "circle"); g.setAttribute("r", "5"); g.setAttribute("class", "rp-dot"); c.svg.appendChild(g);
    var lab = document.createElement("p"); lab.className = "rp"; lab.setAttribute("aria-hidden", "true"); lab.innerHTML = "<b></b><span></span><em></em>"; box.appendChild(lab);
    playing = me; me.done = function(){
      c.clip.setAttribute("width", full); box.classList.remove("playing"); g.remove(); lab.remove();
      marks.forEach(function(a){ a.classList.remove("on"); }); if($("replayBtn")) $("replayBtn").classList.remove("on"), $("replayBtn").querySelector("span").textContent = replayName();
    };
    $("replayBtn").classList.add("on"); $("replayBtn").querySelector("span").textContent = "Stop";
    var rate = (c.n - from) / 11000;
    requestAnimationFrame(function f(now){
      if(playing !== me) return;
      var dt = last ? Math.min(50, now - last) : 0; last = now;
      if(hold > 0) hold -= dt;
      else {
        pos = Math.min(c.n, pos + dt * rate);
        if(next < todo.length && pos >= todo[next].i){ pos = todo[next].i; marks[next].classList.add("on"); lab.lastChild.textContent = todo[next].label; hold = 1200; next++; }
      }
      var i = Math.floor(pos), k = pos - i, j = Math.min(c.n, i + 1), v = acct[i] + (acct[j] - acct[i]) * k, x = c.X(TS[i] + (TS[j] - TS[i]) * k);
      c.clip.setAttribute("width", Math.max(0, x - c.m.l + 1).toFixed(1));
      g.setAttribute("cx", x.toFixed(1)); g.setAttribute("cy", c.Y(v).toFixed(1));
      lab.firstChild.textContent = signed(v, 0); lab.childNodes[1].textContent = fmtDay(SERIES.dates[i]);
      if(pos >= c.n){ setTimeout(function(){ if(playing === me) stopReplay(); }, 1600); return; }
      requestAnimationFrame(f);
    });
  }
  function stopReplay(){ if(!playing) return; var me = playing; playing = null; me.done(); }

  /* Where the money sits, drawn as a flow: the account splits into layers, and each layer into its stocks. */
  function renderFlow(){
    var box = $("moneyFlow"); if(!box) return;
    var W = box.clientWidth; if(!W || W < 620){ box.innerHTML = ""; return; }
    var S = 3.9, ROW = 19, y = 30, xL = Math.round(W * .4), xT = W - 176, total = 0;
    var layers = layerTotals().concat([{name:"Cash", w:SUMMARY.cash, cash:true, items:[{t:"", w:SUMMARY.cash}]}]);
    layers.forEach(function(l){
      l.a = y;
      l.items.forEach(function(h){ var th = h.w * S, slot = Math.max(th, ROW); l.pos = l.pos || []; l.pos.push({h:h, y:y + (slot - th) / 2, th:th}); y += slot + 5; });
      l.th = l.w * S; l.y = (l.a + y - 5 - l.th) / 2; total += l.th; y += 17;
    });
    var H = y - 12, trunk = (H + 18 - total) / 2, ty = trunk;
    function ribbon(x0, a, x1, b, th){ var m = (x0 + x1) / 2, f = function(v){ return v.toFixed(1); }; return 'M' + x0 + ' ' + f(a) + 'C' + m + ' ' + f(a) + ' ' + m + ' ' + f(b) + ' ' + x1 + ' ' + f(b) + 'L' + x1 + ' ' + f(b + th) + 'C' + m + ' ' + f(b + th) + ' ' + m + ' ' + f(a + th) + ' ' + x0 + ' ' + f(a + th) + 'Z'; }
    var s = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="The account splits into layers, and each layer into its stocks. The same numbers are in the holdings table below.">' +
      '<text class="sk-h" x="0" y="' + (trunk - 10).toFixed(1) + '">Account</text><text class="sk-h" x="' + (W - 64) + '" y="14" text-anchor="end">Weight</text><text class="sk-h" x="' + W + '" y="14" text-anchor="end">Vs. cost</text><rect class="sk-n" x="0" y="' + trunk.toFixed(1) + '" width="8" height="' + total.toFixed(1) + '" rx="2"/>';
    var words = "";
    layers.forEach(function(l, i){
      s += '<path class="sk-b' + (l.cash ? " cash" : "") + '" data-l="' + i + '" d="' + ribbon(8, ty, xL, l.y, l.th) + '"/>'; ty += l.th;
      var at = l.y;
      l.pos.forEach(function(q){
        var t = q.h.t, band = '<path class="sk-b' + (l.cash ? " cash" : "") + '" d="' + ribbon(xL + 5, at, xT, q.y, q.th) + '"/>', mid = (q.y + q.th / 2).toFixed(1); at += q.th;
        s += t ? '<a class="sk-a" href="' + thesisUrl(t) + '" data-l="' + i + '" tabindex="-1">' + band + '<rect class="sk-hit" x="' + xT + '" y="' + (mid - ROW / 2) + '" width="' + (W - xT) + '" height="' + ROW + '"/><rect class="sk-n" x="' + xT + '" y="' + q.y.toFixed(1) + '" width="5" height="' + Math.max(1.5, q.th).toFixed(1) + '" rx="1"/>' +
          '<text class="sk-t" x="' + (xT + 14) + '" y="' + mid + '" dy=".34em">' + t + '</text><text class="sk-v" x="' + (W - 64) + '" y="' + mid + '" dy=".34em" text-anchor="end">' + q.h.w.toFixed(1) + '%</text><text class="sk-v sk-r ' + cls(q.h.r) + '" x="' + W + '" y="' + mid + '" dy=".34em" text-anchor="end">' + signed(q.h.r, 0) + '</text></a>'
          : band + '<rect class="sk-n cash" x="' + xT + '" y="' + q.y.toFixed(1) + '" width="5" height="' + q.th.toFixed(1) + '" rx="1"/><text class="sk-t" x="' + (xT + 14) + '" y="' + mid + '" dy=".34em">CASH</text><text class="sk-v" x="' + (W - 64) + '" y="' + mid + '" dy=".34em" text-anchor="end">' + l.w.toFixed(1) + '%</text>';
      });
      s += '<rect class="sk-n' + (l.cash ? " cash" : "") + '" x="' + xL + '" y="' + l.y.toFixed(1) + '" width="5" height="' + l.th.toFixed(1) + '" rx="1"/>';
      words += '<text class="sk-l" x="' + (xL + 16) + '" y="' + (l.y + l.th / 2).toFixed(1) + '" dy=".34em">' + esc(l.name) + '<tspan dx="8" class="sk-p">' + l.w.toFixed(1) + '%</tspan></text>';
    });
    box.innerHTML = s + words + '</svg>';
    function light(e){
      var a = e.type === "pointerleave" ? null : e.target.closest && e.target.closest("[data-l]"), l = a && a.getAttribute("data-l"), one = a && a.classList.contains("sk-a");
      box.classList.toggle("lit", !!a);
      box.querySelectorAll("[data-l]").forEach(function(el){ el.classList.toggle("on", !!a && el.getAttribute("data-l") === l && (!one || el === a || !el.classList.contains("sk-a"))); });
    }
    box.onpointerover = light; box.onpointerleave = light;
  }

  /* ---------- map ---------- */
  var LEVEL = ["", "Loose", "Easing", "Balanced", "Tight", "Tightest"];
  var PINCH = [0, .86, .66, .46, .27, .1];
  function pinchD(f, w, h){
    var c = h / 2, gap = (h - 8) / 4, out = [];
    for(var i = 0; i < 5; i++){
      var off = (i - 2) * gap, yL = c + off, yP = c + off * f, yR = c + off * (0.45 + f * 0.4);
      out.push('M2 ' + yL.toFixed(1) + 'C' + (w * .32).toFixed(1) + ' ' + yL.toFixed(1) + ' ' + (w * .32).toFixed(1) + ' ' + yP.toFixed(1) + ' ' + (w * .55).toFixed(1) + ' ' + yP.toFixed(1) + 'C' + (w * .74).toFixed(1) + ' ' + yP.toFixed(1) + ' ' + (w * .74).toFixed(1) + ' ' + yR.toFixed(1) + ' ' + (w - 2) + ' ' + yR.toFixed(1));
    }
    return out;
  }
  function pinchSvg(level, w, h, style, squeeze){
    var anim = squeeze && MOTION && !SEEN, ds = pinchD(anim ? 1 : PINCH[level], w, h);
    return '<svg class="pinch" viewBox="0 0 ' + w + ' ' + h + '"' + (style ? ' style="' + style + '"' : '') + (anim ? ' data-f="' + PINCH[level] + '" data-w="' + w + '" data-h="' + h + '"' : '') + ' aria-hidden="true">' +
      ds.map(function(d, i){ return '<path class="' + (i === 2 ? "c" : "") + '" d="' + d + '"/>'; }).join("") + '</svg>';
  }
  /* Each layer starts loose and pinches to its real tightness as it scrolls into view. */
  function squeezeMap(){
    onView(document.querySelectorAll(".pinch[data-f]"), function(svg){
      var f1 = +svg.getAttribute("data-f"), w = +svg.getAttribute("data-w"), h = +svg.getAttribute("data-h"), paths = svg.querySelectorAll("path");
      tween(1300, function(k){ var ds = pinchD(1 + (f1 - 1) * k, w, h); for(var i = 0; i < paths.length; i++) paths[i].setAttribute("d", ds[i]); }, null, easeBack);
    }, "0px 0px -18% 0px");
  }
  function node(t){
    var h = HOLD[t], th = THESES[t];
    if(!h) return '<a class="node watch" href="' + tickerHref(t) + '" data-t="' + t + '"><span class="tkr">' + t + '</span><span class="nw">Watching</span></a>';
    return '<a class="node" href="' + tickerHref(t) + '" data-t="' + t + '" aria-label="' + esc(th ? th.name : t) + ', ' + h.w.toFixed(1) + ' percent of account, ' + signed(h.r, 0) + ' versus cost"><span class="tkr">' + t + '</span><span class="nw">' + h.w.toFixed(1) + '%</span><span class="nr ' + cls(h.r) + '">' + signed(h.r, 0) + '</span></a>';
  }
  function slug(s){ return s.toLowerCase().replace(/[^a-z0-9]+/g, "-"); }
  function showLayer(){ var el = location.hash && document.getElementById(location.hash.slice(1)); document.querySelectorAll(".layer.hl").forEach(function(x){ x.classList.remove("hl"); }); if(el){ el.classList.add("hl"); el.scrollIntoView({block:"center"}); } }
  function renderMap(){
    $("root").innerHTML =
      '<div class="page-head"><h1 class="page-title">' + sq("The bottleneck map") + '</h1><p class="asof">Updated ' + fmtLong(ASOF) + '</p></div>' +
      '<p class="lede">Every AI data center depends on these layers. I try to own the tightest ones, and the ones likely to be next.</p>' +
      '<div class="map-key"><span>' + pinchSvg(1, 44, 24, "width:44px;height:24px") + 'Loose</span><span>' + pinchSvg(5, 44, 24, "width:44px;height:24px") + 'Tightest</span><span>Percent of account &middot; return vs. cost</span></div>' +
      '<div class="map">' + MAP_LAYERS.map(function(l){
        var posts = l.posts.map(function(id){ var p = BY_ID[id]; return p ? '<li><a href="' + postUrl(p) + '">' + esc(p.title) + '</a></li>' : ""; }).join("");
        return '<section class="layer" id="' + slug(l.name) + '" aria-label="' + esc(l.name) + '">' + pinchSvg(l.level, 120, 62, "", true) +
          '<div><h2 class="lname">' + esc(l.name) + '</h2><p class="ldesc">' + esc(l.desc) + '</p><p class="lnote"><span class="level">' + LEVEL[l.level] + '</span>' + esc(l.note) + '</p></div>' +
          '<div class="nodes">' + l.tickers.map(node).join("") + (l.watch || []).map(node).join("") + '</div>' + (posts ? '<ul class="lposts">' + posts + '</ul>' : '') + '</section>';
      }).join("") + '</div><p class="note">How tight each layer is comes from my own reading of company reports and news, not from a dataset.</p>';
    squeezeMap(); showLayer(); window.addEventListener("hashchange", showLayer);
  }

  /* ---------- theses ---------- */
  var STATUS_CLS = {"On track":"ok", "Under review":"review", "Broken":"broken", "Closed":"", "Watching":"watching"};
  function statusHtml(s){ return '<span class="status ' + (STATUS_CLS[s] || "") + '">' + s + '</span>'; }
  function convHtml(n){ var w = ["none","low","medium","high"][n]; return '<span class="conv" title="Conviction: ' + w + '" aria-label="Conviction ' + w + '"><i class="' + (n >= 1 ? "on" : "") + '"></i><i class="' + (n >= 2 ? "on" : "") + '"></i><i class="' + (n >= 3 ? "on" : "") + '"></i></span>'; }
  function thRow(t){
    var th = THESES[t], h = HOLD[t];
    var w = h ? '<span class="th-num w">' + h.w.toFixed(1) + '%</span>' : '<span class="th-num w muted">' + (th.watch ? "Not owned" : "Closed") + '</span>';
    var r = h ? '<span class="th-num rr ' + cls(h.r) + '">' + signed(h.r, 0) + '</span>' : (th.result != null ? '<span class="th-num rr ' + cls(th.result) + '">' + signed(th.result, 0) + '</span>' : '<span class="th-num rr muted">&ndash;</span>');
    return '<a class="th-row" href="' + thesisUrl(t) + '"><span class="tkr">' + t + '</span><span class="th-n th-name">' + esc(th.name) + '<span class="th-sub">' + esc((th.thesis.match(/^[^.]*\./) || [th.thesis])[0]) + '</span></span>' + statusHtml(th.status) + (th.conv ? convHtml(th.conv) : '<span class="conv"></span>') + w + r + '</a>';
  }
  function renderTheses(){
    var open = HOLDINGS.map(function(h){ return h.t; }).filter(function(t){ return THESES[t]; });
    var closed = Object.keys(THESES).filter(function(t){ return THESES[t].status === "Closed"; });
    var watch = Object.keys(THESES).filter(function(t){ return THESES[t].watch; });
    var review = open.filter(function(t){ return THESES[t].status === "Under review"; }).length;
    var cols = '<div class="th-cols" aria-hidden="true"><span>Ticker</span><span>Company and thesis</span><span>Status</span><span>Conviction</span><span class="r">Weight</span><span class="r">Vs. cost</span></div>';
    $("root").innerHTML =
      '<div class="page-head"><h1 class="page-title">' + sq("Theses") + '</h1><p class="asof">' + open.length + ' open &middot; ' + review + ' under review</p></div>' +
      '<p class="lede">What I own, why I own it, and what would make me sell. Closed theses stay here with their results.</p>' +
      '<section class="th-group"><h2 class="label">Open positions</h2>' + cols + '<div class="th-list">' + open.map(thRow).join("") + '</div></section>' +
      '<section class="th-group"><h2 class="label">Closed</h2><div class="th-list">' + closed.map(thRow).join("") + '</div></section>' +
      '<section class="th-group"><h2 class="label">Watching, not owned</h2><div class="th-list">' + watch.map(thRow).join("") + '</div></section>' +
      '<p class="note">Status and conviction are my own judgment and change as the posts do.</p>';
  }
  function renderStockChart(t){
    var box = $("tpChart"); if(!box) return;
    var a = PRICES[t]; if(!a) return;
    var i0 = firstPriced(t, 0), base = a[i0], vals = a.map(function(v){ return v == null ? null : (v / base - 1) * 100; });
    var trades = TRADES.filter(function(tr){ return tr.t === t; }), posts = POSTS.filter(function(p){ return p.allTickers.indexOf(t) > -1; });
    lineChart(box, {
      height:function(narrow){ return narrow ? 220 : 300; },
      series:[{vals:vals, color:"var(--accent)", label:t, short:t, main:true}],
      tipExtra:function(i){
        var d = SERIES.dates[i];
        return trades.filter(function(tr){ return tr.d === d; }).map(function(tr){ return tr.a + " " + tr.t; }).concat(posts.filter(function(p){ return idxOn(p.date) === i; }).map(function(p){ return p.title; }));
      },
      marks:[function(X, Y){
        var out = "";
        posts.forEach(function(p){
          var i = idxOn(p.date), v = vals[i]; if(v == null) return;
          out += '<a href="' + postUrl(p) + '" tabindex="-1" aria-label="' + esc(p.title) + '"><circle cx="' + X(TS[i]).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="9" fill="transparent"/><circle class="mk-post" cx="' + X(TS[i]).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="3.5"/><title>' + esc(p.title) + '</title></a>';
        });
        trades.forEach(function(tr){
          var v = vals[idxOn(tr.d)]; if(v == null) return;
          var x = X(toT(tr.d)), y = Y(v);
          out += BUY[tr.a]
            ? '<path d="M' + x.toFixed(1) + ' ' + (y + 8).toFixed(1) + 'l-6 10h12z" fill="var(--accent)" stroke="var(--surface)" stroke-width="1.5"><title>' + tr.a + ' ' + fmtDay(tr.d) + '</title></path>'
            : '<path d="M' + x.toFixed(1) + ' ' + (y - 8).toFixed(1) + 'l-6 -10h12z" fill="var(--ink-2)" stroke="var(--surface)" stroke-width="1.5"><title>' + tr.a + ' ' + fmtDay(tr.d) + '</title></path>';
        });
        return out;
      }]
    });
  }
  function renderThesis(t){
    var th = THESES[t], h = HOLD[t];
    var posts = POSTS.filter(function(p){ return p.allTickers.indexOf(t) > -1; });
    var trades = TRADES.filter(function(tr){ return tr.t === t; });
    var items = posts.map(function(p){ return {d:p.date, p:p}; }).concat(trades.map(function(tr){ return {d:tr.d, tr:tr}; }));
    items.sort(function(a,b){ return a.d < b.d ? 1 : (a.d > b.d ? -1 : (a.tr ? 1 : -1)); });
    var a = PRICES[t], y0 = yearStart(YEAR), i0 = firstPriced(t, 0), iy = firstPriced(t, y0), listed = i0 > 0 && i0 >= y0;
    var ytd = iy > -1 ? (lastPrice(t) / a[iy] - 1) * 100 : null, one = SERIES.dates[0].slice(0, 4) === String(+YEAR - 1);
    var firstPost = posts.length ? posts[posts.length - 1] : null, sinceFirst = firstPost ? sinceChange(t, firstPost.date) : null;
    var tiles = h
      ? '<div class="tile"><span class="label">Weight</span><span class="v">' + h.w.toFixed(1) + '%</span><span class="cap">Of the account</span></div><div class="tile"><span class="label">Vs. cost</span><span class="v ' + cls(h.r) + '">' + signed(h.r, 1) + '</span><span class="cap">Brokerage cost basis</span></div>'
      : '<div class="tile"><span class="label">Position</span><span class="v">' + (th.watch ? "None" : "Closed") + '</span><span class="cap">' + esc(th.closed || "Not owned") + '</span></div><div class="tile"><span class="label">Posts</span><span class="v">' + posts.length + '</span><span class="cap">Mentioning ' + t + '</span></div>';
    tiles += '<div class="tile"><span class="label">' + (listed ? "Since listing" : "Stock in " + YEAR) + '</span><span class="v ' + cls(ytd || 0) + '">' + (ytd == null ? "n/a" : signed(ytd, 0)) + '</span><span class="cap">Through ' + fmtDay(ASOF) + '</span></div>' +
      '<div class="tile"><span class="label">Since first post</span><span class="v ' + cls(sinceFirst || 0) + '">' + (sinceFirst == null ? "n/a" : signed(sinceFirst, 0)) + '</span><span class="cap">' + (firstPost ? fmtMid(firstPost.date) : "No posts yet") + '</span></div>';
    var tl = items.map(function(it){
      if(it.tr && posts.some(function(p){ return p.date === it.d; })) return "";
      if(it.tr) return '<li><span class="d">' + fmtShort(it.d) + '</span><span>' + tradeBadge(it.tr) + '</span><span></span></li>';
      var c = sinceChange(t, it.p.date);
      var did = trades.filter(function(tr){ return tr.d === it.d; }).map(function(tr){ return " " + tradeBadge(tr); }).join("");
      return '<li><span class="d">' + fmtShort(it.d) + '</span><span><a href="' + postUrl(it.p) + '">' + esc(it.p.title) + '</a>' + did + '</span>' + (c == null ? '<span></span>' : '<span class="since ' + cls0(c) + '">' + signed(c, 0) + ' since</span>') + '</li>';
    }).join("");
    var evs = (EVENTS.upcoming || []).filter(function(e){ return (e.tickers || []).indexOf(t) > -1 && !countdown(e, Date.now()).past; });
    $("root").innerHTML =
      '<a class="back" href="' + ROOT + 'theses.html"><span aria-hidden="true">&larr;</span> Theses</a>' +
      '<div class="tp-head"><span class="tp-tkr">' + t + '</span><h1 class="page-title">' + sq(esc(th.name)) + '</h1><div class="tp-badges">' + statusHtml(th.status) + (th.conv ? '<span class="conv-wrap">Conviction ' + convHtml(th.conv) + '</span>' : '') +
        (h ? '<span class="asof">' + esc(h.layer) + '</span>' : '') + (th.since ? '<span class="asof">Held since ' + esc(th.since) + '</span>' : '') + '</div></div>' +
      '<div class="kpi-strip">' + tiles + '</div>' +
      '<div class="tp-grid"><section class="card tp-block"><h2 class="label">The thesis</h2><p>' + esc(th.thesis) + '</p></section><section class="card tp-block"><h2 class="label">' + (th.status === "Closed" ? "Why I sold" : "What would change my mind") + '</h2><p>' + esc(th.trigger) + '</p></section></div>' +
      (evs.length ? '<section class="card"><div class="card-head"><h2 class="card-title">Coming up</h2><a class="more" href="' + ROOT + 'calendar.html">Full calendar <span aria-hidden="true">&rarr;</span></a></div><ul class="tline">' + evs.map(function(e){ return '<li><span class="d">' + fmtShort(e.when) + '</span><span><a href="' + ROOT + 'calendar.html#' + e.id + '">' + esc(e.title) + '</a><span class="dk">' + (e.call ? 'My call: ' + esc(e.call) : esc(e.watch)) + '</span></span><span class="since">' + countdown(e, Date.now()).txt + '</span></li>'; }).join("") + '</ul></section>' : '') +
      (a ? '<section class="card"><div class="card-head"><div><h2 class="card-title">' + t + (one ? ' in ' + YEAR : ' since ' + fmtLong(SERIES.dates[i0]).replace(/ \d+,/, "")) + '</h2><p class="card-sub">' + (listed && one ? "Since listing on " + fmtMid(SERIES.dates[i0]) + ". " : "") + 'Dots are posts. Arrows are my buys and sales.</p></div></div><div class="chart" id="tpChart" tabindex="0" role="img" aria-label="Price change for ' + t + ' with my trades and posts marked"></div></section>' : '') +
      '<section class="card"><div class="card-head"><h2 class="card-title">Posts and trades</h2></div><ul class="tline">' + tl + '</ul></section>';
    renderStockChart(t); countUps(".kpi-strip .tile .v");
  }

  /* ---------- calendar ---------- */
  var GRADE = {right:"Right", partly:"Partly", wrong:"Wrong"};
  var calFilter = "all";
  function clock(ms){ var sec = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), x = sec % 60; return h + ":" + (m < 10 ? "0" : "") + m + ":" + (x < 10 ? "0" : "") + x + " left"; }
  /* On an event's final day the big countdown ticks every second. */
  function tickHero(){
    document.querySelectorAll(".cd-big[data-ev]").forEach(function(el){
      (EVENTS.upcoming || []).forEach(function(x){
        if(x.id !== el.getAttribute("data-ev")) return;
        var c = countdown(x, Date.now());
        el.textContent = c.live ? clock(eventT(x) - Date.now()) : c.txt;
      });
    });
  }
  function callLine(e){ return e.call ? '<p class="ev-call"><span class="label">My call</span> ' + esc(e.call) + '</p>' : ''; }
  /* A link to one event opens it, wherever it sits on the page. */
  function showEvent(){
    var el = location.hash && document.getElementById(location.hash.slice(1)); document.querySelectorAll(".ev.hl").forEach(function(x){ x.classList.remove("hl"); });
    if(!el) return;
    var dt = el.querySelector("details"), up = el.closest("details"); if(dt) dt.open = true; if(up) up.open = true;
    el.classList.add("hl", "in"); el.scrollIntoView();
  }
  function renderCalendar(){
    var now = Date.now(), list = upcoming(now), next = list[0];
    var passedUnwritten = (EVENTS.upcoming || []).filter(function(e){ return countdown(e, now).past; });
    function chips(e){ return (e.tickers || []).map(chipLink).join(""); }
    function row(e){
      var c = countdown(e, now);
      return '<li class="ev fold" id="' + e.id + '"><details><summary><span class="ev-date"><span class="ev-day">' + fmtDay(e.when) + '</span><span class="ev-dow">' + eventDow(e) + (e.when.length > 10 || e.timeLabel ? ' &middot; ' + eventTime(e) : '') + '</span></span>' +
        '<span class="ev-body"><h3 class="ev-title">' + esc(e.title) + (e.tentative ? ' <span class="ev-tag">Not confirmed</span>' : '') + '</h3>' + (e.call ? '<span class="ev-call"><span class="label">My call</span> ' + esc(e.call) + '</span>' : '') + '</span>' +
        '<span class="ev-cd"><span class="cd' + (c.soon ? " soon" : "") + '" data-ev="' + e.id + '" data-date="">' + c.txt + '</span></span></summary>' +
        '<div class="ev-more"><p class="ev-why">' + esc(e.why) + '</p><p class="ev-watch"><span class="label">Watching</span> ' + esc(e.watch) + '</p>' + (chips(e) ? '<div class="chips">' + chips(e) + '</div>' : '') + '</div></details></li>';
    }
    var hero = next ? '<section class="ev-hero" id="' + next.id + '" aria-label="Next event"><span class="label">Next up &middot; ' + eventDow(next) + ' ' + fmtMid(next.when) + ' &middot; ' + eventTime(next) + '</span>' +
      '<h2 class="ev-hero-title">' + esc(next.title) + (next.tentative ? ' <span class="ev-tag">Not confirmed</span>' : '') + '</h2><p class="ev-why">' + esc(next.why) + '</p>' + callLine(next) +
      '<p class="ev-watch"><span class="label">Watching</span> ' + esc(next.watch) + '</p>' + (chips(next) ? '<div class="chips">' + chips(next) + '</div>' : '') +
      '<p class="ev-hero-cd"><span class="cd-big" data-ev="' + next.id + '" data-date="' + fmtDay(next.when) + '">' + countdown(next, now).txt + '</span></p></section>' : '';
    $("root").innerHTML =
      '<div class="page-head"><h1 class="page-title">' + sq("Calendar") + '</h1><p class="asof">Times are Eastern &middot; updated ' + fmtMid(EVENTS.updated) + '</p></div>' +
      '<p class="lede">Events that could move my holdings, and my call on each one.</p>' + hero +
      (list.length > 1 ? '<section class="th-group"><div class="th-top"><h2 class="label">After that</h2><a class="more" id="icsLink" href="' + ROOT + 'calendar.ics">Add to your calendar</a></div><ul class="evs">' + list.slice(1).map(row).join("") + '</ul></section>' : '') +
      (passedUnwritten.length ? '<section class="th-group"><h2 class="label">Just happened</h2><ul class="evs">' + passedUnwritten.map(function(e){ return '<li class="ev" id="' + e.id + '"><div class="ev-date"><span class="ev-day">' + fmtDay(e.when) + '</span><span class="ev-dow">' + eventDow(e) + '</span></div><div class="ev-body"><h3 class="ev-title">' + esc(e.title) + '</h3>' + callLine(e) + '<p class="ev-why">Graded in my next update.</p></div><div class="ev-cd"><span class="cd">Done</span></div></li>'; }).join("") + '</ul></section>' : '') +
      '<section class="th-group" id="pastCalls" aria-labelledby="pastTitle"><h2 class="label" id="pastTitle">Past calls</h2><div id="score"></div><div id="liveList"></div>' +
        '<details class="older" id="olderCalls"><summary>Calls before ' + fmtLong(EVENTS.liveSince) + '</summary><p class="note">I wrote these later, already knowing the results, so they don&rsquo;t count toward the score.</p><div id="oldScore"></div><div id="pastList"></div></details></section>';
    renderPast();
    riseIn(".evs .ev:not(.past)");
    showEvent(); window.addEventListener("hashchange", showEvent);
    /* Apple devices can follow the calendar and get later changes; elsewhere the link downloads it. */
    if(location.protocol === "https:" && /Mac|iPhone|iPad/.test(navigator.userAgent)) $("icsLink") && $("icsLink").setAttribute("href", "webcal://" + location.host + "/calendar.ics");
  }
  function tally(list){ var n = {right:0, partly:0, wrong:0, all:0}; list.forEach(function(e){ if(e.grade){ n[e.grade]++; n.all++; } }); return n; }
  var GRADES = ["right", "partly", "wrong"];
  function isLive(e){ return EVENTS.liveSince && e.when >= EVENTS.liveSince; }
  function pastRows(list){
    var cur = "", html = "";
    list.forEach(function(e){
      var d = parts(e.when), key = d.y + "-" + d.m, p = BY_ID[e.post];
      if(key !== cur){ html += (cur ? '</ul>' : '') + '<h3 class="month-h ev-mh" data-g="m' + key + '">' + MONTHS[d.m] + ' ' + d.y + '</h3><ul class="evs">'; cur = key; }
      html += '<li class="ev past"' + (e.id ? ' id="' + e.id + '"' : '') + ' data-g="' + esc(e.when + e.title) + '"><div class="ev-date"><span class="ev-day">' + fmtDay(e.when) + '</span></div>' +
        '<div class="ev-body"><h3 class="ev-title">' + (p ? '<a href="' + postUrl(p) + '" title="' + esc(p.title) + '">' + esc(e.title) + '</a>' : esc(e.title)) + '</h3>' + callLine(e) + '<p class="ev-why">' + esc(e.happened) + '</p></div>' +
        '<div class="ev-cd">' + (e.grade ? '<span class="grade g-' + e.grade + '">' + GRADE[e.grade] + '</span>' : '') + '</div></li>';
    });
    return html ? html + '</ul>' : '<p class="empty">No calls match.</p>';
  }
  function riseIn(sel){ onView(document.querySelectorAll(sel), function(el){ el.classList.add("in"); }); }
  /* The score counts only calls made before the event. Older ones, written with hindsight, sit folded below it. */
  function renderPast(){
    var past = EVENTS.past || [], live = past.filter(isLive), n = tally(live), tot = n.all || 1;
    $("score").innerHTML =
      '<div class="score"><div class="score-nums">' + GRADES.map(function(g){ return '<span class="score-n"><b class="g-' + g + '">' + n[g] + '</b> ' + GRADE[g].toLowerCase() + '</span>'; }).join("") + '</div>' +
        '<div class="score-bar" aria-hidden="true">' + GRADES.map(function(g){ return '<i class="g-' + g + '" style="width:' + (n[g] / tot * 100).toFixed(1) + '%"></i>'; }).join("") + '</div></div>';
    $("liveList").innerHTML = pastRows(live);
    riseIn("#liveList .ev.past"); onView(document.querySelectorAll(".score-bar"), function(el){ el.classList.add("in"); }, "0px"); countUps(".score-n b");
    renderOlder();
    $("olderCalls").addEventListener("toggle", function(){ if($("olderCalls").open) riseIn("#pastList .ev.past:not(.in)"); });
  }
  function renderOlder(){
    var older = (EVENTS.past || []).filter(function(e){ return !isLive(e); }), n = tally(older);
    $("oldScore").innerHTML = '<div class="seg" role="group" aria-label="Filter these calls" id="gradeSeg">' + [["all", "All"]].concat(GRADES.map(function(g){ return [g, GRADE[g] + " " + n[g]]; })).map(function(f){ return '<button type="button" data-g="' + f[0] + '" aria-pressed="' + (calFilter === f[0]) + '">' + f[1] + '</button>'; }).join("") + '</div>';
    $("pastList").innerHTML = pastRows(older.filter(function(e){ return calFilter === "all" || e.grade === calFilter; }));
    if($("olderCalls").open) riseIn("#pastList .ev.past");
    document.querySelectorAll("#gradeSeg button").forEach(function(b){ b.addEventListener("click", function(){ calFilter = b.getAttribute("data-g"); glide($("pastList"), ".ev.past,.ev-mh", renderOlder); var again = document.querySelector('#gradeSeg [data-g="' + calFilter + '"]'); if(again) again.focus({preventScroll:true}); }); });
  }
  function tickCalendar(){
    var now = Date.now();
    document.querySelectorAll(".cd[data-ev]").forEach(function(el){
      var e = null; (EVENTS.upcoming || []).forEach(function(x){ if(x.id === el.getAttribute("data-ev")) e = x; });
      if(e){ var c = countdown(e, now); el.textContent = c.txt; el.classList.toggle("soon", !!c.soon); }
    });
    tickHero();
  }

  /* ---------- previews: rest on a ticker or company for its numbers, or tap a dotted word for its meaning ---------- */
  var peek = null, peekFor = null, peekT = 0;
  function hidePeek(){ clearTimeout(peekT); if(peek) peek.hidden = true; if(peekFor){ peekFor.removeAttribute("aria-describedby"); peekFor = null; } }
  function showPeek(el, html, cls){
    if(!peek){ peek = document.createElement("div"); peek.id = "peek"; peek.setAttribute("role", "tooltip"); document.body.appendChild(peek); }
    peek.className = "peek " + cls; peek.innerHTML = html; peek.hidden = false;
    var r = el.getClientRects()[0] || el.getBoundingClientRect(), w = peek.offsetWidth, h = peek.offsetHeight, vw = document.documentElement.clientWidth;
    var below = r.bottom + 8 + h < window.innerHeight || r.top < h + 16;
    peek.style.left = Math.round(Math.max(10, Math.min(vw - w - 10, r.left + r.width / 2 - w / 2))) + "px";
    peek.style.top = Math.round(below ? r.bottom + 8 : r.top - h - 8) + "px";
    peek.style.setProperty("--from", below ? "-5px" : "5px");
    peekFor = el; el.setAttribute("aria-describedby", "peek");
  }
  function stockCard(t){
    var th = THESES[t], h = HOLD[t], art = PAGE === "post" && document.querySelector("#article time"), from = yearStart(YEAR), i0 = firstPriced(t, from);
    var ytd = i0 > -1 ? (lastPrice(t) / PRICES[t][i0] - 1) * 100 : null;
    function fact(k, v, c){ return '<span><em>' + k + '</em><b class="' + (c || "") + '">' + v + '</b></span>'; }
    return '<p class="pk-h"><span class="tkr">' + t + '</span>' + esc(th.name) + statusHtml(th.status) + '</p>' +
      stockSpark(t, 268, 62, {from:art ? 0 : from, base:true, mark:art ? art.getAttribute("datetime") : ""}) +
      '<p class="pk-r">' + (h ? fact("Weight", h.w.toFixed(1) + "%") + fact("Vs. cost", signed(h.r, 0), cls0(h.r)) : fact("Position", th.watch ? "Not owned" : "Closed") + (th.result != null ? fact("Result", signed(th.result, 0), cls0(th.result)) : "")) +
      (ytd == null ? "" : fact(i0 > from ? "Since listing" : YEAR, signed(ytd, 0), cls0(ytd))) + '</p>';
  }
  function openPeek(el){
    if(el.classList.contains("term")){ showPeek(el, '<p>' + esc(el.getAttribute("data-d")) + '</p>', "pk-term"); return; }
    var t = el.getAttribute("data-t"); if(PAGE === "thesis" && t === ARG) return;
    peekFor = el; need(["data"], function(){ if(peekFor === el && THESES[t]) showPeek(el, stockCard(t), "pk-stock"); });
  }
  function peekable(e){ return e.target && e.target.closest ? e.target.closest("a[data-t],.term") : null; }
  document.addEventListener("pointerover", function(e){
    if(e.pointerType === "touch") return;
    var el = peekable(e); if(el === peekFor) return;
    hidePeek(); if(el) peekT = setTimeout(function(){ openPeek(el); }, el.classList.contains("term") ? 120 : 260);
  });
  document.addEventListener("focusin", function(e){ var el = peekable(e); if(el && el.matches(":focus-visible")){ hidePeek(); openPeek(el); } });
  document.addEventListener("focusout", hidePeek);
  document.addEventListener("click", function(e){ var el = peekable(e); if(el && el.classList.contains("term")){ var same = peekFor === el && peek && !peek.hidden && e.pointerType === "touch"; hidePeek(); if(!same) openPeek(el); } else hidePeek(); });
  document.addEventListener("keydown", function(e){
    if(e.key === "Escape") hidePeek();
    if((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("term")){ e.preventDefault(); openPeek(e.target); }
  });
  window.addEventListener("scroll", hidePeek, {passive:true});

  /* ---------- search, from any page: the button, "/" or Cmd-K ---------- */
  var find = null, findAt = 0;
  function whole(w){ return !!KNOWN[w.toUpperCase()] || w.length < 4; }
  function has(text, w){ return [w.toLowerCase()].concat(ALIAS[w.toUpperCase()] || []).some(function(x){ return wordRe(x, whole(w)).test(text.toLowerCase()); }); }
  function mark(text, words){
    var out = esc(text);
    words.forEach(function(w){ if(w.length > 1) out = out.replace(new RegExp("(^|[^A-Za-z0-9&;])(" + esc(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")" + (whole(w) ? "(?![A-Za-z0-9])" : "") + "(?![^<]*>)", "gi"), "$1<mark>$2</mark>"); });
    return out;
  }
  function snippet(id, words){
    var text = (window.POST_TEXT || {})[id] || "", at = -1;
    words.forEach(function(w){ if(at < 0){ var m = wordRe(w.toLowerCase(), whole(w)).exec(text.toLowerCase()); if(m) at = m.index; } });
    if(at < 0) return "";
    var a = Math.max(0, text.lastIndexOf(" ", Math.max(0, at - 45))), b = text.indexOf(" ", at + 85); if(b < 0) b = text.length;
    return (a ? "\u2026" : "") + text.slice(a, b).trim() + (b < text.length ? "\u2026" : "");
  }
  function findRows(q){
    var words = q.split(/\s+/).filter(Boolean), lq = q.toLowerCase(), T = q.toUpperCase(), pq = parseQuery(q), rows = [];
    function add(group, href, main, side, sub){ rows.push({g:group, h:'<a role="option" aria-selected="false" id="fr' + rows.length + '" tabindex="-1" href="' + href + '"><span class="fr-m">' + main + '</span>' + (side ? '<span class="fr-s">' + side + '</span>' : '') + (sub ? '<span class="fr-x">' + sub + '</span>' : '') + '</a>'}); }
    if(!q){
      POSTS.slice(0, 5).forEach(function(p){ add("Latest posts", postUrl(p), esc(p.title), fmtDay(p.date)); });
      upcoming(Date.now()).slice(0, 3).forEach(function(e){ add("Coming up", ROOT + "calendar.html#" + e.id, esc(e.title), fmtDay(e.when)); });
      return rows;
    }
    Object.keys(THESES).map(function(t){ var name = THESES[t].name; return {t:t, r:t === T ? 0 : (t.indexOf(T) === 0 ? 1 : (wordRe(lq, false).test(name.toLowerCase()) ? 2 : 9))}; }).filter(function(x){ return x.r < 9; }).sort(function(a, b){ return a.r - b.r; }).slice(0, 4).forEach(function(x){
      var h = HOLD[x.t]; add("Stocks", thesisUrl(x.t), '<span class="tkr">' + x.t + '</span> ' + mark(THESES[x.t].name, words), h ? h.w.toFixed(1) + '% <b class="' + cls0(h.r) + '">' + signed(h.r, 0) + '</b>' : THESES[x.t].status);
    });
    if(pq.on) POSTS.filter(pq.test).map(function(p){ function hit(x){ return words.every(function(w){ return has(x, w); }); } return {p:p, r:hit(p.title) ? 0 : (hit(p.dek) ? 1 : 2)}; })
      .sort(function(a, b){ return a.r - b.r || a.p.idx - b.p.idx; }).slice(0, 8).forEach(function(x){ var sn = x.r === 0 ? "" : (x.r === 1 ? x.p.dek : snippet(x.p.id, words)); add("Posts", postUrl(x.p), mark(x.p.title, words), fmtDay(x.p.date), sn && mark(sn, words)); });
    upcoming(Date.now()).filter(function(e){ var hay = (e.title + " " + e.why + " " + (e.call || "") + " " + (e.tickers || []).join(" ")).toLowerCase(); return words.every(function(w){ return has(hay, w); }); }).slice(0, 4).forEach(function(e){ add("Coming up", ROOT + "calendar.html#" + e.id, mark(e.title, words), fmtDay(e.when)); });
    return rows;
  }
  function findPick(i){
    var opts = find.querySelectorAll("[role=option]"), inp = find.querySelector("input"); if(!opts.length){ inp.removeAttribute("aria-activedescendant"); return; }
    findAt = (i + opts.length) % opts.length;
    opts.forEach(function(o, k){ o.setAttribute("aria-selected", String(k === findAt)); });
    inp.setAttribute("aria-activedescendant", opts[findAt].id); opts[findAt].scrollIntoView({block:"nearest"});
  }
  function findDraw(){
    var q = find.querySelector("input").value.trim(), rows = findRows(q), g = "", html = "";
    rows.forEach(function(r){ if(r.g !== g){ html += (g ? '</div>' : '') + '<div role="group" aria-label="' + r.g + '"><p class="fr-g" aria-hidden="true">' + r.g + '</p>'; g = r.g; } html += r.h; });
    find.querySelector(".find-list").innerHTML = html ? html + '</div>' : '<p class="empty">Nothing found.</p>';
    findPick(0);
  }
  function findLoad(){
    need(["data", "posts", "search"], findDraw, function(){
      find.querySelector(".find-list").innerHTML = '<p class="empty" role="alert">Search couldn&rsquo;t load. <button type="button" class="link-btn">Try again</button></p>';
      find.querySelector(".find-list button").addEventListener("click", function(){ find.querySelector("input").focus(); findLoad(); });
    });
  }
  function openFind(){
    hidePeek();
    if(!find){
      find = document.createElement("dialog"); find.className = "find"; find.setAttribute("aria-label", "Search");
      if(!find.showModal) return;
      find.innerHTML = '<div class="find-top"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.6" cy="8.6" r="5.6"/><path d="M12.8 12.8 17.4 17.4"/></svg><input type="text" role="combobox" aria-expanded="true" aria-controls="findList" aria-autocomplete="list" aria-label="Search posts, stocks and events" placeholder="Search posts, stocks and events" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><button type="button" class="find-x">Close</button></div><div class="find-list" id="findList" role="listbox" aria-label="Results"></div>';
      document.body.appendChild(find);
      find.querySelector("input").addEventListener("input", function(){ if(window.POSTS && window.POST_TEXT && window.SERIES) findDraw(); });
      find.addEventListener("keydown", function(e){
        if(e.key === "ArrowDown"){ e.preventDefault(); findPick(findAt + 1); } else if(e.key === "ArrowUp"){ e.preventDefault(); findPick(findAt - 1); }
        else if(e.key === "Enter" && e.target.tagName === "INPUT"){ e.preventDefault(); var o = find.querySelectorAll("[role=option]")[findAt]; if(o) o.click(); }
      });
      find.addEventListener("click", function(e){ if(e.target === find || e.target.closest(".find-x") || e.target.closest("[role=option]")) find.close(); });
      find.querySelector(".find-list").addEventListener("pointermove", function(e){ var o = e.target.closest("[role=option]"); if(o && o.getAttribute("aria-selected") !== "true") findPick(Array.prototype.indexOf.call(find.querySelectorAll("[role=option]"), o)); });
    }
    if(find.open) return;
    find.showModal(); find.querySelector("input").select(); findLoad();
  }
  if($("findBtn")) $("findBtn").addEventListener("click", openFind);
  document.addEventListener("keydown", function(e){
    var typing = e.target.closest && e.target.closest("input,textarea,select,[contenteditable]");
    if((e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) || (e.key.toLowerCase && e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey)){ e.preventDefault(); openFind(); }
  });
  window.addEventListener("pagehide", function(){ if(find && find.open) find.close(); });

  /* A click on a Journal link leaves a mark, so the opening isn't replayed on the way back (see INTRO_HEAD in build.py). */
  document.addEventListener("click", function(e){
    var a = !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.target.closest && e.target.closest("a[href]");
    if(!a || a.hash || a.host !== location.host) return;
    function dir(p){ return p.replace(/index(\.html)?$/, ""); }
    if(dir(a.pathname) !== dir(new URL(ROOT || "./", location.href).pathname)) return;
    try { sessionStorage.setItem("bn-in", Date.now()); } catch(err){ window.name = "bn-in" + Date.now(); }
  }, true);

  /* ---------- light and dark ---------- */
  if($("themeBtn")) $("themeBtn").addEventListener("click", function(){
    var html = document.documentElement, dark = window.matchMedia("(prefers-color-scheme: dark)").matches, now = html.getAttribute("data-theme") || (dark ? "dark" : "light"), to = now === "dark" ? "light" : "dark", follow = to === (dark ? "dark" : "light");
    function set(){
      html.setAttribute("data-theme", to);
      document.querySelectorAll("meta[name=theme-color]").forEach(function(m){ m.content = to === "dark" ? "#0D1015" : "#F4F5F7"; });
    }
    try { if(follow) localStorage.removeItem("bn-theme"); else localStorage.setItem("bn-theme", to); } catch(e){}
    if(MOTION && document.startViewTransition) document.startViewTransition(set); else set();
  });

  /* The live site serves pages without ".html" and redirects the rest. Ask for the final address straight away. */
  if(location.protocol === "https:" && location.hostname.replace(/^www\./, "") === "bottleneck.blog") ["pointerover", "focusin", "pointerdown"].forEach(function(type){
    document.addEventListener(type, function(e){
      var a = e.target.closest && e.target.closest("a[href]"), h = a && a.getAttribute("href");
      if(!h || /^[a-z]+:|^\/\/|^#/i.test(h) || h.indexOf(".html") < 0) return;
      a.setAttribute("href", h.replace(/(^|\/)index\.html(?=$|[?#])/, function(m, sl){ return sl || "./"; }).replace(/\.html(?=$|[?#])/, ""));
    }, {passive:true});
  });

  /* ---------- boot ---------- */
  var lastW = 0, rt = null;
  function onResize(){
    var w = document.body.clientWidth; if(w === lastW) return; lastW = w; keepNav();
    clearTimeout(rt);
    rt = setTimeout(function(){
      if(PAGE === "home") drawSpine();
      if(PAGE === "portfolio"){ renderChart(); renderFlow(); }
      if(PAGE === "thesis") renderStockChart(ARG);
      if(PAGE === "post"){ drawProgress(); if(window.SERIES) drawSince(); }
    }, 120);
  }
  lastW = document.body.clientWidth; /* the observer fires once on start; only real width changes should redraw */
  if(window.ResizeObserver) new ResizeObserver(onResize).observe(document.body); else window.addEventListener("resize", onResize);

  /* With enlarged text the sections scroll sideways; keep the current one in view. */
  function keepNav(){ var nav = document.querySelector(".nav"), at = nav && nav.querySelector("[aria-current]"); if(at && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += at.getBoundingClientRect().left - nav.getBoundingClientRect().left - 24; }
  keepNav();
  document.addEventListener("pointerdown", function(e){ if(tipOpen && !tipOpen.box.contains(e.target)){ tipOpen.hide(); tipOpen = null; } });

  if(PAGE !== "post" && PAGE !== "404" && !(window.SERIES && window.POSTS)){ if(window.bnFail) bnFail(); }
  else if(PAGE === "home") initHome();
  else if(PAGE === "post") initPost();
  else if(PAGE === "portfolio") renderPortfolio();
  else if(PAGE === "map") renderMap();
  else if(PAGE === "theses") renderTheses();
  else if(PAGE === "thesis" && THESES[ARG]) renderThesis(ARG);
  else if(PAGE === "calendar"){ renderCalendar(); tickHero(); setInterval(tickCalendar, 30000); setInterval(tickHero, 1000); }
  afterIntro(pinLines);
})();
