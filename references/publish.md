# 发布流程（上架商品）· 默认 SOP

> **默认流程 = 快捷双通道接力**（2026-12-15 定版，实测 4 个商品全部成功）。目标页面默认用**新版卖家工作台**（成功页直接返回 itemId）；主站 www.goofish.com/publish 为备选，流程相同。
> 页面元素引用（@eN）随渲染变化，本文档只记录稳定 URL、结构与模式。

## 步骤

0. **违规词检查（强制，第一道闸，绝不跳过）**：外国大模型品牌词（claude/gpt/chatgpt 等，词表 `data/banned-words.txt`，国产词不受限）会导致商品违规下架（实测）。运行：
   `node scripts/check-listing.mjs --file data/products/<key>/info.json`
   命中即改写为「主流 AI 编程助手」等通用表述，通过后才填表。封面卡片内文字同样检查。
1. **封面图（质量不缩水，标准 3 张）**：封面（痛点反差+价格）、对比/内容、三步装好。复用 `data/products/*/images-src/` 的卡片模板改文案（860×860，html 显式 `background:#fff` 防背景传播），本地 http.server + bsk 全页截图 + PIL 白边裁剪。**成品必须目检一张**（防溢出/截断）。
2. **交付批次**（发布前就绪）：zip 打包 → 夸克上传（folder fid `33743cd05ad148d1a9a409e9556e1785`）→ 私密永久分享（url-type 2）→ 写 `data/delivery/<batchRef>/batch.json`（netdiskUrl/netdiskCode）→ info.json `delivery.batchRef` 指向。**delivery/ 已 gitignore（付费内容）**。

## 阶段 A（bsk）：开表单 + 传图

- 会话：`bsk session start --browser <id> --scope xianyu`；**建会话后立即 tab create 有竞态会失败，重试一次即可**；会话 id 以 `session list` 实际返回为准（勿按 scope 过滤）。
- 目标：`https://seller.goofish.com/?site=COMMONPRO#/seller-item/publish`（增强版表单：含库存/运费模版；成功页 `#/seller-item/publish/success?itemId=xxx` 直接返回 itemId）。备选主站 `https://www.goofish.com/publish`（成功跳转 `/item?id=xxx&spm=a21ybx.publish.0.0`）。
- 传图：「添加首图」`bsk upload @ref --file`，成功后按钮变「添加细节图」，续传第 2、3 张，每张用新 sync 引用。成功特征：`file_names` 返回 + Preview 拖拽块出现。
- **前置条件**：Chrome 扩展「允许访问文件网址」开启（关闭时三机制全报 `-32000 Not allowed`，修复记录见 bsk-notes.md）。

## 阶段 B（Bridge Playwright，claim 同一标签页）：文字 + 分类 + 发布

**核心模式：所有易被吞的交互用「同一 evaluate 单元内连续 dispatch」完成，消灭观察间隙。**

> **为什么必须双通道（2026-12-15 纯 Bridge 对照实验结论）**： Bridge Playwright 的 `waitForEvent("filechooser")` 不存在、locator 无 `setInputFiles`、页面沙箱无法读取本地文件——**纯 Bridge 上传三重堵死**（redfox 实测）。bsk 的 upload 是唯一可用的程序化传图路径，阶段 A 不可省略。Bridge 独占的优势是单单元连续 dispatch（ant-select/按钮点击零间隙）与快速 fill——两者互补而非冗余。

1. 描述：`[contenteditable="true"]` 用 fill（信息从 info.json 读取，禁 emoji，≤1500 字）；价格 `getByPlaceholder("0.00").first().fill(...)`。
2. 发货设置：虚拟商品点「无需邮寄」。ant radio 是隐藏 input，locator click 会超时——用 evaluate：按 label 文本找 → `input.click()`。
3. 分类（智能识别结果可能网页版不支持，必须改为网页版支持的分类，实测「其他服务」「AI多模态内容创作」等可用）——单 evaluate 连续 dispatch：

```js
const dispatch = el => ['mousedown','mouseup','click'].forEach(t =>
  el.dispatchEvent(new MouseEvent(t, { bubbles:true, cancelable:true, view:window })));
dispatch(document.querySelector('.ant-select-selector'));           // 展开
const tgt = [...document.querySelectorAll('.ant-select-item-option')]
  .find(o => (o.title||o.innerText).includes('其他服务'));
dispatch(tgt);                                                       // 提交
return document.querySelector('.ant-select-selection-item')?.title;  // 验证
```

4. 所在地：平台通常自动填（账号常用 POI）；无则人工选择，不代选。
5. 发布：`getByRole("button",{name:"发布"})` 在部分页面会被动作检查卡住——直接 evaluate `b.click()`（`innerText.replace(/\s+/g,'')==='发布'`）。
6. **验证（强制收尾）**：工作台读 `#/seller-item/publish/success?itemId=xxx` 取 itemId；主站读 `/item?id=xxx&spm=a21ybx.publish.0.0`。URL 拿不到时快照确认商品详情渲染。失败弹窗如实转述。
7. 账本：`listings` 写入（status=verified + item_id/item_url）。

## 质量红线（快捷 ≠ 跳过）

- 步骤 0 违规词检查与步骤 6 最终 URL 验证**绝不跳过**；
- 封面 3 张全做并目检；
- 会话/daemon 状态每阶段开头自检（daemon 空闲自退会关闭任务窗口，表单丢失即秒级重填，内容都在 info.json）。

## 参考

- BrowserSkill 上传根因与修复：issues [#385](https://github.com/Tencent/BrowserSkill/issues/385)/[#415](https://github.com/Tencent/BrowserSkill/issues/415)/[#636](https://github.com/Tencent/BrowserSkill/issues/636)
- 卖家工作台能力边界：见 orders.md 顶部说明（商品管理可用；订单管理/数据页需店铺等级）
- 消息/订单巡检、交付：分别见 messages.md / orders.md / delivery.md
