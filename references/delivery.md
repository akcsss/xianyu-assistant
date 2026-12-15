# 交付批次体系

> 定位：把"拍下后发什么"提前配置好，付款发生时按单取货。当前实现 **file_package（文件型：zip / 网盘链接）**；卡密型（批次 txt 逐条消费）与 API 型为后续扩展，表结构已预留。

## 重要事实：闲鱼网页版聊天不能发文件

实测 IM 输入区只有：表情 / 发送图片 / 截图 / 发送宝贝 / 发送地址——**没有文件按钮**。因此文件型商品的交付通道是：

1. **主通道：聊天发送网盘链接文本**（商品页已声明"拍下后网盘发送"）；
2. zip 本地包作为备份（必要时人工经其他渠道发放）。

## 批次结构（`data/delivery/<batchRef>/batch.json`）

```json
{
  "batchRef": "opc-ops-v1",
  "productKey": "opc-ops",
  "type": "file_package",
  "version": "v1",
  "status": "active",                       // active | paused | used_up
  "contents": {
    "localZip": "opc-ops-skill-v1.zip",     // 与 batch.json 同目录
    "netdiskUrl": "https://...",            // 分享链接（zip 或文件夹版）
    "netdiskCode": "提取码（如有）",
    "folderShareUrl": "https://...",        // 可选：未压缩文件夹浏览版链接
    "folderShareCode": "提取码",
    "note": "..."
  }
}
```

- **交付形态（2026-12-15 定版，两种并存）**：
  1. **zip 整包**：一次性下载，适合拿到就装的用户；
  2. **未压缩文件夹直传 + 文件夹分享**（推荐，卖家友好）：`upload --file-path <源仓库目录>` 递归直传，分享文件夹 FID——买家在网盘可逐个浏览文件，**卖家可随时在网盘里直接修改内容，改完即时生效无需重新分享**。实测：lego 文件夹直传 21 个文件成功，文件夹分享链接正常。
  - 文件夹版查找 FID 用 `browse --parent-fid <上级FID>`（search 对文件夹可能检索不到）。
- **打包范围铁律（2026-12-15 教训）**：zip 只含 **skill 本体目录**（源仓库的 `.claude/skills/<name>/` 内容，或根目录 SKILL.md 所在层），**不含示例素材/文档等仓库杂物**——曾有仓库整体打包出 217MB 的错误交付物。打包前核对：解包后第一层应有 SKILL.md。
- 批次目录与 zip 本体**绝不提交 git**（.gitignore 已排除 `data/delivery/`）——那是付费内容；
- 商品绑定：`data/products/<key>/info.json` 的 `delivery.batchRef` 指向批次；
- 更新商品版本 = 新建 `<batchRef>-v2` 目录 + 改 info.json 指向，旧批次置 `paused`。

## 付款交付流程（订单巡检联动）

订单巡检（orders.md）确认"买家已付款"后：

1. **幂等检查**：`deliveries` 账本查该订单是否已有 `action=send` 且 `outcome=ok` → 有则跳过（防重复发放）；
2. **取货**：`orders.product_hint` / 会话关联商品 → `info.json.delivery.batchRef` → 读 `batch.json`，校验 `status=active` 且 `netdiskUrl` 非空；
3. **组装交付消息**（assist 草稿，≤3 句）：

```text
感谢拍下～这是你买的【opc-ops 接单交付操作系统】：
网盘链接：<netdiskUrl>
提取码：<netdiskCode>
使用问题随时找我。麻烦确认收货后顺手评个价，谢谢！
```

4. **发送分级**（与 messages.md 一致）：
   - manual（默认）：草稿给用户，人工粘贴发送；
   - 用户授权代发：在买家会话输入框填入 → 发送前截图留痕 → 点击发送 → **读回会话验证最后一条消息已变化** → `delivery-add --action send --outcome ok`；失败/未知 → `outcome=unknown` + 转人工，绝不重发；
5. **后续动作**：提示用户可代点「确认发货」按钮（订单卡片内），确认后 `delivery-add --action confirm`。

## 扩展类型（预留）

| type | 批次内容 | 消费方式 |
| --- | --- | --- |
| `file_package` | zip + 网盘链接 | 链接可重复发（按订单幂等） |
| `secrets`（卡密） | 批次 txt，一行一条 | 事务内逐条消费，发一条少一条；剩余数核对 |
| `text` | 固定文本 | 直接发送 |
| `api` | 外部接口配置 | 调用取内容（FishAgent coupon-delivery 思路） |

## 卖家待办清单（新批次上线时）

1. 把 zip 上传到自己的网盘（夸克/百度等）；
2. 把得到的分享链接（+提取码）填进 `batch.json` 的 `netdiskUrl/netdiskCode`；
3. 确认 `info.json.delivery.batchRef` 指向该批次；
4. 完成——订单巡检会在买家付款时自动取这个批次组装交付消息。
