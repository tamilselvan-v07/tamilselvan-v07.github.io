(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     0. Always Reset Scroll to Top on Page Refresh
     ------------------------------------------------------------------------ */
  function initScrollTopOnRefresh() {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    const scrollToTop = () => {
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      } catch (_) {
        window.scrollTo(0, 0);
      }
    };

    if (window.location.hash && typeof window.history.replaceState === 'function') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    scrollToTop();

    window.addEventListener('load', scrollToTop);
    window.addEventListener('pageshow', scrollToTop);
    window.addEventListener('beforeunload', scrollToTop);
  }

  initScrollTopOnRefresh();

  const prefersReducedMotion = () =>
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------------
     0B. 7-Second Intro Loading Screen (1% -> 100%)
     ------------------------------------------------------------------------ */
  function initIntroLoader() {
    const loader = document.getElementById('intro-loader');
    const pctEl = document.getElementById('intro-pct');
    const pctLine = document.getElementById('intro-pct-line');
    const segsWrap = document.getElementById('intro-segments');
    if (!loader || !pctEl || !segsWrap) return;

    const totalSegs = 16;
    const segColors = [];
    for (let i = 0; i < totalSegs; i++) {
      const t = i / (totalSegs - 1);
      // Smoothly transition from cyan (#0EA5E9) -> emerald/green (#22C55E)
      const r = Math.round(14 + (34 - 14) * t);
      const g = Math.round(165 + (197 - 165) * t);
      const b = Math.round(233 + (94 - 233) * t);
      segColors.push({
        solid: `rgb(${r}, ${g}, ${b})`,
        glow: `rgba(${r}, ${g}, ${b}, 0.55)`,
      });
    }

    segsWrap.innerHTML = segColors
      .map(
        (c) =>
          `<span class="intro-seg" style="--seg-color:${c.solid};--seg-glow:${c.glow};"></span>`
      )
      .join('');

    const segEls = Array.from(segsWrap.children);

    const finish = () => {
      loader.classList.add('is-done');
      document.body.classList.remove('is-loading');
      window.setTimeout(() => {
        loader.style.display = 'none';
      }, 700);
    };

    if (prefersReducedMotion()) {
      pctEl.textContent = '100%';
      if (pctLine) pctLine.style.transform = 'scaleX(1)';
      segEls.forEach((el) => el.classList.add('is-on'));
      window.setTimeout(finish, 200);
      return;
    }

    const durationMs = 7000;
    const start = performance.now();

    function step(now) {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / durationMs);
      const pct = Math.max(1, Math.min(100, Math.round(1 + ratio * 99)));
      pctEl.textContent = pct + '%';
      if (pctLine) {
        pctLine.style.transform = `scaleX(${Math.max(0.05, ratio).toFixed(3)})`;
      }

      const activeCount = Math.round(ratio * totalSegs);
      for (let i = 0; i < totalSegs; i++) {
        segEls[i].classList.toggle('is-on', i < activeCount);
      }

      if (ratio < 1) {
        window.requestAnimationFrame(step);
      } else {
        window.setTimeout(finish, 250);
      }
    }

    window.requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------------------
     1. Spark & Lightning Cursor Trail
     ------------------------------------------------------------------------ */
  function initSparkCursor() {
    const canvas = document.getElementById('spark-cursor');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const finePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    if (!finePointer || prefersReducedMotion()) {
      canvas.style.display = 'none';
      return;
    }

    const NP = 160;
    const NB = 24;
    const TRAIL = 14;
    const WHITE_RGB = '255,255,255';
    const SKY_RGB = '56,189,248';
    const DEEP_RGB = '14,165,233';
    const customPointer = document.getElementById('custom-pointer');
    const pointerSeq = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1];
    let pointerStep = 0;

    if (customPointer) {
      window.setInterval(function () {
        if (!customPointer.classList.contains('is-visible')) return;
        pointerStep = (pointerStep + 1) % pointerSeq.length;
        const frameIdx = pointerSeq[pointerStep];
        customPointer.style.backgroundPosition = `${-frameIdx * 36}px 0px`;
      }, 65);
    }

    const parts = Array.from({ length: NP }, () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      max: 1,
      size: 1,
      hot: false,
    }));

    const bolts = Array.from({ length: NB }, () => ({
      pts: [],
      life: 0,
      max: 1,
      width: 1,
      bright: false,
    }));

    const trail = [];
    let pi = 0;
    let bi = 0;
    let mx = -9999;
    let my = -9999;
    let lx = -9999;
    let ly = -9999;
    let energy = 0;
    let glow = 0;
    let running = false;
    let last = 0;
    let dpr = 1;

    function fillZigzag(x, y, ang, len, out) {
      out.length = 0;
      const segments = 4 + Math.floor(Math.random() * 4);
      let px = x;
      let py = y;
      out.push(px, py);
      for (let i = 1; i <= segments; i++) {
        const a = ang + (Math.random() - 0.5) * 1.1;
        const step = len / segments;
        px += Math.cos(a) * step;
        py += Math.sin(a) * step;
        out.push(px, py);
      }
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
    }
    resize();

    function emitSpark(x, y, dx, dy, e) {
      const p = parts[pi];
      pi = (pi + 1) % NP;
      const a = Math.atan2(dy, dx) + Math.PI + (Math.random() - 0.5) * 2.6;
      const v = 0.05 + Math.random() * 0.25 * (0.5 + e);
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * v + dx * 0.02;
      p.vy = Math.sin(a) * v + dy * 0.02;
      p.max = p.life = 250 + Math.random() * 400;
      p.size = 0.6 + Math.random() * 1.6;
      p.hot = Math.random() < 0.15;
    }

    function emitBolt(x, y, e, big) {
      const b = bolts[bi];
      bi = (bi + 1) % NB;
      fillZigzag(
        x,
        y,
        Math.random() * Math.PI * 2,
        (10 + Math.random() * 28) * (big ? 1.8 : 1) * (0.6 + e * 0.6),
        b.pts
      );
      b.max = b.life = big ? 160 : 70 + Math.random() * 80;
      b.width = big ? 1.6 : 0.6 + Math.random() * 0.8;
      b.bright = big;
    }

    function frame(now) {
      const dt = Math.min(48, Math.max(0, now - last));
      last = now;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);
      ctx.globalCompositeOperation = 'lighter';

      let live = false;

      glow *= Math.pow(0.992, dt);
      if (glow > 0.02) {
        live = true;
        const g = ctx.createRadialGradient(mx, my, 0, mx, my, 70);
        g.addColorStop(0, `rgba(56, 189, 248, ${0.14 * glow})`);
        g.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(mx - 70, my - 70, 140, 140);
      }

      while (trail.length > 0 && now - trail[0].t > 220) {
        trail.shift();
      }
      if (trail.length > 1) {
        live = true;
        ctx.lineCap = 'round';
        for (let i = 1; i < trail.length; i++) {
          const r = 1 - (now - trail[i].t) / 220;
          ctx.strokeStyle = `rgba(${DEEP_RGB}, ${r * 0.6})`;
          ctx.lineWidth = 3 * r;
          ctx.beginPath();
          ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
          ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();

          ctx.strokeStyle = `rgba(${SKY_RGB}, ${r * 0.5})`;
          ctx.lineWidth = 0.8 * r;
          ctx.stroke();
        }
      }

      for (let i = 0; i < bolts.length; i++) {
        const b = bolts[i];
        if (b.life <= 0) continue;
        b.life -= dt;
        live = true;
        const r = Math.max(0, b.life / b.max) * (Math.random() < 0.25 ? 0.4 : 1);
        ctx.beginPath();
        ctx.moveTo(b.pts[0], b.pts[1]);
        for (let j = 2; j < b.pts.length; j += 2) {
          ctx.lineTo(b.pts[j], b.pts[j + 1]);
        }
        ctx.shadowBlur = b.bright ? 14 : 8;
        ctx.shadowColor = 'rgba(56, 189, 248, 0.45)';
        ctx.strokeStyle = `rgba(${SKY_RGB}, ${r * 0.85})`;
        ctx.lineWidth = b.width * 2;
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = `rgba(${WHITE_RGB}, ${r * (b.bright ? 0.8 : 0.45)})`;
        ctx.lineWidth = b.width * 0.5;
        ctx.stroke();
      }

      const damp = Math.pow(0.985, dt / 16.7);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        live = true;
        const r = Math.max(0, p.life / p.max);
        const ox = p.x;
        const oy = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= damp;
        p.vy *= damp;

        ctx.strokeStyle = `rgba(${p.hot ? WHITE_RGB : SKY_RGB}, ${r * 0.9})`;
        ctx.lineWidth = p.size * r;
        ctx.beginPath();
        ctx.moveTo(ox - p.vx * 18, oy - p.vy * 18);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      energy *= Math.pow(0.95, dt / 16);
      if (live) {
        window.requestAnimationFrame(frame);
      } else {
        running = false;
        ctx.clearRect(0, 0, vw, vh);
      }
    }

    function ensureRunning(now) {
      if (!running) {
        running = true;
        last = now;
        window.requestAnimationFrame(frame);
      }
    }

    window.addEventListener('resize', resize, { passive: true });

    window.addEventListener(
      'pointermove',
      function (e) {
        if (e.pointerType !== 'mouse') return;
        mx = e.clientX;
        my = e.clientY;
        if (customPointer) {
          customPointer.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
          customPointer.classList.add('is-visible');
        }
        if (lx < -999) {
          lx = mx;
          ly = my;
        }
        const dx = mx - lx;
        const dy = my - ly;
        const d = Math.hypot(dx, dy);
        energy = Math.min(1.5, energy * 0.6 + d / 40);

        const now = performance.now();
        trail.push({ x: mx, y: my, t: now });
        if (trail.length > TRAIL) trail.shift();

        const count = Math.min(8, Math.floor(d / 6) + (Math.random() < 0.4 ? 1 : 0));
        for (let i = 0; i < count; i++) {
          const f = Math.random();
          emitSpark(lx + dx * f, ly + dy * f, dx, dy, energy);
        }
        if (Math.random() < 0.15 + energy * 0.4) emitBolt(mx, my, energy, false);
        if (d > 45 && Math.random() < 0.25) emitBolt(mx, my, energy, true);

        glow = Math.min(1, glow + d / 120);
        lx = mx;
        ly = my;
        ensureRunning(now);
      },
      { passive: true }
    );

    window.addEventListener(
      'pointerdown',
      function (e) {
        if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        const ripple = document.createElement('div');
        ripple.className = 'pf-ripple';
        ripple.style.left = e.clientX + 'px';
        ripple.style.top = e.clientY + 'px';
        document.body.appendChild(ripple);
        const cleanup = () => ripple.remove();
        ripple.addEventListener('animationend', cleanup, { once: true });
        window.setTimeout(cleanup, 650);
      },
      { passive: true }
    );

    document.addEventListener('mouseleave', function () {
      if (customPointer) customPointer.classList.remove('is-visible');
    });
  }

  /* ------------------------------------------------------------------------
     2. Hanging Portrait Frame Modal (Open/Close + Pendulum + SVG Strings)
     ------------------------------------------------------------------------ */
  function initHangingFrame() {
    const modal = document.getElementById('photo-modal');
    const trigger = document.getElementById('photo-trigger');
    const closeBtn = document.getElementById('photo-modal-close');
    const sw = document.getElementById('hangSwing');
    const frame = document.getElementById('hangFrame');
    const svg = document.getElementById('hangStrings');
    const L = document.getElementById('strL');
    const R = document.getElementById('strR');
    const glare = document.getElementById('hangGlare');
    if (!sw || !frame || !svg || !L || !R) return;

    function updateStrings() {
      const w = sw.offsetWidth || 320;
      const h = svg.getBoundingClientRect().height || 86;
      const fw = frame.offsetWidth || 304;
      const fl = (w - fw) / 2;
      if (w <= 0 || h <= 0) return;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

      const pairs = [
        [L, fl + fw * 0.14],
        [R, fl + fw * 0.86],
      ];
      for (let i = 0; i < pairs.length; i++) {
        const line = pairs[i][0];
        const x2 = pairs[i][1];
        line.setAttribute('x1', String(w / 2));
        line.setAttribute('y1', '0');
        line.setAttribute('x2', String(x2));
        line.setAttribute('y2', String(Math.max(1, h - 2)));
      }
    }

    function openPhotoModal() {
      if (!modal) return;
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      document.body.style.overflow = 'hidden';
      window.requestAnimationFrame(updateStrings);
    }

    function closePhotoModal() {
      if (!modal) return;
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      document.body.style.overflow = '';
    }

    if (trigger) trigger.addEventListener('click', openPhotoModal);
    if (closeBtn) closeBtn.addEventListener('click', closePhotoModal);
    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closePhotoModal();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal && !modal.classList.contains('hidden')) {
        closePhotoModal();
      }
    });

    updateStrings();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateStrings);
      ro.observe(sw);
      ro.observe(frame);
    }
    window.addEventListener('resize', updateStrings, { passive: true });

    if (prefersReducedMotion()) return;

    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    let a = 0;
    let v = 0;
    let ry = 0;
    let rv = 0;
    let drag = false;
    let startX = 0;
    let startA = 0;
    let lastSY = window.scrollY;
    let visible = true;

    sw.addEventListener(
      'pointerdown',
      function (e) {
        drag = true;
        startX = e.clientX;
        startA = a;
        if (sw.setPointerCapture) {
          try {
            sw.setPointerCapture(e.pointerId);
          } catch (_) { }
        }
        sw.classList.add('grab');
      },
      { passive: true }
    );

    sw.addEventListener(
      'pointermove',
      function (e) {
        if (drag) {
          const dx = e.clientX - startX;
          const na = clamp(startA + dx * 0.16, -34, 34);
          v = na - a;
          a = na;
        } else {
          v += clamp(e.movementX || 0, -40, 40) * 0.02;
          rv = clamp(rv + clamp(e.movementY || 0, -40, 40) * 0.02, -3, 3);
        }
      },
      { passive: true }
    );

    const endDrag = () => {
      drag = false;
      sw.classList.remove('grab');
    };
    sw.addEventListener('pointerup', endDrag, { passive: true });
    sw.addEventListener('pointercancel', endDrag, { passive: true });

    if (typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        (entries) => {
          visible = entries[0] ? entries[0].isIntersecting : true;
        },
        { rootMargin: '120px' }
      );
      io.observe(sw);
    }

    function tick(t) {
      window.requestAnimationFrame(tick);
      const ds = window.scrollY - lastSY;
      lastSY = window.scrollY;
      if (!visible) return;

      if (!drag) {
        v += -a * 0.012;
        v *= 0.985;
        v += clamp(ds, -60, 60) * 0.004;
        v = clamp(v, -2.5, 2.5);
        a = clamp(a + v, -28, 28);
      }
      rv += -ry * 0.03;
      rv *= 0.93;
      ry += rv;
      const idle = Math.sin(t / 1600) * 1.2;

      sw.style.transform =
        `rotateZ(${(a + idle).toFixed(3)}deg) ` +
        `rotateY(${(a * 0.6).toFixed(3)}deg) ` +
        `rotateX(${ry.toFixed(3)}deg)`;

      if (glare) {
        glare.style.transform = `translateX(${(-a * 3).toFixed(3)}%)`;
      }
    }

    window.requestAnimationFrame(tick);
  }

  /* ------------------------------------------------------------------------
     3. Infinite Dual-Row Tech Arsenal Marquee
     ------------------------------------------------------------------------ */
  function initToolkitMarquee() {
    const row1El = document.getElementById('marquee-row-1');
    const row2El = document.getElementById('marquee-row-2');
    const sectionEl = document.getElementById('tech-arsenal');
    const toggleBtn = document.getElementById('marquee-toggle');
    if (!row1El || !row2El) return;

    const items = [
      { name: 'PyTorch', abbr: 'PT', color: '#ff6e54', bg: '#2c110d' },
      { name: 'OpenCV', abbr: 'CV', color: '#78d4ff', bg: '#0c2130' },
      { name: 'Scikit-learn', abbr: 'SK', color: '#ffb86c', bg: '#2c1c0b' },
      { name: 'Python', abbr: 'PY', color: '#74b9ff', bg: '#0d1e33' },
      { name: 'Java', abbr: 'JV', color: '#ff857a', bg: '#2a1212' },
      { name: 'Spring Boot', abbr: 'SB', color: '#7ee787', bg: '#0d2614' },
      { name: 'Flask API', abbr: 'FL', color: '#e5e7eb', bg: '#1b1d24' },
      { name: 'MySQL / SQL', abbr: 'SQL', color: '#6ec1ff', bg: '#0b1e33' },
      { name: 'React', abbr: 'RE', color: '#61dafb', bg: '#0b222c' },
      { name: 'TypeScript', abbr: 'TS', color: '#60a5fa', bg: '#0d1d3a' },
      { name: 'JavaScript', abbr: 'JS', color: '#fde047', bg: '#27230a' },
      { name: 'PHP', abbr: 'PHP', color: '#a5b4fc', bg: '#171936' },
      { name: 'ESP32', abbr: 'IOT', color: '#ff5c72', bg: '#2c0d16' },
      { name: 'Leaflet.js', abbr: 'LF', color: '#86efac', bg: '#0f2718' },
      { name: 'Three.js', abbr: '3D', color: '#f3f4f6', bg: '#1f1924' },
      { name: 'Git & GitHub', abbr: 'GIT', color: '#fca5a5', bg: '#291114' },
    ];

    const half = Math.ceil(items.length / 2);
    const row1 = items.slice(0, half);
    const row2 = items.slice(half);

    const renderRow = (list) => {
      const doubled = prefersReducedMotion() ? list : list.concat(list);
      return doubled
        .map(
          (item) => `
        <div class="tool">
          <span class="ic" style="background:${item.bg};color:${item.color};box-shadow:inset 0 0 0 1.5px ${item.color}55;">
            ${item.abbr}
          </span>
          <span>${item.name}</span>
        </div>`
        )
        .join('');
    };

    row1El.innerHTML = renderRow(row1);
    row2El.innerHTML = renderRow(row2);

    if (toggleBtn && sectionEl) {
      toggleBtn.addEventListener('click', function () {
        const paused = sectionEl.classList.toggle('is-paused');
        toggleBtn.textContent = paused ? 'Resume' : 'Pause';
        toggleBtn.setAttribute('aria-pressed', String(paused));
      });
    }
  }

  function initAll() {
    initIntroLoader();
    initSparkCursor();
    initHangingFrame();
    initToolkitMarquee();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
