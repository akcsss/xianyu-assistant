# 发布流程（上架商品）

> 2026-12-14 两次全流程实测通过（opc-ops 重新上架 + math-concept-film 首发均为全自动）。页面元素引用（@eN）会随每次观察变化，本文档只记录**稳定的 URL、结构与步骤**，引用以现场 sync 为准。

## 步骤

0. **违规词检查（强制，发布前第一道闸）**：2026-12-14 实测，含 AI 品牌名（claude/gpt/chatgpt 等外国大模型词）的商品文案被平台判定违规下架（国产大模型词不受限）。任何发布/改写前必须运行：
   `node scripts/check-listing.mjs --file data/products/<key>/info.json`
   命中即改写（外国品牌名一律换成「主流 AI 编程助手」等通用表述），通过后才允许填表。词表在 `data/banned-words.txt`，用户可随时追加。新发的文案同时检查话题与图片内文字。
1. `tab create --url https://www.goofish.com/publish`（或复用已开的发布页 tab）。
2. **上传图片（已程序化打通）**：对「添加首图」按钮 `bsk upload @ref --file <路径>`；首图传完后按钮文字变为「添加细节图」，继续对它传第 2、3 张，每张以新 sync 的引用为准。成功特征：返回 `file_names` 且表单出现对应数量的 Preview 拖拽块。
   - **前置条件（关键）**：Chrome 扩展需开启「允许访问文件网址」（chrome://extensions → BrowserSkill → 详情 → 打开开关）。未开启时三种上传机制全部报 `-32000 Not allowed`（根因与修复见 BrowserSkill issues #385/#415/#636）。
3. 填写描述（从 `data/products/<key>/info.json` 的 `description` 读取；上限 1500 字，先本地截断校验；**禁止 emoji**）。
4. 填价格（info.json `priceMinor` ÷ 100）。
5. 发货设置：虚拟商品点选「无需邮寄」（`input[type="radio"][value="3"]`）。
6. **分类（必改）**：平台智能识别的分类可能网页版不支持（如「软件/网站开发」会提示"网页版暂不支持发布此分类"）。改为网页版支持的分类（实测「其他服务」可用）。该下拉是 Ant Design Select，bsk 的 click/select 常被吞，改用 Bridge Playwright 模式（见下）。
7. 所在地：平台常按账号/IP 自动填好（实测自动填为账号常用 POI）；无则人工选择，不代选。
8. **提交前确认**：截图 + 向用户复述五要素（首行标题/价格/发货方式/所在地/图片张数）；用户本轮已明确授权同一内容时可视为已确认，仍需复述留痕。
9. 点「发布」（`getByRole("button",{name:"发布"})`，Bridge 通道 click 可用）。
10. **提交后验证**：成功会跳转 `https://www.goofish.com/item?id=<新itemId>&...spm=a21ybx.publish.0.0`，卖家信息/担保交易正常渲染即为活链；卖家视角页面存在隐藏「已删除」模板文本，勿误判。失败弹窗（如「图片不能为空」）如实转述。
11. 账本：`listings` 写入（product_key/price/status/item_url/submitted_at）。

## 全自动发布 SOP（双通道接力，实测两次成功）

```text
阶段 A（bsk）：开表单 → 传图（首图+细节图）→ 填描述/价格 → radio value=3
阶段 B（Bridge Playwright，claim 同一标签页）：
  - 描述/价格也可在此阶段填（描述是 [contenteditable="true"]，fill 可用）
  - 分类：.ant-select-selector 与 .ant-select-item-option[title=其他服务]
    均需 evaluate dispatch mousedown/mouseup/click（普通 locator click 会被组件吞掉）
    打开下拉 → 等 .ant-select-item-option 渲染 → dispatch 提交 → 读 .ant-select-selection-item 的 title 验证
  - 校验所在地 → 点击 发布 → 读 URL 验证 item?id=
```

**分工理由**：bsk 的 upload（权限修复后）和表单 fill 稳定；Ant 下拉组件在 bsk 的 sync→click 间隙会收起导致点击落空，Bridge Playwright 在同一 JS 单元内连续动作没有观察间隙。

## 已知限制

- **商品管理已补齐（实测确认）**：独立卖家工作台 `seller.goofish.com`（登录态共享）的「商品管理」页完整可用（在卖/下架统计、商品ID/价格/库存/时间表格、编辑/改价/下架）；其「商品发布」为增强版表单（宝贝视频/库存/运费模版，服务费 1.6%）。订单管理/数据页需更高店铺等级（实测「禁止访问」）。主站 www.goofish.com 的「我卖出的」「我发布的」仍待上线。
- 重复上架防护：发布前查 `listings` 表该 product_key 是否已有 `verified` 记录，有则报告并停止。
- 服务费率以平台实时展示为准（实测见过 0.6% 与 1.6% 两种口径）。
