# Scoreline

以 Svelte 5、StyleX、Vite 和 Bun 製作的 DOMjudge 9.0.0+ 競賽看板。

| 路由 | 功能 |
| --- | --- |
| `/` | 同頁查看隊伍排名、逐題狀態、提交動態、評測進度與 AC 提示 |
| `/resolver` | 從封榜排名逐格揭曉，支援鍵盤操作、分組、上一步與演練 |

## 本機開發

```sh
bun install
bun run dev
```

未設定 DOMjudge 連線時，首頁每隔約 15 秒新增一筆模擬提交，也可以按「模擬提交」手動觸發。開榜演練也需要設定 `RESOLVER_PIN`。

## 連接 DOMjudge

```sh
cp .env.example .env
```

編輯專案根目錄的 `.env`，填入下方四個欄位後重新啟動。

| 變數 | 用途 |
| --- | --- |
| `DOMJUDGE_API_URL` | API 根網址，例如 `https://ccupc.cs.ccu.edu.tw/api/v4`。也可填同一台主機的 `/api/doc` 網址 |
| `DOMJUDGE_USERNAME` | 有 API 存取權的管理員帳號 |
| `DOMJUDGE_PASSWORD` | 管理員密碼 |
| `DOMJUDGE_CONTEST_ID` | `GET /api/v4/contests` 回傳的 `id` |
| `PROBLEM_BALLOON_COLORS` | 選填，手動覆蓋題號旁的氣球色點 |
| `RESOLVER_PIN` | 開版區密碼 |

即時榜和開榜會使用 `GET /api/v4/contests/{cid}/problems` 回傳的 `rgb` 氣球色碼。如需手動覆蓋，可以用同一個 API 回傳的題目 `id` 搭配 `#RRGGBB` 色碼，在 `.env` 加入設定後重新啟動。

```dotenv
PROBLEM_BALLOON_COLORS='{"12":"#2563eb","13":"#f97316"}'
```

沒有有效色碼的題目只顯示題號。未連接 DOMjudge 的演練使用示範配色。

瀏覽器同源讀取 `/api/live`。伺服器按照 DOMjudge API v4 規格，使用 HTTP Basic Auth 讀取 `/api/v4/contests/{cid}` 下的 `submissions`、`judgements`、`runs` 與裁判版 `scoreboard`。DOMjudge 帳密留在伺服器。正式開榜的 `/api/resolver` 會在 PIN 驗證通過、比賽結束且評測完成後提供完整結果。

即時模式下，瀏覽器每次請求結束後等 0.5 秒再檢查提交與評測進度。取得測資完成數與總數時，評測條會顯示實際進度。缺少詳細資料時，評測條使用不定進度樣式，直到收到判決。可公開的 AC 會保留在提交列表，並另外向上飛出提示。

開賽前，如果 DOMjudge 提供預定開始時間，時鐘會倒數。看板會隱藏題數、逐題欄位和提交內容，等 DOMjudge 回報開賽後才顯示。

封榜期間，伺服器用封榜前的提交重算解題數、罰時或總執行時間，再計算名次。封榜後的提交標為「待揭曉」，解封後會顯示判決與測資進度，AC 提示則隨新通過的提交恢復。封榜排名支援每題一分的 ICPC 賽制。缺少必要的設定或評測資料時，看板會暫停顯示排名。

看板顯示 `sortorder` 0 和 1，分別以綠、紫色標示，並納入未公開隊伍。分開模式保留 DOMjudge 回傳的各分類官方名次。混合模式依解題分數、罰時或總執行時間、API 提供的最後解題時間計算跨分類名次，同分同名。隊名搜尋保留原名次。寬螢幕並排顯示記分板與提交動態，窄螢幕改為上下排列，可用「跳到提交動態」直接查看評測。記分板可橫向捲動查看各題，名次和隊名會固定在左側。

## 閱讀程式碼

1. [`src/App.svelte`](src/App.svelte) 管理路由、連線狀態和最新的競賽快照。
2. [`src/contestFeed.ts`](src/contestFeed.ts) 取得 `/api/live` 的快照，處理輪詢、重試和模擬資料。
3. [`src/LiveDashboard.svelte`](src/LiveDashboard.svelte) 把同一份快照傳給記分板與提交動態，並比較前後兩次快照以顯示名次變動和 AC 提示。
4. [`src/Scoreboard.svelte`](src/Scoreboard.svelte) 先計算排名，再套用隊名搜尋，並把結果交給 [`src/StandingsTable.svelte`](src/StandingsTable.svelte) 顯示。開榜也使用這張表格。
5. [`src/SubmissionFeed.svelte`](src/SubmissionFeed.svelte) 負責篩選提交，[`src/SubmissionCard.svelte`](src/SubmissionCard.svelte) 顯示單筆提交的判決或測資進度。

後端閱讀順序從 [`server/domjudgeApi.ts`](server/domjudgeApi.ts) 的 API 連線開始。[`server/contestData.ts`](server/contestData.ts) 整理競賽時間與提交，再由 [`server/domjudge.ts`](server/domjudge.ts) 產生看板快照或開榜資料。

## 開榜

在 `.env` 設定只有主持人知道的 `RESOLVER_PIN`，再重新啟動服務。PIN 建議使用至少六位數字，可以包含前導零。進入 `/resolver` 輸入 PIN 後即可操作，離開頁面或重新整理時需要重新輸入。未設定 PIN 時，正式開榜與演練都無法開啟。

比賽結束、待評測提交完成後，在 `/resolver` 載入正式開榜。程式以封榜時間、提交紀錄、罰時設定與官方排名重建每題狀態。目前支援以罰時排名、每題一分的 ICPC 賽制。

切換 Order 0、1 可分別主持開榜。每次揭曉目前名次最低且仍有封榜結果的隊伍。最後一題揭曉後，按「顯示最終排名」進入乾淨的排名畫面，清除最後一題與名次變動的高亮。空白鍵或右方向鍵前進，左方向鍵回上一步，Esc 取消正在進行的揭曉，數字 0／1 切換分類。焦點在表格時，可以用方向鍵捲動。開榜只讀取 DOMjudge 資料，畫面上的揭曉操作在本機執行。開賽前可使用演練資料測試流程。

## 建置與執行

```sh
bun run build
bun run start
```

正式服務預設使用 `http://127.0.0.1:4173`，可在 `.env` 設定 `HOST` 和 `PORT`。
