// 角色精灵 — 在 PixiJS 中渲染角色，支持动画状态切换
import { Container, Sprite, Text, Graphics } from "pixi.js";
import type {
  BattleUnit,
  CharacterAnimConfig,
  SpriteAnimDef,
} from "../data/types";
import { Game } from "../core/Game";

type AnimState =
  | "idle"
  | "attack"
  | "hurt"
  | "cast"
  | "death"
  | "defend"
  | "victory";

export class CharacterSprite extends Container {
  unit: BattleUnit;
  private bodySprite: Sprite;
  private nameLabel: Text;
  private hpBar: Graphics;
  private mpBar: Graphics | null = null;
  private animConfig: CharacterAnimConfig;

  // 动画状态
  private currentAnim: AnimState = "idle";
  private animTimer = 0;
  private animDuration = 0;
  private baseX = 0;
  private baseY = 0;
  private baseScaleX = 1;
  private baseScaleY = 1;
  private animResolve: (() => void) | null = null;

  constructor(unit: BattleUnit, animConfig: CharacterAnimConfig) {
    super();
    this.unit = unit;
    this.animConfig = animConfig;

    const game = Game.getInstance();
    const tex = game.assetLoader.getCharacterTexture(
      unit.id,
      unit.visual,
      unit.isEnemy,
    );

    // 身体精灵
    this.bodySprite = new Sprite(tex);
    this.bodySprite.anchor.set(0.5, 1);

    // 如果纹理尺寸与 visual 预期尺寸不同，按比例缩放
    const texW = tex.width;
    const texH = tex.height;
    if (
      texW > 0 &&
      texH > 0 &&
      unit.visual.width > 0 &&
      unit.visual.height > 0
    ) {
      const scaleX = unit.visual.width / texW;
      const scaleY = unit.visual.height / texH;
      const s = Math.min(scaleX, scaleY);
      this.baseScaleX = s;
      this.baseScaleY = s;
      this.bodySprite.scale.set(s, s);
    }

    this.addChild(this.bodySprite);

    // 名字标签
    this.nameLabel = new Text({
      text: unit.name,
      style: {
        fontFamily: "Noto Sans SC, sans-serif",
        fontSize: 13,
        fill: unit.isBoss ? 0xff6b9d : 0xe2e8f0,
        fontWeight: unit.isBoss ? "700" : "400",
        dropShadow: { color: 0x000000, blur: 2, distance: 1 },
      },
    });
    this.nameLabel.anchor.set(0.5, 0);
    this.nameLabel.y = 6;
    this.addChild(this.nameLabel);

    // HP 条
    this.hpBar = new Graphics();
    this.hpBar.y = 22;
    this.addChild(this.hpBar);

    // 我方角色显示 MP 条
    if (!unit.isEnemy) {
      this.mpBar = new Graphics();
      this.mpBar.y = 32;
      this.addChild(this.mpBar);
    }

    this.updateBars();
  }

  // 设置基础位置（用于动画偏移计算）
  setBasePosition(x: number, y: number): void {
    this.baseX = x;
    this.baseY = y;
    this.x = x;
    this.y = y;
  }

  // 播放指定动画状态，返回 Promise 在动画结束时 resolve
  playAnim(state: AnimState): Promise<void> {
    return new Promise((resolve) => {
      const def = this.animConfig[state];
      if (!def) {
        resolve();
        return;
      }

      this.currentAnim = state;
      this.animTimer = 0;
      this.animDuration = def.duration;
      this.animResolve = resolve;

      // 非循环动画到时间自动结束
      if (!def.loop) {
        setTimeout(() => {
          this.finishAnim();
        }, def.duration);
      }
    });
  }

  // 结束当前动画，回到 idle
  private finishAnim(): void {
    const resolve = this.animResolve;
    this.animResolve = null;
    this.currentAnim = "idle";
    this.animTimer = 0;
    // 重置位置
    this.x = this.baseX;
    this.y = this.baseY;
    this.bodySprite.scale.set(this.baseScaleX, this.baseScaleY);
    this.bodySprite.alpha = this.unit.isDead ? 0.2 : 1;
    resolve?.();
  }

  // 每帧更新
  tick(delta: number): void {
    this.animTimer += delta * 16.67; // delta 是帧数，转换为约 ms
    const def = this.animConfig[this.currentAnim];
    if (!def) return;

    const progress = Math.min(1, this.animTimer / def.duration);

    if (this.currentAnim === "idle" && def.loop) {
      // 待机浮动效果
      const wave = Math.sin((this.animTimer / def.duration) * Math.PI * 2);
      this.y = this.baseY + wave * (def.offsetY || 0);
    } else if (this.currentAnim === "death") {
      // 死亡：渐变
      this.bodySprite.alpha = 1 - progress * (1 - (def.alpha ?? 0));
      this.y = this.baseY + progress * (def.offsetY || 0);
      if (def.scaleX)
        this.bodySprite.scale.x =
          this.baseScaleX * (1 + (def.scaleX - 1) * progress);
      if (def.scaleY)
        this.bodySprite.scale.y =
          this.baseScaleY * (1 + (def.scaleY - 1) * progress);
    } else if (!def.loop) {
      // 非循环动画：用 ease-out 曲线
      const ease = 1 - Math.pow(1 - progress, 3);
      const backEase = progress < 0.5 ? ease : 1 - (progress - 0.5) * 2;

      if (def.offsetX) this.x = this.baseX + def.offsetX * backEase;
      if (def.offsetY) this.y = this.baseY + def.offsetY * backEase;
      if (def.scaleX)
        this.bodySprite.scale.x =
          this.baseScaleX * (1 + (def.scaleX - 1) * backEase);
      if (def.scaleY)
        this.bodySprite.scale.y =
          this.baseScaleY * (1 + (def.scaleY - 1) * backEase);
    }
  }

  // 更新血条和蓝条
  updateBars(): void {
    const barW = 50;
    const barH = 5;
    const hpRatio = this.unit.hp / this.unit.maxHp;
    const hpColor =
      hpRatio > 0.5 ? 0x4ade80 : hpRatio > 0.25 ? 0xfbbf24 : 0xef4444;

    this.hpBar.clear();
    this.hpBar.roundRect(-barW / 2, 0, barW, barH, 2);
    this.hpBar.fill({ color: 0x1e293b });
    this.hpBar.roundRect(-barW / 2, 0, barW * hpRatio, barH, 2);
    this.hpBar.fill({ color: hpColor });

    if (this.mpBar) {
      const mpRatio = this.unit.mp / this.unit.maxMp;
      this.mpBar.clear();
      this.mpBar.roundRect(-barW / 2, 0, barW, 4, 2);
      this.mpBar.fill({ color: 0x1e293b });
      this.mpBar.roundRect(-barW / 2, 0, barW * mpRatio, 4, 2);
      this.mpBar.fill({ color: 0x60a5fa });
    }
  }

  // 设置死亡外观
  setDead(): void {
    this.bodySprite.alpha = 0.2;
    this.bodySprite.tint = 0x888888;
  }
}
