# Anesthesia Assistant

**Clinical Anesthesia Toolkit** — React Native + Expo（SDK 58）+ TypeScript 的 iOS App（保留 Android 擴充能力）。

這個資料夾在 `anesthesia-assistant` 分支開發。`main` 分支的原始 TIVA Calculator 網頁與 GitHub Pages 完全沒有變動。

> ⚠️ 本 App 是臨床輔助工具，不是已驗證的臨床決策工具，不控制任何醫療設備。所有藥物參考資料目前都是 **Pending Clinical Review**。

---

## 安裝與執行

需要 Node.js 20 以上（開發時使用 Node 22）。

```bash
cd app
npm install
npx expo start          # 開發伺服器，掃描 QR code 在手機開啟
npm test                # 單元測試（57 項）
npm run typecheck       # TypeScript 型別檢查
```

### iPhone 實機測試（不需 Mac）

1. iPhone 從 App Store 安裝 **Expo Go**。
2. 電腦與 iPhone 連同一個 Wi-Fi，在 `app/` 執行 `npx expo start`。
3. 用 iPhone 相機掃描終端機顯示的 QR code，會在 Expo Go 開啟。

目前使用的原生模組（expo-sqlite、expo-haptics、expo-clipboard）都內建在 Expo Go，不需要 development build。日後加入 Apple Watch 或其他原生程式碼後，就需要改用 development build（`npx eas-cli@latest build --profile development`）。

### TestFlight 與 App Store

