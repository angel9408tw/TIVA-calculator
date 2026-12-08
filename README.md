# TIVA 輸注速率計算器

IVG／GM／GE 靜脈麻醉的藥物組合選擇、維持劑量與 syringe pump 速率（mL/hr）換算工具。

- 藥物：Propofol、Byfavo（Remimazolam）、Alfentanil、Remifentanil
- 流程：① 麻醉方式 → ② 藥物組合（含依臨床情境選擇）→ ③ 維持劑量與 mL/hr → ④ 停藥時間參考
- 可加入手機主畫面，離線使用（PWA）

## 檔案

| 檔案 | 用途 |
| --- | --- |
| `index.html` | 計算器本體 |
| `manifest.webmanifest` | App 名稱、圖示、全螢幕設定 |
| `sw.js` | 離線快取（有網路時先抓最新版） |
| `icons/` | App 圖示 |

## 使用注意

本工具為手動輸注的數學換算，不是 TCI 模擬器。參考劑量整理自 Miller's Anesthesia 10E、FDA 仿單、台灣 Byfavo 仿單（2026-01-23 版）、BJA TIVA 指引及臨床研究，不代表安全上下限或個別病人處方。使用前請核對藥液濃度、給藥體重與 pump 設定。
