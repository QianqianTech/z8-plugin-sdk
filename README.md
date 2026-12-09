# Z8 插件 SDK

为 Z8 Harness 桌面版开发用 HTML、CSS 和 JavaScript 编写的社区插件。SDK 使用 MIT 许可证，包含可运行的专注计时示例、打包工具和投稿 MCP。插件作者自行决定其代码许可证与售价。

当前可以打包并在桌面版试用示例。线上投稿、销售和结算的开放状态以 Z8 插件开发者中心为准。

## 本地开发

需要 Z8 Harness 0.1.31 或更高版本和 Python 3.9 或更高版本。

```bash
python3 pack.py examples/focus-timer focus-timer.zip --author "你的开发者名称"
```

在 Z8 桌面版打开「工具与扩展 → 插件 → 试用本地插件」，选择 ZIP，确认并打开插件页面。修改示例目录下的 `web` 文件即可定制界面。发布前，请替换清单中的 `name`，并在每次提交新版本时更新 `version`。

插件清单在 `.aiagent-plugin/plugin.json` 中。每个包可以声明 1 至 4 个 `desktopPages`，每页包含唯一的 `id`、`title`、`entry` 和 `placement`。入口必须位于 `web/`。`sidebar` 会在桌面工作区提供入口，`plugin-detail` 嵌入插件详情。

页面运行在桌面沙箱中。可以使用宿主主题 `z8-plugin://_host/theme.css`，以及沙箱中提供的 `window.z8` 页面接口。请将脚本和样式保存为同包文件。社区包当前开放独立页面与本地计算，页面 CSP 禁止直连外部网络，ZIP 仅接受 HTML、CSS、JavaScript、图片、字体和清单。压缩包最大 3 MiB，单个页面资源最大 4 MiB。

## 提交审核和定价

登录 [Z8 插件开发者中心](https://www.z8.com.cn/account/plugin-developer)。可以在网页上传 ZIP，也可以创建有效期 30 天的开发者令牌，使用 API 或 MCP 提交。令牌只显示一次，应由本地环境变量或 CI 密钥存储提供。

### HTTP API

```bash
curl --fail-with-body https://www.z8.com.cn/z8-api/plugins/developer/releases \
  -H "Authorization: Bearer ${Z8_PLUGIN_TOKEN}" \
  -F "archive=@focus-timer.zip;type=application/zip" \
  --form-string "title=专注计时" \
  --form-string "summary=桌面专注与休息计时" \
  --form-string "compatibility=Z8 Harness 0.1.31+" \
  --form-string "channel=stable" \
  --form-string "price_fen=990"
```

同一路径的 GET 请求查询本人提交的版本。POST 返回插件 `name` 和 `version`。同账号原样重试同一投稿会返回相同的版本。更新代码或价格时应递增版本号。`price_fen` 以人民币分计价，0 为免费，990 为 ¥9.90。`channel` 接受 `preview` 或 `stable`。开发者中心会显示待审核、已上架、已退回或已下架。

### MCP 投稿

安装 Node.js 22 或更高版本，在 SDK 目录执行 `npm ci`。在 MCP 客户端中把 `node /SDK绝对路径/mcp.mjs` 配置为 stdio 服务，并通过环境传入 `Z8_PLUGIN_TOKEN` 和 `Z8_PLUGIN_WORKSPACE`。工作区应为专门存放待上传包的绝对路径。

- `z8_plugin_submit_release` 接收工作区内相对 ZIP 路径 `zip`，以及与 HTTP API 相同的标题、介绍、兼容性、渠道和售价字段。
- `z8_plugin_list_releases` 查询你已提交的版本和审核状态。

### 销售和结算

审核通过的社区插件会出现在 Z8 插件市场。购买者使用同一 Z8 账号完成支付与桌面安装，买断授权覆盖该插件后续上架版本。已获准的开发者可在开发者中心查看销售、待结算、可提现和提现处理状态。开通销售和核验结算账户由 Z8 运营处理。
