// 编队与阵型系统 — 前后排位置、多预设编队、阵型效果
import { SaveManager } from "../core/SaveManager";
import { CharacterSystem } from "./CharacterSystem";
import type { SaveTeamPreset } from "../core/SaveManager";
import type { FormationRow } from "../data/types.new";

// ===== 编队配置 =====

const MAX_TEAM_SIZE = 5;
const MAX_PRESETS = 5;

// 阵型位置效果
export const FORMATION_EFFECTS: Record<
  FormationRow,
  Partial<{
    atkMult: number;
    magMult: number;
    defMult: number;
    hpMult: number;
    spdMult: number;
    targetPriority: number; // 被攻击优先级权重
  }>
> = {
  front: {
    atkMult: 1.0,
    magMult: 1.0,
    defMult: 1.15, // 前排防御+15%
    hpMult: 1.1, // 前排HP+10%
    spdMult: 1.0,
    targetPriority: 3, // 前排更容易被攻击
  },
  back: {
    atkMult: 1.05, // 后排物理+5%
    magMult: 1.1, // 后排魔法+10%
    defMult: 0.85, // 后排防御-15%
    hpMult: 1.0,
    spdMult: 1.0,
    targetPriority: 1,
  },
};

// ===== TeamSystem =====

class TeamSystemClass {
  // ===== 当前编队操作 =====

  // 获取当前激活的编队预设
  getActivePreset(): SaveTeamPreset | null {
    const save = SaveManager.data;
    if (!save) return null;
    return save.teamPresets[save.activeTeamIndex] ?? null;
  }

  // 获取当前编队的角色 ID 列表
  getActiveTeamIds(): string[] {
    const preset = this.getActivePreset();
    if (!preset) return [];
    return preset.members.map((m) => m.charId);
  }

  // 获取当前编队的角色及其位置
  getActiveTeamMembers(): { charId: string; position: FormationRow }[] {
    return this.getActivePreset()?.members ?? [];
  }

  // 切换激活的编队预设
  setActivePreset(index: number): boolean {
    const save = SaveManager.data;
    if (!save) return false;
    if (index < 0 || index >= save.teamPresets.length) return false;
    save.activeTeamIndex = index;
    return true;
  }

  // ===== 编队管理 =====

  // 获取所有编队预设
  getAllPresets(): SaveTeamPreset[] {
    return SaveManager.data?.teamPresets ?? [];
  }

  // 创建新编队预设
  createPreset(name: string): number {
    const save = SaveManager.data;
    if (!save) return -1;
    if (save.teamPresets.length >= MAX_PRESETS) return -1;

    save.teamPresets.push({ name, members: [] });
    return save.teamPresets.length - 1;
  }

  // 重命名编队
  renamePreset(index: number, name: string): boolean {
    const save = SaveManager.data;
    if (!save) return false;
    const preset = save.teamPresets[index];
    if (!preset) return false;
    preset.name = name;
    return true;
  }

  // 删除编队预设
  deletePreset(index: number): boolean {
    const save = SaveManager.data;
    if (!save) return false;
    if (save.teamPresets.length <= 1) return false; // 至少保留一个
    save.teamPresets.splice(index, 1);
    if (save.activeTeamIndex >= save.teamPresets.length) {
      save.activeTeamIndex = save.teamPresets.length - 1;
    }
    return true;
  }

  // ===== 成员管理 =====

  // 添加角色到编队
  addMember(
    presetIndex: number,
    charId: string,
    position: FormationRow = "back",
  ): boolean {
    const save = SaveManager.data;
    if (!save) return false;
    const preset = save.teamPresets[presetIndex];
    if (!preset) return false;

    // 检查上限
    if (preset.members.length >= MAX_TEAM_SIZE) return false;

    // 检查角色是否已解锁
    if (!CharacterSystem.isUnlocked(charId)) return false;

    // 检查是否已在编队中
    if (preset.members.some((m) => m.charId === charId)) return false;

    preset.members.push({ charId, position });
    return true;
  }

  // 从编队移除角色
  removeMember(presetIndex: number, charId: string): boolean {
    const save = SaveManager.data;
    if (!save) return false;
    const preset = save.teamPresets[presetIndex];
    if (!preset) return false;

    const idx = preset.members.findIndex((m) => m.charId === charId);
    if (idx < 0) return false;

    preset.members.splice(idx, 1);
    return true;
  }

  // 切换角色位置（前排↔后排）
  togglePosition(presetIndex: number, charId: string): FormationRow | null {
    const save = SaveManager.data;
    if (!save) return null;
    const preset = save.teamPresets[presetIndex];
    if (!preset) return null;

    const member = preset.members.find((m) => m.charId === charId);
    if (!member) return null;

    member.position = member.position === "front" ? "back" : "front";
    return member.position;
  }

