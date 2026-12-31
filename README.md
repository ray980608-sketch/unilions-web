# 一號隊友：統一獅球迷網站

以球迷視角製作的統一獅非官方網站，使用原生 HTML、CSS、JavaScript 與 JSON，沒有框架，也不需要建置。

## 專案地圖

| 位置 | 內容 |
|---|---|
| 根目錄 `*.html` | 首頁、賽程、歷史、名單、主場、接駁、美食、應援、製作理念、資料來源 |
| `player/`、`player/pitcher/`、`player/coach/` | 野手、投手、教練個人頁 |
| `cheerlions/` | Uni-Girls 與應援人物個人頁 |
| `news/` | 新聞內頁 |
| `css/` | 樣式，依頁面拆開 |
| `js/` | 程式，依功能拆開 |
| `data/` | 會更新的資料（賽程、戰績、主題日、首頁焦點、週報） |
| `scripts/`、`.github/workflows/` | 每日自動更新賽程與戰績的程式與定時設定 |
| `images/` | 圖片 |

## 要改什麼，去哪裡改

| 想改的東西 | 檔案 |
|---|---|
| 導覽列選單、頁尾連結、頁尾的年份（全站一起變） | `js/layout.js` |
| 賽程、比分、延賽 | `data/schedule.json` |
| 主題日 | `data/themes.json` |
| 戰績表 | `data/standings.json`：`first` 是上半季、`second` 是下半季，格式為「勝-敗-和」，還沒開打寫 `0-0-0`。全年度、名次、勝率、勝差會自動計算 |
| 首頁三張卡片：球員動態、賽季回顧／週報、影片 | `data/home_focus.json`（狀態寫「降二軍」「離隊」「洽談中」會顯示灰色，其他顯示橘色） |
| 2026 賽季回顧內頁 | `news/season2026.html`（數字直接寫在頁面裡，換 2027 賽程不會受影響） |
| 週報內頁 | `data/weekly_news.json` |
| 全站共用的標題、字型、小元件樣式 | `css/base.css` |
| 首頁的猛獅風格（黑橘底色、虎斑紋、台南主場區塊） | `css/home-lions.css`，虎斑紋是 `images/tiger-orange.svg`，帽徽底圖是 `images/cap-pattern.png` |
| 導覽列與頁尾樣式 | `css/layout.css` |
| 單一頁面的樣式 | `css/` 裡同名的檔案，例如 `roster.html` 對應 `css/roster.css` |
| 所有球員、教練個人頁的樣式 | `css/profile.css` |

跨頁共用的模組：`calendar`（賽程頁、首頁）、`video` 與 `js/video-cover.js`（應援專區、首頁）。

### 賽程資料欄位

- 比賽結束後加上 `"awayScore"`、`"homeScore"`，月曆會自動算出勝敗。
- 比賽卡片的按鈕預設是「前往 CPBL TV 觀看」，要換文字就加 `"linkText"`。
- 狀況用 `"status"`：`延賽`、`保留`、`補賽`。補賽沿用原本的場次編號，另外新增一筆。

## 每日自動更新

GitHub Actions 每天 00:37 和 08:17（台灣時間，可能晚幾分鐘到一小時）執行 `scripts/update_data.py`，從統一獅官網讀取：

- 例行賽、季後賽的賽程、時間、場地、比分、延賽與補賽 → `data/schedule.json`
- 六隊戰績與近況 → `data/standings.json`
- 官網球員名單：有人新增、移除或換背號時，會在 GitHub 開一則 issue 通知，**不會**自動改球員頁

要知道的事：

- 新球季的例行賽一公布，舊球季的賽程會自動移除（Git 紀錄裡還找得到）。手動加的比賽，例如交流賽，不會被動到。
- 官網只有全年度戰績。上半季結束時的戰績記在 `data/auto-state.json`，下半季是用全年度減出來的，這個檔案不要刪。
- 讀取失敗或數字不合理時會保留舊資料，GitHub 會寄失敗通知信。
- 想馬上更新：GitHub 專案的 Actions → 每日更新賽程與戰績 → Run workflow。
- 網站資料會在 GitHub 上自動變動，在電腦上修改前先執行 `git pull`。

### 比賽日更新

每日更新一天只跑兩次，GitHub 又常晚好幾個小時，所以比賽日另外由 `.github/workflows/game-day.yml` 處理：開賽前 5 小時起，每 10 分鐘讀一次統一獅官網，更新延賽、比分和戰績，比賽結束後自動停止。要不要繼續盯由 `scripts/game_day.py` 判斷。

- 沒有比賽的日子不會去讀官網。
- 手動加的比賽（交流賽、經典賽）官網賽程沒有，不會自動更新比分。
- 連續約一小時讀不到官網，GitHub 會寄失敗通知信。

### 跨年更新

台灣時間 2026/12/31 23:59，GitHub Actions 會執行 `scripts/new_year_2027.py`，把目前球季的 2026 換成 2027、成軍年數換成 38。要改哪些文字都列在這個檔案的 `CHANGES`。

## 新增頁面

每一頁的基本架構如下。放在子資料夾時，`css/` 和 `js/` 前面要加 `../`，`player/pitcher/` 這種兩層的要加 `../../`；導覽列和頁尾裡的連結會自動算好。

```html
<head>
    ...
    <title>這一頁的標題｜一號隊友 統一獅球迷網站</title>
    <meta name="description" content="一句話介紹">
    <!-- 分享預覽（og:）與小圖示：從同類型的頁面複製，改掉標題、簡介、網址和圖片 -->
    <link rel="stylesheet" href="css/base.css">
    <link rel="stylesheet" href="css/layout.css">
    <link rel="stylesheet" href="css/這一頁的樣式.css">
    <script src="js/layout.js"></script>
</head>
<body>
    <site-header active="roster"></site-header>
    ...內容...
    <site-footer></site-footer>
</body>
```

`active` 是要亮起來的選單：`home`、`history`、`stadium`、`roster`、`cheer`，不寫就都不亮。

新增球員最快的方式：複製一個現有的個人頁，換掉內容，再到 `roster.html` 加上卡片。

## 放圖片

上傳前先縮小：名單卡片寬 520px、個人頁照片寬 1000px、滿版大圖寬 2000px，存成 JPG 品質 80 左右，一張通常不超過 200KB。
分享到 LINE、FB 時的預設圖是 `images/share.jpg`（1200×630）。

## 注意

- 首頁、賽程頁、週報要用 Live Server 或上傳後的網址開啟；直接點兩下檔案，瀏覽器會擋下 JSON 資料。
- 賽程與戰績以外的資料不會自動更新。修改前，請先核對 CPBL 或球團的最新公告。
