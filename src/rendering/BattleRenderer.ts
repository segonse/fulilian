// 战斗场景 PixiJS 渲染主控
import { Container, Sprite, Graphics } from "pixi.js";
import { Game } from "../core/Game";
import { CharacterSprite } from "./CharacterSprite";
import { SkillEffectRenderer } from "./SkillEffect";
import { DamagePopup } from "./DamagePopup";
import { CHARACTER_ANIMS } from "../data/characters";
import { ENEMY_ANIMS } from "../data/enemies";
import { SKILL_EFFECTS } from "../data/skills";
import type {
  BattleUnit,
  AnimationEventType,
  AnimationEventData,
  CharacterAnimConfig,
  SkillEffectConfig,
} from "../data/types";

function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export class BattleRenderer {
  private game: Game;
  private rootContainer: Container;
  private bgContainer: Container;
  private unitContainer: Container;
  private effectContainer: Container;
  private popupContainer: Container;

  private partySprites: Map<string, CharacterSprite> = new Map();
  private enemySprites: Map<string, CharacterSprite> = new Map();
  private skillEffects: SkillEffectRenderer;

  constructor() {
    this.game = Game.getInstance();
    this.rootContainer = new Container();
    this.bgContainer = new Container();
    this.unitContainer = new Container();
    this.effectContainer = new Container();
    this.popupContainer = new Container();

    this.rootContainer.addChild(this.bgContainer);
    this.rootContainer.addChild(this.unitContainer);
    this.rootContainer.addChild(this.effectContainer);
    this.rootContainer.addChild(this.popupContainer);

    this.skillEffects = new SkillEffectRenderer(this.effectContainer);
    this.game.app.stage.addChild(this.rootContainer);
  }

  // 设置战斗背景
  setBackground(bgId: string): void {
    this.bgContainer.removeChildren();
    const w = this.game.width;
    const h = this.game.height;
    const tex = this.game.assetLoader.getBackgroundTexture(bgId, w, h);
    const bg = new Sprite(tex);

    // 将背景缩放到覆盖整个视口（cover 模式）
    const scaleX = w / tex.width;
    const scaleY = h / tex.height;
    const scale = Math.max(scaleX, scaleY);
    bg.scale.set(scale);
    bg.x = (w - tex.width * scale) / 2;
    bg.y = (h - tex.height * scale) / 2;

    this.bgContainer.addChild(bg);
  }

  // 布局角色精灵
  setupUnits(party: BattleUnit[], enemies: BattleUnit[]): void {
    this.unitContainer.removeChildren();
    this.partySprites.clear();
    this.enemySprites.clear();

    const w = this.game.width;
    const h = this.game.height;

    // 敌方布局（上半屏）
    const enemyY = h * 0.35;
    const enemySpacing = Math.min(160, w / (enemies.length + 1));
    const enemyStartX = (w - enemySpacing * (enemies.length - 1)) / 2;

    enemies.forEach((unit, i) => {
      const animConfig = this.getAnimConfig(unit);
      const sprite = new CharacterSprite(unit, animConfig);
      sprite.setBasePosition(enemyStartX + i * enemySpacing, enemyY);
      this.unitContainer.addChild(sprite);
      this.enemySprites.set(unit.id, sprite);
    });

    // 我方布局（下半屏）
    const partyY = h * 0.72;
    const partySpacing = Math.min(140, w / (party.length + 1));
    const partyStartX = (w - partySpacing * (party.length - 1)) / 2;

    party.forEach((unit, i) => {
      const animConfig = this.getAnimConfig(unit);
      const sprite = new CharacterSprite(unit, animConfig);
      sprite.setBasePosition(partyStartX + i * partySpacing, partyY);
      this.unitContainer.addChild(sprite);
      this.partySprites.set(unit.id, sprite);
    });
  }

  // 获取角色的动画配置
  private getAnimConfig(unit: BattleUnit): CharacterAnimConfig {
    if (unit.isEnemy) {
      // 从敌人 ID 匹配动画配置（去掉数字后缀）
      const baseId = unit.id.replace(/_\d+$/, "");
      return ENEMY_ANIMS[baseId] || ENEMY_ANIMS["demon_soldier"];
    }
    return CHARACTER_ANIMS[unit.id] || CHARACTER_ANIMS["frieren"];
  }

  // 获取精灵
  getSprite(unit: BattleUnit): CharacterSprite | undefined {
    return unit.isEnemy
      ? this.enemySprites.get(unit.id)
      : this.partySprites.get(unit.id);
  }

  // 更新所有精灵状态（血条等）
  updateAllBars(): void {
    this.partySprites.forEach((s) => s.updateBars());
    this.enemySprites.forEach((s) => s.updateBars());
  }

  // 每帧更新
  tick(delta: number): void {
    this.partySprites.forEach((s) => s.tick(delta));
    this.enemySprites.forEach((s) => s.tick(delta));
  }

  // ===== 动画事件处理 =====

  async handleAnimationEvent(
    eventType: AnimationEventType,
    data: AnimationEventData,
  ): Promise<void> {
    switch (eventType) {
      case "physicalAttack":
      case "physicalSkill":
        await this.playPhysicalAttack(data);
        break;
      case "magicalAttack":
      case "magicalSkill":
        await this.playMagicalAttack(data, eventType === "magicalSkill");
        break;
      case "aoeAttack":
        await this.playAoeAttack(data);
        break;
      case "buff":
        await this.playBuff(data);
        break;
      case "debuff":
        await this.playDebuff(data);
        break;
      case "heal":
        await this.playHeal(data);
        break;
      case "defend":
        await this.playDefend(data);
        break;
      case "death":
        await this.playDeath(data);
        break;
      case "ultimateCutIn":
        await this.playUltimateCutIn(data);
        break;
    }
    this.updateAllBars();
  }

  // 物理攻击动画
  private async playPhysicalAttack(data: AnimationEventData): Promise<void> {
    const attacker = this.getSprite(data.attacker!);
    const target = this.getSprite(data.target!);
    if (!attacker || !target) return;

    const config = data.skill ? SKILL_EFFECTS[data.skill.id] : null;

    // 攻击者前冲
    await attacker.playAnim("attack");

    // 目标受击 + 特效 + 伤害数字
    const promises: Promise<void>[] = [target.playAnim("hurt")];

    if (config) {
      promises.push(
        this.skillEffects.playHitEffect(target.x, target.y - 30, config),
      );
    }

    DamagePopup.show(
      this.popupContainer,
      target.x,
      target.y - 50,
      data.damage!,
      "physical",
      { isCritical: data.isCritical, elementAdvantage: data.elementAdvantage },
    );

    if (config && config.screenShake > 0) {
      promises.push(this.screenShake(config.screenShake));
    }

    await Promise.all(promises);
  }

  // 魔法攻击动画
  private async playMagicalAttack(
    data: AnimationEventData,
    isSkill: boolean,
  ): Promise<void> {
    const attacker = this.getSprite(data.attacker!);
    const target = this.getSprite(data.target!);
    if (!attacker || !target) return;

    const config = data.skill
      ? SKILL_EFFECTS[data.skill.id]
      : this.defaultMagicConfig();

    // 施法动画
    await attacker.playAnim("cast");

    // 光束
    if (config.hasBeam) {
      await this.skillEffects.playBeam(
        attacker.x,
        attacker.y - 40,
        target.x,
        target.y - 30,
        config,
      );
    }

    // 命中特效 + 受击 + 伤害数字
    const promises: Promise<void>[] = [
      target.playAnim("hurt"),
      this.skillEffects.playHitEffect(target.x, target.y - 30, config),
    ];

    DamagePopup.show(
      this.popupContainer,
      target.x,
      target.y - 50,
      data.damage!,
      "magical",
      { isCritical: data.isCritical, elementAdvantage: data.elementAdvantage },
    );

    if (config.screenShake > 0) {
      promises.push(this.screenShake(config.screenShake));
    }

    await Promise.all(promises);
  }

  // AOE 攻击动画
  private async playAoeAttack(data: AnimationEventData): Promise<void> {
    const attacker = this.getSprite(data.attacker!);
    if (!attacker) return;

    const config = data.skill
      ? SKILL_EFFECTS[data.skill.id]
      : this.defaultMagicConfig();

    await attacker.playAnim("cast");

    // 全屏闪光
    await this.skillEffects.playScreenFlash(
      this.game.width,
      this.game.height,
      config,
    );

    // 所有目标同时受击
    const promises: Promise<void>[] = [];
    data.targets!.forEach((t, i) => {
      const sprite = this.getSprite(t);
      if (sprite) {
        promises.push(sprite.playAnim("hurt"));
        promises.push(
          this.skillEffects.playHitEffect(sprite.x, sprite.y - 30, config),
        );
        DamagePopup.show(
          this.popupContainer,
          sprite.x,
          sprite.y - 50,
          data.damages![i],
          "magical",
          {
            isCritical: data.isCritical,
            elementAdvantage: data.elementAdvantage,
          },
        );
      }
    });

    if (config.screenShake > 0) {
      promises.push(this.screenShake(config.screenShake));
    }

    await Promise.all(promises);
  }

  // Buff 动画
  private async playBuff(data: AnimationEventData): Promise<void> {
    const target = this.getSprite(data.target!);
    if (!target) return;

    const text = `${data.statName} ${data.isPositive ? "▲" : "▼"}`;
    DamagePopup.show(
      this.popupContainer,
      target.x,
      target.y - 50,
      text,
      data.isPositive ? "buff" : "debuff",
    );
    await wait(500);
  }

  // Debuff 动画
  private async playDebuff(data: AnimationEventData): Promise<void> {
    const caster = data.caster ? this.getSprite(data.caster) : null;
    const target = this.getSprite(data.target!);
    if (!target) return;

    const config = data.skill ? SKILL_EFFECTS[data.skill.id] : null;

    if (caster && config?.hasBeam) {
      await caster.playAnim("cast");
      await this.skillEffects.playBeam(
        caster.x,
        caster.y - 40,
        target.x,
        target.y - 30,
        config,
      );
    }

    if (data.damage && data.damage > 0) {
      DamagePopup.show(
        this.popupContainer,
        target.x,
        target.y - 50,
        data.damage,
        "magical",
      );
      await target.playAnim("hurt");
    }

    DamagePopup.show(
      this.popupContainer,
      target.x,
      target.y - 70,
      `${data.statName} ▼`,
      "debuff",
    );
    await wait(400);
  }

  // 回复动画
  private async playHeal(data: AnimationEventData): Promise<void> {
    const target = this.getSprite(data.target!);
    if (!target) return;

    await Promise.all([
      this.skillEffects.playHealEffect(target.x, target.y - 20),
      (async () => {
        DamagePopup.show(
          this.popupContainer,
          target.x,
          target.y - 50,
          `+${data.healAmount}`,
          "heal",
        );
      })(),
    ]);
  }

  // 防御动画
  private async playDefend(data: AnimationEventData): Promise<void> {
    const target = this.getSprite(data.target!);
    if (!target) return;

    await Promise.all([
      target.playAnim("defend"),
      this.skillEffects.playShield(target.x, target.y),
    ]);

    DamagePopup.show(
      this.popupContainer,
      target.x,
      target.y - 50,
      "防御",
      "status",
    );
  }

  // 死亡动画
  private async playDeath(data: AnimationEventData): Promise<void> {
    const target = this.getSprite(data.target!);
    if (!target) return;
    await target.playAnim("death");
    target.setDead();
  }

  // 必杀技 Cut-In 演出
  private async playUltimateCutIn(data: AnimationEventData): Promise<void> {
    const attacker = data.attacker;
    if (!attacker) return;

    const w = this.game.width;
    const h = this.game.height;

    // 创建全屏遮罩
    const overlay = new Graphics();
    overlay.rect(0, 0, w, h);
    overlay.fill({ color: 0x000000, alpha: 0.85 });
    this.effectContainer.addChild(overlay);

    // 横幅背景条
    const banner = new Graphics();
    const bannerH = 80;
    banner.rect(0, h / 2 - bannerH / 2, w, bannerH);
    const bannerColor = attacker.isEnemy ? 0x7f1d1d : 0x1e1b4b;
    banner.fill({ color: bannerColor, alpha: 0.9 });
    // 上下金色边线
    banner.rect(0, h / 2 - bannerH / 2, w, 2);
    banner.fill({ color: 0xffd700 });
    banner.rect(0, h / 2 + bannerH / 2 - 2, w, 2);
    banner.fill({ color: 0xffd700 });
    this.effectContainer.addChild(banner);

    // 角色图标
    const { Text } = await import("pixi.js");
    const icon = new Text({
      text: attacker.visual.icon,
      style: { fontSize: 42 },
    });
    icon.anchor.set(0.5);
    icon.x = w * 0.3;
    icon.y = h / 2;
    this.effectContainer.addChild(icon);

    // 技能名称
    const skillName = data.skill?.name || "必杀技";
    const nameText = new Text({
      text: `『 ${skillName} 』`,
      style: {
        fontFamily: "Noto Sans SC, sans-serif",
        fontSize: 28,
        fontWeight: "700",
        fill: 0xffd700,
        letterSpacing: 4,
      },
    });
    nameText.anchor.set(0.5);
    nameText.x = w * 0.6;
    nameText.y = h / 2 - 8;
    this.effectContainer.addChild(nameText);

    // 角色名
    const charText = new Text({
      text: attacker.name,
      style: {
        fontFamily: "Noto Sans SC, sans-serif",
        fontSize: 14,
        fill: 0x94a3b8,
      },
    });
    charText.anchor.set(0.5);
    charText.x = w * 0.6;
    charText.y = h / 2 + 20;
    this.effectContainer.addChild(charText);

    // 闪光效果
    const flash = new Graphics();
    flash.rect(0, 0, w, h);
    flash.fill({ color: 0xffffff, alpha: 0.4 });
    this.effectContainer.addChild(flash);

    await wait(100);
    flash.alpha = 0;

    // 停留展示
    await wait(1200);

    // 淡出移除
    overlay.alpha = 0;
    banner.alpha = 0;
    icon.alpha = 0;
    nameText.alpha = 0;
    charText.alpha = 0;

    await wait(200);

    this.effectContainer.removeChild(overlay);
    this.effectContainer.removeChild(banner);
    this.effectContainer.removeChild(icon);
    this.effectContainer.removeChild(nameText);
    this.effectContainer.removeChild(charText);
    this.effectContainer.removeChild(flash);
    overlay.destroy();
    banner.destroy();
    icon.destroy();
    nameText.destroy();
    charText.destroy();
    flash.destroy();
  }

  // 胜利演出
  async playVictory(): Promise<void> {
    // 所有存活我方单位播放胜利动画
    const promises: Promise<void>[] = [];
    this.partySprites.forEach((sprite) => {
      if (!sprite.unit.isDead) {
        promises.push(sprite.playAnim("victory"));
      }
    });
    await Promise.all(promises);
  }

  // 屏幕震动
  private async screenShake(intensity: number): Promise<void> {
    const original = { x: this.rootContainer.x, y: this.rootContainer.y };
    for (let i = 0; i < 6; i++) {
      this.rootContainer.x = original.x + (Math.random() - 0.5) * intensity * 2;
      this.rootContainer.y = original.y + (Math.random() - 0.5) * intensity * 2;
      await wait(30);
    }
    this.rootContainer.x = original.x;
    this.rootContainer.y = original.y;
  }

  // 默认魔法配置（基础攻击用）
  private defaultMagicConfig(): SkillEffectConfig {
    return {
      casterAnim: "cast",
      color: 0xa78bfa,
      particleCount: 10,
      hasBeam: true,
      beamColor: 0xa78bfa,
      beamWidth: 3,
      screenShake: 2,
      screenFlash: false,
      effectDuration: 500,
      hitEffect: "burst",
    };
  }

  // 高亮指定单位（目标选择时）
  highlightEnemies(highlight: boolean): void {
    this.enemySprites.forEach((sprite) => {
      if (!sprite.unit.isDead) {
        sprite.alpha = highlight ? 1 : 0.8;
        sprite.cursor = highlight ? "pointer" : "default";
        sprite.eventMode = highlight ? "static" : "none";
      }
    });
  }

  destroy(): void {
    this.skillEffects.destroy();
    this.rootContainer.removeFromParent();
    this.rootContainer.destroy({ children: true });
  }
}
