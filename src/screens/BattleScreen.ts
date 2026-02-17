// 战斗画面 — 对接 BattleEngine，渲染战斗场景
import { Container, Graphics, Text, Sprite } from "pixi.js";
import gsap from "gsap";
import type { GameScene } from "../core/SceneManager";
import { GameApp } from "../core/GameApp";
import { DataManager } from "../data/DataManager";
import { SaveManager } from "../core/SaveManager";
import { EconomySystem } from "../systems/EconomySystem";
import { CharacterSystem } from "../systems/CharacterSystem";
import { QuestSystem } from "../systems/QuestSystem";
import { BattleEngine } from "../battle/BattleEngine";
import { SkillVFX } from "../battle/SkillVFX";
import { Theme } from "../ui/theme/Theme";
import type {
  BattleUnit,
  SkillDef,
  AnimationEventType,
  AnimationEventData,
} from "../data/types.new";

export class BattleScreen implements GameScene {
  name = "battle";
  container = new Container();

  private _engine!: BattleEngine;
  private _bgLayer = new Container();
  private _unitLayer = new Container({ sortableChildren: true });
  private _vfxLayer = new Container();
  private _uiLayer = new Container();
  private _logLayer = new Container();
  private _vfx!: SkillVFX;

  // 单位精灵映射
  private _unitSprites: Map<string, Container> = new Map();
  private _unitHpBars: Map<string, { bar: Graphics; text: Text }> = new Map();

  // UI 引用
  private _actionPanel: Container | null = null;
  private _logTexts: Text[] = [];
  private _turnIndicator: Text | null = null;
  private _speedBtn: Text | null = null;
  private _autoBtn: Text | null = null;

  async init(): Promise<void> {
    const { width: W, height: H } = GameApp.instance;
    const stageId = GameApp.instance.selectedStageId;
    if (!stageId) {
      console.error("未选择关卡");
      return;
    }

    const stage = DataManager.getStage(stageId);
    if (!stage) {
      console.error(`关卡 ${stageId} 不存在`);
      return;
    }

    // 扣除体力
    EconomySystem.spendStamina(stage.staminaCost);

    // BGM——Boss 关用 boss 曲，普通关用 battle 曲
    const group = DataManager.getEnemyGroup(stage.enemyGroupId);
    const hasBoss = group?.enemies?.some((e: any) => e.isBoss) ?? false;
    GameApp.instance.audio.playBgm(hasBoss ? "boss" : "battle");

    // 创建战斗引擎
    this._engine = new BattleEngine(stage.enemyGroupId);

    // 层级结构
    this.container.addChild(this._bgLayer);
    this.container.addChild(this._unitLayer);
    this.container.addChild(this._vfxLayer);
    this.container.addChild(this._uiLayer);
    this.container.addChild(this._logLayer);

    // 初始化 VFX 系统
    this._vfx = new SkillVFX(this._vfxLayer, this.container, W, H);

    // 绘制背景
    await this._drawBackground(W, H, stage.enemyGroupId);

    // 初始化引擎
    this._engine.init();

    // 绘制单位
    await this._drawUnits(W, H);

    // 绘制 UI
    this._buildTopHUD(W);
    this._buildBattleLog(W, H);
    this._buildControlButtons(W, H);

    // 监听引擎事件
    this._bindEngineEvents();

    // 启动战斗
    this._engine.start();
  }

  update(_delta: number): void {
    this._refreshUnitVisuals();
  }

  destroy(): void {
    this._vfx.destroy();
    this._unitSprites.clear();
    this._unitHpBars.clear();
    this._actionPanel = null;
    this._logTexts = [];
    this.container.destroy({ children: true });
    this.container = new Container();
  }

  // ===== 背景 =====

  private async _drawBackground(
    W: number,
    H: number,
    enemyGroupId: string,
  ): Promise<void> {
    // 优先使用关卡级别背景，回退到敌人组背景
    const stageId = GameApp.instance.selectedStageId;
    const stage = stageId ? DataManager.getStage(stageId) : undefined;
    const group = DataManager.getEnemyGroup(enemyGroupId);
    const bgId = (stage as any)?.background ?? group?.background ?? "forest";

    // 使用 AssetLoader 获取背景
    const tex = await GameApp.instance.assets.getBackgroundTextureAsync(
      bgId,
      W,
      H,
    );
    const sprite = new Sprite(tex);
    sprite.width = W;
    sprite.height = H;
    this._bgLayer.addChild(sprite);

    // 暗化叠加（保证 UI 可读性）
    const overlay = new Graphics();
    overlay.rect(0, 0, W, H);
    overlay.fill({ color: 0x000000, alpha: 0.15 });
    this._bgLayer.addChild(overlay);
  }

