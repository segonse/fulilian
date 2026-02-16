// 抽卡系统 — 常驻池/UP池、保底机制、概率计算
import { DataManager } from '../data/DataManager';
import { SaveManager } from '../core/SaveManager';
import { CharacterSystem } from './CharacterSystem';
import type { Rarity, CharacterDef } from '../data/types.new';

// ===== 抽卡结果 =====

export interface GachaResult {
  charId: string;
  charDef: CharacterDef;
  rarity: Rarity;
  isNew: boolean;        // 是否新角色
  isUp: boolean;         // 是否 UP 角色
  shardsAwarded: number; // 重复角色转换为碎片数
}

// ===== 默认抽卡池配置 =====

interface GachaPoolConfig {
  id: string;
  name: string;
  type: 'standard' | 'limited';
  // 基础概率
  rates: { R: number; SR: number; SSR: number };
  // UP 角色
  upCharacters: { charId: string; rateBoost: number }[];
  // 保底
  softPityStart: number;    // 软保底起始抽数
  hardPity: number;         // 硬保底抽数
  softPityRateIncrease: number; // 软保底后每抽增加的 SSR 概率
  guaranteedUp: boolean;    // 硬保底是否保证 UP
  // 消耗
  costPerPull: number;      // 钻石
  tenPullCost: number;      // 十连钻石
}

const STANDARD_POOL: GachaPoolConfig = {
  id: 'standard',
  name: '常驻招募',
  type: 'standard',
  rates: { R: 80, SR: 17, SSR: 3 },
  upCharacters: [],
  softPityStart: 60,
  hardPity: 90,
  softPityRateIncrease: 5,
  guaranteedUp: false,
  costPerPull: 160,
  tenPullCost: 1440,   // 十连九折
};

// 重复角色转碎片数
const DUPE_SHARD_REWARD: Record<Rarity, number> = {
  R: 5,
  SR: 20,
  SSR: 50,
};

// ===== 抽卡池中可获得的角色 =====

function getPoolCharacters(pool: GachaPoolConfig): {
  R: CharacterDef[];
  SR: CharacterDef[];
  SSR: CharacterDef[];
} {
  const all = DataManager.getAllCharacters();
  return {
    R: all.filter(c => c.rarity === 'R'),
    SR: all.filter(c => c.rarity === 'SR'),
    SSR: all.filter(c => c.rarity === 'SSR'),
  };
}

// ===== GachaSystem =====

class GachaSystemClass {
  private _pools: Map<string, GachaPoolConfig> = new Map();

  constructor() {
    this._pools.set('standard', STANDARD_POOL);
  }

  // 注册自定义池（限时 UP 池等）
  registerPool(config: GachaPoolConfig): void {
    this._pools.set(config.id, config);
  }

  // ===== 单抽 =====

  pull(poolId: string): GachaResult | null {
    const pool = this._pools.get(poolId);
    const save = SaveManager.data;
    if (!pool || !save) return null;

    // 检查钻石
    if (save.currencies.diamond < pool.costPerPull) {
      console.warn('钻石不足');
      return null;
    }

    // 扣除钻石
    save.currencies.diamond -= pool.costPerPull;
    save.stats.totalDiamondsSpent += pool.costPerPull;
    save.stats.totalGachaPulls++;

    // 更新保底计数
    const pityKey = poolId;
    const currentPity = (save.gachaPity[pityKey] ?? 0) + 1;

    // 决定稀有度
    const rarity = this._rollRarity(pool, currentPity);

    // 更新保底
    if (rarity === 'SSR') {
      save.gachaPity[pityKey] = 0; // 重置
    } else {
      save.gachaPity[pityKey] = currentPity;
    }

    // 决定角色
    const result = this._rollCharacter(pool, rarity);
    return result;
  }

  // ===== 十连抽 =====

  pullTen(poolId: string): GachaResult[] | null {
    const pool = this._pools.get(poolId);
    const save = SaveManager.data;
    if (!pool || !save) return null;

    // 检查钻石（十连价格）
    if (save.currencies.diamond < pool.tenPullCost) {
      console.warn('钻石不足（十连）');
      return null;
    }

    // 扣除钻石
    save.currencies.diamond -= pool.tenPullCost;
    save.stats.totalDiamondsSpent += pool.tenPullCost;

    const results: GachaResult[] = [];
    let hasGuaranteedSR = false;

    for (let i = 0; i < 10; i++) {
      save.stats.totalGachaPulls++;
      const pityKey = poolId;
      const currentPity = (save.gachaPity[pityKey] ?? 0) + 1;

      let rarity: Rarity;

      // 第 10 抽保底至少 SR
      if (i === 9 && !hasGuaranteedSR && !results.some(r => r.rarity === 'SR' || r.rarity === 'SSR')) {
        rarity = 'SR';
      } else {
        rarity = this._rollRarity(pool, currentPity);
      }

      if (rarity === 'SR' || rarity === 'SSR') hasGuaranteedSR = true;

      // 更新保底
      if (rarity === 'SSR') {
        save.gachaPity[pityKey] = 0;
      } else {
        save.gachaPity[pityKey] = currentPity;
      }

      const result = this._rollCharacter(pool, rarity);
      if (result) results.push(result);
    }

    return results;
  }

