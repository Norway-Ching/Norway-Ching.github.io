'use strict';

/* 選字型用的工具列，只有網址加 ?fonts 才會載入（賓客平常看不到）。
   新人喜歡一本桌曆封面的字，這裡是最接近的三種搭配。選好的代號會寫進網址，例如 ?fonts=2。
   中文手寫字用在名字和標題，內文維持 Noto Serif TC 才好讀。
   字型檔在 assets/fonts/，只含喜帖用到的字；喜帖加了新的字，要重做字型檔（見 assets/fonts/README.md）。
   並排的對照頁是 fonts/index.html，代號要一致。
   定案後：把字型寫進 app.css 的 --serif、--hand、--script、--body，再刪掉這個檔案、fonts/ 和 index.html 裡載入它的那行 */
{
  const CALENDAR = '"Caudex","Della Respira",';
  const FONTS = {
    1: ['甲', CALENDAR, 'luoyan', '最接近桌曆'],
    2: ['乙', '"Mansalva",', 'luoyan', '中文像桌曆，C4 的英文數字'],
    3: ['丙', CALENDAR, 'flow', '英文數字像桌曆，中文較工整']
  };
  const root = document.documentElement;
  const base = new URL('../fonts/', document.currentScript.src);
  const family = key => `${FONTS[key][1]}"NC-${FONTS[key][2]}","Noto Serif TC",serif`;

  // Caudex 只拿數字，英文字母用 Della Respira
  const links = ['family=Della+Respira', 'family=Caudex&text=0123456789.:'].map(q => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?${q}&display=swap`;
    return link;
  });
  const faces = document.createElement('style');
  faces.textContent = ['luoyan', 'flow'].map(file =>
    `@font-face{font-family:"NC-${file}";src:url("${new URL(file + '.woff2', base)}") format("woff2");font-display:swap;unicode-range:U+3400-9FFF}`).join('');
  document.head.append(...links, faces);
  root.classList.add('fonts');

  const bar = document.createElement('div');
  bar.id = 'fontbar';
  bar.innerHTML = '<div role="group" aria-label="選字型">' + Object.keys(FONTS).map(key =>
    `<button type="button" data-key="${key}" style='font-family:${family(key)}'><b>${FONTS[key][0]}</b>諾葳 5.2</button>`).join('') +
    `</div><p><span role="status"></span>　<a href="${new URL('../../fonts/', base)}">三款一起看</a></p>`;
  document.body.append(bar);

  const pick = key => {
    root.style.setProperty('--script', FONTS[key][1] + 'cursive');
    for (const v of ['--serif', '--hand']) root.style.setProperty(v, family(key));
    root.style.setProperty('--body', FONTS[key][1] + '"Noto Serif TC","Songti TC",serif');
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.key === key));
    bar.querySelector('span').textContent = `${FONTS[key][0]}：${FONTS[key][3]}`;
    const url = new URL(location.href);
    url.searchParams.set('fonts', key);
    history.replaceState(history.state, '', url);
  };
  bar.addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.dataset.key); });
  const first = new URLSearchParams(location.search).get('fonts');
  pick(Object.hasOwn(FONTS, first) ? first : '1');
}
