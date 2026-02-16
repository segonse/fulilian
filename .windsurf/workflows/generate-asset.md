---
description: 使用向量引擎 API 生成游戏角色立绘或战斗背景图片，并保存到 public/assets/ 目录
---

# 生成游戏图片资源

通过向量引擎 API 调用多种图片生成模型，自动保存到项目的 `public/assets/` 对应目录下。
支持 2 种模型自动降级: gpt-image-1.5 -> gemini-3-pro。
gpt-image-1.5 为默认模型（限时特价分组，价格最优），支持透明背景 PNG。
gemini-3-pro 为备用模型（Gemini 3 Pro Image Preview，同样限时特价分组）。

> 注意：建议在向量引擎后台创建绑定「限时特价分组」的专用令牌，以获得最低价格。

## 前置条件

1. 确保 `.env` 文件中已配置 `VECTOR_ENGINE_API_KEY=sk-xxx`（API Key 从 https://api.vectorengine.ai 获取）
2. 项目使用 Node.js >= 18

## 使用方法

根据用户的需求，确定要生成的内容类型（角色立绘或战斗背景），然后运行脚本。

### 生成角色立绘

角色立绘保存到 `public/assets/characters/` 或 `public/assets/enemies/` 目录。

**Prompt 规范（角色）**：

- 必须包含 `Single full body anime character sprite`
- 必须包含 `transparent background`（透明背景）
- 必须包含 `centered in frame with generous padding on all sides, ensure entire head and accessories fully visible`
- 建议包含 `chibi-style proportions, game asset sprite`
- 建议包含 `no other characters, no reference sheet, no multiple views`
- 建议指定角色面向方向（我方面向右，敌方面向左）

**命令模板**：
// turbo

```
node scripts/generate-asset.mjs --prompt "<角色描述 prompt>" --output "public/assets/characters/<filename>.png"
```

### 生成战斗背景

背景保存到 `public/assets/backgrounds/` 目录。

**Prompt 规范（背景）**：

- 建议包含 `RPG battle background, wide angle, game art style`
- 建议指定色调偏暗（角色需要在背景上清晰可辨）
- 建议使用 3:2 宽高比

**命令模板**：
// turbo

```
node scripts/generate-asset.mjs --prompt "<背景描述 prompt>" --output "public/assets/backgrounds/<filename>.png"
```

### 指定模型

如果默认模型不可用或想用特定模型，可用 `--model` 参数：
// turbo

```
node scripts/generate-asset.mjs --prompt "<prompt>" --output "<path>" --model gemini-3-pro
```

可用模型: `gpt-image-1.5`(默认,透明背景) | `gemini-3-pro`(备用)

## 现有角色的推荐 Prompt

参考 `docs/asset-guide.md` 中的详细 prompt。以下是快速参考：

### 我方角色 → `public/assets/characters/`

| 角色     | 文件名      | Prompt 关键词                                                                         |
| -------- | ----------- | ------------------------------------------------------------------------------------- |
| 芙莉蓮   | frieren.png | silver-white hair twintails, green eyes, white lavender robes, wooden staff, elf ears |
| 费伦     | fern.png    | dark purple hair braid, purple mage robes, holding staff, determined expression       |
| 修塔尔克 | stark.png   | spiky orange-red hair, dark armor red accents, large battle axe, muscular             |

### 敌方角色 → `public/assets/enemies/`

| 角色     | 文件名            | Prompt 关键词                                                          |
| -------- | ----------------- | ---------------------------------------------------------------------- |
| 魔族士兵 | demon_soldier.png | dark gray armor, small horns, red glowing eyes, dark sword             |
| 阿乌拉   | aura.png          | long white hair, large curved horns, dark purple dress, golden accents |

### 背景 → `public/assets/backgrounds/`

| 场景 | 文件名     | Prompt 关键词                                                          |
| ---- | ---------- | ---------------------------------------------------------------------- |
| 森林 | forest.png | dark fantasy forest night, moonlit clearing, tall ancient trees, fog   |
| 城堡 | castle.png | dark fantasy castle throne room, purple magical energy, gothic pillars |

## 脚本参数说明

| 参数       | 缩写 | 说明                                     | 必填 |
| ---------- | ---- | ---------------------------------------- | ---- |
| `--prompt` | `-p` | 图片生成提示词                           | ✅   |
| `--output` | `-o` | 输出文件路径（相对于项目根目录）         | ✅   |
| `--model`  | `-m` | 模型选择（默认 gpt-image-1.5，自动降级） | ❌   |
| `--num`    | `-n` | 生成图片数量（默认 1）                   | ❌   |

## 注意事项

- 图片生成通常需要 10-30 秒
- 默认使用 gpt-image-1.5（支持透明背景，限时特价分组），不可用时自动降级到 gemini-3-pro
- 生成完成后无需修改代码，游戏会自动加载新图片替代占位图
- 如果所有模型都失败，请检查 API Key 和账户余额
- 建议在向量引擎后台创建绑定「限时特价分组」的专用令牌以获得最低价格
