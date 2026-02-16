import type {
  CharacterDef,
  CharacterAnimConfig,
  PassiveSkillDef,
} from "./types";

export const PARTY_MEMBERS: CharacterDef[] = [
  {
    id: "frieren",
    name: "芙莉蓮",
    nameEn: "Frieren",
    role: "魔法使",
    description: "千年精灵魔法使，拥有极高的魔法力量",
    baseStats: {
      maxHp: 180,
      maxMp: 80,
      atk: 20,
      mag: 75,
      def: 25,
      mdf: 50,
      spd: 40,
      crit: 10,
      critDmg: 1.5,
    },
    skills: ["zoltraak_frieren", "analyze_defense", "high_magic"],
    ultimateSkill: "the_end",
    element: "ice",
    passive: {
      id: "magic_analysis",
      name: "魔法解析",
      description: "每次攻击降低目标魔防5%",
      trigger: "on_attack",
      effect: { type: "damage_bonus", value: 0.05 },
    },
    visual: {
      primaryColor: 0x9ca3af,
      secondaryColor: 0xc4b5fd,
      icon: "🧝‍♀️",
      width: 100,
      height: 130,
    },
  },
  {
    id: "fern",
    name: "费伦",
    nameEn: "Fern",
    role: "魔法使",
    description: "芙莉蓮的弟子，擅长快速施法",
    baseStats: {
      maxHp: 200,
      maxMp: 60,
      atk: 22,
      mag: 60,
      def: 30,
      mdf: 40,
      spd: 55,
      crit: 15,
      critDmg: 1.5,
    },
    skills: ["zoltraak_fern", "rapid_magic", "concentrate"],
    ultimateSkill: "barrage_magic",
    element: "thunder",
    passive: {
      id: "rapid_cast",
      name: "高速施法",
      description: "回合开始时有30%概率获得额外行动",
      trigger: "turn_start",
      effect: { type: "stat_boost", stat: "spd", value: 1.5, duration: 1 },
    },
    visual: {
      primaryColor: 0x7c3aed,
      secondaryColor: 0xddd6fe,
      icon: "🧙‍♀️",
      width: 96,
      height: 126,
    },
  },
  {
    id: "stark",
    name: "修塔尔克",
    nameEn: "Stark",
    role: "战士",
    description: "艾泽尔的弟子，力量强大的战士",
    baseStats: {
      maxHp: 350,
      maxMp: 40,
      atk: 65,
      mag: 10,
      def: 55,
      mdf: 30,
      spd: 35,
      crit: 20,
      critDmg: 2.0,
    },
    skills: ["axe_strike", "lightning_slash", "war_cry"],
    ultimateSkill: "eisen_fist",
    element: "fire",
    passive: {
      id: "iron_will",
      name: "钢铁意志",
      description: "HP低于30%时防御力提升50%",
      trigger: "hp_below_30",
      effect: { type: "stat_boost", stat: "def", value: 1.5, duration: 99 },
    },
    visual: {
      primaryColor: 0xdc2626,
      secondaryColor: 0xfca5a5,
      icon: "⚔️",
      width: 104,
      height: 136,
    },
  },
];

// ===== 每个角色的独立动画配置 =====
export const CHARACTER_ANIMS: Record<string, CharacterAnimConfig> = {
  frieren: {
    idle: {
      duration: 2000,
      loop: true,
      offsetY: -3, // 轻微浮动
    },
    attack: {
      duration: 400,
      loop: false,
      offsetX: 0,
      offsetY: -10,
      scaleX: 1.05,
      scaleY: 1.05,
    },
    hurt: {
      duration: 300,
      loop: false,
      offsetX: 10,
    },
    cast: {
      duration: 600,
      loop: false,
      offsetY: -15,
      scaleX: 1.1,
      scaleY: 1.1,
      // 芙莉蓮施法时向上浮起
    },
    death: {
      duration: 800,
      loop: false,
      alpha: 0.2,
      offsetY: 20,
    },
    defend: {
      duration: 400,
      loop: false,
      scaleX: 0.95,
      scaleY: 0.95,
    },
    victory: {
      duration: 1000,
      loop: true,
      offsetY: -5,
    },
  },

  fern: {
    idle: {
      duration: 1800,
      loop: true,
      offsetY: -2,
    },
    attack: {
      duration: 350,
      loop: false,
      offsetY: -8,
      scaleX: 1.05,
    },
    hurt: {
      duration: 300,
      loop: false,
      offsetX: 8,
    },
    cast: {
      duration: 400,
      loop: false,
      offsetY: -10,
      scaleX: 1.08,
      scaleY: 1.08,
      // 费伦施法速度更快
    },
    death: {
      duration: 800,
      loop: false,
      alpha: 0.2,
      offsetY: 15,
    },
    defend: {
      duration: 400,
      loop: false,
      scaleX: 0.95,
      scaleY: 0.95,
    },
  },

  stark: {
    idle: {
      duration: 2200,
      loop: true,
      offsetY: -2,
    },
    attack: {
      duration: 500,
      loop: false,
      offsetX: 0,
      offsetY: -25,
      scaleX: 1.15,
      scaleY: 1.15,
      // 修塔尔克物理攻击大幅前冲
    },
    hurt: {
      duration: 350,
      loop: false,
      offsetX: 6,
      // 修塔尔克受击位移较小（高防御）
    },
    cast: {
      duration: 500,
      loop: false,
      scaleX: 1.1,
      scaleY: 1.1,
    },
    death: {
      duration: 1000,
      loop: false,
      alpha: 0.2,
      offsetY: 25,
    },
    defend: {
      duration: 300,
      loop: false,
      scaleX: 0.9,
      scaleY: 1.05,
      // 修塔尔克防御姿态：蹲下护住
    },
    victory: {
      duration: 800,
      loop: true,
      offsetY: -8,
      scaleX: 1.05,
    },
  },
};
