'use strict';

/* 收問卷的 Google Apps Script 網址。空白時只能預覽，資料不會送出 */
const ENDPOINT = '';

const $ = id => document.getElementById(id);
const all = (s, el = document) => [...el.querySelectorAll(s)];
const form = $('form'), KEY = 'happy-train-draft';
const count = { seats: null, veg: 0, kidChairs: 0 };
const val = k => (form.elements[k].value || '').trim();
const wants = kind => {
  const t = val('ticket');
  return t === '電子＋紙本' || t === (kind === 'digital' ? '電子喜帖' : '紙本喜帖');
};

/* 只看題目自己有沒有被收起來 */
const questions = all('[data-q]');
const shown = () => questions.filter(q => !q.hidden);
const filled = q => {
  const k = q.dataset.q;
  if (k === 'seats') return count.seats !== null;
  if (k in count) return true;
  if (k === 'sendTo') return all('.text:not([hidden]) input,.text:not([hidden]) textarea', q).every(i => i.value.trim());
  return !!val(k);
};

/* 數量按鈕。座位沒有預設值，免得有人沒看到就送出 */
const steps = all('.step');
steps.forEach(el => {
  const { key, min, label } = el.dataset;
  el.innerHTML = `<button type="button" aria-label="減少${label}">−</button><output></output><button type="button" aria-label="增加${label}">＋</button>`;
  all('button', el).forEach((b, i) => b.addEventListener('click', () => {
    count[key] = count[key] === null ? +min : count[key] + (i ? 1 : -1);
    changed(el);
  }));
});

const draw = () => {
  const away = val('attend') === '無法出席';
  all('[data-going]').forEach(el => { el.hidden = away; });
  all('[data-for]').forEach(el => { el.hidden = !wants(el.dataset.for); });
  $('sendTo').hidden = !wants('digital') && !wants('paper');

  // 素食和兒童椅都算在總人數裡，所以不能超過座位數
  steps.forEach(el => {
    const { key, min, max, unit } = el.dataset;
    const top = key === 'seats' || count.seats === null ? +max : Math.min(+max, count.seats);
    if (count[key] !== null) count[key] = Math.min(count[key], top);
    const n = count[key], [minus, plus] = all('button', el);
    el.querySelector('output').textContent = n === null ? '按＋選擇' : `${n} ${unit}`;
    minus.disabled = n === null || n <= +min;
    plus.disabled = n !== null && n >= top;
  });

  const list = shown();
  list.forEach((q, i) => { q.querySelector('legend').dataset.n = String(i + 1).padStart(2, '0'); });
  // 素食和兒童椅預設 0，等座位填了才算完成；留言是選填，不計入
  const need = list.filter(q => q.dataset.q !== 'wish');
  const done = need.filter(q => (['veg', 'kidChairs'].includes(q.dataset.q) ? count.seats !== null : filled(q))).length;
  document.querySelector('.track').style.setProperty('--p', done / need.length);
  $('left').textContent = done === need.length ? '可以發車了' : `還有 ${need.length - done} 題`;
};

const clearError = q => { q.classList.remove('bad'); all('.err', q).forEach(e => e.remove()); };
const save = () => {
  const data = { count };
  for (const el of form.elements) if (el.name && (el.type !== 'radio' || el.checked)) data[el.name] = el.value;
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
};
const changed = el => {
  const q = el.closest('[data-q]');
  if (q && filled(q)) clearError(q);
  draw();
  save();
};
form.addEventListener('input', e => changed(e.target));

try {
  const old = JSON.parse(localStorage.getItem(KEY) || '{}');
  Object.keys(count).forEach(k => { if (Number.isInteger(old.count?.[k])) count[k] = old.count[k]; });
  for (const k of ['name', 'attend', 'train', 'side', 'travel', 'contact', 'ticket', 'digitalTo', 'paperName', 'paperAddress', 'wish'])
    if (typeof old[k] === 'string') form.elements[k].value = old[k];
} catch {}
draw();

