'use strict';

/* 選字型用的工具列，只有網址加 ?fonts=1 才會載入（賓客平常看不到）。
   選好的代號會寫進網址，例如 ?fonts=C，把網址傳出去，對方看到的就是那一組。
   定案後：把字型寫進 app.css 的 --serif、--hand、--script，再刪掉這個檔案和 index.html 裡載入它的那行 */
{
  // 新人在「喜帖構想」列的三款英文字型。原字型是 Windows／Office 內建，手機上沒有，
  // 所以網頁用風格相近的免費字型，中文配相似風格
  const SETS = {
    A: { name: 'Kristen ITC', en: 'Short Stack', zh: 'Huninn', zhName: '粉圓' },
    B: { name: 'Lucida Handwriting', en: 'Courgette', zh: 'LXGW WenKai TC', zhName: '霞鶩文楷' },
    C: { name: 'MV Boli', en: 'Kalam', zh: 'Iansui', zhName: '芫荽' }
  };
  const root = document.documentElement;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?' + Object.values(SETS)
    .flatMap(s => [s.zh, s.en]).map(f => 'family=' + f.replaceAll(' ', '+')).join('&') + '&display=swap';
  document.head.append(link);
  root.classList.add('fonts');

  const bar = document.createElement('div');
  bar.id = 'fontbar';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', '選字型');
  bar.innerHTML = '<div>' + Object.entries(SETS).map(([key, s]) =>
    `<button type="button" data-key="${key}" style="font-family:'${s.en}','${s.zh}'"><b>${key}</b>${s.name}</button>`).join('') + '</div><p role="status"></p>';
  document.body.append(bar);

  const pick = key => {
    const s = SETS[key];
    for (const v of ['--serif', '--hand', '--script']) root.style.setProperty(v, `"${s.en}","${s.zh}","Noto Sans TC",sans-serif`);
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.key === key));
    bar.querySelector('p').textContent = `英文用相近字型，中文配${s.zhName}。喜歡就記下 ${key}`;
    const url = new URL(location.href);
    url.searchParams.set('fonts', key);
    history.replaceState(history.state, '', url);
  };
  bar.addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.dataset.key); });
  const first = (new URLSearchParams(location.search).get('fonts') || '').toUpperCase();
  pick(SETS[first] ? first : 'A');
}
