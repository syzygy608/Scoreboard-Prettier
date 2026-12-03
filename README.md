# Scoreline

以 Svelte 5、StyleX、Vite 和 Bun 製作的 DOMjudge 9.0.0+ 競賽看板。

| 路由 | 功能 |
| --- | --- |
| `/` | 即時評測、提交篩選、AC 上飛提示與隊伍排名 |
| `/scoreboard` | 混合與分開排名、逐題狀態與隊名搜尋 |
| `/resolver` | 從封榜排名逐格揭曉，支援分組、上一步與演練 |

## 本機開發

```sh
bun install
bun run dev
```

未設定 DOMjudge 連線時，首頁每隔約 15 秒新增一筆模擬提交，也可以按「模擬提交」手動觸發。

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

瀏覽器同源讀取 `/api/live`。伺服器按照 CCUPC 的 DOMjudge API v4 規格，使用 HTTP Basic Auth 讀取 `/api/v4/contests/{cid}` 下的 `submissions`、`judgements`、`runs` 與 `scoreboard` 等端點。帳密留在伺服器。使用管理員權限時，資料可能包含封榜期間的結果，請將服務放在裁判或轉播專用網路。 [CCUPC API 文件](https://ccupc.cs.ccu.edu.tw/api/doc)

瀏覽器約每 2.5 秒更新一次。取得測資完成數與總數時，評測條會顯示實際進度。缺少詳細資料時，評測條使用不定進度樣式，直到收到判決。AC 會保留在提交列表，並另外向上飛出提示。隊伍排名依 DOMjudge 回傳值更新。

即時評測與計分板顯示 `sortorder` 0 和 1，分別以綠、紫色標示，並納入未公開隊伍。分開模式保留 DOMjudge 回傳的各分類官方名次。混合模式依解題分數、罰時或總執行時間、API 提供的最後解題時間計算跨分類名次，同分同名。隊名搜尋保留原名次。

## 開榜

比賽結束、待評測提交完成後，在 `/resolver` 載入正式開榜。程式以封榜時間、提交紀錄、罰時設定與官方排名重建每題狀態。目前支援以罰時排名、每題一分的 ICPC 賽制。

切換 Order 0、1 可分別主持開榜。每次揭曉目前名次最低且仍有封榜結果的隊伍，完成該分類後顯示正式名次。按空白鍵揭曉下一格，按左方向鍵回到上一步，也可以用頁面按鈕操作。開榜只讀取 DOMjudge 資料，畫面上的揭曉操作在本機執行。開賽前可使用演練資料測試流程。

## 建置與執行

```sh
bun run build
bun run start
```

正式服務預設使用 `http://127.0.0.1:4173`，可在 `.env` 設定 `HOST` 和 `PORT`。
