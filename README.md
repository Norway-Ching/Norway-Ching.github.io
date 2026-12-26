# 諾葳與怡靜的電子喜帖

正式網址：https://norway-ching.github.io （推上目前的分支就會更新）

- `index.html`：內容文字
- `assets/css/app.css`：樣式
- `assets/js/app.js`：最上面的 `CONFIG` 是婚禮設定（倒數、月曆、出席回覆網址）
- `assets/img/`：婚紗照（網頁尺寸）
- `wedding.ics`：Apple 行事曆檔
- `og.jpg`：分享到 LINE 時的預覽圖

開場是票券，點一下撕開後是摩天輪。`index.html` 裡 `#pages` 的每個 `article` 就是一個車廂，複製一段就能增加車廂，摩天輪會自動重新排列。每個車廂都有自己的網址，例如 `#info`。

看版面用的網址參數：`?skip=1` 跳過開場票券，`?preview=rsvp` 預覽出席回覆表單（不會送出），`new/?map=1` 看園區地圖版（取代摩天輪主畫面，等確認），`?fonts=1` 叫出選中文字型的工具列（英文數字已定 Mansalva）。七款中文並排的對照在 https://norway-ching.github.io/fonts/ 。

婚禮時間有變動時要改：`index.html` 的票券、證婚車廂、婚禮資訊的時間表和 Google 日曆連結，還有 `wedding.ics` 和 `app.js` 的 `weddingAt`。行事曆的結束時間 15:00 是估計值。

`survey/` 是「幸福列車」賓客問卷，會在 https://norway-ching.github.io/survey/ 。題目文字在 `index.html`，收資料的 Google Apps Script 網址填在 `survey.js` 最上面的 `ENDPOINT`，空白時只能預覽。標題字型是芫荽（中文）和 Kalam（英文）。

這個 repo 是公開的，請不要放賓客名單、私人電話或住家地址。

`new/` 是清新糖果色遊樂園風格的新版喜帖（https://norway-ching.github.io/new/ ），等確認後才取代首頁。照片、`wedding.ics` 和 `fonts.js` 跟首頁共用；時間或地點有變動時，兩邊都要改。 插圖是 `new/img/` 的 SVG，由 `new/art.js` 畫出來。
