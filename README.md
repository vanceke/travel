# 我的旅遊筆記

Vance Ke 的旅遊筆記。純靜態網站，用瀏覽器就能看，也可以直接交給 GitHub Pages。

正式網址：<https://vanceke.github.io/travel/>

站名預設是「我的旅遊筆記」，寫在 `data/site.json` 的 `title`。內文和介面都是繁體中文。

## 為什麼一篇行程一個資料夾

新增一篇文章，要讓沒有寫過程式的人做得到，又要能放很多張交通、景點、美食照片。比較過三種做法：

| 做法 | 寫文章 | 放照片 | 側欄國家 | 問題 |
| --- | --- | --- | --- | --- |
| 每篇一個 Markdown | 內文好寫 | 路徑要自己對 | 還是要一份清單 | 每日行程、飯店優缺點、花費表、相簿都是表格。沒有建置步驟的話，還得在瀏覽器裡裝一套 Markdown 解析器，格式一歪就整頁壞掉。 |
| 每篇一個完整 HTML | 複製上一篇再改 | 直接插圖 | 每一頁都要改選單 | 側欄、頁首、頁尾會複製到每一篇。之後改版式，要打開所有檔案。標籤打錯，那一頁就破版。 |
| 一篇一個資料夾，裡面放 `trip.json` 和 `images/` | 照欄位填 | 照片跟文章放在一起 | 從 `country` 自動長出來 | JSON 不能寫註解，逗號不能多。所以另外放了一份空白模板，讀取失敗時頁面會指出是哪一個檔。 |

採用第三種。

GitHub Pages 不能列出資料夾，所以多一篇時要在 `data/manifest.json` 加一行路徑。網站用同一套版面把 JSON 畫出來，不用為每篇重做頁面。所有連結和圖片都是相對路徑，放在網站根目錄或 `/travel/` 子路徑都能開。

## 資料夾

```
index.html              全站只有這一頁，首頁、國家、文章、搜尋都走這裡
css/style.css
javascript/search.js    搜尋
javascript/app.js        讀資料、畫頁面
data/site.json           站名、作者、聯絡方式
data/manifest.json       有哪些行程（一行一篇）
trips/
  singapore/
    2027-01-30-singapore/
      trip.json
      images/            這一趟的照片。現在是示意圖
templates/new-trip/      空白模板，複製這個來開新文章
```

側欄只列國家，例如新加坡、日本。不會出現東南亞、歐洲這種地區。國家沒有另一份清單：某篇的 `country` 寫了「日本」，側欄就會多出日本。

## 如何新增一篇旅遊文章

1. 複製整個 `templates/new-trip` 資料夾，放到 `trips/` 下面。資料夾名建議用「國家英文 / 出發日-地名」，例如 `trips/japan/2028-03-10-tokyo/`。
2. 打開該資料夾的 `trip.json`。最上面的 `_readme` 看完可以刪掉。把「請修改」換成這趟的資料。
3. 至少要改這幾個欄位：
   - `id`：英文，全站不能重複，例如 `tokyo-2028`
   - `title`：卡片和文章標題
   - `country`：國家的中文，例如 `日本`。不要寫地區
   - `countrySlug`：英文代稱，例如 `japan`。同一個國家的每一篇都用同一個 slug
   - `startDate`：`2028-03-10` 這種格式，用來排序
   - `dateRange`、`dayCount`、`nightCount`：顯示用
   - `summary`：首頁卡片上的短文
4. 打開 `data/manifest.json`，在 `trips` 陣列加一行路徑，逗號別漏：

```json
{
  "trips": [
    "trips/singapore/2027-01-30-singapore/trip.json",
    "trips/japan/2028-03-10-tokyo/trip.json"
  ]
}
```

5. 用靜態伺服器重新整理。側欄會出現新的國家，首頁會多一張卡片。

還沒寫的段落就留「待補」，或把那個陣列留空。不要為了填滿而編價錢、營業時間或航班。

