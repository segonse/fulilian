// 全局主题配置 — 颜色、字体、尺寸常量
export const Theme = {
  // ===== 颜色 =====
  colors: {
    // 背景
    bg: 0x0a0e1a,
    surface: 0x131a2e,
    surfaceLight: 0x1c2541,
    surfaceHover: 0x243056,
    surfaceBorder: 0x2a3a5c,

    // 主色
    primary: 0x6c63ff,
    primaryLight: 0x8b83ff,
    primaryDark: 0x4a42cc,
    accent: 0xff6b9d,
    accentLight: 0xff8fb8,

    // 文字
    text: 0xe2e8f0,
    textPrimary: 0xe2e8f0,
    textDim: 0x94a3b8,
    textSecondary: 0x94a3b8,
    textMuted: 0x64748b,
    textBright: 0xffffff,

    // 状态色
    hp: 0x4ade80,
    hpWarning: 0xfbbf24,
    hpDanger: 0xef4444,
    mp: 0x60a5fa,
    energy: 0xfbbf24,
    exp: 0xa78bfa,

    // 稀有度
    rarityR: 0x94a3b8,
    raritySR: 0x60a5fa,
    raritySSR: 0xfbbf24,

    // 属性
    elementFire: 0xef4444,
    elementIce: 0x60a5fa,
    elementThunder: 0xfbbf24,
    elementLight: 0xfef08a,
    elementDark: 0xa855f7,
    elementNone: 0x94a3b8,

    // 金币
    gold: 0xffd700,

    // 通用
    success: 0x4ade80,
    warning: 0xfbbf24,
    danger: 0xef4444,
    info: 0x60a5fa,

    // 遮罩
    overlay: 0x000000,
    overlayAlpha: 0.6,

    // 按钮
    btnPrimary: 0x6c63ff,
    btnPrimaryHover: 0x8b83ff,
    btnPrimaryPressed: 0x4a42cc,
    btnSecondary: 0x1c2541,
    btnSecondaryHover: 0x243056,
    btnDisabled: 0x334155,
    btnDanger: 0xef4444,
    btnDangerHover: 0xf87171,
  },

  // ===== 字体 =====
  fonts: {
    main: 'Arial, "Noto Sans SC", "Microsoft YaHei", sans-serif',
    display: 'Arial, "Noto Sans SC", "Microsoft YaHei", sans-serif',
    body: 'Arial, "Noto Sans SC", "Microsoft YaHei", sans-serif',
    mono: '"Courier New", monospace',
  },

  // ===== 字号 =====
  fontSize: {
    xs: 10,
    sm: 12,
    md: 14,
    lg: 16,
    xl: 20,
    xxl: 24,
    title: 32,
    hero: 48,
  },

  // ===== 间距 =====
  spacing: {
    xs: 2,
    sm: 4,
    md: 8,
    lg: 12,
    xl: 16,
    xxl: 24,
    xxxl: 32,
  },

  // ===== 圆角 =====
  radius: {
    sm: 4,
    md: 8,
    lg: 12,
    xl: 16,
    round: 9999,
  },

  // ===== 动画时长 (秒) =====
  duration: {
    fast: 0.15,
    normal: 0.25,
    slow: 0.4,
    verySlow: 0.6,
  },

  // ===== 缓动 =====
  ease: {
    out: "power2.out",
    in: "power2.in",
    inOut: "power2.inOut",
    bounce: "back.out(1.7)",
    elastic: "elastic.out(1, 0.3)",
  },
} as const;

// 属性对应颜色的映射
export function getElementColor(element: string): number {
  const map: Record<string, number> = {
    fire: Theme.colors.elementFire,
    ice: Theme.colors.elementIce,
    thunder: Theme.colors.elementThunder,
    light: Theme.colors.elementLight,
    dark: Theme.colors.elementDark,
    none: Theme.colors.elementNone,
  };
  return map[element] ?? Theme.colors.elementNone;
}

// 稀有度对应颜色的映射
export function getRarityColor(rarity: string): number {
  const map: Record<string, number> = {
    R: Theme.colors.rarityR,
    SR: Theme.colors.raritySR,
    SSR: Theme.colors.raritySSR,
  };
  return map[rarity] ?? Theme.colors.rarityR;
}