  // ===== 查询 =====

  // 获取当前保底进度
  getPityCount(poolId: string): number {
    return SaveManager.data?.gachaPity[poolId] ?? 0;
  }

  // 获取到硬保底还差多少抽
  getRemainingPity(poolId: string): number {
    const pool = this._pools.get(poolId);
    if (!pool) return 0;
    return pool.hardPity - this.getPityCount(poolId);
  }

  // 获取当前 SSR 概率（含软保底加成）
  getCurrentSSRRate(poolId: string): number {
    const pool = this._pools.get(poolId);
    if (!pool) return 0;
    const pity = this.getPityCount(poolId) + 1;
    return this._getSSRRate(pool, pity);
  }

  // 是否可以抽卡
  canPull(poolId: string): boolean {
    const pool = this._pools.get(poolId);
    const save = SaveManager.data;
    if (!pool || !save) return false;
    return save.currencies.diamond >= pool.costPerPull;
  }

  canPullTen(poolId: string): boolean {
    const pool = this._pools.get(poolId);
    const save = SaveManager.data;
    if (!pool || !save) return false;
    return save.currencies.diamond >= pool.tenPullCost;
  }

  // 获取池子信息
  getPoolInfo(poolId: string): GachaPoolConfig | undefined {
    return this._pools.get(poolId);
  }

  getAllPools(): GachaPoolConfig[] {
    return Array.from(this._pools.values());
  }

  // ===== 内部方法 =====

  private _getSSRRate(pool: GachaPoolConfig, pityCount: number): number {
    let rate = pool.rates.SSR;
    if (pityCount >= pool.softPityStart) {
      const extraPulls = pityCount - pool.softPityStart;
      rate += extraPulls * pool.softPityRateIncrease;
    }
    if (pityCount >= pool.hardPity) {
      rate = 100; // 硬保底
    }
    return Math.min(100, rate);
  }

  private _rollRarity(pool: GachaPoolConfig, pityCount: number): Rarity {
    const ssrRate = this._getSSRRate(pool, pityCount);
    const srRate = pool.rates.SR;
    const roll = Math.random() * 100;

    if (roll < ssrRate) return 'SSR';
    if (roll < ssrRate + srRate) return 'SR';
    return 'R';
  }

  private _rollCharacter(pool: GachaPoolConfig, rarity: Rarity): GachaResult | null {
    const chars = getPoolCharacters(pool);
    let candidates = chars[rarity];

    // 如果该稀有度没有角色，降级
    if (candidates.length === 0) {
      if (rarity === 'SSR') candidates = chars.SR;
      if (candidates.length === 0) candidates = chars.R;
      if (candidates.length === 0) return null;
    }

    // UP 角色加权
    let selected: CharacterDef;
    const upChars = pool.upCharacters.filter(up =>
      candidates.some(c => c.id === up.charId)
    );

    if (rarity === 'SSR' && upChars.length > 0 && Math.random() < 0.5) {
      // 50% 概率出 UP 角色
      const upId = upChars[Math.floor(Math.random() * upChars.length)].charId;
      selected = candidates.find(c => c.id === upId) ?? candidates[0];
    } else {
      selected = candidates[Math.floor(Math.random() * candidates.length)];
    }

    // 检查是否新角色
    const isNew = !CharacterSystem.isUnlocked(selected.id);
    const isUp = upChars.some(up => up.charId === selected.id);
    let shardsAwarded = 0;

    if (isNew) {
      // 新角色：解锁
      CharacterSystem.unlockCharacter(selected.id);
    } else {
      // 重复角色：转化为碎片
      shardsAwarded = DUPE_SHARD_REWARD[rarity];
      const save = SaveManager.data;
      if (save) {
        const shardId = `shard_${selected.id}`;
        const slot = save.inventory.find(s => s.itemId === shardId);
        if (slot) {
          slot.count += shardsAwarded;
        } else {
          save.inventory.push({ itemId: shardId, count: shardsAwarded });
        }
      }
    }

    return {
      charId: selected.id,
      charDef: selected,
      rarity,
      isNew,
      isUp,
      shardsAwarded,
    };
  }
}

// 导出单例
export const GachaSystem = new GachaSystemClass();
