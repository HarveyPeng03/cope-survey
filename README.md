# 和泰 COPE 現場查勘 App（PWA）

手機優先的 COPE 現場查勘紀錄工具。推送到 `main` 後，GitHub Actions 會自動 build 並部署到 GitHub Pages。

## 用 Claude Code 上傳

在本資料夾開 Claude Code，貼上下面這段（`cope-survey` 可換成你要的 repo 名稱）：

> 請把這個資料夾上傳到我的 GitHub 並部署成 GitHub Pages：
> 1. `git init`，分支用 `main`，提交全部檔案（.gitignore 已排除 node_modules 與 dist）。
> 2. 用 `gh repo create cope-survey --public --source=. --push` 建立公開 repo 並推送。
> 3. 開啟 Pages 並指定來源為 GitHub Actions：
>    `gh api -X POST repos/{owner}/cope-survey/pages -f build_type=workflow`
>    （若回報已存在，改用 `-X PUT` 同一指令）。
> 4. 用 `gh run watch` 等 Actions 跑完，告訴我網址（https://帳號.github.io/cope-survey/）。
> 如果 Actions 因 action 版本過舊失敗，請把 `.github/workflows/deploy.yml` 裡的版本升到最新後重推。

需要事先安裝並登入 GitHub CLI（`gh auth login`）。

## 之後改版

把新的 `src/COPESurveyRecorder.jsx` 覆蓋進來，commit 後 push，約 1–2 分鐘自動上線。手機上重開 App 即會更新。

## 加到 iPhone 主畫面

Safari 開啟網址 → 分享 → 加入主畫面。

## 注意

- 免費帳號的 GitHub Pages 需公開 repo。公開的只有程式碼；現場資料、照片都存在手機本機，不會進 repo。
- 換網址等於新 App：舊版（如 Netlify）資料不會自動帶過來。請先在舊版逐標的「下載 JSON」，到新版「掃 JSON 回填」。照片無法用 JSON 搬移，建議手上案子先匯出 ZIP 結案再切換。

## 本機開發

```bash
npm install
npm run dev     # 開發
npm run build   # 產生 dist/
```
