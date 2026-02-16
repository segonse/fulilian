# AI 贴图生成规格指南

## 资源目录结构

```
public/assets/
├── characters/          # 我方角色立绘
│   ├── frieren.png      # 芙莉蓮
│   ├── fern.png         # 费伦
│   └── stark.png        # 修塔尔克
├── enemies/             # 敌方角色立绘
│   ├── demon_soldier.png  # 魔族士兵
│   └── aura.png           # 阿乌拉 (Boss)
└── backgrounds/         # 战斗背景
    ├── forest.png       # 森林场景
    └── castle.png       # 城堡场景
```

放入对应目录后，游戏会自动加载 PNG 替代占位图。

---

## 角色立绘规格

| 角色 | 文件名 | 建议尺寸 | 说明 |
|------|--------|----------|------|
| 芙莉蓮 | `frieren.png` | 200×260 px | 白发精灵，穿白色/淡紫色长袍，持法杖 |
| 费伦 | `fern.png` | 192×252 px | 黑发扎辫，穿紫色魔法师袍，持法杖 |
| 修塔尔克 | `stark.png` | 208×272 px | 橙红色刺发，穿深色铠甲，持战斧 |
| 魔族士兵 | `demon_soldier.png` | 176×224 px | 暗色铠甲，有小角，持剑 |
| 阿乌拉 (Boss) | `aura.png` | 240×310 px | 白发长角女魔族，穿暗紫色华丽衣装 |

### 关键要求
- **格式**: PNG，**必须透明背景**
- **朝向**: 面向左侧（我方）或正面
- **风格**: 保持统一（建议：动漫/半写实/像素风 任选一种）
- **锚点**: 角色脚部应在图片底部，头顶有适当留白

### 推荐 AI 生成 Prompt（Midjourney/DALL-E）

**芙莉蓮**:
```
full body character sprite, Frieren the elf mage, long silver-white hair with twintails,
green eyes, white and lavender robes, holding a wooden staff with glowing crystal,
pointed elf ears, calm expression, fantasy RPG style, transparent background,
facing left, anime art style, game asset --ar 3:4 --no background
```

**费伦**:
```
full body character sprite, Fern the mage apprentice, long dark purple hair in a braid,
purple mage robes with white trim, holding a staff, determined expression,
fantasy RPG style, transparent background, anime art style, game asset --ar 3:4
```

**修塔尔克**:
```
full body character sprite, Stark the warrior, spiky orange-red hair,
dark armor with red accents, carrying a large battle axe, muscular build,
nervous but brave expression, fantasy RPG style, transparent background,
anime art style, game asset --ar 3:4
```

**魔族士兵**:
```
full body character sprite, demon soldier, dark gray armor, small horns on head,
red glowing eyes, holding a dark sword, menacing pose,
fantasy RPG monster style, transparent background, game asset --ar 3:4
```

**阿乌拉 (Boss)**:
```
full body character sprite, Aura the demon general, long white hair,
large curved horns, elegant dark purple dress with golden accents,
confident and powerful expression, dark magical aura around her,
fantasy RPG boss character, transparent background, anime art style --ar 3:4
```

---

## 战斗背景规格

| 场景 | 文件名 | 建议尺寸 | 说明 |
|------|--------|----------|------|
| 森林 | `forest.png` | 960×640 px | 夜晚森林，有月光，神秘氛围 |
| 城堡 | `castle.png` | 960×640 px | 魔族城堡内部/前厅，紫色魔法光效 |

### 关键要求
- **格式**: PNG 或 JPG（背景不需要透明）
- **构图**: 上半部分是天空/远景，下半部分是地面（角色会站在画面 35% 和 72% 高度处）
- **色调**: 偏暗，适合作为战斗背景（角色需要在上面清晰可辨）

### 推荐 AI 生成 Prompt

**森林场景**:
```
dark fantasy forest at night, moonlit clearing, tall ancient trees on both sides,
mysterious atmosphere, soft fog, small clearing in center for battle,
dark green and deep blue color palette, RPG battle background,
wide angle, game art style --ar 3:2
```

**城堡场景**:
```
dark fantasy castle throne room interior, purple magical energy floating in air,
tall gothic pillars, dim candlelight, stone floor with magic circle,
dark and ominous atmosphere, RPG battle background,
wide angle, game art style --ar 3:2
```

---

## Stable Diffusion 用户补充

如果使用 Stable Diffusion / ComfyUI:
- 建议使用 **Anything V5** 或 **Counterfeit V3** 等动漫模型
- Negative prompt: `background, text, watermark, blurry, low quality`
- 角色图建议开启 **Rembg** 后处理自动去背景
- 背景图用 **landscape** 类模型效果更好

## 文件放置后

无需修改任何代码。游戏启动时会自动检测 `public/assets/` 下的 PNG 文件：
- 有 PNG → 使用 PNG
- 无 PNG → 使用程序化占位图
