'use strict';

/* 要改婚禮設定，改這一段就好 */
const CONFIG = {
  // 倒數目標（台灣時間）：證婚開始
  weddingAt: '2027-05-02T10:30:00+08:00',

  // 月曆：2027/5/1 是星期六，所以前面空 6 格
  calendar: { days: 31, blanks: 6, highlight: 2 },

  // 出席回覆的 Google Apps Script 網址。空白時，不會出現「出席回覆」車廂
  rsvpEndpoint: ''
};

const $ = id => document.getElementById(id);
const root = document.documentElement;
const query = new URLSearchParams(location.search);

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* 開場：點一下或滑一下，撕開票根 */
{
  const tear = () => {
    if (!root.classList.contains('closed')) return;
    root.classList.replace('closed', 'opening');
    setTimeout(() => root.classList.replace('opening', 'open'), still ? 750 : 1750);
  };
  $('env').addEventListener('click', tear);
  $('env').addEventListener('pointerup', tear);
}

/* 摩天輪：依照 #pages 裡的 article 產生車廂 */
{
  if (CONFIG.rsvpEndpoint || query.get('preview') === 'rsvp') $('rsvp').removeAttribute('data-off');
  document.querySelectorAll('.page[data-off]').forEach(p => p.remove());

  const wheel = $('wheel'), home = $('home');
  const rim = wheel.querySelector('.rim'), sun = wheel.querySelector('.sun');
  const pages = [...document.querySelectorAll('.page')];
  const gap = 360 / pages.length;
  const rad = Math.PI / 180;

  // 輪框和輪輻用細線畫，加一點起伏，看起來才像手畫的
  const at = (deg, r) => `${(Math.sin(deg * rad) * r).toFixed(2)} ${(-Math.cos(deg * rad) * r).toFixed(2)}`;
  const ring = (r, seed) => 'M' + Array.from({ length: 72 }, (_, i) => {
    const t = i * 5 * rad;
    return at(i * 5, r + .45 * Math.sin(3 * t + seed) + .3 * Math.sin(7 * t + seed * 2));
  }).join('L') + 'Z';
  const spokes = pages.length * 2;
  let lines = ring(100, 1) + ring(97.6, 4) + ring(86, 2), ties = '', dots = '';
  for (let i = 0; i < spokes; i++) {
    const a = i * 360 / spokes, b = a + 360 / spokes;
    lines += `M${at(a - .7, 44)}L${at(a - .5, 97)}M${at(a + .9, 44)}L${at(a + .6, 97)}`;
    for (let k = 0; k < 3; k++) {
      const c = a + (b - a) * k / 3, d = a + (b - a) * (k + 1) / 3;
      ties += `M${at(c, 86)}L${at((c + d) / 2, 97.6)}L${at(d, 86)}`;
    }
  }
  for (let i = 0; i < 40; i++) {
    const [x, y] = at(i * 9 + 4.5, 103.4).split(' ');
    dots += `<circle cx="${x}" cy="${y}" r="1.1"/>`;
  }
  rim.innerHTML = `<g fill="none" stroke="#2c2623" stroke-linejoin="round"><path stroke-width=".7" d="${lines}"/><path stroke-width=".45" d="${ties}"/></g><g fill="#9b1c25">${dots}</g>`;

  const cabins = pages.map(page => {
    const words = page.dataset.label.split('|');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = words.length === 1 ? 'gon one' : 'gon';
    b.innerHTML = '<svg viewBox="-45 -6 90 100" aria-hidden="true"><use href="#gondola"/></svg><span></span>';
    words.forEach((w, i) => b.lastChild.append(...(i ? [document.createElement('br'), w] : [w])));
    b.setAttribute('aria-label', page.querySelector('h2').textContent);
    b.addEventListener('click', () => ride(page));
    wheel.append(b);
    return b;
  });

  let angle = 0, radius = 0, current = null, turning = false, resting = false, pushed = false;
  const place = () => {
    rim.style.transform = `rotate(${angle}deg)`;
    cabins.forEach((b, i) => {
      const t = (angle + i * gap) * rad;
      b.style.transform = `translate(${(Math.sin(t) * radius).toFixed(2)}px,${(-Math.cos(t) * radius).toFixed(2)}px)`;
    });
  };
  const measure = () => { radius = sun.offsetWidth / 1.6; place(); };
  new ResizeObserver(measure).observe(sun);
  measure();

  // 平常慢慢轉，手指或滑鼠碰到車廂時先停下來，才點得到
  let last = performance.now();
  const spin = now => {
    const dt = Math.min(now - last, 50);
    last = now;
    if (!turning && !resting && !current && root.classList.contains('open')) { angle = (angle + dt * 0.0036) % 360; place(); }
    requestAnimationFrame(spin);
  };
  if (!still) requestAnimationFrame(spin);
  wheel.addEventListener('pointerover', e => { if (e.target.closest('.gon')) resting = true; });
  wheel.addEventListener('pointerout', () => { resting = false; });
  wheel.addEventListener('focusin', e => { resting = e.target.matches(':focus-visible'); });
  wheel.addEventListener('focusout', () => { resting = false; });

  // 把選到的車廂轉到最下面的上車處，再打開
  const ride = page => {
    if (turning || current) return;
    const go = () => { turning = false; pushed = true; location.hash = page.id; };
    if (still) { go(); return; }
    turning = true;
    const from = angle, by = ((180 - angle - pages.indexOf(page) * gap) % 360 + 360) % 360;
    const move = by > 180 ? by - 360 : by, time = 500 + Math.abs(move) * 4, start = performance.now();
    const step = now => {
      const t = Math.min(Math.max((now - start) / time, 0), 1);
      angle = from + move * (t < .5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);
      place();
      if (t < 1) requestAnimationFrame(step); else go();
    };
    requestAnimationFrame(step);
  };

  // 網址的 #id 決定開哪個車廂，所以手機的「上一頁」會回到摩天輪
  const show = () => {
    const page = pages.find(p => '#' + p.id === location.hash) || null;
    if (page === current) return;
    const old = current;
    current = page;
    if (old) old.classList.remove('on', 'grow');
    home.inert = !!page;
    if (page) {
      if (!old) {
        const r = cabins[pages.indexOf(page)].getBoundingClientRect();
        page.style.setProperty('--x', r.left + r.width / 2 + 'px');
        page.style.setProperty('--y', r.top + r.height / 2 + 'px');
        page.classList.add('grow');
      }
      page.classList.add('on');
      page.scrollTop = 0;
      page.querySelector('h2').focus({ preventScroll: true });
    } else {
      pushed = false;
      if (old) cabins[pages.indexOf(old)].focus({ preventScroll: true });
    }
  };
  const close = () => {
    if (pushed) { history.back(); return; }
    history.replaceState(null, '', location.pathname + location.search);
    show();
  };
  pages.forEach((page, i) => {
    page.addEventListener('animationend', e => { if (e.target === page) page.classList.remove('grow'); });
    page.querySelector('.close').addEventListener('click', close);
    const next = pages[(i + 1) % pages.length];
    const box = document.createElement('div'), b = document.createElement('button');
    box.className = 'next';
    b.type = 'button';
    b.textContent = '下一個車廂：' + next.querySelector('h2').textContent;
    b.addEventListener('click', () => { history.replaceState(null, '', '#' + next.id); show(); });
    box.append(b);
    page.append(box);
  });
  addEventListener('hashchange', show);
  addEventListener('popstate', show);
  addEventListener('keydown', e => { if (e.key === 'Escape' && current) close(); });
  show();
}

