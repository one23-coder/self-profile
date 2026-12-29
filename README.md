# 裴家祥的产品作品集

Vue 3、Three.js 和 Vite 构建的小岛作品集。作品馆提供 OnePhoto 途见、SafeOnboard 安途和反诈助手的交互演示与原界面截图。演示使用示例数据。

## 本地运行

使用 Node.js 22.22.2 或更新的兼容版本，在项目根目录执行以下命令。

```sh
npm ci
npm run dev
```

执行 `npm run build` 进行类型检查并构建到 `dist`，再用 `npm run preview` 预览。唱片店播放六首站内 MP3，文件位于 `public/audio/music/playback`，对应封面位于 `public/audio/music/covers`。Vite 只复制歌单列出的文件。访客添加的音频只在当前标签页播放。

《time machine》的封面来自音频内嵌图片，其余封面按 Apple Music 的发行版本匹配，包括[刻在我心底的名字](https://music.apple.com/tw/album/1528149434)、[年少有为](https://music.apple.com/tw/album/1411387580)、[薛之谦](https://music.apple.com/tw/album/1789061389)、[鱼仔](https://music.apple.com/tw/album/1238558199) 和[浴室 (2019 Reprise)](https://music.apple.com/tw/album/1482252439)。

## Cloudflare Pages

在 Workers & Pages 中创建 Pages 项目并[连接 GitHub](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/)。选择 `one23-coder/self-profile`，生产分支为 `main`，根目录保留默认值。

| 配置 | 值 |
| --- | --- |
| 构建命令 | `npm run build` |
| 输出目录 | `dist` |
| Node 版本 | `22.22.2` |

Pages 会从仓库根目录的 `functions/api/assistant.ts` 部署助手接口。首次部署成功后，可使用 Pages 分配的地址，或在项目的 [Custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/) 绑定已有域名。

助手默认从本地简历和项目资料匹配答案。可选的 DeepSeek 只用于识别问题所属主题。若要启用，在 Pages 的 Settings → Variables and Secrets 中添加加密 [Secret](https://developers.cloudflare.com/pages/functions/bindings/) `DEEPSEEK_API_KEY`，并重新部署。不要把密钥写进前端或提交到 Git。公开启用前建议为接口设置平台限流，代码内的计数只对单个运行实例有效。

## 验证

```sh
node scripts/test-api.mjs
node scripts/test-interactions.mjs
node scripts/test-records.mjs
npm run test:share
```

后三项需要先构建项目并在本机安装 Chrome，可用环境变量 `CHROME_PATH` 指定浏览器路径。
