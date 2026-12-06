/* ════════════════════════════════════════════════════════════
   HOME: motion
   boot loader · signal canvas (noise → signal) · hero title
   ticker · json typer · counters · DAG runner · project stack
   state-space viz · principles
════════════════════════════════════════════════════════════ */
(() => {
  const SITE = window.SITE;
  const { reduce, fine, clamp } = SITE;
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const css = (name) => getComputedStyle(root).getPropertyValue(name).trim();
  const hexA = (hex, a) => {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };

  /* ═════════ Signal canvas: noise in, signal out ═════════ */
  class Signal {
    constructor(canvas, o = {}) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.o = Object.assign({ lines: 6, amp: 0.1, spacing: 14, gap: 24, center: 0.62, intro: true, packets: 2, force: 70 }, o);
      this.mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999 };
      this.flatten = 0;
      this.t = Math.random() * 10;
      this.noise = this.o.intro ? 1 : 0.04;
      this.started = !this.o.intro;
      this.visible = true;
      this.colors();
      this.resize();
      new ResizeObserver(() => this.resize()).observe(canvas);
      addEventListener('themechange', () => this.colors());
      const host = canvas.parentElement;
      host.addEventListener('pointermove', (e) => {
        const r = this.c.getBoundingClientRect();
        this.mouse.tx = e.clientX - r.left; this.mouse.ty = e.clientY - r.top;
      });
      host.addEventListener('pointerleave', () => { this.mouse.tx = -9999; this.mouse.ty = -9999; });
      new IntersectionObserver(([e]) => (this.visible = e.isIntersecting)).observe(canvas);
      if (reduce) { this.started = true; this.noise = 0; this.settle(); this.draw(); }
      else if (!this.o.intro) this.run();
    }
    colors() {
      this.light = root.getAttribute('data-theme') === 'light';
      this.cA = css('--amber') || '#ffb547';
      this.cC = css('--coral') || '#ff7657';
      this.cV = css('--violet') || '#a98bff';
      if (reduce && this.lines) this.draw();
    }
    resize() {
      const w = this.c.clientWidth, h = this.c.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = w; this.h = h;
      this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.build();
      if (reduce) { this.settle(); this.draw(); }
    }
    build() {
      const small = this.w < 700;
      const L = small ? Math.max(3, this.o.lines - 2) : this.o.lines;
      const n = Math.ceil(this.w / this.o.spacing) + 2;
      const scatter = !this.started;
      this.lines = Array.from({ length: L }, (_, l) => ({
        phase: l * 0.85 + Math.random() * 0.6,
        freq: 0.9 + l * 0.16 + Math.random() * 0.25,
        speed: 0.32 + Math.random() * 0.22,
        ampMul: 0.55 + Math.random() * 0.6,
        pts: Array.from({ length: n }, (_, i) => ({
          x: scatter ? Math.random() * this.w : (i / (n - 1)) * this.w,
          y: scatter ? Math.random() * this.h : this.h * this.o.center,
          vx: 0, vy: 0, s: Math.random() * 1000,
        })),
        packets: Array.from({ length: this.o.packets }, () => ({ u: Math.random(), v: 0.035 + Math.random() * 0.05 })),
      }));
    }
    target(ln, l, i, n) {
      const { w, h } = this;
      const L = this.lines.length;
      const u = i / (n - 1);
      const tx = u * w;
      const gap = this.o.gap * (1 - this.flatten * 0.85);
      const amp = h * this.o.amp * (1 - this.flatten * 0.92);
      const env = 0.3 + 0.7 * Math.sin(Math.PI * u);
      const k = u * Math.PI * 2 * ln.freq;
      let ty = h * this.o.center + (l - (L - 1) / 2) * gap
        + amp * ln.ampMul * env * (Math.sin(k + this.t * ln.speed * 2 + ln.phase) * 0.65 + Math.sin(k * 0.55 - this.t * ln.speed * 1.3 + ln.phase * 1.7) * 0.35);
      return [tx, ty];
    }
    settle() {
      this.lines.forEach((ln, l) => ln.pts.forEach((p, i) => { const [x, y] = this.target(ln, l, i, ln.pts.length); p.x = x; p.y = y; }));
    }
    start() { this.started = true; this.run(); }
    run() {
      if (this.running || reduce) return;
      this.running = true;
      SITE.onFrame((t, dt) => {
        if (!this.visible || document.hidden) return;
        this.t += dt;
        this.step(dt);
        this.draw();
      });
    }
    step(dt) {
      const f = dt * 60;
      if (this.started) this.noise += (0.035 - this.noise) * Math.min(1, dt * 1.25);
      const m = this.mouse;
      m.x += (m.tx - m.x) * Math.min(1, 0.22 * f); m.y += (m.ty - m.y) * Math.min(1, 0.22 * f);
      if (m.tx < -9000) { m.x = m.tx; m.y = m.ty; }
      const R = 170, R2 = R * R, F = this.o.force;
      const sk = this.started ? 0.055 * f : 0;
      const damp = Math.pow(0.8, f);
      const nz = this.noise * this.h * 0.14;
      this.lines.forEach((ln, l) => {
        const n = ln.pts.length;
        for (let i = 0; i < n; i++) {
          const p = ln.pts[i];
          let [tx, ty] = this.target(ln, l, i, n);
          ty += (Math.sin(p.s + this.t * 6.5) * 0.55 + Math.sin(p.s * 1.7 + this.t * 10.5) * 0.45) * nz;
          const dx = tx - m.x, dy = ty - m.y, d2 = dx * dx + dy * dy;
          if (d2 < R2) { const d = Math.sqrt(d2) || 1, q = 1 - d / R; ty += (dy / d) * q * q * F; tx += (dx / d) * q * q * F * 0.25; }
          p.vx = (p.vx + (tx - p.x) * sk) * damp;
          p.vy = (p.vy + (ty - p.y) * sk) * damp;
          p.x += p.vx; p.y += p.vy;
        }
        ln.packets.forEach((pk) => { pk.u += pk.v * dt; if (pk.u > 1) pk.u -= 1; });
      });
    }
    draw() {
      const { ctx, w, h } = this;
      if (!w) return;
      ctx.clearRect(0, 0, w, h);
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, this.cA); g.addColorStop(0.5, this.cC); g.addColorStop(1, this.cV);
      ctx.globalCompositeOperation = this.light ? 'source-over' : 'lighter';
      const clean = 1 - Math.min(1, this.noise);
      this.lines.forEach((ln) => {
        const pts = ln.pts, n = pts.length;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < n - 1; i++) {
          const xc = (pts[i].x + pts[i + 1].x) / 2, yc = (pts[i].y + pts[i + 1].y) / 2;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
        }
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.15;
        ctx.globalAlpha = (this.light ? 0.4 : 0.34) * (0.15 + 0.85 * clean);
        ctx.stroke();
        ctx.fillStyle = g;
        ctx.globalAlpha = this.light ? 0.7 : 0.75;
        for (let i = 0; i < n; i += 2) ctx.fillRect(pts[i].x - 0.9, pts[i].y - 0.9, 1.8, 1.8);
        if (clean > 0.4) {
          ln.packets.forEach((pk) => {
            const fi = pk.u * (n - 1), i0 = Math.floor(fi), f = fi - i0;
            const a = pts[i0], b = pts[Math.min(i0 + 1, n - 1)];
            const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
            const col = pk.u < 0.5 ? this.cA : this.cV;
            const rg = ctx.createRadialGradient(x, y, 0, x, y, 16);
            rg.addColorStop(0, hexA(col, this.light ? 0.55 : 0.9));
            rg.addColorStop(1, hexA(col, 0));
            ctx.globalAlpha = clean;
            ctx.fillStyle = rg; ctx.fillRect(x - 16, y - 16, 32, 32);
            ctx.fillStyle = this.light ? col : '#fff6e6';
            ctx.beginPath(); ctx.arc(x, y, 1.9, 0, Math.PI * 2); ctx.fill();
          });
        }
      });
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  const heroCanvas = $('#signal');
  const hero = $('.hero');
  const heroSignal = heroCanvas ? new Signal(heroCanvas, { lines: 6, amp: 0.085, center: innerWidth < 980 ? 0.62 : 0.43, gap: 22 }) : null;
  if (heroSignal && hero) {
    SITE.onScroll((y) => { heroSignal.flatten = clamp(y / (hero.offsetHeight * 0.9), 0, 1); });
  }
  const contactCanvas = $('#signal2');
  if (contactCanvas) new Signal(contactCanvas, { lines: 4, amp: 0.07, center: 0.8, gap: 18, intro: false, packets: 1, force: 50, spacing: 16 });

  /* ═════════ Hero title: chars + variable-weight proximity ═════════ */
  const title = $('.hero-title');
  let chars = [];
  if (title) {
    let ci = 0;
    const emChars = [];
    const walk = (node, inEm) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const word = document.createElement('span');
            word.className = 'word'; word.setAttribute('aria-hidden', 'true');
            [...part].forEach((chr) => {
              const s = document.createElement('span');
              s.className = 'ch'; s.textContent = chr; s.style.setProperty('--ci', ci++);
              word.appendChild(s); chars.push(s);
              if (inEm) emChars.push(s);
            });
            frag.appendChild(word);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) walk(child, inEm || child.tagName === 'EM');
      });
    };
    walk(title, false);
    // paint the italic phrase as a per-glyph gradient: amber → coral → violet
    emChars.forEach((s, i) => {
      const t = emChars.length > 1 ? i / (emChars.length - 1) : 0;
      s.style.color = t < 0.5
        ? `color-mix(in oklab, var(--coral) ${Math.round(t * 200)}%, var(--amber))`
        : `color-mix(in oklab, var(--violet) ${Math.round((t - 0.5) * 200)}%, var(--coral))`;
    });
  }

  if (title && fine && !reduce) {
    const base = 340, peak = 760, radius = 230;
    const state = chars.map(() => base);
    let mx = -9999, my = -9999, active = false, settled = true;
    hero.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; active = true; settled = false; });
    hero.addEventListener('pointerleave', () => { active = false; settled = false; });
    SITE.onFrame(() => {
      if (!title.classList.contains('done') || settled) return;
      const rects = chars.map((c) => c.getBoundingClientRect());
      let moving = false;
      chars.forEach((c, i) => {
        const r = rects[i];
        let target = base;
        if (active) {
          const d = Math.hypot(mx - (r.left + r.width / 2), my - (r.top + r.height / 2));
          const q = Math.max(0, 1 - d / radius);
          target = base + (peak - base) * q * q * (3 - 2 * q);
        }
        const nv = state[i] + (target - state[i]) * 0.14;
        if (Math.abs(nv - state[i]) > 0.4) moving = true;
        state[i] = nv;
        c.style.fontWeight = Math.round(nv);
      });
      if (!active && !moving) settled = true;
    });
  }

  /* ═════════ Roller ("also known as") ═════════ */
  const track = $('.roller-track');
  if (track && !reduce) {
    const items = $$('span', track);
    track.appendChild(items[0].cloneNode(true));
    let idx = 0;
    setInterval(() => {
      idx++;
      track.style.transition = '';
      track.style.transform = `translateY(${-idx * 1.5}em)`;
      if (idx === items.length) {
        setTimeout(() => { track.style.transition = 'none'; track.style.transform = 'translateY(0)'; idx = 0; }, 850);
      }
    }, 2300);
  }

  /* ═════════ Portrait: pixel dissolve, tilt, chip parallax ═════════ */
  const pixels = $('.pixels');
  if (pixels) {
    const cols = 8, rows = 10, frag = document.createDocumentFragment();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = document.createElement('i');
      const rnd = Math.random();
      if (rnd < 0.07) i.className = 'a'; else if (rnd < 0.12) i.className = 'c'; else if (rnd < 0.18) i.className = 'v';
      const d = Math.hypot(c - cols / 2, r - rows * 0.35);
      i.style.setProperty('--pd', `${Math.round(500 + d * 70 + Math.random() * 380)}ms`);
      frag.appendChild(i);
    }
    pixels.appendChild(frag);
  }
  const visual = $('.hero-visual');
  const portrait = $('.portrait');
  const chipsEls = $$('.chip');
  if (visual && fine && !reduce) {
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
      chipsEls.forEach((c) => {
        const d = +c.dataset.depth || 20;
        c.style.setProperty('--px', `${(-nx * d).toFixed(1)}px`);
        c.style.setProperty('--py', `${(-ny * d).toFixed(1)}px`);
      });
    });
    visual.addEventListener('pointermove', (e) => {
      const r = portrait.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      portrait.style.setProperty('--ry', `${((x - 0.5) * 10).toFixed(2)}deg`);
      portrait.style.setProperty('--rx', `${((0.5 - y) * 8).toFixed(2)}deg`);
      portrait.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
      portrait.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
    });
    visual.addEventListener('pointerleave', () => {
      portrait.style.setProperty('--rx', '0deg'); portrait.style.setProperty('--ry', '0deg');
    });
  }

  /* ═════════ Boot sequence ═════════ */
  function ready() {
    if (root.classList.contains('is-ready')) return;
    root.classList.add('is-ready');
    if (heroSignal) heroSignal.start();
    setTimeout(() => title && title.classList.add('done'), 2700);
  }
  function readySoon() {
    Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), wait(900)]).then(() => requestAnimationFrame(() => requestAnimationFrame(ready)));
  }
  async function boot() {
    const loader = $('.loader');
    const log = $('.loader-log', loader), count = $('.loader-count', loader), bar = $('.loader-bar i', loader);
    if (SITE.lenis) SITE.lenis.stop();
    const lines = [
      { at: 0.0, html: '<span class="hi">$</span> shree --boot portfolio' },
      { at: 0.16, html: '› ingesting 5 roles, 5 projects, 1 paper <span class="ok">ok</span>' },
      { at: 0.4, html: '› transforming noise → signal <span class="ok">ok</span>' },
      { at: 0.64, html: '› validating schema <span class="ok">ok</span>' },
      { at: 0.86, html: '› hello, world <span class="hi">👋</span>' },
    ];
    const D = 1750, t0 = performance.now();
    await new Promise((res) => {
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / D);
        const e = 1 - Math.pow(1 - p, 3);
        count.textContent = String(Math.round(e * 100)).padStart(3, '0');
        bar.style.transform = `scaleX(${e})`;
        lines.forEach((l) => {
          if (!l.done && p >= l.at) { l.done = true; const d = document.createElement('div'); d.innerHTML = l.html; log.appendChild(d); }
        });
        if (p < 1) requestAnimationFrame(tick); else setTimeout(res, 280);
      };
      requestAnimationFrame(tick);
    });
    try { sessionStorage.setItem('booted', '1'); } catch (e) {}
    root.classList.add('is-loaded');
    setTimeout(ready, 380);
    setTimeout(() => {
      root.classList.remove('is-loading', 'is-loaded');
      if (SITE.lenis) SITE.lenis.start();
    }, 1250);
  }
  if (root.classList.contains('is-loading')) boot(); else readySoon();

  /* ═════════ Ticker: velocity-reactive bands ═════════ */
  const bands = $$('.band').map((el, i) => {
    const inner = $('.band-inner', el);
    const tr = $('.track', inner);
    for (let k = 0; k < 2; k++) inner.appendChild(tr.cloneNode(true)).setAttribute('aria-hidden', 'true');
    return { el, inner, tr, x: 0, dir: i % 2 ? 1 : -1, w: 0, vis: true };
  });
  if (bands.length) {
    const measure = () => bands.forEach((b) => { b.w = b.tr.offsetWidth; if (b.dir > 0) b.x = -b.w; });
    measure(); addEventListener('resize', measure);
    if (document.fonts) document.fonts.ready.then(measure);
    const tio = new IntersectionObserver((es) => es.forEach((e) => { const b = bands.find((x) => x.el === e.target); if (b) b.vis = e.isIntersecting; }));
    bands.forEach((b) => tio.observe(b.el));
    if (!reduce) {
      let boost = 0;
      SITE.onFrame((t, dt) => {
        const v = SITE.scrollVel || 0;
        boost += (clamp(Math.abs(v) * 0.5, 0, 14) - boost) * 0.08;
        const skew = clamp(v * -0.25, -6, 6);
        bands.forEach((b) => {
          if (!b.vis || !b.w) return;
          b.x += (0.55 + boost) * b.dir * dt * 60 * (v < 0 ? -1 : 1);
          if (b.x <= -b.w) b.x += b.w;
          if (b.x > 0) b.x -= b.w;
          b.inner.style.transform = `translate3d(${b.x.toFixed(2)}px,0,0) skewX(${skew.toFixed(2)}deg)`;
        });
      });
    }
  }

  /* ═════════ JSON typer ═════════ */
  const code = $('#json');
  if (code && !reduce) {
    const nodes = [];
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const full = nodes.map((n) => n.textContent);
    const pre = code.parentNode;
    pre.style.minHeight = pre.offsetHeight + 'px';   // reserve final height: no layout jump
    nodes.forEach((n) => (n.textContent = ''));
    const caret = document.createElement('span'); caret.className = 'caret';
    code.appendChild(caret);
    const card = code.closest('.codecard');
    const placeCaret = (node) => (node.parentNode === code ? node : node.parentNode).after(caret);
    let started = false;
    const start = () => {
      if (started) return; started = true;
      let ni = 0, ci = 0;
      const step = () => {
        let budget = 4;
        while (budget-- > 0 && ni < nodes.length) {
          const s = full[ni];
          if (!s.length) { ni++; continue; }
          nodes[ni].textContent = s.slice(0, ++ci);
          if (ci >= s.length) { ni++; ci = 0; }
        }
        placeCaret(nodes[Math.min(ni, nodes.length - 1)]);
        if (ni < nodes.length) setTimeout(step, 14);
      };
      setTimeout(step, 350);
    };
    card.addEventListener('inview', start);
    SITE.observe(card);
  }

  /* ═════════ Counters ═════════ */
  $$('[data-count]').forEach((el) => {
    const to = parseFloat(el.dataset.count);
    const from = el.dataset.from !== undefined ? parseFloat(el.dataset.from) : 0;
    if (reduce) { el.textContent = to; return; }
    el.textContent = from;
    const host = el.closest('[data-inview]') || el;
    host.addEventListener('inview', () => {
      const t0 = performance.now(), D = 2000;
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / D);
        const e = 1 - Math.pow(2, -10 * p);
        el.textContent = Math.round(from + (to - from) * e);
        if (p < 1) requestAnimationFrame(tick);
      };
      setTimeout(() => requestAnimationFrame(tick), 250);
    }, { once: true });
  });

  /* ═════════ DAG runner ═════════ */
  const dag = $('#dag');
  if (dag) {
    const svg = $('.dag-svg', dag);
    const trackP = $('.dag-track', svg), flow = $('.dag-flow', svg), head = $('.dag-head', svg);
    const grad = $('#dagGrad');
    const stages = $$('.stage', dag);
    const nodes = stages.map((s) => $('.stage-node', s));
    const status = $('.run-status'), stText = $('.rs-text', status), stBar = $('.rs-bar i', status);
    const ops = stages.map((s) => $('.stage-op', s).textContent);
    const orgs = stages.map((s) => $('.stage-org', s).textContent.split('·')[0].trim());
    let len = 0, samples = [], nodeYs = [], lastActive = -2;

    const layout = () => {
      const dr = dag.getBoundingClientRect();
      const pts = nodes.map((n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2 - dr.left, y: r.top + r.height / 2 - dr.top }; });
      nodeYs = pts.map((p) => p.y);
      const mobile = innerWidth < 860;
      const swing = mobile ? 0 : Math.min(150, dr.width * 0.1);
      let d = `M ${pts[0].x} ${pts[0].y - (mobile ? 50 : 140)} L ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], dy = b.y - a.y, s = (i % 2 ? 1 : -1) * swing;
        d += ` C ${a.x + s} ${a.y + dy * 0.38}, ${b.x + s} ${b.y - dy * 0.38}, ${b.x} ${b.y}`;
      }
      svg.setAttribute('viewBox', `0 0 ${dr.width} ${dr.height}`);
      trackP.setAttribute('d', d); flow.setAttribute('d', d);
      grad.setAttribute('y1', pts[0].y - 140); grad.setAttribute('y2', pts[pts.length - 1].y);
      len = flow.getTotalLength();
      flow.style.strokeDasharray = `${len} ${len}`;
      samples = [];
      const N = 360;
      for (let i = 0; i <= N; i++) { const L = (len * i) / N; samples.push([L, flow.getPointAtLength(L).y]); }
      update();
    };

    const update = () => {
      if (!len) return;
      const dr = dag.getBoundingClientRect();
      const lineY = innerHeight * 0.56 - dr.top;
      let L = 0;
      if (lineY >= samples[samples.length - 1][1]) L = len;
      else if (lineY > samples[0][1]) {
        for (let i = 1; i < samples.length; i++) {
          if (samples[i][1] >= lineY) {
            const [l0, y0] = samples[i - 1], [l1, y1] = samples[i];
            L = l0 + (l1 - l0) * ((lineY - y0) / Math.max(1e-6, y1 - y0));
            break;
          }
        }
      }
      flow.style.strokeDashoffset = String(len - L);
      const pt = flow.getPointAtLength(Math.max(0.01, L));
      head.setAttribute('transform', `translate(${pt.x},${pt.y})`);
      head.style.opacity = L > 1 ? '1' : '0';
      let active = -1;
      nodeYs.forEach((y, i) => { const on = lineY >= y - 4; stages[i].classList.toggle('is-active', on || reduce); if (on) active = i; });
      const p = L / len;
      stBar.style.setProperty('--p', p.toFixed(3));
      if (active !== lastActive) {
        lastActive = active;
        status.classList.toggle('is-running', active >= 0 && active < stages.length - 1);
        status.classList.toggle('is-done', active === stages.length - 1);
        if (active < 0) stText.innerHTML = 'idle · scroll to run';
        else if (active === stages.length - 1) stText.innerHTML = '✓ pipeline complete · <b>serving at C3 AI</b>';
        else stText.innerHTML = `running · stage ${active + 1}/${stages.length} · <b>${ops[active]}</b> ${orgs[active]}`;
      }
    };

    if (reduce) stages.forEach((s) => s.classList.add('is-active'));
    layout();
    new ResizeObserver(() => layout()).observe(dag);
    if (document.fonts) document.fonts.ready.then(layout);
    addEventListener('load', layout);
    SITE.onScroll(update);
  }

  /* ═════════ Project stack: scale + dim as cards pile up ═════════ */
  const projs = $$('.proj');
  if (projs.length && !reduce) {
    const cards = projs.map((p) => $('.proj-card', p));
    SITE.onScroll(() => {
      const stacked = innerWidth > 960;
      projs.forEach((p, i) => {
        const card = cards[i], next = projs[i + 1];
        if (!stacked || !next) { card.style.transform = ''; card.style.setProperty('--shade', 0); return; }
        const r = p.getBoundingClientRect(), nr = next.getBoundingClientRect();
        const q = clamp((r.bottom - nr.top) / r.height, 0, 1);
        card.style.transform = `scale(${(1 - q * 0.055).toFixed(4)})`;
        card.style.setProperty('--shade', (q * 0.55).toFixed(3));
      });
    });
    if (fine) {
      $$('.proj-shot').forEach((shot) => {
        const b = $('.browser', shot);
        shot.addEventListener('pointermove', (e) => {
          const r = shot.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
          b.style.setProperty('--ry', `${(x * 10).toFixed(2)}deg`);
          b.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`);
        });
        shot.addEventListener('pointerleave', () => { b.style.removeProperty('--ry'); b.style.removeProperty('--rx'); });
      });
    }
  }

  /* ═════════ State-space viz: a sentence, squeezed into one state ═════════ */
  const ssm = $('#ssm');
  if (ssm) {
    const stream = $('.ssm-stream', ssm), grid = $('.ssm-grid', ssm), verdict = $('.ssm-verdict', ssm);
    const COLS = 10, ROWS = 6, N = COLS * ROWS;
    const cells = [];
    for (let i = 0; i < N; i++) { const c = document.createElement('i'); grid.appendChild(c); cells.push(c); }
    const state = new Array(N).fill(0);
    const sentences = [
      ['we', 'grow', 'when', "we're", 'challenged'],
      ['the', 'bug', 'is', 'usually', 'upstream'],
      ['data', 'systems', 'worth', 'trusting'],
      ['question', 'the', 'constraint', 'first'],
    ];
    const hash = (str, j) => {
      let h = 2166136261 ^ j * 16777619;
      for (let k = 0; k < str.length; k++) { h ^= str.charCodeAt(k); h = Math.imul(h, 16777619); }
      return ((h >>> 0) / 4294967295) * 2 - 1;
    };
    const paint = (pulseIdx) => {
      state.forEach((v, j) => {
        const a = Math.min(1, Math.abs(v));
        const col = v >= 0 ? 'var(--amber)' : 'var(--violet)';
        cells[j].style.backgroundColor = `color-mix(in oklab, ${col} ${Math.round(a * 92)}%, var(--surface-2))`;
        cells[j].style.scale = pulseIdx && Math.abs(v) > 0.55 ? '1.12' : '1';
      });
    };
    let si = 0, running = false, inView = false;
    const loop = async () => {
      if (running) return; running = true;
      while (inView) {
        const words = sentences[si % sentences.length]; si++;
        stream.innerHTML = '';
        const toks = words.map((w) => { const t = document.createElement('span'); t.className = 'tok'; t.textContent = w; stream.appendChild(t); return t; });
        verdict.innerHTML = 'reading token by token…';
        await wait(500);
        for (let k = 0; k < toks.length && inView; k++) {
          const tk = toks[k];
          tk.classList.add('is-cur');
          await wait(380);
          // fly a ghost token into the state grid
          const sr = ssm.getBoundingClientRect(), tr = tk.getBoundingClientRect(), gr = grid.getBoundingClientRect();
          const ghost = tk.cloneNode(true);
          ghost.classList.add('ssm-fly');
          ghost.style.left = tr.left - sr.left + 'px'; ghost.style.top = tr.top - sr.top + 'px';
          ssm.appendChild(ghost);
          const dx = gr.left + gr.width / 2 - (tr.left + tr.width / 2), dy = gr.top + gr.height / 2 - (tr.top + tr.height / 2);
          await ghost.animate([
            { transform: 'translate(0,0) scale(1)', opacity: 1 },
            { transform: `translate(${dx}px,${dy}px) scale(.25)`, opacity: 0 },
          ], { duration: 700, easing: 'cubic-bezier(.76,0,.24,1)' }).finished.catch(() => {});
          ghost.remove();
          for (let j = 0; j < N; j++) state[j] = state[j] * 0.58 + hash(tk.textContent, j) * 0.62;
          paint(true);
          grid.classList.add('pulse'); setTimeout(() => grid.classList.remove('pulse'), 260);
          setTimeout(() => paint(false), 300);
          tk.classList.remove('is-cur'); tk.classList.add('is-eaten');
          // older tokens fade from memory
          toks.forEach((t, m) => {
            if (m > k) return;
            const age = k - m;
            t.style.opacity = String(Math.max(0.16, 1 - age * 0.22));
            t.style.filter = `blur(${Math.min(3, age * 0.7)}px)`;
          });
          await wait(420);
        }
        if (!inView) break;
        verdict.innerHTML = 'frozen h<sub>T</sub> ≟ meaning&nbsp;&nbsp;→&nbsp;&nbsp;<b>not quite.</b>';
        await wait(2400);
        for (let j = 0; j < N; j++) state[j] *= 0.15;
        paint(false);
        await wait(500);
      }
      running = false;
    };
    if (reduce) {
      sentences[0].forEach((w) => { const t = document.createElement('span'); t.className = 'tok'; t.textContent = w; stream.appendChild(t); for (let j = 0; j < N; j++) state[j] = state[j] * 0.58 + hash(w, j) * 0.62; });
      paint(false);
      verdict.innerHTML = 'frozen h<sub>T</sub> ≟ meaning&nbsp;&nbsp;→&nbsp;&nbsp;<b>not quite.</b>';
    } else {
      new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (inView) loop(); }, { threshold: 0.25 }).observe(ssm);
    }
  }

  /* ═════════ Principles accordion ═════════ */
  const prs = $$('.pr');
  prs.forEach((b) => b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') === 'true';
    prs.forEach((o) => o.setAttribute('aria-expanded', 'false'));
    b.setAttribute('aria-expanded', String(!open));
  }));

  /* ═════════ Holographic certs ═════════ */
  if (fine && !reduce) {
    $$('.cert').forEach((c) => {
      c.addEventListener('pointermove', (e) => {
        const r = c.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        c.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
        c.style.setProperty('--ry', `${((x - 0.5) * 14).toFixed(2)}deg`);
        c.style.setProperty('--rx', `${((0.5 - y) * 14).toFixed(2)}deg`);
      });
      c.addEventListener('pointerleave', () => { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
    });
  }
})();
