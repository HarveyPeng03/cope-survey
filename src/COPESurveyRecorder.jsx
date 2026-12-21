import React, { useState, useEffect, useRef, useMemo } from "react";
import JSZip from "jszip";

/* ============================================================
   和泰產物保險 — COPE 現場查勘紀錄 APP
   資料結構完全對齊 hotai-cope-report 技能 Round 0–5 問卷
   手機優先 · 自動暫存 · 匯出 JSON（存檔）＋ Markdown（生報告）
   ============================================================ */

// ---- 業別定義（對齊技能 Round 0 選單） ----
const INDUSTRIES = [
  { id: "M1", group: "製造業", label: "M1 輕工業電子組裝", desc: "連接器/PCB組裝/線材/測試設備" },
  { id: "M2", group: "製造業", label: "M2 金屬精密加工", desc: "CNC/沖壓/鑄造/航太/熱處理" },
  { id: "M3", group: "製造業", label: "M3 塑橡膠製品", desc: "射出/瓶胚/導光板/塑膠容器" },
  { id: "M4", group: "製造業", label: "M4 化工／塗料", desc: "有機化工/塗料/高分子聚合" },
  { id: "M5", group: "製造業", label: "M5 製藥／生技製造", desc: "原料藥/針劑/保健食品/發酵" },
  { id: "M6", group: "製造業", label: "M6 食品／農產加工", desc: "碾米/食品/飲料充填" },
  { id: "M7", group: "製造業", label: "M7 電力／電纜設備", desc: "電線電纜/變壓器/UPS" },
  { id: "M8", group: "製造業", label: "M8 能源科技", desc: "太陽能/固態電池/半導體設備" },
  { id: "BATT", group: "其他業別", label: "電池／儲能", desc: "鋰電池模組/UPS/儲能組裝" },
  { id: "SEMI", group: "其他業別", label: "半導體／IC 設計", desc: "IC設計/晶圓/量測設備" },
  { id: "WARE", group: "其他業別", label: "倉儲／物流", desc: "公共倉/電商/保稅/冷凍倉" },
  { id: "HOTEL", group: "其他業別", label: "飯店／觀光", desc: "渡假飯店/主題樂園/溫泉" },
  { id: "OFFICE", group: "其他業別", label: "辦公室／商業／生技", desc: "辦公大樓/研發/醫材/電視台" },
  { id: "PUBLIC", group: "其他業別", label: "公共建設", desc: "文化設施/展演/政府/轉運站" },
  { id: "GENERAL", group: "其他業別", label: "其他／通用", desc: "不特定業別的通用查勘模板" },
];

// ---- 各業別核心問卷（Round 2，對齊技能 17–25 題） ----
const CORE_QUESTIONS = {
  M1: [
    "主要原料及產品",
    "塑膠射出成型？機台數量、操作溫度、獨立乾燥/供料桶？夜間無人運作？過溫警報及自動斷電？",
    "烙鐵/回焊爐/波焊爐？助焊劑種類（免洗/水洗/酒精基）及用量？",
    "SMT 生產線？清洗使用溶劑型或水性？",
    "烘烤箱/恆溫恆濕機？操作溫度、跨夜/無人操作？",
    "燒機測試區？同時測試台數、獨立滅火保護？",
    "易燃化學品（酒精/IPA/丙酮）使用量及存放（防爆櫃？）",
    "電動堆高機：數量、充電區位置及安全措施",
    "電氣設備：台電進廠電壓、變壓器規格、保養頻率、紅外線熱像掃描頻率",
  ],
  M2: [
    "主要原料及產品",
    "高溫設備（燒結/熔爐/滲碳/淬火/退火爐）？燃料、溫度、過溫警報及自動遮斷？",
    "氣體種類（LPG/氮/氫/乙炔/氧）？儲存位置、用量、洩漏偵測器及警報接點？",
    "淬火油用量及閃火點；油槽自動滅火保護？",
    "切削液/冷卻液：水性或油性？用量？",
    "廢氣管線材質（PP 易延燒？）；廢氣洗滌塔？",
    "氣體變成爐（瓦斯裂解）？尾氣處理？",
    "鑄造/鍛造：熔化設備、電力或燃油？模具冷卻水接緊急電源？",
    "電氣設備：保養頻率、紅外線熱像掃描頻率",
  ],
  M3: [
    "主要原料（塑膠粒種類）及產品",
    "射出機台數、操作溫度、過溫警報及自動斷電？乾燥供料（一對一/集中）？夜間無人運轉？",
    "靜電消除器？接地措施？（塑膠粉塵靜電起火）",
    "粉塵/粒料集塵系統（旋風/袋式）？集塵灰處理週期？",
    "印刷/塗佈製程？油墨/塗料閃火點？",
    "熱媒油系統？操作溫度、燃料、過溫保護？",
    "吹瓶/延伸吹瓶？操作溫度及保護措施？",
    "電動堆高機：充電區與塑膠粒/成品距離",
    "塑膠粒大量存放方式及儲量（太空包/散裝？倉庫位置？）",
  ],
  M4: [
    "主要產品及原料（含低閃火點品項）",
    "製程類型（批次/連續）？反應槽材質、操作壓力/溫度？",
    "易燃液體（閃火點<60°C）：種類、儲量、儲槽類型；防溢堤/接地/洩漏偵測？",
    "高壓/高溫設備：最高壓力、溫度、緊急遮斷（中控室連動？）",
    "氣體 LPG/天然氣管線：防爆型洩漏偵測器？自動遮斷閥？",
    "廢氣管線材質（PP 易延燒）、廢氣洗滌塔幾座？",
    "熱媒油鍋爐或電加熱？燃料、過溫保護？",
    "製程區防爆電氣、接地及管線跨接是否完全？",
    "危險品倉：防爆電氣、集液溝、通風？與製程區棟距？",
  ],
  M5: [
    "主要產品及製程類型（無菌API/製劑/發酵/保健食品）",
    "有機溶劑種類及閃火點；儲槽/調配室防爆、接地跨接、氮封、洩漏偵測？搬運防溢？",
    "氫化反應？氫氣洩漏偵測器位置、手動/自動遮斷？",
    "粉狀原料投料？集塵設備（防粉塵爆炸）？",
    "鍋爐：燃料種類、瓦斯洩漏偵測及自動遮斷？",
    "冷凍/冷卻：冰水主機接緊急電源？冷媒種類？",
    "無菌室/潔淨室：金屬庫板隔間？潔淨等級？防火填塞？",
    "廢溶劑回收蒸餾（蒸餾塔溫度/壓力超溫保護）？",
    "特殊氣體鋼瓶（液氮/液氧/氨氣）儲量及存放安全？",
  ],
  M6: [
    "主要原料及產品",
    "明火/高溫乾燥設備？燃料、操作溫度、超溫保護？",
    "研磨/輾碾產生粉塵？集塵設備（旋風/脈衝）、處理及清理週期？電氣設備粉塵堆積？",
    "發酵設備？容量、蒸氣加熱、冷熱套管？",
    "殺菌設備（蒸氣殺菌/高溫充填）？",
    "LPG/天然氣炊煮或加熱？洩漏偵測器及遮斷？",
    "包裝：熱封機？噴印機（墨水閃火點）？",
    "冷凍/冷藏倉：溫控設備接緊急電源？",
    "電動堆高機：充電區是否遠離糧食儲存區？",
  ],
  M7: [
    "主要原料及產品（銅線/PVC/橡膠絕緣材料）",
    "高溫熔爐（銅/鋁）？燃料、操作溫度、超溫警報及自動停止？循環冷卻水接緊急電源？",
    "天然氣/LPG：洩漏偵測器數量位置、報警設定？",
    "電鍍作業？溶液種類、溫度控制、防溢？",
    "被覆製程（押出機）：操作溫度、PVC/橡膠燃燒特性？",
    "高電壓/燃燒測試設備？測試頻率及防護？",
    "廢氣排放：管線材質（PP不耐火？）、洗滌塔保養？",
    "廢溶劑/廢油處理？儲量及存放安全？",
    "蒸氣鍋爐：規格、燃料、安全閥測試頻率？",
  ],
  M8: [
    "主要產品及關鍵製程（PECVD/磊晶/網印/ALD）",
    "IPA 等低閃火點溶劑：中央供應系統？儲槽容量、防溢堤、洩漏偵測、CO2 自動滅火？",
    "特殊氣體（SiH4/NH3/PH3/NF3）：氣瓶櫃安全（AVG/流量限制/自動撒水）？洩爆口？訊號接中控室？",
    "酸鹼液（HCl/HF/HNO3/KOH/NaOH）：雙套管？鐵氟龍/CPVC？洩漏偵測及防溢？",
    "製程設備無人時繼續操作（PECVD/爐管）？",
    "廢氣洗滌塔：位置、管線材質、保養計畫？",
    "地震儀（甲類危險性工作場所）？",
    "製程化學品分區存放（可燃/腐蝕/氧化劑分開）？",
    "電氣設備：UPS 系統及台電備援線路？",
  ],
  BATT: [
    "主要產品及電芯種類（LFP/NMC/固態/其他）",
    "電芯原料來源：自產或外購成品電芯？",
    "BMS 是否監控每顆電芯溫度？（僅端點監控風險高）",
    "充放電測試（燒機）：同時台數、最長週期、獨立滅火系統、跨夜/無人？",
    "成品以滿電狀態存放？廠內最長滯留幾個月？",
    "廠內有儲能貨櫃運轉中（如台電調頻）？規格、位置、BMS、消防？",
    "電芯搬運：人工或 AGV？AGV 電池種類及充電？",
    "電解液儲存：閃火點、存量、防爆措施？",
    "電氣設備：台電進廠電壓、變壓器規格、保養頻率",
  ],
  SEMI: [
    "主要業務：IC 設計辦公室？測試設備廠？封裝廠？",
    "貨物種類（IC晶片/晶圓/高價測試設備）？保額是否偏低？",
    "無塵室？潔淨等級？",
    "化學品：酸鹼液、有機溶劑、特殊氣體（氫/氮）？",
    "電力：UPS 系統？精密空調（CRAC）？",
    "同棟其他樓層用途？外部曝露（餐廳/便利商店）？",
  ],
  WARE: [
    "主要儲存貨物種類及包裝（棧板/紙箱/袋裝）",
    "危險品？（酒類>35度/鋰電池/化學品）危險品倉分區？",
    "料架類型（重型/AS-RS/落地棧板）、高度及基座固定？",
    "電動堆高機數量、充電區安全（夜間持續充電？與貨物距離？）",
    "溫控倉庫（冷凍/冷藏）？溫控設備接緊急電源？",
    "ABC 存貨分區（高價值、易燃品分離）？",
  ],
  HOTEL: [
    "棟數及各棟用途（客房/宴會廳/溫泉/主題設施）",
    "客房數量、員工人數、24小時中控室？",
    "廚房數量位置；炊煮燃料（LPG/天然氣/電）；廚房罩滅火系統？",
    "溫泉/鍋爐：燃料、加熱設備規格、瓦斯洩漏偵測器？",
    "地下停車場？防洪措施（閘門高度/抽水泵）？",
    "外牆/屋頂特殊材質（玻璃帷幕/太陽能板/冷卻水塔位置）",
    "主要天災風險（颱風/地震/山崩土石流/洪水地勢）",
    "全館自動撒水？哪些區域有/沒有？",
  ],
  OFFICE: [
    "業務性質：辦公室？研發實驗室？醫材組裝？",
    "位於幾樓？同棟其他樓層外部曝露（餐廳/便利商店）？",
    "實驗室分區（細菌室/細胞室/滅菌室）？",
    "氣體鋼瓶（可燃/氧氣）種類、數量、存放位置",
    "化學品種類、防爆櫃數量、抽氣櫃數量",
    "大樓消防設備業主自管或公設管委會？",
  ],
  PUBLIC: [
    "建物用途（文化設施/展演場館/政府機關）",
    "各棟/各區域用途，高價值設備集中區域？",
    "主要火載量來源（木質裝潢/布幕/設備）？",
    "各棟間距離（>15m 可視為獨立風險）？",
    "公設消防設備維護單位？24小時中控室？",
    "特殊天災風險（臨海颱風/沿河洪水）？",
  ],
};

const isManufacturing = (id) => (id ? /^M[1-8]$/.test(id) || id === "BATT" : false);

// ── 業別核心問卷結構化 schema ──
// 每題 type: text | number | select | multi | yn(有無，點「有」展開 sub 子欄位)
// sub 子欄位同樣支援 text/number/select/multi
// 已改為 schema 的業別在此定義；未定義者 fallback 回舊 CORE_QUESTIONS 文字問卷。
const CORE_SCHEMA = {
  M1: [
    { key: "material", q: "主要原料及產品", type: "text" },
    { key: "injection", q: "塑膠射出成型", type: "yn", sub: [
      { key: "count", label: "機台數量", type: "number", unit: "台" },
      { key: "temp", label: "操作溫度", type: "number", unit: "℃" },
      { key: "dryer", label: "乾燥供料", type: "select", opts: ["一對一獨立乾燥桶", "集中乾燥"] },
      { key: "night", label: "夜間無人運作", type: "select", opts: ["是", "否"] },
      { key: "protect", label: "過溫警報及自動斷電", type: "select", opts: ["有", "無"] },
    ] },
    { key: "solder", q: "烙鐵/回焊爐/波焊爐", type: "yn", sub: [
      { key: "flux", label: "助焊劑種類", type: "select", opts: ["免洗", "水洗", "酒精基"] },
      { key: "usage", label: "用量", type: "text" },
    ] },
    { key: "smt", q: "SMT 生產線", type: "yn", sub: [
      { key: "cleaner", label: "清洗劑", type: "select", opts: ["溶劑型", "水性", "無清洗"] },
    ] },
    { key: "oven", q: "烘烤箱/恆溫恆濕機", type: "yn", sub: [
      { key: "temp", label: "操作溫度", type: "number", unit: "℃" },
      { key: "night", label: "跨夜無人操作", type: "select", opts: ["是", "否"] },
    ] },
    { key: "burnin", q: "燒機測試區", type: "yn", sub: [
      { key: "count", label: "同時測試台數", type: "number", unit: "台" },
      { key: "suppress", label: "獨立滅火保護", type: "select", opts: ["有", "無"] },
    ] },
    { key: "flammable", q: "易燃化學品（酒精/IPA/丙酮）", type: "yn", sub: [
      { key: "usage", label: "使用量", type: "text" },
      { key: "storage", label: "存放", type: "select", opts: ["防爆櫃", "一般櫃", "未管制"] },
    ] },
  ],
  M2: [
    { key: "material", q: "主要原料及產品", type: "text" },
    { key: "furnace", q: "高溫設備（燒結/熔爐/滲碳/淬火/退火爐）", type: "yn", sub: [
      { key: "fuel", label: "燃料", type: "select", opts: ["天然氣", "LPG", "電力", "燃油"] },
      { key: "temp", label: "操作溫度", type: "number", unit: "℃" },
      { key: "protect", label: "過溫警報及自動遮斷", type: "select", opts: ["有", "無"] },
    ] },
    { key: "gas", q: "使用氣體（LPG/氮/氫/乙炔/氧）", type: "yn", sub: [
      { key: "types", label: "種類", type: "multi", opts: ["LPG", "氮氣", "氫氣", "乙炔", "氧氣"] },
      { key: "detector", label: "洩漏偵測器", type: "select", opts: ["有", "無"] },
      { key: "alarm", label: "警報接點24h有人", type: "select", opts: ["是", "否"] },
    ] },
    { key: "quench", q: "淬火油", type: "yn", sub: [
      { key: "flash", label: "閃火點", type: "number", unit: "℃" },
      { key: "suppress", label: "油槽自動滅火", type: "select", opts: ["有", "無"] },
    ] },
    { key: "coolant", q: "切削液/冷卻液", type: "yn", sub: [
      { key: "type", label: "類型", type: "select", opts: ["水性", "油性"] },
      { key: "usage", label: "用量", type: "text" },
    ] },
    { key: "exhaust", q: "廢氣管線/洗滌塔", type: "yn", sub: [
      { key: "material", label: "管線材質", type: "select", opts: ["PP(易延燒)", "不鏽鋼", "鍍鋅"] },
      { key: "scrubber", label: "廢氣洗滌塔", type: "select", opts: ["有", "無"] },
    ] },
    { key: "cracker", q: "氣體變成爐（瓦斯裂解）", type: "yn", sub: [
      { key: "treat", label: "尾氣處理", type: "text" },
    ] },
    { key: "casting", q: "鑄造/鍛造", type: "yn", sub: [
      { key: "melt", label: "熔化設備", type: "select", opts: ["電力", "燃油"] },
      { key: "coolEmerg", label: "模具冷卻水接緊急電源", type: "select", opts: ["是", "否"] },
    ] },
  ],
  M3: [
    { key: "material", q: "主要原料（塑膠粒種類）及產品", type: "text" },
    { key: "injection", q: "射出機", type: "yn", sub: [
      { key: "count", label: "機台數量", type: "number", unit: "台" },
      { key: "temp", label: "操作溫度", type: "number", unit: "℃" },
      { key: "protect", label: "過溫警報及自動斷電", type: "select", opts: ["有", "無"] },
      { key: "dryer", label: "乾燥供料", type: "select", opts: ["一對一", "集中"] },
      { key: "night", label: "夜間無人運轉", type: "select", opts: ["是", "否"] },
    ] },
    { key: "static", q: "靜電消除器/接地", type: "yn", sub: [
      { key: "detail", label: "說明", type: "text" },
    ] },
    { key: "dust", q: "粉塵/粒料集塵系統", type: "yn", sub: [
      { key: "type", label: "型式", type: "select", opts: ["旋風", "袋式"] },
      { key: "cycle", label: "集塵灰處理週期", type: "text" },
    ] },
    { key: "print", q: "印刷/塗佈製程", type: "yn", sub: [
      { key: "flash", label: "油墨/塗料閃火點", type: "number", unit: "℃" },
    ] },
    { key: "hotoil", q: "熱媒油系統", type: "yn", sub: [
      { key: "temp", label: "操作溫度", type: "number", unit: "℃" },
      { key: "fuel", label: "燃料", type: "select", opts: ["天然氣", "LPG", "電力"] },
      { key: "protect", label: "過溫保護", type: "select", opts: ["有", "無"] },
    ] },
    { key: "blow", q: "吹瓶/延伸吹瓶", type: "yn", sub: [
      { key: "temp", label: "操作溫度", type: "number", unit: "℃" },
      { key: "protect", label: "保護措施", type: "text" },
    ] },
    { key: "pellet", q: "塑膠粒大量存放", type: "yn", sub: [
      { key: "method", label: "存放方式", type: "select", opts: ["太空包", "散裝"] },
      { key: "location", label: "倉庫位置", type: "text" },
    ] },
  ],
  M4: [
    { key: "material", q: "主要產品及原料（含低閃火點品項）", type: "text" },
    { key: "process", q: "製程類型", type: "select", opts: ["批次式", "連續式"] },
    { key: "flammable", q: "易燃液體（閃火點<60°C）", type: "yn", sub: [
      { key: "types", label: "種類/儲量", type: "text" },
      { key: "tank", label: "儲槽類型", type: "select", opts: ["固定儲槽", "桶裝"] },
      { key: "dyke", label: "防溢堤", type: "select", opts: ["有", "無"] },
      { key: "detect", label: "洩漏偵測", type: "select", opts: ["有", "無"] },
    ] },
    { key: "highpt", q: "高壓/高溫設備", type: "yn", sub: [
      { key: "pressure", label: "最高壓力", type: "number", unit: "bar" },
      { key: "temp", label: "最高溫度", type: "number", unit: "℃" },
      { key: "esd", label: "緊急遮斷(中控連動)", type: "select", opts: ["有", "無"] },
    ] },
    { key: "gas", q: "LPG/天然氣管線", type: "yn", sub: [
      { key: "detector", label: "防爆型洩漏偵測器", type: "select", opts: ["有", "無"] },
      { key: "valve", label: "自動遮斷閥", type: "select", opts: ["有", "無"] },
    ] },
    { key: "exhaust", q: "廢氣管線/洗滌塔", type: "yn", sub: [
      { key: "material", label: "管線材質", type: "select", opts: ["PP(易延燒)", "不鏽鋼", "FRP"] },
      { key: "scrubberN", label: "洗滌塔數量", type: "number", unit: "座" },
    ] },
    { key: "hotoil", q: "熱媒油鍋爐/電加熱系統", type: "yn", sub: [
      { key: "fuel", label: "燃料", type: "select", opts: ["天然氣", "LPG", "燃油", "電力"] },
      { key: "protect", label: "過溫保護", type: "select", opts: ["有", "無"] },
    ] },
    { key: "exproof", q: "製程區防爆電氣/接地/跨接", type: "select", opts: ["完全", "部分", "無"] },
    { key: "chemstore", q: "危險品倉（化學品倉）", type: "yn", sub: [
      { key: "exproof", label: "防爆電氣", type: "select", opts: ["有", "無"] },
      { key: "sump", label: "集液溝", type: "select", opts: ["有", "無"] },
      { key: "vent", label: "通風", type: "select", opts: ["有", "無"] },
      { key: "dist", label: "與製程區棟距", type: "number", unit: "M" },
    ] },
  ],
  M5: [
    { key: "material", q: "主要產品及製程類型", type: "select", opts: ["無菌原料藥API", "製劑", "發酵", "保健食品"] },
    { key: "solvent", q: "有機溶劑", type: "yn", sub: [
      { key: "types", label: "種類/閃火點", type: "text" },
      { key: "exproof", label: "儲槽/調配室防爆", type: "select", opts: ["有", "無"] },
      { key: "n2", label: "氮封", type: "select", opts: ["有", "無"] },
      { key: "detect", label: "洩漏偵測", type: "select", opts: ["有", "無"] },
    ] },
    { key: "hydro", q: "氫化反應", type: "yn", sub: [
      { key: "detector", label: "氫氣洩漏偵測器", type: "select", opts: ["有", "無"] },
      { key: "esd", label: "遮斷方式", type: "select", opts: ["自動", "手動", "無"] },
    ] },
    { key: "powder", q: "粉狀原料投料", type: "yn", sub: [
      { key: "dust", label: "集塵設備(防粉塵爆炸)", type: "select", opts: ["有", "無"] },
    ] },
    { key: "boiler", q: "鍋爐", type: "yn", sub: [
      { key: "fuel", label: "燃料", type: "select", opts: ["LPG", "天然氣", "燃油", "電力加熱"] },
      { key: "detect", label: "瓦斯洩漏偵測及自動遮斷", type: "select", opts: ["有", "無"] },
    ] },
    { key: "cooling", q: "冷凍/冷卻系統", type: "yn", sub: [
      { key: "emerg", label: "冰水主機接緊急電源", type: "select", opts: ["是", "否"] },
      { key: "refrig", label: "冷媒種類", type: "text" },
    ] },
    { key: "cleanroom", q: "無菌室/潔淨室", type: "yn", sub: [
      { key: "panel", label: "金屬庫板隔間", type: "select", opts: ["是", "否"] },
      { key: "grade", label: "潔淨等級", type: "text" },
      { key: "seal", label: "防火填塞", type: "select", opts: ["有", "無"] },
    ] },
    { key: "distill", q: "廢溶劑回收蒸餾設備", type: "yn", sub: [
      { key: "protect", label: "蒸餾塔溫度/壓力超溫保護", type: "select", opts: ["有", "無"] },
    ] },
    { key: "gascyl", q: "特殊氣體鋼瓶（液氮/液氧/氨氣）", type: "yn", sub: [
      { key: "detail", label: "儲量及存放安全", type: "text" },
    ] },
  ],
  M6: [
    { key: "material", q: "主要原料及產品", type: "text" },
    { key: "dryer", q: "明火/高溫乾燥設備", type: "yn", sub: [
      { key: "fuel", label: "燃料", type: "select", opts: ["稻殼", "柴油", "天然氣", "電力"] },
      { key: "temp", label: "操作溫度", type: "number", unit: "℃" },
      { key: "protect", label: "超溫保護", type: "select", opts: ["有", "無"] },
    ] },
    { key: "grind", q: "研磨/輾碾產生粉塵", type: "yn", sub: [
      { key: "dust", label: "集塵設備", type: "select", opts: ["旋風", "脈衝", "無"] },
      { key: "cycle", label: "清理週期", type: "text" },
      { key: "accum", label: "電氣設備粉塵堆積", type: "select", opts: ["有", "無"] },
    ] },
    { key: "ferment", q: "發酵設備", type: "yn", sub: [
      { key: "cap", label: "容量", type: "text" },
      { key: "heat", label: "蒸氣加熱/冷熱套管", type: "text" },
    ] },
    { key: "sterile", q: "殺菌設備（蒸氣殺菌/高溫充填）", type: "yn", sub: [
      { key: "detail", label: "說明", type: "text" },
    ] },
    { key: "gas", q: "LPG/天然氣炊煮或加熱", type: "yn", sub: [
      { key: "detect", label: "洩漏偵測器及遮斷", type: "select", opts: ["有", "無"] },
    ] },
    { key: "pack", q: "包裝製程", type: "yn", sub: [
      { key: "sealer", label: "熱封機", type: "select", opts: ["有", "無"] },
      { key: "ink", label: "噴印機墨水閃火點", type: "number", unit: "℃" },
    ] },
    { key: "cold", q: "冷凍/冷藏倉", type: "yn", sub: [
      { key: "emerg", label: "溫控設備接緊急電源", type: "select", opts: ["是", "否"] },
    ] },
  ],
  M7: [
    { key: "material", q: "主要原料及產品（銅線/PVC/橡膠絕緣材料）", type: "text" },
    { key: "furnace", q: "高溫熔爐（銅/鋁）", type: "yn", sub: [
      { key: "fuel", label: "燃料", type: "select", opts: ["天然氣", "LPG", "電力"] },
      { key: "temp", label: "操作溫度", type: "number", unit: "℃" },
      { key: "protect", label: "超溫警報及自動停止", type: "select", opts: ["有", "無"] },
      { key: "coolEmerg", label: "循環冷卻水接緊急電源", type: "select", opts: ["是", "否"] },
    ] },
    { key: "gas", q: "天然氣/LPG使用", type: "yn", sub: [
      { key: "detector", label: "洩漏偵測器", type: "select", opts: ["有", "無"] },
      { key: "count", label: "數量/位置", type: "text" },
    ] },
    { key: "plating", q: "電鍍作業", type: "yn", sub: [
      { key: "solution", label: "溶液種類", type: "text" },
      { key: "overflow", label: "防溢措施", type: "select", opts: ["有", "無"] },
    ] },
    { key: "extrude", q: "被覆製程（押出機）", type: "yn", sub: [
      { key: "temp", label: "操作溫度", type: "number", unit: "℃" },
      { key: "material", label: "原料燃燒特性", type: "text" },
    ] },
    { key: "hvtest", q: "高電壓/燃燒測試設備", type: "yn", sub: [
      { key: "freq", label: "測試頻率", type: "text" },
      { key: "protect", label: "防護", type: "text" },
    ] },
    { key: "exhaust", q: "廢氣排放", type: "yn", sub: [
      { key: "material", label: "管線材質", type: "select", opts: ["PP(不耐火)", "不鏽鋼", "FRP"] },
      { key: "scrubber", label: "洗滌塔保養", type: "text" },
    ] },
    { key: "waste", q: "廢溶劑/廢油處理", type: "yn", sub: [
      { key: "detail", label: "儲量及存放安全", type: "text" },
    ] },
    { key: "boiler", q: "蒸氣鍋爐", type: "yn", sub: [
      { key: "fuel", label: "燃料", type: "select", opts: ["天然氣", "LPG", "燃油", "電力加熱"] },
      { key: "valve", label: "安全閥測試頻率", type: "text" },
    ] },
  ],
  M8: [
    { key: "material", q: "主要產品及關鍵製程（PECVD/磊晶/網印/ALD）", type: "text" },
    { key: "ipa", q: "IPA 等低閃火點溶劑", type: "yn", sub: [
      { key: "supply", label: "中央供應系統", type: "select", opts: ["有", "無"] },
      { key: "dyke", label: "儲槽防溢堤", type: "select", opts: ["有", "無"] },
      { key: "detect", label: "洩漏偵測", type: "select", opts: ["有", "無"] },
      { key: "co2", label: "CO2自動滅火", type: "select", opts: ["有", "無"] },
    ] },
    { key: "specgas", q: "特殊氣體（SiH4/NH3/PH3/NF3）", type: "yn", sub: [
      { key: "types", label: "種類", type: "multi", opts: ["矽烷SiH4", "氨NH3", "磷化氫PH3", "三氟化氮NF3"] },
      { key: "cabinet", label: "氣瓶櫃安全", type: "multi", opts: ["AVG洩漏裝置", "流量限制", "自動撒水"] },
      { key: "vent", label: "洩爆口", type: "select", opts: ["有", "無"] },
      { key: "signal", label: "偵測訊號接中控室", type: "select", opts: ["有", "無"] },
    ] },
    { key: "acid", q: "酸鹼液（HCl/HF/HNO3/KOH/NaOH）", type: "yn", sub: [
      { key: "pipe", label: "雙套管", type: "select", opts: ["有", "無"] },
      { key: "material", label: "管材", type: "select", opts: ["鐵氟龍", "CPVC"] },
      { key: "detect", label: "洩漏偵測及防溢", type: "select", opts: ["有", "無"] },
    ] },
    { key: "unattended", q: "製程設備無人時繼續操作（PECVD/爐管）", type: "select", opts: ["是", "否"] },
    { key: "scrubber", q: "廢氣洗滌塔", type: "yn", sub: [
      { key: "material", label: "連接管線材質", type: "text" },
      { key: "maintain", label: "保養計畫", type: "text" },
    ] },
    { key: "seismic", q: "地震儀（甲類危險性工作場所）", type: "yn", sub: [
      { key: "detail", label: "說明", type: "text" },
    ] },
    { key: "chemzone", q: "製程化學品分區存放（可燃/腐蝕/氧化劑分開）", type: "select", opts: ["有專區", "混放"] },
  ],
  BATT: [
    { key: "product", q: "主要產品及電芯種類", type: "select", opts: ["磷酸鐵鋰LFP", "三元NMC", "固態電池", "其他"] },
    { key: "source", q: "電芯原料來源", type: "select", opts: ["自產", "外購成品電芯"] },
    { key: "bms", q: "BMS 監控每顆電芯溫度", type: "select", opts: ["是", "否(僅端點監控)"] },
    { key: "burnin", q: "充放電測試（燒機）", type: "yn", sub: [
      { key: "count", label: "同時測試台數", type: "number", unit: "台" },
      { key: "cycle", label: "最長測試週期", type: "number", unit: "hr" },
      { key: "suppress", label: "獨立滅火系統", type: "select", opts: ["有", "無"] },
      { key: "night", label: "跨夜/無人進行", type: "select", opts: ["是", "否"] },
    ] },
    { key: "fullcharge", q: "成品以滿電狀態存放", type: "yn", sub: [
      { key: "months", label: "廠內最長滯留", type: "number", unit: "月" },
    ] },
    { key: "container", q: "廠內儲能貨櫃運轉中（如台電調頻）", type: "yn", sub: [
      { key: "spec", label: "規格/位置", type: "text" },
      { key: "bms", label: "BMS/消防", type: "text" },
    ] },
    { key: "electrolyte", q: "電解液儲存", type: "yn", sub: [
      { key: "flash", label: "閃火點", type: "number", unit: "℃" },
      { key: "protect", label: "防爆措施", type: "select", opts: ["有", "無"] },
    ] },
  ],
  SEMI: [
    { key: "business", q: "主要業務", type: "select", opts: ["IC設計辦公室", "測試設備廠", "封裝廠"] },
    { key: "goods", q: "貨物種類/保額", type: "text" },
    { key: "cleanroom", q: "無塵室", type: "yn", sub: [
      { key: "grade", label: "潔淨等級", type: "text" },
    ] },
    { key: "chem", q: "化學品（酸鹼/有機溶劑/特殊氣體）", type: "yn", sub: [
      { key: "types", label: "種類", type: "multi", opts: ["酸鹼液", "有機溶劑", "氫氣", "氮氣"] },
    ] },
    { key: "power", q: "電力（UPS/精密空調CRAC）", type: "yn", sub: [
      { key: "ups", label: "UPS系統", type: "select", opts: ["有", "無"] },
      { key: "crac", label: "精密空調CRAC", type: "select", opts: ["有", "無"] },
    ] },
    { key: "exposure", q: "同棟其他樓層外部曝露（餐廳/便利商店）", type: "text" },
  ],
  WARE: [
    { key: "goods", q: "主要儲存貨物種類及包裝", type: "text" },
    { key: "danger", q: "危險品（酒類>35度/鋰電池/化學品）", type: "yn", sub: [
      { key: "types", label: "種類", type: "multi", opts: ["酒類>35度", "鋰電池", "化學品"] },
      { key: "zone", label: "危險品倉分區", type: "select", opts: ["有", "無"] },
    ] },
    { key: "rack", q: "料架", type: "select", opts: ["重型料架", "AS-RS", "落地棧板"] },
    { key: "temp", q: "溫控倉庫（冷凍/冷藏）", type: "yn", sub: [
      { key: "emerg", label: "溫控設備接緊急電源", type: "select", opts: ["是", "否"] },
    ] },
    { key: "abc", q: "ABC 存貨分區（高價值、易燃品分離）", type: "select", opts: ["有", "無"] },
  ],
  HOTEL: [
    { key: "buildings", q: "棟數及各棟用途（客房/宴會廳/溫泉/主題設施）", type: "text" },
    { key: "rooms", q: "客房數量/員工/中控室", type: "text" },
    { key: "kitchen", q: "廚房", type: "yn", sub: [
      { key: "fuel", label: "炊煮燃料", type: "select", opts: ["LPG", "天然氣", "電"] },
      { key: "hood", label: "廚房罩滅火系統", type: "select", opts: ["有", "無"] },
    ] },
    { key: "boiler", q: "溫泉/鍋爐", type: "yn", sub: [
      { key: "fuel", label: "燃料", type: "select", opts: ["LPG", "天然氣", "燃油", "電力"] },
      { key: "detect", label: "瓦斯洩漏偵測器", type: "select", opts: ["有", "無"] },
    ] },
    { key: "parking", q: "地下停車場", type: "yn", sub: [
      { key: "flood", label: "防洪措施(閘門/抽水泵)", type: "text" },
    ] },
    { key: "facade", q: "外牆/屋頂特殊材質", type: "text" },
    { key: "disaster", q: "主要天災風險", type: "multi", opts: ["颱風", "地震", "山崩土石流", "洪水"] },
    { key: "sprinkler", q: "全館自動撒水", type: "select", opts: ["全區", "部分區域", "無"] },
  ],
  OFFICE: [
    { key: "nature", q: "業務性質", type: "select", opts: ["辦公室", "研發實驗室", "醫材組裝"] },
    { key: "floor", q: "位於幾樓/同棟外部曝露", type: "text" },
    { key: "lab", q: "實驗室分區（細菌室/細胞室/滅菌室）", type: "yn", sub: [
      { key: "detail", label: "分區說明", type: "text" },
    ] },
    { key: "gascyl", q: "氣體鋼瓶（可燃/氧氣）", type: "yn", sub: [
      { key: "types", label: "種類/數量/存放位置", type: "text" },
    ] },
    { key: "chem", q: "化學品/防爆櫃/抽氣櫃", type: "yn", sub: [
      { key: "detail", label: "種類及數量", type: "text" },
    ] },
    { key: "firemgmt", q: "大樓消防設備管理", type: "select", opts: ["業主自管", "公設管委會"] },
  ],
  PUBLIC: [
    { key: "usage", q: "建物用途", type: "select", opts: ["文化設施", "展演場館", "政府機關"] },
    { key: "zones", q: "各棟/各區域用途，高價值設備集中區", type: "text" },
    { key: "fireload", q: "主要火載量來源", type: "multi", opts: ["木質裝潢", "布幕", "設備"] },
    { key: "dist", q: "各棟間距離（>15m可視為獨立風險）", type: "number", unit: "M" },
    { key: "firemgmt", q: "公設消防設備維護/中控室", type: "text" },
    { key: "disaster", q: "特殊天災風險", type: "multi", opts: ["臨海颱風", "沿河洪水"] },
  ],
  GENERAL: [
    { key: "nature", q: "主要營業性質及標的用途", type: "text" },
    { key: "process", q: "主要製程或作業內容", type: "text" },
    { key: "hotwork", q: "高溫/明火設備（爐/窯/鍋爐/烘乾）", type: "yn", sub: [
      { key: "type", label: "設備類型", type: "text" },
      { key: "fuel", label: "燃料", type: "select", opts: ["天然氣", "LPG", "電力", "燃油", "生質燃料"] },
      { key: "temp", label: "操作溫度", type: "number", unit: "℃" },
      { key: "protect", label: "過溫警報及自動遮斷", type: "select", opts: ["有", "無"] },
    ] },
    { key: "flammable", q: "可燃/易燃物料（溶劑/油品/化學品）", type: "yn", sub: [
      { key: "types", label: "種類/儲量", type: "text" },
      { key: "flash", label: "最低閃火點", type: "number", unit: "℃" },
      { key: "storage", label: "存放", type: "select", opts: ["專區/防爆櫃", "一般櫃", "未管制"] },
      { key: "detect", label: "洩漏偵測", type: "select", opts: ["有", "無"] },
    ] },
    { key: "gas", q: "使用氣體（可燃/助燃/毒性）", type: "yn", sub: [
      { key: "types", label: "種類", type: "multi", opts: ["天然氣", "LPG", "氫氣", "乙炔", "氧氣", "氮氣", "特殊氣體"] },
      { key: "detector", label: "洩漏偵測器", type: "select", opts: ["有", "無"] },
      { key: "valve", label: "自動遮斷閥", type: "select", opts: ["有", "無"] },
    ] },
    { key: "dust", q: "粉塵作業（研磨/切削/噴塗）", type: "yn", sub: [
      { key: "collect", label: "集塵設備", type: "select", opts: ["有", "無"] },
      { key: "explosion", label: "防爆/洩爆措施", type: "select", opts: ["有", "無"] },
    ] },
    { key: "special", q: "特殊高風險作業", type: "yn", sub: [
      { key: "detail", label: "說明", type: "text" },
    ] },
    { key: "highvalue", q: "高價值/關鍵設備集中", type: "yn", sub: [
      { key: "detail", label: "設備及位置", type: "text" },
      { key: "protect", label: "專屬防護", type: "text" },
    ] },
    { key: "storage", q: "大量物料/成品儲存", type: "yn", sub: [
      { key: "detail", label: "內容及儲量", type: "text" },
    ] },
    { key: "utility", q: "重要公用設備（鍋爐/發電機/空壓/冰機）", type: "yn", sub: [
      { key: "detail", label: "項目及位置", type: "text" },
      { key: "emerg", label: "接緊急電源", type: "select", opts: ["是", "否"] },
    ] },
    { key: "disaster", q: "主要天災風險", type: "multi", opts: ["颱風", "地震", "洪水", "土石流", "海嘯"] },
  ],
};
const hasSchema = (id) => !!CORE_SCHEMA[id];

