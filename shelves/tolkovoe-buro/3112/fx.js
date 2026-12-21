/* ── Мягкая анимация и свет · BuroFX ────────────────────────────────────────
   Подключается к движку тремя вызовами из draw():
     BuroFX.back(a, room, t, dt, RM)   – свет за персонажами (камины и печи, лампы, окна, лучи)
     BuroFX.glint / BuroFX.twinkle     – мягкое мерцание у предметов, которые можно взять
     BuroFX.front(a, room, t, dt, RM)  – пылинки, снег квартала, тёплый отсвет на героях, виньетка
   Данные об источниках света (FXDATA) запечены из самих фонов скриптом tools/bake.py.
   При prefers-reduced-motion свет остаётся, но не мерцает и не двигается. */
const BuroFX = (() => {
  const D = /*FXDATA*/null;
  const W = 1600, H = 900;
  // очаги с живым огнём: центр пламя и масштаб (s) относительно камина в бюро
  const FIRES = {
    0: { x: 148, y: 322, s: 1 },     // бюро
    3: { x: 198, y: 480, s: 1 },     // резиденция
    4: { x: 212, y: 464, s: .9 },    // фабрика – печь
    6: { x: 110, y: 496, s: .7 },    // лавка Лиса – малый камин
    7: { x: 164, y: 424, s: 1 }      // почта
  };
  const INDOOR = new Set([0, 3, 4, 5, 6, 7, 8, 9]);
  const MOOD = [             // цвет мягкого ореола вокруг рамки сцены
    'rgba(255,128,52,.42)',  // бюро – камин
    'rgba(122,150,255,.34)', // площадь – синий вечер
    'rgba(130,214,255,.36)', // квартал снеговиков – лёд
    'rgba(255,184,96,.38)',  // резиденция
    'rgba(255,140,74,.38)',  // фабрика
    'rgba(255,208,102,.38)', // часовая башня
    'rgba(255,170,90,.38)',  // лавка Лиса
    'rgba(255,200,120,.34)', // почта
    'rgba(255,150,170,.36)', // кондитерская
    'rgba(236,190,110,.34)'  // архив
  ];

  /* ── спрайты свечения ─────────────────────────────────────────────────── */
  function glowSprite(rgb, size = 128) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), h = size / 2;
    const gr = g.createRadialGradient(h, h, 0, h, h, h);
    const [r, gg, b] = rgb;
    gr.addColorStop(0, `rgba(${r},${gg},${b},1)`);
    gr.addColorStop(.18, `rgba(${r},${gg},${b},.62)`);
    gr.addColorStop(.45, `rgba(${r},${gg},${b},.2)`);
    gr.addColorStop(.75, `rgba(${r},${gg},${b},.05)`);
    gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    return c;
  }
  const SPR = {
    warm: glowSprite([255, 190, 104]), amber: glowSprite([255, 144, 58]),
    white: glowSprite([255, 242, 214]), gold: glowSprite([255, 218, 120]),
    ice: glowSprite([188, 224, 255]), moon: glowSprite([150, 186, 255]),
    rose: glowSprite([255, 168, 176])
  };
  function glow(a, spr, x, y, r, alpha, op = 'screen', sy = 1) {
    if (alpha <= .002) return;
    a.globalAlpha = Math.min(1, alpha); a.globalCompositeOperation = op;
    if (sy === 1) a.drawImage(spr, x - r, y - r, r * 2, r * 2);
    else a.drawImage(spr, x - r, y - r * sy, r * 2, r * 2 * sy);
  }
  function star(a, x, y, s, alpha, rgb = '255,246,224') {   // четырёхлучевой блик
    if (alpha <= .01) return;
    a.globalAlpha = Math.min(1, alpha); a.globalCompositeOperation = 'lighter';
    a.fillStyle = `rgb(${rgb})`;
    a.fillRect(x - s, y - .75, s * 2, 1.5);
    a.fillRect(x - .75, y - s, 1.5, s * 2);
    a.globalAlpha = Math.min(1, alpha * .8);
    a.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  /* живой, неритмичный «шум» 0..1 для мерцания */
  const fl = (t, s) => {
    const x = t * .001 + s * 13.7;
    return .5 + .5 * (Math.sin(x * 5.3) * .5 + Math.sin(x * 11.7 + 1.3) * .3 + Math.sin(x * 23.1 + 2.9) * .2);
  };
  const sstep = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const rnd = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;

  /* ── состояние комнат ─────────────────────────────────────────────────── */
  const states = {};
  const masks = {};
  let layer, lctx;
  let curRoom = -1, roomT0 = 0;
  let on = true;
  try { on = localStorage.getItem('buro.fx') !== '0'; } catch (e) {}
  function sync() {
    const root = document.documentElement; root.classList.toggle('fx-off', !on);
    const b = document.getElementById('fxBtn'); if (b) b.setAttribute('aria-pressed', String(on));
  }
  function toggle(v) {
    on = typeof v === 'boolean' ? v : !on;
    try { localStorage.setItem('buro.fx', on ? '1' : '0'); } catch (e) {}
    sync(); return on;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync); else sync();

  function prepare(room) {
    const d = D[room]; if (!d) return null;
    const R = rnd(977 + room * 131);
    const S = {
      d,
      lamps: d.lamps.map((q, i) => ({ ...q, seed: R() * 100, i })),
      sparks: d.sparks.map((q, i) => ({ ...q, seed: R() * 100, per: 2600 + R() * 5200, ph: R(), i })),
      motes: [], flakes: [], stars: [], tsnow: []
    };
    if (INDOOR.has(room)) for (let i = 0; i < 46; i++) S.motes.push({
      x: R() * W, y: R() * H, vx: (R() - .5) * .012, vy: .004 + R() * .01,
      r: .7 + R() * 1.5, ph: R() * 6.28, sw: 8 + R() * 22, sp: .0004 + R() * .0007
    });
    for (const [wi, w] of d.windows.entries()) {
      const area = (w[2] - w[0]) * (w[3] - w[1]);
      const n = Math.max(6, Math.round(area / 2600)), ns = Math.max(3, Math.round(area / 6500));
      for (let i = 0; i < n; i++) S.flakes.push({ w, x: R(), y: R(), v: .012 + R() * .02, r: .8 + R() * 1.3, ph: R() * 6.28, dr: (R() - .3) * .012 });
      for (let i = 0; i < ns; i++) S.stars.push({ x: w[0] + 8 + R() * (w[2] - w[0] - 16), y: w[1] + 8 + R() * (w[3] - w[1] - 16) * .8, per: 2200 + R() * 4000, ph: R(), s: 2 + R() * 3 });
    }
    if (room === 2) for (let i = 0; i < 120; i++) S.tsnow.push({ x: R() * W, y: R() * H, v: .02 + R() * .035, r: 1.2 + R() * 2.2, ph: R() * 6.28, a: .35 + R() * .5, sw: 12 + R() * 26 });
    if (d.mask && !masks[room]) { const im = new Image(); im.src = d.mask; masks[room] = im; }
    return S;
  }
  const state = room => states[room] || (states[room] = prepare(room));

  function lumAt(S, x, y) {
    const gx = Math.max(0, Math.min(31, x / 50 | 0)), gy = Math.max(0, Math.min(17, y / 50 | 0));
    return S.d.lum[gy * 32 + gx] / 255;
  }

  function enterRoom(room, t) {
    curRoom = room; roomT0 = t;
    try { document.documentElement.style.setProperty('--fx-glow', MOOD[room] || MOOD[0]); } catch (e) {}
  }

  /* ── камин: огонь по центру F {x, y, s} ───────────────────────────────── */
  function fire(a, t, RM, k, F) {
    const s = F.s, X = F.x, Y = F.y, ss = Math.max(.75, s);
    const f1 = RM ? .7 : fl(t, 1), f2 = RM ? .7 : fl(t * 1.9, 2), slow = RM ? .7 : .5 + .5 * Math.sin(t / 2300);
    const flick = .72 + .28 * f1;
    // широкий тёплый свет на стенах и полу, слегка «дышит»
    glow(a, SPR.amber, X + 40 * s, Y + 70 * s, (330 + 22 * slow) * s, (.2 + .08 * f1) * k, 'screen', .72);
    glow(a, SPR.warm, X + 10 * s, Y + 10 * s, (150 + 14 * f1) * s, (.34 + .16 * f2) * k);
    // сам огонь
    glow(a, SPR.amber, X, Y - 6 * s, (78 + 10 * f2) * s, (.4 + .2 * f1) * k, 'screen');
    glow(a, SPR.white, X, Y - 10 * s, (30 + 5 * f2) * s, (.22 + .2 * f2) * k, 'lighter');
    // язычки: мягкие вытянутые пятна, лениво танцуют
    if (!RM) for (let i = 0; i < 4; i++) {
      const ph = t / (520 + i * 170) + i * 1.9;
      const x = X + ((i - 1.5) * 15 + Math.sin(ph) * 7) * s, y = Y - (10 + 12 * Math.abs(Math.sin(ph * .8))) * s;
      glow(a, SPR.gold, x, y, (26 + 6 * Math.sin(ph * 1.3 + i)) * s, (.18 + .1 * Math.sin(ph * 1.7)) * k, 'screen', 1.5);
    }
    // искры, поднимающиеся вверх
    if (!RM) for (let i = 0; i < 16; i++) {
      const life = 1700 + (i % 5) * 420;
      const p = ((t / life) + i * .371) % 1;
      const x = X + (((i % 7) - 3) * 8 + Math.sin(p * 7 + i * 1.7) * 11 * p) * s;
      const y = Y + 14 * s - p * (84 + (i % 4) * 22) * s;
      const al = Math.pow(1 - p, 1.6) * Math.min(1, p * 9) * .95;
      a.globalAlpha = al * k; a.globalCompositeOperation = 'lighter';
      a.fillStyle = p < .35 ? '#ffe9a0' : p < .7 ? '#ffb257' : '#ff7a38';
      const sz = (1.1 + (i % 3) * .55 * (1 - p * .6)) * ss;
      a.fillRect(x - sz / 2, y - sz / 2, sz, sz);
      if (i % 3 === 0) glow(a, SPR.amber, x, y, 9 * ss, al * .4 * k, 'screen');
    }
    return flick;
  }

  /* ── фон: свет за персонажами ─────────────────────────────────────────── */
  function legacy(a, room, t, RM) {          // прежний камин: один круг света
    if (room) return;
    const r = RM ? 100 : 90 + 20 * Math.sin(t / 120), h = a.createRadialGradient(145, 330, 0, 145, 330, r);
    h.addColorStop(0, '#ffcf62aa'); h.addColorStop(1, '#ffa12000');
    a.fillStyle = h; a.fillRect(145 - r, 330 - r, r * 2, r * 2);
  }
  function back(a, room, t, dt, RM) {
    if (!on) return legacy(a, room, t, RM);
    if (room !== curRoom) enterRoom(room, t);
    const S = state(room); if (!S) return;
    const k = RM ? 1 : Math.min(1, (t - roomT0) / 1500);
    const e = k * k * (3 - 2 * k);
    a.save();
    // лунные лучи из окон
    S.d.windows.forEach((w, i) => {
      const x0 = w[0] + 8, x1 = w[2] - 8, y1 = w[3] - 4, len = 330 + (i % 2) * 40;
      const breathe = RM ? .75 : .72 + .28 * Math.sin(t / 3600 + i * 1.7 + w[0] * .004);
      const slant = 46, spread = 30;
      const gr = a.createLinearGradient(0, y1, 0, y1 + len);
      gr.addColorStop(0, 'rgba(172,200,255,.55)'); gr.addColorStop(.45, 'rgba(160,190,255,.16)'); gr.addColorStop(1, 'rgba(150,180,255,0)');
      a.globalCompositeOperation = 'screen'; a.globalAlpha = .17 * breathe * e; a.fillStyle = gr;
      a.beginPath();
      a.moveTo(x0, y1); a.lineTo(x1, y1);
      a.lineTo(x1 + slant + spread, y1 + len); a.lineTo(x0 + slant - spread, y1 + len);
      a.closePath(); a.fill();
    });
    // за стеклом: снег, звёзды, мерцание ночи
    const m = masks[room];
    if (S.d.windows.length && m && m.complete && m.naturalWidth) {
      if (!layer) { layer = document.createElement('canvas'); layer.width = 800; layer.height = 450; lctx = layer.getContext('2d'); }
      const l = lctx; l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.clearRect(0, 0, 800, 450);
      l.fillStyle = `rgba(150,190,255,${.1 + (RM ? .02 : .05 * (.5 + .5 * Math.sin(t / 2800)))})`; l.fillRect(0, 0, 800, 450);
      for (const s of S.stars) {
        const p = RM ? .5 : Math.pow(Math.max(0, Math.sin(6.283 * (t / s.per + s.ph))), 8);
        if (p < .02) continue;
        l.fillStyle = `rgba(255,255,255,${.25 + .7 * p})`;
        l.fillRect(s.x / 2 - s.s * p * .5, s.y / 2 - .5, s.s * p, 1); l.fillRect(s.x / 2 - .5, s.y / 2 - s.s * p * .5, 1, s.s * p);
      }
      for (const f of S.flakes) {
        const w = f.w, ww = w[2] - w[0], hh = w[3] - w[1];
        const yy = RM ? f.y : (f.y + t * f.v / hh * 1) % 1, xx = (f.x + (RM ? 0 : Math.sin(t / 1700 + f.ph) * 10 / ww + t * f.dr / ww) + 1) % 1;
        l.fillStyle = `rgba(255,255,255,${.55 + .3 * Math.sin(f.ph + t / 900)})`;
        l.beginPath(); l.arc((w[0] + xx * ww) / 2, (w[1] + yy * hh) / 2, f.r, 0, 6.283); l.fill();
      }
      l.globalCompositeOperation = 'destination-in'; l.drawImage(m, 0, 0);
      a.globalCompositeOperation = 'screen'; a.globalAlpha = e;
      a.drawImage(layer, 0, 0, W, H);
    }
    // лампы и окна с огнями
    for (const q of S.lamps) {
      const f = RM ? .7 : fl(t, q.seed);
      const cool = q.cool, spr = cool ? SPR.ice : (q.c[2] > 190 ? SPR.white : SPR.warm);
      const amp = cool ? .06 : .16;
      const base = (.22 + .22 * q.k) * (1 - amp + amp * 2 * f);
      glow(a, spr, q.x, q.y, q.r * (.96 + .06 * f), base * e);
      glow(a, SPR.white, q.x, q.y, q.r * .34, .15 * (.7 + .6 * f) * e, 'lighter');
    }
    // искорки: тёплые – ровное тихое мерцание, холодные – редкие блики
    for (const q of S.sparks) {
      const ph = t / q.per + q.ph;
      if (q.cool) {
        const p = RM ? .35 : Math.pow(Math.max(0, Math.sin(6.283 * ph)), 10);
        if (p > .03) { glow(a, SPR.ice, q.x, q.y, q.s * 2.6, .32 * p * e); star(a, q.x, q.y, q.s * (.8 + 1.5 * p), .85 * p * e, '235,246,255'); }
      } else {
        const f = RM ? .7 : fl(t * .8, q.seed);
        glow(a, SPR.warm, q.x, q.y, q.s * 2.7, (.12 + .14 * f) * e);
        if (!RM) {
          const p = Math.pow(Math.max(0, Math.sin(6.283 * ph)), 14);
          if (p > .03) star(a, q.x, q.y, q.s * (.7 + 1.3 * p), .75 * p * e, '255,238,190');
        }
      }
    }
    const F = FIRES[room];
    if (F) fire(a, t, RM, e, F);
    a.restore();
    a.globalAlpha = 1; a.globalCompositeOperation = 'source-over';
  }

  /* ── передний план ────────────────────────────────────────────────────── */
  function front(a, room, t, dt, RM) {
    if (!on) return;
    const S = state(room); if (!S) return;
    const k = RM ? 1 : Math.min(1, (t - roomT0) / 1500), e = k * k * (3 - 2 * k);
    a.save();
    // тёплый отсвет на героях: мягкий свет у очага и крупных ламп
    a.globalCompositeOperation = 'soft-light';
    const F = FIRES[room];
    if (F) {
      const f = RM ? .7 : fl(t, 1);
      const cx = F.x + 20 * F.s, cy = F.y + 40 * F.s, R = 430 * F.s;
      const gr = a.createRadialGradient(cx, cy, 10 * F.s, cx, cy, R);
      gr.addColorStop(0, 'rgba(255,150,64,1)'); gr.addColorStop(1, 'rgba(255,130,50,0)');
      a.globalAlpha = (.3 + .12 * f) * e; a.fillStyle = gr; a.fillRect(cx - R, cy - R, R * 2, R * 2);
    } else {
      let n = 0;
      for (const q of S.lamps) {
        if (n++ > 7 || q.cool || q.r < 52) continue;
        const f = RM ? .7 : fl(t, q.seed);
        const R = q.r * 2.4, gr = a.createRadialGradient(q.x, q.y, 6, q.x, q.y, R);
        gr.addColorStop(0, 'rgba(255,196,110,1)'); gr.addColorStop(1, 'rgba(255,180,90,0)');
        a.globalAlpha = (.16 + .08 * f) * e; a.fillStyle = gr; a.fillRect(q.x - R, q.y - R, R * 2, R * 2);
      }
    }
    a.globalCompositeOperation = 'source-over';
    // пылинки в тёплом воздухе – видны там, где светло
    if (S.motes.length) {
      for (const m of S.motes) {
        let x, y;
        if (RM) { x = m.x; y = m.y; }
        else {
          x = ((m.x + t * m.vx + Math.sin(t * m.sp + m.ph) * m.sw) % W + W) % W;
          y = ((m.y - t * m.vy) % H + H) % H;
        }
        const vis = sstep(.28, .8, lumAt(S, x, y));
        const tw = RM ? .8 : .55 + .45 * Math.sin(t / 900 + m.ph * 3);
        const al = (.08 + .5 * vis) * tw * e;
        if (al < .03) continue;
        a.globalAlpha = al; a.fillStyle = '#ffeccb';
        a.beginPath(); a.arc(x, y, m.r, 0, 6.283); a.fill();
        if (m.r > 1.7) glow(a, SPR.white, x, y, m.r * 5, al * .3, 'screen');
      }
      a.globalCompositeOperation = 'source-over';
    }
    // квартал снеговиков – лёгкий снегопад
    if (S.tsnow.length) {
      a.fillStyle = '#fff';
      for (const s of S.tsnow) {
        const y = RM ? s.y : (s.y + t * s.v) % H, x = RM ? s.x : ((s.x + Math.sin(t / 1400 + s.ph) * s.sw) % W + W) % W;
        a.globalAlpha = s.a * .8 * e;
        a.beginPath(); a.arc(x, y, s.r, 0, 6.283); a.fill();
      }
    }
    // дыхание виньетки: по краям чуть темнее, к центру светлее
    const br = RM ? 0 : Math.sin(t / 3400);
    a.save(); a.translate(W / 2, H * .48); a.scale(W / H, 1);
    const vg = a.createRadialGradient(0, 0, 330, 0, 0, 640);
    vg.addColorStop(0, 'rgba(6,4,16,0)'); vg.addColorStop(1, INDOOR.has(room) ? 'rgba(6,4,16,1)' : 'rgba(4,8,26,1)');
    a.globalAlpha = (.17 + .035 * br) * e; a.fillStyle = vg; a.fillRect(-W, -H, W * 2, H * 2);
    a.restore();
    a.restore();
    a.globalAlpha = 1; a.globalCompositeOperation = 'source-over';
  }

  /* ── предметы: тёплое «дыхание» подсказки ─────────────────────────────── */
  function glint(a, x, y, size, t, RM) {
    if (!on) return;
    const p = RM ? .5 : .5 + .5 * Math.sin(t / 820 + x * .013);
    a.save();
    glow(a, SPR.gold, x, y, size * (.95 + .12 * p), .16 + .13 * p, 'screen');
    a.restore();
    a.globalAlpha = 1; a.globalCompositeOperation = 'source-over';
  }
  function twinkle(a, x, y, size, t, RM) {
    if (RM || !on) return;
    const cyc = 3600, p = ((t + (x * 37 + y * 17) % cyc) % cyc) / cyc;
    if (p > .22) return;
    const q = Math.sin(p / .22 * Math.PI), ang = (x * 7 + y * 3) % 6.283;
    a.save();
    star(a, x + Math.cos(ang) * size * .28, y - Math.abs(Math.sin(ang)) * size * .26, 5 + 7 * q, .9 * q);
    a.restore();
    a.globalAlpha = 1; a.globalCompositeOperation = 'source-over';
  }
  /* мягкое дыхание героев (масштаб от ступней) */
  const breath = (t, seed, RM) => RM || !on ? 0 : Math.sin(t / 950 + seed) * .008;

  return { back, front, glint, twinkle, breath, toggle, get on() { return on; } };
})();
