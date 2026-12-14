/* ════════════════════════════════════════════════════════════
   CORE: shared behaviour for every page
   smooth scroll · theme · nav · cursor · magnetic · reveals
   command palette · copy + confetti · clock · reading toc
════════════════════════════════════════════════════════════ */
(() => {
  const root = document.documentElement;
  const ROOT = root.dataset.root || '';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const EMAIL = 'bwagh3@gmail.com';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const SITE = (window.SITE = { reduce, fine, ROOT, clamp, scrollVel: 0, lenis: null });

  /* ── Frame + scroll bus ─────────────────────────────── */
  const scrollSubs = new Set();
  const frameSubs = new Set();
  SITE.onScroll = (fn) => { scrollSubs.add(fn); fn(window.scrollY); };
  SITE.onFrame = (fn) => frameSubs.add(fn);

  if (!reduce && window.Lenis) {
    SITE.lenis = new window.Lenis({ lerp: 0.095, smoothWheel: true, wheelMultiplier: 1 });
    root.classList.add('has-lenis');
  }

  let lastY = -1, prevY = window.scrollY, lastT = performance.now();
  function frame(t) {
    const dt = Math.min(0.05, (t - lastT) / 1000) || 0.016; lastT = t;
    if (SITE.lenis) SITE.lenis.raf(t);
    const y = window.scrollY;
    SITE.scrollVel = SITE.lenis ? SITE.lenis.velocity : (y - prevY);
    prevY = y;
    if (y !== lastY) { lastY = y; scrollSubs.forEach((fn) => fn(y)); }
    frameSubs.forEach((fn) => fn(t, dt));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  let rz;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => scrollSubs.forEach((fn) => fn(window.scrollY)), 60); });

  SITE.scrollTo = (target, opts = {}) => {
    const off = opts.offset ?? -24;
    if (SITE.lenis) { SITE.lenis.scrollTo(target, { offset: off, duration: opts.duration ?? 1.5, easing: (x) => 1 - Math.pow(1 - x, 4) }); return; }
    if (target === 0) { scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); return; }
    const y = target.getBoundingClientRect().top + window.scrollY + off;
    scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  };

  /* ── Injected UI: progress, cursor, toast, palette ──── */
  const progress = document.createElement('div');
  progress.className = 'progress'; progress.setAttribute('aria-hidden', 'true');
  document.body.prepend(progress);

  const toastEl = document.createElement('div');
  toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite');
  document.body.appendChild(toastEl);
  let toastT;
  SITE.toast = (msg) => {
    toastEl.textContent = msg; toastEl.classList.add('is-show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('is-show'), 2600);
  };

  document.querySelectorAll('.kbd-mod').forEach((k) => { if (!isMac) k.textContent = 'Ctrl '; });

  /* ── Theme ──────────────────────────────────────────── */
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  function applyTheme(t, remember = true) {
    root.setAttribute('data-theme', t);
    if (remember) { try { localStorage.setItem('theme', t); } catch (e) {} }
    if (metaTheme) metaTheme.setAttribute('content', t === 'light' ? '#f6efe4' : '#0e0a13');
    dispatchEvent(new CustomEvent('themechange', { detail: t }));
  }
  if (metaTheme) metaTheme.setAttribute('content', root.getAttribute('data-theme') === 'light' ? '#f6efe4' : '#0e0a13');
  // Follow the system setting until the visitor picks a theme themselves
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => {
    let saved = null;
    try { saved = localStorage.getItem('theme'); } catch (err) {}
    if (!saved) applyTheme(e.matches ? 'light' : 'dark', false);
  });
  SITE.toggleTheme = (ev) => {
    const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    if (!document.startViewTransition || reduce) { applyTheme(next); return; }
    const btn = document.querySelector('[data-theme-toggle]');
    const r = btn ? btn.getBoundingClientRect() : { left: innerWidth / 2, top: 0, width: 0, height: 0 };
    const x = ev && ev.clientX ? ev.clientX : r.left + r.width / 2;
    const y = ev && ev.clientY ? ev.clientY : r.top + r.height / 2;
    const rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('theme-vt');
    const vt = document.startViewTransition(() => applyTheme(next));
    vt.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${rad}px at ${x}px ${y}px)`] },
        { duration: 850, easing: 'cubic-bezier(.76,0,.24,1)', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(() => {});
    vt.finished.finally(() => root.classList.remove('theme-vt'));
  };
  document.querySelectorAll('[data-theme-toggle]').forEach((b) => b.addEventListener('click', SITE.toggleTheme));

  /* ── Nav: hide on scroll, active pill, progress ─────── */
  const nav = document.querySelector('.nav');
  let navLastY = window.scrollY;
  SITE.onScroll((y) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? clamp(y / max, 0, 1) : 0})`;
    if (!nav) return;
    nav.classList.toggle('is-scrolled', y > 30);
    const dy = y - navLastY;
    if (y > 200 && dy > 4 && !root.classList.contains('menu-open')) nav.classList.add('is-hidden');
    else if (dy < -4 || y < 200) nav.classList.remove('is-hidden');
    navLastY = y;
  });

  const pill = document.querySelector('.nav-pill');
  const navLinks = [...document.querySelectorAll('.nav-links a[data-nav]')];
  let activeLink = navLinks.find((a) => a.classList.contains('is-active')) || null;
  function movePill(a) {
    if (!pill) return;
    if (!a) { pill.style.opacity = '0'; return; }
    pill.style.opacity = '1';
    pill.style.left = a.offsetLeft + 'px';
    pill.style.width = a.offsetWidth + 'px';
  }
  if (navLinks.length) {
    const targets = navLinks.map((a) => {
      const id = (a.getAttribute('href') || '').split('#')[1];
      return id ? document.getElementById(id) : null;
    });
    if (targets.some(Boolean)) {
      SITE.onScroll(() => {
        const line = innerHeight * 0.4;
        let found = null;
        targets.forEach((t, i) => {
          if (!t) return;
          const r = t.getBoundingClientRect();
          if (r.top <= line && r.bottom > line) found = navLinks[i];
        });
        if (found !== activeLink) {
          navLinks.forEach((a) => a.classList.toggle('is-active', a === found));
          activeLink = found;
          movePill(found);
        }
      });
    }
    navLinks.forEach((a) => {
      a.addEventListener('mouseenter', () => movePill(a));
    });
    if (activeLink) {
      requestAnimationFrame(() => movePill(activeLink));
      if (document.fonts) document.fonts.ready.then(() => movePill(activeLink));
    }
    document.querySelector('.nav-links').addEventListener('mouseleave', () => movePill(activeLink));
  }

  /* ── Mobile menu ────────────────────────────────────── */
  const burger = document.querySelector('[data-menu-toggle]');
  const menu = document.getElementById('menu');
  function setMenu(open) {
    root.classList.toggle('menu-open', open);
    if (burger) { burger.setAttribute('aria-expanded', String(open)); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); }
    if (menu) menu.toggleAttribute('inert', !open);
    if (SITE.lenis) open ? SITE.lenis.stop() : SITE.lenis.start();
    else document.body.style.overflow = open ? 'hidden' : '';
    if (open && nav) nav.classList.remove('is-hidden');
  }
  if (menu) menu.setAttribute('inert', '');
  if (burger) burger.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  SITE.closeMenu = () => { if (root.classList.contains('menu-open')) setMenu(false); };

  /* ── Same-page anchor scrolling ─────────────────────── */
  const normPath = (p) => p.replace(/index\.html$/, '').replace(/\/$/, '');
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href*="#"]');
    if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey) return;
    const url = new URL(a.getAttribute('href'), location.href);
    if (normPath(url.pathname) !== normPath(location.pathname) || !url.hash) return;
    const target = url.hash === '#top' ? 0 : document.querySelector(url.hash);
    if (target === null) return;
    e.preventDefault();
    SITE.closeMenu();
    setTimeout(() => SITE.scrollTo(target), root.classList.contains('menu-open') ? 350 : 0);
  });

  /* ── Custom cursor ──────────────────────────────────── */
  if (fine && !reduce) {
    root.classList.add('has-cursor');
    const c = document.createElement('div');
    c.className = 'cursor is-out'; c.setAttribute('aria-hidden', 'true');
    c.innerHTML = '<div class="cursor-dot"></div><div class="cursor-ring"><span class="cursor-label"></span></div>';
    document.body.appendChild(c);
    const dot = c.querySelector('.cursor-dot'), ring = c.querySelector('.cursor-ring'), label = c.querySelector('.cursor-label');
    let mx = -100, my = -100, rx = -100, ry = -100;
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate3d(${mx}px,${my}px,0)`;
      c.classList.remove('is-out');
    }, { passive: true });
    document.addEventListener('pointerleave', () => c.classList.add('is-out'));
    document.documentElement.addEventListener('mouseleave', () => c.classList.add('is-out'));
    addEventListener('pointerdown', () => c.classList.add('is-down'));
    addEventListener('pointerup', () => c.classList.remove('is-down'));
    document.addEventListener('pointerover', (e) => {
      const t = e.target.closest('[data-cursor], a, button, .pr, input, label');
      const text = t && t.dataset ? t.dataset.cursor : '';
      label.textContent = text || '';
      c.classList.toggle('has-label', !!text);
      c.classList.toggle('is-hover', !!t && !text);
    });
    SITE.onFrame((t, dt) => {
      const k = 1 - Math.pow(0.0008, dt);
      rx += (mx - rx) * k; ry += (my - ry) * k;
      ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
    });
  }

  /* ── Magnetic elements ──────────────────────────────── */
  if (fine && !reduce) {
    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      const s = parseFloat(el.dataset.magnetic) || 0.3;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.translate = `${(e.clientX - r.left - r.width / 2) * s}px ${(e.clientY - r.top - r.height / 2) * s}px`;
      });
      el.addEventListener('pointerleave', () => { el.style.translate = '0px 0px'; });
    });
  }

  /* ── Split text into masked words ───────────────────── */
  SITE.splitWords = (el) => {
    if (el.dataset.splitDone) return;
    el.dataset.splitDone = '1';
    let i = 0;
    const make = (content) => {
      const w = document.createElement('span'); w.className = 'w';
      const wi = document.createElement('span'); wi.className = 'wi'; wi.style.setProperty('--i', i++);
      if (typeof content === 'string') wi.textContent = content; else wi.appendChild(content);
      w.appendChild(wi); return w;
    };
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((p) => {
            if (!p) return;
            if (/^\s+$/.test(p)) frag.appendChild(document.createTextNode(' '));
            else frag.appendChild(make(p));
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) {
          if (child.hasAttribute('data-atom')) { const w = make(document.createTextNode('')); child.replaceWith(w); w.firstChild.textContent = ''; w.firstChild.appendChild(child); }
          else if (child.tagName !== 'BR') walk(child);
        }
      });
    };
    walk(el);
  };

  /* Split into scroll-scrubbed words (no mask) */
  SITE.scrubWords = (el) => {
    const words = [];
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((p) => {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            const s = document.createElement('span'); s.className = 'sw'; s.textContent = p;
            words.push(s); frag.appendChild(s);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) walk(child);
      });
    };
    walk(el);
    let lit = -1;
    SITE.onScroll(() => {
      const r = el.getBoundingClientRect();
      const start = innerHeight * 0.88, end = innerHeight * 0.42;
      const p = clamp((start - r.top) / (start - end + r.height * 0.75), 0, 1);
      const n = Math.round(p * words.length);
      if (n === lit) return;
      lit = n;
      words.forEach((w, i) => w.classList.toggle('on', i < n));
    });
  };

  document.querySelectorAll('[data-split]').forEach(SITE.splitWords);
  if (!reduce) document.querySelectorAll('[data-scrub]').forEach(SITE.scrubWords);

  /* ── Reveal on view ─────────────────────────────────── */
  document.querySelectorAll('[data-stagger]').forEach((g) => {
    [...g.children].forEach((ch, i) => ch.style.setProperty('--d', `${i * 90}ms`));
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      e.target.dispatchEvent(new CustomEvent('inview'));
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.01 });
  SITE.observe = (el) => io.observe(el);
  document.querySelectorAll('[data-reveal], [data-split], [data-inview], .eyebrow').forEach((el) => io.observe(el));

  /* ── Copy + confetti ────────────────────────────────── */
  function confetti(x, y) {
    if (reduce) return;
    const colors = ['#ffb547', '#ff7657', '#a98bff', '#5eead4', '#f4ede2'];
    for (let i = 0; i < 26; i++) {
      const p = document.createElement('span');
      p.className = 'confetti';
      p.style.background = colors[i % colors.length];
      p.style.left = x + 'px'; p.style.top = y + 'px';
      if (i % 3 === 0) p.style.borderRadius = '50%';
      document.body.appendChild(p);
      const a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 160;
      const dx = Math.cos(a) * v, dy = Math.sin(a) * v - 80;
      p.animate([
        { transform: 'translate(-50%,-50%) rotate(0deg) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 160}px)) rotate(${Math.random() * 720 - 360}deg) scale(.6)`, opacity: 0 }
      ], { duration: 1100 + Math.random() * 600, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => p.remove();
    }
  }
  SITE.copy = async (text, ev) => {
    try {
      await navigator.clipboard.writeText(text);
      SITE.toast('Email copied');
      const x = ev && ev.clientX ? ev.clientX : innerWidth / 2;
      const y = ev && ev.clientY ? ev.clientY : innerHeight / 2;
      confetti(x, y);
    } catch (err) {
      location.href = 'mailto:' + text;
    }
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    e.preventDefault();
    SITE.copy(b.dataset.copy, e);
  });

  /* ── Local clock ────────────────────────────────────── */
  const clocks = document.querySelectorAll('[data-clock]');
  if (clocks.length) {
    const fmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles' });
    const tick = () => clocks.forEach((c) => (c.textContent = fmt.format(new Date()) + ' PT'));
    tick(); setInterval(tick, 20000);
  }

  /* ── Command palette (⌘K) ───────────────────────────── */
  const onHome = !!document.querySelector('.hero');
  const go = (hash) => {
    if (onHome) { const t = document.querySelector(hash); if (t) SITE.scrollTo(t); }
    else location.href = ROOT + 'index.html' + hash;
  };
  const nav2 = (path) => () => (location.href = ROOT + path);
  const ext = (url) => () => window.open(url, '_blank', 'noopener');
  const cmds = [
    { g: 'Sections', i: '01', l: 'About', run: () => go('#about') },
    { g: 'Sections', i: '02', l: 'Experience', k: 'work jobs', run: () => go('#pipeline') },
    { g: 'Sections', i: '03', l: 'Projects', run: () => go('#work') },
    { g: 'Sections', i: '04', l: 'Research', k: 'paper mamba', run: () => go('#research') },
    { g: 'Sections', i: '05', l: 'How I work', k: 'principles', run: () => go('#principles') },
    { g: 'Sections', i: '07', l: 'Education', k: 'certifications', run: () => go('#creds') },
    { g: 'Sections', i: '08', l: 'Contact', run: () => go('#contact') },
    { g: 'Projects', i: '→', l: 'LLMoxie', k: 'observability kafka azure', run: nav2('projects/llmoxie.html') },
    { g: 'Projects', i: '→', l: 'Kyron Medical', k: 'voice agent claude vapi', run: nav2('projects/kyron.html') },
    { g: 'Projects', i: '→', l: 'Catch Up Club', k: 'lectures study agents', run: nav2('projects/catchup.html') },
    { g: 'Projects', i: '→', l: 'Multimodal AI Healthcare', k: 'medical agents', run: nav2('projects/multimodal.html') },
    { g: 'Projects', i: '→', l: 'AI News Agent', k: 'sentiment nlp', run: nav2('projects/news-agent.html') },
    { g: 'Projects', i: '¶', l: 'About me (full story)', k: 'story bio', run: nav2('about.html') },
    { g: 'Actions', i: '⧉', l: 'Copy email address', k: 'mail contact', h: EMAIL, run: () => SITE.copy(EMAIL) },
    { g: 'Actions', i: '◐', l: 'Toggle light / dark', k: 'theme mode', run: () => SITE.toggleTheme() },
    { g: 'Actions', i: '↑', l: 'Back to top', run: () => (onHome ? SITE.scrollTo(0) : scrollTo({ top: 0 })) },
    { g: 'Elsewhere', i: 'in', l: 'LinkedIn', h: '↗', run: ext('https://www.linkedin.com/in/bwaghuw') },
    { g: 'Elsewhere', i: 'gh', l: 'GitHub', h: '↗', run: ext('https://github.com/bhagyashreewagh') },
    { g: 'Elsewhere', i: 'ar', l: 'Paper on arXiv', h: '↗', run: ext('https://arxiv.org/abs/2605.00253') },
  ];
  const pal = document.createElement('div');
  pal.className = 'palette';
  pal.setAttribute('role', 'dialog'); pal.setAttribute('aria-modal', 'true'); pal.setAttribute('aria-label', 'Command menu');
  pal.innerHTML = `
    <div class="palette-box">
      <div class="palette-top">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input class="palette-input" type="text" placeholder="Search sections, projects, links…" aria-label="Search commands" autocomplete="off" spellcheck="false" />
        <kbd>esc</kbd>
      </div>
      <div class="palette-list" role="listbox" data-lenis-prevent></div>
      <div class="palette-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span></div>
    </div>`;
  pal.setAttribute('inert', '');
  document.body.appendChild(pal);
  const input = pal.querySelector('.palette-input');
  const list = pal.querySelector('.palette-list');
  let filtered = cmds, sel = 0, lastFocus = null;

  const fuzzy = (q, s) => { let j = 0; for (const ch of s) if (ch === q[j]) j++; return j === q.length; };
  function render() {
    const q = input.value.trim().toLowerCase();
    filtered = cmds.filter((c) => !q || (c.l + ' ' + (c.k || '') + ' ' + c.g).toLowerCase().includes(q) || fuzzy(q, c.l.toLowerCase()));
    sel = clamp(sel, 0, Math.max(0, filtered.length - 1));
    if (!filtered.length) { list.innerHTML = '<div class="palette-empty">No results</div>'; return; }
    let html = '', g = '';
    filtered.forEach((c, i) => {
      if (c.g !== g) { g = c.g; html += `<div class="palette-group">${g}</div>`; }
      html += `<div class="palette-item" role="option" data-i="${i}" aria-selected="${i === sel}"><span class="pi-ico">${c.i}</span><span>${c.l}</span>${c.h ? `<span class="pi-hint">${c.h}</span>` : ''}</div>`;
    });
    list.innerHTML = html;
  }
  function highlight() {
    list.querySelectorAll('.palette-item').forEach((el) => {
      const on = +el.dataset.i === sel;
      el.setAttribute('aria-selected', String(on));
      if (on) el.scrollIntoView({ block: 'nearest' });
    });
  }
  function openPal() {
    lastFocus = document.activeElement;
    SITE.closeMenu();
    pal.removeAttribute('inert');
    pal.classList.add('is-open');
    input.value = ''; sel = 0; render();
    if (SITE.lenis) SITE.lenis.stop();
    setTimeout(() => input.focus(), 30);
  }
  function closePal() {
    pal.classList.remove('is-open');
    pal.setAttribute('inert', '');
    if (SITE.lenis) SITE.lenis.start();
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  function runSel(i) {
    const c = filtered[i]; if (!c) return;
    closePal();
    setTimeout(() => c.run(), 120);
  }
  SITE.openPalette = openPal;
  input.addEventListener('input', () => { sel = 0; render(); });
  pal.addEventListener('click', (e) => {
    const it = e.target.closest('.palette-item');
    if (it) runSel(+it.dataset.i);
    else if (!e.target.closest('.palette-box')) closePal();
  });
  pal.addEventListener('mousemove', (e) => {
    const it = e.target.closest('.palette-item');
    if (it && +it.dataset.i !== sel) { sel = +it.dataset.i; highlight(); }
  });
  document.addEventListener('keydown', (e) => {
    const open = pal.classList.contains('is-open');
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open ? closePal() : openPal(); return; }
    if (!open && e.key === '/' && !/input|textarea/i.test(document.activeElement.tagName)) { e.preventDefault(); openPal(); return; }
    if (!open) { if (e.key === 'Escape') SITE.closeMenu(); return; }
    if (e.key === 'Escape') { e.preventDefault(); closePal(); }
    else if (e.key === 'ArrowDown' || (e.key === 'Tab' && !e.shiftKey)) { e.preventDefault(); sel = (sel + 1) % Math.max(1, filtered.length); highlight(); }
    else if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) { e.preventDefault(); sel = (sel - 1 + filtered.length) % Math.max(1, filtered.length); highlight(); }
    else if (e.key === 'Enter') { e.preventDefault(); runSel(sel); }
  });
  document.querySelectorAll('[data-palette-open]').forEach((b) => b.addEventListener('click', openPal));

  /* ── Article pages: TOC + active section ────────────── */
  const prose = document.querySelector('.prose');
  const toc = document.querySelector('.toc');
  if (prose && toc) {
    const labels = [...prose.querySelectorAll('.section-label')];
    const links = labels.map((lab, i) => {
      const id = 's-' + (lab.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || i);
      lab.id = id;
      const a = document.createElement('a');
      a.href = '#' + id; a.textContent = lab.textContent;
      const li = document.createElement('li'); li.appendChild(a); toc.appendChild(li);
      return a;
    });
    SITE.onScroll(() => {
      let cur = 0;
      labels.forEach((lab, i) => { if (lab.getBoundingClientRect().top < innerHeight * 0.35) cur = i; });
      links.forEach((a, i) => a.classList.toggle('is-active', i === cur));
    });
  }

  /* ── Hello, fellow engineer ─────────────────────────── */
  console.log('%c hi there 👋 ', 'font:600 14px/2.2 ui-sans-serif,system-ui;background:linear-gradient(90deg,#ffb547,#ff7657,#a98bff);color:#140d1a;border-radius:8px;padding:2px 12px');
  console.log('%cLooking at the source? It\'s plain HTML, CSS and JavaScript, no framework.\nSay hi → ' + EMAIL, 'font:12px/1.7 ui-monospace,monospace;color:#958ba1');
})();