// 依地上/地下層數產生樓層鍵清單：地上由高到低 NF…1F，地下 B1…BN
function floorList(up, down) {
  const u = Math.max(0, Math.min(50, parseInt(up, 10) || 0));
  const dn = Math.max(0, Math.min(20, parseInt(down, 10) || 0));
  const list = [];
  for (let i = u; i >= 1; i--) list.push(`${i}F`);
  for (let i = 1; i <= dn; i++) list.push(`B${i}`);
  return list;
}

// 判斷核心問卷某題是否為「有/無」題（適合快選 + 有條件展開）。
// 規則：第一題與純描述/資訊題用文字框；設備或製程的「存在性」問題才用有無快選。
const TEXT_Q_PREFIX = ["主要原料", "主要產品", "主要業務", "電氣設備", "電動堆高機", "貨物種類", "建物用途", "主要儲存", "客房數量", "位於幾樓", "各棟", "料架類型", "氣體鋼瓶", "化學品種類", "外牆", "主要天災", "主要火載量", "電芯原料", "電芯搬運", "大樓消防", "公設消防"];
// 含這些資訊性關鍵詞的題目，本質是問數量/種類/位置/選擇，不適合有無快選
const TEXT_Q_KEYWORDS = ["來源：", "或AGV", "自管或", "維護單位", "特殊材質"];
function isYesNoQ(q, idx) {
  if (idx === 0) return false; // 首題固定為原料/產品/業務描述
  if (TEXT_Q_PREFIX.some((p) => q.startsWith(p))) return false;
  if (TEXT_Q_KEYWORDS.some((k) => q.includes(k))) return false;
  return true;
}

// 答案值可能是舊字串或 { v, note } 物件；統一取出
const ansVal = (a) => (a && typeof a === "object" ? (a.v || "") : "");
const ansNote = (a) => (a && typeof a === "object" ? (a.note || "") : (typeof a === "string" ? a : ""));
// 某題答案是否算「已填」
const ansFilled = (a) => {
  if (!a) return false;
  const v = ansVal(a), note = ansNote(a);
  const vFilled = Array.isArray(v) ? v.length > 0 : String(v || "").trim();
  const nFilled = Array.isArray(note) ? note.length > 0 : String(note || "").trim();
  return !!(vFilled || nFilled);
};

// 計算一組值中已填數量（供每頁完成度小圓點）；支援字串、{v,note} 物件、陣列
const sVals = (arr) => {
  const total = arr.length;
  const filled = arr.filter((v) => {
    if (Array.isArray(v)) return v.length > 0;
    if (v && typeof v === "object") return ansFilled(v);
    return typeof v === "string" && v.trim();
  }).length;
  return { filled, total };
};

// ---- 外部曝露判斷矩陣（對齊技能風險因子15） ----
const EXPOSURE_MATRIX = {
  headers: ["防火建材", "不可燃建材", "可燃性建材"],
  rows: [
    { dist: "30 m 以上", cells: ["A", "A", "A"] },
    { dist: "20～30 m", cells: ["A", "A/B*", "B"] },
    { dist: "10～20 m", cells: ["B/C*", "B/C*", "C/D*"] },
    { dist: "5～10 m", cells: ["C/D*", "C/D*", "D"] },
    { dist: "5 m 以下", cells: ["D", "D", "D"] },
  ],
  note: "* 鄰廠費率 ≥ 本廠時取較高等級",
};

const GRADE_TEXT = { A: "低（A）", B: "中等（B）", C: "高（C）", D: "非常高（D）" };

// ---- 空白資料模型 ----
const emptyData = () => ({
  meta: { industry: "", subType: "", hasOldReport: "", hasNotes: "", outputFormat: "both" },
  // Round 1
  identity: {
    insuredName: "", address: "", latlng: "",
    engineer: "", surveyDate: "", bizUnit: "", reviewer: "", underwriter: "",
    rateCode: "", naics: "", eqGrade: "",
  },
  buildings: [], // 見 addBuilding 的完整欄位
  personnel: {
    empCount: "",        // 員工人數
    shiftMode: "",       // 上班模式
    nightStaff: "",      // 夜間有無人員 有/無
    nightCount: "",      // 夜間人數
    guardType: "",       // 駐衛保全 委外/自聘/無
    guardCount: "",      // 警衛人數
    guardShift: "",      // 班制
    patrol: "",          // 夜間巡邏
    cctv: "",            // CCTV 有/無
    cctvCount: "",       // 數量
    cctvDays: "",        // 保存天數
    cctvManned: "",      // 監控中心24h 是/否
    eSecurity: "",       // 電子保全系統 有/無
    eSecurityVendor: "", // 廠商名稱
  },
  // 公用設備及管理制度（結構化，對齊技能章節 9）
  utility: {
    // 動火作業管制
    hotWork: "",            // 有/無
    hotWorkSupervise: "",   // 監工方式
    hotWorkQualified: "",   // 動火人員資格
    hotWorkResidual: "",    // 完工30分鐘餘火確認 有/無
    hotWorkSchedule: "",    // 工期/天期管理
    hotWorkNote: "",
    // 電氣設備保養
    elecMaintain: "",       // 定期保養 有/無
    elecFreq: "",           // 保養頻率
    elecIR: "",             // 紅外線熱像掃描
    contractKW: "",         // 契約容量 kW
    elecSpec: "",           // 變壓器規格/台電電壓（文字）
    // 緊急發電機（可多台）
    generators: [],         // [{kw, scope:[], test}]
    // 空調系統
    hvacType: "",           // 型式
    hvacEmergency: "",      // 冰水主機接緊急電源
    hvacNote: "",
    // 公用管線（文字）
    utilityLines: "",
  },
  // 貨物儲存（結構化，對齊技能章節 8）
  storage: {
    warehouses: [],         // 倉庫清單，每筆見 addWarehouse
    // 全廠共用：堆高機與走道
    elecForkCount: "",      // 電動堆高機數量
    forkBattery: "",        // 電池種類
    forkChargeTime: "",     // 充電時段
    forkChargeDist: "",     // 充電區位置與貨物距離（文字）
    forkChargeProtect: [],  // 充電區防護（多選）
    dieselForkCount: "",    // 柴油堆高機數量
    dieselSource: "",       // 柴油來源
    dieselCapacity: "",     // 柴油儲存容量 L
    dieselProtect: [],      // 柴油儲存防護（多選）
    aisleClear: "",         // 走道淨空
  },
  // Round 2 — 動態核心問卷答案 (index -> answer)
  core: {},
  // Round 3 消防系統（結構化）
  fire: {
    detectorType: [],       // 探測器種類（多選）
    detectorPanel: "",      // 受信總機位置（文字）
    detectorManned: "",     // 24小時有人監控
    pumps: [],              // 消防幫浦清單 [{kind, drive, hp, head, lpm}]
    sprinkler: "",          // 自動撒水 有/無
    sprinklerCover: "",     // 覆蓋率 %
    sprinklerHead: "",      // 撒水頭型式
    special: "",            // 特殊滅火系統 有/無
    specialType: [],        // 型式（多選）
    specialArea: "",        // 保護區域（文字）
    waterSources: [],       // 消防水源清單 [{type, capacity}]
    brigadeDist: "",        // 公設消防隊距離（km）
    accessRoad: "",         // 聯外道路
  },
  exposure: { east: "", west: "", south: "", north: "", overall: "" },
  natural: { flood: "", typhoon: "" },
  loss: "",
  tsi: { building: "", equipment: "", goods: "", other: "", bi: "", biPeriod: "" },
  // Round 4
  eml: { scenario: "", spread: "", barrier: "", sprinklerEffect: "", waterSensitive: "",
    emlBuilding: "", emlEquip: "", emlGoods: "", pmlNote: "" },
  // Round 5
  esg: {
    iso14001: "", violation: "", wastewater: "", recycle: "",
    spillDrill: "", airEmission: "", wasteMgmt: "", contractKW: "", renewable: "",
  },
  // 各頁其他補充（自由文字，選單未涵蓋的狀況）
  extra: {
    buildings: "", personnel: "", core: "", utility: "", storage: "", fire: "",
  },
  // 現場快速筆記：{ id, tags:[], text, page, createdAt, merged }
  notes: [],
});

// ══════════ 快速筆記：標籤定義 ══════════
const BASE_TAGS = ["建築", "消防", "電氣", "製程", "儲存", "危險品", "外部曝露", "人員保全", "公用設備", "缺失", "待問", "其他"];
const INDUSTRY_TAGS = {
  M1: ["SMT/迴焊", "測試設備"], M2: ["熱處理", "切削油", "粉塵"], M3: ["射出", "塑料堆積"],
  M4: ["反應槽", "溶劑", "靜電"], M5: ["溶媒", "鍋爐", "無塵室"], M6: ["油炸", "粉塵", "冷凍"],
  M7: ["絕緣油", "變壓器"], M8: ["特氣", "IPA", "無塵室"], BATT: ["鋰電池", "充放電", "熱失控"],
  SEMI: ["特氣", "無塵室", "化學品"], WARE: ["料架", "堆高機", "冷凍"], HOTEL: ["廚房", "溫泉鍋爐", "宴會廳"],
  OFFICE: ["機房", "廚房"], PUBLIC: ["舞台", "布幕"], GENERAL: [],
};
const QUICK_PHRASES = ["未見", "需補問", "建議改善", "同前"];
// 各結構化頁面對應的筆記標籤（用於「本頁相關快速筆記」）
const PAGE_TAGS = {
  buildings: ["建築"], personnel: ["人員保全"], core: ["製程"], utility: ["公用設備", "電氣"],
  storage: ["儲存", "危險品"], fire: ["消防"], exposure: ["外部曝露"],
};
const PAGE_LABELS = {
  start: "起草", identity: "標的識別", buildings: "建築物", personnel: "人員管制", core: "業別核心",
  utility: "公用設備", storage: "貨物儲存", fire: "消防系統", exposure: "外部曝露", natural: "天災損失",
  eml: "EML/PML", esg: "ESG", notes: "現場筆記", export: "匯出",
};
const CUSTOM_TAGS_KEY = "hotai_cope_custom_tags_v1";
// 筆記歸類主標籤（排除 缺失/待問 這類狀態標籤）
const noteMainTag = (n) => (n.tags || []).find((t) => t !== "缺失" && t !== "待問") || "其他";
const noteTime = (ts) => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

// ---- 回填：把匯入的物件安全合併進空白模型（缺欄位自動補齊） ----
function mergeImported(raw) {
  const base = emptyData();
  if (!raw || typeof raw !== "object") throw new Error("不是有效的 JSON 物件");
  // 允許帶 _schema 等前綴欄位；只取模型內認得的區段
  const out = { ...base };
  for (const key of Object.keys(base)) {
    const b = base[key];
    const r = raw[key];
    if (Array.isArray(b)) {
      out[key] = Array.isArray(r) ? r : b;
    } else if (b && typeof b === "object") {
      // 巢狀物件：以 base 為準深合併，並確保每個欄位型別正確（陣列欄位不被非陣列覆蓋）
      const merged = { ...b };
      if (r && typeof r === "object") {
        for (const k of Object.keys(b)) {
          const bv = b[k], rv = r[k];
          if (Array.isArray(bv)) merged[k] = Array.isArray(rv) ? rv : bv;      // 陣列欄位必為陣列
          else if (rv !== undefined) merged[k] = rv;
        }
      }
      out[key] = merged;
    } else {
      out[key] = r !== undefined ? r : b;
    }
  }
  // core 是動態 index map，直接沿用（若存在）
  if (raw.core && typeof raw.core === "object") out.core = { ...raw.core };
  // 若舊檔用 _coreQuestions 陣列存答案，反向還原成 index map（相容 a 舊欄位與 v/note 新結構）
  else if (Array.isArray(raw._coreQuestions)) {
    const cm = {};
    raw._coreQuestions.forEach((item, i) => {
      if (!item) return;
      if (item.v || item.note) cm[i] = { v: item.v || "", note: item.note || "" };
      else if (item.a) cm[i] = item.a;
    });
    out.core = cm;
  }
  return out;
}

// ---- localStorage 相容（在支援環境使用；不支援則純記憶體） ----
const STORAGE_KEY = "hotai_cope_survey_draft_v1";      // 舊：單一草稿（保留供遷移）
const PROJECTS_KEY = "hotai_cope_projects_v1";          // 新：多標的清單

// ══════════ 照片儲存層（IndexedDB）══════════
// 照片存 IndexedDB（容量大、可存二進位）；文字資料只存照片 id 引用與說明。
// 每筆：{ id, projectId, page, caption, dataUrl(壓縮後 JPEG), createdAt }
const PHOTO_DB = "hotai_cope_photos";
const PHOTO_STORE = "photos";
let _photoDbPromise = null;
function photoDB() {
  if (_photoDbPromise) return _photoDbPromise;
  _photoDbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("no-idb")); return; }
    const req = indexedDB.open(PHOTO_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PHOTO_STORE)) {
        const os = db.createObjectStore(PHOTO_STORE, { keyPath: "id" });
        os.createIndex("byProjectPage", ["projectId", "page"], { unique: false });
        os.createIndex("byProject", "projectId", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return _photoDbPromise;
}
async function photoPut(rec) {
  const db = await photoDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(PHOTO_STORE, "readwrite");
    tx.objectStore(PHOTO_STORE).put(rec);
    tx.oncomplete = () => res(rec);
    tx.onerror = () => rej(tx.error);
  });
}
async function photoGetByProjectPage(projectId, page) {
  const db = await photoDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(PHOTO_STORE, "readonly");
    const idx = tx.objectStore(PHOTO_STORE).index("byProjectPage");
    const req = idx.getAll(IDBKeyRange.only([projectId, page]));
    req.onsuccess = () => res((req.result || []).sort((a, b) => a.createdAt - b.createdAt));
    req.onerror = () => rej(req.error);
  });
}
async function photoGetByProject(projectId) {
  const db = await photoDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(PHOTO_STORE, "readonly");
    const idx = tx.objectStore(PHOTO_STORE).index("byProject");
    const req = idx.getAll(IDBKeyRange.only(projectId));
    req.onsuccess = () => res((req.result || []).sort((a, b) => a.createdAt - b.createdAt));
    req.onerror = () => rej(req.error);
  });
}
async function photoDelete(id) {
  const db = await photoDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(PHOTO_STORE, "readwrite");
    tx.objectStore(PHOTO_STORE).delete(id);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
async function photoDeleteByProject(projectId) {
  const list = await photoGetByProject(projectId);
  for (const p of list) await photoDelete(p.id);
}
async function photoUpdateCaption(id, caption) {
  const db = await photoDB();
  return new Promise((res, rej) => {
    const tx = db.transaction(PHOTO_STORE, "readwrite");
    const os = tx.objectStore(PHOTO_STORE);
    const g = os.get(id);
    g.onsuccess = () => { const r = g.result; if (r) { r.caption = caption; os.put(r); } };
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
// 讀檔 → 壓縮成 JPEG dataUrl（長邊上限、品質可調）
function compressImage(file, maxEdge = 1600, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (Math.max(width, height) > maxEdge) {
          const scale = maxEdge / Math.max(width, height);
          width = Math.round(width * scale); height = Math.round(height * scale);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("圖片解碼失敗"));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("讀取檔案失敗"));
    reader.readAsDataURL(file);
  });
}
const ACTIVE_KEY = "hotai_cope_active_v1";              // 目前標的 id
const THEME_KEY = "hotai_cope_survey_theme_v1";
const canStore = (() => {
  try { const k = "__t"; window.localStorage.setItem(k, "1"); window.localStorage.removeItem(k); return true; }
  catch { return false; }
})();

// 產生標的顯示名稱：自訂名優先，否則用被保險人+日期，再否則用預設
function projectDisplayName(proj) {
  if (proj.customName && proj.customName.trim()) return proj.customName.trim();
  const d = proj.data || {};
  const insured = d.identity?.insuredName?.trim();
  const date = d.identity?.surveyDate?.trim();
  const sub = d.meta?.subType?.trim();
  const parts = [insured || sub || "未命名標的"];
  if (date) parts.push(date);
  return parts.join(" · ");
}

const newId = () => "p_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// 讀取多標的清單；若無、則嘗試從舊單一草稿遷移
function loadProjects() {
  if (!canStore) return null;
  try {
    const raw = window.localStorage.getItem(PROJECTS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length) return arr.map((p) => ({ ...p, data: mergeImported(p.data || {}) }));
    }
  } catch {}
  // 遷移：舊單一草稿 → 第一個標的
  try {
    const old = window.localStorage.getItem(STORAGE_KEY);
    if (old) {
      const data = mergeImported(JSON.parse(old));
      return [{ id: newId(), customName: "", createdAt: Date.now(), updatedAt: Date.now(), data }];
    }
  } catch {}
  return null;
}

function saveProjects(projects) {
  if (!canStore) return;
  try { window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects)); } catch {}
}

