// 伤害/回复/状态数字弹出
import { Text, Container } from 'pixi.js';

type PopupType = 'physical' | 'magical' | 'heal' | 'buff' | 'debuff' | 'status';

const COLOR_MAP: Record<PopupType, number> = {
  physical: 0xff6b6b,
  magical: 0xc084fc,
  heal: 0x4ade80,
  buff: 0x4ade80,
  debuff: 0xef4444,
  status: 0x60a5fa,
};

export class DamagePopup {
  static show(parent: Container, x: number, y: number, text: string | number, type: PopupType = 'physical'): void {
    const color = COLOR_MAP[type] || 0xffffff;
    const fontSize = type === 'physical' || type === 'magical' ? 22 : 16;

    const label = new Text({
      text: String(text),
      style: {
        fontFamily: 'Noto Sans SC, sans-serif',
        fontSize,
        fontWeight: '800',
        fill: color,
        dropShadow: { color: 0x000000, blur: 4, distance: 2 },
      },
    });
    label.anchor.set(0.5, 0.5);
    label.x = x + (Math.random() - 0.5) * 30;
    label.y = y;
    label.scale.set(0.5);
    parent.addChild(label);

    let elapsed = 0;
    const duration = 800;

    const animate = () => {
      elapsed += 16;
      const progress = elapsed / duration;

      // 缩放弹出
      if (progress < 0.2) {
        label.scale.set(0.5 + progress * 3.5);
      } else if (progress < 0.4) {
        label.scale.set(1.2 - (progress - 0.2) * 1);
      } else {
        label.scale.set(1);
      }

      // 上浮
      label.y = y - progress * 50;
      // 淡出
      label.alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        label.removeFromParent();
        label.destroy();
      }
    };

    requestAnimationFrame(animate);
  }
}
