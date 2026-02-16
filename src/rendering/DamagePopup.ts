// 伤害/回复/状态数字弹出 — 支持暴击、属性克制、状态异常
import { Text, Container } from "pixi.js";

type PopupType = "physical" | "magical" | "heal" | "buff" | "debuff" | "status";

export interface PopupOptions {
  isCritical?: boolean;
  elementAdvantage?: "super" | "resist" | "normal";
  statusIcon?: string;
}

const COLOR_MAP: Record<PopupType, number> = {
  physical: 0xff6b6b,
  magical: 0xc084fc,
  heal: 0x4ade80,
  buff: 0x4ade80,
  debuff: 0xef4444,
  status: 0x60a5fa,
};

export class DamagePopup {
  static show(
    parent: Container,
    x: number,
    y: number,
    text: string | number,
    type: PopupType = "physical",
    options?: PopupOptions,
  ): void {
    const isCrit = options?.isCritical ?? false;
    const elemAdv = options?.elementAdvantage ?? "normal";

    // 暴击用金色大字，克制用亮色
    let color = COLOR_MAP[type] || 0xffffff;
    if (isCrit) color = 0xffd700;
    if (elemAdv === "super") color = 0x38bdf8;
    if (elemAdv === "resist") color = 0x9ca3b8;

    const baseFontSize = type === "physical" || type === "magical" ? 22 : 16;
    const fontSize = isCrit ? baseFontSize + 10 : baseFontSize;

    // 组装显示文本
    let displayText = String(text);
    if (isCrit) displayText = `💥 ${displayText}`;
    if (elemAdv === "super") displayText += " ⚡";
    if (elemAdv === "resist") displayText += " 🛡";
    if (options?.statusIcon) displayText += ` ${options.statusIcon}`;

    const label = new Text({
      text: displayText,
      style: {
        fontFamily: "Noto Sans SC, sans-serif",
        fontSize,
        fontWeight: "800",
        fill: color,
        dropShadow: { color: 0x000000, blur: isCrit ? 6 : 4, distance: 2 },
      },
    });
    label.anchor.set(0.5, 0.5);
    label.x = x + (Math.random() - 0.5) * 30;
    label.y = y;
    label.scale.set(0.5);
    parent.addChild(label);

    let elapsed = 0;
    const duration = isCrit ? 1000 : 800;
    const baseY = label.y;
    const baseX = label.x;

    const animate = () => {
      elapsed += 16;
      const progress = elapsed / duration;

      // 暴击：更大的弹出缩放 + 水平震动
      if (isCrit) {
        if (progress < 0.15) {
          label.scale.set(0.5 + progress * 6);
        } else if (progress < 0.3) {
          label.scale.set(1.4 - (progress - 0.15) * 2);
        } else {
          label.scale.set(1.1);
        }
        // 震动
        if (progress < 0.3) {
          label.x = baseX + (Math.random() - 0.5) * 6;
        } else {
          label.x = baseX;
        }
      } else {
        if (progress < 0.2) {
          label.scale.set(0.5 + progress * 3.5);
        } else if (progress < 0.4) {
          label.scale.set(1.2 - (progress - 0.2) * 1);
        } else {
          label.scale.set(1);
        }
      }

      // 上浮
      label.y = baseY - progress * (isCrit ? 70 : 50);
      // 淡出
      const fadeStart = isCrit ? 0.7 : 0.6;
      label.alpha =
        progress > fadeStart ? 1 - (progress - fadeStart) / (1 - fadeStart) : 1;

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
