'use strict';

/* 座位查詢。名單不在網站裡：把姓名送到 CONFIG.seatEndpoint（Google Apps Script），
   它去讀雲端的 Excel，只回傳查到的人和會場平面圖。
   平面圖是 Excel 的「平面圖」工作表，一格就是會場的一個位置，寫桌號、舞台、入口。 */
{
  const preview = query.get('preview') === 'seat';
  const opens = new Date(CONFIG.seatOpensAt);
  const waiting = !preview && CONFIG.seatOpensAt && (Date.now() < opens || !CONFIG.seatEndpoint);
  const demo = preview || !CONFIG.seatEndpoint;
  const NS = 'http://www.w3.org/2000/svg';
  const steps = ['seatAsk', 'seatPick', 'seatHit', 'seatWalk'];
  const form = $('seatForm'), input = $('seatName'), go = $('seatGo'), msg = $('seatMsg'), svg = $('plan');
  let plan = [], hit = null, frame = 0, run = 0, timer = 0;

  // 示範用的假資料，格式和 Apps Script 回傳的一樣
  const SAMPLE = {
    guests: [
      { name: '王小明', table: '5', seats: 2, kids: 1, veg: 0, note: '新郎同事' },
      { name: '王小美', table: '8', seats: 1, kids: 0, veg: 1, note: '新娘同學' },
      { name: '陳小美', table: '主桌', seats: 2, kids: 0, veg: 0, note: '新娘家人' }
    ],
    plan: [
      ['', '', '舞台', '舞台', '', ''], ['', '', '主桌', '主桌', '', ''], ['1', '2', '', '', '3', '4'],
      ['5', '6', '', '', '7', '8'], ['9', '10', '', '', '11', '12'], ['', '', '入口', '入口', '', '']
    ]
  };

  if (CONFIG.seatOpensAt) {
    const [month, day] = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Taipei', month: 'numeric', day: 'numeric' }).format(opens).split('/');
    $('seatDay').textContent = `${month} 月 ${day} 日`;
  }

  if (!waiting) {
    $('seatWait').hidden = true;
    $('seatApp').hidden = false;
    $('seatDemo').hidden = !demo;
  }

  const show = id => {
    run++;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    steps.forEach(s => { $(s).hidden = s !== id; });
    // 查到之後把那一步捲到最上面，帶路時整張平面圖都在畫面裡
    (id === 'seatAsk' ? $('seat') : id === 'seatWalk' ? svg : $(id)).scrollIntoView();
  };
  const restart = () => { show('seatAsk'); input.value = ''; input.focus({ preventScroll: true }); };
  document.querySelectorAll('#seat [data-reset]').forEach(b => b.addEventListener('click', restart));

  const find = async name => {
    if (demo) {
      await new Promise(r => setTimeout(r, still ? 0 : 700));
      const same = SAMPLE.guests.filter(g => g.name === name);
      return { ok: true, guests: same.length ? same : SAMPLE.guests.filter(g => name.length > 1 && g.name.includes(name)), plan: SAMPLE.plan };
    }
    return ask(name);
  };

  const ask = async name => {
    // 用 text/plain 送，Apps Script 才不會被瀏覽器的跨網域檢查擋下
    const res = await fetch(CONFIG.seatEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ name })
    });
    const data = await res.json();
    if (!data.ok) throw new Error('lookup failed');
    // Google 存過的 Excel 會把 5 寫成 5.0，這裡改回來
    const whole = v => String(v).replace(/^(\d+)\.0+$/, '$1');
    data.guests.forEach(g => { ['name', 'table', 'note'].forEach(k => { g[k] = whole(g[k] ?? ''); }); });
    data.plan = (data.plan || []).map(r => r.map(whole));
    return data;
  };

  // 座位表裡還有「範例」的人，就是真的名單還沒填好，繼續顯示示範提示。範例刪掉之後提示會自己消失
  if (!demo && !waiting) {
    new IntersectionObserver((seen, eye) => {
      if (!seen.some(s => s.isIntersecting)) return;
      eye.disconnect();
      ask('範例').then(d => { $('seatDemo').hidden = !d.many && !d.guests.length; }).catch(() => {});
    }, { rootMargin: '1200px' }).observe($('seat'));
  }

  input.addEventListener('input', () => { msg.textContent = ''; });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (go.disabled) return;
    const name = input.value.replace(/\s+/g, '');
    if (!name) { msg.textContent = '先寫上姓名喔'; return; }
    input.blur();
    go.disabled = true;
    msg.textContent = '';
    $('seatSay').textContent = '聞聞看';
    document.querySelector('.ruby').classList.add('look');
    try {
      const data = await find(name);
      plan = data.plan || [];
      if (data.many) msg.textContent = '名字相近的人很多，請寫完整的姓名。';
      else if (!data.guests.length) msg.textContent = '找不到這個名字，試試看喜帖上寫的全名，或直接問新人。';
      else if (data.guests.length > 1) choose(data.guests);
      else open(data.guests[0]);
    } catch {
      msg.textContent = '現在查不到，請稍後再試一次，或直接問新人。';
    }
    go.disabled = false;
    $('seatSay').textContent = '我幫你找座位';
    document.querySelector('.ruby').classList.remove('look');
  });

  const choose = guests => {
    $('seatList').replaceChildren(...guests.map(g => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = g.name;
      if (g.note) b.append(Object.assign(document.createElement('small'), { textContent: g.note }));
      b.addEventListener('click', () => open(g));
      return b;
    }));
    $('pickSub').textContent = `名字相近的有 ${guests.length} 位，點一下你自己`;
    show('seatPick');
    $('seatPick').querySelector('h3').focus({ preventScroll: true });
  };

  // 桌號像轉盤一樣跳幾下，愈跳愈慢，停下來時灑出彩紙
  const COLORS = ['#dfa9c0', '#bcc7e8', '#efe1b8', '#bfd2c4', '#bda3d9'];
  const title = t => /^\d+[A-Za-z]?$/.test(t) ? t + ' 桌' : t;
  const roll = to => {
    const box = $('hitTable'), pool = [...new Set(plan.flat())].filter(v => /^\d+$/.test(v));
    box.setAttribute('aria-label', to);
    box.classList.remove('landed');
    const land = () => { box.textContent = to; box.classList.add('landed'); };
    if (still || pool.length < 2) { land(); return; }
    let n = 0, gap = 45;
    const next = () => {
      if (++n > 11) { land(); burst(); return; }
      box.textContent = title(pool[Math.floor(Math.random() * pool.length)]);
      timer = setTimeout(next, gap *= 1.13);
    };
    next();
  };
  const burst = () => {
    $('burst').replaceChildren(...Array.from({ length: 18 }, (_, i) => {
      const p = document.createElement('i');
      p.style.cssText = `background:${COLORS[i % 5]};--x:${Math.round(Math.random() * 260 - 130)}px;--y:${Math.round(-40 - Math.random() * 90)}px;--r:${Math.round(Math.random() * 540 - 270)}deg;animation-delay:${(Math.random() * .15).toFixed(2)}s`;
      return p;
    }));
  };

  const open = g => {
    hit = g;
    $('hitName').textContent = $('walkName').textContent = g.name;
    $('hitNote').replaceChildren(...[`為你留了 ${g.seats || 1} 個位子`, g.kids ? `兒童座椅 ${g.kids} 張` : '', g.veg ? `素食 ${g.veg} 份` : ''].filter(Boolean).map(t => Object.assign(document.createElement('span'), { textContent: t })));
    $('hitMates').textContent = g.mates && g.mates.length ? '同桌還有 ' + g.mates.join('、') : '';
    $('hitMates').classList.add('plain');
    $('walkSub').textContent = `沿著腳印走到 ${title(g.table)}`;
    // 名單上的桌號不在平面圖裡，就沒有票根可以撕
    $('seeMap').hidden = !plan.flat().includes(g.table);
    $('pass').classList.remove('torn');
    show('seatHit');
    $('burst').replaceChildren();
    $('hitTable').focus({ preventScroll: true });
    roll(title(g.table));
  };

  const go2 = () => {
    const at = draw();   // 先畫好，捲動的位置才算得準
    show('seatWalk');
    $('seatWalk').querySelector('h3').focus({ preventScroll: true });
    if (at) walk(at);
  };
  $('seeMap').addEventListener('click', () => {
    if ($('pass').classList.contains('torn')) return;
    $('pass').classList.add('torn');
    clearTimeout(timer);
    timer = setTimeout(go2, still ? 0 : 750);
  });
  $('toPass').addEventListener('click', () => open(hit));
  $('walkAgain').addEventListener('click', () => { const at = draw(); if (at) walk(at); });

  /* 平面圖 */
  const W = 60, H = 96, R = 27, PAD = 16, ART = 'assets/img/park/';
  const pic = (name, x, y, w, parent = svg) => el('image', { href: `${ART}${name}.svg${still ? '#still' : ''}`, x: x - w / 2, y: y - w, width: w, height: w }, parent);
  const el = (tag, attrs, parent = svg) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    parent.append(n);
    return n;
  };
  const isTable = v => /^\d+[A-Za-z]?$/.test(v) || v.endsWith('桌');

  // 畫桌子，回傳 { me, door, tables, spots }。平面圖上沒有這一桌就回傳 null
  const draw = () => {
    run++;
    cancelAnimationFrame(frame);
    svg.replaceChildren();
    svg.classList.remove('there');
    const cols = Math.max(0, ...plan.map(r => r.length)), tables = [], areas = new Map();
    plan.forEach((row, r) => row.forEach((v, c) => {
      if (!v) return;
      const a = areas.get(v) || { v, c0: c, c1: c, r0: r, r1: r };
      areas.set(v, { v, c0: Math.min(a.c0, c), c1: Math.max(a.c1, c), r0: Math.min(a.r0, r), r1: Math.max(a.r1, r) });
    }));
    // 同樣的字佔好幾格（合併儲存格）就算一個，畫在正中間
    areas.forEach((a, v) => {
      if (!isTable(v)) return;
      areas.delete(v);
      tables.push({ v, x: (a.c0 + a.c1 + 1) / 2 * W, y: (a.r0 + a.r1 + 1) / 2 * H });
    });
    const me = tables.find(t => t.v === hit.table);
    if (!me) return null;
    svg.setAttribute('viewBox', `${-PAD} ${-PAD} ${cols * W + PAD * 2} ${plan.length * H + PAD * 2}`);
    const spots = [...areas.values()].map(a => ({ v: a.v, x: a.c0 * W + 5, y: a.r0 * H + 28, w: (a.c1 - a.c0 + 1) * W - 10, h: (a.r1 - a.r0 + 1) * H - 56 }));
    const ground = el('g', {});
    // 舞台是城堡，入口是彩虹大門，其他地方是米色牌子
    spots.forEach(s => {
      const g = el('g', { class: 'spot' }), x = s.x + s.w / 2, y = s.y + s.h / 2;
      const art = { 舞台: 'ride-ceremony', 入口: 'ride-info' }[s.v];
      if (art) pic(art, x, y + 26, 84, g);
      const w = art ? 52 : s.w, h = art ? 22 : s.h, cy = art ? y + 32 : y;
      el('rect', { x: x - w / 2, y: cy - h / 2, width: w, height: h, rx: 11 }, g);
      el('text', { x, y: cy + 1 }, g).textContent = s.v;
    });
    // 桌子是從上面看的條紋棚頂
    tables.forEach((t, i) => {
      t.g = el('g', { class: 'tb', style: `--c:${COLORS[i % 5]};animation-delay:${i * .04}s` });
      el('circle', { cx: t.x, cy: t.y, r: R, class: 'top' }, t.g);
      for (let k = 0; k < 6; k++) {
        const p = a => `${(t.x + Math.cos(a) * R).toFixed(1)} ${(t.y + Math.sin(a) * R).toFixed(1)}`, a = k * Math.PI / 3;
        el('path', { d: `M${t.x} ${t.y}L${p(a)}A${R} ${R} 0 0 1 ${p(a + Math.PI / 6)}Z` }, t.g);
      }
      el('circle', { cx: t.x, cy: t.y, r: 16.5, class: 'no' }, t.g);
      el('text', { x: t.x, y: t.y + 1, class: t.v.length > 2 || t.v.endsWith('桌') ? 'long' : '' }, t.g).textContent = t.v;
    });
    const d = spots.find(s => s.v === '入口');
    return { me, tables, spots, ground, door: d && { x: d.x + d.w / 2, y: d.y + d.h / 2 + 6 }, cols };
  };

  // 從入口走最近、沒有桌子擋住的直走道，到那一桌下方的橫走道，再走到桌前
  const route = ({ me, tables, spots, door, cols }) => {
    const lane = me.y + H / 2;
    if (!door) return [[me.x, lane + 1], [me.x, lane]];
    const [y0, y1] = [Math.min(door.y, lane), Math.max(door.y, lane)];
    const free = x => tables.every(t => Math.abs(t.x - x) > R + 2 || t.y < y0 - R || t.y > y1 + R) &&
      spots.every(s => s.v === '入口' || x < s.x - 4 || x > s.x + s.w + 4 || s.y > y1 || s.y + s.h < y0);
    const xs = [door.x, ...Array.from({ length: cols * 2 + 1 }, (_, i) => i * W / 2)].sort((a, b) => Math.abs(a - door.x) - Math.abs(b - door.x));
    const x = xs.find(free) ?? door.x;
    return [[door.x, door.y], [x, door.y], [x, lane], [me.x, lane]].filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1);
  };

  const walk = at => {
    const mine = run, pts = route(at);
    const d = 'M' + pts.map(p => p.join(' ')).join('L');
    // 小路鋪在桌子下面，兩旁的空位種樹
    at.ground.replaceChildren();
    el('path', { d, class: 'road edge' }, at.ground);
    const path = el('path', { d, class: 'road' }, at.ground), long = path.getTotalLength();
    const near = (x, y) => { for (let s = 0; s <= long; s += 8) { const p = path.getPointAtLength(s); if (Math.hypot(p.x - x, p.y - y) < 40) return true; } return false; };
    plan.forEach((row, r) => { for (let c = 0; c < at.cols; c++) if (!row[c] && (c < 2 || c > at.cols - 3)) { const x = (c + .5) * W, y = (r + .5) * H; if (!near(x, y)) pic(c % 2 ? 'tree2' : 'tree1', x, y + 24, c % 2 ? 44 : 50, at.ground); } });
    const aim = el('circle', { cx: at.me.x, cy: at.me.y, r: R + 4, class: 'aim' });
    const paws = el('g', {}), dw = 38, dh = 47.5, dog = el('image', { href: 'assets/img/ruby.webp', width: dw, height: dh });
    const place = (s, hop) => {
      const p = path.getPointAtLength(s);
      dog.setAttribute('x', p.x - dw / 2);
      dog.setAttribute('y', p.y + 13 - dh - hop);
    };
    let side = 1, last = 0;
    const paw = s => {
      const p = path.getPointAtLength(s), q = path.getPointAtLength(Math.max(0, s - 2));
      const a = Math.atan2(p.y - q.y, p.x - q.x);
      const g = el('g', { class: 'paw', transform: `translate(${p.x - Math.sin(a) * 4 * side} ${p.y + Math.cos(a) * 4 * side}) rotate(${a * 180 / Math.PI + 90}) scale(1.15)` }, paws);
      [[0, 1, 2], [-2.6, -1.8, 1], [-.9, -3, 1], [.9, -3, 1], [2.6, -1.8, 1]].forEach(([cx, cy, r]) => el('circle', { cx, cy, r }, g));
      side = -side;
    };
    const arrive = () => {
      place(long, 0);
      aim.remove();
      at.me.g.classList.add('me');
      svg.classList.add('there');
      const { x, y } = at.me, end = path.getPointAtLength(long), dir = end.x < at.cols * W / 2 ? 1 : -1;
      if (!still) {
        el('circle', { cx: x, cy: y, r: R + 2, class: 'ring' });
        pic('firework1', x - 40, y - 4, 46);
        pic('firework2', x + 40, y - 4, 46);
        [-14, 0, 14].forEach((dx, i) => el('path', { d: 'M0 4C-5 0-6-3-5-5-4-7-1-7 0-5 1-7 4-7 5-5 6-3 5 0 0 4Z', class: 'love', style: `animation-delay:${i * .15}s` }, el('g', { transform: `translate(${x + dx} ${y - R - 4}) scale(1.4)` })));
        if (navigator.vibrate) navigator.vibrate(18);
      }
      const say = el('g', { class: 'say' }, el('g', { transform: `translate(${end.x + dir * 55} ${end.y - 2})` }));
      el('path', { d: `M${-dir * 22} -4L${-dir * 33} 1L${-dir * 22} 6Z` }, say);
      el('rect', { x: -26, y: -13, width: 52, height: 26, rx: 13 }, say);
      el('text', { x: 0, y: 1 }, say).textContent = '到了！';
    };
    if (still || long < 4) { for (let s = 12; s < long; s += 12) paw(s); arrive(); return; }
    place(0, 0);
    let from = 0;
    const time = Math.min(5000, 1500 + long * 6);
    const step = now => {
      if (mine !== run) return;
      from = from || now + 500;
      const k = Math.min(1, Math.max(0, (now - from) / time)), s = long * (k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
      place(s, k > 0 && k < 1 ? Math.abs(Math.sin((now - from) / 120)) * 5 : 0);
      while (s - last > 12) { last += 12; paw(last); }
      if (k < 1) frame = requestAnimationFrame(step); else arrive();
    };
    frame = requestAnimationFrame(step);
  };
}
