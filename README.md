# FLASH 1214 — Case Study 001

一个为《小派 Plus（Pi Plus）踢球策略训练报告》手工搭建的静态展示站。

**在线地址：** https://aaconad.github.io/flash1214-showcase/  
**仓库地址：** https://github.com/aaconad/flash1214-showcase

> 教一台机器人，踢出第一脚。

站点把报告里的环境搭建、训练曲线、MuJoCo 回放、119→22 ONNX、两套关节顺序、10 个排障记录和真机部署路线，组织成一条完整的叙事。内容数据全部来自 `report_kick_20261214/report.md`；未验证的真机事项在页面中被明确标注为 `OPEN`。

## 运行

无需安装依赖，本项目只使用浏览器原生能力。需要 Node.js 18+：

```bash
cd flash1214_showcase
node serve.mjs
# 打开 http://127.0.0.1:4173/
```

也可以指定端口：

```bash
PORT=8080 node serve.mjs
```

`serve.mjs` 是一个零依赖静态服务器，带 HTTP Range 支持。这样 MuJoCo 回放的 MP4 才能拖动进度条；直接用 `python3 -m http.server` 也能预览，但浏览器无法对它做视频跳转。

## 站点结构

| 区块 | 内容 |
|---|---|
| Hero | 主标题、关键数字、策略回放画面与生成式等高线背景 |
| 01 / Brief | 任务背景、现场硬件条件、四项能力、六节点链路 |
| 02 / Evidence | 可交互训练曲线、最终指标、终止比例、MuJoCo 回放、12 帧逐帧查看器、原始记录大图、未完成项说明 |
| 03 / System | 22 关节 Policy / Device 顺序映射、10 条排障手记、可复制复现命令 |
| 04 / Next | 「先走 2 米再踢球」部署建议、已完成 / 待确认清单 |
| Footer | 原始报告入口与来源说明 |

## 交互

- 首屏等高线生成场；卡片 3D 倾斜、磁吸按钮和自定义光标
- 训练曲线可在 `Mean reward` / `Episode length` 间切换，悬停查看采样点
- MuJoCo 回放：进入视口自动播放，支持暂停、拖动、全屏；手机端使用上下堆叠的竖版视频
- 12 帧动作序列：播放 / 暂停 / 拖动
- 关节映射：悬停高亮对应连线；小屏直接显示每列的映射编号
- 10 条排障记录：可展开的现象 / 修复
- 终端命令：切换 `train.py` / `sim2sim_record.py` / `tensorboard`，一键复制
- 原始记录图点击放大（`<dialog>` 灯箱）
- 完整响应式布局、键盘焦点样式与 `prefers-reduced-motion` 支持

## 目录

```
flash1214_showcase/
├── index.html
├── styles.css
├── main.js
├── serve.mjs
├── package.json
├── report.md                 # 原始报告副本
└── assets/
    ├── fonts/                # Archivo / JetBrains Mono / Instrument Serif（拉丁子集）
    ├── images/               # 报告原图、页面用帧、og-cover.jpg
    └── media/                # 由报告 GIF 转出的 MP4 与海报
```

中文字体使用系统字体栈（Noto Sans CJK SC / 苹方 / 微软雅黑），拉丁字体已自托管，离线也能正常显示。

## 素材来源

- 全部训练指标、曲线抽样、排障记录、关节顺序与部署细节：`report_kick_20261214/report.md`
- 页面图片：`report_kick_20261214/images/` 中的原报告图片
- 视频：由报告中的 `05_kick_compare.gif` 转码；竖版视频由同一 GIF 的左右画面上下拼接而成，用于手机端阅读
- 训练指标面板与「参考 vs 策略」对照图以报告原图呈现，未经修改

## 验证

- 已在桌面 1440×900、1024 宽度、768 宽度与手机 390×844 / 360×740 视口检查，无横向溢出、无控制台错误
- 视频进度拖动依赖 Range 请求，`serve.mjs` 已提供并实测可用
- axe-core WCAG 2 A/AA 自动审计：0 项违规（复杂渐变背景下的对比度检测为 incomplete）
- 已检查 `prefers-reduced-motion`：关闭自动播放、生成背景与装饰动画

## 说明

本站是报告的可视化展示，不构成对真机部署完成度的声明。页面、页脚和「The Fine Print」区块都保留了原始报告中的未完成项与精度差距说明。
