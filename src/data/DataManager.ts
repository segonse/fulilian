// 数据管理器 — 加载 JSON 数据表并提供类型安全的查询接口
import type {
  CharacterDef,
  SkillDef,
  SkillEffectConfig,
  EnemyGroupDef,
  EnemyDef,
  EquipmentDef,
  ItemDef,
  DropItem,
  StageDef,
  ChapterDef,
  GachaPoolDef,
  DialogueScript,
  EquipSetDef,
} from "./types.new";

// JSON 导入
import charactersData from "./tables/characters.json";
import skillsData from "./tables/skills.json";
import enemiesData from "./tables/enemies.json";
import stagesData from "./tables/stages.json";
import dialoguesData from "./tables/dialogues.json";
import equipmentData from "./tables/equipment.json";

// ===== 内部数据结构 =====

interface SkillDataEntry extends SkillDef {
  vfx?: SkillEffectConfig;
}

interface EnemiesFile {
  groups: Record<string, EnemyGroupDef>;
}

interface StagesFile {
  chapters: ChapterDef[];
  stages: Record<string, StageDef>;
}

// ===== DataManager 单例 =====

class DataManagerClass {
  private _characters: Map<string, CharacterDef> = new Map();
  private _skills: Map<string, SkillDef> = new Map();
  private _skillVfx: Map<string, SkillEffectConfig> = new Map();
  private _enemyGroups: Map<string, EnemyGroupDef> = new Map();
  private _stages: Map<string, StageDef> = new Map();
  private _chapters: ChapterDef[] = [];
  private _equipments: Map<string, EquipmentDef> = new Map();
  private _items: Map<string, ItemDef> = new Map();
  private _equipSets: Map<string, EquipSetDef> = new Map();
  private _gachaPools: Map<string, GachaPoolDef> = new Map();
  private _dialogues: Map<string, DialogueScript> = new Map();

  private _initialized = false;

  // 初始化：解析所有数据表
  init(): void {
    if (this._initialized) return;

    this._loadCharacters();
    this._loadSkills();
    this._loadEnemies();
    this._loadStages();
    this._loadDialogues();
    this._loadEquipments();

    this._initialized = true;
    console.log(
      `📊 DataManager 初始化完成: ` +
        `${this._characters.size} 角色, ` +
        `${this._skills.size} 技能, ` +
        `${this._enemyGroups.size} 敌人组, ` +
        `${this._stages.size} 关卡, ` +
        `${this._chapters.length} 章节, ` +
        `${this._dialogues.size} 对话, ` +
        `${this._equipments.size} 装备`,
    );
  }

  // ===== 角色查询 =====

  getCharacter(id: string): CharacterDef | undefined {
    return this._characters.get(id);
  }

  getAllCharacters(): CharacterDef[] {
    return Array.from(this._characters.values());
  }

  getCharactersByRarity(rarity: string): CharacterDef[] {
    return this.getAllCharacters().filter((c) => c.rarity === rarity);
  }

  getCharactersByElement(element: string): CharacterDef[] {
    return this.getAllCharacters().filter((c) => c.element === element);
  }

  getCharactersByRole(role: string): CharacterDef[] {
    return this.getAllCharacters().filter((c) => c.role === role);
  }

  // ===== 技能查询 =====

  getSkill(id: string): SkillDef | undefined {
    return this._skills.get(id);
  }

  getSkillVfx(id: string): SkillEffectConfig | undefined {
    return this._skillVfx.get(id);
  }

  getAllSkills(): SkillDef[] {
    return Array.from(this._skills.values());
  }

  // 获取角色的所有技能定义
  getCharacterSkills(charId: string): SkillDef[] {
    const char = this._characters.get(charId);
    if (!char) return [];
    return char.skills
      .map((sid) => this._skills.get(sid))
      .filter((s): s is SkillDef => s !== undefined);
  }

  // ===== 敌人查询 =====

  getEnemyGroup(id: string): EnemyGroupDef | undefined {
    return this._enemyGroups.get(id);
  }

