// 剧情脚本数据 — 各关卡的对话内容
import type { DialogueScript } from './DialogueEngine';

// ===== 序章：遭遇魔族巡逻队 =====
export const SCRIPT_PROLOGUE: DialogueScript = [
  { type: 'dialogue', line: { text: '芙莉蓮一行人走在通往魔王城的道路上...', speed: 50 } },
  { type: 'dialogue', line: { speaker: '费伦', speakerIcon: '🧙‍♀️', text: '老师，前方有魔力反应。' } },
  { type: 'dialogue', line: { speaker: '芙莉蓮', speakerIcon: '🧝‍♀️', text: '嗯...是魔族的巡逻队，大概两个人。' } },
  { type: 'dialogue', line: { speaker: '修塔尔克', speakerIcon: '⚔️', text: '就两个吗？那应该不难对付。' } },
  { type: 'dialogue', line: { speaker: '芙莉蓮', speakerIcon: '🧝‍♀️', text: '不要大意。就算是普通的魔族士兵，也拥有不弱的魔力。' } },
  { type: 'dialogue', line: { speaker: '费伦', speakerIcon: '🧙‍♀️', text: '明白了。我已经准备好了。' } },
  { type: 'dialogue', line: { text: '魔族士兵发现了一行人，战斗即将开始！', speed: 45 } },
];

// ===== 第一战胜利后 =====
export const SCRIPT_AFTER_SOLDIERS: DialogueScript = [
  { type: 'dialogue', line: { speaker: '修塔尔克', speakerIcon: '⚔️', text: '搞定了！没什么大不了的嘛。' } },
  { type: 'dialogue', line: { speaker: '费伦', speakerIcon: '🧙‍♀️', text: '修塔尔克，你被打了好几下吧。' } },
  { type: 'dialogue', line: { speaker: '修塔尔克', speakerIcon: '⚔️', text: '那、那是我故意挡的！' } },
  { type: 'dialogue', line: { speaker: '芙莉蓮', speakerIcon: '🧝‍♀️', text: '前方有更强大的魔力反应...比这些士兵强得多。' } },
  { type: 'dialogue', line: { speaker: '费伦', speakerIcon: '🧙‍♀️', text: '是魔族将军吗？' } },
  { type: 'dialogue', line: { speaker: '芙莉蓮', speakerIcon: '🧝‍♀️', text: '大概是阿乌拉...操纵服从之天秤的魔族。\n要小心她的精神攻击。' } },
  { type: 'dialogue', line: { speaker: '修塔尔克', speakerIcon: '⚔️', text: '......我、我不害怕。老师说过，勇气就是恐惧的时候也能迈出双脚。' } },
  { type: 'dialogue', line: { text: '一行人继续前进，迎向更强大的敌人...' } },
];

// ===== Boss 战前 =====
export const SCRIPT_BEFORE_BOSS: DialogueScript = [
  { type: 'dialogue', line: { text: '阿乌拉挡在了前方的道路上。' } },
  { type: 'dialogue', line: { speaker: '阿乌拉', speakerIcon: '😈', text: '哦？人类的魔法使和战士...你们竟然打败了我的部下。' } },
  { type: 'dialogue', line: { speaker: '芙莉蓮', speakerIcon: '🧝‍♀️', text: '我不是人类。' } },
  { type: 'dialogue', line: { speaker: '阿乌拉', speakerIcon: '😈', text: '精灵？有意思...那你应该知道我——断头的阿乌拉。' } },
  { type: 'dialogue', line: { speaker: '芙莉蓮', speakerIcon: '🧝‍♀️', text: '知道。你活了大概五百年吧。' } },
  { type: 'dialogue', line: { speaker: '阿乌拉', speakerIcon: '😈', text: '不错。五百年积累的魔力，你觉得你能赢吗？' } },
  { type: 'dialogue', line: { speaker: '芙莉蓮', speakerIcon: '🧝‍♀️', text: '...我活了一千年以上。' } },
  { type: 'dialogue', line: { speaker: '阿乌拉', speakerIcon: '😈', text: '什么...！？' } },
  { type: 'dialogue', line: { text: '决战即将开始！' } },
];

// ===== Boss 战胜利后 =====
export const SCRIPT_AFTER_BOSS: DialogueScript = [
  { type: 'dialogue', line: { speaker: '阿乌拉', speakerIcon: '😈', text: '不可能...我怎么会输给区区一个精灵...！' } },
  { type: 'dialogue', line: { speaker: '芙莉蓮', speakerIcon: '🧝‍♀️', text: '因为你只是累积了五百年的力量而已。' } },
  { type: 'dialogue', line: { speaker: '芙莉蓮', speakerIcon: '🧝‍♀️', text: '而我花了一千年，一直在收集各种各样的魔法。' } },
  { type: 'dialogue', line: { speaker: '费伦', speakerIcon: '🧙‍♀️', text: '老师...做得太好了。' } },
  { type: 'dialogue', line: { speaker: '修塔尔克', speakerIcon: '⚔️', text: '芙莉蓮小姐太强了吧！？' } },
  { type: 'dialogue', line: { speaker: '芙莉蓮', speakerIcon: '🧝‍♀️', text: '不，是我们三个人的力量。\n如果没有你们的协助，我也撑不住的。' } },
  { type: 'dialogue', line: { text: '威胁消除了。芙莉蓮一行人继续踏上旅途...\n\n— 第一章 完 —', speed: 50 } },
];
