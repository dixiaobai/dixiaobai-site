# 莜誉 youyu-agent 介绍页

零依赖静态单页，位于 `youyu-agent/site/`。没有外部字体、统计脚本或构建步骤，整个目录可以直接上传/拖拽到任意静态托管。

## 文件

| 文件 | 作用 |
|---|---|
| `index.html` | 页面结构与文案（含 SEO / Open Graph 元信息、核心机制、能力、细节与 FAQ） |
| `styles.css` | 视觉与响应式样式（含记忆治理、检察官、任务板与浏览器预览视觉） |
| `app.js` | 任务演示切换、能力标签页、记忆星海 Canvas 演示、命令复制 |
| `assets/logo.png` | 品牌图标 |
| `assets/favicon.ico` | 浏览器标签图标 |
| `assets/og-cover.png` | 1200×630 社交分享封面 |
| `games/hextech-trial/` | 莜誉开发的纯前端小游戏《海克斯闯关》（`index.html` / `style.css` / `game.js` / `preview.png`） |
| `_headers` | Cloudflare Pages / Netlify 可识别的安全与缓存响应头 |
| `.nojekyll` | GitHub Pages 原样发布 |
| `robots.txt` | 允许搜索引擎收录 |

## 本地预览

直接双击打开 `site/index.html` 即可；需要 http 预览时（例如测试复制按钮的 Clipboard API）：

```powershell
cd D:\桌面\En-mini\youyu-agent
python -m http.server 8080 --directory site
# 打开 http://127.0.0.1:8080
```

## 站点域名

正式域名为 `https://dixiaobai.com/`。`index.html` 中的 `og:image`、`og:url`、`canonical` 已统一指向该域名：

```text
https://dixiaobai.com/
https://dixiaobai.com/assets/og-cover.png
```

## 部署方式

### 方式一：Cloudflare Pages（推荐，免费 HTTPS + 全球加速）

1. 登录 Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages**。
2. 最省事：选择 **Direct Upload**，把 `youyu-agent/site/` 目录里的全部文件拖进去上传。
3. 也可以在 **Connect to Git** 中选你的仓库：
   - Build command 留空
   - Build output directory 填 `youyu-agent/site`（如果仓库根是 `En-mini`）
4. 部署完成后进入项目的 **Custom domains**，添加你买的域名：
   - 如果域名 DNS 托管在 Cloudflare：一键添加 CNAME / 自动接管；
   - 如果 DNS 在其他注册商：按页面提示给 `www` 加 CNAME 到 `xxx.pages.dev`；根域名 `@` 可用 Cloudflare 的 CNAME Flattening 或 A 记录指向页面给出的 IP。
5. HTTPS 证书由 Cloudflare 自动签发。

### 方式二：Netlify（拖拽最快）

1. 打开 Netlify → **Sites** → 把 `site/` 文件夹直接拖到 Deploy 区域（或连接 Git 仓库，Publish directory 填 `youyu-agent/site`，Build command 留空）。
2. **Domain management** → **Add a domain**，按提示在你的域名注册商处添加 CNAME / A 记录。
3. Netlify 自动签发 Let's Encrypt 证书；`_headers` 会自动生效。

### 方式三：Vercel

1. Vercel Dashboard → **Add New** → **Project** → 导入仓库。
2. Framework Preset 选 **Other**；Root Directory 选 `youyu-agent/site`；Build Command 留空；Output Directory 保持 `.`。
3. Deploy 后在 **Settings → Domains** 添加你的域名，并按提示在 DNS 服务商添加记录。

### 方式四：自己的服务器 / Nginx

把站点文件传到服务器：

```powershell
scp -r .\site\* user@你的服务器IP:/var/www/youyu/
```

Nginx 示例：

```nginx
server {
    listen 80;
    server_name example.com www.example.com;
    root /var/www/youyu;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }

    location /assets/ {
        expires 7d;
        add_header Cache-Control "public";
    }
}
```

DNS 把域名 A 记录指向服务器 IP，再用 Certbot 配 HTTPS：`certbot --nginx -d example.com -d www.example.com`。

### 方式五：GitHub Pages

最简单的做法是新建一个站点仓库，把 `site/` 里的文件放到仓库根目录，然后在仓库 **Settings → Pages** 选择 `Deploy from a branch: main / (root)`。已在目录中放置 `.nojekyll`，会原样发布。

## 部署后检查

- 打开 `https://你的域名/`，确认桌面和手机宽度都正常；
- 检查 `https://你的域名/assets/og-cover.png` 可直接访问；
- 确认首页源码里的 canonical / `og:url` 已是最终域名；
- 分享链接到聊天工具时，预览标题与封面来自 `og:*` 标签。

## 修改内容

- 文案与链接：改 `index.html`
- 配色（松墨绿 / 纸面 / 印章）与排版：改 `styles.css` 顶部 `:root` 变量
- 首屏四个演示任务：改 `app.js` 里的 `DEMOS`
- 记忆星海演示的数据与画布逻辑：改 `app.js` 里的 `SEA_MEMORIES` / `initMemorySea()`
- 重点区「检察官实时盯场，记忆自己整理提纯」：改 `index.html` 的 `#focus` 与 `styles.css` 的 `记忆与检察官重点区` 段
- 「核心机制」区（工作区技能隔离 / Agent 角色卡 / Git 工作树 / 共享任务板）：改 `index.html` 的 `#core` 与 `styles.css` 的 `Core mechanisms` 段
- 能力标签页、细节卡片与收尾介绍（浏览器预览、电脑操作授权、记忆治理与协作）：改 `index.html` 的 `#capabilities` / `#details` / `#about` 与对应样式
- Agent 小游戏展示区与试玩入口：改 `index.html` 的 `#game`、`styles.css` 的 `Agent-made game` 段；小游戏本体位于 `games/hextech-trial/`
- 之后如果替换品牌图，同时更新 `assets/logo.png`、`assets/favicon.ico` 与 `assets/og-cover.png`
