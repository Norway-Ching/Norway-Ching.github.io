# 諾葳與怡靜的電子喜帖

正式網址：https://norway-ching.github.io （推上目前的分支就會更新）

- `index.html`：內容文字
- `assets/css/app.css`：樣式
- `assets/js/app.js`：最上面的 `CONFIG` 是婚禮設定（倒數、月曆、出席回覆網址）
- `wedding.ics`：Apple 行事曆檔
- `og.jpg`：分享到 LINE 時的預覽圖

開場是票券，點一下撕開後是摩天輪。`index.html` 裡 `#pages` 的每個 `article` 就是一個車廂，複製一段就能增加車廂，摩天輪會自動重新排列。每個車廂都有自己的網址，例如 `#info`。

看版面用的網址參數：`?skip=1` 跳過開場票券，`?preview=rsvp` 預覽出席回覆表單（不會送出）。

婚宴時間確定後要改五個地方：`index.html` 的票券時間、入席與開席、Google 日曆連結、`wedding.ics`、`app.js` 的 `weddingAt`。

`survey/` 是「幸福列車」賓客問卷，會在 https://norway-ching.github.io/survey/ 。題目文字在 `index.html`，收資料的 Google Apps Script 網址填在 `survey.js` 最上面的 `ENDPOINT`，空白時只能預覽。換字型改 `index.html` 的 `data-font`（a 到 d）和 Google Fonts 連結；下方的字型切換列只在預覽時出現。

這個 repo 是公開的，請不要放賓客名單、私人電話或住家地址。
