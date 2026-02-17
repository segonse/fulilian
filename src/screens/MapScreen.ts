// 章节地图 — 关卡选择、难度标识、首通标记
import { Container, Graphics, Text } from "pixi.js";
import gsap from "gsap";
import type { GameScene } from "../core/SceneManager";
import { GameApp } from "../core/GameApp";
import { SaveManager } from "../core/SaveManager";
import { DataManager } from "../data/DataManager";
import { EconomySystem } from "../systems/EconomySystem";
import { Theme } from "../ui/theme/Theme";
import type { StageDef, ChapterDef } from "../data/types.new";

export class MapScreen implements GameScene {
  name = "map";
  container = new Container();

  private _currentChapterIdx = 0;

  async init(): Promise<void> {
    const { width: W, height: H } = GameApp.instance;

    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, W, H);
    bg.fill({ color: 0x0c1222 });
    this.container.addChild(bg);

    // 星空装饰
    for (let i = 0; i < 40; i++) {
      const star = new Graphics();
      star.circle(0, 0, 0.8 + Math.random() * 1.5);
      star.fill({ color: 0xffffff, alpha: 0.15 + Math.random() * 0.3 });
      star.x = Math.random() * W;
      star.y = Math.random() * H * 0.4;
      this.container.addChild(star);
    }

    // 顶部导航
    this._buildTopBar(W);

    // 章节标签
    this._buildChapterTabs(W);

    // 关卡列表
    this._buildStageList(W, H);

