'use strict';

/* 開場：點票之後，盧比跳上來把票根咬下來，票掉下去露出布幕，盧比再跳上去咬住繩子，用體重把布幕拉開。
   布用 canvas 畫，盧比是真的照片去背，只有移動和轉動，沒有變形。點一下可以跳過。
   用法：curtain(演完要做的事) */
const curtain = (() => {
  const $ = id => document.getElementById(id);
  const box = $('curtain'), cv = $('cloth'), c = cv.getContext('2d');
  const act = $('act'), bits = $('bits'), b = bits.getContext('2d'), scrap = $('scrap');
  const leap = act.querySelector('.leap'), bite = act.querySelectorAll('.bite');
  const rope = $('rope'), cord = rope.querySelectorAll('.r1,.r2'), knot = rope.querySelector('g');
  const env = $('env'), ticket = env.querySelector('.ticket'), main = env.querySelector('.stubless'), stub = env.querySelector('.stub');
  const N = 56, ROWS = 16;
  // 兩張照片裡嘴巴的位置（照片寬 620），leap 放大一點，頭才會一樣大
  const BITE = { x: 118, y: 282 }, LEAP = { x: 268, y: 352, k: 1.17 };
  let W, H, dh, s, S, rx, ry, ground;

  /* 時間表（秒） */
  const T = { bite1: .45, tug1: .55, tug2: .95, rip: 1.38, free: 1.55, fall: 1.72, jump2: 2.2, bite2: 2.65, drop: 3.2, land: 3.52, leave: 4.55, end: 5.15 };

  const clamp = k => Math.min(1, Math.max(0, k));
  const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
  const bump = (t, a, z) => { const k = (t - a) / (z - a); return k <= 0 || k >= 1 ? 0 : Math.sin(k * Math.PI); };
  const mix = (a, z, k) => a + (z - a) * k;
  const spin = (x, y, deg) => { const r = deg * Math.PI / 180; return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]; };

  const size = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    for (const [el, g] of [[cv, c], [bits, b]]) { el.width = W * d; el.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); }
    dh = Math.min(Math.max(H * .47, Math.min(H * .56, 260)), W * .86, 430); s = dh / 992;
    leap.style.width = 620 * s * LEAP.k + 'px';
    bite.forEach(i => { i.style.width = 620 * s + 'px'; });
    rx = W / 2 - dh * .12;
    ground = H - 14 - (992 - BITE.y) * s;
    ry = Math.min(ground - 40, Math.max(H * .4, 104 + dh * .32));
  };

  // 盧比：嘴巴放在 (x, y)，繞著嘴巴轉
  const dog = (x, y, deg, open) => {
    const m = open ? LEAP : BITE, k = open ? s * LEAP.k : s;
    for (const i of [leap, ...bite]) {
      const on = (i === leap) === open;
      i.style.visibility = on ? 'visible' : 'hidden';
      if (!on) continue;
      i.style.transformOrigin = `${m.x * k}px ${m.y * k}px`;
      i.style.transform = `translate(${x - m.x * k}px,${y - m.y * k}px) rotate(${deg}deg)`;
    }
  };

  /* ---- 第一段：撕票 ---- */
  // 直式的票從左往右撕，橫式的票從上往下撕。along 是撕線方向，across 是離開票的方向
  const measure = () => {
    const em = parseFloat(getComputedStyle(ticket).fontSize);
    stub.style.animation = 'none';
    const r = stub.getBoundingClientRect(), tall = r.width > r.height;
    const piece = stub.cloneNode(true), rag = document.createElement('span'), tab = document.createElement('span');
    stub.style.animation = '';
    rag.className = tab.className = 'rag';
    scrap.style.fontSize = em + 'px';
    piece.style.width = r.width + 'px'; piece.style.height = r.height + 'px';
    piece.append(rag); scrap.replaceChildren(piece);
    tab.style.cssText = tall ? `inset:99.9% 0 auto;height:${em}px` : `inset:0 auto 0 99.9%;width:${em}px`;
    main.append(tab);
    main.style.webkitMask = main.style.mask = 'none';
    stub.style.visibility = 'hidden';
    const L = tall ? r.width : r.height, D = tall ? r.height : r.width, M = tall ? main.offsetHeight : main.offsetWidth;
    // 固定的鋸齒，每次撕起來都一樣
    const teeth = Array.from({ length: 34 }, (_, i) => { const q = Math.sin(i * 12.9898) * 43758.5453; return (i % 2 ? .28 : 0) + (q - Math.floor(q)) * .38; });
    S = { em, tall, x: r.left, y: r.top, w: r.width, h: r.height, L, D, M, piece, rag, tab, teeth };
    // 咬的位置、撕線的另一頭（最後才斷的地方）
    S.bx = tall ? r.width * .5 : Math.min(r.width * .86, W - r.left - dh * .45); S.by = r.height * (tall ? .86 : .5);
    S.hx = tall ? r.width : 0; S.hy = tall ? 0 : r.height;
  };
  const cut = p => {
    const { em, L, D, M, tall, teeth } = S, n = .55 * em, pt = (l, a) => tall ? `${l.toFixed(1)}px ${a.toFixed(1)}px` : `${a.toFixed(1)}px ${l.toFixed(1)}px`;
    const edge = teeth.map((z, i) => { const l = n + (L - 2 * n) * i / (teeth.length - 1); return [l, l < p * L ? z * em : 0]; });
    const arc = (l0, dir, sign) => Array.from({ length: 7 }, (_, i) => { const q = i / 6 * Math.PI / 2; return [l0 + dir * n * Math.sin(q), sign * n * Math.cos(q)]; });
    const poly = q => `polygon(${q.map(v => pt(...v)).join()})`;
    main.style.clipPath = poly([[0, 0], ...[...arc(0, 1, -1), ...edge, ...arc(L, -1, -1).reverse()].map(([l, a]) => [l, M + a]), [L, 0]]);
    S.piece.style.clipPath = poly([...arc(0, 1, 1), ...edge, ...arc(L, -1, 1).reverse(), [L, D], [0, D]]);
    S.rag.style.clipPath = poly([...edge, ...edge.map(([l, a], i) => [l, a && a + (.1 + teeth[(i * 7) % 34] * .3) * em]).reverse()]);
  };
  const restore = () => {
    S.tab.remove(); scrap.replaceChildren();
    stub.style.visibility = main.style.clipPath = main.style.webkitMask = main.style.mask = ticket.style.transform = '';
    env.style.removeProperty('--bg');
  };

  // 紙屑
  let flakes = [];
  const burst = (from, to, n) => {
    for (let i = 0; i < n; i++) {
      const l = mix(from, to, Math.random()) * S.L, k = S.em * (.25 + Math.random() * .55);
      flakes.push({ x: S.x + (S.tall ? l : 0), y: S.y + (S.tall ? 0 : l), vx: (Math.random() - .5) * 420, vy: -120 - Math.random() * 420, a: Math.random() * 6, w: (Math.random() - .5) * 16, f: 4 + Math.random() * 7, k, q: [.6 + Math.random() * .6, .5 + Math.random() * .7, .6 + Math.random() * .5], pink: Math.random() < .55 });
    }
  };
  const paper = dt => {
    b.clearRect(0, 0, W, H);
    flakes = flakes.filter(f => f.y < H + 40);
    for (const f of flakes) {
      f.vy += 1150 * dt; f.vx *= 1 - 1.2 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += f.w * dt;
      b.save(); b.translate(f.x, f.y); b.rotate(f.a); b.scale(1, .35 + .65 * Math.abs(Math.cos(f.a * f.f * .2)));
      b.beginPath(); b.moveTo(-f.k * f.q[0], -f.k * .5); b.lineTo(f.k * .3, -f.k * f.q[1]); b.lineTo(f.k * f.q[2], f.k * .2); b.lineTo(-f.k * .1, f.k * f.q[0]); b.closePath();
      b.fillStyle = f.pink ? '#ecd0dc' : '#fffdfa'; b.shadowColor = '#4a356050'; b.shadowBlur = 3; b.fill(); b.restore();
    }
  };

  const ripped = new Set();
  const once = (key, when, fn) => { if (when && !ripped.has(key)) { ripped.add(key); fn(); } };
  const tearing = t => {
    // 咬票的時候，票只夾在上下顎中間，臉頰和身體都在票前面
    act.classList.toggle('paper', t < T.jump2);
    if (t > T.jump2 + .4) { scrap.style.visibility = 'hidden'; return; }
    scrap.style.visibility = '';
    const sign = S.tall ? -1 : 1;
    // 兩下拉不斷，第三下整條撕開
    const turn = 4 * ease((t - T.tug1) / .16) + 4 * bump(t, T.tug1, T.tug1 + .34) + 4 * ease((t - T.tug2) / .16) + 5 * bump(t, T.tug2, T.tug2 + .38) + 16 * clamp((t - T.rip) / (T.free - T.rip)) ** 2;
    const p = .3 * ease((t - T.tug1) / .2) + .34 * ease((t - T.tug2) / .2) + .37 * ease((t - T.rip) / (T.free - T.rip));
    if (t < T.free + .1) cut(p);
    once('a', t > T.tug1 + .08, () => burst(0, .3, 7));
    once('b', t > T.tug2 + .08, () => burst(.3, .64, 9));
    once('c', t > T.rip + .06, () => burst(.55, 1, 16));
    once('d', t > T.free, () => burst(0, 1, 16));

    // 票被拉著晃，撕斷後往上彈一下再掉下去
    const jerk = 9 * bump(t, T.tug1, T.tug1 + .34) + 13 * bump(t, T.tug2, T.tug2 + .38) + 10 * ease((t - T.rip) / .12);
    const held = t < T.free, dx = S.tall ? 0 : jerk * .8, dy = S.tall ? jerk : jerk * .4;
    const u = t - T.free, f = Math.max(0, t - T.fall), back = Math.exp(-Math.max(0, u) * 9) * Math.cos(Math.max(0, u) * 20);
    const tilt = held ? sign * turn * .07 : sign * 24 * .07 * back + f * f * 26;
    ticket.style.transform = `translate(${dx * (held ? 1 : back)}px,${dy * (held ? 1 : back) + f * f * H * 3.4}px) rotate(${tilt}deg)`;
    env.style.setProperty('--bg', 1 - ease((t - T.fall - .05) / .4));

    // 票根：先繞著還沒斷的那一頭轉，斷了就跟著嘴巴走
    const free = Math.max(0, u), a = sign * (turn + free * 40);
    const [ax, ay] = spin(S.bx - S.hx, S.by - S.hy, sign * turn);
    let mx = S.x + S.hx + ax + dx, my = S.y + S.hy + ay + dy;
    mx += free * dh * .25; my += free * -dh * .55 + free * free * H * 3.6;
    S.piece.style.transformOrigin = `${S.bx}px ${S.by}px`;
    S.piece.style.transform = `translate(${mx - S.bx}px,${my - S.by}px) rotate(${a}deg)`;

    if (t < T.bite1) {
      const k = clamp(t / T.bite1), e = 1 - (1 - k) ** 2.2;
      dog(mx + (1 - e) * dh * .3, mix(H + dh * .42, my, e) - bump(t, .2, T.bite1 + .06) * dh * .05, mix(24, 8, e), true);
    } else {
      // 咬住之後甩頭
      const shake = Math.sin((t - T.tug1) * 30) * 5 * (bump(t, T.tug1, T.tug1 + .36) + bump(t, T.tug2, T.tug2 + .42));
      dog(mx, my, 3 + turn * .5 + shake - free * 14, false);
    }
  };

  /* ---- 第二段：拉繩子開布幕 ---- */
  // 拉開的比例：0 關著，1 全開，超過 1 就離開畫面
  const pull = t => .008 * bump(t, T.bite2, T.bite2 + .5) + .42 * ease((t - T.drop) / .42) + 1.05 * ease((t - T.drop - .3) / .95);

  // 一片布：u 從中間的邊到外側，v 從上到下。軌道在上面，愈下面愈晚跟上，布才有重量
  const cloth = (side, t) => {
    const late = side < 0 ? .05 : 0, far = W / 2 + 40;
    const edge = v => {
      const lag = .3 * v ** 1.4;
      const sway = Math.sin(t * 2.1 + v * 4 + side) * 2.5;
      return pull(t - late - lag) * far + sway - 7;
    };
    const rows = Array.from({ length: ROWS + 1 }, (_, r) => ({ y: r / ROWS * (H + 16), x: edge(r / ROWS) }));
    const open = Math.min(1, pull(t - late));
    const deep = .14 + .42 * open;
    for (let i = 0; i < N; i++) {
      const a = i / N, b = (i + 1.12) / N;
      const fold = Math.cos(a * Math.PI * 2 * 7 + side * .6 + Math.sin(t * 1.3) * .15);
      const X = (r, u) => {
        const v = r / ROWS, wave = Math.sin(u * Math.PI * 14 + v * 2.2) * 3.5 * v;
        // 外側的邊跟著內側一起離開畫面
        const inner = rows[r].x, outer = far + Math.max(0, inner - far * .84) * 1.6;
        return W / 2 + side * (inner + (outer - inner) * u + wave);
      };
      const hem = u => Math.cos(u * Math.PI * 14 + side * .6) * 5;
      c.beginPath();
      for (let r = 0; r <= ROWS; r++) c[r ? 'lineTo' : 'moveTo'](X(r, a), rows[r].y + (r === ROWS ? hem(a) - 6 : 0));
      for (let r = ROWS; r >= 0; r--) c.lineTo(X(r, b), rows[r].y + (r === ROWS ? hem(b) - 6 : 0));
      // 粉色和米白的寬條紋，凹下去的地方深一點
      const pink = Math.floor(a * 7 + .02) % 2 === 0, base = pink ? [226, 160, 188] : [255, 249, 246];
      const k = 1 - deep * (.5 - fold * .5) * (pink ? .5 : .34);
      const cool = [1, .97, 1.02];
      c.fillStyle = `rgb(${base.map((n, j) => Math.min(255, Math.round(n * k * (k < 1 ? cool[j] : 1)))).join()})`;
      c.fill();
    }
    // 中間的金邊
    c.beginPath();
    rows.forEach((q, r) => c[r ? 'lineTo' : 'moveTo'](W / 2 + side * (q.x + 4), q.y));
    c.strokeStyle = '#d3bd86'; c.lineWidth = 7; c.stroke();
    c.strokeStyle = '#f6efdc'; c.lineWidth = 2; c.stroke();
  };

  const drapes = t => {
    c.clearRect(0, 0, W, H);
    cloth(-1, t);
    cloth(1, t);
    // 上方是棚頂的影子，中間有一點燈光
    c.globalCompositeOperation = 'source-atop';
    let g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#6a3f7566'); g.addColorStop(.3, '#5a3a6a14'); g.addColorStop(.75, '#5a3a6a00'); g.addColorStop(1, '#6a3f7526');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    g = c.createRadialGradient(W / 2, H * .55, 0, W / 2, H * .55, Math.max(W, H) * .6);
    g.addColorStop(0, '#fff6dc30'); g.addColorStop(1, '#6a3f7518');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
  };

  const hanging = t => {
    // 票還在的時候先不要露出繩子
    rope.style.opacity = ease((t - T.fall - .15) / .35);
    const sway = Math.sin(t * 2.4) * 5, lift = 150 * ease((t - T.leave + .1) / .5) ** 2;
    let x = rx + sway, y = ry;
    if (t > T.jump2) {
      const on = t >= T.bite2, u = t - T.bite2, swing = on && t < T.land ? Math.sin(u * 7.5) * Math.exp(-u * 1.1) : 0;
      let deg;
      if (!on) {
        // 往上跳，張大嘴巴
        const k = clamp((t - T.jump2) / (T.bite2 - T.jump2)), e = 1 - (1 - k) ** 2;
        deg = mix(32, 24, e);
        dog(mix(rx + dh * .28, x, e), mix(H + dh * .45, ry - 4, e), deg, true);
      } else if (t < T.leave) {
        // 咬住、掛在繩子上晃，接著整隻往下掉
        const fall = clamp((t - T.drop) / (T.land - T.drop)), hop = bump(t, T.land, T.land + .24) * dh * .05 + bump(t, T.land + .24, T.land + .38) * dh * .014;
        x = mix(rx + swing * dh * .13, rx, fall);
        y = mix(ry - bump(t, T.bite2, T.bite2 + .28) * dh * .05 + dh * .03 * ease(u / .3), ground, fall ** 1.8) - hop;
        deg = mix(25 + swing * 15, 0, ease(fall)) + 4 * bump(t, T.land, T.land + .3) - 3 * bump(t, T.land + .45, T.land + .95);
        dog(x, y, deg, false);
      } else {
        // 放開繩子，跳下去
        const v = t - T.leave;
        dog(rx + v * dh * .5, ground - v * dh * 1.1 + v * v * H * 3.4, v * 22, false);
        y = mix(ground, ry * .4, ease(v / .3));
      }
    }
    const top = 88 - lift, ex = x + (t < T.bite2 ? 0 : Math.sin(t * 9) * 3), ey = y + dh * (t < T.bite2 || t > T.leave ? 0 : .13);
    const d = `M${rx} ${top}Q${mix(rx, x, .5) - sway * .4} ${mix(top, y, .5)} ${x} ${y}L${ex} ${ey}`;
    cord.forEach(p => p.setAttribute('d', d));
    knot.setAttribute('transform', `translate(${ex} ${ey - lift}) rotate(${-sway}) scale(${dh / 290})`);
  };

  // 手機網路慢的時候，等盧比的照片載好再開演，最多等 2.5 秒
  const photos = () => Promise.race([Promise.all([leap, ...bite].map(i => i.decode().catch(() => { i.style.display = 'none'; }))), new Promise(r => setTimeout(r, 2500))]);

  return done => {
    let t0 = 0, last = 0, over = false;
    const finish = () => {
      if (over) return;
      over = true;
      box.hidden = true;
      removeEventListener('resize', size);
      removeEventListener('click', skip, true);
      restore();
      done();
    };
    // 點一下跳過：全部淡掉，直接看導覽圖
    const skip = () => {
      removeEventListener('click', skip, true);
      box.classList.add('skip'); act.classList.add('skip');
      env.style.transition = 'opacity .3s'; env.style.opacity = 0;
      setTimeout(() => { finish(); env.style.transition = env.style.opacity = ''; }, 350);
    };
    flakes = []; ripped.clear();
    size(); measure(); tearing(0); hanging(0);
    addEventListener('resize', size);
    // 開場那一下點擊本身不能算
    setTimeout(() => { if (!over) addEventListener('click', skip, true); }, 350);
    const step = now => {
      if (over) return;
      t0 = t0 || now;
      const t = (now - t0) / 1000;
      if (t > T.fall - .1) drapes(t);
      tearing(t); hanging(t); paper(Math.min(.05, t - last));
      last = t;
      box.classList.toggle('up', t > T.leave - .45);
      if (t < T.end) requestAnimationFrame(step); else finish();
    };
    photos().then(() => requestAnimationFrame(step));
    // 萬一動畫中途卡住，也一定會進到導覽圖
    setTimeout(finish, 10000);
  };
})();
