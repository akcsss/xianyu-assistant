# bsk 操作要点（本机实测经验）

> 环境：Windows + Chrome（扩展连接）+ bsk 0.6.0，protocol 2.0。命令语法以 `bsk <cmd> --help` 为准。

## daemon 启动

- 部分宿主（含本会话的沙箱 Job Object）**禁止 daemon 自动拉起**：自动启动报 `cannot start an independent Windows daemon ... use bsk daemon start --foreground`。
- 正确做法：宿主常驻后台任务（如 Bash `run_in_background`）执行 `bsk daemon start --foreground`，客户端命令全部带 `BSK_AUTO_START=0`。
- 启动后 `BSK_AUTO_START=0 bsk status --json` 核对 `browsers` 里目标 Chrome 实例的 `instance_id`；多浏览器时每条会话命令显式 `--browser <instance-id>`，绝不静默换浏览器。

## 会话与 tab

- 会话隔离：`bsk session start --browser <id> --scope xianyu --json`；已有活动会话时后续命令带 `--session <id>`（未带会报 `ambiguous_implicit_session`）。
- 新开页面：`bsk tab create --session <id> --url <url>`（URL 是 `--url` 参数，不是位置参数）。
- 切换 tab：`bsk tab select <TAB_ID> --session <id>`（tab id 是位置参数）。
- 用户标签页边界：不碰用户 tab；确需借用走 `tab borrow/return`，失败 `not_found/unknown` 先查状态，不重试借用。

## 观察与读数

- `bsk sync` 输出 VOM（@eN 引用）；**@eN 只在当前观察有效**，页面变化后必须重新 sync。
- 读字段：`bsk read --ref @eN --fields-json '[{"key":"href","read":"attribute","attribute":"href"}]'`；默认只回 text，href/value 需显式声明。
- 只读优先：能用 `snapshot/read/extract` 拿到的数据不点击；`extract` 适合列表表格，`snapshot` 适合结构总览。

## 写动作守卫（实测教训）

- 导航/点击要求"未使用的严格观察"：先 `bsk sync --json` 取顶层 `observation_id`，再 `--observation <id>` 传入动作命令。
- **严格观察会被轮播元素打断**：闲鱼首页搜索框热词轮换会导致 `The strict observation changed before this action`。对策：不在首页做写动作；或换 tab create 等不依赖旧观察的方式。
- 点击一律加 `--expect '[{"target":"@eN","field":"text","equals":"..."}]'`；返回 `used_ref` + 坐标即已执行，无返回体先 `bsk sync`。
- 超时 / `dialog_pending` / `effect_state:"unknown"`：先 sync 核实，**绝不盲目重放**（bsk 规则与本 skill 红线一致）。
- 部分 tab 操作（如 `tab close`）要求"有效控制上下文"：先 sync 再执行；被拒时改用观察/读取替代或如实报告。

## 页面登录态

- 主站与创作者平台 SSO 共享：登录任一 goofish 域名即主站已登录；发布页/IM 页直接可用。
- 判定登录失效：页面出现扫码/登录表单或账号名元素消失 → 停止并报告人工登录。
