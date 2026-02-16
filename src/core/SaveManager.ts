// 存档管理器 — 多槽位 + 自动保存 + 版本迁移链 + 导出/导入 + 数据校验
import type { CurrencyType } from '../data/types.new';

// ===== 存档数据结构 =====

export interface SaveData {
  version: number;
  slot: number;
  // 玩家进度
  playerLevel: number;
  playerExp: number;
  // 货币
  currencies: Record<CurrencyType, number>;
  // 体力
  stamina: number;
  maxStamina: number;
  lastStaminaRegenTime: number;
  // 角色状态
  characters: SaveCharacterState[];
  // 已解锁角色 ID
  unlockedCharacters: string[];
  // 编队预设
  teamPresets: SaveTeamPreset[];
  activeTeamIndex: number;
  // 背包
  inventory: SaveInventorySlot[];
  // 装备（独立于背包，每件装备有唯一实例 ID）
  equipmentInstances: SaveEquipmentInstance[];
  // 关卡进度
  clearedStages: string[];
  stageStars: Record<string, number>;  // 关卡ID → 星级(1-3)
  // 抽卡保底计数
  gachaPity: Record<string, number>;   // 池ID → 连续未出SSR次数
  // 任务进度
  questProgress: Record<string, number>;
  completedQuests: string[];
  // 成就
  achievements: string[];
  // 统计
  stats: GameStatistics;
  // 设置
  settings: GameSettings;
  // 时间戳
  savedAt: number;
  totalPlayTimeMs: number;
  // 校验和
  checksum: string;
}

export interface SaveCharacterState {
  id: string;
  level: number;
  exp: number;
  awakening: number;       // 觉醒等级 1-6
  skillLevels: Record<string, number>;  // 技能ID → 等级
  affinity: number;        // 好感度
  // 当前装备实例 ID
  equipment: {
    weapon?: string;
    armor?: string;
    accessory?: string;
  };
}

export interface SaveTeamPreset {
  name: string;
  members: {
    charId: string;
    position: 'front' | 'back';
  }[];
}

export interface SaveInventorySlot {
  itemId: string;
  count: number;
}

export interface SaveEquipmentInstance {
  instanceId: string;       // 唯一实例 ID（uuid 形式）
  equipId: string;          // 装备模板 ID
  enhanceLevel: number;     // 强化等级 +0~+15
  // 随机副属性
  subStats: { stat: string; value: number }[];
  // 被谁装备着（null = 在背包中）
  equippedBy: string | null;
}

export interface GameStatistics {
  totalBattles: number;
  totalVictories: number;
  totalDefeats: number;
  totalDamageDealt: number;
  totalHealingDone: number;
  totalGachaPulls: number;
  totalGoldSpent: number;
  totalDiamondsSpent: number;
  highestDamage: number;
  longestWinStreak: number;
  currentWinStreak: number;
}

export interface GameSettings {
  bgmVolume: number;       // 0-1
  seVolume: number;        // 0-1
  battleSpeed: number;     // 1, 2, 3
  autoBattle: boolean;
  language: string;
  screenShake: boolean;
  showDamageNumbers: boolean;
}

// ===== 默认值 =====

const SAVE_KEY_PREFIX = 'fulilian_save_';
const AUTO_SAVE_KEY = 'fulilian_auto';
const CURRENT_VERSION = 3;
const MAX_SLOTS = 3;

