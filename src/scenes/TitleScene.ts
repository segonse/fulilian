// 标题场景
import { Container, Text, Graphics } from 'pixi.js';
import { Game } from '../core/Game';
import { eventBus } from '../core/EventBus';
import type { Scene } from '../data/types';

export class TitleScene implements Scene {
  name = 'title';
  private container: Container = new Container();
  private game: Game;

  constructor() {
    this.game = Game.getInstance();
  }

  async init(): Promise<void> {
    const w = this.game.width;
    const h = this.game.height;

    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, w, h);
    bg.fill({ color: 0x0a0e1a });

    // 装饰光斑
    bg.circle(w * 0.3, h * 0.4, 200);
    bg.fill({ color: 0x6c63ff, alpha: 0.05 });
    bg.circle(w * 0.7, h * 0.6, 150);
    bg.fill({ color: 0xff6b9d, alpha: 0.04 });

    this.container.addChild(bg);

    // 标题
    const title = new Text({
      text: '葬送的芙莉蓮',
      style: {
        fontFamily: 'Noto Sans SC, sans-serif',
        fontSize: 48,
        fontWeight: '700',
        fill: [0xe2e8f0, 0xc4b5fd, 0xa78bfa],
        letterSpacing: 4,
      },
    });
    title.anchor.set(0.5);
    title.x = w / 2;
    title.y = h * 0.3;
    this.container.addChild(title);

    // 副标题
    const subtitle = new Text({
      text: '回 憶 之 旅',
      style: {
        fontFamily: 'Noto Sans SC, sans-serif',
        fontSize: 22,
        fill: 0x94a3b8,
        fontWeight: '300',
        letterSpacing: 8,
      },
    });
    subtitle.anchor.set(0.5);
    subtitle.x = w / 2;
    subtitle.y = h * 0.38;
    this.container.addChild(subtitle);

    // 类型标签
    const desc = new Text({
      text: '回合制 RPG · 原型演示',
      style: {
        fontFamily: 'Noto Sans SC, sans-serif',
        fontSize: 14,
        fill: 0x64748b,
      },
    });
    desc.anchor.set(0.5);
    desc.x = w / 2;
    desc.y = h * 0.44;
    this.container.addChild(desc);

    // 开始按钮
    const btnW = 200;
    const btnH = 50;
    const btn = new Graphics();
    btn.roundRect(w / 2 - btnW / 2, h * 0.58, btnW, btnH, 10);
    btn.fill({ color: 0x6c63ff });
    btn.eventMode = 'static';
    btn.cursor = 'pointer';
    this.container.addChild(btn);

    const btnText = new Text({
      text: '开始冒险',
      style: {
        fontFamily: 'Noto Sans SC, sans-serif',
        fontSize: 18,
        fill: 0xffffff,
        fontWeight: '600',
      },
    });
    btnText.anchor.set(0.5);
    btnText.x = w / 2;
    btnText.y = h * 0.58 + btnH / 2;
    this.container.addChild(btnText);

    btn.on('pointerover', () => { btn.tint = 0xccccff; });
    btn.on('pointerout', () => { btn.tint = 0xffffff; });
    btn.on('pointerdown', () => {
      eventBus.emit('start-game');
    });

    // 角色预览
    const partyText = new Text({
      text: '🧝‍♀️ 芙莉蓮    🧙‍♀️ 费伦    ⚔️ 修塔尔克',
      style: {
        fontFamily: 'Noto Sans SC, sans-serif',
        fontSize: 14,
        fill: 0x64748b,
      },
    });
    partyText.anchor.set(0.5);
    partyText.x = w / 2;
    partyText.y = h * 0.72;
    this.container.addChild(partyText);

    this.game.app.stage.addChild(this.container);
  }

  update(_delta: number): void {
    // 标题场景暂无帧更新
  }

  destroy(): void {
    this.container.removeFromParent();
    this.container.destroy({ children: true });
  }
}
