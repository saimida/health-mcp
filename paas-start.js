// PaaS 启动入口：平台通过 $PORT 注入端口并要求监听 0.0.0.0。
// 复用上游 health-server.js 导出的 createApp，不改动上游业务代码。
const { createApp } = require("./health-server.js");

const port = Number(process.env.HEALTH_MCP_PORT || process.env.PORT || 3100);
const host = process.env.HEALTH_MCP_HOST || (process.env.PORT ? "0.0.0.0" : "127.0.0.1");

createApp().listen(port, host, () => {
  console.log(`Health MCP listening on ${host}:${port}`);
});
