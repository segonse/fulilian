# 葬送的芙莉蓮：回憶之旅

回合制 RPG 游戏原型，基于《葬送的芙莉蓮》世界观。

## 运行方式

本项目使用 ES Modules，需要通过本地 HTTP 服务器运行（不能直接打开 HTML 文件）。

### 方法一：使用 npx serve
```bash
npx serve
```

### 方法二：使用 Python
```bash
python -m http.server 3000
```

然后在浏览器打开 `http://localhost:3000`

## 项目结构

```
fulilian/
├── index.html          # 入口页面
├── css/
│   └── style.css       # 样式文件
├── js/
│   ├── main.js         # 游戏入口与流程控制
│   ├── battle.js       # 回合制战斗系统核心
│   ├── ui.js           # 战斗 UI 渲染
│   ├── characters.js   # 角色数据
│   ├── enemies.js      # 敌人数据
│   └── skills.js       # 技能数据
└── docs/
    └── game-design.md  # 游戏设计文档
```

## 原型内容

- 3 名可操作角色：芙莉蓮、费伦、修塔尔克
- 两场战斗：普通魔族巡逻队 → Boss 魔族将军阿乌拉
- 回合制战斗系统（攻击 / 技能 / 防御）
- 速度决定行动顺序
- Buff / Debuff 系统
- 敌人 AI（随机 / 智能）
