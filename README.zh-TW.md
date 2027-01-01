<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="Kakusu 圖示" />

# Kakusu

**在網頁上礙眼的元素按右鍵，把它隱藏。之後在這個網站上它會一直保持隱藏。**

_Kakusu（隠す）在日文中是「隱藏」的意思。_

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4)
![Chrome 114+](https://img.shields.io/badge/Chrome-114%2B-4285F4?logo=googlechrome&logoColor=white)
![Dependencies: none](https://img.shields.io/badge/dependencies-none-2ea44f)
![No build step](https://img.shields.io/badge/build-not%20needed-2ea44f)
[![License: MIT](https://img.shields.io/badge/license-MIT-2ea44f)](LICENSE)

[English](README.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | [简体中文](README.zh-CN.md) | 繁體中文

</div>

---

關不掉的 Cookie 橫幅、「為你推薦」側邊欄、黏在畫面上的頁首、擋住按鈕的聊天圖示。Kakusu 讓你按一次右鍵就能去掉它們，下次造訪時也依然隱藏。

這是一個用原生 JavaScript 撰寫的小型 Chrome 擴充功能。沒有相依套件，不需要建置，也不會發出任何網路請求。

## 使用方式

1. 在想去掉的元素上**按右鍵**，選擇**隱藏此元素**。
2. 如有需要，**調整**選取範圍：可以擴大到父元素，也可以直接修改 CSS 選擇器。規則會隱藏的所有元素都會即時標示出來。
3. 按 **Enter**。元素消失，之後每次開啟這個網站時它都處於隱藏狀態。

想反悔？儲存後會跳出提示，按其中的**復原**即可。日後想恢復時，再次開啟選取面板或工具列彈出式視窗，兩處都會列出該網站上已隱藏的內容，每條規則都有**刪除**按鈕。

## 功能

- **視覺化選取。** 滑鼠移過時預覽，點一下選取，並即時顯示符合的元素數量。
- **擴大到父元素 / 返回。** 點到的元素太小時可以一層一層擴大，擴得太大時可以退回。
- **選擇器可編輯。** 產生的 CSS 選擇器顯示在輸入欄位裡，可以手動微調。
- **經久耐用的選擇器。** 優先使用穩定的 id 和類別名稱，略過看起來是自動產生的名稱（`item-83920`）和表示暫時狀態的名稱（`active`、`is-open`）。
- **依網站管理規則。** 選取面板和工具列彈出式視窗列出目前網站的規則，選項頁面列出所有網站的全部規則。刪除規則後，對應的元素會立即重新顯示。
- **支援 iframe。** 在內嵌框架中按右鍵時，選取的是框架本身。
- **不會弄壞頁面。** 會隱藏 `<html>` 或 `<body>` 的規則無法儲存。
- **多國語言。** 英文、日文、韓文、簡體中文和繁體中文，跟隨瀏覽器的介面語言。

### 鍵盤操作

| 按鍵    | 動作                 |
| ------- | -------------------- |
| `Enter` | 儲存規則並隱藏       |
| `Esc`   | 關閉選取面板，不儲存 |

## 安裝

以未封裝的擴充功能方式載入。

1. 複製儲存庫：
   ```sh
   git clone https://github.com/dongri/kakusu.git
   ```
2. 在 Chrome 中開啟 `chrome://extensions`。
3. 開啟右上角的**開發人員模式**。
4. 按一下**載入未封裝項目**（Load unpacked），選擇 `kakusu` 資料夾。

需要 Chrome 114 或更新版本。

## 規則儲存在哪裡

規則儲存在瀏覽器設定檔內的 `chrome.storage.local` 中。每個網站一筆資料：鍵是 `site:` 加上主機名稱，值是 CSS 選擇器陣列。

```json
{
  "site:www.example.com": ["#sidebar", "div.promo-banner"]
}
```

- **規則以主機名稱為單位。** `example.com`、`www.example.com` 和 `blog.example.com` 各有各的規則。
- **同一主機名稱下的所有頁面都適用**，不區分路徑、通訊協定和連接埠。
- **只儲存選擇器。** Kakusu 不會記錄頁面內容，也不會記錄你造訪過的網址。
- **規則不會同步**到其他裝置或其他 Chrome 設定檔，移除擴充功能時會一併刪除。

## 隱私與權限

Kakusu 不會發出任何網路請求。沒有分析追蹤，沒有遠端程式碼，也不需要帳號。

| 權限                       | 用途                                                         |
| -------------------------- | ------------------------------------------------------------ |
| `contextMenus`             | 在右鍵選單中加入**隱藏此元素**。                             |
| `storage`                  | 把隱藏規則儲存在瀏覽器中。                                   |
| `activeTab`、`scripting`   | 在安裝或更新擴充功能之前就已開啟的分頁中啟動選取面板。       |
| `http`/`https` 內容指令碼  | 在頁面開始載入時套用規則，並記下你按右鍵的是哪個元素。       |

## 設計說明

閱讀程式碼時值得了解的幾項設計決定。

- **規則只能用來隱藏。** 儲存的選擇器不會以文字形式直接拼進樣式表。它會由瀏覽器當作單一 CSS 規則解析並重新序列化，所以最終只可能是 `<選擇器> { display: none !important }`。未關閉的註解、@規則或多餘的大括號都無法注入其他 CSS。
- **頁面無法操控選取面板。** 指令碼合成的事件會被忽略，頁面指令碼不能替你確認規則。
- **介面與頁面隔離。** 選取面板位於封閉的 Shadow DOM 中，並顯示在瀏覽器的頂層，因此不受網站樣式影響，也始終位於全螢幕元素和對話方塊之上。
- **頁面重建後規則依然有效。** 如果頁面替換了 `<html>` 元素（hydration、`document.write`），樣式會重新掛上。

## 限制

- Kakusu 只是用 CSS 隱藏元素，並不會封鎖網路請求，所以它不是廣告封鎖器：被隱藏的內容仍然會下載。
- 無法個別隱藏 iframe 內部的元素，但可以隱藏整個框架。
- 網站改版後標記結構可能改變，舊規則可能不再符合。請刪除該規則並重新選取元素。
- 在 `chrome://` 頁面、Chrome 線上應用程式商店等瀏覽器本身的頁面上無法執行。
- 尚不支援規則的匯入、匯出和同步。

## 開發

不需要安裝或建置任何東西。修改檔案後，在 `chrome://extensions` 中按一下 Kakusu 的重新載入圖示，再重新整理正在測試的頁面即可。

| 檔案              | 作用                                               |
| ----------------- | -------------------------------------------------- |
| `manifest.json`   | 擴充功能資訊清單（Manifest V3）。                  |
| `background.js`   | Service Worker：右鍵選單，以及在分頁中啟動選取面板。 |
| `content.js`      | 套用已儲存的規則、產生選擇器、繪製選取面板介面。   |
| `popup.html/js`   | 工具列彈出式視窗：目前網站的規則。                 |
| `options.html/js` | 選項頁面：所有網站的全部規則。                     |
| `i18n.js`         | 彈出式視窗和選項頁面共用的翻譯輔助函式。           |
| `ui.css`          | 彈出式視窗和選項頁面的樣式。                       |
| `_locales/`       | 翻譯檔。                                           |

## 參與貢獻

歡迎提交 Issue 和 Pull Request。

要新增一種語言，請把 `_locales/en/messages.json` 複製到以[語言代碼](https://developer.chrome.com/docs/extensions/reference/api/i18n#locales)命名的新資料夾中，然後翻譯每個 `message` 的值。鍵、`description` 欄位和 `$COUNT$` 預留位置請保持原樣。

## 授權

[MIT](LICENSE)