  // ===== 单位绘制 =====

  private async _drawUnits(W: number, H: number): Promise<void> {
    const promises: Promise<void>[] = [];

    // 我方（左侧）—— 前排靠右（接近敌人），后排靠左
    const backX = W * 0.06;
    const frontX = W * 0.18;
    const partyStartY = H * 0.25;

    // 按阵型分组
    const frontUnits = this._engine.party.filter(
      (u) => u.formation === "front",
    );
    const backUnits = this._engine.party.filter((u) => u.formation === "back");

    frontUnits.forEach((u, i) => {
      const x = frontX;
      const y = partyStartY + i * 85 + 30;
      promises.push(this._createUnitSprite(u, x, y, false));
    });
    backUnits.forEach((u, i) => {
      const x = backX;
      const y = partyStartY + i * 85;
      promises.push(this._createUnitSprite(u, x, y, false));
    });

    // 敌方（右侧）
    const enemyStartX = W * 0.65;
    const enemyStartY = H * 0.25;
    this._engine.enemies.forEach((u, i) => {
      const x = enemyStartX + (u.isBoss ? 40 : 0);
      const y = enemyStartY + i * 95;
      promises.push(this._createUnitSprite(u, x, y, true));
    });

    await Promise.all(promises);
  }

  private async _createUnitSprite(
    unit: BattleUnit,
    x: number,
    y: number,
    isEnemy: boolean,
  ): Promise<void> {
    const container = new Container();
    container.x = x;
    container.y = y;
    container.zIndex = Math.round(y);

    // 加载角色纹理（PNG 优先，回退占位图）
    const targetH = unit.isBoss ? 80 : 60;
    const tex = await GameApp.instance.assets.getCharacterTextureAsync(
      unit.id,
      unit.visual,
      isEnemy,
    );
    const charSprite = new Sprite(tex);
    const scale = targetH / tex.height;
    charSprite.scale.set(scale);
    charSprite.anchor.set(0.5);
    if (isEnemy) charSprite.scale.x = -Math.abs(charSprite.scale.x);
    container.addChild(charSprite);

    // 名字
    const name = new Text({
      text: unit.name,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 10,
        fill: Theme.colors.text,
      },
    });
    name.anchor.set(0.5, 0);
    name.y = 22;
    container.addChild(name);

    // HP 条
    const hpBarW = 60;
    const hpBarH = 6;
    const hpBg = new Graphics();
    hpBg.roundRect(-hpBarW / 2, 36, hpBarW, hpBarH, 3);
    hpBg.fill({ color: 0x1a1a2e, alpha: 0.8 });
    container.addChild(hpBg);

    const hpBar = new Graphics();
    this._drawHpFill(hpBar, unit, hpBarW, hpBarH);
    container.addChild(hpBar);

    // HP 文字
    const hpText = new Text({
      text: `${unit.hp}/${unit.maxHp}`,
      style: {
        fontFamily: Theme.fonts.mono,
        fontSize: 8,
        fill: Theme.colors.textDim,
      },
    });
    hpText.anchor.set(0.5, 0);
    hpText.y = 43;
    container.addChild(hpText);

    // 能量条（仅有必杀技的单位）
    if (unit.ultimateSkill) {
      const energyBg = new Graphics();
      energyBg.roundRect(-hpBarW / 2, 54, hpBarW, 3, 1);
      energyBg.fill({ color: 0x1a1a2e, alpha: 0.6 });
      container.addChild(energyBg);

      const energyBar = new Graphics();
      const eRatio = unit.energy / unit.maxEnergy;
      energyBar.roundRect(-hpBarW / 2, 54, hpBarW * eRatio, 3, 1);
      energyBar.fill({ color: Theme.colors.energy, alpha: 0.8 });
      container.addChild(energyBar);
    }