    // 返回按钮
    this._buildBackButton(W, H);
  }

  update(_delta: number): void {}

  destroy(): void {
    this.container.destroy({ children: true });
    this.container = new Container();
  }

  // ===== 顶部标题栏 =====

  private _buildTopBar(W: number): void {
    const bar = new Graphics();
    bar.rect(0, 0, W, 44);
    bar.fill({ color: Theme.colors.surface, alpha: 0.85 });
    this.container.addChild(bar);

    const title = new Text({
      text: "冒险地图",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 18,
        fill: Theme.colors.textPrimary,
      },
    });
    title.anchor.set(0.5, 0.5);
    title.x = W / 2;
    title.y = 22;
    this.container.addChild(title);

    // 体力
    const stamina = new Text({
      text: `⚡ ${EconomySystem.getStamina()}/${EconomySystem.getMaxStamina()}`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 13,
        fill: Theme.colors.energy,
      },
    });
    stamina.x = W - 120;
    stamina.y = 14;
    this.container.addChild(stamina);
  }

  // ===== 章节标签 =====

  private _buildChapterTabs(W: number): void {
    const chapters = DataManager.getAllChapters();
    const tabContainer = new Container();
    tabContainer.y = 52;

    const tabW = 160;
    const gap = 8;
    const totalW = chapters.length * (tabW + gap) - gap;
    const startX = (W - totalW) / 2;

    chapters.forEach((ch, i) => {
      const tab = new Container();
      tab.x = startX + i * (tabW + gap);

      const isActive = i === this._currentChapterIdx;
      const bg = new Graphics();
      bg.roundRect(0, 0, tabW, 32, 6);
      bg.fill({
        color: isActive ? Theme.colors.primary : Theme.colors.surface,
        alpha: isActive ? 0.8 : 0.5,
      });
      if (isActive) {
        bg.roundRect(0, 0, tabW, 32, 6);
        bg.stroke({ color: Theme.colors.primaryLight, width: 1, alpha: 0.6 });
      }
      tab.addChild(bg);

      const label = new Text({
        text: ch.name,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 12,
          fill: isActive ? 0xffffff : Theme.colors.textDim,
        },
      });
      label.anchor.set(0.5);
      label.x = tabW / 2;
      label.y = 16;
      tab.addChild(label);

      tab.eventMode = "static";
      tab.cursor = "pointer";
      tab.on("pointertap", () => {
        if (i === this._currentChapterIdx) return;
        this._currentChapterIdx = i;
        this._rebuildContent();
      });

      tabContainer.addChild(tab);
    });

    this.container.addChild(tabContainer);
  }

  // ===== 关卡列表 =====

  private _buildStageList(W: number, H: number): void {
    const chapters = DataManager.getAllChapters();
    const chapter = chapters[this._currentChapterIdx];
    if (!chapter) return;

    const stages = DataManager.getChapterStages(chapter.id);
    const save = SaveManager.data;
    const clearedSet = new Set(save?.clearedStages ?? []);

    const listContainer = new Container();
    listContainer.y = 95;
    listContainer.x = 0;

    // 路径线（连接关卡节点）
    const pathLine = new Graphics();
    const nodePositions: { x: number; y: number }[] = [];

    const nodeW = 160;
    const nodeH = 80;
    const cols = 3;
    const gapX = (W - cols * nodeW) / (cols + 1);
    const gapY = 16;

    stages.forEach((stage, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      // 蛇形排列：奇数行反向
      const actualCol = row % 2 === 0 ? col : cols - 1 - col;

      const nx = gapX + actualCol * (nodeW + gapX);
      const ny = row * (nodeH + gapY) + 10;
      nodePositions.push({ x: nx + nodeW / 2, y: ny + nodeH / 2 });

      const isCleared = clearedSet.has(stage.id);
      const isLocked = stage.prerequisite
        ? !clearedSet.has(stage.prerequisite)
        : false;
      const canPlay = !isLocked;

      // 关卡节点
      const node = new Container();
      node.x = nx;
      node.y = ny;

      // 节点背景
      const nodeBg = new Graphics();
      if (isLocked) {
        nodeBg.roundRect(0, 0, nodeW, nodeH, 8);
        nodeBg.fill({ color: 0x1a1a2e, alpha: 0.5 });
      } else if (isCleared) {
        nodeBg.roundRect(0, 0, nodeW, nodeH, 8);
        nodeBg.fill({ color: Theme.colors.surface, alpha: 0.7 });
        nodeBg.roundRect(0, 0, nodeW, nodeH, 8);
        nodeBg.stroke({ color: Theme.colors.success, width: 1.5, alpha: 0.5 });
      } else {
        nodeBg.roundRect(0, 0, nodeW, nodeH, 8);
        nodeBg.fill({ color: Theme.colors.surface, alpha: 0.8 });
        nodeBg.roundRect(0, 0, nodeW, nodeH, 8);
        nodeBg.stroke({ color: Theme.colors.accent, width: 1.5, alpha: 0.6 });
      }
      node.addChild(nodeBg);

      // 关卡编号
      const stageNum = new Text({
        text: stage.id,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 10,
          fill: Theme.colors.textMuted,
        },
      });
      stageNum.x = 8;
      stageNum.y = 4;
      node.addChild(stageNum);

      // 关卡名
      const stageName = new Text({
        text: isLocked ? "🔒 ???" : stage.name,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 14,
          fill: isLocked ? Theme.colors.textMuted : Theme.colors.textPrimary,
        },
      });
      stageName.anchor.set(0.5, 0);
      stageName.x = nodeW / 2;
      stageName.y = 18;
      node.addChild(stageName);

      // 信息行：体力消耗 + 推荐等级
      if (!isLocked) {
        const info = new Text({
          text: `⚡${stage.staminaCost}  Lv.${stage.recommendedLevel}`,
          style: {
            fontFamily: Theme.fonts.body,
            fontSize: 10,
            fill: Theme.colors.textDim,
          },
        });
        info.anchor.set(0.5, 0);
        info.x = nodeW / 2;
        info.y = 40;
        node.addChild(info);

        // 奖励预览
        const rewardText = new Text({
          text: `💰${stage.rewards.gold}  ✨${stage.rewards.exp}exp`,
          style: {
            fontFamily: Theme.fonts.body,
            fontSize: 10,
            fill: Theme.colors.gold,
          },
        });
        rewardText.anchor.set(0.5, 0);
        rewardText.x = nodeW / 2;
        rewardText.y = 55;
        node.addChild(rewardText);
      }

      // 已通关标记
      if (isCleared) {
        const check = new Text({
          text: "✅",
          style: { fontSize: 16 },
        });
        check.x = nodeW - 24;
        check.y = 2;
        node.addChild(check);
      }

      // 交互
      if (canPlay) {
        node.eventMode = "static";
        node.cursor = "pointer";
        node.on("pointerover", () => {
          gsap.to(node.scale, { x: 1.05, y: 1.05, duration: 0.15 });
        });
        node.on("pointerout", () => {
          gsap.to(node.scale, { x: 1, y: 1, duration: 0.15 });
        });
        node.on("pointertap", () => this._selectStage(stage));
      }

      // 入场动画
      node.alpha = 0;
      gsap.to(node, {
        alpha: 1,
        duration: 0.3,
        delay: 0.1 + i * 0.06,
        ease: Theme.ease.out,
      });

      listContainer.addChild(node);
    });

    // 绘制路径连线
    for (let i = 1; i < nodePositions.length; i++) {
      const prev = nodePositions[i - 1];
      const curr = nodePositions[i];
      pathLine.moveTo(prev.x, prev.y);
      pathLine.lineTo(curr.x, curr.y);
    }
    pathLine.stroke({
      color: Theme.colors.surfaceBorder,
      width: 2,
      alpha: 0.3,
    });
    listContainer.addChildAt(pathLine, 0);

    this.container.addChild(listContainer);
  }

  // ===== 返回按钮 =====

  private _buildBackButton(W: number, H: number): void {
    const btn = new Container();
    btn.x = 16;
    btn.y = 8;

    const bg = new Graphics();
    bg.roundRect(0, 0, 60, 28, 6);
    bg.fill({ color: Theme.colors.surface, alpha: 0.6 });
    btn.addChild(bg);

    const txt = new Text({
      text: "← 返回",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 12,
        fill: Theme.colors.textDim,
      },
    });
    txt.x = 8;
    txt.y = 6;
    btn.addChild(txt);

    btn.eventMode = "static";
    btn.cursor = "pointer";
    btn.on("pointertap", async () => {
      await GameApp.instance.scenes.switchTo("lobby", {
        type: "slide_right",
        duration: 0.3,
      });
    });

    this.container.addChild(btn);
  }

  // ===== 选择关卡 =====

  private async _selectStage(stage: StageDef): Promise<void> {
    // 检查体力
    if (!EconomySystem.canAffordStamina(stage.staminaCost)) {
      console.warn("体力不足！");
      // TODO: 弹出对话框
      return;
    }

    // 记录选中关卡
    GameApp.instance.selectedStageId = stage.id;

    // 如果有战前对话，先播放对话再进入战斗
    if ((stage as any).dialogueBefore) {
      (GameApp.instance as any)._dialogueConfig = {
        scriptId: (stage as any).dialogueBefore,
        onComplete: async () => {
          await GameApp.instance.scenes.switchTo("battle", {
            type: "fade",
            duration: 0.4,
          });
        },
      };
      await GameApp.instance.scenes.switchTo("dialogue", {
        type: "fade",
        duration: 0.4,
      });
    } else {
      await GameApp.instance.scenes.switchTo("battle", {
        type: "fade",
        duration: 0.4,
      });
    }
  }

  // ===== 重建内容（切换章节时） =====

  private _rebuildContent(): void {
    // 简单方案：销毁重建整个场景
    const children = [...this.container.children];
    children.forEach((c) => c.destroy({ children: true }));
    this.container.removeChildren();
    this.init();
  }
}
