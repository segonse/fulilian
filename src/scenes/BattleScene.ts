// 战斗场景 — 连接 BattleManager + BattleRenderer + BattleHUD
import { Game } from "../core/Game";
import { BattleManager } from "../battle/BattleManager";
import { BattleRenderer } from "../rendering/BattleRenderer";
import { BattleHUD } from "../ui/BattleHUD";
import { PARTY_MEMBERS } from "../data/characters";
import { ENEMY_GROUPS } from "../data/enemies";
import type { Scene, EnemyGroupDef } from "../data/types";

export class BattleScene implements Scene {
  name = "battle";
  private game: Game;
  private battle!: BattleManager;
  private renderer!: BattleRenderer;
  private hud!: BattleHUD;
  private groupId: string;
  private targetSelectCallback: ((targetId: string) => void) | null = null;

  constructor(groupId: string) {
    this.game = Game.getInstance();
    this.groupId = groupId;
  }

  async init(): Promise<void> {
    const group: EnemyGroupDef = ENEMY_GROUPS[this.groupId];

    // 创建战斗管理器
    this.battle = new BattleManager(PARTY_MEMBERS, group, () => {
      this.hud?.render();
      this.renderer?.updateAllBars();
    });

    // 预加载 PNG 资源（加载到缓存后，后续同步方法可直接命中）
    const partyVisuals: Record<
      string,
      import("../data/types").CharacterVisual
    > = {};
    for (const u of this.battle.party) partyVisuals[u.id] = u.visual;
    const enemyVisuals: Record<
      string,
      import("../data/types").CharacterVisual
    > = {};
    for (const u of this.battle.enemies) enemyVisuals[u.id] = u.visual;

    await this.game.assetLoader.preloadBattleAssets(
      this.battle.party.map((u) => u.id),
      this.battle.enemies.map((u) => u.id),
      group.background,
      this.game.width,
      this.game.height,
      partyVisuals,
      enemyVisuals,
    );

    // 创建 PixiJS 渲染器
    this.renderer = new BattleRenderer();
    this.renderer.setBackground(group.background);
    this.renderer.setupUnits(this.battle.party, this.battle.enemies);

    // 注册动画回调
    this.battle.onAnimation = async (type, data) => {
      await this.renderer.handleAnimationEvent(type, data);
    };

    // 创建 DOM HUD
    this.hud = new BattleHUD(this.battle);

    // 监听目标选择事件
    window.addEventListener(
      "enable-target-select",
      this.onEnableTargetSelect as EventListener,
    );
    window.addEventListener(
      "disable-target-select",
      this.onDisableTargetSelect as EventListener,
    );

    // 初始渲染
    this.hud.render();

    // 启动战斗
    await this.battle.start();
  }

  update(delta: number): void {
    this.renderer?.tick(delta);
  }

  // 启用目标选择：让敌方精灵变为可点击
  private onEnableTargetSelect = (e: Event): void => {
    const callback = (e as CustomEvent).detail as (targetId: string) => void;
    this.targetSelectCallback = callback;
    this.renderer.highlightEnemies(true);

    // 为每个存活敌方精灵注册点击
    for (const enemy of this.battle.getAliveEnemies()) {
      const sprite = this.renderer.getSprite(enemy);
      if (sprite) {
        sprite.eventMode = "static";
        sprite.cursor = "pointer";
        sprite.removeAllListeners();
        sprite.on("pointerdown", () => {
          if (this.targetSelectCallback) {
            this.targetSelectCallback(enemy.id);
            this.targetSelectCallback = null;
            this.renderer.highlightEnemies(false);
          }
        });
      }
    }
  };

  private onDisableTargetSelect = (): void => {
    this.targetSelectCallback = null;
    this.renderer.highlightEnemies(false);
    for (const enemy of this.battle.enemies) {
      const sprite = this.renderer.getSprite(enemy);
      if (sprite) {
        sprite.eventMode = "none";
        sprite.removeAllListeners();
      }
    }
  };

  destroy(): void {
    window.removeEventListener(
      "enable-target-select",
      this.onEnableTargetSelect as EventListener,
    );
    window.removeEventListener(
      "disable-target-select",
      this.onDisableTargetSelect as EventListener,
    );
    this.renderer?.destroy();
    this.hud?.destroy();
  }
}