    // 选中高亮（仅可点击敌人时显示）
    if (isEnemy) {
      container.eventMode = "static";
      container.cursor = "pointer";
    }

    // 入场动画
    container.alpha = 0;
    container.y += 20;
    gsap.to(container, {
      alpha: 1,
      y: container.y - 20,
      duration: 0.4,
      delay: isEnemy ? 0.3 : 0.1,
      ease: Theme.ease.out,
    });

    this._unitLayer.addChild(container);
    this._unitSprites.set(unit.id, container);
    this._unitHpBars.set(unit.id, { bar: hpBar, text: hpText });
  }

  private _drawHpFill(
    g: Graphics,
    unit: BattleUnit,
    w: number,
    h: number,
  ): void {
    g.clear();
    const ratio = Math.max(0, unit.hp / unit.maxHp);
    const color =
      ratio > 0.5
        ? Theme.colors.hp
        : ratio > 0.25
          ? Theme.colors.hpWarning
          : Theme.colors.hpDanger;
    g.roundRect(-w / 2, 36, w * ratio, h, 3);
    g.fill({ color, alpha: 0.9 });
  }

  // ===== 刷新单位视觉 =====

  private _refreshUnitVisuals(): void {
    for (const unit of this._engine.allUnits) {
      const hpInfo = this._unitHpBars.get(unit.id);
      if (!hpInfo) continue;

      this._drawHpFill(hpInfo.bar, unit, 60, 6);
      hpInfo.text.text = unit.isDead ? "💀" : `${unit.hp}/${unit.maxHp}`;

      // 死亡透明度
      const sprite = this._unitSprites.get(unit.id);
      if (sprite && unit.isDead) {
        sprite.alpha = 0.3;
      }
    }
  }

  // ===== 顶部 HUD =====

  private _buildTopHUD(W: number): void {
    const hud = new Graphics();
    hud.rect(0, 0, W, 36);
    hud.fill({ color: 0x000000, alpha: 0.5 });
    this._uiLayer.addChild(hud);

    // 回合指示
    this._turnIndicator = new Text({
      text: "准备战斗...",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 14,
        fill: Theme.colors.textPrimary,
      },
    });
    this._turnIndicator.x = 12;
    this._turnIndicator.y = 10;
    this._uiLayer.addChild(this._turnIndicator);
  }

  // ===== 战斗日志 =====

  private _buildBattleLog(W: number, H: number): void {
    const logBg = new Graphics();
    logBg.roundRect(W - 260, H - 160, 250, 120, 8);
    logBg.fill({ color: 0x000000, alpha: 0.5 });
    this._logLayer.addChild(logBg);

    // 预创建日志行
    for (let i = 0; i < 6; i++) {
      const line = new Text({
        text: "",
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 10,
          fill: Theme.colors.textDim,
          wordWrap: true,
          wordWrapWidth: 240,
        },
      });
      line.x = W - 254;
      line.y = H - 155 + i * 18;
      this._logLayer.addChild(line);
      this._logTexts.push(line);
    }
  }

  private _appendLog(msg: string): void {
    // 滚动：移除第一行，追加新行
    for (let i = 0; i < this._logTexts.length - 1; i++) {
      this._logTexts[i].text = this._logTexts[i + 1].text;
    }
    this._logTexts[this._logTexts.length - 1].text = msg;
  }

  // ===== 控制按钮（加速、自动） =====

  private _buildControlButtons(W: number, H: number): void {
    // 加速按钮
    this._speedBtn = new Text({
      text: "⏩ x1",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 12,
        fill: Theme.colors.textDim,
      },
    });
    this._speedBtn.x = W - 80;
    this._speedBtn.y = 10;
    this._speedBtn.eventMode = "static";
    this._speedBtn.cursor = "pointer";
    this._speedBtn.on("pointertap", () => {
      const speeds = [1, 2, 3];
      const idx = speeds.indexOf(this._engine.speedMultiplier);
      this._engine.speedMultiplier = speeds[(idx + 1) % speeds.length];
      this._speedBtn!.text = `⏩ x${this._engine.speedMultiplier}`;
    });
    this._uiLayer.addChild(this._speedBtn);

    // 自动按钮
    this._autoBtn = new Text({
      text: "🤖 手动",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 12,
        fill: Theme.colors.textDim,
      },
    });
    this._autoBtn.x = W - 160;
    this._autoBtn.y = 10;
    this._autoBtn.eventMode = "static";
    this._autoBtn.cursor = "pointer";
    this._autoBtn.on("pointertap", () => {
      this._engine.isAuto = !this._engine.isAuto;
      this._autoBtn!.text = this._engine.isAuto ? "🤖 自动" : "🤖 手动";
      this._autoBtn!.style.fill = this._engine.isAuto
        ? Theme.colors.success
        : Theme.colors.textDim;
    });
    this._uiLayer.addChild(this._autoBtn);
  }

  // ===== 行动选择面板 =====

  private _showActionPanel(unit: BattleUnit): void {
    this._removeActionPanel();
    const { width: W, height: H } = GameApp.instance;

    const panel = new Container();
    const panelW = W;
    const panelH = 100;
    const panelY = H - panelH;

    // 面板背景
    const bg = new Graphics();
    bg.rect(0, panelY, panelW, panelH);
    bg.fill({ color: Theme.colors.surface, alpha: 0.92 });
    bg.moveTo(0, panelY);
    bg.lineTo(panelW, panelY);
    bg.stroke({ color: Theme.colors.surfaceBorder, width: 1 });
    panel.addChild(bg);

    // 当前行动者名称
    const nameText = new Text({
      text: `${unit.name} 的回合`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 13,
        fill: Theme.colors.accent,
      },
    });
    nameText.x = 12;
    nameText.y = panelY + 6;
    panel.addChild(nameText);

    // MP 显示
    const mpText = new Text({
      text: `MP: ${unit.mp}/${unit.maxMp}  能量: ${unit.energy}/${unit.maxEnergy}`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 10,
        fill: Theme.colors.mp,
      },
    });
    mpText.x = 12;
    mpText.y = panelY + 24;
    panel.addChild(mpText);

    // 按钮行
    const btnY = panelY + 48;
    let btnX = 12;
    const btnGap = 8;

    // 普通攻击
    this._addActionBtn(panel, "⚔️ 攻击", btnX, btnY, 80, () => {
      const target = this._engine.getAliveEnemies()[0];
      if (target)
        this._engine.submitAction({ type: "attack", targetId: target.id });
    });
    btnX += 88;

    // 技能按钮
    const skills = unit.skills
      .map((sid) => DataManager.getSkill(sid))
      .filter((s): s is SkillDef => !!s && !s.isUltimate);
    for (const skill of skills) {
      const canUse =
        unit.mp >= skill.mpCost &&
        !unit.statusEffects.some((e) => e.type === "silence");
      this._addActionBtn(
        panel,
        `${skill.name}(${skill.mpCost})`,
        btnX,
        btnY,
        110,
        () => {
          if (!canUse) return;
          const target =
            skill.target === "self" ||
            skill.target === "ally_single" ||
            skill.target === "ally_all"
              ? unit.id
              : this._engine.getAliveEnemies()[0]?.id;
          this._engine.submitAction({
            type: "skill",
            skillId: skill.id,
            targetId: target,
          });
        },
        canUse,
      );
      btnX += 118;
    }

    // 必杀技
    if (unit.ultimateSkill) {
      const ult = DataManager.getSkill(unit.ultimateSkill);
      if (ult) {
        const canUlt = unit.energy >= (ult.energyCost ?? 100);
        this._addActionBtn(
          panel,
          `🌟 ${ult.name}`,
          btnX,
          btnY,
          120,
          () => {
            if (!canUlt) return;
            const target = this._engine.getAliveEnemies()[0];
            this._engine.submitAction({
              type: "ultimate",
              skillId: ult.id,
              targetId: target?.id,
            });
          },
          canUlt,
          Theme.colors.energy,
        );
        btnX += 128;
      }
    }

    // 防御
    this._addActionBtn(panel, "🛡️ 防御", btnX, btnY, 80, () => {
      this._engine.submitAction({ type: "defend" });
    });

    this._actionPanel = panel;
    this._uiLayer.addChild(panel);

    // 入场动画
    panel.alpha = 0;
    panel.y = 20;
    gsap.to(panel, { alpha: 1, y: 0, duration: 0.2, ease: Theme.ease.out });
  }

  private _addActionBtn(
    parent: Container,
    label: string,
    x: number,
    y: number,
    w: number,
    onClick: () => void,
    enabled: boolean = true,
    highlightColor?: number,
  ): void {
    const btn = new Container();
    btn.x = x;
    btn.y = y;

    const bg = new Graphics();
    bg.roundRect(0, 0, w, 36, 6);
    bg.fill({
      color: enabled
        ? (highlightColor ?? Theme.colors.btnPrimary)
        : Theme.colors.btnDisabled,
      alpha: enabled ? 0.7 : 0.4,
    });
    btn.addChild(bg);

    const txt = new Text({
      text: label,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 11,
        fill: enabled ? 0xffffff : Theme.colors.textMuted,
      },
    });
    txt.anchor.set(0.5);
    txt.x = w / 2;
    txt.y = 18;
    btn.addChild(txt);

    if (enabled) {
      btn.eventMode = "static";
      btn.cursor = "pointer";
      btn.on("pointerover", () => gsap.to(bg, { alpha: 1, duration: 0.1 }));
      btn.on("pointerout", () => gsap.to(bg, { alpha: 0.7, duration: 0.1 }));
      btn.on("pointertap", () => {
        this._removeActionPanel();
        onClick();
      });
    }

    parent.addChild(btn);
  }

  private _removeActionPanel(): void {
    if (this._actionPanel) {
      this._actionPanel.destroy({ children: true });
      this._uiLayer.removeChild(this._actionPanel);
      this._actionPanel = null;
    }
  }

  // ===== 引擎事件绑定 =====

  private _bindEngineEvents(): void {
    const e = this._engine;

    e.on("log", (data: { message: string }) => {
      this._appendLog(data.message);
    });

    e.on("await-input", (data: { unit: BattleUnit }) => {
      if (this._turnIndicator) {
        this._turnIndicator.text = `${data.unit.name} 的回合 — 选择行动`;
      }
      this._showActionPanel(data.unit);
    });

    e.on("state-change", (data: { from: string; to: string }) => {
      if (data.to === "enemy_ai" || data.to === "animating") {
        this._removeActionPanel();
      }
    });

    e.on("turn-start", (data: { unit: BattleUnit }) => {
      if (this._turnIndicator) {
        this._turnIndicator.text = `${data.unit.name} 的回合`;
      }
      // 高亮当前行动单位
      this._highlightUnit(data.unit.id);
    });

    e.on(
      "animation",
      (data: { type: AnimationEventType; data: AnimationEventData }) => {
        this._playAnimation(data.type, data.data);
      },
    );

    e.on("unit-died", (data: { unit: BattleUnit }) => {
      const sprite = this._unitSprites.get(data.unit.id);
      if (sprite) {
        gsap.to(sprite, { alpha: 0.3, duration: 0.5 });
      }
    });

    e.on("battle-end", (data: { result: "victory" | "defeat" }) => {
      this._removeActionPanel();
      // 切换胜利/失败 BGM
      if (data.result === "victory") {
        GameApp.instance.audio.playBgm("victory", 500);
      } else {
        GameApp.instance.audio.stopBgm(800);
      }
      setTimeout(() => this._onBattleEnd(data.result), 1500);
    });
  }

  // ===== 动画播放 =====

  private _playAnimation(
    type: AnimationEventType,
    data: AnimationEventData,
  ): void {
    const audio = GameApp.instance.audio;
    switch (type) {
      case "physicalAttack":
      case "physicalSkill":
        audio.playSe(data.isCritical ? "critical" : "attack_physical");
        this._playAttackAnim(
          data.attacker!,
          data.target!,
          data.damage ?? 0,
          data.isCritical ?? false,
          data.skill,
          data.elementAdvantage,
        );
        break;
      case "magicalAttack":
      case "magicalSkill":
        audio.playSe(data.isCritical ? "critical" : "attack_magical");
        this._playMagicAnim(
          data.attacker!,
          data.target!,
          data.damage ?? 0,
          data.isCritical ?? false,
          data.skill,
          data.elementAdvantage,
        );
        break;
      case "aoeAttack": {
        audio.playSe("skill_cast");
        // AOE 特效：收集所有目标位置
        const targets = data.targets ?? (data.target ? [data.target] : []);
        const skill = data.skill;
        const vfxConfig = skill ? DataManager.getSkillVfx(skill.id) : undefined;
        const aSprite = data.attacker
          ? this._unitSprites.get(data.attacker.id)
          : undefined;

        if (vfxConfig && aSprite) {
          const targetPositions = targets
            .map((t) => {
              const s = this._unitSprites.get(t.id);
              return s ? { x: s.x, y: s.y } : { x: 0, y: 0 };
            })
            .filter((p) => p.x !== 0);

          this._vfx.play(
            vfxConfig,
            { x: aSprite.x, y: aSprite.y },
            targetPositions[0] ?? null,
            targetPositions,
          );
        }

        for (const t of targets) {
          this._showDamageNumber(t, data.damage ?? 0, data.isCritical ?? false);
          const tSprite = this._unitSprites.get(t.id);
          if (tSprite) {
            gsap.to(tSprite, {
              alpha: 0.5,
              duration: 0.1,
              yoyo: true,
              repeat: 2,
            });
          }
        }
        break;
      }
      case "heal":
        audio.playSe("heal");
        this._playHealAnim(data.target!, data.healAmount ?? 0);
        break;
      case "death":
        audio.playSe("death");
        this._playDeathAnim(data.target!);
        break;
      case "defend": {
        audio.playSe("defend");
        const defSprite = this._unitSprites.get(data.target!.id);
        if (defSprite)
          this._vfx.playDefendEffect({ x: defSprite.x, y: defSprite.y });
        this._showFloatingText(data.target!, "🛡️ 防御", Theme.colors.info);
        break;
      }
      case "buff": {
        audio.playSe("buff");
        const buffSprite = this._unitSprites.get(
          (data.target ?? data.caster!).id,
        );
        if (buffSprite)
          this._vfx.playBuffArrows({ x: buffSprite.x, y: buffSprite.y }, true);
        this._showFloatingText(
          data.target ?? data.caster!,
          "↑ BUFF",
          Theme.colors.success,
        );
        break;
      }
      case "debuff": {
        audio.playSe("debuff");
        const debuffSprite = this._unitSprites.get(data.target!.id);
        if (debuffSprite)
          this._vfx.playBuffArrows(
            { x: debuffSprite.x, y: debuffSprite.y },
            false,
          );
        this._showFloatingText(data.target!, "↓ DEBUFF", Theme.colors.danger);
        break;
      }
      case "shieldBreak": {
        const sbSprite = this._unitSprites.get(data.target!.id);
        if (sbSprite)
          this._vfx.playShieldBreak({ x: sbSprite.x, y: sbSprite.y });
        break;
      }
      case "ultimateCutIn":
        this._playUltimateCutIn(data.attacker!);
        break;
    }
  }

  private _playAttackAnim(
    attacker: BattleUnit,
    target: BattleUnit,
    damage: number,
    isCrit: boolean,
    skill?: SkillDef,
    elementAdvantage?: "super" | "resist" | "normal",
  ): void {
    const aSprite = this._unitSprites.get(attacker.id);
    const tSprite = this._unitSprites.get(target.id);
    if (!aSprite || !tSprite) return;

    // 查找 VFX 配置
    const vfxConfig = skill ? DataManager.getSkillVfx(skill.id) : undefined;

    if (vfxConfig) {
      // 使用 VFX 系统播放完整特效
      this._vfx.play(
        vfxConfig,
        { x: aSprite.x, y: aSprite.y },
        { x: tSprite.x, y: tSprite.y },
      );
    } else {
      // 默认冲刺动画
      const dx = (tSprite.x - aSprite.x) * 0.3;
      gsap.to(aSprite, {
        x: aSprite.x + dx,
        duration: 0.15,
        yoyo: true,
        repeat: 1,
        ease: "power2.out",
      });
    }

    // 被击闪烁
    gsap.to(tSprite, { alpha: 0.5, duration: 0.1, yoyo: true, repeat: 2 });

    // 属性克制特效
    if (elementAdvantage && elementAdvantage !== "normal") {
      this._vfx.playElementEffect(
        { x: tSprite.x, y: tSprite.y },
        elementAdvantage,
      );
    }

    // 暴击特效
    if (isCrit) {
      this._vfx.playCriticalEffect({ x: tSprite.x, y: tSprite.y - 15 });
    }

    // 伤害数字
    this._showDamageNumber(target, damage, isCrit);
  }

  private _playMagicAnim(
    attacker: BattleUnit,
    target: BattleUnit,
    damage: number,
    isCrit: boolean,
    skill?: SkillDef,
    elementAdvantage?: "super" | "resist" | "normal",
  ): void {
    const aSprite = this._unitSprites.get(attacker.id);
    const tSprite = this._unitSprites.get(target.id);
    if (!tSprite) return;

    // 查找 VFX 配置
    const vfxConfig = skill ? DataManager.getSkillVfx(skill.id) : undefined;

    if (vfxConfig && aSprite) {
      this._vfx.play(
        vfxConfig,
        { x: aSprite.x, y: aSprite.y },
        { x: tSprite.x, y: tSprite.y },
      );
    } else {
      // 默认闪烁
      gsap.to(tSprite, { alpha: 0.5, duration: 0.1, yoyo: true, repeat: 2 });
    }

    // 属性克制特效
    if (elementAdvantage && elementAdvantage !== "normal") {
      this._vfx.playElementEffect(
        { x: tSprite.x, y: tSprite.y },
        elementAdvantage,
      );
    }

    // 暴击特效
    if (isCrit) {
      this._vfx.playCriticalEffect({ x: tSprite.x, y: tSprite.y - 15 });
    }

    // 伤害数字
    this._showDamageNumber(target, damage, isCrit);
  }

  private _playHealAnim(target: BattleUnit, amount: number): void {
    const sprite = this._unitSprites.get(target.id);
    if (sprite) {
      this._vfx.playHealEffect({ x: sprite.x, y: sprite.y });
    }
    this._showFloatingText(target, `+${amount}`, Theme.colors.hp);
  }

  private _playDeathAnim(target: BattleUnit): void {
    const sprite = this._unitSprites.get(target.id);
    if (sprite) {
      gsap.to(sprite, {
        alpha: 0.2,
        y: sprite.y + 10,
        duration: 0.5,
        ease: "power2.in",
      });
    }
  }

  private _playUltimateCutIn(unit: BattleUnit): void {
    const { width: W, height: H } = GameApp.instance;

    // 全屏Cut-In
    const cutIn = new Container();
    const bg = new Graphics();
    bg.rect(0, H * 0.3, W, H * 0.3);
    bg.fill({ color: 0x000000, alpha: 0.8 });
    cutIn.addChild(bg);

    // 使用已缓存的角色纹理
    const isEnemy = this._engine.enemies.some((e) => e.id === unit.id);
    const tex = GameApp.instance.assets.getCharacterTexture(
      unit.id,
      unit.visual,
      isEnemy,
    );
    const portrait = new Sprite(tex);
    const portraitH = H * 0.25;
    const pScale = portraitH / tex.height;
    portrait.scale.set(pScale);
    portrait.anchor.set(0.5);
    portrait.x = W * 0.3;
    portrait.y = H * 0.45;
    cutIn.addChild(portrait);

    const name = new Text({
      text: `${unit.name} — 必杀技！`,
      style: {
        fontFamily: Theme.fonts.display,
        fontSize: 28,
        fill: Theme.colors.energy,
      },
    });
    name.anchor.set(0.5);
    name.x = W * 0.6;
    name.y = H * 0.45;
    cutIn.addChild(name);

    cutIn.alpha = 0;
    this._uiLayer.addChild(cutIn);

    gsap.to(cutIn, { alpha: 1, duration: 0.2 });
    gsap.to(cutIn, {
      alpha: 0,
      duration: 0.3,
      delay: 0.7,
      onComplete: () => {
        cutIn.destroy({ children: true });
      },
    });
  }

  // ===== 伤害数字 =====

  private _showDamageNumber(
    unit: BattleUnit,
    damage: number,
    isCrit: boolean,
  ): void {
    const sprite = this._unitSprites.get(unit.id);
    if (!sprite) return;

    const color = isCrit ? Theme.colors.energy : Theme.colors.danger;
    const size = isCrit ? 20 : 16;

    const dmgText = new Text({
      text: `${isCrit ? "💥" : ""}${damage}`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: size,
        fill: color,
        fontWeight: "bold",
      },
    });
    dmgText.anchor.set(0.5);
    dmgText.x = sprite.x + (Math.random() - 0.5) * 20;
    dmgText.y = sprite.y - 20;
    this._unitLayer.addChild(dmgText);

    gsap.to(dmgText, {
      y: dmgText.y - 40,
      alpha: 0,
      duration: 0.8,
      ease: "power2.out",
      onComplete: () => {
        dmgText.destroy();
      },
    });
  }

  // ===== 浮动文字 =====

  private _showFloatingText(
    unit: BattleUnit,
    text: string,
    color: number,
  ): void {
    const sprite = this._unitSprites.get(unit.id);
    if (!sprite) return;

    const floatText = new Text({
      text,
      style: { fontFamily: Theme.fonts.body, fontSize: 14, fill: color },
    });
    floatText.anchor.set(0.5);
    floatText.x = sprite.x;
    floatText.y = sprite.y - 30;
    this._unitLayer.addChild(floatText);

    gsap.to(floatText, {
      y: floatText.y - 30,
      alpha: 0,
      duration: 1,
      ease: "power2.out",
      onComplete: () => {
        floatText.destroy();
      },
    });
  }

  // ===== 高亮当前行动单位 =====

  private _highlightUnit(unitId: string): void {
    // 重置所有
    for (const [id, sprite] of this._unitSprites) {
      const unit = this._engine.allUnits.find((u) => u.id === id);
      if (unit && !unit.isDead) {
        sprite.alpha = id === unitId ? 1.0 : 0.7;
      }
    }
  }

  // ===== 战斗结束处理 =====

  private async _onBattleEnd(result: "victory" | "defeat"): Promise<void> {
    const stageId = GameApp.instance.selectedStageId!;
    const stage = DataManager.getStage(stageId);
    const save = SaveManager.data;

    if (result === "victory" && stage && save) {
      // 记录统计
      save.stats.totalBattles++;
      save.stats.totalVictories++;
      save.stats.currentWinStreak++;
      if (save.stats.currentWinStreak > save.stats.longestWinStreak) {
        save.stats.longestWinStreak = save.stats.currentWinStreak;
      }

      // 经验奖励
      const expResults = CharacterSystem.addBattleExp(stage.rewards.exp);

      // 金币奖励
      EconomySystem.grantStageRewards(stage.rewards);

      // 首次通关
      const isFirstClear = !save.clearedStages.includes(stageId);
      if (isFirstClear) {
        save.clearedStages.push(stageId);
        if (stage.firstClearRewards) {
          EconomySystem.grantFirstClearRewards(stage.firstClearRewards);
        }
      }

      // 好感度
      for (const u of this._engine.party) {
        CharacterSystem.addBattleAffinity(u.id);
      }

      // 任务进度
      QuestSystem.recordBattleWin();
      QuestSystem.recordStageClear(stageId);

      // 自动存档
      SaveManager.autoSave();

      // 跳转结算
      // 传递奖励数据（简单放在全局临时变量）
      (GameApp.instance as any)._lastBattleResult = {
        result: "victory",
        stageId,
        exp: stage.rewards.exp,
        gold: stage.rewards.gold,
        isFirstClear,
        firstClearDiamonds: stage.firstClearRewards?.diamonds ?? 0,
        expResults,
      };
    } else if (save) {
      save.stats.totalBattles++;
      save.stats.totalDefeats++;
      save.stats.currentWinStreak = 0;
      SaveManager.autoSave();

      (GameApp.instance as any)._lastBattleResult = {
        result: "defeat",
        stageId,
      };
    }

    // 如果有战后对话（仅胜利时），先播放对话再跳转结算
    const dialogueAfter = (stage as any)?.dialogueAfter;
    if (result === "victory" && dialogueAfter) {
      (GameApp.instance as any)._dialogueConfig = {
        scriptId: dialogueAfter,
        onComplete: async () => {
          await GameApp.instance.scenes.switchTo("result", {
            type: "fade",
            duration: 0.5,
          });
        },
      };
      await GameApp.instance.scenes.switchTo("dialogue", {
        type: "fade",
        duration: 0.5,
      });
    } else {
      await GameApp.instance.scenes.switchTo("result", {
        type: "fade",
        duration: 0.5,
      });
    }
  }
}
