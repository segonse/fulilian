// 战斗单位状态条 — 名字 + HP/MP/能量条 + 属性图标 + 状态异常图标
import { Graphics } from 'pixi.js';
import { UIComponent } from '../framework/UIComponent';
import { UIText } from '../framework/UIText';
import { UIProgressBar } from '../framework/UIProgressBar';
import { Theme } from '../theme/Theme';
import { getElementColor } from '../theme/Theme';

export interface UnitStatusBarOptions {
  name: string;
  element?: string;
  isEnemy?: boolean;
  width?: number;
  showMp?: boolean;
  showEnergy?: boolean;
}

export class UnitStatusBar extends UIComponent {
  private _nameText: UIText;
  private _elementIcon: UIText | null = null;
  private _hpBar: UIProgressBar;
  private _mpBar: UIProgressBar | null = null;
  private _energyBar: UIProgressBar | null = null;
  private _statusContainer: UIComponent | null = null;
  private _statusIcons: UIText[] = [];
  private _bg: Graphics;
  private _barWidth: number;

  constructor(options: UnitStatusBarOptions) {
    const width = options.width ?? 160;
    super({ width, height: 0 }); // 高度自动计算

    this._barWidth = width - Theme.spacing.md * 2;
    const isEnemy = options.isEnemy ?? false;

    // 背景
    this._bg = new Graphics();
    this.addChildAt(this._bg, 0);

    let y = Theme.spacing.sm;

    // 第一行：属性图标 + 名字
    const nameRow = Theme.spacing.md;
    if (options.element && options.element !== 'none') {
      const elemMap: Record<string, string> = {
        fire: '🔥', ice: '❄️', thunder: '⚡', light: '✨', dark: '🌑',
      };
      this._elementIcon = new UIText({
        text: elemMap[options.element] ?? '',
        style: { fontSize: 12 },
        x: nameRow,
        y,
      });
      this.addChild(this._elementIcon);
    }

    this._nameText = new UIText({
      text: options.name,
      style: {
        fontSize: Theme.fontSize.sm,
        fill: isEnemy ? Theme.colors.danger : Theme.colors.text,
        fontWeight: 'bold',
      },
      x: this._elementIcon ? nameRow + this._elementIcon.compWidth + 2 : nameRow,
      y,
    });
    this.addChild(this._nameText);
    y += this._nameText.compHeight + Theme.spacing.xs;

    // HP 条
    this._hpBar = UIProgressBar.createHPBar(this._barWidth, 12);
    this._hpBar.x = Theme.spacing.md;
    this._hpBar.y = y;
    this.addChild(this._hpBar);
    y += 12 + Theme.spacing.xs;

    // MP 条
    if (options.showMp !== false) {
      this._mpBar = UIProgressBar.createMPBar(this._barWidth, 8);
      this._mpBar.x = Theme.spacing.md;
      this._mpBar.y = y;
      this.addChild(this._mpBar);
      y += 8 + Theme.spacing.xs;
    }

    // 能量条
    if (options.showEnergy) {
      this._energyBar = UIProgressBar.createEnergyBar(this._barWidth, 6);
      this._energyBar.x = Theme.spacing.md;
      this._energyBar.y = y;
      this.addChild(this._energyBar);
      y += 6 + Theme.spacing.xs;
    }

    y += Theme.spacing.xs;
    this._compHeight = y;

    // 绘制背景
    this._drawBg(isEnemy);
  }

  private _drawBg(isEnemy: boolean): void {
    this._bg.clear();
    this._bg.roundRect(0, 0, this._compWidth, this._compHeight, Theme.radius.md);
    this._bg.fill({
      color: isEnemy ? 0x1a0a0a : Theme.colors.surface,
      alpha: 0.85,
    });
    this._bg.roundRect(0, 0, this._compWidth, this._compHeight, Theme.radius.md);
    this._bg.stroke({ color: Theme.colors.surfaceBorder, width: 1, alpha: 0.3 });
  }

  // ===== 更新值 =====

  updateHP(current: number, max: number): void {
    this._hpBar.setValue(current, max);
  }

  updateMP(current: number, max: number): void {
    this._mpBar?.setValue(current, max);
  }

  updateEnergy(current: number, max: number = 100): void {
    this._energyBar?.setValue(current, max);
  }

  // 更新状态异常图标
  updateStatusEffects(effects: { icon: string; name: string }[]): void {
    // 清除旧图标
    for (const icon of this._statusIcons) {
      this.removeChild(icon);
      icon.destroy();
    }
    this._statusIcons = [];

    if (effects.length === 0) return;

    let x = this._compWidth - Theme.spacing.md;
    for (const effect of effects) {
      const icon = new UIText({
        text: effect.icon,
        style: { fontSize: 10 },
      });
      x -= icon.compWidth + 1;
      icon.x = x;
      icon.y = Theme.spacing.sm;
      this.addChild(icon);
      this._statusIcons.push(icon);
    }
  }

  // 高亮当前行动单位
  setActive(active: boolean): void {
    this.alpha = active ? 1 : 0.7;
    if (active) {
      this._bg.clear();
      this._bg.roundRect(0, 0, this._compWidth, this._compHeight, Theme.radius.md);
      this._bg.fill({ color: Theme.colors.surface, alpha: 0.95 });
      this._bg.roundRect(0, 0, this._compWidth, this._compHeight, Theme.radius.md);
      this._bg.stroke({ color: Theme.colors.primary, width: 2, alpha: 0.8 });
    } else {
      this._drawBg(false);
    }
  }
}
