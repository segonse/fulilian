// 伤害数字弹出组件 — 支持暴击大字、属性克制标记、治疗数字、连击
import { Container } from 'pixi.js';
import gsap from 'gsap';
import { UIText } from '../framework/UIText';
import { Theme } from '../theme/Theme';

export interface DamageNumberOptions {
  value: number;
  x: number;
  y: number;
  isCritical?: boolean;
  isHeal?: boolean;
  elementAdvantage?: 'super' | 'resist' | 'normal';
  statusApplied?: string;
}

export class DamageNumber {
  // 在指定容器中显示伤害数字
  static show(parent: Container, options: DamageNumberOptions): void {
    const { value, x, y, isCritical, isHeal, elementAdvantage, statusApplied } = options;

    // 确定颜色和大小
    let color: number;
    let fontSize: number;
    let prefix = '';
    let suffix = '';

    if (isHeal) {
      color = Theme.colors.hp;
      fontSize = Theme.fontSize.lg;
      prefix = '+';
    } else if (isCritical) {
      color = Theme.colors.gold;
      fontSize = Theme.fontSize.xxl + 4;
      suffix = '!';
    } else if (elementAdvantage === 'super') {
      color = Theme.colors.accent;
      fontSize = Theme.fontSize.xl;
    } else if (elementAdvantage === 'resist') {
      color = Theme.colors.textDim;
      fontSize = Theme.fontSize.md;
    } else {
      color = Theme.colors.textBright;
      fontSize = Theme.fontSize.lg;
    }

    // 主数字
    const text = new UIText({
      text: `${prefix}${value}${suffix}`,
      style: {
        fontSize,
        fill: color,
        fontWeight: 'bold',
        stroke: { color: 0x000000, width: isCritical ? 4 : 2 },
        dropShadow: isCritical ? {
          alpha: 0.5,
          angle: Math.PI / 4,
          blur: 4,
          color: 0x000000,
          distance: 2,
        } : undefined,
      },
    });
    text.x = x - text.compWidth / 2;
    text.y = y;
    parent.addChild(text);

    // 暴击时额外添加 "CRITICAL" 标签
    let critLabel: UIText | null = null;
    if (isCritical && !isHeal) {
      critLabel = new UIText({
        text: 'CRITICAL',
        style: {
          fontSize: Theme.fontSize.xs,
          fill: Theme.colors.gold,
          fontWeight: 'bold',
          stroke: { color: 0x000000, width: 2 },
        },
      });
      critLabel.x = x - critLabel.compWidth / 2;
      critLabel.y = y - 16;
      critLabel.alpha = 0;
      parent.addChild(critLabel);
    }

    // 属性克制标记
    let elemLabel: UIText | null = null;
    if (elementAdvantage === 'super') {
      elemLabel = new UIText({
        text: '效果拔群！',
        style: {
          fontSize: Theme.fontSize.xs,
          fill: Theme.colors.accent,
          stroke: { color: 0x000000, width: 2 },
        },
      });
      elemLabel.x = x - elemLabel.compWidth / 2;
      elemLabel.y = y + fontSize + 2;
      elemLabel.alpha = 0;
      parent.addChild(elemLabel);
    } else if (elementAdvantage === 'resist') {
      elemLabel = new UIText({
        text: '效果微弱...',
        style: {
          fontSize: Theme.fontSize.xs,
          fill: Theme.colors.textMuted,
          stroke: { color: 0x000000, width: 2 },
        },
      });
      elemLabel.x = x - elemLabel.compWidth / 2;
      elemLabel.y = y + fontSize + 2;
      elemLabel.alpha = 0;
      parent.addChild(elemLabel);
    }

    // 状态异常图标
    let statusLabel: UIText | null = null;
    if (statusApplied) {
      const statusMap: Record<string, string> = {
        poison: '☠️ 中毒',
        burn: '🔥 灼烧',
        stun: '💫 眩晕',
        silence: '🔇 沉默',
        bleed: '🩸 流血',
      };
      statusLabel = new UIText({
        text: statusMap[statusApplied] ?? statusApplied,
        style: {
          fontSize: Theme.fontSize.xs,
          fill: Theme.colors.warning,
          stroke: { color: 0x000000, width: 2 },
        },
      });
      statusLabel.x = x - statusLabel.compWidth / 2;
      statusLabel.y = y + fontSize + (elemLabel ? 16 : 2);
      statusLabel.alpha = 0;
      parent.addChild(statusLabel);
    }

    // ===== 动画 =====

    // 主数字：弹起 + 淡出
    const startScale = isCritical ? 1.5 : 1;
    text.scale.set(startScale);
    text.alpha = 0;

    gsap.to(text, {
      alpha: 1,
      duration: 0.1,
    });

    if (isCritical) {
      gsap.to(text.scale, {
        x: 1,
        y: 1,
        duration: 0.3,
        ease: 'back.out(2)',
      });
      // 震动
      gsap.to(text, {
        x: text.x + 3,
        duration: 0.05,
        repeat: 5,
        yoyo: true,
      });
    }

    gsap.to(text, {
      y: text.y - 40,
      alpha: 0,
      duration: 1.2,
      delay: 0.3,
      ease: 'power2.out',
      onComplete: () => {
        if (text.parent) text.parent.removeChild(text);
        text.destroy();
      },
    });

    // CRITICAL 标签
    if (critLabel) {
      gsap.to(critLabel, {
        alpha: 1,
        y: critLabel.y - 8,
        duration: 0.3,
        delay: 0.1,
        ease: 'power2.out',
      });
      gsap.to(critLabel, {
        alpha: 0,
        duration: 0.4,
        delay: 0.8,
        onComplete: () => {
          if (critLabel!.parent) critLabel!.parent.removeChild(critLabel!);
          critLabel!.destroy();
        },
      });
    }

    // 属性克制标签
    if (elemLabel) {
      gsap.to(elemLabel, {
        alpha: 1,
        duration: 0.3,
        delay: 0.15,
      });
      gsap.to(elemLabel, {
        alpha: 0,
        y: elemLabel.y + 10,
        duration: 0.5,
        delay: 0.8,
        onComplete: () => {
          if (elemLabel!.parent) elemLabel!.parent.removeChild(elemLabel!);
          elemLabel!.destroy();
        },
      });
    }

    // 状态异常标签
    if (statusLabel) {
      gsap.to(statusLabel, {
        alpha: 1,
        duration: 0.3,
        delay: 0.2,
      });
      gsap.to(statusLabel, {
        alpha: 0,
        duration: 0.5,
        delay: 1.0,
        onComplete: () => {
          if (statusLabel!.parent) statusLabel!.parent.removeChild(statusLabel!);
          statusLabel!.destroy();
        },
      });
    }
  }
}
