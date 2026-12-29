# 諾葳與怡靜的電子喜帖

正式網址：https://norway-ching.github.io （推上目前的分支就會更新）

- `index.html`：內容文字
- `assets/css/app.css`：樣式
- `assets/js/app.js`：最上面的 `CONFIG` 是婚禮設定（倒數、月曆、出席回覆網址）
- `assets/img/`：婚紗照（網頁尺寸）
- `wedding.ics`：Apple 行事曆檔
- `og.jpg`：分享到 LINE 時的預覽圖

開場是票券，點一下撕開後是園區地圖。`index.html` 裡 `#pages` 的每個 `article` 就是地圖上的一個設施。要加設施：複製一段 `article`，在 `app.css` 加一條 `.at-id`（位置和顏色），圖放 `assets/img/park/ride-id.svg`。每個設施都有自己的網址，例如 `#info`。插圖是 `assets/img/park/` 的 SVG，由同資料夾的 `art.js` 畫出來。

看版面用的網址參數：`?skip=1` 跳過開場票券，`?preview=rsvp` 預覽出席回覆表單（不會送出），`?preview=seat#seat` 用假名單示範座位查詢，`?scroll=1` 是往下滑的版本（新人試用中，右下角可以切換）。

座位查詢（`assets/js/seat.js`）：名單放在雲端硬碟的「座位表.xlsx」，不在這個 repo 裡。Google Apps Script 讀那個檔案，只回傳查到的賓客，網址填在 `app.js` 的 `seatEndpoint`；空白時頁面只寫「座位還在安排中」。平面圖是 Excel 的「平面圖」工作表，一格是會場的一個位置。

婚禮時間有變動時要改：`index.html` 的票券、證婚設施、婚禮資訊的時間表和 Google 日曆連結，還有 `wedding.ics` 和 `app.js` 的 `weddingAt`。行事曆的結束時間 15:00 是估計值。

`survey/` 是「幸福列車」賓客問卷，會在 https://norway-ching.github.io/survey/ 。題目文字在 `index.html`，收資料的 Google Apps Script 網址填在 `survey.js` 最上面的 `ENDPOINT`，空白時只能預覽。標題字型是芫荽（中文）和 Kalam（英文）。

這個 repo 是公開的，請不要放賓客名單、私人電話或住家地址。

`new/` 和 `fonts/` 只是把之前給新人看的網址轉到首頁。
