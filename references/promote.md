# 推广文章（闲鱼创作者平台）· 默认 SOP

> 定位：给已上架的商品写软文/种草帖，发布到创作者平台获取站内流量。**默认流程 = 快捷双通道接力**（2026-12-15 定版，三篇实测成功）。

## 入口与编辑器结构（实测）

- 创作平台：`https://author.goofish.com/`（登录态与主站 SSO 共享）；发帖页 `#/post`，内容管理 `#/contentManager`
- 字段限制：图片最多 9 张**必填**（头图即封面）｜标题 ≤20 字｜正文 ≤1000 字禁 emoji｜话题建议 1 个

## 流程步骤（默认：图片先行 + 全 evaluate 交互）

1. **阶段 A（bsk）**：`bsk session start` + `tab create --url https://author.goofish.com/#/post`（建会话后立即建标签有竞态，重试一次）；对「图片上传」按钮 `bsk upload @ref --file <封面>`（前置权限：允许访问文件网址，见 publish.md）。成功特征：`file_names` 返回 + 页面出现「上传成功」。
2. **阶段 B（Bridge claim 同一标签页）**：
   - 标题/正文：`getByPlaceholder` 定位 fill（信息从 info.json/knowledge 生成：痛点钩子 → 是什么 → 包含什么 → 怎么用 → "搜「商品关键词」"（不放站外链接）→ 免责句；≤1000 字）；
   - 话题：点「添加话题」→ 搜索框（getByPlaceholder 参与的话题）填关键词 → 「搜 索」→ **evaluate 点「选 择」**（按钮文本「选 择」，向上 4 层找 `#话题名#`，按「帖数×人数」选最大且贴合的）；
   - 发布：**evaluate 点「发 布」**（getByRole 在此页会被动作检查卡住，直接 `b.click()`）。
3. **验证**：成功跳转 `#/contentManager`；新文章可能延迟显示（疑似审核中，实测两篇均过审但延迟）——以跳转 + 无失败弹窗记 `status=submitted_pending_review`，列表复查交给巡检。写 `patrol_runs(kind=promote)`。
4. **内容合规**：正文跑 `scripts/check-listing.mjs --text <正文>`（外国大模型品牌词禁用）；不写保证收益等高危承诺；话题与图片内文字同查。

## 实测硬规则

- 图片必填（空图发布被拦）；封面图上传与商品图同权限前置，修复后全自动；
- 话题面板是 modal：选完自动关闭，标题/正文不丢；校验失败弹窗点 OK 后表单保留；
- Bridge Playwright 的 getByRole/getByText click 在本站多处被动作检查卡住——**按钮类交互一律 evaluate `b.click()`**（实测稳定）；
- 长文先在本地写好再填（会话超时表单会丢，重填约 1 分钟）；
- 正文换行用普通 `\n`（fill 保留）。
