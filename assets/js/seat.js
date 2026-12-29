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
  const steps = ['seatAsk', 'seatPick', 'seatHit'];
  const form = $('seatForm'), input = $('seatName'), go = $('seatGo'), msg = $('seatMsg'), svg = $('plan');
  let plan = [], hit = null, frame = 0, run = 0;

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
    steps.forEach(s => { $(s).hidden = s !== id; });
    $('seat').scrollIntoView();
  };
  const restart = () => { show('seatAsk'); input.value = ''; input.focus({ preventScroll: true }); };
  document.querySelectorAll('#seat .again').forEach(b => b.addEventListener('click', restart));

  const find = async name => {
    if (demo) {
      await new Promise(r => setTimeout(r, still ? 0 : 700));
      const same = SAMPLE.guests.filter(g => g.name === name);
      return { ok: true, guests: same.length ? same : SAMPLE.guests.filter(g => name.length > 1 && g.name.includes(name)), plan: SAMPLE.plan };
    }
    // 用 text/plain 送，Apps Script 才不會被瀏覽器的跨網域檢查擋下
    const res = await fetch(CONFIG.seatEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ name })
    });
    const data = await res.json();
    if (!data.ok) throw new Error('lookup failed');
    return data;
  };

  input.addEventListener('input', () => { msg.textContent = ''; });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (go.disabled) return;
    const name = input.value.replace(/\s+/g, '');
    if (!name) { msg.textContent = '先寫上姓名喔'; return; }
    input.blur();
    go.disabled = true;
    msg.textContent = '';
    $('seatSay').textContent = '聞聞看⋯';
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
    show('seatPick');
    $('seatPick').querySelector('h3').focus({ preventScroll: true });
  };

  const open = g => {
    hit = g;
    $('hitName').textContent = g.name;
    $('hitTable').textContent = /^\d+$/.test(g.table) ? g.table + ' 桌' : g.table;
    $('hitNote').textContent = [`為你留了 ${g.seats || 1} 個位子`, g.kids ? `兒童座椅 ${g.kids} 張` : '', g.veg ? `素食 ${g.veg} 份` : ''].filter(Boolean).join('，');
    $('hitMates').textContent = g.mates && g.mates.length ? '同桌還有 ' + g.mates.join('、') : '';
    $('hitMates').classList.add('plain');
    show('seatHit');
    $('hitTable').focus({ preventScroll: true });
    const at = draw();
    $('seatMap').hidden = !at;
    if (!at) return;
    // 平面圖捲進畫面，盧比才出發
    const mine = run, seen = new IntersectionObserver(es => {
      if (mine !== run) seen.disconnect();
      else if (es.some(e => e.isIntersecting)) { seen.disconnect(); walk(at); }
    }, { threshold: .5 });
    seen.observe(svg);
  };
  $('walkAgain').addEventListener('click', () => { const at = draw(); if (at) walk(at); });

  /* 平面圖 */
  const W = 60, H = 80, R = 21, PAD = 16;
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
    const spots = [...areas.values()].map(a => ({ v: a.v, x: a.c0 * W + 5, y: a.r0 * H + 20, w: (a.c1 - a.c0 + 1) * W - 10, h: (a.r1 - a.r0 + 1) * H - 40 }));
    spots.forEach(s => {
      const g = el('g', { class: 'spot' });
      el('rect', { x: s.x, y: s.y, width: s.w, height: s.h, rx: 4 }, g);
      el('text', { x: s.x + s.w / 2, y: s.y + s.h / 2 }, g).textContent = s.v;
    });
    tables.forEach(t => {
      t.g = el('g', { class: 'tb' });
      el('circle', { cx: t.x, cy: t.y, r: R }, t.g);
      el('text', { x: t.x, y: t.y + 1, class: t.v.length > 2 || t.v.endsWith('桌') ? 'long' : '' }, t.g).textContent = t.v;
    });
    const d = spots.find(s => s.v === '入口');
    return { me, tables, spots, door: d && { x: d.x + d.w / 2, y: d.y + d.h / 2 }, cols };
  };

  // 從入口走最近、沒有桌子擋住的直走道，到那一桌下方的橫走道，再走到桌前
  const route = ({ me, tables, spots, door, cols }) => {
    const lane = me.y + H / 2;
    if (!door) return [[me.x, lane + 1], [me.x, lane]];
    const [y0, y1] = [Math.min(door.y, lane), Math.max(door.y, lane)];
    const free = x => tables.every(t => Math.abs(t.x - x) > R + 6 || t.y < y0 - R || t.y > y1 + R) &&
      spots.every(s => s.v === '入口' || x < s.x - 4 || x > s.x + s.w + 4 || s.y > y1 || s.y + s.h < y0);
    const xs = [door.x, ...Array.from({ length: cols * 2 + 1 }, (_, i) => i * W / 2)].sort((a, b) => Math.abs(a - door.x) - Math.abs(b - door.x));
    const x = xs.find(free) ?? door.x;
    return [[door.x, door.y], [x, door.y], [x, lane], [me.x, lane]].filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1);
  };

  const walk = at => {
    const mine = run, pts = route(at);
    const path = el('path', { d: 'M' + pts.map(p => p.join(' ')).join('L'), class: 'trail' });
    const paws = el('g', {}), long = path.getTotalLength();
    const dw = 40, dh = 50, dog = el('image', { href: 'assets/img/ruby.webp', width: dw, height: dh });
    const place = (s, hop) => {
      const p = path.getPointAtLength(s);
      dog.setAttribute('x', p.x - dw / 2);
      dog.setAttribute('y', p.y + 14 - dh - hop);
    };
    let side = 1, last = 0;
    const paw = s => {
      const p = path.getPointAtLength(s), q = path.getPointAtLength(Math.max(0, s - 2));
      const a = Math.atan2(p.y - q.y, p.x - q.x);
      const g = el('g', { class: 'paw', transform: `translate(${p.x - Math.sin(a) * 4 * side} ${p.y + Math.cos(a) * 4 * side}) rotate(${a * 180 / Math.PI + 90}) scale(1.15)` }, paws);
      [[0, 1, 2], [-2.6, -1.8, 1], [-.9, -3, 1], [.9, -3, 1], [2.6, -1.8, 1]].forEach(([cx, cy, r]) => el('circle', { cx, cy, r }, g));
      side = -side;
    };
    const arrive = () => { place(long, 0); at.me.g.classList.add('me'); svg.classList.add('there'); };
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
