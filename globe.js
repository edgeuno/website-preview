/* Home hero: a turning globe of white halftone dots on a canvas, and the layered lift as the hero leaves. */
(function () {
  var hero = document.querySelector('.hly'), cv = hero && hero.querySelector('.hly-cv');
  if (!cv) return;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var BLOBS = [[-0.2, -0.3, 0.4], [-0.05, 0.3, 0.3], [-0.38, -0.85, 0.3], [-0.2, 1.9, 0.38], [-0.38, 2.7, 0.3],
    [0.42, -1.3, 0.4], [0.2, -2.3, 0.34], [-0.25, -2.9, 0.3], [0.55, 1.2, 0.28], [-0.05, -1.4, 0.26]];
  var STEP = 2.3 * Math.PI / 180, TILT = 0.1, ALPHA = [0.34, 0.62, 0.95];
  var angle = 0.4, last = 0, raf = 0, on = true, dpr = 1, pts = [];

  function point(lat, lon, v) {
    var cl = Math.cos(lat);
    return [cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon), v, lon * 2.2 + lat * 3.1];
  }
  function land(lat, lon) {
    var v = 0, cl = Math.cos(lat);
    BLOBS.forEach(function (b) {
      var d = Math.acos(Math.max(-1, Math.min(1, Math.sin(lat) * Math.sin(b[0]) + cl * Math.cos(b[0]) * Math.cos(lon - b[1]))));
      v = Math.max(v, Math.exp(-(d * d) / (b[2] * b[2])));
    });
    return v * (0.78 + 0.22 * Math.sin(lon * 9) * Math.cos(lat * 7));
  }
  function build() {
    var lat, j, n, lon, v;
    for (lat = -1.35; lat <= 1.35; lat += STEP) {
      n = Math.max(6, Math.round(2 * Math.PI * Math.cos(lat) / STEP));
      for (j = 0; j < n; j++) {
        lon = j / n * 2 * Math.PI - Math.PI;
        v = land(lat, lon);
        if (v > 0.2) pts.push(point(lat, lon, v));
      }
    }
    for (j = 0; j < 18 * 65; j++) pts.push(point(-1.4 + (j % 65) / 64 * 2.8, Math.floor(j / 65) / 18 * 2 * Math.PI, -1));
  }
  // meridian dots only read near the limb, so the middle stays clear for the type
  function look(p, z, t) {
    var limb = 1 - z, sh = 0.62 + 0.38 * Math.sin(t * 1.5 - p[4]), v = p[3];
    if (v < 0) return limb < 0.5 ? null : [0.6 + 1.1 * limb * limb, limb > 0.86 ? 2 : limb > 0.68 ? 1 : 0];
    return [(0.7 + 2.9 * v * sh) * (0.6 + 0.4 * z), v * sh * z > 0.34 ? 2 : v * sh > 0.22 ? 1 : 0];
  }
  function draw(t) {
    var ctx = cv.getContext('2d'), W = cv.width, H = Math.min(cv.height, (innerHeight - 32) * dpr), phone = W / H < 0.8;
    var cx = W / 2, cy = H * (phone ? 0.62 : 0.57), r = phone ? W * 0.64 : Math.min(W * 0.44, H * 0.78);
    var ca = Math.cos(angle), sa = Math.sin(angle), ct = Math.cos(TILT), st = Math.sin(TILT);
    var unit = Math.max(0.55, Math.min(1.3, r / dpr / 600)) * dpr, paths = [new Path2D(), new Path2D(), new Path2D()];
    pts.forEach(function (p) {
      var z1 = -p[0] * sa + p[2] * ca, z = p[1] * st + z1 * ct, s = z < 0.02 ? null : look(p, z, t);
      if (!s) return;
      var px = cx + (p[0] * ca + p[2] * sa) * r, py = cy - (p[1] * ct - z1 * st) * r, rad = s[0] * unit;
      paths[s[1]].moveTo(px + rad, py);
      paths[s[1]].arc(px, py, rad, 0, 6.2832);
    });
    ctx.clearRect(0, 0, W, cv.height);
    ALPHA.forEach(function (a, k) { ctx.fillStyle = 'rgba(255,255,255,' + a + ')'; ctx.fill(paths[k]); });
  }
  function frame(t) {
    raf = 0;
    angle += Math.min(0.05, (t - last) / 1000) * 0.07;
    last = t;
    draw(t / 1000);
    wake();
  }
  function wake() {
    if (raf || !on || reduce || document.hidden) return;
    if (!last) last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function size() {
    dpr = Math.min(1.5, devicePixelRatio || 1);
    cv.width = Math.round(cv.clientWidth * dpr);
    cv.height = Math.round(cv.clientHeight * dpr);
    draw(0);
  }
  function lift() {
    var r = hero.getBoundingClientRect(), hd = document.querySelector('.site-header');
    if (hd) hd.classList.toggle('solid', scrollY > 40);
    if (!reduce) hero.style.setProperty('--d', Math.max(-1, Math.min(0, r.top / r.height)).toFixed(4));
  }

  build();
  size();
  new IntersectionObserver(function (e) { on = e[0].isIntersecting; last = 0; wake(); }).observe(hero);
  document.addEventListener('visibilitychange', function () { last = 0; wake(); });
  addEventListener('resize', size);
  addEventListener('scroll', lift, { passive: true });
  lift();
})();
