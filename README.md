# ERROR 408 // 故障放映室

把 `error408.sb3` 中的内嵌视频还原成不依赖 Scratch、TurboWarp 或任何在线服务的静态网页播放器，可直接部署到 GitHub Pages。

## 页面内容

- `index.html`、`styles.css`、`app.js`：单页播放器，无运行时依赖、无外部字体或 CDN 请求。
- `assets/error408-1080.mp4`：从 SB3 变量中无损提取并重排为 `faststart` 的原始 1080p 成片（约 56.8 MB，H.264 + AAC）。
- `assets/error408-720.mp4`：为手机和慢速网络准备的 720p 省流版本（约 23.8 MB）。
- `assets/poster.webp`：开场封面（约 106 KB）。
- `.github/workflows/pages.yml`：GitHub Pages 自动部署工作流。
- `.nojekyll`：关闭 Jekyll 处理，原样发布静态文件。

## 功能

- 点击开场按钮播放，带缓冲、错误、播放结束状态。
- 自绘控制条：播放/暂停、进度与缓冲、音量、倍速、画质、画中画、全屏。
- 自动画质会结合屏幕宽度、内存与网络省流状态选择 1080p 或 720p，也可手动锁定。
- 9 个故障章节，点击即可跳转；播放时自动高亮当前段落并更新进度。
- 键盘操作：`K` / 空格播放暂停，`J` / `L` 前后 10 秒，方向键前后 5 秒，`M` 静音，`F` 全屏，`R` 重播，`↑` / `↓` 调音量，数字键 `0–9` 按比例跳转。
- 支持 Media Session（手机锁屏控制）、画中画、系统“减少动态效果”偏好和窄屏布局。
- 音量与画质偏好保存在浏览器本地，不上传任何数据。

## 部署到 GitHub Pages

1. 新建一个 GitHub 仓库。
2. 把本目录内的全部文件（包括 `.github` 和 `.nojekyll`）放到仓库根目录。
3. 提交并推送到 `main` 分支。
4. 打开仓库的 **Settings → Pages**，将 **Source** 设为 **GitHub Actions**。
5. 等待 **Actions** 中的 `Deploy ERROR 408 to GitHub Pages` 完成。

站点地址通常是：

```text
https://<你的 GitHub 用户名>.github.io/<仓库名>/
```

如果仓库名本身是 `<用户名>.github.io`，地址就是 `https://<用户名>.github.io/`。

也可以不用 Actions：在 **Settings → Pages** 选择 **Deploy from a branch**，分支选 `main`、目录选 `/ (root)` 即可。

## 本地预览

视频需要 HTTP Range 请求才能可靠拖动。不要直接双击 `index.html`，在目录中启动任意静态服务器即可，例如：

```powershell
npx serve .
```

浏览器打开终端给出的本地地址。

整个目录约 80.8 MB，包含两份画质；每个单文件都低于 GitHub 的 100 MB 限制，仓库适合直接推送和发布。

## 说明

原始 `error408.sb3` 使用 TurboWarp 扩展 `lmsVideo`：将 79 MB 的 `data:video/mp4;base64,...` 变量载入播放器，在 960 × 540 画布上播放约 112 秒视频，结束后关闭窗口。本网页保留同一段成片，并把结束动作改成可访问的“重新播放”，避免浏览器禁止脚本关闭非脚本打开的标签页。

视频版权归原项目作者所有；本目录只做格式还原与网页播放器实现。
