// Line-art animations of fly leg tips. Needs motion.js. Usage: new MotionArt(canvas, kind), where kind is a clip in motion.js
// ('walk', 'turn', 'eye', 'wing', ...), 'travel' (the walk, moving across), 'write' or 'coil'. The tips, middle knees, head, abdomen and wings move as
// tracked. Options: ink, leg and wing (colors), follow (true: the view
// moves along with the fly, so that it is large in a small picture; 'body': the view also turns with it, so that it always faces up). play(kind) shows another clip, onend runs after each pass.
// paused = true holds the animation where it is; rest() shows it at a time with full trails, as for visitors who prefer less motion.
// trails (tracked points that leave a trail), emblem (for loops that turn, such as the lab's emblem: the whole closed pattern stays visible), weight (line width),
// trail and dot (width of the trails and size of the dots at the tips, 1: as usual),
// colors (a color for single tracked points, such as { 0: '#ff0000' }, instead of leg and wing).
// ahead: for the walk moving across, the room in front of the middle of the fly, in body lengths (its front feet reach about 2.2); without it the fly is at 68% of the width.
// fade: 'left' for the walk moving across, so that its trails fade out there. Only trails fade: the fly and the dots of its tracked points never do.
// edge and below: the fly sits on the border of two areas. edge is the height of the border in the picture (.5: the middle), below the colors under it.
// The legs have the shapes seen in the video, and the body hides them, as it does there. Leg tips and wing tips leave trails.
(() => {
  const M = window.MOTION, WEIGHT = .034, COLORS = { ink: '#ffffff', leg: '#1abbff', wing: '#8fa8ff' };
  let WHITE, BLUE, WING;                               // of the drawing being drawn: body, leg tips, wing tips
  let TINTS;                                           // colors of single tracked points, if they have their own
  const tint = (k) => TINTS?.[k] || (k < 6 ? BLUE : WING);
  let TRAIL, DOT;                                      // width of the trails and size of the dots, relative to the usual
  let TRAILS, SOLID;                                   // tracked points that leave a trail; whether the fly hides the trails under it
  const SLOW = 1 / 9;                                  // playback speed relative to the real fly
  const FRAME = 1000 / 30;                             // shortest time between two drawings, ms: enough for motion this slow, and light on screens that refresh 120 times a second
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const turnBy = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

  // Loops: a stretch of a clip whose last pose is nearly its first. The small difference is spread over the stretch, which then repeats.
  // frames: where the stretch ends, start: where it begins; a standing fly plays the frames before it once, a moving one leaves them out.
  const less = (v, d, f) => Array.isArray(v) ? v.map((x, i) => less(x, d[i], f)) : v - d * f, minus = (a, b) => Array.isArray(a) ? a.map((x, i) => minus(x, b[i])) : a - b;
  // back: the stretch runs forward and then backward. other: a second fly that stands still, drawn as a faint outline.
  for (const [name, { of, from, to, turn, shift, back, other }] of Object.entries(M.loops)) {
    const clip = M.clips[of], cut = turn ? from : 0, loop = { frames: to - cut, start: from - cut, turn, shift, world: Boolean(turn), ring: Boolean(turn) };
    if (other) loop.other = { frames: 2, once: true, place: other.place, ...Object.fromEntries(['points', 'shape', 'head', 'wings'].map((key) => [key, [other[key], other[key]]])) };
    if (back) Object.assign(loop, { frames: 2 * (to - from), start: 0 });
    for (const key of ['points', 'shape', 'head', 'tilt', 'wings']) if (clip[key]) {
      if (back) { const list = clip[key].slice(from, to + 1); loop[key] = [...list, ...list.slice(1, -1).reverse()]; continue; }
      const list = clip[key], gap = minus(list[to], list[from]);
      loop[key] = list.slice(cut, to).map((v, i) => i + cut <= from ? v : less(v, gap, (i + cut - from) / (to - from)));
    }
    M.clips[name] = loop;
  }
  /** Which recorded frame is shown as number j. */
  const frame = (clip, j) => clip.once ? Math.min(Math.max(j, 0), clip.frames - 1) : j < clip.frames ? Math.max(j, 0) : (clip.start || 0) + (j - (clip.start || 0)) % (clip.frames - (clip.start || 0));

  // body parts turn and stretch about a hinge so that a point on the drawing meets the tracked point; the head turns with the eyes and antennae
  const PARTS = { 2: [[0, -.42], M.ends[2], 9], 3: [[-.45, -.45], M.ends[3], 10], 4: [[.45, -.45], M.ends[4], 11] };
  const NECK = [0, .55];
  function part(group, points, headTurn) {
    if (group === 0) return (q) => { const r = turnBy([q[0] - NECK[0], q[1] - NECK[1]], headTurn); return [r[0] + NECK[0], r[1] + NECK[1]]; };
    if (!PARTS[group]) return (q) => q;
    const [hinge, tip, index] = PARTS[group], to = points[index];
    const a = [tip[0] - hinge[0], tip[1] - hinge[1]], b = [to[0] - hinge[0], to[1] - hinge[1]];
    const angle = Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0]);
    const size = Math.min(1.12, Math.max(.88, Math.hypot(...b) / Math.hypot(...a)));
    return (q) => { const r = turnBy([(q[0] - hinge[0]) * size, (q[1] - hinge[1]) * size], angle); return [r[0] + hinge[0], r[1] + hinge[1]]; };
  }

  // clips marked "once" run from their first frame to their last; the others repeat
  function pose(clip, t) {
    if (clip.once) t = Math.min(Math.max(t, 0), clip.frames - 1.001);
    const i = Math.floor(t), f = t - i, at = (j) => clip.points[frame(clip, j)], [A, B, C, D] = [at(i - 1), at(i), at(i + 1), at(i + 2)];      // smooth curve through every tracked point
    return B.map((b, k) => [0, 1].map((m) => .5 * (2 * b[m] + (C[k][m] - A[k][m]) * f + (2 * A[k][m] - 5 * b[m] + 4 * C[k][m] - D[k][m]) * f * f
      + (3 * b[m] - A[k][m] - 3 * C[k][m] + D[k][m]) * f ** 3)));
  }

  // A "once" clip is held at the end while the finished drawing fades, and then starts again: [frame, opacity]
  const HOLD = 1.6, FADE = .5;
  function playhead(clip, seconds) {
    const t = seconds * M.fps * SLOW;
    if (!clip.once) return [t, 1];
    const length = (clip.frames - 1.001) / (M.fps * SLOW), s = seconds % (length + HOLD);
    return [Math.min(s, length) * M.fps * SLOW, Math.min(1, s / FADE, (length + HOLD - s) / FADE)];
  }

  function outline(ctx, { closed, curve }, move, put) {
    ctx.beginPath(); ctx.moveTo(...put(move(curve[0][0])));
    for (const [, b, c, d] of curve) ctx.bezierCurveTo(...put(move(b)), ...put(move(c)), ...put(move(d)));
    if (closed) ctx.closePath();
  }

  /** Smooth curve through the points as cubic pieces, like beziers() in traces.py. */
  function through(points, closed) {
    const n = points.length, at = (i) => closed ? points[(i + n) % n] : points[Math.min(Math.max(i, 0), n - 1)];
    return Array.from({ length: closed ? n : n - 1 }, (_, i) => {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      return [b, [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6], [c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6], c];
    });
  }

  /** The head tilted by some degrees, which brings the left eye up towards the camera: mixed from the four traced poses. */
  function tiltedHead(degrees) {
    const { angles, outline: heads, left, right } = M.heads;
    let i = 0;
    while (i < angles.length - 2 && degrees > angles[i + 1]) i++;
    const f = Math.min(1, Math.max(0, (degrees - angles[i]) / (angles[i + 1] - angles[i])));
    return [[heads, true], [left, false], [right, false]].map(([poses, closed]) => ({ group: 0, closed, curve: through(poses[i].map((q, j) => mix(q, poses[i + 1][j], f)), closed) }));
  }

  /** Places the traced wing: hinge to tracked tip, and as wide as it looks in the video. side: 0 left, 1 right. */
  function wingPlace(side, tip, width) {
    const s = side ? 1 : -1, hinge = [s * M.wing.hinge[0], M.wing.hinge[1]], v = [tip[0] - hinge[0], tip[1] - hinge[1]], l = Math.hypot(...v), w = M.wing.length * width / l;
    return ([x, y]) => [hinge[0] + x * v[0] - s * y * v[1] * w, hinge[1] + x * v[1] + s * y * v[0] * w];
  }
  let wingCurves = null;

  // The browser empties canvases when the graphics card is reset, and brings them back one by one: all are drawn again each time
  const everyArt = [], redraw = () => everyArt.forEach((art) => art.draw());
  function spare(before) { const canvas = document.createElement('canvas'); canvas.addEventListener('contextrestored', () => { before?.(); redraw(); }); return canvas; }

  /** The fly on its own canvas: legs from the video, wiped out where the body covers them and dimmed under the wings. */
  let sheet = null;
  function drawFly(ctx, clip, points, t, put, width, faint = 1) {
    sheet ??= spare();
    const { width: W, height: H } = ctx.canvas;
    if (sheet.width < W || sheet.height < H) { sheet.width = Math.max(W, sheet.width); sheet.height = Math.max(H, sheet.height); }
    const c = sheet.getContext('2d'), now = clip.once ? Math.min(Math.floor(t), clip.frames - 2) : Math.floor(t), i = frame(clip, now), next = frame(clip, now + 1), f = Math.min(1, t - now);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); c.setTransform(ctx.getTransform());
    c.strokeStyle = WHITE; c.lineWidth = width; c.lineJoin = c.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      const [base, knee, a, b] = clip.shape[i][k].map((p, j) => put(mix(p, clip.shape[next][k][j], f))), tip = put(points[k]);
      c.beginPath(); c.moveTo(...base); c.lineTo(...knee); c.quadraticCurveTo(...a, ...mix(a, b, .5)); c.quadraticCurveTo(...b, ...tip); c.stroke();
    }
    const at = (list) => { const a = list[i], b = list[next]; return Array.isArray(a) ? mix(a, b, f) : a + (b - a) * f; };
    let shapes = M.body;
    if (clip.tilt) shapes = [...tiltedHead(at(clip.tilt)), ...shapes.filter((s) => s.group)];
    if (clip.wings) {                                  // whole wings with veins; the body then covers their bases
      wingCurves ??= { outline: { closed: true, curve: through(M.wing.outline, true) }, veins: M.wing.veins.map((v) => ({ closed: false, curve: through(v, false) })) };
      shapes = shapes.filter((s) => s.group < 3);
      const wide = at(clip.wings), spread = (k) => Math.abs(points[10 + k][0]);
      for (const k of spread(0) > spread(1) ? [1, 0] : [0, 1]) {           // the wing that is further out goes on top
        const place = wingPlace(k, points[10 + k], wide[k]);
        c.globalCompositeOperation = 'destination-out'; c.globalAlpha = .45; outline(c, wingCurves.outline, place, put); c.fill();
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; outline(c, wingCurves.outline, place, put); c.stroke();
        c.globalAlpha = .6; c.lineWidth = width * .62;
        for (const vein of wingCurves.veins) { outline(c, vein, place, put); c.stroke(); }
        c.lineWidth = width;
      }
    }
    const parts = shapes.map((shape) => [shape, part(shape.group, points, at(clip.head))]);
    c.globalCompositeOperation = 'destination-out';
    for (const [group, amount] of clip.wings ? [[2, 1], [1, 1], [0, 1]] : [[3, .6], [4, .6], [2, 1], [1, 1], [0, 1]]) {
      const [shape, move] = parts.find(([s]) => s.group === group);          // the first shape of a part is its outline
      c.globalAlpha = amount; outline(c, shape, move, put); c.fill();
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    for (const [shape, move] of parts) { outline(c, shape, move, put); c.stroke(); }
    if (SOLID) {
      ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = width * 2.6;
      const cover = [0, 1].map((k) => [wingCurves.outline, wingPlace(k, points[10 + k], at(clip.wings)[k])]).concat([0, 1, 2].map((g) => parts.find(([s]) => s.group === g)));
      for (const [shape, move] of cover) { outline(ctx, shape, move, put); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    }
    ctx.save(); ctx.globalAlpha = faint; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(sheet, 0, 0, W, H, 0, 0, W, H); ctx.restore();
    if (faint === 1) drawTips(ctx, points, put, width);
  }

  /** The other fly in a social clip: its silhouette from the video, mixed between frames and faded towards the edge of the camera's view. */
  let shade = null;
  function drawPartner(ctx, clip, t, put, unit) {
    shade ??= spare();
    const { width: W, height: H } = ctx.canvas;
    if (shade.width < W || shade.height < H) { shade.width = Math.max(W, shade.width); shade.height = Math.max(H, shade.height); }
    const c = shade.getContext('2d'), i = Math.min(Math.floor(t), clip.frames - 2), f = Math.min(1, t - i);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, W, H); c.setTransform(ctx.getTransform());
    c.globalCompositeOperation = 'lighter'; c.fillStyle = '#3c7dd8';
    for (const [frame, share] of [[i, 1 - f], [i + 1, f]]) clip.partner[frame].forEach((shapes, layer) => {
      c.globalAlpha = share * (layer ? .42 : .34); c.beginPath();
      for (const shape of shapes) { shape.forEach((q, j) => { if (j) c.lineTo(...put(q)); else c.moveTo(...put(q)); }); c.closePath(); }
      c.fill('evenodd');
    });
    const [x, y] = put([0, 0]), r = 3.94 * unit;       // the camera's view is a square around the tracked fly
    c.globalAlpha = 1; c.globalCompositeOperation = 'destination-in';
    for (const line of [[x - r, 0, x + r, 0], [0, y - r, 0, y + r]]) {
      const fade = c.createLinearGradient(...line);
      for (const [at, color] of [[0, 'transparent'], [.05, '#000'], [.95, '#000'], [1, 'transparent']]) fade.addColorStop(at, color);
      c.fillStyle = fade; c.fillRect(-1e4, -1e4, 2e4, 2e4);
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(shade, 0, 0, W, H, 0, 0, W, H); ctx.restore();
  }

  function drawTips(ctx, points, put, width) {
    for (const k of TRAILS) { ctx.fillStyle = tint(k); ctx.beginPath(); ctx.arc(...put(points[k]), width * DOT * (k < 6 ? 2.1 : 1.7), 0, 7); ctx.fill(); }
  }

  /** Draws a path that fades towards its tail. */
  function drawTrail(ctx, trail, put, width, color, strength = 1) {
    const pieces = 14, n = trail.length;
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    for (let j = 0; j < pieces; j++) {
      const a = Math.floor(j * (n - 1) / pieces), b = Math.floor((j + 1) * (n - 1) / pieces);
      if (b <= a) continue;
      ctx.globalAlpha = strength * (.08 + .92 * ((j + 1) / pieces) ** 1.3);
      ctx.beginPath(); ctx.moveTo(...put(trail[a]));
      for (let i = a + 1; i <= b; i++) ctx.lineTo(...put(trail[i]));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ---- lettering ----
  // One-line letters, drawn by hand for this page. Units: x-height 1, baseline 0. Each list is one pen stroke.
  const LETTERS = [
    [[.12, 1.75], [.3, 1.95], [.34, 1.3], [.3, .6], [.22, .02], [.28, .7], [.36, 1.5], [.62, 1.98], [1.02, 2.02], [1.24, 1.68], [1.05, 1.24],
      [.62, 1.08], [.86, 1.12], [1.26, .92], [1.38, .5], [1.12, .08], [.68, -.04], [.3, .1]],
    [[1.62, .12], [1.86, .42], [2.02, .86], [2.08, 1.06], [2.16, .92], [2.36, .86], [2.46, .74], [2.42, .36], [2.5, .06], [2.7, .02], [2.92, .3],
      [3.2, .72], [3.52, .92], [3.36, 1.0], [3.08, .84], [2.94, .46], [3.02, .1], [3.26, .0], [3.46, .26], [3.56, .7], [3.6, .96], [3.58, .5], [3.64, .1],
      [3.82, .02], [4.02, .3], [4.18, .74], [4.28, .98], [4.32, .6], [4.3, .06], [4.36, .5], [4.58, .9], [4.8, .96], [4.92, .7], [4.92, .3], [5.02, .03],
      [5.2, .08], [5.42, .5], [5.62, .94], [5.7, 1.08], [5.74, .84], [5.94, .5], [5.96, .16], [5.74, .0], [5.5, .1], [5.7, .1], [6.04, .16], [6.3, .56],
      [6.6, .94], [6.8, .98], [6.54, .92], [6.36, .52], [6.46, .12], [6.74, .0], [7.0, .22], [7.04, .64], [6.84, .96], [6.96, .82], [7.22, .8], [7.42, .98],
      [7.48, .6], [7.46, .06], [7.52, .5], [7.74, .9], [7.96, .96], [8.08, .7], [8.08, .3], [8.18, .03], [8.36, .08], [8.62, .44]]];
  const SPAN = [0, 8.75];

  function curve(points, step) {                       // smooth line through the points, evenly spaced
    const fine = [], at = (i) => points[Math.min(Math.max(i, 0), points.length - 1)];
    for (let i = 0; i < points.length - 1; i++) for (let j = 0; j < 24; j++) {
      const t = j / 24, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      fine.push([0, 1].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
    }
    fine.push(points.at(-1));
    const out = [fine[0]]; let left = step;
    for (let i = 1; i < fine.length; i++) {
      let a = fine[i - 1], d = Math.hypot(fine[i][0] - a[0], fine[i][1] - a[1]);
      while (d >= left) { a = mix(a, fine[i], left / d); out.push(a); d = Math.hypot(fine[i][0] - a[0], fine[i][1] - a[1]); left = step; }
      left -= d;
    }
    return out;
  }

  const wave = (table, phase) => { const n = table.length, x = ((phase % 1) + 1) % 1 * n, i = Math.floor(x); return mix(table[i % n], table[(i + 1) % n], x - i); };

  /** The strokes of the word: 'write' goes over the letters several times, off by the real leg's step-to-step differences;
      'coil' carries the real leg's average step loop along the letters. */
  function word(style) {
    const step = .02, base = LETTERS.map((s) => curve(s, step)), strokes = [];
    if (style === 'coil') {
      let s = 0;
      for (const line of base) strokes.push(line.map((q) => { s += step; const w = wave(M.step, s / .115); return [q[0] + w[0] * .34, q[1] + w[1] * .2]; }));
      return strokes;
    }
    const passes = Math.min(5, M.variation.length);
    for (let k = 0; k < passes; k++) for (const line of k % 2 ? [...base].reverse() : base) {
      const path = line.map((q, i) => { const w = wave(M.variation[k], i * step / 2.3 + k * .37); return [q[0] + w[0] * .3 + (k - 2) * .012, q[1] + w[1] * .3]; });
      strokes.push(k % 2 ? path.reverse() : path);
    }
    return strokes;
  }

  class MotionArt {
    constructor(canvas, kind, options = {}) {
      this.options = { ...COLORS, weight: 1, trails: [0, 1, 2, 3, 4, 5, 10, 11], ...options };      // six leg tips, two wing tips
      this.canvas = canvas; this.kind = kind; this.ctx = canvas.getContext('2d'); this.time = 0; this.trails = null; this.visible = true; this.paused = false;
      everyArt.push(this); canvas.addEventListener('contextrestored', redraw);
      new ResizeObserver(() => { this.size(); this.draw(); }).observe(canvas);
      new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }).observe(canvas);
      if (kind === 'write' || kind === 'coil') { this.strokes = word(kind); this.total = this.strokes.reduce((n, s) => n + s.length, 0); }
      this.size();
      if (still.matches) { this.rest(); return; }
      let last = 0;                                      // the same for all, so that they draw in the same screen frames and the others cost nothing
      const tick = (now) => {
        requestAnimationFrame(tick);
        if (now - last < FRAME - 1) return;
        const dt = Math.min(.1, (now - last) / 1000); last = now;
        if (!this.visible || this.paused) return;
        const before = this.time; this.time += dt; this.draw();
        const pass = MotionArt.seconds(this.kind);
        if (this.onend && Math.floor(this.time / pass) > Math.floor(before / pass)) this.onend();
      };
      requestAnimationFrame(tick);
    }

    seek(time) { this.time = time; this.draw(); }

    /** Shows a moment that looks good as a still picture. */
    rest() { const clip = M.clips[this.kind]; this.seek(this.options.emblem ? 0 : this.strokes ? 1e9 : clip?.once ? (clip.frames - 1.001) / (M.fps * SLOW) : 60); }

    /** Shows another clip from its start. */
    play(kind) { this.kind = kind; this.past = this.pattern = null; this.seek(0); }

    /** How long one pass of a clip takes on the page, with the hold at its end. */
    static seconds(kind) {
      const clip = M.clips[kind === 'travel' ? 'walk' : kind];
      return !clip ? Infinity : clip.once ? (clip.frames - 1.001) / (M.fps * SLOW) + HOLD : clip.frames / (M.fps * SLOW);
    }

    size() {
      const r = this.canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
      this.w = r.width; this.h = r.height; this.canvas.width = Math.round(r.width * d); this.canvas.height = Math.round(r.height * d); this.d = d;
    }

    draw() {
      const { ctx, w, h, d } = this, { edge, below } = this.options;
      if (!w) return;
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
      if (edge === undefined) { this.drawIn(this.options); return; }
      const border = Math.round(h * edge * d) / d;
      for (const [top, bottom, colors] of [[0, border, {}], [border, h, below]]) {                 // the same fly twice, each time only one side of the border
        ctx.save(); ctx.beginPath(); ctx.rect(0, top, w, bottom - top); ctx.clip();
        this.drawIn({ ...this.options, ...colors }); ctx.restore();
      }
    }

    drawIn(look) {
      ({ ink: WHITE, leg: BLUE, wing: WING, trails: TRAILS, emblem: SOLID, colors: TINTS, trail: TRAIL = 1, dot: DOT = 1 } = look);
      if (this.strokes) this.drawWord(); else if (this.kind === 'travel' || M.clips[this.kind].world && this.options.follow !== 'body') this.drawWorld(); else this.drawBody();
    }

    /** The trails of the last frames up to t. where(s): the tracked points at time s. Points are kept, since the past does not change. */
    drawTrails(clip, length, t, now, where, put, width) {
      const step = clip.once ? .25 : .5, first = Math.ceil((t - length) / step), last = Math.ceil(t / step) - 1;
      this.past ??= new Map();
      if (this.past.size > 4 * (last - first + 200)) this.past.clear();
      const past = [];
      for (let i = first; i <= last; i++) { let q = this.past.get(i); if (!q) this.past.set(i, q = where(i * step)); past.push(q); }
      past.push(now);
      for (const k of [...TRAILS].reverse()) drawTrail(this.ctx, past.map((q) => q[k]), put, width * TRAIL * (k < 6 ? .8 : .7), tint(k));
    }

    /** The whole pattern of a loop that turns, faintly: what the trails become once it has closed. The turning fly needs five repeats.
        It stays the same and has very many pieces of line, so it is drawn once, on a canvas of its own, and then copied. */
    drawPattern(clip, world, put, width) {
      const { ctx, w, h } = this, { width: W, height: H } = ctx.canvas, key = [W, H, w, h, width, ...TRAILS.map(tint)].join();
      this.sheet ??= spare(() => { this.pattern = null; });
      if (this.pattern !== key) {
        const turn = clip.path.at(-1)[2] / (2 * Math.PI), c = this.sheet.getContext('2d');
        let repeats = 1; while (repeats < 60 && Math.abs(repeats * turn - Math.round(repeats * turn)) > .005) repeats++;
        const places = Array.from({ length: repeats * clip.frames * 2 }, (_, i) => world(pose(clip, i / 2), this.place(clip, i / 2)));
        this.sheet.width = W; this.sheet.height = H; c.setTransform(ctx.getTransform());
        c.lineWidth = width * .5; c.lineJoin = 'round'; c.globalAlpha = .62;
        for (const k of [...TRAILS].reverse()) { c.strokeStyle = tint(k); c.beginPath(); places.forEach((q, i) => { if (i) c.lineTo(...put(q[k])); else c.moveTo(...put(q[k])); }); c.closePath(); c.stroke(); }
        this.pattern = key;
      }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(this.sheet, 0, 0); ctx.restore();
    }

    /** Fly held in place: the tips draw loops around it. */
    drawBody() {
      const { ctx, w, h } = this, clip = M.clips[this.kind], [t, opacity] = playhead(clip, this.time), open = clip.open ??= clip.points.some((p) => Math.abs(p[10][0]) > 1 || Math.abs(p[11][0]) > 1),
        [wide, high, up, left = 0] = clip.world ? [this.reach(clip), this.reach(clip), .5] : clip.other ? [6.2, 6.8, .63, 1.25] : clip.partner ? [7.9, 7, .56] : open ? [5.6, 5.2, .46] : [4.6, 5.2, .46];
      const unit = Math.min(w / wide, h / high), width = Math.max(1.1, unit * WEIGHT * this.options.weight), put = ([x, y]) => [w / 2 + (x + left) * unit, h * up - y * unit];
      if (clip.other) { const { place: [x, y, a], points } = clip.other; drawFly(ctx, clip.other, points[0], 0, (q) => { const r = turnBy(q, a); return put([r[0] + x, r[1] + y]); }, width, .4); }
      if (clip.partner) drawPartner(ctx, clip, t, put, unit);
      const points = pose(clip, t);
      this.drawTrails(clip, Math.min(t, clip.frames * 1.02), t, points, (s) => pose(clip, s), put, width);
      drawFly(ctx, clip, points, t, put, width);
      this.canvas.style.opacity = opacity;
    }

    /** Position and heading of the body t frames after the start, in the world. */
    place(clip, t) {
      clip.path ??= (() => { let a = 0, x = [0, 0]; const out = [[0, 0, 0]]; clip.turn.forEach((da, i) => { const s = turnBy(clip.shift[i], a); x = [x[0] + s[0], x[1] + s[1]]; a += da; out.push([x[0], x[1], a]); }); return out; })();
      const n = clip.once ? clip.frames - 1 : clip.frames, loops = Math.floor(t / n), i = Math.floor(t - loops * n), f = t - loops * n - i, end = clip.path[n];
      const p = clip.path[i], q = clip.path[i + 1], local = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
      let a = 0, x = [0, 0];
      for (let l = 0; l < loops; l++) { const s = turnBy(end, a); x = [x[0] + s[0], x[1] + s[1]]; a += end[2]; }
      const s = turnBy(local, a);
      return [x[0] + s[0], x[1] + s[1], a + p[2] + (q[2] - p[2]) * f];
    }

    /** Middle of the ground covered in a turn, so that the view stays still and planted feet do too. */
    middle(clip) {
      return clip.middle ??= [0, 1].map((k) => { const v = clip.path.map((p) => p[k]); return (Math.min(...v) + Math.max(...v)) / 2; });
    }

    /** A moving fly that repeats goes round a circle: its middle, and the width of all that is drawn around it. */
    ring(clip) {
      return clip.round ??= (() => {
        const [x, y, a] = clip.path.at(-1), k = 2 - 2 * Math.cos(a), c = Math.cos(a), s = Math.sin(a), mid = [((1 - c) * x - s * y) / k, (s * x + (1 - c) * y) / k];
        const far = Math.max(...clip.points.flatMap((points, i) => points.map((q) => { const p = clip.path[i], r = turnBy(q, p[2]); return Math.hypot(r[0] + p[0] - mid[0], r[1] + p[1] - mid[1]); })));
        return { mid, size: 2 * far + .4 };
      })();
    }

    /** Fades what is drawn so far towards the edge, so that trails that leave the view are not cut off. */
    fadeEdge() {
      const { ctx, w, h } = this, r = Math.min(w, h) / 2, left = this.options.fade === 'left', fade = left ? ctx.createLinearGradient(0, 0, w, 0) : ctx.createRadialGradient(w / 2, h / 2, r * .78, w / 2, h / 2, r);
      for (const [place, strength] of left ? [[.05, 0], [.14, .05], [.25, .22], [.37, .58], [.5, 1]] : [[0, 1], [1, 0]]) fade.addColorStop(place, `rgb(0 0 0 / ${strength})`);
      ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = fade; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over';
    }

    /** Width of a view centered on the fly: twice the farthest that a foot or wing tip gets from its middle. */
    reach(clip) { return clip.reach ??= 2 * Math.max(...clip.points.flat().map((q) => Math.hypot(...q))) + .2; }

    /** Width and height that a clip needs: the body, the open wings and the leg tips in every frame. */
    room(clip) {
      if (clip === M.clips.turn) return [6, 6];
      return clip.room ??= (() => {
        const mid = this.middle(clip), far = [0, 0];
        clip.points.forEach((points, i) => points.forEach((q) => { const p = clip.path[Math.min(i, clip.path.length - 1)], r = turnBy(q, p[2]); [0, 1].forEach((k) => { far[k] = Math.max(far[k], Math.abs(r[k] + p[k] - mid[k])); }); }));
        return far.map((x) => 2 * x + .5);
      })();
    }

    /** Fly moving through the world: planted feet stay put, and each step leaves an arc. */
    drawWorld() {
      const { ctx, w, h } = this, { ahead } = this.options, turning = this.kind !== 'travel', clip = M.clips[turning ? this.kind : 'walk'], [t, opacity] = playhead(clip, this.time);
      const body = this.place(clip, t), end = clip.path.at(-1), follow = turning && this.options.follow && this.reach(clip), room = follow ? [follow, follow] : clip.ring ? [this.ring(clip).size, this.ring(clip).size] : turning ? this.room(clip) : null;
      const unit = turning ? Math.min(w / room[0], h / room[1]) : h / 5, width = Math.max(1.1, unit * WEIGHT * this.options.weight);
      const lean = turning ? 0 : -Math.PI / 2 - Math.atan2(end[1], end[0]) + Math.PI / 2;          // turn the walk so that it goes to the right
      const world = (points, b) => points.map((q) => { const r = turnBy(q, b[2]); return [r[0] + b[0], r[1] + b[1]]; });
      const eye = follow ? [body[0], body[1]] : clip.ring ? this.ring(clip).mid : turning ? this.middle(clip) : [body[0], body[1]];
      const put = (q) => { const r = turnBy([q[0] - eye[0], q[1] - eye[1]], lean); return [(turning ? w / 2 : ahead ? w - ahead * unit : w * .68) + r[0] * unit, h / 2 - r[1] * unit]; };
      const points = pose(clip, t);
      if (SOLID) this.drawPattern(clip, world, put, width);
      this.drawTrails(clip, Math.min(t, SOLID ? 120 : follow ? 110 : clip.ring ? 440 : clip.frames * (turning ? 1 : 1.6)), t, world(points, body), (s) => world(pose(clip, s), this.place(clip, s)), put, width);
      if (follow || this.options.fade) this.fadeEdge();
      drawFly(ctx, clip, points, t, (q) => { const r = turnBy(q, body[2]); return put([r[0] + body[0], r[1] + body[1]]); }, width);
      this.canvas.style.opacity = opacity;
    }

    /** A leg tip writes the word. */
    drawWord() {
      const { ctx, w, h } = this, coil = this.kind === 'coil', unit = Math.min(w / 10.6, h / 3.75), width = Math.max(1, unit * (coil ? .02 : .022));
      const put = ([x, y]) => [w / 2 + (x - (SPAN[0] + SPAN[1]) / 2 - .35) * unit, h * .9 - y * unit];
      const seconds = coil ? 16 : 22, hold = 3.5, t = this.time > 1e8 ? seconds : this.time % (seconds + hold);
      let left = Math.floor(Math.min(1, t / seconds) * this.total), tip = null;
      ctx.strokeStyle = WHITE; ctx.lineWidth = width; ctx.lineJoin = ctx.lineCap = 'round'; ctx.globalAlpha = coil ? .9 : .78;
      for (const stroke of this.strokes) {
        const n = Math.min(left, stroke.length); left -= n;
        if (n < 2) break;
        ctx.beginPath(); ctx.moveTo(...put(stroke[0]));
        for (let i = 1; i < n; i++) ctx.lineTo(...put(stroke[i]));
        ctx.stroke(); tip = stroke[n - 1];
        if (!left) break;
      }
      ctx.globalAlpha = 1;
      if (!tip || t >= seconds) return;
      ctx.strokeStyle = BLUE; ctx.lineWidth = Math.max(1.4, unit * .045); ctx.beginPath();
      M.leg.forEach(([x, y], i) => { const q = put([tip[0] + x * .6, tip[1] + y * .6]); if (i) ctx.lineTo(...q); else ctx.moveTo(...q); });
      ctx.stroke();
      ctx.fillStyle = BLUE; ctx.beginPath(); ctx.arc(...put(tip), unit * .07, 0, 7); ctx.fill();
    }
  }
  window.MotionArt = MotionArt;
})();