  getAllEnemyGroups(): EnemyGroupDef[] {
    return Array.from(this._enemyGroups.values());
  }

  // ===== 关卡查询 =====

  getStage(id: string): StageDef | undefined {
    return this._stages.get(id);
  }

  getAllStages(): StageDef[] {
    return Array.from(this._stages.values());
  }

  getChapter(id: string): ChapterDef | undefined {
    return this._chapters.find((c) => c.id === id);
  }

  getAllChapters(): ChapterDef[] {
    return this._chapters;
  }

  getChapterStages(chapterId: string): StageDef[] {
    const chapter = this.getChapter(chapterId);
    if (!chapter) return [];
    return chapter.stages
      .map((sid) => this._stages.get(sid))
      .filter((s): s is StageDef => s !== undefined);
  }

  // ===== 装备查询（兼容旧数据，后续替换） =====

  getEquipment(id: string): EquipmentDef | undefined {
    return this._equipments.get(id);
  }

  getAllEquipments(): EquipmentDef[] {
    return Array.from(this._equipments.values());
  }

  // ===== 道具查询（兼容旧数据，后续替换） =====

  getItem(id: string): ItemDef | undefined {
    return this._items.get(id);
  }

  getAllItems(): ItemDef[] {
    return Array.from(this._items.values());
  }

  // ===== 套装查询 =====

  getEquipSet(id: string): EquipSetDef | undefined {
    return this._equipSets.get(id);
  }

  // ===== 抽卡池查询 =====

  getGachaPool(id: string): GachaPoolDef | undefined {
    return this._gachaPools.get(id);
  }

  getAllGachaPools(): GachaPoolDef[] {
    return Array.from(this._gachaPools.values());
  }

  // ===== 对话脚本查询 =====

  getDialogue(id: string): DialogueScript | undefined {
    return this._dialogues.get(id);
  }

  // ===== 注册外部数据（用于后续加载装备/道具/抽卡池等） =====

  registerEquipment(eq: EquipmentDef): void {
    this._equipments.set(eq.id, eq);
  }

  registerItem(item: ItemDef): void {
    this._items.set(item.id, item);
  }

  registerGachaPool(pool: GachaPoolDef): void {
    this._gachaPools.set(pool.id, pool);
  }

  registerDialogue(script: DialogueScript): void {
    this._dialogues.set(script.id, script);
  }

  registerEquipSet(set: EquipSetDef): void {
    this._equipSets.set(set.id, set);
  }

  // ===== 内部加载方法 =====

  private _loadCharacters(): void {
    const chars = charactersData as unknown as CharacterDef[];
    for (const c of chars) {
      this._characters.set(c.id, c);
    }
  }

  private _loadSkills(): void {
    const skills = skillsData as unknown as Record<string, SkillDataEntry>;
    for (const [id, data] of Object.entries(skills)) {
      // 分离 vfx 配置
      const { vfx, ...skillDef } = data;
      this._skills.set(id, skillDef as SkillDef);
      if (vfx) {
        this._skillVfx.set(id, vfx);
      }
    }
  }

  private _loadEnemies(): void {
    const data = enemiesData as unknown as EnemiesFile;
    for (const [id, group] of Object.entries(data.groups)) {
      this._enemyGroups.set(id, group);
    }
  }

  private _loadStages(): void {
    const data = stagesData as unknown as StagesFile;
    this._chapters = data.chapters;
    for (const [id, stage] of Object.entries(data.stages)) {
      this._stages.set(id, stage);
    }
  }

  private _loadDialogues(): void {
    const data = dialoguesData as unknown as Record<string, DialogueScript>;
    for (const [id, script] of Object.entries(data)) {
      this._dialogues.set(id, script);
    }
  }

  private _loadEquipments(): void {
    const data = equipmentData as unknown as Record<string, EquipmentDef>;
    for (const [id, eq] of Object.entries(data)) {
      this._equipments.set(id, eq);
    }
  }
}

// 导出单例
export const DataManager = new DataManagerClass();
