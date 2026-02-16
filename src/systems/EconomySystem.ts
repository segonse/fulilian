// 经济系统 — 多货币管理、体力系统、每日刷新
import { SaveManager } from '../core/SaveManager';
import type { CurrencyType } from '../data/types.new';

// ===== 体力配置 =====

const STAMINA_REGEN_RATE = 1;           // 每分钟回复 1 点
const STAMINA_REGEN_MAX = 60;            // 自然回复上限
const STAMINA_ABSOLUTE_MAX = 999;        // 绝对上限（溢出时不回复）

// ===== 每日重置配置 =====

const DAILY_RESET_HOUR = 4;             // 每日凌晨 4 点重置

// ===== 货币信息 =====

export const CURRENCY_INFO: Record<CurrencyType, { name: string; icon: string }> = {
  gold: { name: '金币', icon: '💰' },
  diamond: { name: '钻石', icon: '💎' },
  friendship: { name: '友情点', icon: '💕' },
  stamina: { name: '体力', icon: '⚡' },
};

// ===== EconomySystem =====

class EconomySystemClass {

  // ===== 货币操作 =====

  getCurrency(type: CurrencyType): number {
    const save = SaveManager.data;
    if (!save) return 0;
    return save.currencies[type] ?? 0;
  }

  addCurrency(type: CurrencyType, amount: number): boolean {
    const save = SaveManager.data;
    if (!save || amount <= 0) return false;

    save.currencies[type] = (save.currencies[type] ?? 0) + amount;

    // 记录统计
    if (type === 'gold') {
      // 不记录获得
    }

    return true;
  }

  spendCurrency(type: CurrencyType, amount: number): boolean {
    const save = SaveManager.data;
    if (!save || amount <= 0) return false;

    const current = save.currencies[type] ?? 0;
    if (current < amount) return false;

    save.currencies[type] = current - amount;

    // 记录统计
    if (type === 'gold') save.stats.totalGoldSpent += amount;
    if (type === 'diamond') save.stats.totalDiamondsSpent += amount;

    return true;
  }

  canAfford(type: CurrencyType, amount: number): boolean {
    return this.getCurrency(type) >= amount;
  }

  // 批量检查多种货币
  canAffordMultiple(costs: Partial<Record<CurrencyType, number>>): boolean {
    for (const [type, amount] of Object.entries(costs)) {
      if (!this.canAfford(type as CurrencyType, amount as number)) return false;
    }
    return true;
  }

  // 批量扣除
  spendMultiple(costs: Partial<Record<CurrencyType, number>>): boolean {
    if (!this.canAffordMultiple(costs)) return false;
    for (const [type, amount] of Object.entries(costs)) {
      this.spendCurrency(type as CurrencyType, amount as number);
    }
    return true;
  }

  // ===== 体力系统 =====

  getStamina(): number {
    this._regenStamina();
    return SaveManager.data?.stamina ?? 0;
  }

  getMaxStamina(): number {
    return SaveManager.data?.maxStamina ?? STAMINA_REGEN_MAX;
  }

  // 消耗体力
  spendStamina(amount: number): boolean {
    this._regenStamina();
    const save = SaveManager.data;
    if (!save) return false;
    if (save.stamina < amount) return false;

    save.stamina -= amount;
    return true;
  }

  // 恢复体力（道具/购买）
  addStamina(amount: number): void {
    const save = SaveManager.data;
    if (!save) return;
    save.stamina = Math.min(STAMINA_ABSOLUTE_MAX, save.stamina + amount);
  }

  canAffordStamina(amount: number): boolean {
    this._regenStamina();
    return (SaveManager.data?.stamina ?? 0) >= amount;
  }

  // 获取下次体力回复的剩余秒数
  getNextRegenSeconds(): number {
    const save = SaveManager.data;
    if (!save) return 0;
    if (save.stamina >= STAMINA_REGEN_MAX) return 0;

    const elapsed = Date.now() - save.lastStaminaRegenTime;
    const msPerPoint = 60_000 / STAMINA_REGEN_RATE;
    const remaining = msPerPoint - (elapsed % msPerPoint);
    return Math.ceil(remaining / 1000);
  }

  // 内部：计算离线体力回复
  private _regenStamina(): void {
    const save = SaveManager.data;
    if (!save) return;

    if (save.stamina >= STAMINA_REGEN_MAX) {
      save.lastStaminaRegenTime = Date.now();
      return;
    }

    const now = Date.now();
    const elapsed = now - save.lastStaminaRegenTime;
    const minutesPassed = elapsed / 60_000;
    const pointsToRegen = Math.floor(minutesPassed * STAMINA_REGEN_RATE);

    if (pointsToRegen > 0) {
      save.stamina = Math.min(STAMINA_REGEN_MAX, save.stamina + pointsToRegen);
      save.lastStaminaRegenTime = now - (elapsed % (60_000 / STAMINA_REGEN_RATE));
    }
  }

  // ===== 每日重置 =====

  // 检查是否需要每日重置
  checkDailyReset(): boolean {
    const save = SaveManager.data;
    if (!save) return false;

    const lastSave = new Date(save.savedAt);
    const now = new Date();

    // 计算上次重置时间点
    const lastResetTime = this._getResetTime(lastSave);
    const currentResetTime = this._getResetTime(now);

    if (currentResetTime > lastResetTime) {
      this._performDailyReset();
      return true;
    }
    return false;
  }

  private _getResetTime(date: Date): number {
    const d = new Date(date);
    d.setHours(DAILY_RESET_HOUR, 0, 0, 0);
    if (date.getHours() < DAILY_RESET_HOUR) {
      d.setDate(d.getDate() - 1);
    }
    return d.getTime();
  }

  private _performDailyReset(): void {
    const save = SaveManager.data;
    if (!save) return;

    // 重置每日任务进度
    for (const key of Object.keys(save.questProgress)) {
      if (key.startsWith('daily_')) {
        save.questProgress[key] = 0;
      }
    }

    console.log('🔄 每日重置完成');
  }

  // ===== 战斗奖励发放 =====

  // 发放关卡奖励
  grantStageRewards(rewards: {
    exp: number;
    gold: number;
  }): void {
    this.addCurrency('gold', rewards.gold);
  }

  // 发放首次通关奖励
  grantFirstClearRewards(rewards: {
    diamonds?: number;
    itemId?: string;
    itemCount?: number;
  }): void {
    if (rewards.diamonds) {
      this.addCurrency('diamond', rewards.diamonds);
    }
    // 道具奖励需要 InventorySystem，后续对接
  }
}

// 导出单例
export const EconomySystem = new EconomySystemClass();
