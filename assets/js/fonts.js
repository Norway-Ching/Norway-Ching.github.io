'use strict';

/* 選中文字型用的工具列，只有網址加 ?fonts=1 才會載入（賓客平常看不到）。首頁和 new/ 共用。
   英文和數字新人已經選定 Mansalva，這裡只換中文。選好的號碼會寫進網址，例如 ?fonts=3。
   字型檔在 assets/fonts/，只含喜帖用到的字；喜帖加了新的字，要重做字型檔（見 assets/fonts/README.md）。
   七款並排的對照頁是 fonts/index.html，號碼要一致。
   定案後：把字型寫進兩個 app.css 的 --serif、--hand、--script，再刪掉這個檔案、fonts/ 和 index.html 裡載入它的那行 */
{
  const FONTS = {
    1: ['', '粉圓', '原本 C4 的中文'],
    2: ['xiaolai', '小賴', '圓胖可愛'],
    3: ['yozai', '悠哉', '工整好讀'],
    4: ['tsuipita', 'Tsuipita', '清秀細筆'],
    5: ['round', '清松 1', '圓潤'],
    6: ['flow', '清松 7', '飄逸'],
    7: ['casual', '清松 8', '隨性']
  };
  const root = document.documentElement;
  const base = new URL('../fonts/', document.currentScript.src);
  const family = key => (FONTS[key][0] ? `"NC-${FONTS[key][0]}",` : '') + '"Huninn","Noto Sans TC",sans-serif';

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Huninn&display=swap';
  const faces = document.createElement('style');
  faces.textContent = Object.values(FONTS).filter(([file]) => file).map(([file]) =>
    `@font-face{font-family:"NC-${file}";src:url("${new URL(file + '.woff2', base)}") format("woff2");font-display:swap;unicode-range:U+3400-9FFF}`).join('');
  document.head.append(link, faces);
  root.classList.add('fonts');

  const bar = document.createElement('div');
  bar.id = 'fontbar';
  bar.innerHTML = '<div role="group" aria-label="選中文字型">' + Object.keys(FONTS).map(key =>
    `<button type="button" data-key="${key}" style='font-family:"Mansalva",${family(key)}'><b>${key}</b>諾葳 5.2</button>`).join('') +
    `</div><p><span role="status"></span>　<a href="${new URL('../../fonts/', base)}">七款一起看</a></p>`;
  document.body.append(bar);

  const pick = key => {
    for (const v of ['--serif', '--hand', '--body']) root.style.setProperty(v, `"Mansalva",${family(key)}`);
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.key === key));
    bar.querySelector('span').textContent = `${key} 號：${FONTS[key][1]}，${FONTS[key][2]}`;
    const url = new URL(location.href);
    url.searchParams.set('fonts', key);
    history.replaceState(history.state, '', url);
  };
  bar.addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.dataset.key); });
  const first = new URLSearchParams(location.search).get('fonts');
  pick(Object.hasOwn(FONTS, first) ? first : '1');
}