每天的行程在 `itinerary`。一天一個物件，裡面的 `slots` 是時段。還不想排的那一天，把 `placeholder` 設成 `true`，標題寫「行程待補」即可。

## 如何新增國家

不用改側欄，也不用新建國家設定檔。

1. 依上面的步驟新增一篇行程。
2. `country` 寫國家名稱，`countrySlug` 用英文。
3. 同一國家的下一篇，沿用同一個 `country` 和 `countrySlug`，側欄的數字會加一。點國家，主欄只留下那個國家的卡片。

## 如何放照片

照片跟那一篇放在一起，不要熱連結別人的網址。

1. 把 jpg、png 或 webp 放進該行程的 `images/`。
2. 封面改 `cover`：

```json
"cover": {
  "src": "images/cover.jpg",
  "alt": "濱海灣夜景",
  "caption": "Day 1 魚尾獅公園",
  "placeholder": false
}
```

3. 相簿是 `album` 陣列，每一張的寫法跟封面一樣。相簿會變成可以左右切換的輪播。
4. 某個時段想附圖，在那個時段加 `images` 陣列，寫法相同。
5. `src` 一律寫 `images/檔名.jpg`，不要用 `/` 開頭，也不要寫 `https://`。
6. 示意圖是 svg。換成實拍之後可以把用不到的 svg 刪掉。`placeholder` 改成 `false` 後，圖上的「示意圖」標籤會消失。

## 在自己的電腦看

不要用檔案總管直接點開 `index.html`。瀏覽器會擋住讀取 JSON。

在這個資料夾裡：

```bash
python3 -m http.server 8080
```

打開 <http://localhost:8080/>。

若要模擬 GitHub Pages 的 `/travel/` 子路徑，到**上一層**目錄：

```bash
ln -s 這個資料夾的路徑 travel
python3 -m http.server 8080
```

打開 <http://localhost:8080/travel/>。兩種網址用的是同一批相對路徑。

## 改站名和頁尾

編輯 `data/site.json`：

- `title`：側欄和瀏覽器分頁的站名
- `owner`：頁尾的名字
- `description`：首頁開頭那句話
- `contact.label` 和 `contact.href`：頁尾的聯絡連結，要寫完整的 `https://` 網址

## 部署到 GitHub Pages

這個網站沒有建置步驟。合併到 `main` 之後：

1. 打開 GitHub 上的 `vanceke/travel`。
2. Settings → Pages。
3. Build and deployment 的 Source 選 **Deploy from a branch**。
4. Branch 選 **main**，Folder 選 **/ (root)**。
5. 按 Save。

幾分鐘後打開 <https://vanceke.github.io/travel/>。第一次部署若還看到舊頁面，等一下再重新整理。

倉庫裡有一個空的 `.nojekyll`，是為了讓 GitHub Pages 不要用 Jekyll 過濾檔案。不用另外設定。

## 目前的內容

只有新加坡 2027/1/30（六）到 2/3（三）這一篇是正式內容，5 天 4 夜，四晚 Hotel Mi Bencoolen。其他國家先不放範例卡片，避免和真的行程混在一起。

2/3 是返程日，行程是「待補」，沒有編活動。沙嗲灣 Satay by the Bay 依筆記標成 2026/10 暫停營業，Day 2 晚餐是 Makansutra Gluttons Bay。花費只列了筆記裡的單價，總額是待補。旅遊心得、手機網卡、回程交通也是待補。

照片都是放在該行程 `images/` 裡的示意圖，圖上有「示意圖」。之後把實拍丟進同一個資料夾再改檔名即可。

有幾段捷運，原筆記的方向或站數和站碼對不上（例如往博覽／往武吉班讓寫反）。文章裡已改成和站碼一致，原寫法留在該時段的「提醒」，方便再改。麥士威那段：多美歌沒有棕線月台，換乘方式標成待核對，出站後的步行仍依筆記。
