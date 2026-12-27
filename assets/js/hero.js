/* ==========================================================================
   Jadhav Logistics — scroll-driven freight hero
   Vanilla JS. One rAF loop drives: clip time, settled flag, strip, giant
   letters, card gradients, and the smoothed speed readout.
   Vehicles are never drawn or moved here: all vehicle motion is in the clip.
   ========================================================================== */
(function () {
  'use strict';

  var track = document.querySelector('.track');
  var scene = track && track.querySelector('.scene');
  if (!track || !scene) return;

  var video = scene.querySelector('.clip');
  var giant = scene.querySelector('.giant');
  var strip = scene.querySelector('.strip');
  var cards = Array.prototype.slice.call(scene.querySelectorAll('.card'));
  var readout = scene.querySelector('.readout-num');

  var A = 2.4;                 // clip scroll, in viewports
  var EDGE = 0.448;            // final band edge, share of clip height
  var FRAME_HOLD = 1 / 48;     // target time = q * (duration - 1/48)
  var SEEK_EPS = 1 / 60;       // seek only beyond 1/60 s
  var REC_MS = 11000;          // recorder timeline
  var REC_PX = 1000;           // recorder proxy travel, px
  var FALLBACK_DURATION = 4.04;

  var SRC_HD = video ? video.getAttribute('data-src-hd') : '';
  var SRC_SD = video ? video.getAttribute('data-src-sd') : '';

  var recMode = /[?&]rec=1(?:&|$)/.test(window.location.search);
  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var mqPhone = window.matchMedia('(max-width: 767px), (max-aspect-ratio: 1/1)');
  var mqCoarse = window.matchMedia('(pointer: coarse)');
  var slowSeek = mqCoarse.matches;
  var blobUrl = '';

  var vw = 0, vh = 0, edgePx = 0, Apx = 1, Bpx = 1, trackH = 0, maxScroll = 1;
  var stripW = 0, lettersW = 0, cardLefts = [];
  var srcMode = '';
  var cur = 0, target = 0;
  var q = 0, r = 0, settled = false;
  var lastY = window.pageYOffset || 0;
  var lastT = now();
  var speed = 0, shownSpeed = '';
  var sCache = [];
  var layoutDirty = true;

  function now() {
    return window.performance && performance.now ? performance.now() : Date.now();
  }

  function cl(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function duration() {
    var d = video ? video.duration : NaN;
    return isFinite(d) && d > 0 ? d : FALLBACK_DURATION;
  }

  /* ---------- Clip source ----------
     Wide laptops and desktops get the 1080p clip. Screens 900px wide and below,
     and touch-first devices (pointer: coarse), get the 720p clip even when a
     tablet is wider than 900px in landscape.
     The clip is fetched as a Blob and scrubbed from a Blob URL. Mobile browsers
     ignore preload on <video> and do not paint frames from a network src until
     a gesture, so the clip can stay frozen on the poster there. A Blob URL is
     local, fully loaded and seekable on iOS Safari and Android Chrome. */
  function wantSource() {
    return window.innerWidth <= 900 || mqCoarse.matches ? 'sd' : 'hd';
  }

  function loadClip(url, key) {
    function direct() {
      try {
        video.src = url;
        if (video.load) video.load();
      } catch (e) { /* ignore */ }
    }
    if (!window.fetch || !window.URL || !URL.createObjectURL) {
      direct();
      return;
    }
    fetch(url)
      .then(function (res) {
        if (!res.ok) throw new Error('clip ' + res.status);
        return res.blob();
      })
      .then(function (blob) {
        if (srcMode !== key) return;          /* source changed while loading */
        if (blobUrl) {
          try { URL.revokeObjectURL(blobUrl); } catch (e) { /* ignore */ }
        }
        blobUrl = URL.createObjectURL(blob);
        try {
          video.src = blobUrl;
          if (video.load) video.load();
        } catch (e) { /* ignore */ }
      })
      .catch(function () {
        if (srcMode === key) direct();        /* fetch blocked: use the network */
      });
  }

  function pickSource() {
    if (!video) return;
    var want = wantSource();
    if (want === srcMode) return;
    srcMode = want;
    var url = want === 'sd' ? SRC_SD : SRC_HD;
    if (url) loadClip(url, want);
  }

  /* ---------- Layout: clip framing, band edge, track height ---------- */
  function layout() {
    layoutDirty = false;
    vw = scene.clientWidth || window.innerWidth || 1;
    vh = scene.clientHeight || window.innerHeight || 1;

    var W, H, left, top;

    if (!mqPhone.matches) {
      /* Wide: cover, scale = max(vw/1920, vh/1080), centred */
      var scale = Math.max(vw / 1920, vh / 1080);
      W = 1920 * scale;
      H = 1080 * scale;
      left = (vw - W) / 2;
      top = (vh - H) / 2;
    } else {
      /* Portrait / narrow: width 155vw; 40% of the frame at mid-screen;
         final band edge at 36% of the viewport. */
      W = 1.55 * vw;
      H = (W * 9) / 16;
      left = vw / 2 - 0.4 * W;
      top = 0.36 * vh - EDGE * H;
    }

    if (video) {
      video.style.width = W.toFixed(2) + 'px';
      video.style.height = H.toFixed(2) + 'px';
      video.style.left = left.toFixed(2) + 'px';
      video.style.top = top.toFixed(2) + 'px';
    }

    edgePx = top + EDGE * H;
    scene.style.setProperty('--edge-px', edgePx.toFixed(2) + 'px');

    stripW = strip ? strip.offsetWidth : 0;
    lettersW = giant ? giant.offsetWidth : 0;
    cardLefts = cards.map(function (c) {
      return c.offsetLeft;
    });

    Apx = A * vh;
    Bpx = ((stripW + 0.45 * vw) / vw) * 1.1 * vh;
    trackH = vh + Apx + Bpx;
    maxScroll = Math.max(1, trackH - vh);
    track.style.height = Math.round(trackH) + 'px';

    render(window.pageYOffset || document.documentElement.scrollTop || 0);
  }

  /* ---------- Position-driven render (clip q, strip r, transforms, gradients) ---------- */
  function render(y) {
    q = cl(y / Apx, 0, 1);

    var isSettled = q >= 0.94;
    if (isSettled !== settled) {
      settled = isSettled;
      scene.style.setProperty('--ph', settled ? '1' : '0');
      scene.classList.toggle('is-settled', settled);
    }

    r = cl((y - Apx) / Bpx, 0, 1);

    var stripX = vw - r * (stripW + 0.45 * vw);
    if (strip) strip.style.transform = 'translate3d(' + stripX.toFixed(2) + 'px,0,0)';
    if (giant) giant.style.transform = 'translate3d(' + (vw - r * (lettersW + vw)).toFixed(2) + 'px,0,0)';

    for (var i = 0; i < cards.length; i++) {
      var left = cardLefts[i] + stripX;
      var s = cl((0.98 - left / vw) / 0.3, -0.4, 1.6) * 100;
      s = Math.round(s * 10) / 10;
      if (s !== sCache[i]) {
        sCache[i] = s;
        cards[i].style.setProperty('--s', s + '%');
      }
    }
  }

  /* ---------- Seeking ----------
     One seek at a time, only beyond 1/60 s. Phones and tablets decode slower,
     so there a seek is issued only beyond 1/24 s and at most every 50 ms. */
  var lastSeek = 0;

  function seekIfNeeded() {
    if (!video || video.readyState < 1 || video.seeking) return;
    if (Math.abs(cur - video.currentTime) <= (slowSeek ? 1 / 24 : SEEK_EPS)) return;
    if (slowSeek && now() - lastSeek < 50) return;
    lastSeek = now();
    try {
      video.currentTime = cur;
    } catch (e) { /* ignore */ }
  }

  if (video) {
    video.addEventListener('loadedmetadata', function () {
      layoutDirty = true;
    });
    /* Guard: the clip is never played, only scrubbed. */
    video.addEventListener('play', function () {
      try { video.pause(); } catch (e) { /* ignore */ }
    });
  }

  /* ---------- One rAF loop ---------- */
  function frame(ts) {
    window.requestAnimationFrame(frame);
    if (layoutDirty) layout();

    var t = typeof ts === 'number' ? ts : now();
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    var dt = Math.max(1, t - lastT) / 1000;
    lastT = t;

    if (!recMode) {
      /* Smoothed scroll speed: |dy| / dt / 32, capped at 99, two digits */
      var raw = Math.min(99, Math.abs(y - lastY) / dt / 32);
      speed = mqReduce.matches ? raw : speed + (raw - speed) * 0.18;
      var n = Math.round(speed);
      if (!(n >= 0)) n = 0;
      if (n > 99) n = 99;
      var txt = (n < 10 ? '0' : '') + n;
      if (readout && txt !== shownSpeed) {
        shownSpeed = txt;
        readout.textContent = txt;
      }
    }
    lastY = y;

    render(y);

    /* Clip time: q = clamp(scrollY / (A*vh)); target = q * (duration - 1/48) */
    var d = duration();
    target = q * (d - FRAME_HOLD);
    if (mqReduce.matches || recMode) cur = target;
    else cur += (target - cur) * 0.2;

    seekIfNeeded();
  }

  /* ---------- Recorder mode (?rec=1) ----------
     11 s Web Animation: hold to 4%, ease cubic-bezier(.4,.05,.55,.95) to 96%, hold.
     window.__recTime(video, t) scrolls to that progress, updates the readout from
     the scripted speed, and returns the clip time. */
  var recAnim = null;
  var recEl = null;

  function setupRec() {
    if (!recMode || recAnim) return;
    document.documentElement.classList.add('is-rec');
    recEl = document.createElement('div');
    recEl.setAttribute('aria-hidden', 'true');
    recEl.style.cssText =
      'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;transform:translate3d(0,0,0);';
    document.body.appendChild(recEl);
    if (typeof recEl.animate === 'function') {
      recAnim = recEl.animate(
        [
          { transform: 'translate3d(0px,0,0)', offset: 0 },
          { transform: 'translate3d(0px,0,0)', offset: 0.04, easing: 'cubic-bezier(.4,.05,.55,.95)' },
          { transform: 'translate3d(' + REC_PX + 'px,0,0)', offset: 0.96 },
          { transform: 'translate3d(' + REC_PX + 'px,0,0)', offset: 1 }
        ],
        { duration: REC_MS, fill: 'both' }
      );
      recAnim.pause();
    }
  }

  function recProgressAt(t) {
    if (!recAnim) return 0;
    recAnim.currentTime = cl(t, 0, REC_MS / 1000) * 1000;
    var m = window.getComputedStyle(recEl).transform;
    var v = 0;
    if (m && m !== 'none') {
      var nums = m.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi);
      if (nums && nums.length >= 6) v = parseFloat(nums[4]);
    }
    return cl(v / REC_PX, 0, 1);
  }

  window.__recTime = function (vid, t) {
    if (!recMode) return 0;
    setupRec();
    if (layoutDirty) layout();
    vid = vid || video;
    t = cl(Number(t) || 0, 0, REC_MS / 1000);

    var eps = 1 / 120;
    var t0 = Math.max(0, t - eps);
    var t1 = Math.min(REC_MS / 1000, t + eps);
    var p = recProgressAt(t);
    var p0 = recProgressAt(t0);
    var p1 = recProgressAt(t1);

    var y = Math.round(p * maxScroll);
    window.scrollTo(0, y);
    render(y);

    /* readout from the scripted speed */
    var pxPerSec = Math.abs((p1 - p0) * maxScroll) / Math.max(1e-6, t1 - t0);
    var n = Math.min(99, Math.round(pxPerSec / 32));
    if (readout) {
      shownSpeed = (n < 10 ? '0' : '') + n;
      readout.textContent = shownSpeed;
    }

    /* clip time for this frame */
    var d = vid && isFinite(vid.duration) && vid.duration > 0 ? vid.duration : FALLBACK_DURATION;
    var time = cl(y / Apx, 0, 1) * (d - FRAME_HOLD);
    cur = target = time;
    if (vid) {
      try { vid.currentTime = time; } catch (e) { /* ignore */ }
    }
    return time;
  };

  /* ---------- Boot ---------- */
  function onResize() {
    pickSource();
    layout();
  }

  pickSource();
  layout();
  window.requestAnimationFrame(frame);

  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('orientationchange', onResize, { passive: true });
  window.addEventListener('load', onResize);
  window.addEventListener('pageshow', function () { layoutDirty = true; });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { layoutDirty = true; });
  }
  if (document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener('loadingdone', function () { layoutDirty = true; });
  }

  if (recMode) setupRec();
})();
