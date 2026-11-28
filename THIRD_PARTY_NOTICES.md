# 参考与第三方代码

- V2 工作台的菜单、账户弹层、文件夹造型和局部交互源自用户选定的 Lucian UX/UI Prompt #040/#408/#440/#450，MIT，Copyright (c) 2026 Seokwoooo。原始素材和许可保留于 design-demos/workbench-folders-v2/vendor；正式样式与文件夹 SVG 保留来源注释。图标沿用该目录的 Lucide SVG（ISC），分发保留 vendor 中的许可文件。

- markdown-it 15.0.3：MIT。聊天 Markdown 解析采用本地浏览器构建；分发时保留 node_modules/markdown-it/LICENSE。源码：https://github.com/markdown-it/markdown-it 。
- DOMPurify 3.5.0：上游提供 Apache-2.0 或 MPL-2.0 双许可，本项目选择 Apache-2.0。聊天生成的 HTML 经其清理；分发时保留 node_modules/dompurify/LICENSE。源码：https://github.com/cure53/DOMPurify 。

- KaTeX 0.19.1：MIT，Copyright (c) 2013-2020 Khan Academy and other contributors。聊天公式使用本地 KaTeX 与 auto-render，分发时保留 node_modules/katex/LICENSE；其字体随包按上游许可分发。源码：https://github.com/KaTeX/KaTeX 。

项目自身的开源许可证由用户确认后选定；本文件不代替各依赖许可证。

- Mozilla PDF.js / pdfjs-dist 6.5.438：Apache-2.0，Copyright Mozilla Foundation。PDF 阅读使用此库，`prototype/documents.css` 包含其 TextLayer 样式子集并注明来源。源码与许可证：https://github.com/mozilla/pdf.js 。随分发需保留上游 LICENSE/NOTICE 与相关第三方声明。
- Electron 45.4.1：MIT；Chromium、Node.js 等组件另有第三方许可。原生窗口与 `webContents.capturePage` 采用官方 API。源码：https://github.com/electron/electron 。打包时应保留 Electron 分发所含 LICENSE 和 LICENSES.chromium.html。
- 公共领域油画的来源与归属见 `prototype/assets/ATTRIBUTION.md`。
- 界面山峦纹理为程序生成，未复制用户提供的参考暗纹图片。
- Times New Roman / SimSun 仅引用本机安装字体，不再分发字体文件。

参考官方模型协议实现调用，没有复制第三方 ChatGPT 网页客户端或提取浏览器 Cookie。
