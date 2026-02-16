// 行动顺序条组件 — 水平排列的回合顺序预览
import { Graphics } from 'pixi.js';
import gsap from 'gsap';
import { UIComponent } from '../framework/UIComponent';
import { UIText } from '../framework/UIText';
import { Theme, getElementColor } from '../theme/Theme';

export interface TurnOrderUnit {
  id: string;
  name: string;
  icon: string;
  element: string;
  isEnemy: boolean;
  isCurrent: boolean;
}

export interface TurnOrderBarOptions {
  width?: number;
  height?: number;
}

export class TurnOrderBar extends UIComponent {
  private _bg: Graphics;
  private _unitSlots: UIComponent[] = [];

  constructor(options: TurnOrderBarOptions = {}) {
    super({
      width: options.width ?? 600,
      height: options.height ?? 36,
    });

    // 背景
    this._bg = new Graphics();
    this._bg.roundRect(0, 0, this._compWidth, this._compHeight, Theme.radius.md);
    this._bg.fill({ color: Theme.colors.surface, alpha: 0.85 });
    this._bg.roundRect(0, 0, this._compWidth, this._compHeight, Theme.radius.md);
    this._bg.stroke({ color: Theme.colors.surfaceBorder, width: 1, alpha: 0.3 });
    this.addChild(this._bg);
  }

  // 更新行动顺序
  update(units: TurnOrderUnit[]): void {
    // 清除旧项
    for (const slot of this._unitSlots) {
      this.removeChild(slot);
      slot.destroy({ children: true });
    }
    this._unitSlots = [];

    if (units.length === 0) return;

    const slotW = Math.min(
      80,
      Math.floor((this._compWidth - Theme.spacing.md * 2) / units.length) - 2,
    );
    const startX = Math.round(
      (this._compWidth - (slotW + 2) * units.length + 2) / 2,
    );

    units.forEach((unit, index) => {
      const slot = this._createUnitSlot(unit, slotW);
      slot.x = startX + index * (slotW + 2);
      slot.y = Math.round((this._compHeight - slot.compHeight) / 2);

      // 入场动画
      slot.alpha = 0;
      gsap.to(slot, {
        alpha: 1,
        duration: 0.2,
        delay: index * 0.03,
        ease: 'power2.out',
      });

      this.addChild(slot);
      this._unitSlots.push(slot);
    });
  }

  private _createUnitSlot(unit: TurnOrderUnit, width: number): UIComponent {
    const h = this._compHeight - 8;
    const container = new SlotContainer({ width, height: h });

    // 背景
    const bg = new Graphics();
    bg.roundRect(0, 0, width, h, Theme.radius.sm);
    if (unit.isCurrent) {
      bg.fill({ color: Theme.colors.primary, alpha: 0.3 });
      bg.roundRect(0, 0, width, h, Theme.radius.sm);
      bg.stroke({ color: Theme.colors.primary, width: 1.5, alpha: 0.8 });
    } else {
      bg.fill({
        color: unit.isEnemy ? 0x2a0a0a : Theme.colors.surfaceLight,
        alpha: 0.7,
      });
    }
    container.addChild(bg);

    // 属性色条（底部 2px）
    if (unit.element !== 'none') {
      const strip = new Graphics();
      strip.rect(0, h - 2, width, 2);
      strip.fill({ color: getElementColor(unit.element) });
      container.addChild(strip);
    }

    // 图标 + 名字
    const icon = new UIText({
      text: unit.icon,
      style: { fontSize: 12 },
    });
    icon.x = 3;
    icon.y = Math.round((h - icon.compHeight) / 2);
    container.addChild(icon);

    // 缩短名字
    const shortName = unit.name.length > 4 ? unit.name.slice(0, 3) + '..' : unit.name;
    const name = new UIText({
      text: shortName,
      style: {
        fontSize: 10,
        fill: unit.isEnemy ? Theme.colors.danger : Theme.colors.text,
        fontWeight: unit.isCurrent ? 'bold' : 'normal',
      },
    });
    name.x = icon.x + icon.compWidth + 2;
    name.y = Math.round((h - name.compHeight) / 2);
    container.addChild(name);

    return container;
  }
}

// 内部用的具体容器类
class SlotContainer extends UIComponent {
  constructor(options: { width: number; height: number }) {
    super(options);
  }
}