const answers = () => {
  const going = val('attend') === '會出席';
  return {
    name: val('name'), attend: val('attend'), train: going ? val('train') : '', side: val('side'),
    seats: going ? count.seats : 0, veg: going ? count.veg : 0, kidChairs: going ? count.kidChairs : 0,
    travel: going ? val('travel') : '', contact: val('contact'), ticket: val('ticket'),
    digitalTo: wants('digital') ? val('digitalTo') : '',
    paperName: wants('paper') ? val('paperName') : '', paperAddress: wants('paper') ? val('paperAddress') : '',
    wish: val('wish')
  };
};

const finish = d => {
  const going = d.attend === '會出席';
  $('thanks').textContent = going ? '登記完成，車票請收好！' : '收到您的祝福了！';
  $('see').hidden = !going;
  const rows = going
    ? [['乘客', d.name], ['班次', d.train], ['座位', `${d.seats} 位`], d.veg && ['素食', `${d.veg} 位`], d.kidChairs && ['兒童椅', `${d.kidChairs} 張`], ['月台', '新莊典華「北歐光境」廳']]
    : [['乘客', d.name], ['車票', '祝福已上車']];
  $('pass').replaceChildren(...rows.filter(Boolean).flatMap(([a, b]) => {
    const t = document.createElement('dt'), v = document.createElement('dd');
    t.textContent = a; v.textContent = b;
    return [t, v];
  }));
  $('note').hidden = !!ENDPOINT;
  $('before').hidden = true;
  document.querySelector('header').hidden = true;
  $('after').hidden = false;
  scrollTo(0, 0);
  $('thanks').focus({ preventScroll: true });
};

form.addEventListener('submit', async e => {
  e.preventDefault();
  const send = $('send'), msg = $('msg');
  if (send.disabled) return;
  msg.textContent = '';
  questions.forEach(clearError);
  const missing = shown().filter(q => q.dataset.q !== 'wish' && !filled(q));
  if (missing.length) {
    missing.forEach(q => {
      q.classList.add('bad');
      const p = document.createElement('p');
      p.className = 'err';
      p.textContent = '這題還沒填喔';
      q.querySelector('legend').after(p);
    });
    missing[0].scrollIntoView({ behavior: 'smooth', block: 'start' });
    msg.textContent = `還有 ${missing.length} 題沒填，填完就能發車。`;
    return;
  }
  const data = answers();
  if (ENDPOINT) {
    send.disabled = true;
    msg.textContent = '送出中⋯';
    try {
      // 用 text/plain 送，Apps Script 才不會被瀏覽器的跨網域檢查擋下
      const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(data) });
      if (!(await res.json()).ok) throw new Error('not saved');
    } catch {
      send.disabled = false;
      msg.textContent = '沒有送出成功，麻煩稍後再試一次，或直接傳訊息告訴我們。';
      return;
    }
    try { localStorage.removeItem(KEY); } catch {}
  }
  finish(data);
});
$('again').addEventListener('click', () => { try { localStorage.removeItem(KEY); } catch {} location.reload(); });

/* 預覽用的字型切換，正式網站不會出現 */
if (location.hostname !== 'norway-ching.github.io') {
  const css = {
    b: 'Courgette&family=LXGW+WenKai+TC:wght@700',
    c: 'Kalam&family=Iansui',
    d: 'Playpen+Sans&family=LXGW+Marker+Gothic'
  };
  const pick = f => {
    if (css[f]) {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = `https://fonts.googleapis.com/css2?family=${css[f]}&display=swap`;
      document.head.append(l);
      delete css[f];
    }
    document.documentElement.dataset.font = f;
    all('#fonts button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === f));
    try { localStorage.setItem('happy-train-font', f); } catch {}
  };
  $('fonts').hidden = false;
  document.body.classList.add('previewing');
  all('#fonts button').forEach(b => b.addEventListener('click', () => pick(b.dataset.f)));
  let f = 'a';
  try { f = localStorage.getItem('happy-train-font') || f; } catch {}
  pick(/^[abcd]$/.test(f) ? f : 'a');
}
