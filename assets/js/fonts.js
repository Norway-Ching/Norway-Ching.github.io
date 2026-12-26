'use strict';

/* 選字型用的工具列，只有網址加 ?fonts=1 才會載入（賓客平常看不到）。
   選好的代號會寫進網址，例如 ?fonts=C，把網址傳出去，對方看到的就是那一組。
   定案後：把字型寫進 app.css 的 --serif、--hand、--script，再刪掉這個檔案和 index.html 裡載入它的那行 */
{
  const SETS = {
    0: { name: '原版', zh: '', en: '', note: '現在網站上的字型' },
    A: { name: '粉圓', zh: 'Huninn', en: 'Short Stack', note: '圓圓的、可愛' },
    B: { name: '文楷', zh: 'LXGW WenKai TC', en: 'Courgette', note: '像用筆寫的、溫柔' },
    C: { name: '芫荽', zh: 'Iansui', en: 'Kalam', note: '像手寫字、自然' },
    D: { name: '麥克筆', zh: 'LXGW Marker Gothic', en: 'Playpen Sans', note: '像麥克筆寫的、活潑' }
  };
  const root = document.documentElement;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?' + Object.values(SETS).filter(s => s.zh)
    .flatMap(s => [s.zh, s.en]).map(f => 'family=' + f.replaceAll(' ', '+')).join('&') + '&display=swap';
  document.head.append(link);
  root.classList.add('fonts');

  const bar = document.createElement('div');
  bar.id = 'fontbar';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', '選字型');
  bar.innerHTML = '<div>' + Object.entries(SETS).map(([key, s]) =>
    `<button type="button" data-key="${key}"${s.zh ? ` style="font-family:'${s.en}','${s.zh}'"` : ''}>${s.zh ? `<b>${key}</b>` : ''}${s.name}</button>`).join('') + '</div><p role="status"></p>';
  document.body.append(bar);

  const pick = key => {
    const s = SETS[key];
    for (const v of ['--serif', '--hand', '--script']) {
      if (s.zh) root.style.setProperty(v, `"${s.en}","${s.zh}","Noto Sans TC",sans-serif`);
      else root.style.removeProperty(v);
    }
    root.classList.toggle('casual', !!s.zh);
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.key === key));
    bar.querySelector('p').textContent = s.zh ? `${key} ${s.name}：${s.note}。喜歡就記下代號 ${key}` : `${s.note}。點 A 到 D 換換看`;
    const url = new URL(location.href);
    url.searchParams.set('fonts', s.zh ? key : '1');
    history.replaceState(history.state, '', url);
  };
  bar.addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.dataset.key); });
  const first = (new URLSearchParams(location.search).get('fonts') || '').toUpperCase();
  pick(first !== '1' && SETS[first] ? first : '0');
}
