# 轻译 (Lite Translate)

一个轻量的浏览器翻译扩展（Chrome Manifest V3）。点击工具栏图标即可在弹窗中完成翻译，支持谷歌、微软、自定义 AI 三种翻译引擎，并附带临时记录板与朗读功能。

## 功能特性

- **三种翻译引擎**
  - 谷歌翻译：无需配置，开箱即用
  - 微软翻译：需在设置页填写 API Key（可选区域）
  - 自定义 AI：任意 OpenAI 兼容接口（Base URL + API Key）
- **17 种语言**，支持自动检测源语言、一键交换语言
- **自动翻译**：开启后输入停顿 500ms 自动触发
- **结果工具**：复制结果、朗读译文（Web Speech API）
- **记录板**：弹窗内第二个标签页，可随手记录临时内容（本地存储，上限 4000 字符，防抖自动保存）
- **中英双语界面**：默认简体中文（`zh_CN`），自动跟随浏览器语言切换为英文
- 设置通过 `chrome.storage.sync` 在登录的浏览器间同步；记录仅保存在本地

## 安装使用

本扩展未上架应用商店，需以开发者模式加载：

1. 下载或克隆本仓库
2. 打开 `chrome://extensions`（Edge 为 `edge://extensions`）
3. 开启右上角「开发者模式」
4. 点击「加载已解压的扩展程序」，选择本项目根目录
5. 点击工具栏中的扩展图标即可开始翻译

## 引擎配置

点击弹窗右上角齿轮（或扩展详情页的「扩展选项」）进入设置页：

| 引擎 | 需配置 | 说明 |
| --- | --- | --- |
| 谷歌 | 无 | 直接可用 |
| 微软 | API Key、区域 | Azure Translator 订阅密钥，区域如 `eastasia` |
| 自定义 AI | Base URL、API Key | OpenAI 兼容的 `/chat/completions` 接口，URL 会自动补全 `/v1/chat/completions` 后缀，模型固定为 `gpt-4o-mini` |

未配置密钥的引擎在弹窗中不可选，切换时会提示「未配置密钥」。

## 项目结构

无构建步骤，全部为原生 ES Modules，改完代码在扩展管理页刷新即可生效。

```
├── manifest.json          # MV3 清单：权限、入口、图标
├── background.js          # Service Worker，处理 TRANSLATE_TEXT 消息，读取设置后调用翻译引擎
├── translate-engines.js   # 核心模块：默认设置、语言表、三个引擎的请求与超时/错误处理
├── popup.html/css/js      # 弹窗 UI：翻译、记录两个标签页
├── options.html/css/js    # 设置页：密钥与自动翻译开关
├── _locales/              # i18n 文案（zh_CN、en）
└── icons/                 # 16 / 48 / 128 图标
```

调用链：`popup.js` → `chrome.runtime.sendMessage` → `background.js` → `translate-engines.js`。翻译请求统一由 Service Worker 发起，自带 10 秒超时与错误透传。

## 权限说明

- `storage`：保存设置（sync）与记录（local）
- `https://translate.googleapis.com/*`、`https://api.cognitive.microsofttranslator.com/*`：访问内置翻译服务
- `http://*/*`、`https://*/*`：允许将任意域名配置为自定义 AI 的 Base URL

## 开发

- 代码风格由 ESLint 约束（单引号、分号、2 空格缩进）：

  ```bash
  npx eslint .
  ```

- 修改后请在 `chrome://extensions` 中点击扩展卡片上的刷新按钮，并重新打开弹窗
- 新增界面文案时，需同时在 `_locales/zh_CN/messages.json` 与 `_locales/en/messages.json` 中补充，代码内的 `FALLBACK_MESSAGES`（中文兜底）也应同步更新
