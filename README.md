# Yu. · Sileo 软件源

[打开软件源主页](https://x1y52.github.io/repo/) · [上传 deb](https://github.com/x1y52/repo/upload/main/debs) · [部署记录](https://github.com/x1y52/repo/actions)

在 Sileo → 软件源 → + 中粘贴 `https://x1y52.github.io/repo/`。

维护：将有权公开分发的 `.deb` 上传到 `debs/` 并提交到 `main`。GitHub Actions 自动生成索引、校验值与首页并发布到 Pages。更新插件请提高包内 Version，保留不同版本时使用不同文件名。不要上传私密数据。

## 手机上添加插件详情

[新建介绍](https://github.com/x1y52/repo/new/main/descriptions) · [上传截图与横幅](https://github.com/x1y52/repo/upload/main/screenshots) · [单独写更新日志](https://github.com/x1y52/repo/new/main/changelogs)

1. 只上传 deb 即可生成 Sileo 原生详情和网页详情。脚本读取包内介绍，写入新索引的 SileoDepiction、Depiction，不修改原包。首页按软件包版本列出链接。
2. 自定义时，假设上传 `Example_1.0.deb`，在 `descriptions/` 新建 `Example.md`，填入下面的模板，编辑后提交至 main。用 deb 第一个下划线前的名字（大小写一致），也可用包标识（优先）、不带 .deb 的完整文件名，或去掉空格的显示名。避免用相同前缀匹配不同插件。
3. 将 `Example-1.png`、`Example-2.png` 和横幅 `Example-banner.jpg` 一起上传到 `screenshots/`。也支持 `screenshots/Example/1.png` 和 `screenshots/Example/banner.jpg`。支持 PNG、JPG、WebP。截图按数字排列，建议用竖图，横幅建议宽高比 2:1。
4. 可省略更新日志，也可写在 `changelogs/Example.md`，介绍文件内的 `## 更新日志` 优先。插件更新日期取 deb 最近一次提交日期（北京时间）。在 [Actions](https://github.com/x1y52/repo/actions) 显示成功后刷新 Sileo。

```markdown
兼容系统：填写实测的 iOS 版本

写一句插件简介。

### 主要功能
- 功能一
- 功能二

## 更新日志
### 1.0
- 首次发布
```

图片、文档及 deb 在此仓库内均公开。提交前请检查截图是否包含隐私信息。
