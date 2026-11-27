# health-mcp 免费托管部署指南（Render 免费档）

## 0. 链路与现状

```
华为手表 ──蓝牙──> 安卓手机「健康数据」APK ──HTTPS──> Render 上的 health-mcp ──REST/MCP──> Agent 读取
```

- 服务端代码已 fork 并适配 PaaS：<https://github.com/saimida/health-mcp>
- 本地已自测：`npm test` 13 项全过；`$PORT` 下监听 `0.0.0.0`，`/healthz` 正常。
- 两个随机令牌已生成，保存在本目录 `deploy/secrets.local.env`（权限 600，勿提交、勿外传）：
  - `HEALTH_INGEST_TOKEN`：手机 App 上传用。
  - `HEALTH_MCP_ACCESS_TOKEN`：Agent 读取用。两者必须不同。

## 1. Render 部署（浏览器操作）

1. 打开 <https://dashboard.render.com/register>，注册账号（可用 GitHub 或邮箱；免费档无需信用卡）。
2. 控制台 **New → Web Service**。
3. 选择 **Deploy from a public Git repository**，粘贴：
   `https://github.com/saimida/health-mcp`
4. 配置：
   - Runtime：Node（自动识别）
   - Plan：**Free**
   - Branch：`master`
   - Build Command：`npm install`
   - Start Command：`node paas-start.js`（仓库内 `render.yaml` 已带，通常自动填充）
5. 展开 **Environment Variables**，添加：

   | Key | Value |
   | --- | --- |
   | `HEALTH_INGEST_TOKEN` | 取 `secrets.local.env` 里的 INGEST 值 |
   | `HEALTH_MCP_ACCESS_TOKEN` | 取 `secrets.local.env` 里的 READ 值 |
   | `HEALTH_DATA_DIR` | `./data` |
   | `HEALTH_TZ` | `Asia/Shanghai` |
   | `HEALTH_MCP_PUBLIC_URLS` | 部署完成后回填，见第 6 步 |

6. 点 **Create Web Service**，等待构建部署完成（首次约 2–5 分钟）。

## 2. 部署后回填公网域名

1. 在服务概页拿到公网地址，形如 `https://health-mcp-xxxx.onrender.com`。
2. 把该地址填入环境变量 `HEALTH_MCP_PUBLIC_URLS`（只填主机名也可，不带端口），保存后 Render 会自动重新部署。
3. 自测：浏览器或命令行访问 `https://<你的域名>/healthz`，返回 `{"ok":true,"service":"health-mcp"}` 即服务正常。

## 3. 命令行验证（Agent 侧）

```bash
# 存活检查
curl https://<你的域名>/healthz

# 读取心率（带读取令牌）
curl "https://<你的域名>/api/health?type=heart_rate&days=3" \
  -H "Authorization: Bearer <HEALTH_MCP_ACCESS_TOKEN>"
```

## 4. 手机端配置（band-health-sync APK）

1. 从 <https://github.com/xiaoyou5602/band-health-sync/releases> 下载最新 APK 安装。
2. 按官方教程完成蓝牙配对（华为设备认证密钥步骤见上游 GUIDE）。
3. App 内：**设置 → 外部集成 → 自托管健康同步**：
   - 服务器地址：填 Render 域名（`https://` 与 `/api/health` 自动补全）。
   - 访问令牌：填 `HEALTH_INGEST_TOKEN`。
   - 勾选手环设备，启用上传，点「立即上传」。
4. 「上次上传」显示 `已上传 N 天` 即成功；401 = 令牌不一致，404 = 地址不对或服务未起。

## 5. 已知限制（免费档，务必知悉）

- **休眠**：15 分钟无流量自动休眠，下次请求冷启动约 1 分钟；佩戴期间 App 定时上传可保持唤醒。
- **磁盘易失**：重启/重新部署后 `./data` 内历史 JSON 可能清空；免费档不能挂持久磁盘。长期留存需要后续改接数据库（Render 免费 Postgres 30 天到期）。
- **连通性**：`.onrender.com` 在国内移动网络下速度与稳定性不保证；若手机上传超时，需换平台或自有 VPS。
- **隐私**：心率等健康数据经 HTTPS 存放在第三方免费平台，仅靠两个令牌隔离；不要把读取令牌泄露给他人。
- **额度**：免费档每月 750 实例小时，超出当月暂停。

## 6. 故障排查

| 现象 | 排查 |
| --- | --- |
| 手机上传 401 | 上传令牌与服务端 `HEALTH_INGEST_TOKEN` 不一致，别和读取令牌搞混 |
| 手机上传 404 | 域名填错，或服务未部署成功；先访问 `/healthz` |
| 读取 403 | `HEALTH_MCP_PUBLIC_URLS` 未回填当前域名，Host 头校验拦截 |
| 读取 401 | 读取令牌不对 |
| 睡眠缺失 | 醒来后约 10 分钟、App 下次取数后才会上传，属正常定型延迟 |