export default function COPESurveyRecorder() {
  // 多標的：projects 清單 + 目前 activeId
  const [projects, setProjects] = useState(() => {
    const loaded = loadProjects();
    if (loaded && loaded.length) return loaded;
    return [{ id: newId(), customName: "", createdAt: Date.now(), updatedAt: Date.now(), data: emptyData() }];
  });
  const [activeId, setActiveId] = useState(() => {
    if (canStore) { try { const a = window.localStorage.getItem(ACTIVE_KEY); if (a) return a; } catch {} }
    return null;
  });
  // 確保 activeId 有效
  const activeProject = projects.find((p) => p.id === activeId) || projects[0];
  const realActiveId = activeProject.id;
  const data = activeProject.data;
  // 更新目前標的的 data
  const setData = (updater) => {
    setProjects((prev) => prev.map((p) => {
      if (p.id !== realActiveId) return p;
      const nd = typeof updater === "function" ? updater(p.data) : updater;
      return { ...p, data: nd, updatedAt: Date.now() };
    }));
  };
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState(false);
  const [exportView, setExportView] = useState(null); // 'json' | 'md' | null
  const [projMenuOpen, setProjMenuOpen] = useState(false); // 標的切換選單
  const [noteOpen, setNoteOpen] = useState(false);          // 快速筆記面板
  const [customTags, setCustomTags] = useState(() => {
    if (canStore) { try { const t = JSON.parse(window.localStorage.getItem(CUSTOM_TAGS_KEY) || "[]"); if (Array.isArray(t)) return t; } catch {} }
    return [];
  });
  const [persisted, setPersisted] = useState(null);         // 持久儲存狀態 true/false/null(不支援)
  const [theme, setTheme] = useState(() => {
    if (canStore) { try { return window.localStorage.getItem(THEME_KEY) || "dark"; } catch {} }
    return "dark";
  });
  const [gpsMsg, setGpsMsg] = useState(null); // {ok, msg}
  const saveTimer = useRef(null);
  const T = theme === "light" ? LIGHT : DARK;

  // 標的管理操作
  const switchProject = (id) => { setActiveId(id); setProjMenuOpen(false); setStep(0); };
  const addProject = () => {
    const p = { id: newId(), customName: "", createdAt: Date.now(), updatedAt: Date.now(), data: emptyData() };
    setProjects((prev) => [...prev, p]);
    setActiveId(p.id); setProjMenuOpen(false); setStep(0);
  };
  // 複製標的（同集團多廠用）：複製全部欄位，不含照片與現場筆記
  const duplicateProject = (id) => {
    const src = projects.find((p) => p.id === id);
    if (!src) return;
    const data2 = JSON.parse(JSON.stringify(src.data));
    data2.notes = [];
    const p = { id: newId(), customName: projectDisplayName(src) + "（複本）", createdAt: Date.now(), updatedAt: Date.now(), data: data2 };
    setProjects((prev) => [...prev, p]);
    setActiveId(p.id); setProjMenuOpen(false); setStep(0);
  };
  const renameProject = (id, name) => setProjects((prev) => prev.map((p) => p.id === id ? { ...p, customName: name } : p));
  const deleteProject = (id) => {
    const rest = projects.filter((p) => p.id !== id);
    if (rest.length === 0) {
      const np = { id: newId(), customName: "", createdAt: Date.now(), updatedAt: Date.now(), data: emptyData() };
      setProjects([np]); setActiveId(np.id);
    } else {
      setProjects(rest);
      if (id === realActiveId) setActiveId(rest[0].id);
    }
    // 一併刪除該標的照片，避免 IndexedDB 殘留佔用手機空間
    photoDeleteByProject(id).catch(() => {});
  };

  // 申請持久儲存：降低 iOS 久未開啟時清除資料與照片的機率
  useEffect(() => {
    const st = typeof navigator !== "undefined" && navigator.storage;
    if (!st || !st.persist) { setPersisted(null); return; }
    (st.persisted ? st.persisted() : Promise.resolve(false))
      .then((ok) => ok ? true : st.persist())
      .then((ok) => setPersisted(!!ok))
      .catch(() => setPersisted(false));
  }, []);

  // 自動暫存（存整個 projects 清單 + activeId）
  useEffect(() => {
    if (!canStore) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      try {
        saveProjects(projects);
        window.localStorage.setItem(ACTIVE_KEY, realActiveId);
        setSaved(true);
        setTimeout(() => setSaved(false), 1400);
      } catch {}
    }, 600);
    return () => saveTimer.current && clearTimeout(saveTimer.current);
  }, [projects, realActiveId]);

  // 主題持久化
  useEffect(() => {
    if (canStore) { try { window.localStorage.setItem(THEME_KEY, theme); } catch {} }
  }, [theme]);

  // 防誤觸離開：有內容且未匯出時，重整/關閉頁面前警示
  const hasContent = countFilled(data).filled > 0;
  useEffect(() => {
    if (!hasContent) return;
    const handler = (e) => { e.preventDefault(); e.returnValue = ""; return ""; };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasContent]);

  const mfg = isManufacturing(data.meta.industry);
  const coreQs = data.meta.industry ? CORE_QUESTIONS[data.meta.industry] || [] : [];

  // 步驟定義（ESG 只在製造業出現）
  const steps = useMemo(() => {
    const base = [
      { key: "start", label: "起草模式" },
      { key: "identity", label: "標的識別" },
      { key: "buildings", label: "建築物" },
      { key: "personnel", label: "人員管制" },
      { key: "core", label: "業別核心" },
      { key: "utility", label: "公用設備管理" },
      { key: "storage", label: "貨物儲存" },
      { key: "fire", label: "消防系統" },
      { key: "exposure", label: "外部曝露" },
      { key: "natural", label: "天災·損失·保額" },
      { key: "eml", label: "EML/PML" },
    ];
    if (mfg) base.push({ key: "esg", label: "ESG 評估" });
    base.push({ key: "notes", label: "現場筆記" });
    base.push({ key: "export", label: "匯出" });
    return base;
  }, [mfg]);

  const clampedStep = Math.min(step, steps.length - 1);
  const cur = steps[clampedStep].key;

  // ---- 更新輔助 ----
  const set = (section, key, val) =>
    setData((d) => ({ ...d, [section]: { ...d[section], [key]: val } }));
  const setCore = (idx, val) =>
    setData((d) => ({ ...d, core: { ...d.core, [idx]: val } }));
  // 有無題：更新狀態值或補充文字，維持 { v, note } 結構
  const setCoreYN = (idx, field, val) =>
    setData((d) => {
      const cur = d.core[idx];
      const obj = cur && typeof cur === "object" ? { ...cur } : { v: "", note: typeof cur === "string" ? cur : "" };
      obj[field] = val;
      return { ...d, core: { ...d.core, [idx]: obj } };
    });

  // schema 題：答案存 core[key] = { v, sub:{...} }；更新主值或子欄位
  const setCoreSchema = (key, field, val) =>
    setData((d) => {
      const cur = d.core[key];
      const obj = cur && typeof cur === "object" ? { ...cur, sub: { ...(cur.sub || {}) } } : { v: "", sub: {} };
      if (field === "v") obj.v = val;
      else obj.sub[field] = val;
      return { ...d, core: { ...d.core, [key]: obj } };
    });

  const addBuilding = () =>
    setData((d) => ({ ...d, buildings: [...d.buildings, {
      name: "", isMain: false, floorsUp: "", floorsDown: "", floorUse: {}, floorArea: {}, totalArea: "", distance: "", opening: "",
      mainStruct: "", floorSlab: "", fireproof: "", wall: "", roof: "", compartment: "",
      partition: "", fireRating: "", sealH: "", sealV: "",
      rooftop: "", rooftopMat: "", rooftopUse: "",
      annex: "", annexType: [], annexSep: "", annexUse: "",
    }] }));
  const updateBuilding = (i, k, v) =>
    setData((d) => { const b = [...d.buildings]; b[i] = { ...b[i], [k]: v }; return { ...d, buildings: b }; });
  // 更新某棟某樓層的用途
  const updateFloorUse = (i, floorKey, v) =>
    setData((d) => { const b = [...d.buildings]; b[i] = { ...b[i], floorUse: { ...(b[i].floorUse || {}), [floorKey]: v } }; return { ...d, buildings: b }; });
  // 更新某棟某樓層的面積
  const updateFloorArea = (i, floorKey, v) =>
    setData((d) => { const b = [...d.buildings]; b[i] = { ...b[i], floorArea: { ...(b[i].floorArea || {}), [floorKey]: v } }; return { ...d, buildings: b }; });
  const removeBuilding = (i) =>
    setData((d) => ({ ...d, buildings: d.buildings.filter((_, idx) => idx !== i) }));

  // 公用設備及管理制度欄位更新
  const setUtil = (key, val) =>
    setData((d) => ({ ...d, utility: { ...d.utility, [key]: val } }));
  // 緊急發電機清單
  const addGen = () =>
    setData((d) => ({ ...d, utility: { ...d.utility, generators: [...(d.utility.generators || []), { kw: "", scope: [], test: "", tankCap: "", tankLoc: "", tankProtect: [] }] } }));
  const updateGen = (i, k, v) =>
    setData((d) => { const g = [...(d.utility.generators || [])]; g[i] = { ...g[i], [k]: v }; return { ...d, utility: { ...d.utility, generators: g } }; });
  const removeGen = (i) =>
    setData((d) => ({ ...d, utility: { ...d.utility, generators: (d.utility.generators || []).filter((_, idx) => idx !== i) } }));
  // 貨物儲存欄位更新
  const setStorage = (key, val) =>
    setData((d) => ({ ...d, storage: { ...d.storage, [key]: val } }));
  // 消防系統欄位更新
  const setFire = (key, val) =>
    setData((d) => ({ ...d, fire: { ...d.fire, [key]: val } }));
  // 各頁其他補充
  const setExtra = (key, val) =>
    setData((d) => ({ ...d, extra: { ...d.extra, [key]: val } }));
  // 消防幫浦清單
  const addPump = () =>
    setData((d) => ({ ...d, fire: { ...d.fire, pumps: [...(d.fire.pumps || []), { kind: "", drive: "", hp: "", head: "", lpm: "", jockey: "", jockeyHp: "" }] } }));
  const updatePump = (i, k, v) =>
    setData((d) => { const p = [...(d.fire.pumps || [])]; p[i] = { ...p[i], [k]: v }; return { ...d, fire: { ...d.fire, pumps: p } }; });
  const removePump = (i) =>
    setData((d) => ({ ...d, fire: { ...d.fire, pumps: (d.fire.pumps || []).filter((_, idx) => idx !== i) } }));
  // 消防水源清單
  const addWater = () =>
    setData((d) => ({ ...d, fire: { ...d.fire, waterSources: [...(d.fire.waterSources || []), { type: "", capacity: "" }] } }));
  const updateWater = (i, k, v) =>
    setData((d) => { const w = [...(d.fire.waterSources || [])]; w[i] = { ...w[i], [k]: v }; return { ...d, fire: { ...d.fire, waterSources: w } }; });
  const removeWater = (i) =>
    setData((d) => ({ ...d, fire: { ...d.fire, waterSources: (d.fire.waterSources || []).filter((_, idx) => idx !== i) } }));
  // 倉庫清單
  const addWarehouse = () =>
    setData((d) => ({ ...d, storage: { ...d.storage, warehouses: [...(d.storage.warehouses || []), {
      name: "", location: "", materials: "", fireLoad: "", packaging: [], racks: [],
      dangerous: "", dangerType: [], dangerQty: "", dangerZone: "", dangerProtect: [],
      tempControl: "", tempType: "", tempDegree: "", tempEmergency: "",
    }] } }));
  const updateWarehouse = (wi, k, v) =>
    setData((d) => { const w = [...(d.storage.warehouses || [])]; w[wi] = { ...w[wi], [k]: v }; return { ...d, storage: { ...d.storage, warehouses: w } }; });
  const removeWarehouse = (wi) =>
    setData((d) => ({ ...d, storage: { ...d.storage, warehouses: (d.storage.warehouses || []).filter((_, idx) => idx !== wi) } }));
  // 某倉庫內的料架清單
  const addRack = (wi) =>
    setData((d) => { const w = [...(d.storage.warehouses || [])]; w[wi] = { ...w[wi], racks: [...(w[wi].racks || []), { type: "", height: "", bolt: "", guard: "", damage: "", slots: "", inRack: "" }] }; return { ...d, storage: { ...d.storage, warehouses: w } }; });
  const updateRack = (wi, ri, k, v) =>
    setData((d) => { const w = [...(d.storage.warehouses || [])]; const r = [...(w[wi].racks || [])]; r[ri] = { ...r[ri], [k]: v }; w[wi] = { ...w[wi], racks: r }; return { ...d, storage: { ...d.storage, warehouses: w } }; });
  const removeRack = (wi, ri) =>
    setData((d) => { const w = [...(d.storage.warehouses || [])]; w[wi] = { ...w[wi], racks: (w[wi].racks || []).filter((_, idx) => idx !== ri) }; return { ...d, storage: { ...d.storage, warehouses: w } }; });

  // ── 複製棟／倉庫 ──
  const dupBuilding = (i) =>
    setData((d) => {
      const c = JSON.parse(JSON.stringify(d.buildings[i]));
      c.name = (c.name || `棟${i + 1}`) + "（複本）";
      const b = [...d.buildings]; b.splice(i + 1, 0, c);
      return { ...d, buildings: b };
    });
  const dupWarehouse = (wi) =>
    setData((d) => {
      const list = d.storage.warehouses || [];
      const c = JSON.parse(JSON.stringify(list[wi]));
      c.name = (c.name || `倉庫${wi + 1}`) + "（複本）";
      const w = [...list]; w.splice(wi + 1, 0, c);
      return { ...d, storage: { ...d.storage, warehouses: w } };
    });

  // ── 快速筆記 ──
  const notes = data.notes || [];
  const allTags = useMemo(() => {
    const ind = INDUSTRY_TAGS[data.meta.industry] || [];
    return [...new Set([...BASE_TAGS, ...ind, ...customTags])];
  }, [data.meta.industry, customTags]);
  const addNote = (tags, text) =>
    setData((d) => ({ ...d, notes: [...(d.notes || []), {
      id: "n_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      tags, text, page: cur, createdAt: Date.now(), merged: false,
    }] }));
  const updateNote = (id, patch) =>
    setData((d) => ({ ...d, notes: (d.notes || []).map((n) => n.id === id ? { ...n, ...patch } : n) }));
  const deleteNote = (id) =>
    setData((d) => ({ ...d, notes: (d.notes || []).filter((n) => n.id !== id) }));
  // 併入該頁「其他補充」
  const mergeNote = (n, page) =>
    setData((d) => {
      const prev = (d.extra && d.extra[page]) || "";
      const line = `・${n.text}`;
      return {
        ...d,
        extra: { ...d.extra, [page]: prev ? `${prev}\n${line}` : line },
        notes: (d.notes || []).map((x) => x.id === n.id ? { ...x, merged: true } : x),
      };
    });
  const pageTagsFor = (page) => page === "core"
    ? [...PAGE_TAGS.core, ...(INDUSTRY_TAGS[data.meta.industry] || [])]
    : (PAGE_TAGS[page] || []);
  const notesForPage = (page) => {
    const tags = pageTagsFor(page);
    return notes.filter((n) => (n.tags || []).length
      ? (n.tags || []).some((t) => tags.includes(t))
      : n.page === page);
  };
  const saveCustomTags = (list) => {
    setCustomTags(list);
    if (canStore) { try { window.localStorage.setItem(CUSTOM_TAGS_KEY, JSON.stringify(list)); } catch {} }
  };
  const addCustomTag = () => {
    const t = (window.prompt("新增自訂標籤（之後所有標的都會出現）") || "").trim();
    if (!t || allTags.includes(t)) return null;
    saveCustomTags([...customTags, t]);
    return t;
  };
  const removeCustomTag = (t) => {
    if (!window.confirm(`刪除自訂標籤「${t}」？（已記錄的筆記保留此標籤）`)) return;
    saveCustomTags(customTags.filter((x) => x !== t));
  };

  const resetAll = () => {
    if (!window.confirm("確定清空「目前標的」所有已填內容？此動作無法復原（其他標的不受影響）。")) return;
    setData(emptyData());
    setStep(0);
  };

  // 回填：解析 JSON 文字 → 合併 → 覆蓋現有資料
  const importData = (text) => {
    let parsed;
    try { parsed = JSON.parse(text); }
    catch { return { ok: false, msg: "JSON 格式錯誤，無法解析" }; }
    let merged;
    try { merged = mergeImported(parsed); }
    catch (e) { return { ok: false, msg: e.message || "資料結構不符" }; }
    const cur = countFilled(data).filled;
    if (cur > 0 && !window.confirm(`目前已有 ${cur} 個欄位。回填將覆蓋現有內容，確定繼續？`)) {
      return { ok: false, msg: "已取消回填" };
    }
    setData(merged);
    return { ok: true, msg: `回填完成，共載入 ${countFilled(merged).filled} 個欄位` };
  };

  // GPS 一鍵定位
  const locateGPS = () => {
    if (!("geolocation" in navigator)) { setGpsMsg({ ok: false, msg: "此裝置不支援定位" }); return; }
    setGpsMsg({ ok: true, msg: "定位中…" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        set("identity", "latlng", `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
        setGpsMsg({ ok: true, msg: "已帶入現場座標" });
        setTimeout(() => setGpsMsg(null), 2000);
      },
      (err) => {
        const m = err.code === 1 ? "定位權限被拒，請手動輸入" : "定位失敗，請手動輸入";
        setGpsMsg({ ok: false, msg: m });
        setTimeout(() => setGpsMsg(null), 3000);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // 一鍵填今日日期
  const fillToday = () => set("identity", "surveyDate", new Date().toISOString().slice(0, 10));

  // ---- 進度 ----
  const progress = Math.round((clampedStep / (steps.length - 1)) * 100);

  // 每頁完成度：回傳 filled/total，供步驟列小圓點
  const stepStatus = (key) => {
    switch (key) {
      case "start": return sVals([data.meta.industry]);
      case "identity": return sVals(Object.values(data.identity));
      case "buildings": return data.buildings.length === 0 ? { filled: 0, total: 1 } : sVals(data.buildings.flatMap((b) => [b.name, b.floorsUp, b.mainStruct, b.wall, b.roof]));
      case "personnel": return sVals([data.personnel.empCount, data.personnel.shiftMode, data.personnel.guardType, data.personnel.cctv, data.personnel.eSecurity]);
      case "core": {
        if (hasSchema(data.meta.industry)) {
          const items = CORE_SCHEMA[data.meta.industry];
          const filled = items.filter((it) => {
            const a = data.core[it.key];
            if (!a) return false;
            const v = typeof a === "object" ? a.v : a;
            if (Array.isArray(v)) return v.length > 0;
            return String(v || "").trim();
          }).length;
          return { filled, total: items.length };
        }
        return sVals((CORE_QUESTIONS[data.meta.industry] || []).map((_, i) => data.core[i]));
      }
      case "utility": return sVals(Object.values(data.utility));
      case "storage": return sVals([data.storage.warehouses || [], data.storage.elecForkCount, data.storage.dieselForkCount, data.storage.aisleClear]);
      case "fire": return sVals(Object.values(data.fire));
      case "exposure": return sVals(Object.values(data.exposure));
      case "natural": return sVals([...Object.values(data.natural), data.loss, ...Object.values(data.tsi)]);
      case "eml": return sVals(Object.values(data.eml));
      case "esg": return sVals(Object.values(data.esg));
      case "notes": return { filled: notes.length, total: Math.max(1, notes.length) };
      default: return { filled: 0, total: 0 };
    }
  };

  return (
    <div style={S.app} className={`theme-${theme}`}>
      <style>{CSS}</style>

      {/* 頂部固定 */}
      <header style={S.header}>
        <div style={S.brandRow}>
          <div style={S.brandMark} />
          <div>
            <div style={S.brandTitle}>COPE 現場查勘紀錄</div>
            <div style={S.brandSub}>和泰產物保險 · 工程部</div>
          </div>
          <button
            style={S.themeBtn}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            title={theme === "dark" ? "切換強光模式（戶外）" : "切換深色模式（室內）"}
          >
            {theme === "dark" ? "☀ 強光" : "🌙 深色"}
          </button>
          <div style={S.saveTag}>{canStore ? (saved ? "已暫存" : "自動暫存") : "記憶體"}</div>
        </div>

        {/* 標的切換器 */}
        <div style={S.projSwitch}>
          <button style={S.projCurrent} onClick={() => setProjMenuOpen(!projMenuOpen)}>
            <span style={S.projIcon}>🏭</span>
            <span style={S.projName}>{projectDisplayName(activeProject)}</span>
            <span style={S.projCount}>{projects.length > 1 ? `${projects.findIndex(p=>p.id===realActiveId)+1}/${projects.length}` : ""}</span>
            <span style={S.projChevron}>{projMenuOpen ? "▲" : "▼"}</span>
          </button>
          {projMenuOpen && (
            <div style={S.projMenu}>
              {projects.map((p) => {
                const isActive = p.id === realActiveId;
                const fc = countFilled(p.data).filled;
                return (
                  <div key={p.id} style={{ ...S.projItem, ...(isActive ? S.projItemActive : {}) }}>
                    <button style={S.projItemMain} onClick={() => switchProject(p.id)}>
                      <span style={S.projItemName}>{projectDisplayName(p)}</span>
                      <span style={S.projItemMeta}>{fc} 欄 · {new Date(p.updatedAt).toLocaleDateString("zh-TW")}</span>
                    </button>
                    <button style={S.projRename} title="重新命名" onClick={() => {
                      const n = window.prompt("標的別名（留空則用被保險人+日期）", p.customName || "");
                      if (n !== null) renameProject(p.id, n);
                    }}>✎</button>
                    <button style={S.projRename} title="複製此標的（不含照片與筆記）" onClick={() => {
                      if (window.confirm(`複製「${projectDisplayName(p)}」成新標的？\n（複製所有欄位，不含照片與現場筆記）`)) duplicateProject(p.id);
                    }}>⧉</button>
                    {projects.length > 1 && (
                      <button style={S.projDel} title="刪除此標的" onClick={() => {
                        if (window.confirm(`確定刪除標的「${projectDisplayName(p)}」？此動作無法復原。`)) deleteProject(p.id);
                      }}>🗑</button>
                    )}
                  </div>
                );
              })}
              <button style={S.projAdd} onClick={addProject}>＋ 新增標的</button>
            </div>
          )}
        </div>

        <div style={S.progressWrap}>
          <div style={{ ...S.progressBar, width: `${progress}%` }} />
        </div>
        <div style={S.stepStrip}>
          {steps.map((s, i) => {
            const st = stepStatus(s.key);
            const dot = s.key === "export" ? null
              : st.filled === 0 ? "empty" : st.filled >= st.total ? "full" : "part";
            return (
              <button
                key={s.key}
                onClick={() => setStep(i)}
                style={{ ...S.stepPill, ...(i === clampedStep ? S.stepPillActive : {}) }}
              >
                <span style={S.stepIdx}>{i}</span>{s.label}
                {dot && <span className={`dot dot-${dot}`} />}
              </button>
            );
          })}
        </div>
      </header>

      <main style={S.main}>
        {cur === "start" && (
          <StepStart data={data} set={set} />
        )}

        {cur === "identity" && (
          <Section title="Round 1 · 標的物識別" hint="所有業別共用。任何格式回答皆可。">
            <Field label="被保險人名稱（含廠別/地點）"><Inp v={data.identity.insuredName} on={(v)=>set("identity","insuredName",v)} ph="例：巨大機械工業（怡城外倉）" /></Field>
            <Field label="標的物地址"><Inp v={data.identity.address} on={(v)=>set("identity","address",v)} /></Field>
            <Field label="緯度／經度">
              <div style={S.inlineRow}>
                <Inp v={data.identity.latlng} on={(v)=>set("identity","latlng",v)} ph="24.1234, 120.5678" />
                <button style={S.inlineBtn} onClick={locateGPS}>📍 定位</button>
              </div>
              {gpsMsg && <div style={{ ...S.inlineMsg, color: gpsMsg.ok ? T.ok : T.accentSoft }}>{gpsMsg.msg}</div>}
            </Field>
            <Grid2>
              <Field label="查勘工程師"><Inp v={data.identity.engineer} on={(v)=>set("identity","engineer",v)} /></Field>
              <Field label="查勘日期">
                <div style={S.inlineRow}>
                  <Inp type="date" v={data.identity.surveyDate} on={(v)=>set("identity","surveyDate",v)} />
                  <button style={S.inlineBtn} onClick={fillToday}>今天</button>
                </div>
              </Field>
              <Field label="業務單位代號(4碼)"><Inp v={data.identity.bizUnit} on={(v)=>set("identity","bizUnit",v)} maxLength={8} /></Field>
              <Field label="覆核工程師"><Inp v={data.identity.reviewer} on={(v)=>set("identity","reviewer",v)} /></Field>
              <Field label="核保人員"><Inp v={data.identity.underwriter} on={(v)=>set("identity","underwriter",v)} /></Field>
              <Field label="地震險建築結構等級"><Seg v={data.identity.eqGrade} on={(v)=>set("identity","eqGrade",v)} opts={["A","B","C"]} /></Field>
            </Grid2>
            <Grid2>
              <Field label="費率代碼（如已知）"><Inp v={data.identity.rateCode} on={(v)=>set("identity","rateCode",v)} ph="N1310J2" /></Field>
              <Field label="NAICS CODE（如已知）"><Inp v={data.identity.naics} on={(v)=>set("identity","naics",v)} /></Field>
            </Grid2>
          </Section>
        )}

        {cur === "buildings" && (
          <Section title="Round 1 · 建築物" hint="逐棟新增，下拉選填。頂樓加蓋/附著建物點「有」展開。">
            <RelatedNotes notes={notesForPage("buildings")} canMerge={true} onMerge={(n)=>mergeNote(n,"buildings")} />
            {data.buildings.length === 0 && <Empty text="尚未新增建築物" />}
            {data.buildings.map((b, i) => (
              <div key={i} style={S.card}>
                <div style={S.cardHead}>
                  <span style={S.cardIdx}>棟 {i + 1}</span>
                  <button style={S.dupBtn} onClick={() => dupBuilding(i)}>⧉ 複製</button>
                  <button style={{ ...S.delBtn, marginLeft: 6 }} onClick={() => removeBuilding(i)}>移除</button>
                </div>
                <Field label="棟別名稱與用途"><Inp v={b.name} on={(v)=>updateBuilding(i,"name",v)} ph="例：A棟 生產廠房" /></Field>
                <button onClick={() => updateBuilding(i, "isMain", !b.isMain)}
                  style={{ ...S.mainToggle, ...(b.isMain ? S.mainToggleOn : {}) }}>
                  <span style={S.mainToggleDot}>{b.isMain ? "●" : "○"}</span>
                  主要製程棟{b.isMain ? "（已標記）" : "（點選標記，可多棟）"}
                </button>
                <Grid2>
                  <Field label="地上樓層數"><NumField v={b.floorsUp} on={(v)=>updateBuilding(i,"floorsUp",v)} unit="F" /></Field>
                  <Field label="地下樓層數"><NumField v={b.floorsDown} on={(v)=>updateBuilding(i,"floorsDown",v)} unit="B" /></Field>
                </Grid2>
                <Field label="總樓地板面積"><NumField v={b.totalArea} on={(v)=>updateBuilding(i,"totalArea",v)} unit="m²" /></Field>
                {floorList(b.floorsUp, b.floorsDown).length > 0 && (
                  <div style={S.expandBox}>
                    <label style={S.label}>各樓層使用狀況與面積</label>
                    {floorList(b.floorsUp, b.floorsDown).map((fk) => (
                      <div key={fk} style={S.floorRow}>
                        <span style={S.floorTag}>{fk}</span>
                        <input style={S.floorInput} value={(b.floorUse || {})[fk] || ""}
                          placeholder="用途" onChange={(e)=>updateFloorUse(i, fk, e.target.value)} />
                        <input style={S.floorAreaInput} type="number" inputMode="decimal" value={(b.floorArea || {})[fk] || ""}
                          placeholder="m²" onChange={(e)=>updateFloorArea(i, fk, e.target.value)} />
                      </div>
                    ))}
                    <div style={S.hintText}>各樓層面積加總可供報價；若只填總面積亦可。</div>
                  </div>
                )}

                <div style={S.subTitle}>結構細項</div>
                <Field label="主結構"><Select v={b.mainStruct} on={(v)=>updateBuilding(i,"mainStruct",v)} opts={["RC鋼筋混凝土","SRC鋼骨鋼筋混凝土","SC鋼骨","加強磚造","鐵皮結構"]} /></Field>
                <Grid2>
                  <Field label="樓板"><Select v={b.floorSlab} on={(v)=>updateBuilding(i,"floorSlab",v)} opts={["RC樓板","鋼承板(鋼浪板)","木構","其他"]} /></Field>
                  <Field label="防火被覆"><Select v={b.fireproof} on={(v)=>updateBuilding(i,"fireproof",v)} opts={["有","無","不適用"]} /></Field>
                </Grid2>
                <Field label="外牆材質"><Select v={b.wall} on={(v)=>updateBuilding(i,"wall",v)} opts={["RC/水泥","彩色鋼板","玻璃帷幕","紅磚","夾心板(EPS/PU/岩棉)","其他"]} /></Field>
                <Field label="屋頂結構"><Select v={b.roof} on={(v)=>updateBuilding(i,"roof",v)} opts={["RC平屋頂","鋼構鐵皮斜屋頂","鋼構採光罩","其他"]} /></Field>
                <Field label="防火區劃"><Select v={b.compartment} on={(v)=>updateBuilding(i,"compartment",v)} opts={["良好","部分","無"]} /></Field>
                <Field label="內部隔間材質"><Select v={b.partition} on={(v)=>updateBuilding(i,"partition",v)} opts={["RC/混凝土牆","防火磚牆","輕質白磚","石膏板(防火)","矽酸鈣板(防火)","金屬夾心板(EPS/PU)","岩棉夾心板","木作/可燃隔間","無隔間","其他"]} /></Field>
                <Field label="防火時效"><Select v={b.fireRating} on={(v)=>updateBuilding(i,"fireRating",v)} opts={["1小時","2小時","3小時","無時效","不明"]} /></Field>
                <Grid2>
                  <Field label="水平防火填塞(貫穿樓板)"><Select v={b.sealH} on={(v)=>updateBuilding(i,"sealH",v)} opts={["完整","部分","無"]} /></Field>
                  <Field label="垂直防火填塞(貫穿牆面)"><Select v={b.sealV} on={(v)=>updateBuilding(i,"sealV",v)} opts={["完整","部分","無"]} /></Field>
                </Grid2>
                <Grid2>
                  <Field label="棟距"><NumField v={b.distance} on={(v)=>updateBuilding(i,"distance",v)} unit="M" /></Field>
                  <Field label="連通開口"><Select v={b.opening} on={(v)=>updateBuilding(i,"opening",v)} opts={["有","無"]} /></Field>
                </Grid2>

                <div style={S.subTitle}>頂樓加蓋</div>
                <Field label="有無頂樓加蓋"><Select v={b.rooftop} on={(v)=>updateBuilding(i,"rooftop",v)} opts={["有","無"]} /></Field>
                {b.rooftop === "有" && (
                  <div style={S.expandBox}>
                    <Field label="加蓋材質"><Select v={b.rooftopMat} on={(v)=>updateBuilding(i,"rooftopMat",v)} opts={["鐵皮","RC","夾心板","其他"]} /></Field>
                    <Field label="用途"><Inp v={b.rooftopUse} on={(v)=>updateBuilding(i,"rooftopUse",v)} ph="辦公/倉儲/宿舍/機房…" /></Field>
                  </div>
                )}

                <div style={S.subTitle}>附著建築物</div>
                <Field label="有無附著建築物"><Select v={b.annex} on={(v)=>updateBuilding(i,"annex",v)} opts={["有","無"]} /></Field>
                {b.annex === "有" && (
                  <div style={S.expandBox}>
                    <Field label="類型（可複選）"><MultiSelect v={b.annexType} on={(v)=>updateBuilding(i,"annexType",v)} opts={["騎樓/雨遮","增建廠房","貨櫃屋","棚架","其他"]} /></Field>
                    <Field label="用途"><Inp v={b.annexUse} on={(v)=>updateBuilding(i,"annexUse",v)} ph="辦公/倉儲/機電/休息室…" /></Field>
                    <Field label="與主建物防火分隔"><Select v={b.annexSep} on={(v)=>updateBuilding(i,"annexSep",v)} opts={["有","無"]} /></Field>
                  </div>
                )}
              </div>
            ))}
            <button style={S.addBtn} onClick={addBuilding}>＋ 新增一棟</button>
            <ExtraField v={data.extra.buildings} on={(v)=>setExtra("buildings",v)} />
            <PhotoSection projectId={realActiveId} page="buildings" />
          </Section>
        )}

        {cur === "personnel" && (
          <Section title="Round 1 · 人員與安全管制" hint="下拉選填，有條件展開。">
            <RelatedNotes notes={notesForPage("personnel")} canMerge={true} onMerge={(n)=>mergeNote(n,"personnel")} />
            <div style={S.subTitle}>員工</div>
            <Field label="員工人數"><NumField v={data.personnel.empCount} on={(v)=>set("personnel","empCount",v)} unit="人" /></Field>
            <Field label="上班模式"><Select v={data.personnel.shiftMode} on={(v)=>set("personnel","shiftMode",v)} opts={["日班為主","兩班制","三班制","24小時輪班"]} /></Field>
            <Field label="夜間有無人員"><Select v={data.personnel.nightStaff} on={(v)=>set("personnel","nightStaff",v)} opts={["有","無"]} /></Field>
            {data.personnel.nightStaff === "有" && (
              <div style={S.expandBox}>
                <Field label="夜間人數"><NumField v={data.personnel.nightCount} on={(v)=>set("personnel","nightCount",v)} unit="人" /></Field>
              </div>
            )}

            <div style={S.subTitle}>保全</div>
            <Field label="駐衛保全"><Select v={data.personnel.guardType} on={(v)=>set("personnel","guardType",v)} opts={["委外保全公司","自聘警衛","無"]} /></Field>
            {(data.personnel.guardType === "委外保全公司" || data.personnel.guardType === "自聘警衛") && (
              <div style={S.expandBox}>
                <Grid2>
                  <Field label="警衛人數"><NumField v={data.personnel.guardCount} on={(v)=>set("personnel","guardCount",v)} unit="人" /></Field>
                  <Field label="班制"><Select v={data.personnel.guardShift} on={(v)=>set("personnel","guardShift",v)} opts={["24小時","日間","夜間"]} /></Field>
                </Grid2>
              </div>
            )}
            <Field label="夜間巡邏"><Select v={data.personnel.patrol} on={(v)=>set("personnel","patrol",v)} opts={["有定點刷卡","有巡邏無刷卡","無"]} /></Field>

            <div style={S.subTitle}>監控</div>
            <Field label="CCTV"><Select v={data.personnel.cctv} on={(v)=>set("personnel","cctv",v)} opts={["有","無"]} /></Field>
            {data.personnel.cctv === "有" && (
              <div style={S.expandBox}>
                <Grid2>
                  <Field label="數量"><NumField v={data.personnel.cctvCount} on={(v)=>set("personnel","cctvCount",v)} unit="支" /></Field>
                  <Field label="保存天數"><NumField v={data.personnel.cctvDays} on={(v)=>set("personnel","cctvDays",v)} unit="天" /></Field>
                </Grid2>
                <Field label="監控中心24小時有人"><Select v={data.personnel.cctvManned} on={(v)=>set("personnel","cctvManned",v)} opts={["是","否"]} /></Field>
              </div>
            )}
            <Field label="電子保全系統"><Select v={data.personnel.eSecurity} on={(v)=>set("personnel","eSecurity",v)} opts={["有","無"]} /></Field>
            {data.personnel.eSecurity === "有" && (
              <div style={S.expandBox}>
                <Field label="保全廠商"><Inp v={data.personnel.eSecurityVendor} on={(v)=>set("personnel","eSecurityVendor",v)} ph="中興保全/新光保全…" /></Field>
              </div>
            )}
            <ExtraField v={data.extra.personnel} on={(v)=>setExtra("personnel",v)} />
            <PhotoSection projectId={realActiveId} page="personnel" />
          </Section>
        )}

        {cur === "core" && (
          <Section title="Round 2 · 業別核心問卷" hint={data.meta.industry ? (INDUSTRIES.find(x=>x.id===data.meta.industry)?.label + " · 下拉選填，有無題點「有」展開") : ""}>
            <RelatedNotes notes={notesForPage("core")} canMerge={true} onMerge={(n)=>mergeNote(n,"core")} />
            {!data.meta.industry && <Empty text="請先回到「起草模式」選擇業別" />}
            {data.meta.industry && hasSchema(data.meta.industry) ? (
              CORE_SCHEMA[data.meta.industry].map((item, i) => (
                <SchemaCore key={item.key} idx={i + 17} item={item}
                  ans={data.core[item.key]} onSet={setCoreSchema} />
              ))
            ) : (
              coreQs.map((q, i) => (
                isYesNoQ(q, i) ? (
                  <YNField key={i} label={`${i + 17}. ${q}`}
                    val={ansVal(data.core[i])} note={ansNote(data.core[i])}
                    onVal={(v)=>setCoreYN(i,"v",v)} onNote={(v)=>setCoreYN(i,"note",v)} />
                ) : (
                  <Field key={i} label={`${i + 17}. ${q}`}>
                    <Area v={ansNote(data.core[i])} on={(v)=>setCore(i, v)} />
                  </Field>
                )
              ))
            )}
            {data.meta.industry && <ExtraField v={data.extra.core} on={(v)=>setExtra("core",v)} />}
            {data.meta.industry && <PhotoSection projectId={realActiveId} page="core" />}
          </Section>
        )}

        {cur === "utility" && (
          <Section title="公用設備及管理制度" hint="下拉選填，有條件展開。點「有」才顯示細節欄。">
            <RelatedNotes notes={notesForPage("utility")} canMerge={true} onMerge={(n)=>mergeNote(n,"utility")} />
            <div style={S.subTitle}>動火作業管制</div>
            <Field label="動火許可制度"><Select v={data.utility.hotWork} on={(v)=>setUtil("hotWork",v)} opts={["有","無"]} /></Field>
            {data.utility.hotWork === "有" && (
              <div style={S.expandBox}>
                <Field label="監工方式"><Select v={data.utility.hotWorkSupervise} on={(v)=>setUtil("hotWorkSupervise",v)} opts={["專人全程監工","定時巡查","無監工"]} /></Field>
                <Field label="動火人員資格"><Select v={data.utility.hotWorkQualified} on={(v)=>setUtil("hotWorkQualified",v)} opts={["合格證照人員","一般員工","承攬商自負"]} /></Field>
                <Field label="完工30分鐘餘火確認"><Select v={data.utility.hotWorkResidual} on={(v)=>setUtil("hotWorkResidual",v)} opts={["有","無"]} /></Field>
                <Field label="工期/天期管理"><Select v={data.utility.hotWorkSchedule} on={(v)=>setUtil("hotWorkSchedule",v)} opts={["有書面管制","口頭","無"]} /></Field>
                <Field label="補充"><Inp v={data.utility.hotWorkNote} on={(v)=>setUtil("hotWorkNote",v)} /></Field>
              </div>
            )}

            <div style={S.subTitle}>電氣設備保養</div>
            <Grid2>
              <Field label="定期保養"><Select v={data.utility.elecMaintain} on={(v)=>setUtil("elecMaintain",v)} opts={["有","無"]} /></Field>
              <Field label="保養頻率"><Select v={data.utility.elecFreq} on={(v)=>setUtil("elecFreq",v)} opts={["每季","每半年","每年","不定期"]} /></Field>
            </Grid2>
            <Field label="紅外線熱像掃描"><Select v={data.utility.elecIR} on={(v)=>setUtil("elecIR",v)} opts={["定期每季","定期每半年","定期每年","不定期","無"]} /></Field>
            <Field label="契約容量"><NumField v={data.utility.contractKW} on={(v)=>setUtil("contractKW",v)} unit="kW" /></Field>
            <Field label="變壓器規格/台電進廠電壓"><Inp v={data.utility.elecSpec} on={(v)=>setUtil("elecSpec",v)} ph="例：22.8kV，2000kVA×2" /></Field>

            <div style={S.subTitle}>緊急發電機（可新增多台）</div>
            {(data.utility.generators || []).length === 0 && <Empty text="尚未新增發電機" />}
            {(data.utility.generators || []).map((gen, i) => (
              <div key={i} style={S.card}>
                <div style={S.cardHead}>
                  <span style={S.cardIdx}>發電機 {i + 1}</span>
                  <button style={S.delBtn} onClick={() => removeGen(i)}>移除</button>
                </div>
                <Field label="容量"><NumField v={gen.kw} on={(v)=>updateGen(i,"kw",v)} unit="kW" /></Field>
                <Field label="供電範圍（可複選）"><MultiSelect v={gen.scope} on={(v)=>updateGen(i,"scope",v)} opts={["消防","製程","機房","照明"]} /></Field>
                <Field label="測試頻率"><Select v={gen.test} on={(v)=>updateGen(i,"test",v)} opts={["每週","每月","每季","不定期"]} /></Field>
                <div style={S.subLabel}>柴油儲槽</div>
                <Grid2>
                  <Field label="日用/儲油槽容量"><NumField v={gen.tankCap} on={(v)=>updateGen(i,"tankCap",v)} unit="L" /></Field>
                  <Field label="位置"><Inp v={gen.tankLoc} on={(v)=>updateGen(i,"tankLoc",v)} ph="機房內/戶外獨立" /></Field>
                </Grid2>
                <Field label="防護（可複選）"><MultiSelect v={gen.tankProtect} on={(v)=>updateGen(i,"tankProtect",v)} opts={["集液盤","防溢堤","獨立油庫","通風","滅火器","液位計"]} /></Field>
              </div>
            ))}
            <button style={S.addBtn} onClick={addGen}>＋ 新增發電機</button>

            <div style={S.subTitle}>空調系統</div>
            <Field label="型式"><Select v={data.utility.hvacType} on={(v)=>setUtil("hvacType",v)} opts={["一般空調","中央空調","精密空調(CRAC)"]} /></Field>
            <Field label="冰水主機接緊急電源"><Select v={data.utility.hvacEmergency} on={(v)=>setUtil("hvacEmergency",v)} opts={["是","否","無冰水主機"]} /></Field>
            <Field label="補充"><Inp v={data.utility.hvacNote} on={(v)=>setUtil("hvacNote",v)} /></Field>

            <div style={S.subTitle}>公用管線</div>
            <Field label="給水/瓦斯/壓縮空氣/蒸氣管線"><Area v={data.utility.utilityLines} on={(v)=>setUtil("utilityLines",v)} ph="管線配置、標示、閥件位置、洩漏偵測" /></Field>
            <ExtraField v={data.extra.utility} on={(v)=>setExtra("utility",v)} />
            <PhotoSection projectId={realActiveId} page="utility" />
          </Section>
        )}

        {cur === "storage" && (
          <Section title="貨物儲存" hint="以倉庫為單位，逐個新增。倉庫內可再新增多組料架。堆高機為全廠共用。">
            <RelatedNotes notes={notesForPage("storage")} canMerge={true} onMerge={(n)=>mergeNote(n,"storage")} />
            <div style={S.subTitle}>倉庫（依用途/類別分別新增）</div>
            {(data.storage.warehouses || []).length === 0 && <Empty text="尚未新增倉庫" />}
            {(data.storage.warehouses || []).map((wh, wi) => (
              <div key={wi} style={S.card}>
                <div style={S.cardHead}>
                  <span style={S.cardIdx}>倉庫 {wi + 1}</span>
                  <button style={S.dupBtn} onClick={() => dupWarehouse(wi)}>⧉ 複製</button>
                  <button style={{ ...S.delBtn, marginLeft: 6 }} onClick={() => removeWarehouse(wi)}>移除</button>
                </div>
                <Field label="倉庫名稱/用途"><Inp v={wh.name} on={(v)=>updateWarehouse(wi,"name",v)} ph="原料倉/成品倉/危險品倉/耗材倉…" /></Field>
                <Field label="位置"><Inp v={wh.location} on={(v)=>updateWarehouse(wi,"location",v)} ph="A棟1樓 / 獨立倉庫" /></Field>
                <Field label="主要貨物"><Inp v={wh.materials} on={(v)=>updateWarehouse(wi,"materials",v)} ph="貨物種類、大致儲量" /></Field>
                <Field label="火載量等級"><Select v={wh.fireLoad} on={(v)=>updateWarehouse(wi,"fireLoad",v)} opts={["高（塑膠/紙/泡棉/易燃）","中（一般混合貨物）","低（金屬/不燃/水性）"]} /></Field>
                <Field label="包裝方式（可複選）"><MultiSelect v={wh.packaging} on={(v)=>updateWarehouse(wi,"packaging",v)} opts={["棧板","紙箱","袋裝","太空包","散裝","桶裝"]} /></Field>

                <div style={S.subLabel}>料架（可混合多種）</div>
                {(wh.racks || []).map((r, ri) => (
                  <div key={ri} style={S.subCard}>
                    <div style={S.cardHead}>
                      <span style={S.cardIdx}>料架 {ri + 1}</span>
                      <button style={S.delBtn} onClick={() => removeRack(wi, ri)}>移除</button>
                    </div>
                    <Field label="料架類型"><Select v={r.type} on={(v)=>updateRack(wi,ri,"type",v)} opts={["重型料架","AS-RS自動倉儲","中輕型料架","落地堆疊","後推式料架","驅入式料架"]} /></Field>
                    <Field label="料架高度"><NumField v={r.height} on={(v)=>updateRack(wi,ri,"height",v)} unit="M" /></Field>
                    <Grid2>
                      <Field label="螺栓固定基座"><Select v={r.bolt} on={(v)=>updateRack(wi,ri,"bolt",v)} opts={["有","無"]} /></Field>
                      <Field label="立柱防撞保護"><Select v={r.guard} on={(v)=>updateRack(wi,ri,"guard",v)} opts={["有","無"]} /></Field>
                    </Grid2>
                    <Field label="撞擊痕跡"><Select v={r.damage} on={(v)=>updateRack(wi,ri,"damage",v)} opts={["無","輕微","明顯變形"]} /></Field>
                    {r.type === "AS-RS自動倉儲" && (
                      <div style={S.expandBox}>
                        <Field label="儲位數量"><NumField v={r.slots} on={(v)=>updateRack(wi,ri,"slots",v)} unit="儲位" /></Field>
                        <Field label="in-rack 層間撒水"><Select v={r.inRack} on={(v)=>updateRack(wi,ri,"inRack",v)} opts={["有","無"]} /></Field>
                      </div>
                    )}
                  </div>
                ))}
                <button style={S.addBtnSm} onClick={() => addRack(wi)}>＋ 新增料架</button>

                <div style={S.subLabel}>危險品</div>
                <Field label="有無危險品"><Select v={wh.dangerous} on={(v)=>updateWarehouse(wi,"dangerous",v)} opts={["有","無"]} /></Field>
                {wh.dangerous === "有" && (
                  <div style={S.expandBox}>
                    <Field label="種類（可複選）"><MultiSelect v={wh.dangerType} on={(v)=>updateWarehouse(wi,"dangerType",v)} opts={["易燃液體","易燃氣體","鋰電池","酒類>35度","氧化劑","腐蝕性"]} /></Field>
                    <Field label="儲量"><Inp v={wh.dangerQty} on={(v)=>updateWarehouse(wi,"dangerQty",v)} ph="例：IPA 2000L、丙酮 500L、鋰電池 5噸" /></Field>
                    <Field label="是否分區存放"><Select v={wh.dangerZone} on={(v)=>updateWarehouse(wi,"dangerZone",v)} opts={["有專區","混放"]} /></Field>
                    <Field label="防護（可複選）"><MultiSelect v={wh.dangerProtect} on={(v)=>updateWarehouse(wi,"dangerProtect",v)} opts={["防爆櫃","集液溝","通風","防溢堤"]} /></Field>
                  </div>
                )}

                <div style={S.subLabel}>溫控儲存</div>
                <Field label="有無溫控"><Select v={wh.tempControl} on={(v)=>updateWarehouse(wi,"tempControl",v)} opts={["有","無"]} /></Field>
                {wh.tempControl === "有" && (
                  <div style={S.expandBox}>
                    <Grid2>
                      <Field label="型式"><Select v={wh.tempType} on={(v)=>updateWarehouse(wi,"tempType",v)} opts={["冷凍","冷藏"]} /></Field>
                      <Field label="溫度"><NumField v={wh.tempDegree} on={(v)=>updateWarehouse(wi,"tempDegree",v)} unit="℃" /></Field>
                    </Grid2>
                    <Field label="接緊急電源"><Select v={wh.tempEmergency} on={(v)=>updateWarehouse(wi,"tempEmergency",v)} opts={["是","否"]} /></Field>
                  </div>
                )}
              </div>
            ))}
            <button style={S.addBtn} onClick={addWarehouse}>＋ 新增倉庫</button>

            <div style={S.subTitle}>堆高機與走道（全廠共用）</div>
            <Field label="電動堆高機數量"><NumField v={data.storage.elecForkCount} on={(v)=>setStorage("elecForkCount",v)} unit="台" /></Field>
            {Number(data.storage.elecForkCount) > 0 && (
              <div style={S.expandBox}>
                <Field label="電池種類"><Select v={data.storage.forkBattery} on={(v)=>setStorage("forkBattery",v)} opts={["鋰電池","鉛酸電池","兩者皆有"]} /></Field>
                <Field label="充電時段"><Select v={data.storage.forkChargeTime} on={(v)=>setStorage("forkChargeTime",v)} opts={["上班時間充電","下班後充電","過夜充電(無人看管)"]} /></Field>
                <Field label="充電區位置與貨物距離"><Inp v={data.storage.forkChargeDist} on={(v)=>setStorage("forkChargeDist",v)} ph="例：西側獨立充電區，距貨物5m" /></Field>
                <Field label="充電區防護（可複選）"><MultiSelect v={data.storage.forkChargeProtect} on={(v)=>setStorage("forkChargeProtect",v)} opts={["獨立充電區","獨立饋線","3m內無可燃物","通風良好","設滅火器","CCTV監控","過充保護"]} /></Field>
              </div>
            )}
            <Field label="柴油堆高機數量"><NumField v={data.storage.dieselForkCount} on={(v)=>setStorage("dieselForkCount",v)} unit="台" /></Field>
            <Field label="柴油來源"><Select v={data.storage.dieselSource} on={(v)=>setStorage("dieselSource",v)} opts={["廠內儲油","外出加油","無柴油機"]} /></Field>
            {data.storage.dieselSource === "廠內儲油" && (
              <div style={S.expandBox}>
                <Field label="柴油儲存容量"><NumField v={data.storage.dieselCapacity} on={(v)=>setStorage("dieselCapacity",v)} unit="L" /></Field>
                <Field label="柴油儲存防護（可複選）"><MultiSelect v={data.storage.dieselProtect} on={(v)=>setStorage("dieselProtect",v)} opts={["集液盤","防溢堤","通風","滅火器","獨立油庫"]} /></Field>
              </div>
            )}
            <Field label="走道淨空"><Select v={data.storage.aisleClear} on={(v)=>setStorage("aisleClear",v)} opts={["良好","普通","不足"]} /></Field>
            <ExtraField v={data.extra.storage} on={(v)=>setExtra("storage",v)} />
            <PhotoSection projectId={realActiveId} page="storage" />
          </Section>
        )}

        {cur === "fire" && (
          <Section title="Round 3 · 消防系統" hint="下拉選填 + 幫浦可新增多台。">
            <RelatedNotes notes={notesForPage("fire")} canMerge={true} onMerge={(n)=>mergeNote(n,"fire")} />
            <div style={S.subTitle}>火警探測系統</div>
            <Field label="探測器種類（可複選）"><MultiSelect v={data.fire.detectorType} on={(v)=>{ const prev = data.fire.detectorType || []; setFire("detectorType", v.includes("無") && !prev.includes("無") ? ["無"] : v.filter((x)=>x!=="無" || v.length===1)); }} opts={["定溫","差動","偵煙","火焰","複合式","無"]} /></Field>
            <Grid2>
              <Field label="受信總機位置"><Inp v={data.fire.detectorPanel} on={(v)=>setFire("detectorPanel",v)} ph="1樓警衛室" /></Field>
              <Field label="24小時有人監控"><Select v={data.fire.detectorManned} on={(v)=>setFire("detectorManned",v)} opts={["是","否"]} /></Field>
            </Grid2>

            <div style={S.subTitle}>消防幫浦</div>
            {(data.fire.pumps || []).length === 0 && <Empty text="尚未新增消防幫浦" />}
            {(data.fire.pumps || []).map((p, i) => (
              <div key={i} style={S.card}>
                <div style={S.cardHead}>
                  <span style={S.cardIdx}>幫浦 {i + 1}</span>
                  <button style={S.delBtn} onClick={() => removePump(i)}>移除</button>
                </div>
                <Field label="種類"><Select v={p.kind} on={(v)=>updatePump(i,"kind",v)} opts={["撒水幫浦","室內消防栓幫浦","室外消防栓幫浦","泡沫幫浦","水霧幫浦","細水霧幫浦","放水型撒水幫浦"]} /></Field>
                <Field label="驅動"><Select v={p.drive} on={(v)=>updatePump(i,"drive",v)} opts={["電動","柴油","電動+柴油"]} /></Field>
                <Grid2>
                  <Field label="馬力"><NumField v={p.hp} on={(v)=>updatePump(i,"hp",v)} unit="HP" /></Field>
                  <Field label="揚程"><NumField v={p.head} on={(v)=>updatePump(i,"head",v)} unit="M" /></Field>
                </Grid2>
                <Field label="出水量"><NumField v={p.lpm} on={(v)=>updatePump(i,"lpm",v)} unit="LPM" /></Field>
                <Field label="附設輔助幫浦(Jockey)"><Select v={p.jockey} on={(v)=>updatePump(i,"jockey",v)} opts={["有","無"]} /></Field>
                {p.jockey === "有" && (
                  <div style={S.expandBox}>
                    <Field label="輔助幫浦馬力"><NumField v={p.jockeyHp} on={(v)=>updatePump(i,"jockeyHp",v)} unit="HP" /></Field>
                  </div>
                )}
              </div>
            ))}
            <button style={S.addBtn} onClick={addPump}>＋ 新增消防幫浦</button>

            <div style={S.subTitle}>自動撒水系統</div>
            <Field label="有無自動撒水"><Select v={data.fire.sprinkler} on={(v)=>setFire("sprinkler",v)} opts={["有","無"]} /></Field>
            {data.fire.sprinkler === "有" && (
              <div style={S.expandBox}>
                <Grid2>
                  <Field label="覆蓋率"><NumField v={data.fire.sprinklerCover} on={(v)=>setFire("sprinklerCover",v)} unit="%" /></Field>
                  <Field label="撒水頭型式"><Select v={data.fire.sprinklerHead} on={(v)=>setFire("sprinklerHead",v)} opts={["密閉濕式","密閉乾式","開放式","預動式"]} /></Field>
                </Grid2>
              </div>
            )}

            <div style={S.subTitle}>特殊滅火系統</div>
            <Field label="有無特殊滅火系統"><Select v={data.fire.special} on={(v)=>setFire("special",v)} opts={["有","無"]} /></Field>
            {data.fire.special === "有" && (
              <div style={S.expandBox}>
                <Field label="型式（可複選）"><MultiSelect v={data.fire.specialType} on={(v)=>setFire("specialType",v)} opts={["泡沫","CO2","惰性氣體(IG/FM200)","乾粉","廚房化學濕式"]} /></Field>
                <Field label="保護區域"><Inp v={data.fire.specialArea} on={(v)=>setFire("specialArea",v)} ph="例：發電機房、廚房" /></Field>
              </div>
            )}

            <div style={S.subTitle}>消防水源（可新增多個）</div>
            {(data.fire.waterSources || []).length === 0 && <Empty text="尚未新增消防水源" />}
            {(data.fire.waterSources || []).map((w, i) => (
              <div key={i} style={S.card}>
                <div style={S.cardHead}>
                  <span style={S.cardIdx}>水源 {i + 1}</span>
                  <button style={S.delBtn} onClick={() => removeWater(i)}>移除</button>
                </div>
                <Field label="類型"><Select v={w.type} on={(v)=>updateWater(i,"type",v)} opts={["地上蓄水池","地下蓄水池","消防專用蓄水池","天然水源(河川/埤塘)","其他"]} /></Field>
                <Field label="容量"><NumField v={w.capacity} on={(v)=>updateWater(i,"capacity",v)} unit="噸" /></Field>
              </div>
            ))}
            <button style={S.addBtn} onClick={addWater}>＋ 新增消防水源</button>
            <Grid2>
              <Field label="公設消防隊距離"><NumField v={data.fire.brigadeDist} on={(v)=>setFire("brigadeDist",v)} unit="km" /></Field>
              <Field label="聯外道路"><Select v={data.fire.accessRoad} on={(v)=>setFire("accessRoad",v)} opts={["順暢","普通","狹窄"]} /></Field>
            </Grid2>
            <ExtraField v={data.extra.fire} on={(v)=>setExtra("fire",v)} />
            <PhotoSection projectId={realActiveId} page="fire" />
          </Section>
        )}

        {cur === "exposure" && (
          <Section title="Round 3 · 外部曝露風險" hint="逐面記錄：距離＋建材＋業種。整體取最高等級。">
            <RelatedNotes notes={notesForPage("exposure")} canMerge={false} onMerge={(n)=>mergeNote(n,"exposure")} />
            {["east","west","south","north"].map((dir) => (
              <Field key={dir} label={{east:"東面",west:"西面",south:"南面",north:"北面"}[dir]}>
                <Area v={data.exposure[dir]} on={(v)=>set("exposure",dir,v)} ph="建物名稱/用途，距離約X公尺，防火/不可燃/可燃建材，業種" />
              </Field>
            ))}
            <div style={S.matrixBox}>
              <div style={S.matrixTitle}>判斷矩陣參考</div>
              <table style={S.matrix}>
                <thead><tr><th>棟距</th>{EXPOSURE_MATRIX.headers.map(h=><th key={h}>{h}</th>)}</tr></thead>
                <tbody>
                  {EXPOSURE_MATRIX.rows.map((r)=>(
                    <tr key={r.dist}><td>{r.dist}</td>{r.cells.map((c,ci)=><td key={ci} className={`g g-${c[0]}`}>{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
              <div style={S.matrixNote}>{EXPOSURE_MATRIX.note}</div>
            </div>
            <Field label="整體外部曝露等級"><Seg v={data.exposure.overall} on={(v)=>set("exposure","overall",v)} opts={["A","B","C","D"]} /></Field>
            <PhotoSection projectId={realActiveId} page="exposure" />
          </Section>
        )}

        {cur === "natural" && (
          <Section title="Round 3 · 天災 · 損失 · 保險金額">
            <Field label="H. 洪水：淹水潛勢／防洪設施"><Area v={data.natural.flood} on={(v)=>set("natural","flood",v)} ph="24小時累積降雨200-650mm圖顯示…" /></Field>
            <Field label="I. 颱風：外牆/屋頂脆弱點"><Area v={data.natural.typhoon} on={(v)=>set("natural","typhoon",v)} /></Field>
            <Field label="J. 近五年損失紀錄"><Area v={data.loss} on={(v)=>setData(d=>({...d, loss:v}))} /></Field>
            <div style={S.subTitle}>保險金額 (NTD)</div>
            <Grid2>
              <Field label="建築物及營業裝修"><Inp v={data.tsi.building} on={(v)=>set("tsi","building",v)} inputMode="numeric" /></Field>
              <Field label="營業生財及機械設備"><Inp v={data.tsi.equipment} on={(v)=>set("tsi","equipment",v)} inputMode="numeric" /></Field>
              <Field label="貨物"><Inp v={data.tsi.goods} on={(v)=>set("tsi","goods",v)} inputMode="numeric" /></Field>
              <Field label="其他項目"><Inp v={data.tsi.other} on={(v)=>set("tsi","other",v)} inputMode="numeric" /></Field>
              <Field label="營業中斷險保額"><Inp v={data.tsi.bi} on={(v)=>set("tsi","bi",v)} inputMode="numeric" /></Field>
              <Field label="補償期間(月)"><Inp v={data.tsi.biPeriod} on={(v)=>set("tsi","biPeriod",v)} inputMode="numeric" /></Field>
            </Grid2>
          </Section>
        )}

        {cur === "eml" && (
          <Section title="Round 4 · EML / PML 風險量化" hint="COPE 報告核心。損失比例先記錄現場判斷，回辦公室再與技能確認。">
            <Field label="P. 最嚴重起火/天災情境在哪？為什麼？"><Area v={data.eml.scenario} on={(v)=>set("eml","scenario",v)} /></Field>
            <Field label="Q. 火勢失控時蔓延路徑？影響哪些棟/樓層？"><Area v={data.eml.spread} on={(v)=>set("eml","spread",v)} /></Field>
            <Field label="R. 有效防火區隔？（防火牆/鐵捲門/棟距>15m）"><Area v={data.eml.barrier} on={(v)=>set("eml","barrier",v)} /></Field>
            <Field label="S. 自動撒水可否發揮作用？覆蓋率？幫浦可靠度"><Area v={data.eml.sprinklerEffect} on={(v)=>set("eml","sprinklerEffect",v)} /></Field>
            <Field label="T. 水損風險：精密設備/IC晶片/貨物是否對水敏感？"><Area v={data.eml.waterSensitive} on={(v)=>set("eml","waterSensitive",v)} /></Field>
            <div style={S.subTitle}>EML 損失比例現場判斷 (%)</div>
            <Grid2>
              <Field label="建築物 %"><Inp v={data.eml.emlBuilding} on={(v)=>set("eml","emlBuilding",v)} inputMode="numeric" /></Field>
              <Field label="生財設備 %"><Inp v={data.eml.emlEquip} on={(v)=>set("eml","emlEquip",v)} inputMode="numeric" /></Field>
              <Field label="貨物 %"><Inp v={data.eml.emlGoods} on={(v)=>set("eml","emlGoods",v)} inputMode="numeric" /></Field>
            </Grid2>
            <Field label="PML 與 EML 差異說明（撒水覆蓋率/幫浦可靠度）"><Area v={data.eml.pmlNote} on={(v)=>set("eml","pmlNote",v)} /></Field>
          </Section>
        )}

        {cur === "esg" && mfg && (
          <Section title="Round 5 · ESG 評估" hint="適用製造業。">
            <Field label="ISO 14001:2015（有→通過年度/無）"><Inp v={data.esg.iso14001} on={(v)=>set("esg","iso14001",v)} /></Field>
            <Field label="過去五年環保違規/罰款/陳情"><Inp v={data.esg.violation} on={(v)=>set("esg","violation",v)} ph="無紀錄 / 描述" /></Field>
            <Field label="工業汙水排放"><Inp v={data.esg.wastewater} on={(v)=>set("esg","wastewater",v)} ph="是，符合放流水標準 / 否，僅民生汙水" /></Field>
            <Field label="雨水/化學溶液循環利用"><Seg v={data.esg.recycle} on={(v)=>set("esg","recycle",v)} opts={["自行回收","委外回收","無"]} small /></Field>
            <Field label="化學溶液洩漏應變演練"><Inp v={data.esg.spillDrill} on={(v)=>set("esg","spillDrill",v)} ph="有，X次/年 / 有但無演練 / 無" /></Field>
            <Field label="工業廢氣排放"><Inp v={data.esg.airEmission} on={(v)=>set("esg","airEmission",v)} ph="是，符合空汙標準 / 否" /></Field>
            <Field label="廢棄物管理程序"><Inp v={data.esg.wasteMgmt} on={(v)=>set("esg","wasteMgmt",v)} ph="有，種類XX 週期XX / 無" /></Field>
            <Field label="契約容量是否超過 5,000 kW"><Seg v={data.esg.contractKW} on={(v)=>set("esg","contractKW",v)} opts={["是","否"]} small /></Field>
            <Field label="再生能源裝置（自設/憑證/儲能/代金 或 太陽能板等）"><Area v={data.esg.renewable} on={(v)=>set("esg","renewable",v)} /></Field>
          </Section>
        )}

        {cur === "notes" && (
          <StepNotes notes={notes} allTags={allTags} customTags={customTags}
            onAdd={() => setNoteOpen(true)} onUpdate={updateNote} onDelete={deleteNote}
            onAddTag={addCustomTag} onRemoveTag={removeCustomTag} />
        )}

        {cur === "export" && (
          <StepExport data={data} projectId={realActiveId} persisted={persisted} exportView={exportView} setExportView={setExportView} onImport={importData} />
        )}
      </main>

      {/* 快速筆記：浮動按鈕 + 底部面板 */}
      {!noteOpen && (
        <button style={S.noteFab} onClick={() => setNoteOpen(true)}>
          ＋ 筆記{notes.length ? <span style={S.noteFabCount}>{notes.length}</span> : null}
        </button>
      )}
      {noteOpen && (
        <NotePanel allTags={allTags} pageLabel={PAGE_LABELS[cur] || ""}
          onClose={() => setNoteOpen(false)} onSave={addNote} onAddTag={addCustomTag} />
      )}

      {/* 底部導覽 */}
      <footer style={S.footer}>
        <button style={S.navBtn} disabled={clampedStep===0} onClick={()=>setStep(clampedStep-1)}>← 上一步</button>
        <button style={S.resetBtn} onClick={resetAll}>清空</button>
        <button style={{...S.navBtn, ...S.navBtnPrimary}} disabled={clampedStep===steps.length-1} onClick={()=>setStep(clampedStep+1)}>下一步 →</button>
      </footer>
    </div>
  );
}

/* ===================== 起草模式步驟 ===================== */
function StepStart({ data, set }) {
  const groups = ["製造業", "其他業別"];
  return (
    <Section title="Round 0 · 起草模式" hint="先定三件事，決定後續問卷。">
      <Field label="1. 有無舊報告或草稿可參考？">
        <Seg v={data.meta.hasOldReport} on={(v)=>set("meta","hasOldReport",v)} opts={["有","無"]} small />
      </Field>
      <Field label="2. 有無查勘筆記可一次倒入？">
        <Seg v={data.meta.hasNotes} on={(v)=>set("meta","hasNotes",v)} opts={["有","無"]} small />
      </Field>
      <Field label="3. 業別（決定核心問卷）">
        {groups.map((g) => (
          <div key={g} style={{ marginBottom: 10 }}>
            <div style={S.groupLabel}>{g}</div>
            <div style={S.indGrid}>
              {INDUSTRIES.filter((x) => x.group === g).map((ind) => (
                <button
                  key={ind.id}
                  onClick={() => set("meta", "industry", ind.id)}
                  style={{ ...S.indCard, ...(data.meta.industry === ind.id ? S.indCardActive : {}) }}
                >
                  <span style={S.indLabel}>{ind.label}</span>
                  <span style={S.indDesc}>{ind.desc}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </Field>
      {data.meta.industry && (
        <Field label="實際營業性質／細分類別">
          <Inp v={data.meta.subType} on={(v)=>set("meta","subType",v)}
            ph="依現場實際填寫，如：車用連接器組裝、電商生鮮冷鏈倉、精油保養品充填" />
          <div style={S.hintText}>類別用於套用問卷模板；報告會依此處填寫的實際使用性質撰寫。</div>
        </Field>
      )}
      <Field label="4. 匯出格式偏好">
        <Seg v={data.meta.outputFormat} on={(v)=>set("meta","outputFormat",v)}
          opts={[["both","兩種都要"],["json","僅JSON"],["md","僅Markdown"]]} small />
      </Field>
    </Section>
  );
}

/* ===================== 匯出步驟 ===================== */
// JSZip 已隨專案打包，離線也可用
function loadJSZip() { return Promise.resolve(JSZip); }

function StepExport({ data, projectId, persisted, exportView, setExportView, onImport }) {
  const json = useMemo(() => JSON.stringify(withMeta(data), null, 2), [data]);
  const md = useMemo(() => buildMarkdown(data), [data]);
  const riskHtml = useMemo(() => buildRiskHTML(data), [data]);
  const [copied, setCopied] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [importMsg, setImportMsg] = useState(null); // {ok, msg}
  const [photoCount, setPhotoCount] = useState(0);
  const [busyExport, setBusyExport] = useState("");
  const fileRef = useRef(null);

  // 載入該標的照片數（顯示用）
  useEffect(() => {
    let alive = true;
    photoGetByProject(projectId).then((ps) => { if (alive) setPhotoCount(ps.length); }).catch(() => {});
    return () => { alive = false; };
  }, [projectId]);

  const baseName = () => {
    const name = (data.identity.insuredName || data.meta.subType || "COPE").replace(/[\\/:*?"<>|\s]/g, "_").slice(0, 40);
    const stamp = data.identity.surveyDate || new Date().toISOString().slice(0, 10);
    return `${name}_COPE_${stamp}`;
  };
  const pageLabel = { buildings: "建築物", personnel: "人員管制", core: "業別核心", utility: "公用設備", storage: "貨物儲存", fire: "消防系統", exposure: "外部曝露" };

  // 在新分頁開啟風險摘要（可列印 / 另存 PDF / 分享給核保）
  const openRiskSummary = () => {
    const w = window.open("", "_blank");
    if (w) { w.document.open(); w.document.write(riskHtml); w.document.close(); }
    else { alert("瀏覽器阻擋了新視窗，請允許彈出視窗，或改用「下載風險摘要」。"); }
  };

  // 帶照片的 HTML 圖文檔（照片嵌 base64，依頁面分區）
  const exportPhotoHtml = async () => {
    setBusyExport("html");
    try {
      const photos = await photoGetByProject(projectId);
      const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
      const byPage = {};
      photos.forEach((p) => { (byPage[p.page] = byPage[p.page] || []).push(p); });
      let secHtml = "";
      Object.keys(pageLabel).forEach((pg) => {
        const list = byPage[pg];
        if (!list || !list.length) return;
        secHtml += `<h2>${esc(pageLabel[pg])}（${list.length}）</h2><div class="pg">`;
        list.forEach((p) => {
          secHtml += `<figure><img src="${p.dataUrl}"><figcaption>${esc(p.caption || "（未加說明）")}</figcaption></figure>`;
        });
        secHtml += `</div>`;
      });
      if (!secHtml) secHtml = `<p class="none">此標的尚無照片。</p>`;
      const title = esc(data.identity.insuredName || data.meta.subType || "查勘標的");
      const html = `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>現場照片 - ${title}</title>
<style>body{margin:0;font-family:-apple-system,"PingFang TC","Microsoft JhengHei",sans-serif;background:#f4f5f7;color:#1a2230}
.wrap{max-width:900px;margin:0 auto;padding:20px 16px 40px}
h1{font-size:19px;border-bottom:3px solid #C00000;padding-bottom:10px}
.meta{font-size:13px;color:#556;margin-bottom:6px}
h2{font-size:15px;margin:22px 0 10px;padding-left:9px;border-left:4px solid #C00000}
.pg{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
figure{margin:0;background:#fff;border:1px solid #e3e6ea;border-radius:9px;overflow:hidden}
figure img{width:100%;display:block}
figcaption{font-size:12.5px;padding:8px 10px;border-top:1px solid #eceef1;color:#334}
.none{color:#889}
@media print{body{background:#fff}figure{break-inside:avoid}}
@media(max-width:560px){.pg{grid-template-columns:1fr}}
</style></head><body><div class="wrap">
<h1>現場查勘照片</h1>
<div class="meta">被保險人：${title}</div>
<div class="meta">實際營業性質：${esc(data.meta.subType || "—")}</div>
<div class="meta">查勘日期：${esc(data.identity.surveyDate || "—")}　工程師：${esc(data.identity.engineer || "—")}</div>
${secHtml}
</div></body></html>`;
      downloadBlob(new Blob([html], { type: "text/html" }), `${baseName()}_照片.html`);
    } catch (e) { alert("照片匯出失敗：" + (e.message || e)); }
    finally { setBusyExport(""); }
  };

  // 帶照片的 ZIP（Markdown + JSON + 風險摘要HTML + 照片原檔，依頁面命名）
  const exportZip = async () => {
    setBusyExport("zip");
    try {
      const JSZip = await loadJSZip();
      const zip = new JSZip();
      zip.file(`${baseName()}.md`, md);
      zip.file(`${baseName()}.json`, json);
      zip.file(`${baseName()}_風險摘要.html`, riskHtml);
      const photos = await photoGetByProject(projectId);
      if (photos.length) {
        const folder = zip.folder("photos");
        const counter = {};
        photos.forEach((p) => {
          const lbl = pageLabel[p.page] || p.page;
          counter[lbl] = (counter[lbl] || 0) + 1;
          const capPart = p.caption ? "_" + p.caption.replace(/[\\/:*?"<>|\s]/g, "_").slice(0, 20) : "";
          const b64 = (p.dataUrl.split(",")[1]) || "";
          folder.file(`${lbl}_${String(counter[lbl]).padStart(2, "0")}${capPart}.jpg`, b64, { base64: true });
        });
      }
      const blob = await zip.generateAsync({ type: "blob" });
      downloadBlob(blob, `${baseName()}.zip`);
    } catch (e) { alert("ZIP 匯出失敗：" + (e.message || e)); }
    finally { setBusyExport(""); }
  };

  const runImport = (text) => {
    if (!text || !text.trim()) { setImportMsg({ ok: false, msg: "內容為空" }); return; }
    const res = onImport(text);
    setImportMsg(res);
    if (res.ok) { setPasteText(""); setTimeout(() => setImportOpen(false), 900); }
  };
  const onFile = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => runImport(String(reader.result || ""));
    reader.onerror = () => setImportMsg({ ok: false, msg: "檔案讀取失敗" });
    reader.readAsText(f);
    e.target.value = "";
  };

  const copy = async (text, tag) => {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else { const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta); }
      setCopied(tag); setTimeout(() => setCopied(""), 1500);
    } catch { setCopied("err"); setTimeout(() => setCopied(""), 1500); }
  };

  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 800);
  };
  const download = (text, ext, mime) => {
    downloadBlob(new Blob([text], { type: mime }), `${baseName()}.${ext}`);
  };

  const filled = countFilled(data);

  return (
    <Section title="匯出 · 對接 COPE 報告技能" hint="JSON 用於存檔/回填；Markdown 貼回 Claude 對話直接生報告。">
      <div style={S.exportSummary}>
        <div><span style={S.sumNum}>{filled.filled}</span><span style={S.sumLabel}>已填欄位</span></div>
        <div><span style={S.sumNum}>{data.buildings.length}</span><span style={S.sumLabel}>建築棟數</span></div>
        <div><span style={S.sumNum}>{INDUSTRIES.find(x=>x.id===data.meta.industry)?.id || "—"}</span><span style={S.sumLabel}>業別</span></div>
      </div>

      <div style={{ ...S.hintText, marginBottom: 10 }}>
        {persisted === true ? "🔒 持久儲存已啟用：系統較不會自動清除本機資料與照片。"
          : persisted === false ? "⚠ 持久儲存未獲准：iOS 久未開啟可能清除本機資料，完成查勘請匯出 JSON／ZIP 備份。"
          : "此瀏覽器不支援持久儲存申請，完成查勘請匯出備份。"}
      </div>
      <div style={S.exportGuide}>
        <b>對接方式：</b>下載 Markdown 後，在 Claude 對話貼上並說「用這份現場紀錄生成 COPE 報告」，技能會自動提取欄位，只補問缺漏，直接產出 .docx。JSON 檔則留作原始存檔與日後改版比對。
      </div>

      {/* 回填 JSON */}
      <div style={S.importBox}>
        <button style={S.importToggle} onClick={() => { setImportOpen(!importOpen); setImportMsg(null); }}>
          <span>↺ 掃 JSON 回填</span>
          <span style={S.importChevron}>{importOpen ? "▲" : "▼"}</span>
        </button>
        {importOpen && (
          <div style={S.importPanel}>
            <div style={S.importHint}>載入先前匯出的 JSON 存檔繼續編輯（適合再查勘比對舊案）。缺少的欄位會自動補齊。</div>
            <div style={S.importActions}>
              <input ref={fileRef} type="file" accept=".json,application/json" onChange={onFile} style={{ display: "none" }} />
              <button style={S.expBtn} onClick={() => fileRef.current && fileRef.current.click()}>📂 選擇 JSON 檔</button>
              <button style={S.expBtn} onClick={() => runImport(pasteText)}>↺ 回填貼上內容</button>
            </div>
            <textarea
              style={{ ...S.textarea, marginTop: 10, minHeight: 90, fontFamily: "ui-monospace,Menlo,monospace", fontSize: 12 }}
              placeholder="或直接把 JSON 內容貼到這裡…"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
            />
            {importMsg && (
              <div style={{ ...S.importMsg, color: importMsg.ok ? C.ok : C.accentSoft, borderColor: importMsg.ok ? C.ok : C.accentSoft }}>
                {importMsg.ok ? "✓ " : "✕ "}{importMsg.msg}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 核保風險摘要（HTML） */}
      <div style={S.riskBox}>
        <div style={S.riskBoxTitle}>📋 核保風險速覽摘要</div>
        <div style={S.riskBoxHint}>一頁式 HTML，整合結構明細、製程、消防、危險品供核保快速判斷。開啟後可用瀏覽器「列印 / 儲存成 PDF」分享。</div>
        <div style={S.riskBtns}>
          <button style={{...S.expBtn, ...S.riskBtnMain}} onClick={openRiskSummary}>🔍 開啟風險摘要（可列印/存PDF）</button>
          <button style={S.expBtn} onClick={()=>download(riskHtml,"html","text/html")}>⬇ 下載 HTML</button>
        </div>
      </div>

      {/* 現場照片匯出 */}
      <div style={S.photoExpBox}>
        <div style={S.photoExpTitle}>📷 現場照片（{photoCount} 張）</div>
        <div style={S.photoExpHint}>
          {photoCount > 0
            ? "圖文檔：照片依頁面分區嵌成單一 HTML，好傳好看。ZIP：文字＋照片原檔分開打包，畫質完整。"
            : "此標的尚未匯入照片。回到各分頁底部「現場照片」區匯入後，即可在此連照片一起匯出。"}
        </div>
        <div style={S.riskBtns}>
          <button style={{...S.expBtn, ...(photoCount?S.photoExpMain:{})}} disabled={!photoCount || busyExport==="html"} onClick={exportPhotoHtml}>
            {busyExport==="html" ? "產生中…" : "🖼 匯出圖文檔（HTML 嵌圖）"}
          </button>
          <button style={S.expBtn} disabled={busyExport==="zip"} onClick={exportZip}>
            {busyExport==="zip" ? "打包中…" : "🗜 匯出 ZIP（文字＋照片原檔）"}
          </button>
        </div>
      </div>

      <div style={S.exportBtns}>
        <button style={S.expBtn} onClick={()=>download(md,"md","text/markdown")}>⬇ 下載 Markdown</button>
        <button style={S.expBtn} onClick={()=>download(json,"json","application/json")}>⬇ 下載 JSON</button>
        <button style={S.expBtn} onClick={()=>copy(md,"md")}>{copied==="md"?"✓ 已複製":"⧉ 複製 Markdown"}</button>
        <button style={S.expBtn} onClick={()=>copy(json,"json")}>{copied==="json"?"✓ 已複製":"⧉ 複製 JSON"}</button>
      </div>

      <div style={S.tabRow}>
        <button style={{...S.tab, ...(exportView!=="json"?S.tabActive:{})}} onClick={()=>setExportView(exportView==="md"?null:"md")}>預覽 Markdown</button>
        <button style={{...S.tab, ...(exportView==="json"?S.tabActive:{})}} onClick={()=>setExportView(exportView==="json"?null:"json")}>預覽 JSON</button>
      </div>
      {exportView && (
        <pre style={S.preview}>{exportView==="json"?json:md}</pre>
      )}
    </Section>
  );
}

/* ===================== 資料轉換 ===================== */
function withMeta(data) {
  return {
    _schema: "hotai-cope-survey/v1",
    _generatedAt: new Date().toISOString(),
    _industryLabel: INDUSTRIES.find((x) => x.id === data.meta.industry)?.label || "",
    _coreQuestions: hasSchema(data.meta.industry)
      ? CORE_SCHEMA[data.meta.industry].map((item, i) => {
          const a = data.core[item.key];
          const v = a && typeof a === "object" ? (a.v || "") : (typeof a === "string" ? a : "");
          const sub = a && typeof a === "object" ? (a.sub || {}) : {};
          return { no: i + 17, key: item.key, q: item.q, type: item.type, v, sub };
        })
      : (CORE_QUESTIONS[data.meta.industry] || []).map((q, i) => ({
          no: i + 17, q,
          type: isYesNoQ(q, i) ? "yn" : "text",
          v: ansVal(data.core[i]),
          note: ansNote(data.core[i]),
        })),
    ...data,
  };
}

function line(label, val) { return val ? `- **${label}**：${val}\n` : ""; }
// 陣列轉頓號字串（空陣列回空字串）
function arr(a) { return Array.isArray(a) && a.length ? a.join("、") : ""; }
// 過濾空值後用「，」連接
function joinParts(parts) { return parts.filter((x) => x && String(x).trim()).join("，"); }
// 數字加千分位
function addComma(n) { const s = String(n).replace(/[^0-9.]/g, ""); if (!s) return n; const [i, dec] = s.split("."); return i.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (dec ? "." + dec : ""); }

function buildMarkdown(d) {
  const ind = INDUSTRIES.find((x) => x.id === d.meta.industry);
  const cq = CORE_QUESTIONS[d.meta.industry] || [];
  let m = `# COPE 現場查勘紀錄\n\n`;
  m += `> 由「COPE 現場查勘紀錄 APP」產出，對接 hotai-cope-report 技能。空白欄位表示現場未取得，請於報告生成時補問。\n\n`;

  m += `## 0. 起草資訊\n`;
  m += line("業別（問卷模板）", ind ? `${ind.label}（${ind.desc}）` : "未選");
  m += line("實際營業性質", d.meta.subType);
  m += line("有無舊報告", d.meta.hasOldReport);
  m += line("有無查勘筆記", d.meta.hasNotes);
  if (d.meta.subType) m += `\n> 撰寫報告時，營業性質與製程敘述請以「實際營業性質：${d.meta.subType}」為準，業別僅為問卷模板分類。\n`;
  m += `\n`;

  m += `## 1. 標的物識別\n`;
  const id = d.identity;
  m += line("被保險人名稱", id.insuredName);
  m += line("標的物地址", id.address);
  m += line("緯度／經度", id.latlng);
  m += line("查勘工程師", id.engineer);
  m += line("查勘日期", id.surveyDate);
  m += line("業務單位代號", id.bizUnit);
  m += line("覆核工程師", id.reviewer);
  m += line("核保人員", id.underwriter);
  m += line("費率代碼", id.rateCode);
  m += line("NAICS CODE", id.naics);
  m += line("地震險建築結構等級", id.eqGrade);
  m += `\n`;

  m += `## 1B. 建築物\n`;
  if (d.buildings.length === 0) m += `（未記錄）\n`;
  d.buildings.forEach((b, i) => {
    m += `### 棟 ${i + 1}${b.name ? `：${b.name}` : ""}${b.isMain ? "　【主要製程棟】" : ""}\n`;
    const fl = joinParts([b.floorsUp && `地上${b.floorsUp}層`, b.floorsDown && `地下${b.floorsDown}層`]);
    m += line("樓層數", fl || b.floors);
    if (b.totalArea) m += line("總樓地板面積", `${addComma(b.totalArea)} m²`);
    // 各樓層用途與面積
    const fu = floorList(b.floorsUp, b.floorsDown).filter((fk) => (b.floorUse || {})[fk] || (b.floorArea || {})[fk]);
    if (fu.length) m += line("各樓層", fu.map((fk) => {
      const use = (b.floorUse || {})[fk] || "";
      const area = (b.floorArea || {})[fk];
      return `${fk}:${joinParts([use, area && `${addComma(area)}m²`]) || "—"}`;
    }).join("、"));
    m += line("主結構", b.mainStruct);
    m += line("樓板", b.floorSlab);
    m += line("防火被覆", b.fireproof);
    m += line("外牆", b.wall);
    m += line("屋頂結構", b.roof);
    m += line("防火區劃", b.compartment);
    m += line("內部隔間材質", b.partition);
    m += line("防火時效", b.fireRating);
    if (b.sealH || b.sealV) m += line("防火填塞", joinParts([b.sealH && `水平:${b.sealH}`, b.sealV && `垂直:${b.sealV}`]));
    m += line("棟距(M)", b.distance);
    m += line("連通開口", b.opening);
    if (b.rooftop === "有") m += line("頂樓加蓋", joinParts(["有", b.rooftopMat, b.rooftopUse && `用途:${b.rooftopUse}`]));
    else if (b.rooftop) m += line("頂樓加蓋", b.rooftop);
    if (b.annex === "有") m += line("附著建築物", joinParts(["有", arr(b.annexType), b.annexUse && `用途:${b.annexUse}`, b.annexSep && `防火分隔:${b.annexSep}`]));
    else if (b.annex) m += line("附著建築物", b.annex);
  });
  m += line("其他補充", d.extra?.buildings);
  m += `\n`;

  const pe = d.personnel;
  m += `## 1C. 人員與安全管制\n`;
  m += line("員工", joinParts([pe.empCount && `${pe.empCount}人`, pe.shiftMode, pe.nightStaff === "有" ? `夜間有人${pe.nightCount ? `${pe.nightCount}人` : ""}` : (pe.nightStaff === "無" ? "夜間無人" : "")]));
  if (pe.guardType === "無") m += line("駐衛保全", "無");
  else if (pe.guardType) m += line("駐衛保全", joinParts([pe.guardType, pe.guardCount && `${pe.guardCount}人`, pe.guardShift && `班制:${pe.guardShift}`]));
  m += line("夜間巡邏", pe.patrol);
  if (pe.cctv === "有") m += line("CCTV", joinParts(["有", pe.cctvCount && `${pe.cctvCount}支`, pe.cctvDays && `保存${pe.cctvDays}天`, pe.cctvManned && `監控中心24h:${pe.cctvManned}`]));
  else if (pe.cctv) m += line("CCTV", pe.cctv);
  if (pe.eSecurity === "有") m += line("電子保全系統", joinParts(["有", pe.eSecurityVendor]));
  else if (pe.eSecurity) m += line("電子保全系統", pe.eSecurity);
  m += line("其他補充", d.extra?.personnel);
  m += `\n`;

  m += `## 2. 業別核心問卷${ind ? `（${ind.label}）` : ""}\n`;
  if (hasSchema(d.meta.industry)) {
    CORE_SCHEMA[d.meta.industry].forEach((item, i) => {
      const a = d.core[item.key];
      const v = a && typeof a === "object" ? a.v : (typeof a === "string" ? a : "");
      const sub = a && typeof a === "object" ? (a.sub || {}) : {};
      // 非 yn 直接輸入題
      if (item.type === "text" || item.type === "select" || item.type === "number") {
        if (v) m += `- **${i + 17}. ${item.q}**\n  ${item.type === "number" && item.unit ? v + item.unit : v}\n`;
        return;
      }
      if (item.type === "multi") {
        const txt = arr(v);
        if (txt) m += `- **${i + 17}. ${item.q}**\n  ${txt}\n`;
        return;
      }
      // yn 題
      if (!v) return;
      if (v === "有" && item.sub) {
        const parts = item.sub.map((sf) => {
          const sv = sub[sf.key];
          const txt = Array.isArray(sv) ? (sv.length ? sv.join("、") : "") : (sv || "");
          return txt ? `${sf.label}:${sf.unit ? txt + sf.unit : txt}` : "";
        }).filter(Boolean);
        m += `- **${i + 17}. ${item.q}**\n  有${parts.length ? `（${parts.join("，")}）` : ""}\n`;
      } else {
        m += `- **${i + 17}. ${item.q}**\n  ${v}\n`;
      }
    });
  } else {
    cq.forEach((q, i) => {
      const a = d.core[i];
      if (!ansFilled(a)) return;
      const v = ansVal(a), note = ansNote(a);
      let ansText;
      if (v) ansText = note ? `${v}——${note}` : v;
      else ansText = note;
      m += `- **${i + 17}. ${q}**\n  ${ansText}\n`;
    });
  }
  m += line("其他補充", d.extra?.core);
  m += `\n`;

  const g = d.storage;
  m += `## 貨物儲存\n`;
  (g.warehouses || []).forEach((wh, wi) => {
    const title = wh.name || `倉庫${wi + 1}`;
    m += `### ${title}${wh.location ? `（${wh.location}）` : ""}\n`;
    m += line("主要貨物", wh.materials);
    m += line("火載量等級", wh.fireLoad);
    m += line("包裝方式", arr(wh.packaging));
    (wh.racks || []).forEach((r, ri) => {
      if (!r.type && !r.height && !r.slots) return;
      const parts = [r.type, r.height && `高${r.height}M`, r.bolt && `螺栓固定:${r.bolt}`, r.guard && `防撞保護:${r.guard}`, r.damage && `撞擊痕跡:${r.damage}`];
      if (r.type === "AS-RS自動倉儲") {
        if (r.slots) parts.push(`${addComma(r.slots)}儲位`);
        if (r.inRack) parts.push(`in-rack撒水:${r.inRack}`);
      }
      m += line(`料架${ri + 1}`, joinParts(parts));
    });
    if (wh.dangerous === "有") m += line("危險品", joinParts([`有`, arr(wh.dangerType), wh.dangerQty && `儲量:${wh.dangerQty}`, wh.dangerZone, arr(wh.dangerProtect) && `防護:${arr(wh.dangerProtect)}`]));
    else if (wh.dangerous) m += line("危險品", wh.dangerous);
    if (wh.tempControl === "有") m += line("溫控儲存", joinParts([`有`, wh.tempType, wh.tempDegree && `${wh.tempDegree}℃`, wh.tempEmergency && `緊急電源:${wh.tempEmergency}`]));
    else if (wh.tempControl) m += line("溫控儲存", wh.tempControl);
  });
  // 堆高機（全廠共用）
  const forkParts = [];
  if (Number(g.elecForkCount) > 0) forkParts.push(joinParts([`電動堆高機${g.elecForkCount}台`, g.forkBattery, g.forkChargeTime, g.forkChargeDist, arr(g.forkChargeProtect) && `防護:${arr(g.forkChargeProtect)}`]));
  if (Number(g.dieselForkCount) > 0) {
    let dz = `柴油堆高機${g.dieselForkCount}台`;
    if (g.dieselSource) dz += `，${g.dieselSource}`;
    if (g.dieselSource === "廠內儲油") dz += joinParts(["", g.dieselCapacity && `儲量${g.dieselCapacity}L`, arr(g.dieselProtect) && `防護:${arr(g.dieselProtect)}`]);
    forkParts.push(dz);
  }
  if (forkParts.length || g.aisleClear) {
    m += `### 堆高機與走道（全廠共用）\n`;
    if (forkParts.length) m += line("堆高機", forkParts.join("；"));
    m += line("走道淨空", g.aisleClear);
  }
  m += line("其他補充", d.extra?.storage);
  m += `\n`;

  const u = d.utility;
  m += `## 公用設備及管理制度\n`;
  if (u.hotWork === "有") m += line("動火作業管制", joinParts([`有動火許可制度`, u.hotWorkSupervise, u.hotWorkQualified && `資格:${u.hotWorkQualified}`, u.hotWorkResidual && `餘火確認:${u.hotWorkResidual}`, u.hotWorkSchedule && `工期管理:${u.hotWorkSchedule}`, u.hotWorkNote]));
  else if (u.hotWork) m += line("動火作業管制", u.hotWork);
  m += line("電氣設備保養", joinParts([u.elecMaintain && `定期保養:${u.elecMaintain}`, u.elecFreq, u.elecIR && `紅外線掃描:${u.elecIR}`, u.contractKW && `契約容量:${u.contractKW}kW`, u.elecSpec]));
  (u.generators || []).forEach((gen, i) => {
    if (!gen.kw && !(gen.scope || []).length && !gen.test && !gen.tankCap) return;
    const parts = [gen.kw && `${gen.kw}kW`, arr(gen.scope) && `供電:${arr(gen.scope)}`, gen.test && `測試:${gen.test}`];
    if (gen.tankCap || gen.tankLoc || (gen.tankProtect || []).length) {
      parts.push(joinParts(["柴油槽", gen.tankCap && `${addComma(gen.tankCap)}L`, gen.tankLoc, arr(gen.tankProtect) && `防護:${arr(gen.tankProtect)}`]));
    }
    m += line(`緊急發電機${i + 1}`, joinParts(parts));
  });
  m += line("空調系統", joinParts([u.hvacType, u.hvacEmergency && `冰水主機緊急電源:${u.hvacEmergency}`, u.hvacNote]));
  m += line("公用管線", u.utilityLines);
  m += line("其他補充", d.extra?.utility);
  m += `\n`;

  const f = d.fire;
  m += `## 3. 消防系統\n`;
  m += line("A. 火警探測器", joinParts([arr(f.detectorType), f.detectorPanel && `受信總機:${f.detectorPanel}`, f.detectorManned && `24h監控:${f.detectorManned}`]));
  // 幫浦：組成技能格式
  (f.pumps || []).forEach((p, i) => {
    if (!p.kind && !p.hp && !p.head && !p.lpm) return;
    let spec = p.kind || "消防幫浦";
    if (p.drive) spec += `（${p.drive}）`;
    const nums = [];
    if (p.hp) nums.push(`${p.hp} HP`);
    if (p.head) nums.push(`揚程${p.head} M`);
    if (p.lpm) nums.push(`出水量${addComma(p.lpm)} LPM`);
    if (nums.length) spec += nums.join("，");
    if (p.jockey === "有") spec += `，附設輔助幫浦(Jockey${p.jockeyHp ? ` ${p.jockeyHp} HP` : ""})`;
    m += line(`消防幫浦${i + 1}`, spec);
  });
  if (f.sprinkler === "有") m += line("B. 自動撒水", joinParts([`有`, f.sprinklerCover && `覆蓋率${f.sprinklerCover}%`, f.sprinklerHead]));
  else if (f.sprinkler) m += line("B. 自動撒水", f.sprinkler);
  if (f.special === "有") m += line("C. 特殊滅火系統", joinParts([`有`, arr(f.specialType), f.specialArea && `區域:${f.specialArea}`]));
  else if (f.special) m += line("C. 特殊滅火系統", f.special);
  const ws = (f.waterSources || []).filter((w) => w.type || w.capacity);
  if (ws.length) {
    const parts = ws.map((w) => joinParts([w.type, w.capacity && `${addComma(w.capacity)}噸`]));
    const total = ws.reduce((sum, w) => sum + (Number(w.capacity) || 0), 0);
    m += line("消防水源", parts.join("；") + (total ? `（合計${addComma(total)}噸）` : ""));
  }
  m += line("D. 公設消防隊距離", f.brigadeDist && `${f.brigadeDist} km`);
  m += line("聯外道路", f.accessRoad);
  m += line("其他補充", d.extra?.fire);
  m += `\n`;

  m += `## 3. 外部曝露風險\n`;
  m += line("東面", d.exposure.east);
  m += line("西面", d.exposure.west);
  m += line("南面", d.exposure.south);
  m += line("北面", d.exposure.north);
  if (d.exposure.overall) m += line("整體外部曝露等級", GRADE_TEXT[d.exposure.overall] || d.exposure.overall);
  m += `\n`;

  m += `## 3. 天災風險 · 損失紀錄\n`;
  m += line("洪水", d.natural.flood);
  m += line("颱風", d.natural.typhoon);
  m += line("損失紀錄", d.loss);
  m += `\n`;

  m += `## 保險金額 (NTD)\n`;
  m += line("建築物及營業裝修", d.tsi.building);
  m += line("營業生財及機械設備", d.tsi.equipment);
  m += line("貨物", d.tsi.goods);
  m += line("其他項目", d.tsi.other);
  m += line("營業中斷險保額", d.tsi.bi);
  m += line("補償期間(月)", d.tsi.biPeriod);
  m += `\n`;

  m += `## 4. EML / PML 風險量化\n`;
  m += line("P. 最嚴重情境", d.eml.scenario);
  m += line("Q. 蔓延路徑", d.eml.spread);
  m += line("R. 防火區隔", d.eml.barrier);
  m += line("S. 自動撒水作用", d.eml.sprinklerEffect);
  m += line("T. 水損風險", d.eml.waterSensitive);
  const el = [];
  if (d.eml.emlBuilding) el.push(`建築物 ${d.eml.emlBuilding}%`);
  if (d.eml.emlEquip) el.push(`生財設備 ${d.eml.emlEquip}%`);
  if (d.eml.emlGoods) el.push(`貨物 ${d.eml.emlGoods}%`);
  if (el.length) m += line("EML 損失比例（現場判斷）", el.join("、"));
  m += line("PML 與 EML 差異說明", d.eml.pmlNote);
  m += `\n`;

  if (isManufacturing(d.meta.industry)) {
    m += `## 5. ESG 評估\n`;
    m += line("ISO 14001:2015", d.esg.iso14001);
    m += line("過去五年違規", d.esg.violation);
    m += line("工業汙水排放", d.esg.wastewater);
    m += line("雨水/化學溶液循環利用", d.esg.recycle);
    m += line("化學溶液洩漏應變演練", d.esg.spillDrill);
    m += line("工業廢氣排放", d.esg.airEmission);
    m += line("廢棄物管理程序", d.esg.wasteMgmt);
    m += line("契約容量超過5,000kW", d.esg.contractKW);
    m += line("再生能源裝置", d.esg.renewable);
    m += `\n`;
  }

  // 現場快速筆記（依主標籤分組；缺失、待問另列彙整）
  const notes = (d.notes || []).slice().sort((a, b) => a.createdAt - b.createdAt);
  if (notes.length) {
    m += `## 現場快速筆記\n`;
    const order = [...BASE_TAGS, ...(INDUSTRY_TAGS[d.meta.industry] || [])];
    const g = {};
    notes.forEach((n) => { const t = noteMainTag(n); (g[t] = g[t] || []).push(n); });
    [...order, ...Object.keys(g).filter((t) => !order.includes(t))].forEach((t) => {
      if (!g[t]) return;
      m += `### ${t}\n`;
      g[t].forEach((n) => { m += `- ${n.text}${(n.tags || []).length > 1 ? `（${n.tags.join("/")}）` : ""}\n`; });
    });
    const defects = notes.filter((n) => (n.tags || []).includes("缺失"));
    const asks = notes.filter((n) => (n.tags || []).includes("待問"));
    if (defects.length) { m += `### 現場缺失彙整（損防改善建議素材）\n`; defects.forEach((n) => { m += `- [${noteMainTag(n)}] ${n.text}\n`; }); }
    if (asks.length) { m += `### 待補問事項\n`; asks.forEach((n) => { m += `- [${noteMainTag(n)}] ${n.text}\n`; }); }
    m += `\n`;
  }
  return m;
}

// ── 風險摘要判斷引擎：依定版規則產生儀表燈號與紅旗 ──
// 回傳結構化物件供 HTML 產生器使用。純依現場已填資料判斷，未填則不妄下結論。
function buildRiskDigest(d) {
  const ind = INDUSTRIES.find((x) => x.id === d.meta.industry);
  const flags = []; // {level:'重大'|'注意', text, where}
  const addFlag = (level, text, where) => flags.push({ level, text, where });

  // ---- ② 四項儀表燈號 ----
  const f = d.fire || {};
  const detTypes = (f.detectorType || []).filter((t) => t !== "無");
  const detectorOn = detTypes.length > 0;
  const detectorNone = !detectorOn && (f.detectorType || []).includes("無");
  // 撒水
  let sprinklerLight = { v: "—", light: "gray" };
  if (f.sprinkler === "有") {
    const cover = Number(f.sprinklerCover) || 0;
    if (cover >= 90) sprinklerLight = { v: `有（覆蓋${f.sprinklerCover}%）`, light: "green" };
    else if (cover > 0) sprinklerLight = { v: `有（覆蓋${f.sprinklerCover}%）`, light: "yellow" };
    else sprinklerLight = { v: "有", light: "green" };
  } else if (f.sprinkler === "無") sprinklerLight = { v: "無", light: "red" };
  // 火警偵測
  const detectorLight = detectorOn ? { v: detTypes.join("、"), light: "green" } : (detectorNone ? { v: "無", light: "red" } : { v: "—", light: "gray" });
  // 建築結構（優先看主製程棟，取最差；未標主棟則看全部）
  let structLight = { v: "—", light: "gray" };
  const bs = d.buildings || [];
  if (bs.length) {
    // 結構嚴重度：紅=2、綠=1、未填=0
    const rate = (b) => {
      const s = b.mainStruct || "";
      if (s === "鐵皮結構" || (s === "SC鋼骨" && b.fireproof === "無")) return { sev: 2, light: "red" };
      if (s) return { sev: 1, light: "green" };
      return { sev: 0, light: "gray" };
    };
    const mains = bs.filter((b) => b.isMain);
    const pool = mains.length ? mains : bs; // 有標主棟只看主棟，否則看全部
    // 取最差（sev 最大）
    let worst = null, worstB = null;
    pool.forEach((b) => { const r = rate(b); if (!worst || r.sev > worst.sev) { worst = r; worstB = b; } });
    if (worst && worst.sev > 0) {
      const label = (worstB.mainStruct || "") + (worstB.fireproof === "無" && worstB.mainStruct === "SC鋼骨" ? "（無被覆）" : "");
      const tag = mains.length ? "主製程棟" : "";
      structLight = { v: label + (pool.length > 1 ? `（${tag || "最差"}）` : ""), light: worst.light };
    }
  }
  // 外部曝露（依外部曝露頁 overall）
  const expMap = { A: "green", B: "yellow", C: "red", D: "red" };
  const expV = (d.exposure && d.exposure.overall) || "";
  const exposureLight = { v: expV ? (GRADE_TEXT[expV] || expV) : "—", light: expMap[expV] || "gray" };

  const gauges = [
    { label: "自動撒水", ...sprinklerLight },
    { label: "火警偵測", ...detectorLight },
    { label: "建築結構", ...structLight },
    { label: "外部曝露", ...exposureLight },
  ];

  // ---- ③ 紅旗清單 ----
  // 結構類（逐棟）
  bs.forEach((b, i) => {
    const w = `建築·棟${i + 1}${b.name ? `(${b.name})` : ""}`;
    if (b.mainStruct === "鐵皮結構") addFlag("重大", "主結構為鐵皮", w);
    if (b.mainStruct === "SC鋼骨" && b.fireproof === "無") addFlag("重大", "鋼骨結構無防火被覆", w);
    if (b.partition === "金屬夾心板(EPS/PU)") addFlag("重大", "內部隔間為EPS/PU可燃夾心板", w);
    if (b.partition === "木作/可燃隔間") addFlag("注意", "內部隔間為木作/可燃材質", w);
    if (b.compartment === "無") addFlag("重大", "無防火區劃", w);
    if (b.rooftop === "有" && (b.rooftopMat === "鐵皮" || b.rooftopMat === "夾心板")) addFlag("注意", `頂樓加蓋為${b.rooftopMat}`, w);
    if (b.annex === "有" && b.annexSep === "無") addFlag("注意", "附著建築物與主建物無防火分隔", w);
  });
  // 儲存類（逐倉庫）
  (d.storage?.warehouses || []).forEach((wh, wi) => {
    const w = `儲存·${wh.name || `倉庫${wi + 1}`}`;
    (wh.racks || []).forEach((r, ri) => {
      if (r.damage === "明顯變形") addFlag("重大", `料架${ri + 1}明顯變形`, w);
      if (r.type && r.guard === "無") addFlag("注意", `料架${ri + 1}無立柱防撞保護`, w);
    });
    if (wh.dangerous === "有" && wh.dangerZone === "混放") addFlag("重大", "危險品混放未分區", w);
    if (wh.dangerous === "有" && !(wh.dangerProtect || []).length) addFlag("注意", "危險品未記錄防護措施", w);
  });
  // 堆高機（全廠）
  if (d.storage?.forkChargeTime === "過夜充電(無人看管)") addFlag("重大", "電動堆高機過夜無人看管充電", "儲存·堆高機");
  // 消防類
  if (f.sprinkler === "無") addFlag("重大", "無自動撒水系統", "消防");
  if (detectorNone) addFlag("重大", "無火警自動偵測", "消防");
  const waterTotal = (f.waterSources || []).reduce((s, x) => s + (Number(x.capacity) || 0), 0);
  if ((f.waterSources || []).length && waterTotal === 0) addFlag("注意", "消防水源未記錄容量", "消防");
  // 製程類（schema 業別）
  if (hasSchema(d.meta.industry)) {
    CORE_SCHEMA[d.meta.industry].forEach((item) => {
      const a = d.core[item.key];
      if (!a || typeof a !== "object" || a.v !== "有") return;
      const sub = a.sub || {};
      if ((item.key === "hotwork" || item.key === "furnace" || item.key === "dryer") && sub.protect === "無") addFlag("重大", `${item.q}無過溫保護`, "製程");
      if (item.key === "hotoil" && sub.protect === "無") addFlag("重大", "熱媒油系統無過溫保護", "製程");
      if (item.key === "boiler" && sub.detect === "無" && sub.fuel !== "電力加熱") addFlag("注意", "鍋爐無瓦斯洩漏偵測", "製程");
      if ((item.key === "flammable" || item.key === "solvent" || item.key === "ipa") && sub.detect === "無") addFlag("注意", `${item.q}無洩漏偵測`, "製程");
      if (item.key === "specgas" && sub.signal === "無") addFlag("注意", "特殊氣體偵測訊號未接中控", "製程");
    });
  }

  // ---- ⑤ 保護系統摘要 ----
  const protection = {
    pumps: (f.pumps || []).filter((p) => p.kind || p.hp).map((p) => {
      let s = p.kind || "幫浦";
      if (p.hp) s += ` ${p.hp}HP`;
      if (p.lpm) s += `/${addComma(p.lpm)}LPM`;
      return s;
    }),
    water: waterTotal ? `合計${addComma(waterTotal)}噸` : "",
    sprinkler: sprinklerLight.v,
    detector: detectorOn ? detTypes.join("、") : (detectorNone ? "無" : "未填"),
    special: f.special === "有" ? (f.specialType || []).join("、") : "無",
    brigade: f.brigadeDist ? `${f.brigadeDist} km` : "",
  };

  // ---- ⑥ 標的量體 ----
  const totalFloors = bs.map((b) => joinParts([b.floorsUp && `地上${b.floorsUp}`, b.floorsDown && `地下${b.floorsDown}`])).filter(Boolean);
  const volume = {
    buildingCount: bs.length,
    floors: totalFloors,
    warehouseCount: (d.storage?.warehouses || []).length,
    warehouseNames: (d.storage?.warehouses || []).map((w, i) => w.name || `倉庫${i + 1}`),
    hasDanger: (d.storage?.warehouses || []).some((w) => w.dangerous === "有"),
    generators: (d.utility?.generators || []).length,
  };

  // ---- ⑦ 待確認（關鍵欄位空白）----
  const todo = [];
  if (!bs.length) todo.push("尚未記錄任何建築物");
  if (!(d.storage?.warehouses || []).length) todo.push("尚未記錄任何倉庫");
  if (!f.sprinkler) todo.push("自動撒水未填");
  if (!detectorOn && !detectorNone) todo.push("火警偵測未填");
  if (!(f.pumps || []).length) todo.push("消防幫浦未記錄");
  if (!(f.waterSources || []).length) todo.push("消防水源未記錄");
  if (!expV) todo.push("外部曝露綜合判定未填");
  if (!d.meta.subType) todo.push("實際營業性質未填");
  (d.notes || []).filter((n) => (n.tags || []).includes("待問")).forEach((n) => todo.push(`【現場待問】${n.text}`));

  return {
    meta: {
      insured: d.identity?.insuredName || "",
      subType: d.meta.subType || "",
      industry: ind ? ind.label : "",
      address: d.identity?.address || "",
      date: d.identity?.surveyDate || "",
      engineer: d.identity?.engineer || "",
    },
    gauges,
    flags: {
      major: flags.filter((x) => x.level === "重大"),
      minor: flags.filter((x) => x.level === "注意"),
    },
    protection,
    volume,
    todo,
  };
}

// ── HTML 風險摘要產生器：把 buildRiskDigest 結果組成一頁式可列印 HTML ──
function buildRiskHTML(d) {
  const r = buildRiskDigest(d);
  const f = d.fire || {};
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lightColor = { green: "#1a7f37", yellow: "#B7791F", red: "#C00000", gray: "#8a94a6" };
  const lightBg = { green: "#e6f4ea", yellow: "#fdf3e0", red: "#fde8e8", gray: "#eef0f3" };
  const lightText = { green: "正常", yellow: "注意", red: "風險", gray: "未填" };

  const flagItem = (x, color) => `<li><span class="flag-dot" style="background:${color}"></span><span class="flag-text">${esc(x.text)}</span><span class="flag-where">${esc(x.where)}</span></li>`;
  const majorList = r.flags.major.length ? `<ul class="flag-list">${r.flags.major.map((x) => flagItem(x, "#C00000")).join("")}</ul>` : `<p class="none">無重大紅旗項目</p>`;
  const minorList = r.flags.minor.length ? `<ul class="flag-list">${r.flags.minor.map((x) => flagItem(x, "#B7791F")).join("")}</ul>` : `<p class="none">無注意項目</p>`;

  // COPE 四要素
  const b0 = (d.buildings || []).find((b) => b.isMain) || (d.buildings || [])[0] || {};
  const copeC = [b0.mainStruct, b0.fireproof === "無" ? "無防火被覆" : (b0.fireproof === "有" ? "有防火被覆" : ""), b0.wall, b0.roof].filter(Boolean).join("、") || "—";
  const copeO = [r.meta.subType, r.meta.industry].filter(Boolean).join("／") || "—";
  const copeP = [r.protection.sprinkler !== "—" ? `撒水:${r.protection.sprinkler}` : "", `偵測:${r.protection.detector}`, r.protection.special !== "無" ? `特殊滅火:${r.protection.special}` : ""].filter(Boolean).join("、") || "—";
  // E 曝露：綜合判定 + 有填的方位逐一列出
  const exp = d.exposure || {};
  const dirMap = [["east", "東"], ["west", "西"], ["south", "南"], ["north", "北"]];
  const dirLines = dirMap.filter(([k]) => exp[k] && String(exp[k]).trim())
    .map(([k, label]) => `<div class="exp-dir"><span class="exp-dir-k">${label}</span>${esc(exp[k])}</div>`).join("");
  const expOverall = exp.overall ? `綜合判定：${exp.overall}` : "";
  const copeE = joinParts([expOverall]) || "—";
  const copeEHtml = `${copeE !== "—" ? `<div class="cope-v">${esc(copeE)}</div>` : ""}${dirLines || (copeE === "—" ? '<div class="cope-v">—</div>' : "")}`;

  const copeGrid = `
    <div class="cope-grid">
      <div class="cope-cell"><div class="cope-k">C 建築 Construction</div><div class="cope-v">${esc(copeC)}</div></div>
      <div class="cope-cell"><div class="cope-k">O 使用 Occupancy</div><div class="cope-v">${esc(copeO)}</div></div>
      <div class="cope-cell"><div class="cope-k">P 防護 Protection</div><div class="cope-v">${esc(copeP)}</div></div>
      <div class="cope-cell cope-e"><div class="cope-k">E 曝露 Exposure</div>${copeEHtml}</div>
    </div>`;

  // 保護系統
  const p = r.protection;
  const protRows = [
    ["消防幫浦", p.pumps.length ? p.pumps.join("；") : "—"],
    ["消防水源", p.water || "—"],
    ["自動撒水", p.sprinkler],
    ["火警偵測", p.detector],
    ["特殊滅火", p.special],
    ["公設消防隊距離", p.brigade || "—"],
  ].map(([k, v]) => `<tr><td class="pk">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("");

  // 各棟建築明細（報價用）——逐棟完整結構 + 各樓層用途面積 + 頂樓/附著
  const buildingBlocks = (d.buildings || []).map((b, i) => {
    const floors = floorList(b.floorsUp, b.floorsDown);
    const floorRows = floors.map((fk) => {
      const use = (b.floorUse || {})[fk] || "—";
      const area = (b.floorArea || {})[fk];
      return `<tr><td class="fk">${esc(fk)}</td><td>${esc(use)}</td><td class="fa">${area ? esc(addComma(area)) + " m²" : "—"}</td></tr>`;
    }).join("");
    const floorTable = floors.length ? `<table class="floor-tbl"><thead><tr><th>樓層</th><th>使用狀況</th><th>面積</th></tr></thead><tbody>${floorRows}</tbody></table>` : "";
    const structRows = [
      ["主結構", b.mainStruct], ["樓板", b.floorSlab], ["防火被覆", b.fireproof],
      ["外牆", b.wall], ["屋頂結構", b.roof], ["防火區劃", b.compartment],
      ["內部隔間", b.partition], ["防火時效", b.fireRating],
      ["防火填塞", joinParts([b.sealH && `水平:${b.sealH}`, b.sealV && `垂直:${b.sealV}`])],
      ["棟距", b.distance ? `${b.distance} M` : ""],
    ].filter(([, val]) => val).map(([k, val]) => `<div class="st-item"><span class="st-k">${esc(k)}</span><span class="st-v">${esc(val)}</span></div>`).join("");
    const extras = [];
    if (b.rooftop === "有") extras.push(`頂樓加蓋：${joinParts([b.rooftopMat, b.rooftopUse && `用途:${b.rooftopUse}`])}`);
    if (b.annex === "有") extras.push(`附著建築：${joinParts([arr(b.annexType), b.annexUse && `用途:${b.annexUse}`, b.annexSep && `防火分隔:${b.annexSep}`])}`);
    const extraHtml = extras.length ? `<div class="bd-extra">${extras.map((e) => esc(e)).join("<br>")}</div>` : "";
    const fl = joinParts([b.floorsUp && `地上${b.floorsUp}層`, b.floorsDown && `地下${b.floorsDown}層`]);
    return `
      <div class="bd-card">
        <div class="bd-head">
          <span class="bd-name">${esc(b.name || `棟 ${i + 1}`)}</span>
          ${b.isMain ? '<span class="bd-main">主製程棟</span>' : ""}
          <span class="bd-floors">${esc(fl)}${b.totalArea ? ` · ${esc(addComma(b.totalArea))} m²` : ""}</span>
        </div>
        <div class="st-grid">${structRows}</div>
        ${extraHtml}
        ${floorTable}
      </div>`;
  }).join("");
  const buildingSection = (d.buildings || []).length
    ? `<h2>各棟建築明細（報價用）</h2>${buildingBlocks}`
    : "";

  // ── 製程風險說明：原料/產品敘述 + 業別核心答「有」的高風險製程項 ──
  let processSection = "";
  if (hasSchema(d.meta.industry)) {
    // 原料/產品（抓 material/nature/product/business 等描述性首題）
    const descKeys = ["material", "nature", "product", "business", "goods"];
    const descItems = CORE_SCHEMA[d.meta.industry].filter((it) => descKeys.includes(it.key));
    const descHtml = descItems.map((it) => {
      const a = d.core[it.key];
      const v = a && typeof a === "object" ? a.v : (typeof a === "string" ? a : "");
      const txt = Array.isArray(v) ? v.join("、") : (v || "");
      return txt ? `<div class="pd-row"><span class="pd-k">${esc(it.q)}</span><span class="pd-v">${esc(txt)}</span></div>` : "";
    }).filter(Boolean).join("");
    const descBox = descHtml ? `<div class="pd-box">${descHtml}</div>` : "";

    const items = CORE_SCHEMA[d.meta.industry].map((item) => {
      const a = d.core[item.key];
      if (!a || typeof a !== "object" || a.v !== "有" || !item.sub) return null;
      const sub = a.sub || {};
      const parts = item.sub.map((sf) => {
        const sv = sub[sf.key];
        const txt = Array.isArray(sv) ? (sv.length ? sv.join("、") : "") : (sv || "");
        if (!txt) return "";
        const isRisk = (txt === "無") && /偵測|保護|遮斷|滅火|洩爆|訊號|防溢|接地/.test(sf.label);
        const disp = sf.unit ? txt + sf.unit : txt;
        return `<span class="pr-sub${isRisk ? " pr-risk" : ""}">${esc(sf.label)}:${esc(disp)}</span>`;
      }).filter(Boolean);
      return `<div class="pr-item"><div class="pr-q">${esc(item.q)}</div><div class="pr-subs">${parts.join("")}</div></div>`;
    }).filter(Boolean);
    const riskBox = items.length ? `<div class="pr-box">${items.join("")}</div>` : "";
    if (descBox || riskBox) processSection = `<h2>製程與原料產品說明</h2>${descBox}${riskBox}`;
  }

  // ── 消防系統明細 ──
  const fireHtml = (() => {
    const detOn = (f.detectorType || []).length > 0;
    const rows = [];
    // 火警偵測
    if (detOn || f.detectorPanel) {
      rows.push(["火警偵測", joinParts([arr(f.detectorType), f.detectorPanel && `受信總機:${f.detectorPanel}`, f.detectorManned && `24h監控:${f.detectorManned}`])]);
    }
    // 自動撒水（型式＋覆蓋率）
    if (f.sprinkler) {
      const sp = f.sprinkler === "有" ? joinParts(["有", f.sprinklerHead, f.sprinklerCover && `覆蓋率${f.sprinklerCover}%`]) : f.sprinkler;
      rows.push(["自動撒水", sp]);
    }
    // 特殊滅火（型式＋保護區域）
    if (f.special) {
      const spc = f.special === "有" ? joinParts(["有", arr(f.specialType), f.specialArea && `保護區域:${f.specialArea}`]) : f.special;
      rows.push(["特殊滅火", spc]);
    }
    const baseRows = rows.map(([k, val]) => `<tr><td class="pk">${esc(k)}</td><td>${esc(val)}</td></tr>`).join("");
    // 幫浦逐台
    const pumpRows = (f.pumps || []).filter((p) => p.kind || p.hp).map((p, i) => {
      let spec = p.kind || "幫浦";
      if (p.drive) spec += `（${p.drive}）`;
      const nums = [p.hp && `${p.hp}HP`, p.head && `揚程${p.head}M`, p.lpm && `出水${addComma(p.lpm)}LPM`].filter(Boolean);
      if (nums.length) spec += " " + nums.join("／");
      if (p.jockey === "有") spec += `＋Jockey${p.jockeyHp ? `(${p.jockeyHp}HP)` : ""}`;
      return `<tr><td class="pk">消防幫浦${i + 1}</td><td>${esc(spec)}</td></tr>`;
    }).join("");
    // 水源逐個
    const ws = (f.waterSources || []).filter((w) => w.type || w.capacity);
    const waterTot = ws.reduce((s, w) => s + (Number(w.capacity) || 0), 0);
    const waterRow = ws.length ? `<tr><td class="pk">消防水源</td><td>${esc(ws.map((w) => joinParts([w.type, w.capacity && `${addComma(w.capacity)}噸`])).join("；"))}${waterTot ? `（合計${addComma(waterTot)}噸）` : ""}</td></tr>` : "";
    const brigadeRow = f.brigadeDist ? `<tr><td class="pk">公設消防隊距離</td><td>${esc(f.brigadeDist)} km</td></tr>` : "";
    const all = baseRows + pumpRows + waterRow + brigadeRow;
    return all ? `<h2>消防系統明細</h2><table>${all}</table>` : "";
  })();

  // ── 貨物儲存說明（逐倉庫：貨物/火載量/包裝/料架/冷凍冷藏）──
  const storageHtml = (() => {
    const whs = d.storage?.warehouses || [];
    if (!whs.length) return "";
    const fireLoadTag = (fl) => {
      if (!fl) return "";
      const high = fl.startsWith("高"), low = fl.startsWith("低");
      const color = high ? "#C00000" : (low ? "#1a7f37" : "#B7791F");
      const bg = high ? "#fde8e8" : (low ? "#e6f4ea" : "#fdf3e0");
      return `<span class="fl-tag" style="color:${color};background:${bg}">火載量 ${esc(fl)}</span>`;
    };
    const cards = whs.map((wh, wi) => {
      const rackTxt = (wh.racks || []).filter((r) => r.type).map((r) => joinParts([r.type, r.height && `${r.height}M`, r.type === "AS-RS自動倉儲" && r.slots && `${addComma(r.slots)}儲位`])).join("；");
      const tempTxt = wh.tempControl === "有" ? joinParts([wh.tempType, wh.tempDegree && `${wh.tempDegree}℃`, wh.tempEmergency && `緊急電源:${wh.tempEmergency}`]) : "";
      const rows = [
        ["主要貨物", wh.materials],
        ["包裝方式", arr(wh.packaging)],
        ["料架", rackTxt],
        ["冷凍/冷藏", tempTxt],
      ].filter(([, v]) => v).map(([k, v]) => `<tr><td class="pk">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("");
      return `
        <div class="sto-card">
          <div class="sto-head">
            <span class="sto-name">${esc(wh.name || `倉庫${wi + 1}`)}</span>
            ${wh.location ? `<span class="sto-loc">${esc(wh.location)}</span>` : ""}
            ${fireLoadTag(wh.fireLoad)}
            ${wh.tempControl === "有" ? '<span class="sto-cold">❄ 溫控倉</span>' : ""}
          </div>
          <table>${rows}</table>
        </div>`;
    }).join("");
    return `<h2>貨物儲存說明</h2>${cards}`;
  })();

  // ── 危險物品明細（逐倉庫：位置/種類/量體/分區/防護）──
  const dangerHtml = (() => {
    const whs = (d.storage?.warehouses || []).filter((wh) => wh.dangerous === "有");
    if (!whs.length) return "";
    const cards = whs.map((wh) => {
      const noProtect = !(wh.dangerProtect || []).length;
      const mixed = wh.dangerZone === "混放";
      const rows = [
        ["位置", joinParts([wh.name, wh.location])],
        ["種類", arr(wh.dangerType)],
        ["儲量", wh.dangerQty],
        ["分區", wh.dangerZone],
        ["防護", (wh.dangerProtect || []).length ? arr(wh.dangerProtect) : "未記錄"],
      ].filter(([, val]) => val).map(([k, val]) => {
        const risk = (k === "分區" && mixed) || (k === "防護" && noProtect);
        return `<tr><td class="pk">${esc(k)}</td><td class="${risk ? "dg-risk" : ""}">${esc(val)}</td></tr>`;
      }).join("");
      return `<table class="dg-tbl">${rows}</table>`;
    }).join("");
    return `<h2>危險物品明細</h2>${cards}`;
  })();

  // 現場缺失（快速筆記標「缺失」）
  const defects = (d.notes || []).filter((n) => (n.tags || []).includes("缺失"));
  const defectSection = defects.length
    ? `<h2>📝 現場缺失紀錄（${defects.length}）</h2><div class="flag-box major-box"><ul class="flag-list">${defects.map((n) => `<li><span class="flag-dot" style="background:#C00000"></span><span class="flag-text">${esc(n.text)}</span><span class="flag-where">${esc(noteMainTag(n))}</span></li>`).join("")}</ul></div>`
    : "";

  const todoList = r.todo.length ? `<ul class="todo">${r.todo.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : `<p class="none">關鍵欄位已大致填齊</p>`;

  const m = r.meta;
  const genTime = new Date().toLocaleString("zh-TW", { hour12: false });

  return `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>風險摘要 - ${esc(m.insured || "查勘標的")}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, "PingFang TC", "Microsoft JhengHei", sans-serif; background: #f4f5f7; color: #1a2230; line-height: 1.5; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .wrap { max-width: 820px; margin: 0 auto; padding: 20px 16px 40px; }
  .hd { border-bottom: 3px solid #C00000; padding-bottom: 12px; margin-bottom: 18px; }
  .hd h1 { margin: 0 0 4px; font-size: 20px; }
  .hd .sub { font-size: 13px; color: #556; }
  .hd .red { color: #C00000; font-weight: 700; }
  .meta-row { display: flex; flex-wrap: wrap; gap: 4px 18px; font-size: 12.5px; color: #445; margin-top: 8px; }
  .meta-row b { color: #1a2230; }
  h2 { font-size: 14px; margin: 24px 0 10px; padding-left: 9px; border-left: 4px solid #C00000; }
  .gauges { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .gauge { border: 1.5px solid; border-radius: 10px; padding: 12px 10px; text-align: center; }
  .gauge-label { font-size: 12px; color: #667; font-weight: 700; margin-bottom: 6px; }
  .gauge-value { font-size: 14px; font-weight: 800; margin-bottom: 8px; min-height: 20px; }
  .gauge-tag { display: inline-block; color: #fff; font-size: 10.5px; font-weight: 700; padding: 2px 9px; border-radius: 20px; }
  .flag-box { border-radius: 10px; padding: 4px 0; }
  .flag-list { list-style: none; margin: 0; padding: 0; }
  .flag-list li { display: flex; align-items: center; gap: 9px; padding: 9px 12px; border-bottom: 1px solid #eceef1; font-size: 13.5px; }
  .flag-list li:last-child { border-bottom: 0; }
  .flag-dot { flex: 0 0 auto; width: 9px; height: 9px; border-radius: 50%; }
  .flag-text { flex: 1; font-weight: 600; }
  .flag-where { flex: 0 0 auto; font-size: 11px; color: #889; background: #f0f1f4; padding: 2px 8px; border-radius: 5px; }
  .major-box { background: #fff5f5; border: 1px solid #f3caca; }
  .minor-box { background: #fffaf0; border: 1px solid #f0e0c0; }
  .none { color: #8a94a6; font-size: 13px; padding: 10px 12px; margin: 0; }
  .cope-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
  .cope-cell { background: #fff; border: 1px solid #e3e6ea; border-radius: 9px; padding: 11px 13px; }
  .cope-k { font-size: 11.5px; font-weight: 800; color: #C00000; margin-bottom: 5px; }
  .cope-v { font-size: 13px; }
  .cope-e .exp-dir { font-size: 12.5px; margin-top: 5px; padding-left: 2px; }
  .exp-dir-k { display: inline-block; min-width: 20px; font-weight: 800; color: #445; background: #f0f1f4; border-radius: 4px; text-align: center; margin-right: 6px; padding: 0 4px; }
  table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #e3e6ea; border-radius: 9px; overflow: hidden; }
  td { padding: 9px 12px; font-size: 13px; border-bottom: 1px solid #eceef1; }
  tr:last-child td { border-bottom: 0; }
  .pk { font-weight: 700; color: #556; width: 38%; background: #fafbfc; }
  .bd-card { background: #fff; border: 1px solid #e3e6ea; border-radius: 10px; padding: 13px 14px; margin-bottom: 12px; }
  .bd-head { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; margin-bottom: 10px; padding-bottom: 9px; border-bottom: 1.5px solid #f0f1f4; }
  .bd-name { font-size: 14.5px; font-weight: 800; }
  .bd-main { font-size: 10.5px; font-weight: 700; color: #fff; background: #C00000; padding: 2px 8px; border-radius: 20px; }
  .bd-floors { font-size: 12px; color: #667; margin-left: auto; font-weight: 600; }
  .st-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px 12px; margin-bottom: 8px; }
  .st-item { display: flex; flex-direction: column; gap: 1px; }
  .st-k { font-size: 10.5px; color: #889; font-weight: 600; }
  .st-v { font-size: 12.5px; font-weight: 700; }
  .bd-extra { font-size: 12px; color: #7a5a00; background: #fffaf0; border-radius: 7px; padding: 7px 10px; margin-bottom: 8px; }
  .floor-tbl { width: 100%; border-collapse: collapse; margin-top: 4px; }
  .floor-tbl th { font-size: 11px; color: #889; text-align: left; padding: 5px 8px; background: #fafbfc; border-bottom: 1px solid #eceef1; }
  .floor-tbl td { font-size: 12.5px; padding: 6px 8px; border-bottom: 1px solid #f2f3f5; }
  .floor-tbl .fk { font-weight: 800; color: #C00000; width: 50px; }
  .floor-tbl .fa { text-align: right; font-variant-numeric: tabular-nums; width: 90px; }
  .todo { margin: 0; padding-left: 22px; }
  .pd-box { display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; background: #fff; border: 1px solid #e3e6ea; border-radius: 9px; padding: 11px 13px; }
  .pd-row { display: flex; gap: 10px; font-size: 13px; }
  .pd-k { flex: 0 0 auto; font-weight: 800; color: #C00000; min-width: 120px; }
  .pd-v { flex: 1; }
  .sto-card { background: #fff; border: 1px solid #e3e6ea; border-radius: 10px; padding: 11px 13px; margin-bottom: 11px; }
  .sto-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; padding-bottom: 8px; border-bottom: 1.5px solid #f0f1f4; }
  .sto-name { font-size: 14px; font-weight: 800; }
  .sto-loc { font-size: 11.5px; color: #667; background: #f0f1f4; padding: 2px 8px; border-radius: 5px; }
  .fl-tag { font-size: 11px; font-weight: 700; padding: 2px 9px; border-radius: 20px; }
  .sto-cold { font-size: 11px; font-weight: 700; color: #0d6c9e; background: #e3f2fb; padding: 2px 9px; border-radius: 20px; }
  .pr-box { display: flex; flex-direction: column; gap: 9px; }  .pr-item { background: #fff; border: 1px solid #e3e6ea; border-radius: 9px; padding: 10px 13px; }
  .pr-q { font-size: 13px; font-weight: 800; margin-bottom: 7px; }
  .pr-subs { display: flex; flex-wrap: wrap; gap: 6px; }
  .pr-sub { font-size: 12px; background: #f0f2f5; border-radius: 6px; padding: 3px 9px; color: #445; }
  .pr-risk { background: #fde8e8; color: #C00000; font-weight: 700; }
  .dg-tbl { margin-bottom: 12px; }
  .dg-risk { color: #C00000; font-weight: 700; }  .todo li { font-size: 13px; padding: 3px 0; color: #7a5a00; }
  .ft { margin-top: 28px; padding-top: 12px; border-top: 1px solid #dde; font-size: 11px; color: #99a; text-align: center; }
  @media print { body { background: #fff; } .wrap { max-width: 100%; } h2 { break-after: avoid; } .gauge, .flag-list li, .cope-cell, tr { break-inside: avoid; } }
  @media (max-width: 560px) { .gauges { grid-template-columns: repeat(2, 1fr); } .cope-grid { grid-template-columns: 1fr; } }
</style></head>
<body><div class="wrap">
  <div class="hd">
    <h1>COPE 風險摘要 <span class="red">· 核保速覽</span></h1>
    <div class="sub">${esc(m.insured || "（未填被保險人）")}</div>
    <div class="meta-row">
      <span><b>實際營業性質：</b>${esc(m.subType || "—")}</span>
      <span><b>問卷模板：</b>${esc(m.industry || "—")}</span>
    </div>
    <div class="meta-row">
      <span><b>地址：</b>${esc(m.address || "—")}</span>
      <span><b>查勘日期：</b>${esc(m.date || "—")}</span>
      <span><b>工程師：</b>${esc(m.engineer || "—")}</span>
    </div>
  </div>

  <h2>COPE 風險總覽</h2>
  ${copeGrid}

  <h2>🔴 重大風險警示（${r.flags.major.length}）</h2>
  <div class="flag-box major-box">${majorList}</div>

  <h2>🟠 注意事項（${r.flags.minor.length}）</h2>
  <div class="flag-box minor-box">${minorList}</div>

  ${defectSection}

  ${buildingSection}

  ${processSection}

  ${fireHtml}

  ${storageHtml}

  ${dangerHtml}

  <h2>待確認事項</h2>
  ${todoList}

  <div class="ft">本摘要由 COPE 現場查勘 APP 依現場已填資料自動產生 · ${esc(genTime)}<br>紅黃綠燈為系統依規則初判，實際核保判斷仍應參閱完整查勘報告</div>
</div></body></html>`;
}

function countFilled(d) {
  let filled = 0;
  const walk = (o) => {
    Object.values(o).forEach((v) => {
      if (v && typeof v === "object") walk(v);
      else if (typeof v === "string" && v.trim()) filled++;
    });
  };
  walk({ identity: d.identity, personnel: d.personnel, utility: d.utility, storage: d.storage, fire: d.fire, exposure: d.exposure, natural: d.natural, loss: d.loss, tsi: d.tsi, eml: d.eml, esg: d.esg, extra: d.extra || {} });
  filled += Object.values(d.core).filter((v) => ansFilled(v)).length;
  d.buildings.forEach((b) => Object.values(b).forEach((v) => {
    if (Array.isArray(v)) { if (v.length) filled++; }
    else if (typeof v === "string" && v.trim()) filled++;
  }));
  return { filled };
}

/* ===================== 共用元件 ===================== */
function Section({ title, hint, children }) {
  return (
    <div style={S.section}>
      <h2 style={S.sectionTitle}>{title}</h2>
      {hint && <div style={S.sectionHint}>{hint}</div>}
      <div>{children}</div>
    </div>
  );
}
function Field({ label, children }) {
  return (<div style={S.field}><label style={S.label}>{label}</label>{children}</div>);
}
// ══════════ 快速筆記元件 ══════════
const tagStyle = (t, on) => on ? (t === "缺失" ? S.tagChipRisk : t === "待問" ? S.tagChipAsk : S.tagChipOn) : {};

// 底部筆記面板：點標籤 → 打字/口述 → 儲存（可連續記）
function NotePanel({ allTags, pageLabel, onClose, onSave, onAddTag }) {
  const [tags, setTags] = React.useState([]);
  const [text, setText] = React.useState("");
  const [flash, setFlash] = React.useState("");
  const [kbOffset, setKbOffset] = React.useState(0);
  const taRef = React.useRef(null);
  React.useEffect(() => { taRef.current && taRef.current.focus(); }, []);
  // iOS 鍵盤彈出時，面板跟著上移不被遮住
  React.useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const fit = () => setKbOffset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    fit(); vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit);
    return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
  }, []);
  const toggle = (t) => setTags((ts) => ts.includes(t) ? ts.filter((x) => x !== t) : [...ts, t]);
  const addPhrase = (p) => {
    setText((x) => (x.trim() ? `${x.replace(/\s+$/, "")}，${p}` : p));
    taRef.current && taRef.current.focus();
  };
  const save = (keep) => {
    const t = text.trim();
    if (!t) { taRef.current && taRef.current.focus(); return; }
    onSave(tags, t);
    if (keep) { setText(""); setFlash("已記錄，可續寫（標籤保留）"); setTimeout(() => setFlash(""), 1400); taRef.current && taRef.current.focus(); }
    else onClose();
  };
  return (
    <div style={S.noteOverlay} onClick={onClose}>
      <div style={{ ...S.noteSheet, bottom: kbOffset }} onClick={(e) => e.stopPropagation()}>
        <div style={S.noteSheetHead}>
          <span style={S.noteSheetTitle}>📝 快速筆記</span>
          <span style={S.noteSheetPage}>記錄於：{pageLabel}</span>
          <button style={S.noteClose} onClick={onClose}>✕</button>
        </div>
        <div style={S.tagWrap}>
          {allTags.map((t) => (
            <button key={t} onClick={() => toggle(t)} style={{ ...S.tagChip, ...tagStyle(t, tags.includes(t)) }}>{t}</button>
          ))}
          <button style={S.tagAdd} onClick={() => { const t = onAddTag(); if (t) setTags((ts) => [...ts, t]); }}>＋標籤</button>
        </div>
        <textarea ref={taRef} style={S.noteInput} rows={3} value={text} onChange={(e) => setText(e.target.value)}
          placeholder="直接打字，或點鍵盤麥克風口述…" />
        <div style={S.phraseRow}>
          {QUICK_PHRASES.map((p) => <button key={p} style={S.phraseChip} onClick={() => addPhrase(p)}>{p}</button>)}
        </div>
        {flash && <div style={S.noteFlash}>✓ {flash}</div>}
        <div style={S.noteBtns}>
          <button style={S.navBtn} onClick={() => save(true)}>儲存並續寫</button>
          <button style={{ ...S.navBtn, ...S.navBtnPrimary }} onClick={() => save(false)}>✓ 儲存筆記</button>
        </div>
      </div>
    </div>
  );
}

// 單則筆記卡（可編輯文字與標籤、刪除）
function NoteCard({ n, allTags, onUpdate, onDelete }) {
  const [edit, setEdit] = React.useState(false);
  const [text, setText] = React.useState(n.text);
  const [tags, setTags] = React.useState(n.tags || []);
  const toggle = (t) => setTags((ts) => ts.includes(t) ? ts.filter((x) => x !== t) : [...ts, t]);
  const tagList = [...new Set([...allTags, ...(n.tags || [])])];
  return (
    <div style={S.noteCard}>
      <div style={S.noteCardHead}>
        <span style={S.noteMeta}>{noteTime(n.createdAt)} · {PAGE_LABELS[n.page] || n.page || "—"}</span>
        {n.merged && <span style={S.relMerged}>已併入</span>}
        {!edit && <button style={S.dupBtn} onClick={() => { setText(n.text); setTags(n.tags || []); setEdit(true); }}>編輯</button>}
        {!edit && <button style={{ ...S.delBtn, marginLeft: 6 }} onClick={() => { if (window.confirm("刪除這則筆記？")) onDelete(n.id); }}>刪除</button>}
      </div>
      {edit ? (
        <>
          <div style={S.tagWrap}>
            {tagList.map((t) => <button key={t} onClick={() => toggle(t)} style={{ ...S.tagChip, ...tagStyle(t, tags.includes(t)) }}>{t}</button>)}
          </div>
          <textarea style={S.noteInput} rows={3} value={text} onChange={(e) => setText(e.target.value)} />
          <div style={S.noteBtns}>
            <button style={S.navBtn} onClick={() => setEdit(false)}>取消</button>
            <button style={{ ...S.navBtn, ...S.navBtnPrimary }} onClick={() => { if (text.trim()) { onUpdate(n.id, { text: text.trim(), tags }); setEdit(false); } }}>完成</button>
          </div>
        </>
      ) : (
        <>
          <div style={S.noteTagRow}>
            {(n.tags || []).length
              ? n.tags.map((t) => <span key={t} style={{ ...S.noteTag, ...tagStyle(t, true) }}>{t}</span>)
              : <span style={S.noteTag}>未分類</span>}
          </div>
          <div style={S.noteText}>{n.text}</div>
        </>
      )}
    </div>
  );
}

// 「現場筆記」頁：依時間／依標籤檢視、編輯、管理自訂標籤
function StepNotes({ notes, allTags, customTags, onAdd, onUpdate, onDelete, onAddTag, onRemoveTag }) {
  const [view, setView] = React.useState("time");
  const [manage, setManage] = React.useState(false);
  const sorted = [...notes].sort((a, b) => b.createdAt - a.createdAt);
  const groups = [];
  if (view === "tag") {
    const g = {};
    sorted.forEach((n) => ((n.tags || []).length ? n.tags : ["未分類"]).forEach((t) => { (g[t] = g[t] || []).push(n); }));
    const order = [...allTags, ...Object.keys(g).filter((t) => !allTags.includes(t))];
    order.forEach((t) => { if (g[t]) groups.push([t, g[t]]); });
  }
  const cnt = (t) => notes.filter((n) => (n.tags || []).includes(t)).length;
  return (
    <Section title="現場筆記" hint="現場用右下「＋筆記」隨手記；這裡統一檢視、修改。標「缺失」「待問」的筆記會自動進入匯出與風險摘要。">
      <div style={S.notesStats}>
        <span>共 {notes.length} 則</span>
        <span style={{ color: "var(--accent)" }}>缺失 {cnt("缺失")}</span>
        <span style={{ color: "#C98A1A" }}>待問 {cnt("待問")}</span>
        <span>未併入 {notes.filter((n) => !n.merged).length}</span>
      </div>
      <button style={S.photoAddBtn} onClick={onAdd}>＋ 新增筆記</button>
      <div style={{ ...S.tabRow, marginTop: 12 }}>
        <button style={{ ...S.tab, ...(view === "time" ? S.tabActive : {}) }} onClick={() => setView("time")}>依時間</button>
        <button style={{ ...S.tab, ...(view === "tag" ? S.tabActive : {}) }} onClick={() => setView("tag")}>依標籤</button>
      </div>
      {notes.length === 0 && <Empty text="尚無筆記" />}
      {view === "time" && sorted.map((n) => <NoteCard key={n.id} n={n} allTags={allTags} onUpdate={onUpdate} onDelete={onDelete} />)}
      {view === "tag" && groups.map(([t, list]) => (
        <div key={t}>
          <div style={S.subTitle}>{t}（{list.length}）</div>
          {list.map((n) => <NoteCard key={t + n.id} n={n} allTags={allTags} onUpdate={onUpdate} onDelete={onDelete} />)}
        </div>
      ))}
      <div style={S.extraBox}>
        <button style={S.importToggle} onClick={() => setManage(!manage)}>
          <span>🏷 自訂標籤管理（{customTags.length}）</span><span style={S.importChevron}>{manage ? "▲" : "▼"}</span>
        </button>
        {manage && (
          <div style={{ ...S.tagWrap, marginTop: 10 }}>
            {customTags.map((t) => <button key={t} style={S.tagChip} onClick={() => onRemoveTag(t)}>{t} ✕</button>)}
            <button style={S.tagAdd} onClick={onAddTag}>＋標籤</button>
            <div style={{ ...S.hintText, width: "100%" }}>自訂標籤所有標的共用；點標籤可刪除。基本標籤與業別標籤固定。</div>
          </div>
        )}
      </div>
    </Section>
  );
}

// 各結構化頁頂：本頁相關快速筆記，可一鍵併入該頁「其他補充」
function RelatedNotes({ notes, canMerge, onMerge }) {
  const [open, setOpen] = React.useState(true);
  if (!notes.length) return null;
  const pending = notes.filter((n) => !n.merged).length;
  return (
    <div style={S.relBox}>
      <button style={S.relHead} onClick={() => setOpen(!open)}>
        <span>📝 本頁相關快速筆記（{notes.length}{canMerge ? `，未併入 ${pending}` : ""}）</span>
        <span style={S.importChevron}>{open ? "▲" : "▼"}</span>
      </button>
      {open && notes.map((n) => (
        <div key={n.id} style={S.relItem}>
          <div style={S.noteMeta}>{noteTime(n.createdAt)} · {(n.tags || []).join("、") || "未分類"}</div>
          <div style={S.noteText}>{n.text}</div>
          {canMerge && (n.merged
            ? <span style={S.relMerged}>✓ 已併入補充</span>
            : <button style={S.relMergeBtn} onClick={() => onMerge(n)}>併入本頁補充</button>)}
        </div>
      ))}
    </div>
  );
}

// 各頁底部「現場照片」區：匯入多張、每張加說明、刪除。照片存 IndexedDB。
function PhotoSection({ projectId, page }) {
  const [photos, setPhotos] = React.useState([]);
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState("");
  const fileRef = React.useRef(null);

  const reload = React.useCallback(() => {
    photoGetByProjectPage(projectId, page).then(setPhotos).catch(() => setPhotos([]));
  }, [projectId, page]);
  React.useEffect(() => { reload(); }, [reload]);

  const onPick = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setBusy(true); setErr("");
    try {
      for (const file of files) {
        const dataUrl = await compressImage(file);
        await photoPut({
          id: "img_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          projectId, page, caption: "", dataUrl, createdAt: Date.now(),
        });
      }
      reload();
    } catch (ex) { setErr(ex.message || "匯入失敗"); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  const onCaption = (id, val) => {
    setPhotos((ps) => ps.map((p) => p.id === id ? { ...p, caption: val } : p));
    photoUpdateCaption(id, val);
  };
  const onDelete = (id) => {
    if (!window.confirm("刪除這張照片？（原檔仍在你的相簿）")) return;
    photoDelete(id).then(reload);
  };

  return (
    <div style={S.extraBox}>
      <label style={S.label}>現場照片（{photos.length}）</label>
      <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={onPick} />
      <button style={S.photoAddBtn} disabled={busy} onClick={() => fileRef.current && fileRef.current.click()}>
        {busy ? "處理中…" : "＋ 匯入照片（可多選）"}
      </button>
      {err && <div style={{ ...S.hintText, color: "var(--accent)" }}>{err}</div>}
      {photos.length > 0 && (
        <div style={S.photoGrid}>
          {photos.map((p) => (
            <div key={p.id} style={S.photoCard}>
              <img src={p.dataUrl} alt="" style={S.photoImg} />
              <input style={S.photoCaption} value={p.caption || ""} placeholder="說明（如：消防幫浦銘牌）"
                onChange={(e) => onCaption(p.id, e.target.value)} />
              <button style={S.photoDel} onClick={() => onDelete(p.id)}>移除</button>
            </div>
          ))}
        </div>
      )}
      <div style={S.hintText}>照片存於本機，匯出時可一併帶出。原檔請保留在相簿。</div>
    </div>
  );
}
// 各頁底部「其他補充」自由文字欄
function ExtraField({ v, on }) {
  return (
    <div style={S.extraBox}>
      <label style={S.label}>其他補充（選單未涵蓋的狀況）</label>
      <textarea style={S.textarea} value={v} rows={2}
        placeholder="現場其他發現、選項未涵蓋的細節…" onChange={(e) => on(e.target.value)} />
    </div>
  );
}
// 下拉單選
function Select({ v, on, opts, ph = "請選擇…" }) {
  return (
    <select style={S.select} value={v} onChange={(e) => on(e.target.value)}>
      <option value="">{ph}</option>
      {opts.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}
// 多選鈕（值為陣列）
function MultiSelect({ v = [], on, opts }) {
  const toggle = (o) => on(v.includes(o) ? v.filter((x) => x !== o) : [...v, o]);
  return (
    <div style={S.seg}>
      {opts.map((o) => (
        <button key={o} onClick={() => toggle(o)}
          style={{ ...S.segBtn, ...S.segBtnSmall, ...(v.includes(o) ? S.segBtnActive : {}) }}>
          {o}
        </button>
      ))}
    </div>
  );
}
// 數字輸入（附單位）
function NumField({ v, on, unit, ph }) {
  return (
    <div style={S.numWrap}>
      <input style={S.numInput} type="number" inputMode="decimal" value={v} placeholder={ph || "0"}
        onChange={(e) => on(e.target.value)} />
      {unit && <span style={S.numUnit}>{unit}</span>}
    </div>
  );
}
// 有/無題：三選快選鈕，點「有」才展開補充文字框
function YNField({ label, val, note, onVal, onNote }) {
  return (
    <div style={S.field}>
      <label style={S.label}>{label}</label>
      <div style={S.seg}>
        {["有", "無", "N.A."].map((opt) => (
          <button key={opt} onClick={() => onVal(val === opt ? "" : opt)}
            style={{ ...S.segBtn, ...S.segBtnSmall, ...(val === opt ? S.segBtnActive : {}) }}>
            {opt}
          </button>
        ))}
      </div>
      {val === "有" && (
        <textarea style={{ ...S.textarea, marginTop: 8 }} value={note} rows={2}
          placeholder="補充細節：規格、數量、保護措施…" onChange={(e) => onNote(e.target.value)} />
      )}
    </div>
  );
}
function Inp({ v, on, ph, type = "text", ...rest }) {
  return <input style={S.input} type={type} value={v} placeholder={ph} onChange={(e) => on(e.target.value)} {...rest} />;
}
// schema 子欄位：依 type 渲染對應輸入元件
function SchemaField({ item, value, onChange }) {
  const inner = (() => {
    switch (item.type) {
      case "number": return <NumField v={value || ""} on={onChange} unit={item.unit} />;
      case "select": return <Select v={value || ""} on={onChange} opts={item.opts} />;
      case "multi": return <MultiSelect v={value || []} on={onChange} opts={item.opts} />;
      default: return <Inp v={value || ""} on={onChange} ph={item.ph} />;
    }
  })();
  return <Field label={item.label}>{inner}</Field>;
}
// schema 整題：text/select/multi/number 直接輸入；yn 為有無題，點「有」展開子欄位
function SchemaCore({ idx, item, ans, onSet }) {
  const v = ans && typeof ans === "object" ? (ans.v || "") : (typeof ans === "string" ? ans : "");
  const sub = ans && typeof ans === "object" ? (ans.sub || {}) : {};
  const mv = ans && typeof ans === "object" && Array.isArray(ans.v) ? ans.v : [];
  // 非 yn 的直接輸入題
  if (item.type === "text") {
    return <Field label={`${idx}. ${item.q}`}><Area v={v} on={(val) => onSet(item.key, "v", val)} ph={item.ph} /></Field>;
  }
  if (item.type === "select") {
    return <Field label={`${idx}. ${item.q}`}><Select v={v} on={(val) => onSet(item.key, "v", val)} opts={item.opts} /></Field>;
  }
  if (item.type === "number") {
    return <Field label={`${idx}. ${item.q}`}><NumField v={v} on={(val) => onSet(item.key, "v", val)} unit={item.unit} /></Field>;
  }
  if (item.type === "multi") {
    return <Field label={`${idx}. ${item.q}`}><MultiSelect v={mv} on={(val) => onSet(item.key, "v", val)} opts={item.opts} /></Field>;
  }
  // yn 題
  return (
    <div style={S.field}>
      <label style={S.label}>{`${idx}. ${item.q}`}</label>
      <div style={S.seg}>
        {["有", "無", "N.A."].map((opt) => (
          <button key={opt} onClick={() => onSet(item.key, "v", v === opt ? "" : opt)}
            style={{ ...S.segBtn, ...S.segBtnSmall, ...(v === opt ? S.segBtnActive : {}) }}>
            {opt}
          </button>
        ))}
      </div>
      {v === "有" && item.sub && (
        <div style={S.expandBox}>
          {item.sub.map((sf) => (
            <SchemaField key={sf.key} item={sf} value={sub[sf.key]}
              onChange={(val) => onSet(item.key, sf.key, val)} />
          ))}
        </div>
      )}
    </div>
  );
}
function Area({ v, on, ph }) {
  return <textarea style={S.textarea} value={v} placeholder={ph} rows={2} onChange={(e) => on(e.target.value)} />;
}
function Seg({ v, on, opts, small }) {
  const norm = opts.map((o) => (Array.isArray(o) ? o : [o, o]));
  return (
    <div style={S.seg}>
      {norm.map(([val, label]) => (
        <button key={val} onClick={() => on(v === val ? "" : val)}
          style={{ ...S.segBtn, ...(small ? S.segBtnSmall : {}), ...(v === val ? S.segBtnActive : {}) }}>
          {label}
        </button>
      ))}
    </div>
  );
}
function Grid2({ children }) { return <div style={S.grid2}>{children}</div>; }
function Empty({ text }) { return <div style={S.empty}>{text}</div>; }

/* ===================== 設計 token & 樣式 ===================== */
// 方向：不用 AI 預設暖米色/serif。走「工程量測儀表」感 —
// 深墨藍底 + 冷灰卡 + 和泰紅(C00000)為單一強調色 + 等寬數字。
// 雙主題：顏色以 CSS 變數驅動，切換 .theme-* class 即換色，S 樣式不需重寫。
const C = {
  bg: "var(--bg)",
  panel: "var(--panel)",
  card: "var(--card)",
  cardBorder: "var(--cardBorder)",
  ink: "var(--ink)",
  sub: "var(--sub)",
  faint: "var(--faint)",
  accent: "var(--accent)",
  accentSoft: "var(--accentSoft)",
  ok: "var(--ok)",
  gA: "var(--gA)", gB: "var(--gB)", gC: "var(--gC)", gD: "var(--gD)",
};

// JS 端需要實際色值的地方（GPS 訊息等），提供對照
const DARK = {
  bg: "#0E1420", panel: "#161E2D", card: "#1D2635", cardBorder: "#2A3547",
  ink: "#E8EDF4", sub: "#8FA0B8", faint: "#5C6B82",
  accent: "#C00000", accentSoft: "#E23B3B", ok: "#3DD68C",
  gA: "#3DD68C", gB: "#F5C451", gC: "#F0883E", gD: "#E23B3B",
};
// 強光模式：戶外大太陽下高對比淺底，紅字加深確保可讀
const LIGHT = {
  bg: "#F2F4F7", panel: "#FFFFFF", card: "#FFFFFF", cardBorder: "#C9D2DE",
  ink: "#16202E", sub: "#4A5A70", faint: "#8A98AC",
  accent: "#A50000", accentSoft: "#C00000", ok: "#1E9E63",
  gA: "#1E9E63", gB: "#B8860B", gC: "#C7621A", gD: "#C00000",
};

const S = {
  app: { maxWidth: 620, margin: "0 auto", minHeight: "100vh", background: C.bg, color: C.ink,
    fontFamily: "'Microsoft JhengHei','PingFang TC','Segoe UI',system-ui,sans-serif", display: "flex", flexDirection: "column" },
  header: { position: "sticky", top: 0, zIndex: 20, background: "var(--headerBg)", backdropFilter: "blur(8px)", borderBottom: `1px solid ${C.cardBorder}`, padding: "calc(10px + env(safe-area-inset-top)) 12px 0" },
  projSwitch: { position: "relative", marginBottom: 8 },
  projCurrent: { display: "flex", alignItems: "center", gap: 8, width: "100%", boxSizing: "border-box", background: "color-mix(in srgb, var(--accent) 9%, transparent)", border: `1px solid color-mix(in srgb, var(--accent) 35%, transparent)`, borderRadius: 9, padding: "9px 12px", cursor: "pointer", fontFamily: "inherit", color: C.ink },
  projIcon: { fontSize: 14, flex: "0 0 auto" },
  projName: { flex: 1, textAlign: "left", fontSize: 13.5, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  projCount: { flex: "0 0 auto", fontSize: 11, fontWeight: 700, color: C.accentSoft, background: "color-mix(in srgb, var(--accent) 15%, transparent)", borderRadius: 20, padding: "1px 8px" },
  projChevron: { flex: "0 0 auto", fontSize: 10, color: C.sub },
  projMenu: { position: "absolute", top: "calc(100% + 5px)", left: 0, right: 0, zIndex: 30, background: C.card, border: `1px solid ${C.cardBorder}`, borderRadius: 11, padding: 6, boxShadow: "0 8px 28px rgba(0,0,0,0.28)", maxHeight: 340, overflowY: "auto" },
  projItem: { display: "flex", alignItems: "center", gap: 4, borderRadius: 8, marginBottom: 3 },
  projItemActive: { background: "color-mix(in srgb, var(--accent) 12%, transparent)" },
  projItemMain: { flex: 1, display: "flex", flexDirection: "column", gap: 2, alignItems: "flex-start", background: "transparent", border: "none", padding: "9px 10px", cursor: "pointer", fontFamily: "inherit", color: C.ink, minWidth: 0 },
  projItemName: { fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" },
  projItemMeta: { fontSize: 10.5, color: C.faint },
  projRename: { flex: "0 0 auto", background: "transparent", border: "none", color: C.sub, fontSize: 13, padding: "8px 7px", cursor: "pointer" },
  projDel: { flex: "0 0 auto", background: "transparent", border: "none", color: C.accentSoft, fontSize: 13, padding: "8px 7px", cursor: "pointer" },
  projAdd: { width: "100%", background: "transparent", color: C.accentSoft, border: `1px dashed color-mix(in srgb, var(--accent) 50%, transparent)`, borderRadius: 8, padding: "9px", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", marginTop: 3 },
  brandRow: { display: "flex", alignItems: "center", gap: 10 },
  brandMark: { width: 6, height: 30, background: C.accent, borderRadius: 2, boxShadow: `0 0 12px var(--accentGlow)` },
  brandTitle: { fontSize: 16, fontWeight: 800, letterSpacing: 0.5 },
  brandSub: { fontSize: 10.5, color: C.faint, letterSpacing: 1, marginTop: 1 },
  saveTag: { fontSize: 10.5, color: C.faint, border: `1px solid ${C.cardBorder}`, borderRadius: 20, padding: "3px 9px", transition: "all .3s" },
  themeBtn: { marginLeft: "auto", fontSize: 11, color: C.sub, background: C.card, border: `1px solid ${C.cardBorder}`, borderRadius: 20, padding: "5px 11px", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, whiteSpace: "nowrap" },
  inlineRow: { display: "flex", gap: 8, alignItems: "stretch" },
  inlineBtn: { flex: "0 0 auto", background: C.card, color: C.accentSoft, border: `1px solid ${C.cardBorder}`, borderRadius: 9, padding: "0 14px", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap" },
  inlineMsg: { fontSize: 11.5, marginTop: 6, fontWeight: 600 },
  progressWrap: { height: 3, background: C.cardBorder, borderRadius: 4, marginTop: 10, overflow: "hidden" },
  progressBar: { height: "100%", background: `linear-gradient(90deg,${C.accent},${C.accentSoft})`, transition: "width .35s ease" },
  stepStrip: { display: "flex", gap: 6, overflowX: "auto", padding: "10px 0 9px", WebkitOverflowScrolling: "touch" },
  stepPill: { flex: "0 0 auto", display: "flex", alignItems: "center", gap: 5, fontSize: 11.5, color: C.sub, background: "transparent", border: `1px solid ${C.cardBorder}`, borderRadius: 20, padding: "5px 11px", cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" },
  stepPillActive: { color: "#fff", background: C.accent, borderColor: C.accent },
  stepIdx: { fontVariantNumeric: "tabular-nums", opacity: 0.6, fontWeight: 700 },
  main: { flex: 1, padding: "14px 12px 20px" },
  section: {},
  sectionTitle: { fontSize: 15, fontWeight: 800, margin: "2px 0 4px", color: C.ink, letterSpacing: 0.3 },
  sectionHint: { fontSize: 12, color: C.sub, marginBottom: 14, lineHeight: 1.5, borderLeft: `2px solid ${C.accent}`, paddingLeft: 8 },
  field: { marginBottom: 14 },
  label: { display: "block", fontSize: 12.5, color: C.sub, marginBottom: 6, lineHeight: 1.4, fontWeight: 600 },
  hintText: { fontSize: 11, color: C.faint, marginTop: 5, lineHeight: 1.45 },
  mainToggle: { display: "flex", alignItems: "center", gap: 7, width: "100%", boxSizing: "border-box", background: "transparent", color: C.sub, border: `1px solid ${C.cardBorder}`, borderRadius: 8, padding: "9px 11px", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", marginBottom: 12 },
  mainToggleOn: { background: "color-mix(in srgb, var(--accent) 12%, transparent)", borderColor: "var(--accent)", color: "var(--accent)" },
  mainToggleDot: { fontSize: 13 },
  input: { width: "100%", boxSizing: "border-box", background: C.card, color: C.ink, border: `1px solid ${C.cardBorder}`, borderRadius: 9, padding: "11px 12px", fontSize: 14.5, fontFamily: "inherit", outline: "none" },
  select: { width: "100%", boxSizing: "border-box", background: C.card, color: C.ink, border: `1px solid ${C.cardBorder}`, borderRadius: 9, padding: "11px 12px", fontSize: 14.5, fontFamily: "inherit", outline: "none", appearance: "none", WebkitAppearance: "none", backgroundImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'><path d='M2 4l4 4 4-4' fill='none' stroke='%238FA0B8' stroke-width='1.5'/></svg>")`, backgroundRepeat: "no-repeat", backgroundPosition: "right 12px center", paddingRight: 32 },
  numWrap: { position: "relative", display: "flex", alignItems: "center" },
  numInput: { width: "100%", boxSizing: "border-box", background: C.card, color: C.ink, border: `1px solid ${C.cardBorder}`, borderRadius: 9, padding: "11px 12px", fontSize: 14.5, fontFamily: "inherit", outline: "none", fontVariantNumeric: "tabular-nums" },
  numUnit: { position: "absolute", right: 12, fontSize: 12.5, color: C.faint, pointerEvents: "none", fontWeight: 600 },
  expandBox: { borderLeft: `2px solid var(--accent)`, paddingLeft: 12, marginLeft: 2, marginBottom: 4, background: "color-mix(in srgb, var(--accent) 4%, transparent)", borderRadius: "0 8px 8px 0", paddingTop: 4, paddingRight: 8 },
  extraBox: { marginTop: 18, paddingTop: 14, borderTop: `1px dashed ${C.cardBorder}` },
  photoAddBtn: { width: "100%", background: "color-mix(in srgb, var(--accent) 10%, transparent)", color: "var(--accent)", border: `1px solid color-mix(in srgb, var(--accent) 40%, transparent)`, borderRadius: 9, padding: "11px", fontSize: 13.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" },
  photoGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 },
  photoCard: { background: C.card, border: `1px solid ${C.cardBorder}`, borderRadius: 9, overflow: "hidden", display: "flex", flexDirection: "column" },
  photoImg: { width: "100%", height: 120, objectFit: "cover", display: "block", background: "#000" },
  photoCaption: { boxSizing: "border-box", width: "100%", background: "transparent", color: C.ink, border: "none", borderTop: `1px solid ${C.cardBorder}`, padding: "8px 9px", fontSize: 12, fontFamily: "inherit", outline: "none" },
  photoDel: { background: "transparent", color: C.accentSoft, border: "none", borderTop: `1px solid ${C.cardBorder}`, padding: "7px", fontSize: 11.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" },
  floorRow: { display: "flex", alignItems: "center", gap: 8, marginBottom: 6 },
  floorTag: { flex: "0 0 auto", minWidth: 34, textAlign: "center", fontSize: 12.5, fontWeight: 800, color: C.accentSoft, background: C.card, border: `1px solid ${C.cardBorder}`, borderRadius: 7, padding: "7px 6px", fontVariantNumeric: "tabular-nums" },
  floorInput: { flex: 1, boxSizing: "border-box", background: C.card, color: C.ink, border: `1px solid ${C.cardBorder}`, borderRadius: 8, padding: "9px 11px", fontSize: 14, fontFamily: "inherit", outline: "none" },
  floorAreaInput: { flex: "0 0 88px", boxSizing: "border-box", background: C.card, color: C.ink, border: `1px solid ${C.cardBorder}`, borderRadius: 8, padding: "9px 10px", fontSize: 13.5, fontFamily: "inherit", outline: "none", textAlign: "right", fontVariantNumeric: "tabular-nums" },
  textarea: { width: "100%", boxSizing: "border-box", background: C.card, color: C.ink, border: `1px solid ${C.cardBorder}`, borderRadius: 9, padding: "11px 12px", fontSize: 14, fontFamily: "inherit", outline: "none", resize: "vertical", lineHeight: 1.55 },
  grid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 },
  seg: { display: "flex", flexWrap: "wrap", gap: 6 },
  segBtn: { flex: 1, minWidth: 64, background: C.card, color: C.sub, border: `1px solid ${C.cardBorder}`, borderRadius: 8, padding: "10px 8px", fontSize: 13.5, cursor: "pointer", fontFamily: "inherit", fontWeight: 600 },
  segBtnSmall: { minWidth: 52, padding: "9px 8px", fontSize: 12.5 },
  segBtnActive: { background: C.accent, color: "#fff", borderColor: C.accent },
  card: { background: C.panel, border: `1px solid ${C.cardBorder}`, borderRadius: 12, padding: 12, marginBottom: 12 },
  cardHead: { display: "flex", alignItems: "center", marginBottom: 10 },
  cardIdx: { fontSize: 12.5, fontWeight: 800, color: C.accentSoft, letterSpacing: 1 },
  delBtn: { marginLeft: "auto", fontSize: 11.5, color: C.faint, background: "transparent", border: `1px solid ${C.cardBorder}`, borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontFamily: "inherit" },
  dupBtn: { marginLeft: "auto", fontSize: 11.5, color: C.sub, background: "transparent", border: `1px solid ${C.cardBorder}`, borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontFamily: "inherit" },
  // 快速筆記
  noteFab: { position: "fixed", right: 14, bottom: "calc(78px + env(safe-area-inset-bottom))", zIndex: 25, display: "flex", alignItems: "center", gap: 6, background: "var(--accent)", color: "#fff", border: "none", borderRadius: 26, padding: "12px 18px", fontSize: 14.5, fontWeight: 800, boxShadow: "0 6px 18px rgba(0,0,0,0.35)", cursor: "pointer", fontFamily: "inherit" },
  noteFabCount: { background: "rgba(255,255,255,0.25)", borderRadius: 20, padding: "0 7px", fontSize: 12 },
  noteOverlay: { position: "fixed", inset: 0, zIndex: 40, background: "rgba(0,0,0,0.45)" },
  noteSheet: { position: "absolute", left: 0, right: 0, background: C.panel, borderTop: `2px solid var(--accent)`, borderRadius: "16px 16px 0 0", padding: "12px 14px calc(12px + env(safe-area-inset-bottom))", maxHeight: "82vh", overflowY: "auto", boxSizing: "border-box" },
  noteSheetHead: { display: "flex", alignItems: "center", gap: 8, marginBottom: 10 },
  noteSheetTitle: { fontSize: 15, fontWeight: 800, color: C.ink },
  noteSheetPage: { fontSize: 11.5, color: C.faint },
  noteClose: { marginLeft: "auto", background: "transparent", border: "none", color: C.sub, fontSize: 18, padding: "2px 6px", cursor: "pointer" },
  tagWrap: { display: "flex", flexWrap: "wrap", gap: 7, marginBottom: 10 },
  tagChip: { background: C.card, color: C.sub, border: `1px solid ${C.cardBorder}`, borderRadius: 18, padding: "8px 13px", fontSize: 13.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" },
  tagChipOn: { background: "color-mix(in srgb, var(--accent) 18%, transparent)", color: C.ink, borderColor: "var(--accent)" },
  tagChipRisk: { background: "var(--accent)", color: "#fff", borderColor: "var(--accent)" },
  tagChipAsk: { background: "#C98A1A", color: "#fff", borderColor: "#C98A1A" },
  tagAdd: { background: "transparent", color: C.accentSoft, border: `1px dashed ${C.cardBorder}`, borderRadius: 18, padding: "8px 13px", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" },
  noteInput: { width: "100%", boxSizing: "border-box", background: C.card, color: C.ink, border: `1px solid ${C.cardBorder}`, borderRadius: 10, padding: "11px 12px", fontSize: 15, lineHeight: 1.5, fontFamily: "inherit", outline: "none", resize: "vertical" },
  phraseRow: { display: "flex", gap: 7, flexWrap: "wrap", margin: "8px 0 10px" },
  phraseChip: { background: "transparent", color: C.sub, border: `1px solid ${C.cardBorder}`, borderRadius: 7, padding: "6px 11px", fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" },
  noteFlash: { fontSize: 12, color: C.ok, marginBottom: 8 },
  noteBtns: { display: "flex", gap: 9 },
  noteCard: { background: C.card, border: `1px solid ${C.cardBorder}`, borderRadius: 10, padding: "10px 12px", marginBottom: 9 },
  noteCardHead: { display: "flex", alignItems: "center", gap: 6, marginBottom: 7 },
  noteMeta: { fontSize: 11, color: C.faint },
  noteTagRow: { display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 6 },
  noteTag: { fontSize: 11, fontWeight: 700, color: C.sub, background: "color-mix(in srgb, var(--accent) 10%, transparent)", border: `1px solid ${C.cardBorder}`, borderRadius: 12, padding: "2px 8px" },
  noteText: { fontSize: 14, color: C.ink, lineHeight: 1.55, whiteSpace: "pre-wrap", margin: "3px 0" },
  notesStats: { display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12.5, fontWeight: 700, color: C.sub, marginBottom: 10 },
  relBox: { border: `1px solid color-mix(in srgb, var(--accent) 35%, transparent)`, borderRadius: 10, marginBottom: 14, overflow: "hidden" },
  relHead: { width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", background: "color-mix(in srgb, var(--accent) 9%, transparent)", color: C.ink, border: "none", padding: "10px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", textAlign: "left" },
  relItem: { padding: "9px 12px", borderTop: `1px solid ${C.cardBorder}` },
  relMerged: { fontSize: 11, fontWeight: 700, color: C.ok },
  relMergeBtn: { fontSize: 12, fontWeight: 700, color: "var(--accent)", background: "transparent", border: `1px solid color-mix(in srgb, var(--accent) 45%, transparent)`, borderRadius: 6, padding: "5px 10px", cursor: "pointer", fontFamily: "inherit", marginTop: 3 },
  addBtn: { width: "100%", background: "transparent", color: C.accentSoft, border: `1.5px dashed color-mix(in srgb, var(--accent) 55%, transparent)`, borderRadius: 10, padding: "13px", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" },
  empty: { textAlign: "center", color: C.faint, fontSize: 13, padding: "24px 0", border: `1px dashed ${C.cardBorder}`, borderRadius: 10, marginBottom: 12 },
  subTitle: { fontSize: 12.5, fontWeight: 800, color: C.accentSoft, margin: "16px 0 8px", letterSpacing: 0.5, textTransform: "uppercase" },
  subLabel: { fontSize: 11.5, fontWeight: 700, color: C.sub, margin: "14px 0 8px", letterSpacing: 0.3 },
  subCard: { background: "color-mix(in srgb, var(--ink) 3%, transparent)", border: `1px solid ${C.cardBorder}`, borderRadius: 9, padding: 10, marginBottom: 9 },
  addBtnSm: { width: "100%", background: "transparent", color: C.accentSoft, border: `1px dashed color-mix(in srgb, var(--accent) 50%, transparent)`, borderRadius: 8, padding: "9px", fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", marginBottom: 4 },
  groupLabel: { fontSize: 11.5, color: C.faint, letterSpacing: 1.5, marginBottom: 7, fontWeight: 700 },
  indGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 },
  indCard: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2, textAlign: "left", background: C.card, border: `1px solid ${C.cardBorder}`, borderRadius: 9, padding: "9px 10px", cursor: "pointer", fontFamily: "inherit" },
  indCardActive: { background: `color-mix(in srgb, var(--accent) 13%, transparent)`, borderColor: C.accent, boxShadow: `inset 0 0 0 1px ${C.accent}` },
  indLabel: { fontSize: 12.5, fontWeight: 700, color: C.ink },
  indDesc: { fontSize: 10.5, color: C.faint, lineHeight: 1.35 },
  matrixBox: { background: C.panel, border: `1px solid ${C.cardBorder}`, borderRadius: 10, padding: 10, margin: "4px 0 14px" },
  matrixTitle: { fontSize: 11.5, color: C.sub, fontWeight: 700, marginBottom: 8, letterSpacing: 0.5 },
  matrix: { width: "100%", borderCollapse: "collapse", fontSize: 11 },
  matrixNote: { fontSize: 10.5, color: C.faint, marginTop: 7 },
  footer: { position: "sticky", bottom: 0, display: "flex", gap: 8, padding: "10px 12px calc(10px + env(safe-area-inset-bottom))", background: "var(--headerBg)", backdropFilter: "blur(8px)", borderTop: `1px solid ${C.cardBorder}` },
  navBtn: { flex: 1, background: C.card, color: C.ink, border: `1px solid ${C.cardBorder}`, borderRadius: 10, padding: "12px", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" },
  navBtnPrimary: { background: C.accent, borderColor: C.accent, color: "#fff" },
  resetBtn: { flex: "0 0 auto", background: "transparent", color: C.faint, border: `1px solid ${C.cardBorder}`, borderRadius: 10, padding: "12px 14px", fontSize: 13, cursor: "pointer", fontFamily: "inherit" },
  // export
  exportSummary: { display: "flex", gap: 10, marginBottom: 14 },
  sumNum: { display: "block", fontSize: 22, fontWeight: 800, color: C.accentSoft, fontVariantNumeric: "tabular-nums" },
  sumLabel: { fontSize: 11, color: C.faint },
  exportGuide: { fontSize: 12.5, color: C.sub, lineHeight: 1.6, background: C.panel, border: `1px solid ${C.cardBorder}`, borderLeft: `3px solid ${C.accent}`, borderRadius: 8, padding: "11px 12px", marginBottom: 14 },
  importBox: { marginBottom: 14, border: `1px solid ${C.cardBorder}`, borderRadius: 10, overflow: "hidden", background: C.panel },
  importToggle: { width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", background: "transparent", color: C.sub, border: "none", padding: "12px 14px", fontSize: 13.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" },
  importChevron: { fontSize: 10, color: C.faint },
  importPanel: { padding: "0 12px 12px", borderTop: `1px solid ${C.cardBorder}` },
  importHint: { fontSize: 12, color: C.faint, lineHeight: 1.55, margin: "10px 0 10px" },
  importActions: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 },
  importMsg: { marginTop: 10, fontSize: 12.5, fontWeight: 700, border: "1px solid", borderRadius: 8, padding: "9px 11px" },
  exportBtns: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9, marginBottom: 14 },
  riskBox: { background: "color-mix(in srgb, var(--accent) 8%, transparent)", border: `1.5px solid color-mix(in srgb, var(--accent) 40%, transparent)`, borderRadius: 11, padding: 14, marginBottom: 14 },
  riskBoxTitle: { fontSize: 14, fontWeight: 800, color: "var(--accent)", marginBottom: 5 },
  riskBoxHint: { fontSize: 11.5, color: C.sub, lineHeight: 1.5, marginBottom: 11 },
  riskBtns: { display: "flex", flexDirection: "column", gap: 8 },
  riskBtnMain: { background: "var(--accent)", color: "#fff", borderColor: "var(--accent)", fontWeight: 800 },
  photoExpBox: { background: C.card, border: `1px solid ${C.cardBorder}`, borderRadius: 11, padding: 14, marginBottom: 14 },
  photoExpTitle: { fontSize: 14, fontWeight: 800, color: C.ink, marginBottom: 5 },
  photoExpHint: { fontSize: 11.5, color: C.sub, lineHeight: 1.5, marginBottom: 11 },
  photoExpMain: { background: "var(--accent)", color: "#fff", borderColor: "var(--accent)", fontWeight: 800 },
  expBtn: { background: C.card, color: C.ink, border: `1px solid ${C.cardBorder}`, borderRadius: 10, padding: "13px 10px", fontSize: 13.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" },
  tabRow: { display: "flex", gap: 8, marginBottom: 10 },
  tab: { flex: 1, background: "transparent", color: C.sub, border: `1px solid ${C.cardBorder}`, borderRadius: 8, padding: "9px", fontSize: 12.5, cursor: "pointer", fontFamily: "inherit", fontWeight: 600 },
  tabActive: { background: C.card, color: C.ink, borderColor: C.accent },
  preview: { background: "var(--bg)", border: `1px solid ${C.cardBorder}`, borderRadius: 10, padding: 12, fontSize: 11.5, lineHeight: 1.6, color: C.sub, overflowX: "auto", maxHeight: 380, whiteSpace: "pre-wrap", wordBreak: "break-word", fontFamily: "ui-monospace,'SF Mono',Menlo,monospace" },
};

const CSS = `
.theme-dark {
  --bg:#0E1420; --panel:#161E2D; --card:#1D2635; --cardBorder:#2A3547;
  --ink:#E8EDF4; --sub:#8FA0B8; --faint:#5C6B82;
  --accent:#C00000; --accentSoft:#E23B3B; --ok:#3DD68C;
  --gA:#3DD68C; --gB:#F5C451; --gC:#F0883E; --gD:#E23B3B;
  --accentGlow:rgba(192,0,0,.4); --focusRing:rgba(192,0,0,.33);
  --borderFaint:rgba(42,53,71,.5); --headerBg:rgba(14,20,32,.96);
}
.theme-light {
  --bg:#F2F4F7; --panel:#FFFFFF; --card:#FFFFFF; --cardBorder:#C9D2DE;
  --ink:#16202E; --sub:#4A5A70; --faint:#8A98AC;
  --accent:#A50000; --accentSoft:#C00000; --ok:#1E9E63;
  --gA:#1E9E63; --gB:#B8860B; --gC:#C7621A; --gD:#C00000;
  --accentGlow:rgba(165,0,0,.25); --focusRing:rgba(165,0,0,.28);
  --borderFaint:rgba(201,210,222,.6); --headerBg:rgba(242,244,247,.96);
}
* { -webkit-tap-highlight-color: transparent; }
::placeholder { color: var(--faint); opacity: .8; }
input:focus, textarea:focus { border-color: var(--accent) !important; box-shadow: 0 0 0 2px var(--focusRing); }
button:active { transform: scale(.98); }
button:disabled { opacity: .35; cursor: not-allowed; }
table.matrix th, table th { color: var(--faint); font-weight: 700; padding: 5px 4px; border-bottom: 1px solid var(--cardBorder); text-align: center; }
table td { padding: 6px 4px; text-align: center; border-bottom: 1px solid var(--borderFaint); color: var(--sub); }
table td:first-child { color: var(--faint); font-size: 10.5px; white-space: nowrap; }
td.g { font-weight: 800; font-variant-numeric: tabular-nums; }
td.g-A { color: var(--gA); } td.g-B { color: var(--gB); } td.g-C { color: var(--gC); } td.g-D { color: var(--gD); }
.dot { display:inline-block; width:6px; height:6px; border-radius:50%; margin-left:5px; vertical-align:middle; }
.dot-full { background: var(--ok); }
.dot-part { background: var(--gB); }
.dot-empty { background: transparent; border:1px solid var(--faint); }
::-webkit-scrollbar { height: 6px; width: 6px; }
::-webkit-scrollbar-thumb { background: var(--cardBorder); border-radius: 4px; }
@media (max-width: 380px) { .indGrid { grid-template-columns: 1fr; } }
@media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
`;