function createDefaultSave(slot: number): SaveData {
  return {
    version: CURRENT_VERSION,
    slot,
    playerLevel: 1,
    playerExp: 0,
    currencies: {
      gold: 500,
      diamond: 100,
      friendship: 0,
      stamina: 60,
    },
    stamina: 60,
    maxStamina: 60,
    lastStaminaRegenTime: Date.now(),
    characters: [
      {
        id: 'frieren',
        level: 1,
        exp: 0,
        awakening: 1,
        skillLevels: {},
        affinity: 0,
        equipment: {},
      },
      {
        id: 'fern',
        level: 1,
        exp: 0,
        awakening: 1,
        skillLevels: {},
        affinity: 0,
        equipment: {},
      },
      {
        id: 'stark',
        level: 1,
        exp: 0,
        awakening: 1,
        skillLevels: {},
        affinity: 0,
        equipment: {},
      },
    ],
    unlockedCharacters: ['frieren', 'fern', 'stark'],
    teamPresets: [
      {
        name: '默认队伍',
        members: [
          { charId: 'frieren', position: 'back' },
          { charId: 'fern', position: 'back' },
          { charId: 'stark', position: 'front' },
        ],
      },
    ],
    activeTeamIndex: 0,
    inventory: [
      { itemId: 'potion_hp', count: 5 },
      { itemId: 'potion_mp', count: 3 },
    ],
    equipmentInstances: [],
    clearedStages: [],
    stageStars: {},
    gachaPity: {},
    questProgress: {},
    completedQuests: [],
    achievements: [],
    stats: {
      totalBattles: 0,
      totalVictories: 0,
      totalDefeats: 0,
      totalDamageDealt: 0,
      totalHealingDone: 0,
      totalGachaPulls: 0,
      totalGoldSpent: 0,
      totalDiamondsSpent: 0,
      highestDamage: 0,
      longestWinStreak: 0,
      currentWinStreak: 0,
    },
    settings: {
      bgmVolume: 0.7,
      seVolume: 0.8,
      battleSpeed: 1,
      autoBattle: false,
      language: 'zh',
      screenShake: true,
      showDamageNumbers: true,
    },
    savedAt: Date.now(),
    totalPlayTimeMs: 0,
    checksum: '',
  };
}

// ===== 版本迁移函数 =====

type MigrationFn = (data: any) => any;

const MIGRATIONS: Record<number, MigrationFn> = {
  // v2 → v3: 添加觉醒、好感度、抽卡保底等新字段
  2: (data: any) => {
    data.version = 3;
    // 补全新字段
    if (!data.currencies) {
      data.currencies = {
        gold: data.gold || 0,
        diamond: 0,
        friendship: 0,
        stamina: 60,
      };
    }
    if (!data.stamina) data.stamina = 60;
    if (!data.maxStamina) data.maxStamina = 60;
    if (!data.lastStaminaRegenTime) data.lastStaminaRegenTime = Date.now();
    if (!data.playerLevel) data.playerLevel = 1;
    if (!data.playerExp) data.playerExp = 0;
    // 迁移角色数据
    if (data.partyState) {
      data.characters = data.partyState.map((p: any) => ({
        id: p.id,
        level: p.level || 1,
        exp: p.exp || 0,
        awakening: 1,
        skillLevels: {},
        affinity: 0,
        equipment: p.equipment || {},
      }));
      delete data.partyState;
    }
    if (!data.unlockedCharacters) {
      data.unlockedCharacters = (data.characters || []).map((c: any) => c.id);
    }
    if (!data.teamPresets) data.teamPresets = [];
    if (data.activeTeamIndex === undefined) data.activeTeamIndex = 0;
    if (!data.equipmentInstances) data.equipmentInstances = [];
    if (!data.clearedStages) data.clearedStages = data.unlockedStages || [];
    if (!data.stageStars) data.stageStars = {};
    if (!data.gachaPity) data.gachaPity = {};
    if (!data.questProgress) data.questProgress = {};
    if (!data.completedQuests) data.completedQuests = [];
    if (!data.achievements) data.achievements = [];
    if (!data.settings) {
      data.settings = createDefaultSave(0).settings;
    }
    if (!data.totalPlayTimeMs) data.totalPlayTimeMs = data.stats?.playTimeMs || 0;
    return data;
  },
};

// ===== SaveManager 类 =====

