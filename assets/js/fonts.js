'use strict';

/* 選字型用的工具列，只有網址加 ?fonts=1 才會載入（賓客平常看不到）。
   選好的代號會寫進網址，例如 ?fonts=C2，把網址傳出去，對方看到的就是那一組。
   定案後：把字型寫進 app.css 的 --serif、--hand、--script，再刪掉這個檔案和 index.html 裡載入它的那行 */
{
  // 新人在「喜帖構想」列的三款英文字型。原字型是 Windows／Office 內建，手機上沒有，
  // 所以網頁用風格相近的免費字型，中文配相似風格。每種風格的第一個代號（A、B、C）已經傳給新人，不要改
  const STYLES = { A: 'Kristen ITC', B: 'Lucida Handwriting', C: 'MV Boli' };
  const HUNINN = ['Huninn', '粉圓'], WENKAI = ['LXGW WenKai TC', '霞鶩文楷'], IANSUI = ['Iansui', '芫荽'],
    MARKER = ['LXGW Marker Gothic', '霞鶩漫黑'], GOROUND = ['Chiron GoRound TC', '昭源環方'];
  const SETS = {
    A: ['Short Stack', HUNINN], A2: ['Schoolbell', MARKER], A3: ['Playpen Sans', GOROUND], A4: ['Mali', IANSUI],
    B: ['Courgette', WENKAI], B2: ['Merienda', IANSUI], B3: ['Lemonada', HUNINN], B4: ['Charm', WENKAI],
    C: ['Kalam', IANSUI], C2: ['Sriracha', MARKER], C3: ['Handlee', WENKAI], C4: ['Mansalva', HUNINN]
  };
  const root = document.documentElement;
  const loaded = new Set();
  const load = names => {
    const fresh = names.filter(n => !loaded.has(n));
    if (!fresh.length) return;
    fresh.forEach(n => loaded.add(n));
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?' + fresh.map(f => 'family=' + f.replaceAll(' ', '+')).join('&') + '&display=swap';
    document.head.append(link);
  };
  load(Object.values(SETS).map(([en]) => en)); // 英文檔案小，先全部載入；中文等選到才載入
  root.classList.add('fonts');

  const button = (attr, key, label) =>
    `<button type="button" data-${attr}="${key}" style="font-family:'${SETS[key][0]}',sans-serif"><b>${key}</b>${label}</button>`;
  const bar = document.createElement('div');
  bar.id = 'fontbar';
  bar.innerHTML = '<div class="styles" role="group" aria-label="選風格">' +
    Object.entries(STYLES).map(([key, name]) => button('style', key, name)).join('') +
    '</div><div class="picks" role="group" aria-label="選字型"></div><p role="status"></p>';
  document.body.append(bar);
  const picks = bar.querySelector('.picks');

  let current = '';
  const pick = key => {
    const [en, [zh, zhName]] = SETS[key];
    load([zh]);
    if (key[0] !== current[0]) {
      picks.innerHTML = Object.keys(SETS).filter(k => k[0] === key[0]).map(k => button('key', k, 'Norway')).join('');
    }
    current = key;
    for (const v of ['--serif', '--hand', '--script']) root.style.setProperty(v, `"${en}","${zh}","Noto Sans TC",sans-serif`);
    bar.querySelectorAll('button').forEach(b =>
      b.setAttribute('aria-pressed', b.dataset.key ? b.dataset.key === key : b.dataset.style === key[0]));
    bar.querySelector('p').textContent = `英文用相近字型，中文配${zhName}。喜歡就記下 ${key}`;
    const url = new URL(location.href);
    url.searchParams.set('fonts', key);
    history.replaceState(history.state, '', url);
  };
  bar.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.key) pick(b.dataset.key);
    else if (b.dataset.style !== current[0]) pick(b.dataset.style);
  });
  const first = (new URLSearchParams(location.search).get('fonts') || '').toUpperCase();
  pick(Object.hasOwn(SETS, first) ? first : 'A');
}
