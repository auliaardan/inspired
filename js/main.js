(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* One animation loop. Each toy only runs while it is on screen. */
  const toys = [];
  let last = 0;
  function frame(t) {
    const dt = Math.min((t - last) / 1000, 1 / 30);
    last = t;
    for (const toy of toys) if (toy.on) toy.step(dt, t);
    requestAnimationFrame(frame);
  }
  function addToy(el, step) {
    const toy = { on: false, step };
    new IntersectionObserver(([e]) => { toy.on = e.isIntersecting; }, { rootMargin: '80px' }).observe(el);
    toys.push(toy);
  }

  /* A damped spring: s.x chases s.to */
  const spring = (k, d, x = 0) => ({
    x, v: 0, to: x,
    step(dt) { this.v += ((this.to - this.x) * k - this.v * d) * dt; this.x += this.v * dt; return this.x; }
  });

  /* Pointer dragging that remembers how fast you let go. */
  function draggable(el, { start, move, end }) {
    let id = null, px, py, vx, vy, t;
    el.addEventListener('pointerdown', e => {
      if (e.button || id !== null) return;
      id = e.pointerId; px = e.clientX; py = e.clientY; vx = vy = 0; t = e.timeStamp;
      el.setPointerCapture(id); el.classList.add('held');
      start && start(e);
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - px, dy = e.clientY - py, dt = Math.max(e.timeStamp - t, 1) / 1000;
      vx = vx * .6 + dx / dt * .4; vy = vy * .6 + dy / dt * .4;
      px = e.clientX; py = e.clientY; t = e.timeStamp;
      move(dx, dy, e);
    });
    const stop = e => {
      if (e.pointerId !== id) return;
      id = null; el.classList.remove('held');
      const stale = e.timeStamp - t > 90;
      end && end(stale ? 0 : clamp(vx, -3500, 3500), stale ? 0 : clamp(vy, -3500, 3500), e);
    };
    el.addEventListener('pointerup', stop);
    el.addEventListener('pointercancel', stop);
  }

  addEventListener('scroll', () => {
    document.documentElement.classList.toggle('scrolled', scrollY > innerHeight * .7);
  }, { passive: true });

  /* The address is put together here so scrapers don't find it in the page. */
  const mail = $('#mail');
  mail.href = 'mailto:' + ['auliarahmanardan', 'gmail.com'].join('@');
  mail.hidden = false;

  /* ---------- Name: letters you can throw ---------- */
  if (!calm) {
    const hero = $('.hero');
    let box, homes;
    const L = $$('#letters span').map((el, i) => ({ el, x: 0, y: -innerHeight * (.8 + i * .22), vx: 0, vy: 0, r: (i % 2 ? 1 : -1) * 14, vr: 0, held: false, landed: false }));
    const measure = () => {
      box = { w: hero.clientWidth, h: hero.clientHeight };
      const top = hero.getBoundingClientRect().top;
      homes = L.map(l => {
        const old = l.el.style.transform; l.el.style.transform = 'none';
        const b = l.el.getBoundingClientRect(); l.el.style.transform = old;
        return { l: b.left, r: b.right, t: b.top - top, b: b.bottom - top };
      });
    };
    measure();
    addEventListener('resize', measure);
    document.fonts && document.fonts.ready.then(measure);
    $('#hint').hidden = false;

    for (const l of L) draggable(l.el, {
      start() { l.held = true; l.landed = true; l.vx = l.vy = 0; },
      move(dx, dy) { l.x += dx; l.y += dy; l.r = clamp(l.r + dx * .12, -28, 28); },
      end(vx, vy) { l.held = false; l.vx = vx; l.vy = vy; l.vr = vx * .12; if (Math.hypot(vx, vy) < 120) l.vy = -700; }
    });

    addToy(hero, dt => {
      L.forEach((l, i) => {
        const h = homes[i];
        if (!l.held) {
          if (!l.landed) {
            /* first drop: gravity and a few bounces on the baseline */
            l.vy += 4200 * dt; l.y += l.vy * dt;
            if (l.y > 0) { l.y = 0; l.vy *= -.46; l.r *= .4; if (Math.abs(l.vy) < 90) l.landed = true; }
          } else {
            l.vx += (-l.x * 38 - l.vx * 2.4) * dt;
            l.vy += (-l.y * 38 - l.vy * 2.4) * dt;
            l.x += l.vx * dt; l.y += l.vy * dt;
            if (h.l + l.x < 0 && l.vx < 0) { l.x = -h.l; l.vx *= -.75; l.vr += 90; }
            if (h.r + l.x > box.w && l.vx > 0) { l.x = box.w - h.r; l.vx *= -.75; l.vr -= 90; }
            if (h.t + l.y < 0 && l.vy < 0) { l.y = -h.t; l.vy *= -.75; }
            if (h.b + l.y > box.h && l.vy > 0) { l.y = box.h - h.b; l.vy *= -.75; }
          }
          l.vr += (-l.r * 60 - l.vr * 3.5) * dt; l.r += l.vr * dt;
        }
        const s = l.held ? 0 : clamp(Math.abs(l.vy) / 9000, 0, .16);
        l.el.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) rotate(${l.r.toFixed(2)}deg) scale(${1 - s},${1 + s})`;
      });
    });
  }

  /* ---------- Portrait: poke it ---------- */
  const portrait = $('#portrait');
  if (calm) portrait.tabIndex = -1;
  else {
    let y = 0, v = 0; const sq = spring(420, 11);
    portrait.addEventListener('click', () => { v = -1150; sq.v = 5; });
    addToy(portrait, dt => {
      if (y < 0 || v < 0) {
        v += 3600 * dt; y += v * dt;
        if (y >= 0) { y = 0; sq.v = -v / 190; v = Math.abs(v) > 160 ? -v * .56 : 0; }
      }
      const s = clamp(sq.step(dt), -.22, .22);
      portrait.style.transformOrigin = '50% 100%';
      portrait.style.transform = `translateY(${y.toFixed(1)}px) scale(${1 - s},${1 + s})`;
    });
  }

  /* ---------- Headings: letters hop near the pointer ---------- */
  if (!calm) $$('.jump').forEach(h => {
    const text = h.textContent, C = [];
    const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = text;
    const vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true');
    text.split(' ').forEach((word, i) => {
      if (i) vis.append(' ');
      const w = document.createElement('span'); w.className = 'w';
      for (const ch of word) {
        const c = document.createElement('span'); c.className = 'c'; c.textContent = ch;
        w.append(c); C.push({ el: c, s: spring(240, 9) });
      }
      vis.append(w);
    });
    h.replaceChildren(sr, vis);
    let first = true;
    new IntersectionObserver(([e], o) => {
      if (!e.isIntersecting) return;
      o.disconnect();
      C.forEach((c, i) => setTimeout(() => { c.s.v = 7; }, i * 28));
    }, { threshold: .6 }).observe(h);
    h.addEventListener('pointermove', e => {
      for (const c of C) {
        const b = c.el.getBoundingClientRect();
        const d = Math.hypot(e.clientX - (b.left + b.right) / 2, (e.clientY - (b.top + b.bottom) / 2) * .6);
        c.s.to = Math.max(0, 1 - d / 130);
      }
    });
    h.addEventListener('pointerleave', () => C.forEach(c => { c.s.to = 0; }));
    addToy(h, dt => {
      for (const c of C) {
        if (!first && !c.s.to && Math.abs(c.s.x) < .001 && Math.abs(c.s.v) < .01) continue;
        const x = c.s.step(dt);
        c.el.style.transform = `translateY(${(-x * 9).toFixed(2)}%) scaleY(${(1 + x * .24).toFixed(3)})`;
      }
      first = false;
    });
  });

  /* ---------- Keep the beat ---------- */
  {
    const press = $('#press'), label = $('#press-label'), bpmEl = $('#bpm'), verdict = $('#verdict'), count = $('#count'), dot = $('#dot');
    const canvas = $('#strip'), ctx = canvas.getContext('2d');
    const size = spring(520, 13, 1), needle = spring(110, 10);
    const GOAL = 30, SPEED = 190;
    let taps = [], beats = [], done = false, doneAt = 0, W = 0, H = 0;

    const rate = list => list.length < 2 ? 0 : 60000 / ((list[list.length - 1] - list[0]) / (list.length - 1));
    const say = s => { if (verdict.textContent !== s) verdict.textContent = s; };

    function hit() {
      const now = performance.now();
      if (done && now - doneAt < 900) return;
      if (done || (taps.length && now - taps[taps.length - 1] > 3000)) { taps = []; done = false; label.textContent = 'Press'; }
      taps.push(now); beats.push(now);
      if (calm) drawStrip(now);
      size.v = -5.5;
      count.textContent = taps.length;
      const r = Math.round(rate(taps.slice(-6)));
      if (r) { bpmEl.textContent = r; needle.to = clamp(r - 60, 0, 100); }
      if (taps.length >= GOAL) {
        const avg = Math.round(rate(taps));
        done = true; doneAt = now; bpmEl.textContent = avg; needle.to = clamp(avg - 60, 0, 100);
        label.textContent = 'Again';
        say(avg < 100 ? `You averaged ${avg}. A bit slow.` : avg > 120 ? `You averaged ${avg}. A bit fast.` : `You averaged ${avg}. That’s the right tempo.`);
      } else if (taps.length > 3) say(r < 100 ? 'Faster' : r > 120 ? 'Slower' : 'Hold it there');
      else say('Keep going');
      if (calm) dot.style.left = needle.to + '%';
    }
    press.addEventListener('pointerdown', e => { if (!e.button) hit(); });
    press.addEventListener('keydown', e => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) hit(); });
    /* assistive tech fires a click with no pointer or key behind it */
    press.addEventListener('click', e => { if (e.detail === 0 && !taps.some(t => performance.now() - t < 400)) hit(); });

    function fit() {
      const d = Math.min(devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
      if (calm) drawStrip(performance.now());
    }
    addEventListener('resize', fit);

    /* P, Q, R, S and T waves, x in seconds from the R peak */
    const bump = (x, m, w, a) => a * Math.exp(-((x - m) ** 2) / (2 * w * w));
    const wave = x => bump(x, -.14, .022, .1) + bump(x, -.032, .008, -.13) + bump(x, 0, .011, 1) + bump(x, .034, .01, -.28) + bump(x, .2, .036, .2);

    function drawStrip(now) {
      ctx.clearRect(0, 0, W, H);
      const span = W / SPEED, headX = W * .84;
      beats = beats.filter(b => now - b < (span + 1) * 1000);
      ctx.beginPath();
      for (let x = 0; x <= headX; x += 1.5) {
        const t = now / 1000 - (headX - x) / SPEED - .22;
        let y = 0;
        for (const b of beats) { const dx = t - b / 1000; if (dx > -.25 && dx < .4) y += wave(dx); }
        const py = H * .7 - clamp(y, -.35, 1.05) * H * .56;
        x ? ctx.lineTo(x, py) : ctx.moveTo(x, py);
      }
      ctx.strokeStyle = '#e6c4d3'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    }

    fit();
    if (!calm) addToy($('.beat'), (dt, t) => {
      const s = clamp(size.step(dt), .7, 1.3);
      press.style.transform = `scale(${(2 - s).toFixed(3)},${s.toFixed(3)})`;
      dot.style.left = needle.step(dt).toFixed(2) + '%';
      drawStrip(performance.now());
    });
  }

  /* ---------- Skills box (Matter.js, loaded when you get near it) ---------- */
  const pit = $('#pit');
  if (!calm) pit.classList.add('ready');
  if (!calm) new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return;
    o.disconnect();
    const s = document.createElement('script');
    s.src = 'js/vendor/matter.min.js'; s.onload = startPit; document.head.append(s);
  }, { rootMargin: '100px' }).observe(pit);

  function startPit() {
    const { Engine, Bodies, Body, Composite, Constraint } = window.Matter;
    const engine = Engine.create({ enableSleeping: false }); engine.gravity.y = 1.15;
    pit.classList.add('live');
    let W, H, walls = [];
    const build = () => {
      W = pit.clientWidth; H = pit.clientHeight;
      Composite.remove(engine.world, walls);
      const o = { isStatic: true, restitution: .5 };
      walls = [Bodies.rectangle(W / 2, H + 100, W + 800, 200, o), Bodies.rectangle(-100, H / 2 - 2000, 200, H + 5000, o), Bodies.rectangle(W + 100, H / 2 - 2000, 200, H + 5000, o)];
      Composite.add(engine.world, walls);
    };
    build();
    const pills = $$('li', pit).map((el, i) => {
      const w = el.offsetWidth, h = el.offsetHeight;
      const x = w / 2 + 8 + Math.random() * Math.max(W - w - 16, 0);
      const body = Bodies.rectangle(x, -60 - i * h * 1.15, w, h, { chamfer: { radius: h / 2 - .5 }, restitution: .52, friction: .15, frictionAir: .008, angle: (Math.random() - .5) * .7 });
      return { el, body, w, h };
    });
    Composite.add(engine.world, pills.map(p => p.body));

    const local = e => { const b = pit.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    for (const p of pills) {
      let grip = null, moved = 0;
      draggable(p.el, {
        start(e) {
          const at = local(e); moved = 0;
          grip = Constraint.create({ pointA: at, bodyB: p.body, pointB: { x: at.x - p.body.position.x, y: at.y - p.body.position.y }, stiffness: .12, damping: .08, length: 0 });
          Composite.add(engine.world, grip);
        },
        move(dx, dy, e) { moved += Math.abs(dx) + Math.abs(dy); const at = local(e); grip.pointA = { x: clamp(at.x, 0, W), y: clamp(at.y, 0, H) }; },
        end(vx, vy, e) {
          Composite.remove(engine.world, grip); grip = null;
          if (moved < 6 && e.type === 'pointerup') { Body.setVelocity(p.body, { x: (Math.random() - .5) * 8, y: -15 }); Body.setAngularVelocity(p.body, (Math.random() - .5) * .25); }
        }
      });
    }
    const shake = $('#shake'); shake.hidden = false;
    shake.addEventListener('click', () => pills.forEach(p => {
      Body.setVelocity(p.body, { x: (Math.random() - .5) * 22, y: -10 - Math.random() * 15 });
      Body.setAngularVelocity(p.body, (Math.random() - .5) * .3);
    }));

    addEventListener('resize', () => { if (pit.clientWidth === W && pit.clientHeight === H) return; build(); pills.forEach(p => Body.setPosition(p.body, { x: clamp(p.body.position.x, p.w / 2, W - p.w / 2), y: Math.min(p.body.position.y, H - p.h) })); });

    let acc = 0;
    const paint = () => { for (const { el, body, w, h } of pills) el.style.transform = `translate(${(body.position.x - w / 2).toFixed(1)}px,${(body.position.y - h / 2).toFixed(1)}px) rotate(${body.angle.toFixed(4)}rad)`; };
    paint();
    addToy(pit, dt => {
      acc += dt * 1000;
      while (acc >= 1000 / 60) { Engine.update(engine, 1000 / 60); acc -= 1000 / 60; }
      for (const p of pills) {
        const { x, y } = p.body.position;
        if (y > H + 60 || x < -60 || x > W + 60) { Body.setPosition(p.body, { x: W / 2, y: -80 }); Body.setVelocity(p.body, { x: 0, y: 0 }); }
      }
      paint();
    });
  }

  /* ---------- Builds: a ball that hops to the row you're on ---------- */
  {
    const list = $('#builds'), rows = $$('li', list);
    const ball = document.createElement('i'); ball.className = 'ball'; ball.setAttribute('aria-hidden', 'true');
    list.append(ball);
    let at = null, from = 0, to = 0, p = 1, hop = 0; const sq = spring(500, 12);
    const yOf = r => { const h = $('h3', r); const a = h.getBoundingClientRect(), b = list.getBoundingClientRect(); return a.top - b.top + Math.min(a.height, parseFloat(getComputedStyle(h).lineHeight)) / 2 - ball.offsetHeight / 2; };
    const place = y => { ball.style.transform = `translateY(${y}px)`; };
    const go = r => {
      if (r === at) return;
      at && at.classList.remove('on'); at = r; r.classList.add('on');
      from = from + (to - from) * p; to = yOf(r); p = 0; hop = clamp(Math.abs(to - from) * .35, 26, 80);
      if (calm) { p = 1; from = to; place(to); }
    };
    from = to = yOf(rows[0]); at = rows[0]; at.classList.add('on'); place(to);
    document.fonts && document.fonts.ready.then(() => { to = from = yOf(at); place(to); });
    addEventListener('resize', () => { to = from = yOf(at); place(to); });
    rows.forEach(r => {
      r.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') go(r); });
      r.addEventListener('focusin', () => go(r));
    });
    if (matchMedia('(hover: none)').matches) addEventListener('scroll', () => {
      const mid = innerHeight * .45;
      const r = rows.find(x => { const b = x.getBoundingClientRect(); return b.top <= mid && b.bottom > mid; });
      if (r) go(r);
    }, { passive: true });
    if (!calm) addToy(list, dt => {
      if (p < 1) { p = Math.min(1, p + dt / .34); if (p === 1) { from = to; sq.v = -4; } }
      const s = clamp(sq.step(dt), -.35, .35), y = from + (to - from) * p, x = Math.sin(p * Math.PI) * -hop * .35;
      ball.style.transform = `translate(${x.toFixed(1)}px,${(y - Math.sin(p * Math.PI) * hop).toFixed(1)}px) scale(${1 - s},${1 + s})`;
    });
  }

  /* ---------- Photos: slide them around ---------- */
  if (!calm) {
    const table = $('#table'); table.classList.add('live');
    const spots = [[.02, .03, -5], [.55, .1, 4], [.24, .5, -2]];
    let W, H, z = 1;
    const P = $$('img', table).map((el, i) => ({ el, i, r: spots[i][2], vx: 0, vy: 0, vr: 0, held: false }));
    const lay = () => {
      W = table.clientWidth; H = table.clientHeight;
      P.forEach(p => { p.w = p.el.offsetWidth; p.h = p.el.offsetHeight; p.x = spots[p.i][0] * W; p.y = Math.min(spots[p.i][1] * H, H - p.h); p.x = Math.min(p.x, W - p.w); });
    };
    lay();
    addEventListener('resize', () => { if (table.clientWidth !== W) lay(); });
    for (const p of P) draggable(p.el, {
      start() { p.held = true; p.vx = p.vy = p.vr = 0; p.el.style.zIndex = ++z; },
      move(dx, dy) { p.x += dx; p.y += dy; p.r = clamp(p.r + dx * .03, -14, 14); },
      end(vx, vy) { p.held = false; p.vx = vx; p.vy = vy; p.vr = vx * .015; }
    });
    addToy(table, dt => {
      for (const p of P) {
        if (!p.held) {
          p.vx *= Math.exp(-2.6 * dt); p.vy *= Math.exp(-2.6 * dt); p.vr *= Math.exp(-3 * dt);
          p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
          if (p.x < 0) { p.x = 0; p.vx = Math.abs(p.vx) * .7; }
          if (p.x > W - p.w) { p.x = W - p.w; p.vx = -Math.abs(p.vx) * .7; }
          if (p.y < 0) { p.y = 0; p.vy = Math.abs(p.vy) * .7; }
          if (p.y > H - p.h) { p.y = H - p.h; p.vy = -Math.abs(p.vy) * .7; }
        }
        p.el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${p.r.toFixed(2)}deg)`;
      }
    });
  }

  requestAnimationFrame(t => { last = t; frame(t); });
})();
