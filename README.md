# Panda 项目中心（pandaweb）

Panda 全部项目的统一门户：浏览器插件、电脑软件、Mac 软件、iOS 软件、安卓软件，首页搜索 + 按热度排名的项目热门推荐。

- 线上地址：<https://pandaq1.github.io/pandaweb/>
- 托管方式：GitHub Pages（`main` 分支根目录，纯静态，无构建服务）

## 信息架构

- **首页**（`#/`）：第一屏是一条搜索框（实时筛选，结果按热度从高到低）；往下是「项目热门推荐」，按热度从高到低排名、从左往右逐行陈列；再往下是按合集浏览。
- **导航栏**：第一个是网站图标（点击回首页）→ 合集导航（浏览器插件 / 电脑软件 / Mac 软件 / iOS 软件 / 安卓软件）→ 右侧「账号登录」「隐私政策」。
- **合集页**（`#/c/<合集id>`）：该合集的项目按热度从高到低排名、从左往右逐行陈列；没有项目的合集显示占位说明。
- **项目详情**（`#/p/<项目id>`）：功能、权限、安装步骤、下载与隐私政策入口。
- **隐私政策**（`privacy.html`）：按模块分页 —— `?m=browser|desktop|mac|ios|android` 分别对应浏览器插件模块 / 电脑软件模块 / Mac 软件模块 / iOS 软件模块 / 安卓软件模块；`?p=<项目id>` 是单个项目的完整政策。

## 文件结构

| 文件 | 作用 |
| --- | --- |
| `index.html` | 首页（SPA 入口，hash 路由：`#/`、`#/c/<合集id>`、`#/p/<项目id>`） |
| `privacy.html` | 隐私政策：按模块（`?m=`）与单项目（`?p=`） |
| `account.html` | Panda 账号 / 会员 / 兑换码（Supabase Auth） |
| `assets/ui.js` | 组件层：转义、图标、合集导航、页脚、chips、商店小按钮、安装包信息、热度/搜索、主题、复制 |
| `assets/app.js` | 路由 + 页面拼装（首页搜索 + 热门推荐 / 合集页 / 项目详情） |
| `assets/privacy.js` | 隐私政策页（模块标签 + 模块通则 + 逐项目政策） |
| `assets/fx.js` | 动效层：视差滚动、滚动入场、卡片光斑、数字滚动、顶部阅读进度（尊重 `prefers-reduced-motion`） |
| `assets/plugins.data.js` | **自动生成**的站点数据（`PANDA_SITE` / `PANDA_CATEGORIES` / `PANDA_PLUGINS` / `PANDA_PROJECTS`） |
| `data/plugins.json` | **手写**的内容源：`site`、`categories`（合集 + 模块隐私政策）、`plugins`（浏览器插件）、`projects`（其他类型的项目） |
| `downloads/` | 安装包（`<插件id>-v<版本>.zip` 与固定链接 `<插件id>-latest.zip`） |
| `tools/build.mjs` | 扫描压缩包 → 取最高版本 → 落地下载文件 + 生成数据（含合集与热度排序） |
| `tools/check-site.mjs` | 站点自检（DOM 垫片里真实跑前端脚本：结构 / 搜索 / 排序 / 模块 / 链接 / 样式类） |
| `tools/serve.mjs` | 本地预览服务器 |
| `tools/deploy.mjs` | 走 GitHub REST API 发布（不需要本地 git） |

## 数据规则

- 每个项目必须有 `category`（合集 id）和 `heat`（热度，数字，越大越靠前）。所有列表（首页热门推荐、合集页、搜索结果）都按 `heat` 从高到低排序。
- 合集在 `data/plugins.json` 的 `categories` 里定义：`id`、`name`、`moduleName`（隐私政策模块名）、`icon`、`desc`、`privacy`（该模块的通则）。
- `plugins` 是浏览器插件（会扫描压缩包生成下载信息）；`projects` 是其他类型的项目（不需要压缩包，直接写内容）。
- 当前 5 个合集：`browser` 浏览器插件、`desktop` 电脑软件、`mac` Mac 软件、`ios` iOS 软件、`android` 安卓软件。

## 新增一个浏览器插件（标准流程）

1. 插件打包，把 zip 放进 `D:\桌面\ai压缩包`（文件名随意，脚本只认包内 `manifest.json` 的 `name` / `version`）。
2. 在 `data/plugins.json` 的 `plugins` 数组里加一条，至少要写：
   - `id`：英文短横线命名，决定下载文件名与路由，例：`video-control`
   - `match`：用于匹配压缩包的名称片段（按 `manifest.name` 模糊匹配）
   - `name` / `shortName` / `tagline` / `summary`
   - `category`：`browser`；`heat`：热度数字
   - `features`、`permissions`、`privacy`、`membership`、`badges`、`stores`、`minBrowser`
3. 运行构建：

   ```powershell
   node tools/build.mjs          # 生成 assets/plugins.data.js、复制下载包、更新 downloads/README.md
   node tools/check-site.mjs     # 自检
   ```

4. 本地预览：`node tools/serve.mjs`，打开 <http://127.0.0.1:8123/>。
5. 发布：把改动推到 `main`（GitHub Pages 会自动更新）。

> 版本号永远以压缩包里的 `manifest.json` 为准：目录里同时存在多个版本时，脚本按语义化版本比较后取最高那个，并自动把旧的同插件包从 `downloads/` 移除。
>
> 在没有压缩包目录的环境（如 Mac 上只改文案 / 合集 / 热度）也可以运行 `node tools/build.mjs`：脚本会复用已有 `assets/plugins.data.js` 里的版本、大小、SHA-256，只重新生成内容与排序。

## 新增一个其他类型的项目（电脑软件 / Mac / iOS / 安卓）

在 `data/plugins.json` 的 `projects` 数组里加一条：`id`、`category`（`desktop` / `mac` / `ios` / `android`）、`heat`、`name`、`shortName`、`tagline`、`summary`，可选 `icon`、`badges`、`features`、`permissions`、`privacy`。然后运行 `node tools/build.mjs` 即可出现在对应合集与热门推荐里。

## 关于「点击就自动装进浏览器」

浏览器不允许网页静默安装扩展（`chrome.webstore.install()` 早在 Chrome 71 被移除），所以只能二选一：

- **商店安装**：上架 Edge 加载项 / Chrome 网上应用店后，在 `data/plugins.json` 对应插件里填 `stores.edge.url` / `stores.chrome.url`，页面上的灰色卡片就会变成「一键安装」按钮。
- **zip 直链下载 + 开发者模式**：始终可用，无需审核，但不会自动更新。

## 发版检查清单

- [ ] 新包已放进 `D:\桌面\ai压缩包`，且包内根目录直接是 `manifest.json`
- [ ] `node tools/build.mjs` 输出的版本号 = 你刚打的版本，热度排行符合预期
- [ ] `node tools/check-site.mjs` 全绿
- [ ] 首页卡片、插件页下载卡、`downloads/README.md` 三处版本号一致（脚本统一生成，正常不会不一致）
- [ ] 推送后在线上点一次「下载 vX」确认文件能下
