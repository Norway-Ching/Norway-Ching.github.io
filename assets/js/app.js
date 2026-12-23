'use strict';

/* 要改婚禮設定，改這一段就好 */
const CONFIG = {
  // 倒數目標（台灣時間）。入席時間確定後，把 00:00:00 換成入席時間
  weddingAt: '2027-05-02T00:00:00+08:00',

  // 月曆：2027/5/1 是星期六，所以前面空 6 格
  calendar: { days: 31, blanks: 6, highlight: 2 },

  // 出席回覆的 Google Apps Script 網址。空白時，表單和「回覆」按鈕都不會出現
  rsvpEndpoint: ''
};

const $ = id => document.getElementById(id);
const root = document.documentElement;
const query = new URLSearchParams(location.search);

/* 開場信封 */
$('env').addEventListener('click', () => {
  if (!root.classList.contains('closed')) return;
  root.classList.replace('closed', 'opening');
  setTimeout(() => root.classList.replace('opening', 'open'), 1700);
});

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
{
  const preview = query.get('preview') === 'rsvp';
  if (CONFIG.rsvpEndpoint || preview) document.querySelectorAll('[data-rsvp]').forEach(el => { el.hidden = false; });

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
