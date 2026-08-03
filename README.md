# Easy Reader

一個在本機瀏覽器運行的 EPUB 閱讀器，無需安裝任何伺服器或後端。

## 功能

- 匯入 / 拖放 `.epub` 檔案，書籍存於瀏覽器 IndexedDB
- 書庫封面牆、閱讀進度條
- 分頁閱讀：方向鍵 / 點擊兩側按鈕翻頁
- 目錄跳轉、書籤新增與管理
- 日間 / 護眼 / 夜間主題，字體大小調整
- 自動記憶閱讀位置，重新開啟自動續讀

## 開發

```bash
npm install
npm run dev
```

開啟終端機顯示的本機網址（預設 http://localhost:5173）即可使用。

## 技術棧

React + Vite + TailwindCSS v4 + epub.js + Zustand + IndexedDB (idb)