/* 月曆 */
{
  const { days, blanks, highlight } = CONFIG.calendar;
  $('cal').innerHTML = [
    ...[...'日一二三四五六'].map(d => `<span class="w">${d}</span>`),
    ...Array(blanks).fill('<span></span>'),
    ...Array.from({ length: days }, (_, i) => `<span${i + 1 === highlight ? ' class="on"' : ''}>${i + 1}</span>`)
  ].join('');
}

/* 倒數 */
{
  const target = Date.parse(CONFIG.weddingAt);
  const cell = k => document.querySelector(`[data-cd="${k}"]`);
  const tick = () => {
    const s = Math.floor((target - Date.now()) / 1000);
    if (s <= 0) {
      $('cd').hidden = true;
      $('cdTitle').textContent = s > -86400 ? '就是今天，新莊典華見' : '謝謝你來參加我們的婚禮';
      return;
    }
    const pad = n => String(n).padStart(2, '0');
    cell('d').textContent = Math.floor(s / 86400);
    cell('h').textContent = pad(Math.floor(s % 86400 / 3600));
    cell('m').textContent = pad(Math.floor(s % 3600 / 60));
    cell('s').textContent = pad(s % 60);
    setTimeout(tick, 1000 - Date.now() % 1000);
  };
  tick();
}

/* 出席回覆 */
if ($('form')) {
  const form = $('form'), msg = $('msg'), send = $('send');
  const count = { seats: 1, veg: 0, kidChairs: 0 };
  const steps = [...document.querySelectorAll('.step')];

  // 吃素和兒童座椅都算在出席人數裡，所以不能超過出席人數
  const draw = () => steps.forEach(el => {
    const { key, min, max } = el.dataset;
    const top = key === 'seats' ? +max : Math.min(+max, count.seats);
    count[key] = Math.min(count[key], top);
    el.querySelector('output').textContent = count[key];
    const [minus, plus] = el.querySelectorAll('button');
    minus.disabled = count[key] <= +min;
    plus.disabled = count[key] >= top;
  });
  steps.forEach(el => {
    const name = el.querySelector('span').firstChild.textContent;
    el.insertAdjacentHTML('beforeend', `<button type="button" aria-label="減少${name}">−</button><output></output><button type="button" aria-label="增加${name}">＋</button>`);
    el.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => {
      count[el.dataset.key] += i ? 1 : -1;
      draw();
    }));
  });
  draw();

  form.addEventListener('change', () => { $('extra').hidden = !$('yes').checked; });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (send.disabled) return;
    if (!CONFIG.rsvpEndpoint) { msg.textContent = '這是預覽畫面，資料沒有送出。'; return; }
    const going = $('yes').checked;
    send.disabled = true;
    msg.textContent = '送出中⋯';
    try {
      // 用 text/plain 送，Apps Script 才不會被瀏覽器的跨網域檢查擋下
      const res = await fetch(CONFIG.rsvpEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          name: $('name').value.trim(),
          phone: $('phone').value.trim(),
          attend: going ? '會出席' : '無法出席',
          seats: going ? count.seats : 0,
          veg: going ? count.veg : 0,
          kidChairs: going ? count.kidChairs : 0,
          wish: $('wish').value.trim()
        })
      });
      if (!(await res.json()).ok) throw new Error('not saved');
      const done = document.createElement('p');
      done.textContent = '收到了，謝謝你！';
      form.replaceWith(done);
    } catch {
      send.disabled = false;
      msg.textContent = '沒有送出成功，麻煩稍後再試一次，或直接傳訊息告訴我們。';
    }
  });
}
