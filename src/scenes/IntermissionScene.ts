// 过场场景
import { Container, Text, Graphics } from 'pixi.js';
import { Game } from '../core/Game';
import { eventBus } from '../core/EventBus';
import type { Scene } from '../data/types';

export class IntermissionScene implements Scene {
  name = 'intermission';
  private container: Container = new Container();
  private game: Game;
  private title: string;
  private desc: string;
  private btnLabel: string;
  private eventName: string;

  constructor(title: string, desc: string, btnLabel: string, eventName: string) {
    this.game = Game.getInstance();
    this.title = title;
    this.desc = desc;
    this.btnLabel = btnLabel;
    this.eventName = eventName;
  }

  async init(): Promise<void> {
    const w = this.game.width;
    const h = this.game.height;

    const bg = new Graphics();
    bg.rect(0, 0, w, h);
    bg.fill({ color: 0x0a0e1a });
    bg.circle(w * 0.3, h * 0.4, 180);
    bg.fill({ color: 0x6c63ff, alpha: 0.04 });
    this.container.addChild(bg);

    const titleText = new Text({
      text: this.title,
      style: {
        fontFamily: 'Noto Sans SC, sans-serif',
        fontSize: 32,
        fontWeight: '700',
        fill: 0xffd700,
      },
    });
    titleText.anchor.set(0.5);
    titleText.x = w / 2;
    titleText.y = h * 0.35;
    this.container.addChild(titleText);

    const descText = new Text({
      text: this.desc,
      style: {
        fontFamily: 'Noto Sans SC, sans-serif',
        fontSize: 16,
        fill: 0x94a3b8,
        wordWrap: true,
        wordWrapWidth: 400,
        align: 'center',
        lineHeight: 28,
      },
    });
    descText.anchor.set(0.5);
    descText.x = w / 2;
    descText.y = h * 0.48;
    this.container.addChild(descText);

    const btnW = 180;
    const btnH = 45;
    const btn = new Graphics();
    btn.roundRect(w / 2 - btnW / 2, h * 0.62, btnW, btnH, 10);
    btn.fill({ color: 0x6c63ff });
    btn.eventMode = 'static';
    btn.cursor = 'pointer';
    this.container.addChild(btn);

    const btnText = new Text({
      text: this.btnLabel,
      style: {
        fontFamily: 'Noto Sans SC, sans-serif',
        fontSize: 16,
        fill: 0xffffff,
        fontWeight: '600',
      },
    });
    btnText.anchor.set(0.5);
    btnText.x = w / 2;
    btnText.y = h * 0.62 + btnH / 2;
    this.container.addChild(btnText);

    btn.on('pointerover', () => { btn.tint = 0xccccff; });
    btn.on('pointerout', () => { btn.tint = 0xffffff; });
    btn.on('pointerdown', () => { eventBus.emit(this.eventName); });

    this.game.app.stage.addChild(this.container);
  }

  update(_delta: number): void {}

  destroy(): void {
    this.container.removeFromParent();
    this.container.destroy({ children: true });
  }
}