  // 设置角色位置
  setPosition(
    presetIndex: number,
    charId: string,
    position: FormationRow,
  ): boolean {
    const save = SaveManager.data;
    if (!save) return false;
    const preset = save.teamPresets[presetIndex];
    if (!preset) return false;

    const member = preset.members.find((m) => m.charId === charId);
    if (!member) return false;

    member.position = position;
    return true;
  }

  // 交换两个角色的位置
  swapMembers(presetIndex: number, charIdA: string, charIdB: string): boolean {
    const save = SaveManager.data;
    if (!save) return false;
    const preset = save.teamPresets[presetIndex];
    if (!preset) return false;

    const idxA = preset.members.findIndex((m) => m.charId === charIdA);
    const idxB = preset.members.findIndex((m) => m.charId === charIdB);
    if (idxA < 0 || idxB < 0) return false;

    // 交换位置顺序
    const temp = preset.members[idxA];
    preset.members[idxA] = preset.members[idxB];
    preset.members[idxB] = temp;
    return true;
  }

  // 在同排内调整顺序（上移/下移）
  reorderInRow(
    presetIndex: number,
    charId: string,
    direction: "up" | "down",
  ): boolean {
    const save = SaveManager.data;
    if (!save) return false;
    const preset = save.teamPresets[presetIndex];
    if (!preset) return false;

    const member = preset.members.find((m) => m.charId === charId);
    if (!member) return false;

    // 找出同排所有成员在 members 数组中的索引
    const sameRowIndices = preset.members
      .map((m, idx) => ({ m, idx }))
      .filter((e) => e.m.position === member.position)
      .map((e) => e.idx);

    const posInRow = sameRowIndices.indexOf(
      preset.members.findIndex((m) => m.charId === charId),
    );
    if (posInRow < 0) return false;

    const targetPosInRow = direction === "up" ? posInRow - 1 : posInRow + 1;
    if (targetPosInRow < 0 || targetPosInRow >= sameRowIndices.length)
      return false;

    // 交换 members 数组中的实际位置
    const idxA = sameRowIndices[posInRow];
    const idxB = sameRowIndices[targetPosInRow];
    const temp = preset.members[idxA];
    preset.members[idxA] = preset.members[idxB];
    preset.members[idxB] = temp;
    return true;
  }

  // ===== 阵型效果 =====

  // 获取某位置的属性调整
  getFormationEffect(
    position: FormationRow,
  ): (typeof FORMATION_EFFECTS)["front"] {
    return FORMATION_EFFECTS[position];
  }

  // 获取编队总战力
  getTeamPower(presetIndex?: number): number {
    const preset =
      presetIndex !== undefined
        ? SaveManager.data?.teamPresets[presetIndex]
        : this.getActivePreset();
    if (!preset) return 0;

    let total = 0;
    for (const member of preset.members) {
      total += CharacterSystem.getCombatPower(member.charId);
    }
    return total;
  }

  // 获取编队中前排/后排的角色数量
  getRowCounts(presetIndex?: number): { front: number; back: number } {
    const preset =
      presetIndex !== undefined
        ? SaveManager.data?.teamPresets[presetIndex]
        : this.getActivePreset();
    if (!preset) return { front: 0, back: 0 };

    let front = 0;
    let back = 0;
    for (const m of preset.members) {
      if (m.position === "front") front++;
      else back++;
    }
    return { front, back };
  }

  // ===== 验证 =====

  // 检查编队是否合法（至少1人）
  isPresetValid(presetIndex?: number): boolean {
    const preset =
      presetIndex !== undefined
        ? SaveManager.data?.teamPresets[presetIndex]
        : this.getActivePreset();
    if (!preset) return false;
    return preset.members.length > 0 && preset.members.length <= MAX_TEAM_SIZE;
  }

  // 是否有空位
  hasEmptySlot(presetIndex?: number): boolean {
    const preset =
      presetIndex !== undefined
        ? SaveManager.data?.teamPresets[presetIndex]
        : this.getActivePreset();
    if (!preset) return true;
    return preset.members.length < MAX_TEAM_SIZE;
  }

  // 快速编队：自动选择最强的 N 个角色
  autoFormation(presetIndex: number, count: number = MAX_TEAM_SIZE): boolean {
    const save = SaveManager.data;
    if (!save) return false;
    const preset = save.teamPresets[presetIndex];
    if (!preset) return false;

    // 按战力排序
    const all = CharacterSystem.getAllUnlockedCharacters();
    const top = all.slice(0, count);

    preset.members = top.map((info) => ({
      charId: info.def.id,
      // 坦克/战士放前排，法师/治疗放后排
      position:
        info.def.role === "tank" || info.def.role === "attacker"
          ? ("front" as FormationRow)
          : ("back" as FormationRow),
    }));

    return true;
  }
}

// 导出单例
export const TeamSystem = new TeamSystemClass();
