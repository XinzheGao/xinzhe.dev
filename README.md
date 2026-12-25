# xinzhe.dev

[简体中文](https://xinzhe.dev) · [English](https://xinzhe.dev/en) · [日本語](https://xinzhe.dev/ja) · [关于本站](https://xinzhe.dev/about)

## 关于本站

[xinzhe.dev](https://xinzhe.dev) 是一个基于 Next.js 与 Notion 构建的多语言个人网站，用于记录技术实践、学术研究、个人项目与日常思考。

本站采用前端展示与内容管理分离的架构，由 Notion 管理原文，Git 保存译文，Vercel 负责部署。

在设计上，本站遵循简洁、克制的视觉原则，注重信息层级、排版细节与跨设备阅读体验。

## 技术架构

| 模块 | 技术选型 | 主要职责 |
| --- | --- | --- |
| 页面与路由 | Next.js 16 App Router、React 19 | 服务端渲染、多语言路由与 API |
| 界面与动效 | Tailwind CSS 4、Framer Motion | 响应式布局、主题切换与页面过渡 |
| 内容管理 | Notion API | 读取页面、正文块与发布状态 |
| 自动翻译 | GitHub Actions、DeepSeek | 检测内容变更、生成与更新译文 |
| 技术写作 | Mermaid、Sugar High | 图表渲染与代码高亮 |
| 私信 | Notion、Resend | 留言存储与邮件通知 |
| 部署与域名 | Vercel、Cloudflare | 应用部署与 DNS 解析 |

## 内容如何发布

自动翻译默认关闭。现有译文和三语切换继续可用。文章地址同步独立运行，不调用翻译模型。下图展示启用翻译后的流程。

```mermaid
flowchart TD
    N[Notion 中文原文] --> A[GitHub Actions 检测变更]
    A -->|需要翻译| D[DeepSeek 翻译]
    D --> T[Git 版本管理的译文目录]
    N -->|已发布内容| R[Next.js 服务端渲染]
    T -->|读取目标语言译文| R
    R --> P[中文、英文与日文页面]
```

### 内容管理与稳定链接

文章、作品和随想分别使用独立的 Notion 数据库。网站通过记录编号识别内容，因此修改标题或调整文章合集时，已有链接仍然有效。正文由 React 组件直接渲染 Notion 内容块，保留代码、表格与嵌套列表的结构。

### 多语言与人工校订

中文使用默认路径，英文和日文分别使用 `/en` 和 `/ja` 前缀。三种语言共用页面组件。翻译任务通过内容哈希识别变更，支持人工修订与锁定。目标语言的译文尚未发布时，页面显示中文原文并提示读者。

学术页面单独管理论文题名、作者顺序、会议与原文链接。翻译任务仅补充缺失的英文和日文摘要，优先保留作者提供的译文。

### 阅读与发现

网站支持浅色、深色与跟随系统三种主题。技术文章中的 Mermaid 图表进入视口后按需加载，渲染失败时保留源码。读者可通过 RSS 订阅更新，搜索引擎可通过站点地图和多语言元数据发现公开页面。

## 技术文档

- [基于 Next.js 与 Notion 的个人博客设计与实现](https://xinzhe.dev/writing/post-33)
- [基于 LLM 的多语言内容自动翻译与发布系统设计与实现](https://xinzhe.dev/writing/post-34)
- [基于 Next.js 的私信系统设计与实现](https://xinzhe.dev/writing/post-19)

[部署说明](docs/deployment.md) · [多语言配置](docs/multilingual.md) · [翻译管理](docs/translation-admin.md) · [更新日志](https://xinzhe.dev/about#changelog)

## 本地运行

需要 Node.js 24.x 和 npm，具体版本见 `.nvmrc` 与 `package.json`。

```sh
npm ci
cp .env.example .env.local
npm run dev
```

启动前在 `.env.local` 填写自己的配置，本地访问 [localhost:3000](http://localhost:3000)。

- 创建 Notion 集成，设置 `NOTION_API_TOKEN`，并授予对应数据库的读取权限。
- 内容分为文章、作品、随想、导航页面、关于、旅程、学术与更新日志等数据源，在环境变量中配置各库 ID。
- 在 `src/lib/site.js` 修改站点名称、头像与社交链接，通过 `NEXT_PUBLIC_SITE_URL` 设置站点地址。
- 草稿预览与手动刷新缓存需分别配置 `NOTION_PREVIEW_SECRET`、`NEXT_REVALIDATE_SECRET`。

AI 翻译、阅读统计和分析服务按需配置，变量说明见 [.env.example](.env.example)。密钥仅保存在本地环境文件或部署平台中。

## 内容与结构

文章、作品和随想各自使用独立的 Notion 记录，正文直接写在页面中。公开内容按发布状态、日期和链接名校验；RSS 与站点地图只收录公开内容。

三个内容库的「链接名」由 Notion 自动编号生成，无需手填，修改标题也不会改变网址：

| 内容库 | 「编号」前缀 | 链接示例              |
| ------ | ------------ | --------------------- |
| 文章   | `post`       | `/writing/post-1`     |
| 作品   | `project`    | `/projects/project-1` |
| 随想   | `thought`    | `/thoughts/thought-1` |

每个库添加「编号」（Notion ID 属性），设置对应前缀；「链接名」使用公式
`lower(format(prop("编号")))`。两项属性都在视图和页面详情中隐藏，网站仍读取公式结果。编号由 Notion 分配且固定，删除记录可能留下断号，不能按行数重新计算。导航页面库继续使用文本链接名（如
`home`、`about`）。

更新日志库使用 `NOTION_CHANGELOG_DATA_SOURCE_ID`，在 Vercel 和 GitHub Actions 变量中分别配置。填写「标题」「更新日期」和正文，将「状态」改为「已发布」。「编号」为 Notion 自动编号。仅在 `/about#changelog` 中按日期倒序展示，每次加载五条。翻译任务使用 `changelog` 和 `log-编号`，不生成独立网址。

学术库使用 `NOTION_RESEARCH_DATA_SOURCE_ID`，仅读取「已发布」。填写论文标题、发表时间（YYYY 或 YYYY/MM）、发表会议、作者（按顺序以「；」分隔）、论文语言、论文原文、链接名和至少一份摘要。只需填写中文摘要，自动任务会补齐空缺的英文、日文摘要并存入网站翻译目录。Notion 中已填写的译文始终优先，不会被改写。会议简称与编号、来源、起始页、结束页及 DOI 可选。已收录论文应保持原链接名。未配置或查询失败时使用 `papers.mjs` 中的公开快照，撤稿时须同步移除快照中的记录。

```text
src/app/          页面、路由与接口
src/components/   界面组件与 Notion 正文渲染
src/lib/          内容读取、主题与多语言逻辑
scripts/          翻译与维护任务
translations/     译文与任务配置
tests/            自动化测试
docs/             配置与维护说明
```

中文使用原路径，英文与日文分别使用 `/en`、`/ja` 前缀。网页访问只读取已有译文，翻译任务与页面请求分开执行。配置方式见
[多语言说明](docs/multilingual.md)与[翻译管理说明](docs/translation-admin.md)。

## 检查与构建

```sh
npm test
npm run lint
npm run build
npm start
```

## Mermaid 图表

在 Notion 中创建代码块，将语言设为 Mermaid，直接粘贴图表定义（不含 Markdown 围栏）。可在图表中使用 `accTitle` 和 `accDescr` 提供无障碍说明。示例：

```mermaid
flowchart LR
  accTitle: 文章发布流程
  A[草稿] --> B[审核] --> C[发布]
```

图表进入视口时才会按需加载 Mermaid，并跟随浅色、深色或系统偏好重新绘制。窄屏可在图内横向滚动。展开「查看源码」即可复制原文。渲染失败时自动显示源码。图表以静态 SVG 图片呈现，不执行图内点击回调。

## 致谢

感谢以下开源项目为本站的设计与实现提供灵感。

- [onur.dev](https://github.com/suyalcinkaya/onur.dev) — 界面设计与交互体验
- [Notionic](https://github.com/izuolan/notionic) — Notion 内容管理与后端设计
- [NotionNext](https://github.com/notionnext-org/NotionNext) — 博客架构与内容发布机制

## License

[MIT License](LICENSE.txt)
