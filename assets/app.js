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
  var state = {cat:"all", q:"", sort:"w"};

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
  function onView(els, cb, margin){
    if(!MOTION) return;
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
    if(!MOTION) return;
    var els = Array.prototype.filter.call(document.querySelectorAll(sel), function(el){ return NUM.test(el.textContent); });
    els.forEach(function(el){ var m = el.textContent.match(NUM); el.setAttribute("data-final", el.textContent); el.textContent = m[1] + (0).toFixed((m[2].split(".")[1] || "").length) + m[3]; });
    afterIntro(function(){ onView(els, function(el){
      var txt = el.getAttribute("data-final"), m = txt.match(NUM), num = parseFloat(m[2]), dec = (m[2].split(".")[1] || "").length;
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

  var POSTS = (window.POSTS || []).slice().sort(function(a,b){ return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0); });
  var BY_ID = {};
  POSTS.forEach(function(p, i){
    BY_ID[p.id] = p; p.idx = i;
    var tk = (p.tickers || []).slice();
    (p.spec || []).forEach(function(s){ if(tk.indexOf(s) === -1) tk.unshift(s); });
    p.allTickers = tk;
    var names = tk.map(function(t){ return window.THESES && THESES[t] ? THESES[t].name : ""; }).join(" ");
    p.hay = (p.title + " " + p.dek + " " + tk.join(" ") + " " + names + " " + ((window.POST_TEXT || {})[p.id] || "")).toLowerCase().replace(/\u2019/g, "'");
  });
  function postUrl(p){ return ROOT + "posts/" + p.slug + ".html"; }
  function postUrlById(id){ var p = BY_ID[id]; return p ? postUrl(p) : ROOT + "index.html"; }
  function thesisUrl(t){ return ROOT + "thesis/" + t + ".html"; }
  function tickerHref(t){ return (window.THESES && THESES[t]) ? thesisUrl(t) : ROOT + "index.html#t-" + t; }
  function chipLink(t){ return '<a class="chip" href="' + tickerHref(t) + '">' + esc(t) + '</a>'; }

  var TS = window.SERIES ? SERIES.dates.map(toT) : [];
  function idxOn(iso){
    var lo = 0, hi = SERIES.dates.length - 1, ans = 0;
    while(lo <= hi){ var mid = (lo + hi) >> 1; if(SERIES.dates[mid] <= iso){ ans = mid; lo = mid + 1; } else hi = mid - 1; }
    return ans;
  }
  function acctOn(iso){ return SERIES.acct[idxOn(iso)]; }
  function priceOn(t, iso){ var a = PRICES[t]; if(!a) return null; var v = a[idxOn(iso)]; return v == null ? null : v; }
  function lastPrice(t){ var a = PRICES[t]; if(!a) return null; for(var i = a.length - 1; i >= 0; i--) if(a[i] != null) return a[i]; return null; }
  function sinceChange(t, iso){ var p0 = priceOn(t, iso), p1 = lastPrice(t); return (p0 == null || p1 == null) ? null : (p1 / p0 - 1) * 100; }
  var HOLD = {}; (window.HOLDINGS || []).forEach(function(h){ HOLD[h.t] = h; });

  /* Trades attach to the first post on or after their date; earlier trades predate the journal. */
  var ASC = POSTS.slice().reverse(), TRADES_BY_POST = {}, PRE_JOURNAL = [];
  (window.TRADES || []).forEach(function(tr){
    if(ASC.length && tr.d < ASC[0].date){ PRE_JOURNAL.push(tr); return; }
    for(var i = 0; i < ASC.length; i++){
      if(ASC[i].date >= tr.d){ (TRADES_BY_POST[ASC[i].id] = TRADES_BY_POST[ASC[i].id] || []).push(tr); return; }
    }
  });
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
    var ms = eventT(e) - now;
    if(e.when.length === 10){
      var days = Math.ceil(ms / 86400000);
      if(ms <= -86400000) return {txt:"Done", past:true};
      if(days <= 0) return {txt:"Today", soon:true};
      return {txt:days === 1 ? "Tomorrow" : "In " + days + " days", soon:days <= 1};
    }
    if(ms <= 0) return {txt:"Done", past:true};
    var mins = Math.floor(ms / 60000), hrs = Math.floor(mins / 60), days2 = Math.floor(hrs / 24);
    if(hrs < 24) return {txt:"In " + hrs + " h " + (mins % 60) + " min", soon:true, live:true};
    if(days2 < 2) return {txt:"In 1 day, " + (hrs - 24) + " h", soon:true};
    return {txt:"In " + days2 + " days"};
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
    var vals = SERIES.acct.filter(function(v, i){ return i % 3 === 0 || i === SERIES.acct.length - 1; });
    var sp = sparkPath(vals, 200, 36);
    $("snapshot").innerHTML =
      '<p class="label"><span>Account</span><span>' + fmtDay(ASOF) + ' close</span></p>' +
      '<dl class="kpis">' +
        '<div class="kpi"><dt>Since start</dt><dd class="v ' + cls(SUMMARY.sinceStart) + '">' + signed(SUMMARY.sinceStart) + '</dd><dd class="cap">vs. money put in</dd></div>' +
        '<div class="kpi"><dt>2026 so far</dt><dd class="v ' + cls(SUMMARY.ytd) + '">' + signed(SUMMARY.ytd) + '</dd><dd class="cap">S&amp;P 500 ' + signed(SUMMARY.spxYtd) + '</dd>' +
          '<dd class="spark" aria-hidden="true"><svg viewBox="0 0 200 36" preserveAspectRatio="none" width="100%" height="36"><path d="' + sp.area + '" fill="var(--accent)" fill-opacity=".1"/><path d="' + sp.line + '" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg></dd></div>' +
      '</dl>' +
      '<a class="more" href="' + ROOT + 'portfolio.html">Full portfolio <span aria-hidden="true">&rarr;</span></a>';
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
  var KNOWN = {};
  POSTS.forEach(function(p){ p.allTickers.forEach(function(t){ KNOWN[t] = 1; }); });
  Object.keys(window.THESES || {}).forEach(function(t){ KNOWN[t] = 1; });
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
    var html = '<svg class="tl-svg" aria-hidden="true"></svg>' +
      '<div class="tl-row"><div class="tl-now"><p><span class="label">Now</span> &nbsp;' + fmtMid(ASOF) + ' close &middot; 2026 so far <strong class="' + cls(SUMMARY.ytd) + '">' + signed(SUMMARY.ytd) + '</strong></p></div></div>';
    var cur = "";
    shown.forEach(function(p, k){
      var d = parts(p.date), key = d.y + "-" + d.m, first = key !== cur;
      if(first){ html += '<div class="tl-row"><h3 class="month-h tl-mh" data-g="m' + key + '">' + MONTHS[d.m] + " " + d.y + '</h3></div>'; cur = key; }
      var trades = (TRADES_BY_POST[p.id] || []).map(tradeBadge).join(""), since = "";
      (p.spec || []).forEach(function(t){ var c = sinceChange(t, p.date); if(c != null) since += '<span class="since ' + cls0(c) + '">' + esc(t) + " " + signed(c, 0) + ' since</span>'; });
      html += '<div class="tl-row"><a class="tl-card' + (first ? " first" : "") + '" href="' + postUrl(p) + '" data-k="' + k + '" data-g="' + p.id + '">' +
        '<div class="tl-meta"><time class="d" datetime="' + p.date + '">' + fmtShort(p.date) + '</time><span class="label">' + CAT[p.cat] + '</span>' + (trades ? '<span class="trades">' + trades + '</span>' : '') + '</div>' +
        '<h4 class="ttl">' + esc(p.title) + '</h4><p class="dk">' + esc(p.dek) + '</p>' +
        (since ? '<div class="tl-foot">' + since + '</div>' : '') + '</a></div>';
    });
    html += '<div class="tl-row"><div class="tl-start"><p><span class="label">Start</span> &nbsp;January 1, 2026 &middot; the year begins at 0%</p>' +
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
      anchors.push({date:p.date, y:midY(c.querySelector(".tl-meta .d")), k:+c.getAttribute("data-k"), trade:!!(TRADES_BY_POST[p.id] || []).length});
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
    [0, 50, 100].forEach(function(v){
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
    function applyHash(){
      var hh = (location.hash || "").replace(/^#/, ""), t = hh.indexOf("t-") === 0 ? hh.slice(2).toUpperCase() : "";
      if(t || !shown.length){ state.q = t; $("q").value = t; }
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
      state.q = $("q").value.trim();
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
  }

  /* ---------- charts ---------- */
  function niceStep(range, target){ var raw = range / target, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag; return (f < 1.5 ? 1 : (f < 3 ? 2 : (f < 7 ? 5 : 10))) * mag; }
  function lineChart(box, opts){
    var W = box.clientWidth; if(!W) return;
    var narrow = W < 560, H = opts.height ? opts.height(narrow) : (narrow ? 230 : 320);
    var m = {t:16, r: narrow ? 12 : (opts.endLabels ? 150 : 24), b:28, l:44}, iw = W - m.l - m.r, ih = H - m.t - m.b;
    var lastP = parts(SERIES.dates[SERIES.dates.length - 1]), t0 = TS[0], t1 = Date.UTC(lastP.y, lastP.m + 1, 1);
    var all = []; opts.series.forEach(function(s){ s.vals.forEach(function(v){ if(v != null) all.push(v); }); });
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), step = niceStep(hi - lo || 10, narrow ? 4 : 6);
    var y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step;
    function X(t){ return m.l + (t - t0) / (t1 - t0) * iw; }
    function Y(v){ return m.t + (1 - (v - y0) / (y1 - y0)) * ih; }
    function path(arr){ var s = "", pen = false; arr.forEach(function(v, i){ if(v == null){ pen = false; return; } s += (pen ? "L" : "M") + X(TS[i]).toFixed(1) + " " + Y(v).toFixed(1); pen = true; }); return s; }
    var s = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">';
    for(var v = y0; v <= y1 + 1e-9; v += step){
      var yy = Y(v).toFixed(1);
      s += '<line x1="' + m.l + '" x2="' + (m.l + iw) + '" y1="' + yy + '" y2="' + yy + '" stroke="' + (Math.abs(v) < 1e-9 ? "var(--rule-2)" : "var(--grid)") + '" stroke-width="1"/>';
      s += '<text x="' + (m.l - 8) + '" y="' + yy + '" dy="0.32em" text-anchor="end" font-size="11" fill="var(--muted)" style="font-variant-numeric:tabular-nums">' + (v > 0 ? "+" : (v < 0 ? MINUS : "")) + Math.abs(v) + '%</text>';
    }
    for(var mo = 0; mo <= lastP.m; mo++){
      if(narrow && mo % 2 === 1) continue;
      var tx = X(Date.UTC(lastP.y, mo, 1));
      s += '<text x="' + tx.toFixed(1) + '" y="' + (H - 8) + '" font-size="11" fill="var(--muted)">' + MON[mo] + '</text><line x1="' + tx.toFixed(1) + '" x2="' + tx.toFixed(1) + '" y1="' + (m.t + ih) + '" y2="' + (m.t + ih + 4) + '" stroke="var(--rule-2)"/>';
    }
    opts.series.slice().reverse().forEach(function(se){ s += '<path class="ln" d="' + path(se.vals) + '" fill="none" stroke="' + se.color + '" stroke-width="' + (se.main ? 2.25 : 2) + '" stroke-linejoin="round" stroke-linecap="round"/>'; });
    var n = TS.length - 1;
    if(opts.endLabels && !narrow){
      s += '<g class="ends">';
      var placed = [];
      opts.series.forEach(function(se){
        var ey = Y(se.vals[n]), ly = ey;
        placed.forEach(function(p){ if(Math.abs(ly - p) < 16) ly = p + (ly >= p ? 16 : -16); });
        placed.push(ly);
        var ex = X(TS[n]);
        s += '<circle cx="' + ex.toFixed(1) + '" cy="' + ey.toFixed(1) + '" r="4" fill="' + se.color + '" stroke="var(--surface)" stroke-width="2"/>';
        s += '<text x="' + (ex + 14) + '" y="' + ly.toFixed(1) + '" dy="0.32em" font-size="12" fill="' + (se.main ? "var(--ink)" : "var(--ink-2)") + '"><tspan font-weight="650" style="font-variant-numeric:tabular-nums">' + signed(se.vals[n], 1) + '</tspan><tspan dx="6" fill="var(--muted)">' + se.short + '</tspan></text>';
      });
      s += '</g>';
    }
    s += '<g class="hover" visibility="hidden"><line class="hx" y1="' + m.t + '" y2="' + (m.t + ih) + '" stroke="var(--ink-2)" stroke-width="1" stroke-opacity=".5"/>' +
      opts.series.map(function(se, i){ return '<circle class="h' + i + '" r="4" fill="' + se.color + '" stroke="var(--surface)" stroke-width="2"/>'; }).join("") + '</g>';
    s += '<rect class="hit" x="' + m.l + '" y="' + m.t + '" width="' + iw + '" height="' + ih + '" fill="transparent"/>';
    s += '<g class="marks">';
    (opts.marks || []).forEach(function(mk){ s += mk(X, Y, narrow); });
    s += '</g></svg><div class="tip" hidden></div>';
    box.innerHTML = s;
    if(MOTION && !box.getAttribute("data-drawn")){
      box.setAttribute("data-drawn", "1"); box.classList.add("pre");
      box.querySelectorAll(".ln").forEach(function(pth){ var L = pth.getTotalLength(); pth.style.strokeDasharray = L.toFixed(1); pth.style.strokeDashoffset = L.toFixed(1); });
      Array.prototype.forEach.call(box.querySelector(".marks").children, function(el, i){ el.style.animationDelay = (0.9 + i * 0.09).toFixed(2) + "s"; });
      onView([box], function(){
        box.classList.remove("pre"); box.classList.add("go");
        box.querySelectorAll(".ln").forEach(function(pth){ pth.style.strokeDashoffset = "0"; });
      }, "0px 0px -15% 0px");
    }
    var svg = box.querySelector("svg"), g = box.querySelector(".hover"), tip = box.querySelector(".tip"), cur = n;
    function place(i){
      cur = Math.max(0, Math.min(n, i));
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
      for(var i = 0; i <= n; i++){ var dd = Math.abs(TS[i] - t); if(dd < bd){ bd = dd; best = i; } }
      return best;
    }
    var hit = box.querySelector(".hit");
    hit.addEventListener("pointermove", function(e){ place(nearest(e.clientX)); });
    hit.addEventListener("pointerdown", function(e){ place(nearest(e.clientX)); });
    hit.addEventListener("pointerleave", hide);
    box.onkeydown = function(e){
      if(e.key === "ArrowLeft"){ e.preventDefault(); place(cur - 1); } else if(e.key === "ArrowRight"){ e.preventDefault(); place(cur + 1); }
      else if(e.key === "Home"){ e.preventDefault(); place(0); } else if(e.key === "End"){ e.preventDefault(); place(n); } else if(e.key === "Escape"){ hide(); }
    };
    box.onfocus = function(){ place(cur); }; box.onblur = hide;
  }

  /* ---------- portfolio ---------- */
  function renderPortfolio(){
    var t = {}; LAYERS.forEach(function(l){ t[l] = {w:0, tk:[]}; });
    HOLDINGS.forEach(function(h){ t[h.layer].w += h.w; t[h.layer].tk.push(h.t); });
    var layers = LAYERS.map(function(l){ return {name:l, w:t[l].w, tk:t[l].tk}; }).sort(function(a,b){ return b.w - a.w; });
    var maxW = Math.max(SUMMARY.cash, layers[0].w);
    var alloc = layers.map(function(l){
      return '<div class="arow"><div class="aname">' + esc(l.name) + '<span class="atk">' + l.tk.join(" · ") + '</span></div><div class="abar" aria-hidden="true"><i style="width:' + (l.w / maxW * 100).toFixed(1) + '%"></i></div><div class="aval">' + l.w.toFixed(1) + '%</div></div>';
    }).join("") + '<div class="arow cash"><div class="aname">Cash<span class="atk">Money market</span></div><div class="abar" aria-hidden="true"><i style="width:' + (SUMMARY.cash / maxW * 100).toFixed(1) + '%"></i></div><div class="aval">' + SUMMARY.cash.toFixed(1) + '%</div></div>';
    var months = MONTHLY.map(function(mm){ return '<th scope="col">' + mm[0] + '</th>'; }).join("");
    function mrow(label, idx, ytd, main){ return '<tr' + (main ? ' class="main"' : '') + '><td>' + label + '</td>' + MONTHLY.map(function(mm){ return '<td class="' + cls(mm[idx]) + '">' + signed(mm[idx]) + '</td>'; }).join("") + '<td class="ytd ' + cls(ytd) + '">' + signed(ytd) + '</td></tr>'; }
    var dec = DECISIONS.map(function(d, i){ return '<li><a href="' + postUrlById(d.post) + '"><span class="dnum">' + (i + 1) + '</span><span class="d">' + fmtDay(d.d) + '</span><span>' + esc(d.label) + '</span></a></li>'; }).join("");
    $("root").innerHTML =
      '<div class="page-head"><h1 class="page-title">' + sq("Portfolio") + '</h1><p class="asof">As of the ' + fmtLong(ASOF) + ' close</p></div>' +
      '<div class="kpi-strip">' +
        '<div class="tile"><span class="label">Since start</span><span class="v ' + cls(SUMMARY.sinceStart) + '">' + signed(SUMMARY.sinceStart) + '</span><span class="cap">Account value vs. money put in</span></div>' +
        '<div class="tile"><span class="label">2026 so far</span><span class="v ' + cls(SUMMARY.ytd) + '">' + signed(SUMMARY.ytd) + '</span><span class="cap">Time-weighted &middot; S&amp;P 500 ' + signed(SUMMARY.spxYtd) + '</span></div>' +
        '<div class="tile"><span class="label">Cash</span><span class="v">' + SUMMARY.cash.toFixed(1) + '%</span><span class="cap">Of the account</span></div>' +
        '<div class="tile"><span class="label">Positions</span><span class="v">' + SUMMARY.positions + '</span><span class="cap">Plus cash</span></div>' +
      '</div>' +
      '<section class="card" aria-labelledby="perfTitle"><div class="card-head"><div><h2 class="card-title" id="perfTitle">2026 return, with the decisions behind it</h2><p class="card-sub">Time-weighted from December 31, 2025. Numbered points open the post explaining each move.</p></div>' +
        '<ul class="legend" aria-hidden="true"><li><span class="key" style="background:var(--accent)"></span>Account</li><li><span class="key" style="background:var(--ctx-1)"></span>Semiconductor ETF (SMH)</li><li><span class="key" style="background:var(--ctx-2)"></span>S&amp;P 500</li></ul></div>' +
        '<div class="chart" id="chart" tabindex="0" role="img" aria-label="Line chart of 2026 time-weighted returns with numbered decision points. Account ' + signed(SUMMARY.ytd) + ', semiconductor ETF ' + signed(SUMMARY.smhYtd) + ', S&amp;P 500 ' + signed(SUMMARY.spxYtd) + '. The decisions are listed below the chart."></div>' +
        '<ol class="decisions" aria-label="Decision points">' + dec + '</ol>' +
        '<div class="table-wrap"><table class="monthly"><caption class="sr">Monthly returns in 2026</caption><thead><tr><th scope="col">Month</th>' + months + '<th scope="col">2026</th></tr></thead><tbody>' +
          mrow("Account", 1, SUMMARY.ytd, true) + mrow("SMH", 3, SUMMARY.smhYtd) + mrow("S&amp;P 500", 2, SUMMARY.spxYtd) + '</tbody></table></div></section>' +
      '<section class="card" aria-labelledby="allocTitle"><div class="card-head"><h2 class="card-title" id="allocTitle">Where the money sits</h2><p class="card-sub">Share of the account by layer &middot; <a class="more" href="' + ROOT + 'map.html">See the bottleneck map</a></p></div><div class="alloc">' + alloc + '</div></section>' +
      '<section class="card" aria-labelledby="holdTitle"><div class="card-head"><h2 class="card-title" id="holdTitle">Holdings</h2><p class="card-sub">Select a row to open its thesis</p></div><div class="hold-wrap" id="holdWrap"></div></section>' +
      '<p class="note">' + (PARTIAL_NOTE ? esc(PARTIAL_NOTE) + " " : "") + 'Return vs. cost uses the brokerage cost basis. Time-weighted returns remove the effect of when cash was added.</p>';
    renderHoldings(); renderChart(); countUps(".kpi-strip .tile .v");
  }
  function renderHoldings(){
    var rows = HOLDINGS.slice().sort(function(a,b){ return state.sort === "r" ? b.r - a.r : b.w - a.w; });
    var maxW = HOLDINGS.reduce(function(mx,h){ return Math.max(mx, h.w); }, SUMMARY.cash);
    var body = rows.map(function(h){
      return '<tr data-t="' + h.t + '" tabindex="0" aria-label="' + esc(h.name) + ', ' + h.w.toFixed(1) + ' percent of account, ' + signed(h.r) + ' versus cost. Open thesis.">' +
        '<td class="tkr">' + h.t + '</td><td class="co">' + esc(h.name) + '</td><td class="ly">' + esc(h.layer) + '</td>' +
        '<td class="r"><div class="wcell"><span class="wbar" aria-hidden="true"><i style="width:' + (h.w / maxW * 100).toFixed(1) + '%"></i></span><span class="num">' + h.w.toFixed(1) + '%</span></div></td>' +
        '<td class="r ret ' + cls(h.r) + '">' + signed(h.r) + '</td></tr>';
    }).join("") + '<tr class="cashrow"><td class="tkr">CASH</td><td class="co">Money market</td><td class="ly">&nbsp;</td><td class="r"><div class="wcell"><span class="wbar" aria-hidden="true"><i style="width:' + (SUMMARY.cash / maxW * 100).toFixed(1) + '%"></i></span><span class="num">' + SUMMARY.cash.toFixed(1) + '%</span></div></td><td class="r ret">&nbsp;</td></tr>';
    $("holdWrap").innerHTML = '<table class="holdings"><thead><tr><th scope="col">Ticker</th><th scope="col">Company</th><th scope="col" class="ly">Layer</th>' +
      '<th scope="col" class="r"><button type="button" data-sort="w" aria-pressed="' + (state.sort === "w") + '">Weight</button></th><th scope="col" class="r"><button type="button" data-sort="r" aria-pressed="' + (state.sort === "r") + '">Vs. cost</button></th></tr></thead><tbody>' + body + '</tbody></table>';
    $("holdWrap").querySelectorAll("th button").forEach(function(b){ b.addEventListener("click", function(){ state.sort = b.getAttribute("data-sort"); renderHoldings(); }); });
    $("holdWrap").querySelectorAll("tbody tr[data-t]").forEach(function(tr){
      function go(){ location.href = thesisUrl(tr.getAttribute("data-t")); }
      tr.addEventListener("click", go);
      tr.addEventListener("keydown", function(e){ if(e.key === "Enter" || e.key === " "){ e.preventDefault(); go(); } });
    });
  }
  function renderChart(){
    var box = $("chart"); if(!box) return;
    lineChart(box, {
      endLabels:true,
      series:[{vals:SERIES.acct, color:"var(--accent)", label:"Account", short:"Account", main:true}, {vals:SERIES.smh, color:"var(--ctx-1)", label:"SMH", short:"SMH"}, {vals:SERIES.spx, color:"var(--ctx-2)", label:"S&P 500", short:"S&amp;P 500"}],
      marks:[function(X, Y, narrow){
        var r = narrow ? 7 : 9, off = narrow ? 14 : 18, out = "";
        DECISIONS.forEach(function(d, i){
          var x = X(toT(d.d)), y = Y(acctOn(d.d)) - off;
          out += '<a href="' + postUrlById(d.post) + '" aria-label="Decision ' + (i + 1) + ': ' + esc(d.label) + '"><line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (y + r).toFixed(1) + '" y2="' + (y + off - 3).toFixed(1) + '" stroke="var(--accent)" stroke-width="1"/>' +
            '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.5"/><text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" dy="0.35em" text-anchor="middle" font-size="' + (narrow ? 9 : 11) + '" font-weight="650" fill="var(--accent-ink)">' + (i + 1) + '</text></a>';
        });
        return out;
      }]
    });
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
    var anim = squeeze && MOTION, ds = pinchD(anim ? 1 : PINCH[level], w, h);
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
    if(!h) return '<a class="node watch" href="' + tickerHref(t) + '"><span class="tkr">' + t + '</span><span class="nw">Watching</span></a>';
    return '<a class="node" href="' + tickerHref(t) + '" aria-label="' + esc(th ? th.name : t) + ', ' + h.w.toFixed(1) + ' percent of account, ' + signed(h.r, 0) + ' versus cost"><span class="tkr">' + t + '</span><span class="nw">' + h.w.toFixed(1) + '%</span><span class="nr ' + cls(h.r) + '">' + signed(h.r, 0) + '</span></a>';
  }
  function slug(s){ return s.toLowerCase().replace(/[^a-z0-9]+/g, "-"); }
  function showLayer(){ var el = location.hash && document.getElementById(location.hash.slice(1)); document.querySelectorAll(".layer.hl").forEach(function(x){ x.classList.remove("hl"); }); if(el){ el.classList.add("hl"); el.scrollIntoView({block:"center"}); } }
  function renderMap(){
    var tight = MAP_LAYERS.filter(function(l){ return l.level === 5; }).map(function(l){ return l.name; }).join(" and ");
    $("root").innerHTML =
      '<div class="page-head"><h1 class="page-title">' + sq("The bottleneck map") + '</h1><p class="asof">Updated ' + fmtLong(ASOF) + '</p></div>' +
      '<p class="lede">Every AI data center depends on the same layers, from raw materials to the buildings themselves. Profits pile up wherever supply is tightest, so I try to own the tight layers and the ones likely to be next. Right now I think the tightest are ' + esc(tight.toLowerCase()) + '.</p>' +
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
      '<p class="lede">Every position, why I own it, and what would make me sell. When a thesis weakens or breaks, it stays here with the record of how it happened.</p>' +
      '<section class="th-group"><h2 class="label">Open positions</h2>' + cols + '<div class="th-list">' + open.map(thRow).join("") + '</div></section>' +
      '<section class="th-group"><h2 class="label">Closed in 2026</h2><div class="th-list">' + closed.map(thRow).join("") + '</div></section>' +
      '<section class="th-group"><h2 class="label">Watching, not owned</h2><div class="th-list">' + watch.map(thRow).join("") + '</div></section>' +
      '<p class="note">Status and conviction are my own judgment and change as the posts do.</p>';
  }
  function renderStockChart(t){
    var box = $("tpChart"); if(!box) return;
    var a = PRICES[t]; if(!a) return;
    var base = null; for(var i = 0; i < a.length; i++){ if(a[i] != null){ base = a[i]; break; } }
    var vals = a.map(function(v){ return v == null ? null : (v / base - 1) * 100; });
    var trades = TRADES.filter(function(tr){ return tr.t === t; });
    lineChart(box, {
      height:function(narrow){ return narrow ? 210 : 280; },
      series:[{vals:vals, color:"var(--accent)", label:t, short:t, main:true}],
      tipExtra:function(i){ return trades.filter(function(tr){ return tr.d === SERIES.dates[i]; }).map(function(tr){ return tr.a + " " + tr.t; }); },
      marks:[function(X, Y){
        var out = "";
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
    var a = PRICES[t], base = null, baseDate = null;
    if(a){ for(var i = 0; i < a.length; i++){ if(a[i] != null){ base = a[i]; baseDate = SERIES.dates[i]; break; } } }
    var ytd = (a && base) ? (lastPrice(t) / base - 1) * 100 : null;
    var firstPost = posts.length ? posts[posts.length - 1] : null, sinceFirst = firstPost ? sinceChange(t, firstPost.date) : null;
    var tiles = h
      ? '<div class="tile"><span class="label">Weight</span><span class="v">' + h.w.toFixed(1) + '%</span><span class="cap">Of the account</span></div><div class="tile"><span class="label">Vs. cost</span><span class="v ' + cls(h.r) + '">' + signed(h.r, 1) + '</span><span class="cap">Brokerage cost basis</span></div>'
      : '<div class="tile"><span class="label">Position</span><span class="v">' + (th.watch ? "None" : "Closed") + '</span><span class="cap">' + esc(th.closed || "Not owned") + '</span></div><div class="tile"><span class="label">Posts</span><span class="v">' + posts.length + '</span><span class="cap">Mentioning ' + t + '</span></div>';
    tiles += '<div class="tile"><span class="label">' + (baseDate && baseDate > SERIES.dates[0] ? "Since listing" : "Stock in 2026") + '</span><span class="v ' + cls(ytd || 0) + '">' + (ytd == null ? "n/a" : signed(ytd, 0)) + '</span><span class="cap">Through ' + fmtDay(ASOF) + '</span></div>' +
      '<div class="tile"><span class="label">Since first post</span><span class="v ' + cls(sinceFirst || 0) + '">' + (sinceFirst == null ? "n/a" : signed(sinceFirst, 0)) + '</span><span class="cap">' + (firstPost ? fmtMid(firstPost.date) : "No posts yet") + '</span></div>';
    var tl = items.map(function(it){
      if(it.tr) return '<li><span class="d">' + fmtShort(it.d) + '</span><span>' + tradeBadge(it.tr) + '</span><span></span></li>';
      var c = sinceChange(t, it.p.date);
      return '<li><span class="d">' + fmtShort(it.d) + '</span><span><a href="' + postUrl(it.p) + '">' + esc(it.p.title) + '</a><span class="dk">' + esc(it.p.dek) + '</span></span>' + (c == null ? '<span></span>' : '<span class="since ' + cls0(c) + '">' + signed(c, 0) + ' since</span>') + '</li>';
    }).join("");
    var evs = (EVENTS.upcoming || []).filter(function(e){ return (e.tickers || []).indexOf(t) > -1 && !countdown(e, Date.now()).past; });
    $("root").innerHTML =
      '<a class="back" href="' + ROOT + 'theses.html"><span aria-hidden="true">&larr;</span> Theses</a>' +
      '<div class="tp-head"><span class="tp-tkr">' + t + '</span><h1 class="page-title">' + sq(esc(th.name)) + '</h1><div class="tp-badges">' + statusHtml(th.status) + (th.conv ? '<span class="conv-wrap">Conviction ' + convHtml(th.conv) + '</span>' : '') +
        (h ? '<span class="asof">' + esc(h.layer) + '</span>' : '') + (th.since ? '<span class="asof">Held since ' + esc(th.since) + '</span>' : '') + '</div></div>' +
      '<div class="kpi-strip">' + tiles + '</div>' +
      '<div class="tp-grid"><section class="card tp-block"><h2 class="label">The thesis</h2><p>' + esc(th.thesis) + '</p></section><section class="card tp-block"><h2 class="label">' + (th.status === "Closed" ? "Why I sold" : "What would change my mind") + '</h2><p>' + esc(th.trigger) + '</p></section></div>' +
      (evs.length ? '<section class="card"><div class="card-head"><h2 class="card-title">Coming up</h2><a class="more" href="' + ROOT + 'calendar.html">Full calendar <span aria-hidden="true">&rarr;</span></a></div><ul class="tline">' + evs.map(function(e){ return '<li><span class="d">' + fmtShort(e.when) + '</span><span><a href="' + ROOT + 'calendar.html#' + e.id + '">' + esc(e.title) + '</a><span class="dk">' + (e.call ? 'My call: ' + esc(e.call) : esc(e.watch)) + '</span></span><span class="since">' + countdown(e, Date.now()).txt + '</span></li>'; }).join("") + '</ul></section>' : '') +
      (a ? '<section class="card"><div class="card-head"><div><h2 class="card-title">' + t + ' in 2026</h2><p class="card-sub">Price change' + (baseDate > SERIES.dates[0] ? " since listing on " + fmtMid(baseDate) : " from December 31, 2025") + '. Up arrows are buys and adds, down arrows are trims and sales.</p></div></div><div class="chart" id="tpChart" tabindex="0" role="img" aria-label="Price change for ' + t + ' in 2026 with trade markers"></div></section>' : '') +
      '<section class="card"><div class="card-head"><h2 class="card-title">Timeline</h2><p class="card-sub">Every post and trade, newest first</p></div><ul class="tline">' + tl + '</ul></section>';
    renderStockChart(t); countUps(".kpi-strip .tile .v");
  }

  /* ---------- calendar ---------- */
  var GRADE = {right:"Right", partly:"Partly", wrong:"Wrong"};
  var calFilter = "all", scoreSeen = false;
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
  function renderCalendar(){
    var now = Date.now(), list = upcoming(now), next = list[0];
    var passedUnwritten = (EVENTS.upcoming || []).filter(function(e){ return countdown(e, now).past; });
    function chips(e){ return (e.tickers || []).map(chipLink).join(""); }
    function row(e){
      var c = countdown(e, now);
      return '<li class="ev" id="' + e.id + '"><div class="ev-date"><span class="ev-day">' + fmtDay(e.when) + '</span><span class="ev-dow">' + eventDow(e) + ' &middot; ' + eventTime(e) + '</span></div>' +
        '<div class="ev-body"><h3 class="ev-title">' + esc(e.title) + (e.tentative ? ' <span class="ev-tag">Not confirmed</span>' : '') + '</h3><p class="ev-why">' + esc(e.why) + '</p>' + callLine(e) +
        '<p class="ev-watch"><span class="label">What I&rsquo;m watching</span> ' + esc(e.watch) + '</p>' + (chips(e) ? '<div class="chips">' + chips(e) + '</div>' : '') + '</div>' +
        '<div class="ev-cd"><span class="cd' + (c.soon ? " soon" : "") + '" data-ev="' + e.id + '">' + c.txt + '</span></div></li>';
    }
    var hero = next ? '<section class="ev-hero" id="' + next.id + '" aria-label="Next event"><span class="label">Next up &middot; ' + eventDow(next) + ' ' + fmtMid(next.when) + ' &middot; ' + eventTime(next) + '</span>' +
      '<h2 class="ev-hero-title">' + esc(next.title) + (next.tentative ? ' <span class="ev-tag">Not confirmed</span>' : '') + '</h2><p class="ev-why">' + esc(next.why) + '</p>' + callLine(next) +
      '<p class="ev-watch"><span class="label">What I&rsquo;m watching</span> ' + esc(next.watch) + '</p>' + (chips(next) ? '<div class="chips">' + chips(next) + '</div>' : '') +
      '<p class="ev-hero-cd"><span class="cd-big" data-ev="' + next.id + '">' + countdown(next, now).txt + '</span></p></section>' : '';
    $("root").innerHTML =
      '<div class="page-head"><h1 class="page-title">' + sq("Calendar") + '</h1><p class="asof">Times are Eastern &middot; updated ' + fmtMid(EVENTS.updated) + '</p></div>' +
      '<p class="lede">Upcoming events that could move my holdings, my call on each one, and how past calls turned out.</p>' + hero +
      (list.length > 1 ? '<section class="th-group"><h2 class="label">After that</h2><ul class="evs">' + list.slice(1).map(row).join("") + '</ul></section>' : '') +
      (passedUnwritten.length ? '<section class="th-group"><h2 class="label">Just happened</h2><ul class="evs">' + passedUnwritten.map(function(e){ return '<li class="ev"><div class="ev-date"><span class="ev-day">' + fmtDay(e.when) + '</span><span class="ev-dow">' + eventDow(e) + '</span></div><div class="ev-body"><h3 class="ev-title">' + esc(e.title) + '</h3>' + callLine(e) + '<p class="ev-why">Graded in my next update.</p></div><div class="ev-cd"><span class="cd">Done</span></div></li>'; }).join("") + '</ul></section>' : '') +
      '<section class="th-group" id="pastCalls" aria-labelledby="pastTitle"><h2 class="label" id="pastTitle">Past calls</h2><div id="score"></div><div id="pastList"></div></section>';
    renderPast();
    onView(document.querySelectorAll(".evs .ev:not(.past)"), function(el){ el.classList.add("in"); });
    if(location.hash){ var el = document.getElementById(location.hash.slice(1)); if(el){ el.classList.add("hl"); el.scrollIntoView(); } }
  }
  function renderPast(){
    var past = EVENTS.past || [], graded = past.filter(function(e){ return e.grade; }), n = {right:0, partly:0, wrong:0};
    graded.forEach(function(e){ n[e.grade]++; });
    var live = graded.filter(function(e){ return EVENTS.liveSince && e.when >= EVENTS.liveSince; });
    var tot = graded.length || 1;
    $("score").innerHTML =
      '<div class="score"><div class="score-nums">' + ["right", "partly", "wrong"].map(function(g){ return '<span class="score-n"><b class="g-' + g + '">' + n[g] + '</b> ' + GRADE[g].toLowerCase() + '</span>'; }).join("") +
        '<span class="score-pct">' + Math.round(n.right / tot * 100) + '% right</span></div>' +
        '<div class="score-bar" aria-hidden="true">' + ["right", "partly", "wrong"].map(function(g){ return '<i class="g-' + g + '" style="width:' + (n[g] / tot * 100).toFixed(1) + '%"></i>'; }).join("") + '</div>' +
        '<div class="seg" role="group" aria-label="Filter past calls" id="gradeSeg">' + [["all", "All"], ["right", "Right"], ["partly", "Partly"], ["wrong", "Wrong"]].map(function(f){ return '<button type="button" data-g="' + f[0] + '" aria-pressed="' + (calFilter === f[0]) + '">' + f[1] + '</button>'; }).join("") + '</div></div>' +
      '<p class="note">' + (live.length ? 'Live calls since ' + fmtLong(EVENTS.liveSince) + ': ' + ["right", "partly", "wrong"].map(function(g){ return live.filter(function(e){ return e.grade === g; }).length + ' ' + g; }).join(", ") + '. ' : '') +
        'Calls on events before ' + fmtLong(EVENTS.liveSince) + ' were written later, with the results already known, so only live calls are a real record.</p>';
    var shownPast = past.filter(function(e){ return calFilter === "all" || e.grade === calFilter; }), cur = "", html = "";
    shownPast.forEach(function(e){
      var d = parts(e.when), key = d.y + "-" + d.m, p = BY_ID[e.post];
      if(key !== cur){ html += (cur ? '</ul>' : '') + '<h3 class="month-h ev-mh" data-g="m' + key + '">' + MONTHS[d.m] + ' ' + d.y + '</h3><ul class="evs">'; cur = key; }
      html += '<li class="ev past" data-g="' + esc(e.when + e.title) + '"><div class="ev-date"><span class="ev-day">' + fmtDay(e.when) + '</span><span class="ev-dow">' + eventDow(e) + '</span></div>' +
        '<div class="ev-body"><h3 class="ev-title">' + esc(e.title) + '</h3>' + callLine(e) + '<p class="ev-why">' + esc(e.happened) + '</p>' +
        (p ? '<a class="ev-take" href="' + postUrl(p) + '"><span class="label">My post</span> ' + esc(p.title) + ' <span aria-hidden="true">&rarr;</span></a>' : '') + '</div>' +
        '<div class="ev-cd">' + (e.grade ? '<span class="grade g-' + e.grade + '">' + GRADE[e.grade] + '</span>' : '') + '</div></li>';
    });
    $("pastList").innerHTML = (html ? html + '</ul>' : '<p class="empty">No calls match.</p>');
    onView(document.querySelectorAll(".ev.past"), function(el){ el.classList.add("in"); });
    if(!scoreSeen){ scoreSeen = true; onView(document.querySelectorAll(".score-bar"), function(el){ el.classList.add("in"); }, "0px"); countUps(".score-n b, .score-pct"); }
    else document.querySelectorAll(".score-bar").forEach(function(el){ el.classList.add("in"); });
    document.querySelectorAll("#gradeSeg button").forEach(function(b){ b.addEventListener("click", function(){ calFilter = b.getAttribute("data-g"); glide($("pastList"), ".ev.past,.ev-mh", renderPast); var again = document.querySelector('#gradeSeg [data-g="' + calFilter + '"]'); if(again) again.focus({preventScroll:true}); }); });
  }
  function tickCalendar(){
    var now = Date.now();
    document.querySelectorAll(".cd[data-ev]").forEach(function(el){
      var e = null; (EVENTS.upcoming || []).forEach(function(x){ if(x.id === el.getAttribute("data-ev")) e = x; });
      if(e){ var c = countdown(e, now); el.textContent = c.txt; el.classList.toggle("soon", !!c.soon); }
    });
    tickHero();
  }

  /* ---------- boot ---------- */
  var lastW = 0, rt = null;
  function onResize(){
    var w = document.body.clientWidth; if(w === lastW) return; lastW = w;
    clearTimeout(rt);
    rt = setTimeout(function(){
      if(PAGE === "home") drawSpine();
      if(PAGE === "portfolio") renderChart();
      if(PAGE === "thesis") renderStockChart(ARG);
      if(PAGE === "post") drawProgress();
    }, 120);
  }
  lastW = document.body.clientWidth; /* the observer fires once on start; only real width changes should redraw */
  if(window.ResizeObserver) new ResizeObserver(onResize).observe(document.body); else window.addEventListener("resize", onResize);

  if(PAGE === "home") initHome();
  else if(PAGE === "post") initPost();
  else if(PAGE === "portfolio") renderPortfolio();
  else if(PAGE === "map") renderMap();
  else if(PAGE === "theses") renderTheses();
  else if(PAGE === "thesis" && THESES[ARG]) renderThesis(ARG);
  else if(PAGE === "calendar"){ renderCalendar(); tickHero(); setInterval(tickCalendar, 30000); setInterval(tickHero, 1000); }
  afterIntro(pinLines);
})();
