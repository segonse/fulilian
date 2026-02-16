import type { EnemyGroupDef, CharacterAnimConfig } from "./types";

export const ENEMY_GROUPS: Record<string, EnemyGroupDef> = {
  soldiers: {
    id: "soldiers",
    name: "魔族巡逻队",
    background: "forest",
    enemies: [
      {
        id: "demon_soldier_1",
        name: "魔族士兵",
        stats: {
          maxHp: 120,
          maxMp: 99,
          atk: 35,
          mag: 25,
          def: 20,
          mdf: 15,
          spd: 30,
          crit: 5,
          critDmg: 1.3,
        },
        skills: ["enemy_slash", "dark_magic"],
        ai: "random",
        element: "dark",
        visual: {
          primaryColor: 0x991b1b,
          secondaryColor: 0xfca5a5,
          icon: "👹",
          width: 88,
          height: 112,
        },
      },
      {
        id: "demon_soldier_2",
        name: "魔族士兵",
        stats: {
          maxHp: 120,
          maxMp: 99,
          atk: 35,
          mag: 25,
          def: 20,
          mdf: 15,
          spd: 30,
          crit: 5,
          critDmg: 1.3,
        },
        skills: ["enemy_slash", "dark_magic"],
        ai: "random",
        element: "dark",
        visual: {
          primaryColor: 0x9f1239,
          secondaryColor: 0xfda4af,
          icon: "👹",
          width: 88,
          height: 112,
        },
      },
    ],
  },

  boss: {
    id: "boss",
    name: "魔族将军 — 阿乌拉",
    background: "castle",
    enemies: [
      {
        id: "aura",
        name: "阿乌拉",
        stats: {
          maxHp: 500,
          maxMp: 99,
          atk: 50,
          mag: 55,
          def: 35,
          mdf: 40,
          spd: 45,
          crit: 15,
          critDmg: 1.8,
        },
        skills: ["dark_magic", "dark_wave", "regenerate"],
        ultimateSkill: "servitude_scale",
        ai: "smart",
        isBoss: true,
        element: "dark",
        passive: {
          id: "demon_general",
          name: "魔族将军",
          description: "HP低于30%时攻击力提升30%",
          trigger: "hp_below_30",
          effect: { type: "stat_boost", stat: "atk", value: 1.3, duration: 99 },
        },
        visual: {
          primaryColor: 0x581c87,
          secondaryColor: 0xd8b4fe,
          icon: "😈",
          width: 120,
          height: 155,
        },
      },
    ],
  },
};

// ===== 敌人动画配置 =====
export const ENEMY_ANIMS: Record<string, CharacterAnimConfig> = {
  demon_soldier: {
    idle: { duration: 2000, loop: true, offsetY: -2 },
    attack: { duration: 400, loop: false, offsetY: 15, scaleX: 1.1 },
    hurt: { duration: 300, loop: false, offsetX: -8 },
    cast: { duration: 500, loop: false, scaleX: 1.08, scaleY: 1.08 },
    death: { duration: 800, loop: false, alpha: 0.1, offsetY: -15 },
    defend: { duration: 400, loop: false, scaleX: 0.95 },
  },

  aura: {
    idle: {
      duration: 2500,
      loop: true,
      offsetY: -4,
      // Boss 有更大的浮动幅度
    },
    attack: {
      duration: 500,
      loop: false,
      offsetY: 20,
      scaleX: 1.15,
      scaleY: 1.15,
    },
    hurt: {
      duration: 400,
      loop: false,
      offsetX: -6,
      // Boss 受击反应较小
    },
    cast: {
      duration: 700,
      loop: false,
      offsetY: -20,
      scaleX: 1.2,
      scaleY: 1.2,
      // Boss 施法有更强的视觉效果
    },
    death: {
      duration: 1200,
      loop: false,
      alpha: 0,
      offsetY: -30,
      scaleX: 0.8,
      scaleY: 0.8,
    },
    defend: {
      duration: 400,
      loop: false,
      scaleX: 0.95,
    },
  },
};