需要 Apple Developer Program 帳號（年費）。不需要自己的 Mac，可用 EAS 雲端建置：

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure            # 產生 eas.json
npx eas-cli@latest build -p ios --profile production
npx eas-cli@latest submit -p ios              # 上傳到 App Store Connect
```

上傳後在 App Store Connect：
1. **TestFlight**：加入內部測試者（自己、同事），用 TestFlight App 安裝。
2. **App Store**：填寫 App 資訊、隱私權問卷（本 App 不收集資料）、截圖，送審。醫療計算類 App 審查通常較嚴格，描述中要說明用途與限制。

Bundle identifier 目前設為 `tw.angel9408.anesthesiaassistant`（`app.json`），可在送審前修改。

### Apple Watch（尚未開始）

規劃：
- **第一階段**：用 `expo-notifications` 排程 iPhone 本機通知；iPhone 鎖定時，通知會依系統設定轉送到 Apple Watch。
- **第二階段**：獨立 watchOS App 需要原生 SwiftUI target，以 config plugin 加入，並改用 development build。需要 Mac + Xcode 實機測試手錶。

---

## 功能狀態

### 已完成（Phase 1 + Phase 2 核心）

| 模組 | 說明 |
| --- | --- |
| Home／Navigation | 5 個底部分頁；未開發模組清楚標示「尚未開發」 |
| New Case 流程 | 麻醉方式 → Patient Profile → Drug Selection → Drug Recommendation → Dilution & Calculator → Active Case → Emergence → Recovery → Summary；各頁共用同一個 Case State，可返回修改 |
| IVG／GM／GE | 與 Airway、Ventilation、Anesthesia depth 分開選擇，不互相推定；名稱與描述可在 Settings 修改 |
| Patient Profile | 年齡、性別、體重、身高、ASA、時間、刺激程度、風險因子；BMI、IBW（Devine）、LBW（Janmahasatian）並標註公式；給藥體重須醫師確認 |
| Drug Selection | 單一催眠藥 2 種＋雙藥 4 種＋三藥 2 種；三藥警示 |
| Drug Recommendation | 依「麻醉深度」篩選（鎮靜 vs 全麻），區分仿單／Guideline／教科書／研究／尚無證據，換算成本病人 mL/hr、mg、mL；不自動套用 |
| 四種藥物計算器 | 雙向換算、所有指定單位、自訂濃度、vial 消耗、心算係數、dose→rate 對照表 |
| Quick Calculator | 不需建立案件，多藥、快速體重按鈕；帶入 Case 需再確認 |
| Dilution Calculator | Mode A／B／C；區分稀釋液體積與最終體積；Byfavo 溶解與稀釋分開；可帶入 Case |
| Bolus Calculator | mg/kg、μg/kg、mg、μg、mL；計算不等於已給藥 |
| Active Case Dashboard | 所有藥物同畫面；Start／Change Rate／Bolus／Pause／Resume／Stop／Replace Syringe；可補登時間；修改與刪除保留紀錄；防重複點擊 |
| 累積劑量引擎 | Event-based，依 timestamp 重算，App 背景／關閉／重開都不會累加錯誤；更換濃度保留舊劑量 |
| Syringe monitoring | 裝填、priming、從注射器抽 bolus、剩餘量、耗盡時間、低量提醒（App 內） |
| Case Recovery | 重開 App 自動恢復進行中案件，並要求核對；偵測裝置時間被往回調 |
| Emergence Plan | 文獻參考時間／醫師計畫時間／實際停藥時間分開；Alfentanil 輸注時間對照表；時間軸；Snooze、Acknowledge、Cancel、Reschedule（App 內） |
| Recovery Checklist | 可標 N/A；記錄麻醉結束、清醒、拔管、離開 OR |
| Case Summary／History | Copy summary、Copy CSV、Duplicate as Template、Delete；Case History 預設不保存 |
| Favorites | 新增、修改、複製、刪除、排序；只存濃度與每公斤劑量，不存 mL/hr |
| Drug Library | 6 種藥物、可搜尋、2 個比較表 |
| Settings | 主題、小數位數、IVG/GM/GE 名稱、預設濃度、快速體重、vial、syringe、提醒門檻 |
| 離線 | 所有資料存在本機 SQLite，不需帳號、不連網 |

### 尚未完成

- **背景本機通知**（App 不在前景時的停藥／剩餘藥液提醒）：目前只在 App 開啟時顯示。
- **Apple Watch**（兩個階段都尚未開始）。
- **Export PDF**（按鈕已標示尚未完成）；匯出目前用複製純文字／CSV。
- **Export 到檔案／分享**（expo-sharing）。
- **TCI PK/PD Simulator**：只有 Reference 頁；在模型參數完成原始文獻核對與驗證前，不顯示任何濃度曲線。
- 加密備份、多語系、Dynamic Type 完整測試、元件層級的 UI 測試。
- 未來模組：Vasopressors、Emergency Drugs、NMBA、Local Anesthetic、Regional、Pediatric、Fluid & Blood。

---

## 架構

```
app/
├── src/app/            # Expo Router 路由（每個檔案是一個畫面）
│   ├── (tabs)/         # Home、Calculator、Case（Active Case）、Drug Library、Settings
│   ├── case/           # New Case 各步驟
│   └── quick, dilution, bolus, favorites, history, library/[id], pkpd
├── src/engine/         # 純 TypeScript 計算引擎（不依賴 UI，可單獨測試）
│   ├── units.ts        # 嚴格單位系統：內部一律 μg、μg/mL
│   ├── calc.ts         # dose⇄rate、bolus、dilution、vial
│   ├── infusion.ts     # Event-based 輸注引擎、syringe、修改紀錄、重複偵測、時鐘檢查
│   ├── anthropometrics.ts
│   └── emergence.ts
├── src/data/
│   ├── drugs.ts              # 計算器共用的藥名、單位、濃度、顏色
│   ├── drug-reference.json   # 臨床參考資料（每筆有來源、情境、族群、更新日期、審核狀態）
│   └── library.ts            # Drug Library 內容（與計算器分開維護）
├── src/state/          # SQLite schema（db.ts）、store、型別、摘要／CSV
├── src/ui/             # 共用元件
└── __tests__/engine-test.ts
```

### 計算安全設計

- 所有藥量內部轉成 **μg**、濃度轉成 **μg/mL**，只在顯示時換回 mg，避免 1,000 倍錯誤。
- 藥液濃度（mg/mL、μg/mL）與 TCI Cp／Ce（μg/mL、ng/mL）是不同型別，計算函式不接受 TCI 濃度。
- 拒絕負數、0 或負數濃度、NaN、Infinity；文字欄位區分「空白」與「0」。
- 切換單位時保留 pump 速率並換算劑量，無法換算時清空。
- 改濃度會要求重新確認 pump 速率；收藏方案依新體重重新計算，不沿用前一位病人的 mL/hr。
- 累積量 = Σ（每段速率 × 時間 × 濃度）＋ 已確認 bolus，每次畫面更新都從 timestamp 重算。

### SQLite schema

見 `src/state/db.ts`：`settings`、`favorites`、`cases`（CaseData JSON，不含姓名、身分證、病歷號）、`infusion_events`（每筆事件一列，含完整修改歷史）、`reminders`（預留給背景通知）。

---

## 單元測試

`npm test` 共 57 項，全部通過，包含規格書的 Test 1–14：

| # | 情境 | 結果 |
| --- | --- | --- |
| 1 | Propofol 10 mg/mL，40 kg，30 mL/hr | 125 μg/kg/min = 7.5 mg/kg/hr |
| 2 | Remifentanil 10 μg/mL，40 kg，0.05 μg/kg/min | 12 mL/hr |
| 3 | Remifentanil 10 μg/mL，60 kg，0.1 μg/kg/min | 36 mL/hr |
| 4 | Alfentanil 100 μg/mL，40 kg，0.5 μg/kg/min | 12 mL/hr |
| 5 | Byfavo 2 mg/mL，40 kg，1 mg/kg/hr | 20 mL/hr |
| 6 | Byfavo 2 mg/mL，1 mg/min | 30 mL/hr |
| 7 | Alfentanil 100 μg/mL，3 mL，40 kg | 300 μg = 0.3 mg = 7.5 μg/kg |
| 8 | Remifentanil 1 mg / 100 mL | 10 μg/mL |
| 9 | Propofol 30 mL/hr × 20 min → 15 mL/hr × 20 min | 15 mL、150 mg |
| 10 | Test 9 ＋ 20 mg bolus | 170 mg |
| 11 | Syringe 50 mL，用掉 20 mL，15 mL/hr | 剩 30 mL、120 min |
| 12 | Alfentanil 100 μg/mL，40 kg，5 μg/kg | 200 μg = 2 mL |
| 13 | Byfavo 2 mg/mL，2.5 mg | 1.25 mL |
| 14 | Remifentanil 12 mL/hr 15 min、暫停 10 min、15 min | 6 mL、60 μg |

另外測試：7 種單位正反向一致、mg/μg 換算、無效輸入、空白與 0、濃度與體重變更、多段輸注、暫停中改速率、更換注射器與濃度、priming、從注射器抽 bolus、速率 0 或暫停時不顯示耗盡時間、修改與刪除保留歷史、補登時間、重複點擊、裝置時間異常、未來事件不計入、藥物彼此獨立、BMI／IBW／LBW、Alfentanil 停藥表。

尚未有自動測試：App 背景執行、當機恢復、通知、Apple Watch 同步、匯出（已在 web 版用無頭瀏覽器手動驗證完整建案流程與重新開啟後的案件恢復）。

---

## 臨床資料來源與待審核項目

資料整理自兩段 ChatGPT 對話，對話中引用：

- Miller's Anesthesia 10th Edition，Ch 16、21、22、23
- 台灣 Byfavo 仿單（2026-01-23 版）
- FDA 仿單：Diprivan、Ultiva、Alfenta
- BJA：Chinese clinical practice guidelines for total intravenous anaesthesia（Table 3、4）
- Vuyk 等人 Propofol／Alfentanil 交互作用研究
- 2022 胃鏡 Remimazolam＋Alfentanil 研究、2025 清醒纖維插管 RCT、2025 血管內手術 RCT、2026 婦科日間手術回溯研究

**全部標記 Pending Clinical Review**，因為還沒有人逐筆核對原始仿單或文獻。尚未填入文獻連結（`url: null`），不自行補上無法確認的連結。

需要醫師審核的重點：
1. `src/data/drug-reference.json` 每一筆劑量、情境、族群。審核後把 `status` 改成 `reviewed`、補上 `url`。
2. Alfentanil 依輸注時間的停藥表（來源表格沒有 3–4 小時這一列，App 顯示「個別評估」）。
3. Flumazenil、Naloxone 劑量（標示「待補」）。
4. Drug Library 中標示「待補」的欄位（起效時間、CSHT、配製保存期限、溶劑等）。
5. Byfavo 研究劑量是否適合納入。

---

## 已知限制與安全風險

- 累積量依**手動紀錄**估計，不與實體 pump 同步；漏記或記錯時間都會直接影響結果。
- 提醒目前只在 App 開啟時顯示，**不可作為唯一的安全監測**。
- Recovery Checklist 完成不代表符合拔管或出院條件。
- 臨床參考資料尚未審核，不得直接作為處方。
- Web 版只用於開發測試；臨床使用請用 iOS App。
- 尚未做完整無障礙（Dynamic Type、VoiceOver）實機測試。
