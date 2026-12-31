'use strict';

/* 要改婚禮設定，改這一段就好 */
const CONFIG = {
  // 倒數目標（台灣時間）：證婚開始
  weddingAt: '2027-05-02T10:30:00+08:00',

  // 月曆：2027/5/1 是星期六，所以前面空 6 格
  calendar: { days: 31, blanks: 6, highlight: 2 },

  // 出席回覆的 Google Apps Script 網址。空白時，不會出現「出席回覆」設施
  rsvpEndpoint: '',

  // 座位查詢的 Google Apps Script 網址。空白時用假名單示範，頁面上會註明
  seatEndpoint: 'https://script.google.com/macros/s/AKfycbwwL5EaU_wsbZ-39YNew_FjkCuslSuugoS0OtUEZ9-bMUaPopRTy1-eiE_ucDvVUpPwmA/exec',

  // 座位查詢的開放時間。空白時直接可以查。
  // 填 '2027-04-25T00:00:00+08:00' 就會改成「婚禮前一週開放查詢」，時間到了而且 seatEndpoint 有填，才開放
  seatOpensAt: ''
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
    const show = () => root.classList.replace('opening', 'open');
    // 盧比跳上來把票咬破，再跳上去拉繩子開布幕
    if (still) { $('curtain').hidden = true; setTimeout(show, 750); }
    else curtain(show);
  };
  $('env').addEventListener('click', tear);
  $('env').addEventListener('pointerup', tear);
}

/* 園區地圖：依照 #pages 裡的 article 產生設施 */
{
  if (CONFIG.rsvpEndpoint || query.get('preview') === 'rsvp') $('rsvp').removeAttribute('data-off');
  document.querySelectorAll('.page[data-off]').forEach(p => { if (p.id !== query.get('preview')) p.remove(); });

  const park = $('park'), home = $('home');
  const rideOf = page => page.dataset.ride || page.id;
  const pages = [...document.querySelectorAll('.page')];
  const art = 'assets/img/park/';
  // 彩虹大門是「溫馨小提醒」。還沒有內容時當裝飾，也佔一個位置
  const gate = pages.some(p => p.id === 'notes');
  park.classList.add($('rsvp') ? 'seven' : 'six');

  const spots = pages.map((page, n) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ride at-' + rideOf(page);
    const ride = `<img src="${art}ride-${rideOf(page)}.svg" width="140" height="140" alt="">`;
    b.innerHTML = (page.id === 'story' ? `<i class="big"><img class="turn" src="${art}rim.svg" width="220" height="220" alt="">${ride}<img class="face" src="assets/img/funny.jpg" width="1200" height="800" alt=""></i>` : ride) + '<span></span>';
    // 號碼就是往下滑的順序
    b.lastChild.innerHTML = `<b>${n + 1}</b>`;
    b.lastChild.append(page.querySelector('h2').textContent);
    b.addEventListener('click', () => goTo(page));
    park.append(b);
    return b;
  });

  // 樹、噴水池、氣球和煙火，只是裝飾。位置在 app.css
  [['tree1', 3], ['tree2', 4], ['parasol', 1], ['fountain', 1], ['balloon1', 1], ['balloon2', 1], ['firework1', 1], ['firework2', 1], ['ride-info', gate ? 0 : 1]].forEach(([name, n]) => {
    for (let i = 1; i <= n; i++) {
      const d = new Image();
      d.src = `${art}${name}.svg`;
      d.alt = '';
      d.className = `deco ${name} n${i}`;
      spots[0].before(d);
    }
  });

  // 手機設定「減少動態效果」時，插圖改用不動的版本
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) document.querySelectorAll(`img[src^="${art}"]`).forEach(img => { img.src = img.getAttribute('src') + '#still'; });

  const goTo = page => {
    if (location.hash === '#' + page.id) page.scrollIntoView();
    else location.hash = page.id;
  };
  const menu = $('menu'), tab = $('menuTab'), list = $('menuList');
  const welcome = $('welcome');
  let last = welcome;
  const fold = open => {
    menu.classList.toggle('open', open);
    tab.setAttribute('aria-expanded', open);
    tab.textContent = open ? '收起' : '選單';
  };
  const links = pages.map(page => {
    const li = document.createElement('li'), a = document.createElement('a'), img = new Image(70, 70);
    a.href = '#' + page.id;
    img.src = `${art}ride-${rideOf(page)}.svg#still`;
    img.alt = '';
    if (page.id === 'story') img.className = 'wheel';
    a.append(img, page.querySelector('h2').textContent);
    a.addEventListener('click', e => { e.preventDefault(); fold(false); goTo(page); });
    li.append(a);
    list.append(li);
    return a;
  });
  tab.addEventListener('click', () => fold(!menu.classList.contains('open')));
  addEventListener('pointerdown', e => { if (!menu.contains(e.target)) fold(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') fold(false); });

  $('toScroll').addEventListener('click', () => goTo(last));
  $('toMap').addEventListener('click', () => {
    history.replaceState(null, '', location.pathname + location.search);
    scrollTo(0, 0);
  });

  // 畫面中間是哪一段，就標示哪一段
  const mark = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const i = pages.indexOf(e.target);
    const away = e.target !== home;
    if (away) last = e.target;
    root.classList.toggle('reading', away);
    $('toMap').setAttribute('aria-pressed', !away);
    $('toScroll').setAttribute('aria-pressed', away);
    links.forEach((a, n) => { if (n === i) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    if (!away) fold(false);
  }), { rootMargin: '-45% 0px -54%' });
  [home, welcome, $('count'), ...pages].forEach(el => mark.observe(el));
  // 導覽圖滑出畫面後先停下動畫，省電
  new IntersectionObserver(es => home.classList.toggle('rest', !es[0].isIntersecting)).observe(home);
  // 手機的「上一頁」：回到上一個看的段落，或回到導覽圖
  const at = () => [welcome, $('count'), ...pages].find(p => '#' + p.id === location.hash);
  addEventListener('popstate', () => { if (at()) at().scrollIntoView(); else scrollTo(0, 0); });
  const start = at();
  if (start) start.scrollIntoView({ behavior: 'instant' });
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