class SaveManagerClass {
  private _currentSlot: number = 0;
  private _currentData: SaveData | null = null;
  private _sessionStartTime: number = Date.now();
  private _autoSaveInterval: ReturnType<typeof setInterval> | null = null;

  // ===== 初始化 =====

  init(): void {
    // 启动自动保存（每 60 秒）
    this._autoSaveInterval = setInterval(() => {
      if (this._currentData) {
        this.autoSave();
      }
    }, 60_000);
  }

  // ===== 槽位操作 =====

  // 获取所有存档槽信息（用于存档选择界面）
  getSlotSummaries(): (SaveSlotSummary | null)[] {
    const summaries: (SaveSlotSummary | null)[] = [];
    for (let i = 0; i < MAX_SLOTS; i++) {
      const raw = localStorage.getItem(`${SAVE_KEY_PREFIX}${i}`);
      if (!raw) {
        summaries.push(null);
        continue;
      }
      try {
        const data = JSON.parse(raw) as SaveData;
        summaries.push({
          slot: i,
          playerLevel: data.playerLevel,
          totalPlayTimeMs: data.totalPlayTimeMs,
          savedAt: data.savedAt,
          characterCount: data.unlockedCharacters?.length ?? 0,
          clearedStages: data.clearedStages?.length ?? 0,
        });
      } catch {
        summaries.push(null);
      }
    }
    return summaries;
  }

  // 是否有自动存档
  hasAutoSave(): boolean {
    return localStorage.getItem(AUTO_SAVE_KEY) !== null;
  }

  // ===== 保存 =====

  save(slot?: number): boolean {
    if (!this._currentData) return false;

    const targetSlot = slot ?? this._currentSlot;
    this._currentData.slot = targetSlot;
    this._updatePlayTime();
    this._currentData.savedAt = Date.now();
    this._currentData.checksum = this._computeChecksum(this._currentData);

    try {
      const json = JSON.stringify(this._currentData);
      localStorage.setItem(`${SAVE_KEY_PREFIX}${targetSlot}`, json);
      console.log(`💾 存档已保存到槽位 ${targetSlot}`);
      return true;
    } catch (e) {
      console.error('存档失败:', e);
      return false;
    }
  }

  autoSave(): boolean {
    if (!this._currentData) return false;
    this._updatePlayTime();
    this._currentData.savedAt = Date.now();
    this._currentData.checksum = this._computeChecksum(this._currentData);

    try {
      const json = JSON.stringify(this._currentData);
      localStorage.setItem(AUTO_SAVE_KEY, json);
      return true;
    } catch (e) {
      console.error('自动存档失败:', e);
      return false;
    }
  }

  // ===== 加载 =====

  load(slot: number): boolean {
    const raw = localStorage.getItem(`${SAVE_KEY_PREFIX}${slot}`);
    if (!raw) return false;

    try {
      let data = JSON.parse(raw);

      // 版本迁移
      data = this._migrate(data);
      if (!data) return false;

      // 校验
      if (!this._validateChecksum(data)) {
        console.warn('存档校验失败，数据可能被篡改');
        // 仍然加载，但记录警告
      }

      this._currentData = data as SaveData;
      this._currentSlot = slot;
      this._sessionStartTime = Date.now();
      console.log(`📂 存档已从槽位 ${slot} 加载`);
      return true;
    } catch (e) {
      console.error('加载存档失败:', e);
      return false;
    }
  }

  loadAutoSave(): boolean {
    const raw = localStorage.getItem(AUTO_SAVE_KEY);
    if (!raw) return false;

    try {
      let data = JSON.parse(raw);
      data = this._migrate(data);
      if (!data) return false;

      this._currentData = data as SaveData;
      this._currentSlot = data.slot ?? 0;
      this._sessionStartTime = Date.now();
      console.log('📂 自动存档已加载');
      return true;
    } catch (e) {
      console.error('加载自动存档失败:', e);
      return false;
    }
  }

