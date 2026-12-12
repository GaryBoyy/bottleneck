/* The live bottleneck on the home page: dots run through seven necks, one per layer of the map.
   Each neck is as narrow as that layer is tight, so the dots queue wherever supply is short. */
(function(){
  "use strict";
  /* SIM-START: physics only, no page access, so tools/flow-test.sh can run it. */
  var OPENING = [0, .84, .62, .42, .25, .15];
  var RATE = [0, 60, 40, 28, 17, 10]; /* dots a second each neck lets through, for a band of 450 dots */
  function makeSim(W, H, levels, n, rand){
    var S = {W:W, H:H, n:n, P:[], wall:new Float32Array(Math.ceil(W) + 2), open:-1, passed:0};
    var full = H / 2 - 4, k = levels.length, seg = W / k;
    var want = levels.map(function(l){ return Math.max(5.5, full * OPENING[l]); });
    S.half = want.slice();
    var rate = levels.map(function(l){ return RATE[l] * Math.max(.45, n / 450) / 60; }), tok = levels.map(function(){ return 1; });
    S.center = function(i){ return (i + .5) * seg; };
    function shape(){
      for(var x = 0; x < S.wall.length; x++){
        var h = full;
        for(var i = 0; i < k; i++){
          var u = Math.abs(x - (i + .5) * seg) / (seg * .5);
          if(u < 1) h = full - (full - S.half[i]) * Math.pow((Math.cos(Math.PI * u) + 1) / 2, 1.5);
        }
        S.wall[x] = h;
      }
    }
    function at(x){ return S.wall[x < 0 ? 0 : (x > W ? W | 0 : x | 0)]; }
    function spawn(p, any){
      p.x = any ? rand() * W : -4 - rand() * 40; p.lane = rand() * 2 - 1; p.r = 1.3 + rand() * .9; p.hot = rand() < .2;
      p.y = H / 2 + p.lane * (at(p.x) - 4); p.vx = .8; p.vy = 0;
    }
    shape();
    for(var i = 0; i < n; i++){ var p = {}; spawn(p, true); S.P.push(p); }
    var CELL = 9, cols = Math.ceil((W + 80) / CELL) + 1, rows = Math.ceil(H / CELL) + 2, grid = [];
    for(i = 0; i < cols * rows; i++) grid.push([]);
    function cell(p){ return Math.max(0, Math.min(cols - 1, (p.x + 50) / CELL | 0)) * rows + Math.max(0, Math.min(rows - 1, p.y / CELL + 1 | 0)); }
    S.step = function(){
      var moved = false, i, j, p, q;
      for(i = 0; i < k; i++){
        var t = i === S.open ? full * .9 : want[i], d = t - S.half[i];
        tok[i] = Math.min(1.5, tok[i] + (i === S.open ? 1.5 : rate[i]));
        if(Math.abs(d) > .05){ S.half[i] += d * (i === S.open ? .12 : .06); moved = true; }
      }
      if(moved) shape();
      for(i = 0; i < grid.length; i++) grid[i].length = 0;
      for(i = 0; i < n; i++) grid[cell(S.P[i])].push(S.P[i]);
      for(i = 0; i < n; i++){
        p = S.P[i];
        var w = at(p.x), ahead = at(p.x + 14);
        p.vx += .09 * (.2 + .8 * Math.min(1, w / (full * .62))); /* crowded necks are slow, open channel is fast */
        p.vy += (H / 2 + p.lane * Math.max(0, Math.min(w, ahead) - p.r - 1.5) - p.y) * .012;
        var c = cell(p);
        for(var a = -1; a < 2; a++) for(var b = -1; b < 2; b++){
          var g = grid[c + a * rows + b]; if(!g) continue;
          for(j = 0; j < g.length; j++){
            q = g[j]; if(q === p) continue;
            var dx = p.x - q.x, dy = p.y - q.y, m = p.r + q.r + 3.6, dd = dx * dx + dy * dy;
            if(dd < m * m && dd > .0001){ dd = Math.sqrt(dd); var f = (m - dd) / m * 1.15; p.vx += dx / dd * f; p.vy += dy / dd * f; }
          }
        }
        p.vx = Math.max(-.6, p.vx * .93); p.vy *= .84;
        var at0 = Math.floor(p.x / seg - .5), nx = p.x + p.vx, at1 = Math.floor(nx / seg - .5);
        if(at1 > at0 && at1 >= 0 && at1 < k){
          if(tok[at1] >= 1) tok[at1] -= 1;
          else { nx = (at1 + .5) * seg - .01; p.vx = Math.min(0, p.vx); } /* wait at the neck */
        }
        p.x = nx; p.y += p.vy;
        w = at(p.x) - p.r - 1.2;
        if(p.y > H / 2 + w){ p.y = H / 2 + w; p.vy *= -.2; p.vx *= .94; }
        else if(p.y < H / 2 - w){ p.y = H / 2 - w; p.vy *= -.2; p.vx *= .94; }
        if(p.x > W + 8){ spawn(p, false); S.passed++; }
      }
    };
    return S;
  }
  /* SIM-END */
  var box = document.getElementById("flow"), cv = box && box.querySelector("canvas"), cx = cv && cv.getContext && cv.getContext("2d");
  if(!cx || !window.MAP_LAYERS) return;
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var links = box.querySelectorAll("a[data-i]"), btn = box.querySelector("button");
  var sim = null, ink, accent, paused = false, seen = true, raf = 0, last = 0, acc = 0;
  try { paused = localStorage.getItem("bn-flow") === "paused"; } catch(e){}

  function colors(){
    var st = getComputedStyle(document.documentElement);
    ink = st.getPropertyValue("--ink").trim(); accent = st.getPropertyValue("--accent").trim();
  }
  function size(){
    var W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if(!W || (sim && sim.W === W && sim.H === H)) return;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sim = makeSim(W, H, MAP_LAYERS.map(function(l){ return l.level; }), Math.round(Math.max(70, Math.min(470, W * H * .0027))), Math.random);
    for(var i = 0; i < 900; i++) sim.step(); /* start with the queues already formed */
    draw();
  }
  function draw(){
    var W = sim.W, H = sim.H, s, x, i, p;
    cx.clearRect(0, 0, W, H);
    cx.globalAlpha = .5; cx.strokeStyle = ink; cx.lineWidth = 1.25;
    for(s = -1; s < 2; s += 2){
      cx.beginPath();
      for(x = 0; x <= W; x += 3) cx.lineTo(x, H / 2 + s * sim.wall[x]);
      cx.lineTo(W, H / 2 + s * sim.wall[Math.floor(W)]); cx.stroke();
    }
    for(var hot = 0; hot < 2; hot++){
      cx.globalAlpha = hot ? 1 : .62; cx.fillStyle = hot ? accent : ink; cx.beginPath();
      for(i = 0; i < sim.n; i++){ p = sim.P[i]; if(p.hot === !!hot){ cx.moveTo(p.x + p.r, p.y); cx.arc(p.x, p.y, p.r, 0, 6.2832); } }
      cx.fill();
    }
    cx.globalAlpha = 1;
  }
  function frame(t){
    raf = 0; if(paused || still || !seen) return;
    acc += Math.min(60, t - (last || t)); last = t; /* fixed 60 steps a second on any screen */
    var moved = false; while(acc >= 16){ sim.step(); acc -= 16.667; moved = true; }
    if(moved) draw();
    raf = requestAnimationFrame(frame);
  }
  function run(){ if(!raf && !paused && !still && seen && sim){ last = 0; raf = requestAnimationFrame(frame); } }
  function label(){ btn.classList.toggle("is-paused", paused); btn.setAttribute("aria-label", paused ? "Play the animation" : "Pause the animation"); }

  colors(); size(); label();
  if(still) btn.hidden = true;
  btn.addEventListener("click", function(){ paused = !paused; try { localStorage.setItem("bn-flow", paused ? "paused" : "on"); } catch(e){} label(); run(); });
  Array.prototype.forEach.call(links, function(a){
    var i = +a.getAttribute("data-i");
    function on(){ sim.open = i; } function off(){ if(sim.open === i) sim.open = -1; }
    a.addEventListener("pointerenter", function(e){ if(e.pointerType !== "touch") on(); }); a.addEventListener("pointerleave", off);
    a.addEventListener("focus", on); a.addEventListener("blur", off);
  });
  if(window.ResizeObserver) new ResizeObserver(size).observe(cv); else window.addEventListener("resize", size);
  if(window.IntersectionObserver) new IntersectionObserver(function(l){ seen = l[l.length - 1].isIntersecting; run(); }).observe(cv);
  function recolor(){ colors(); if(sim) draw(); }
  if(window.matchMedia){ var dark = matchMedia("(prefers-color-scheme: dark)"); if(dark.addEventListener) dark.addEventListener("change", recolor); }
  if(window.MutationObserver) new MutationObserver(recolor).observe(document.documentElement, {attributes:true, attributeFilter:["data-theme"]});
  run();
})();