  // ===== 新建存档 =====

  createNew(slot: number): SaveData {
    this._currentData = createDefaultSave(slot);
    this._currentSlot = slot;
    this._sessionStartTime = Date.now();
    this.save(slot);
    console.log(`🆕 新存档已创建在槽位 ${slot}`);
    return this._currentData;
  }

  // ===== 删除 =====

  deleteSlot(slot: number): void {
    localStorage.removeItem(`${SAVE_KEY_PREFIX}${slot}`);
    if (this._currentSlot === slot) {
      this._currentData = null;
    }
    console.log(`🗑️ 存档槽位 ${slot} 已删除`);
  }

  deleteAutoSave(): void {
    localStorage.removeItem(AUTO_SAVE_KEY);
  }

  // ===== 导出/导入 =====

  exportToJSON(): string | null {
    if (!this._currentData) return null;
    this._updatePlayTime();
    this._currentData.checksum = this._computeChecksum(this._currentData);
    return JSON.stringify(this._currentData, null, 2);
  }

  importFromJSON(json: string): boolean {
    try {
      let data = JSON.parse(json);
      data = this._migrate(data);
      if (!data) {
        console.error('导入失败: 数据格式无效');
        return false;
      }

      this._currentData = data as SaveData;
      this._currentSlot = data.slot ?? 0;
      this._sessionStartTime = Date.now();
      this.save();
      console.log('📥 存档导入成功');
      return true;
    } catch (e) {
      console.error('导入失败:', e);
      return false;
    }
  }

  // 触发下载存档文件
  downloadSave(): void {
    const json = this.exportToJSON();
    if (!json) return;

    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fulilian_save_${this._currentSlot}_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ===== 当前存档数据访问 =====

  get data(): SaveData | null {
    return this._currentData;
  }

  get currentSlot(): number {
    return this._currentSlot;
  }

  // ===== 内部方法 =====

  private _updatePlayTime(): void {
    if (this._currentData) {
      this._currentData.totalPlayTimeMs += Date.now() - this._sessionStartTime;
      this._sessionStartTime = Date.now();
    }
  }

  private _migrate(data: any): any {
    if (!data || typeof data !== 'object') return null;

    let currentVersion = data.version || 1;
    const maxIterations = 10; // 防止无限循环
    let iterations = 0;

    while (currentVersion < CURRENT_VERSION && iterations < maxIterations) {
      const migration = MIGRATIONS[currentVersion];
      if (!migration) {
        console.error(`缺少从 v${currentVersion} 到 v${currentVersion + 1} 的迁移函数`);
        return null;
      }
      data = migration(data);
      currentVersion = data.version;
      iterations++;
    }

    if (currentVersion !== CURRENT_VERSION) {
      console.error(`存档版本 ${currentVersion} 无法迁移到 ${CURRENT_VERSION}`);
      return null;
    }

    return data;
  }

  // 简单校验和（防止随意篡改）
  private _computeChecksum(data: SaveData): string {
    const clone = { ...data, checksum: '' };
    const str = JSON.stringify(clone);
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    return `frl_${Math.abs(hash).toString(36)}`;
  }

  private _validateChecksum(data: any): boolean {
    if (!data.checksum) return true; // 旧存档没有校验和
    const expected = this._computeChecksum(data);
    return data.checksum === expected;
  }

  // ===== 销毁 =====

  destroy(): void {
    if (this._autoSaveInterval) {
      clearInterval(this._autoSaveInterval);
      this._autoSaveInterval = null;
    }
  }
}

// ===== 存档槽概要（用于 UI 显示） =====

export interface SaveSlotSummary {
  slot: number;
  playerLevel: number;
  totalPlayTimeMs: number;
  savedAt: number;
  characterCount: number;
  clearedStages: number;
}

// 导出单例
export const SaveManager = new SaveManagerClass();
