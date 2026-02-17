// 资源加载器 — 管理游戏资源的预加载与缓存
// 优先加载 public/assets/ 中的 PNG 文件，无资源时使用程序化占位图
import {
  Assets,
  Texture,
  Graphics,
  RenderTexture,
  type Application,
} from "pixi.js";
import type { CharacterVisual } from "../data/types.new";

// =====================================================================
// 角色占位图生成 — 绘制更精细的角色轮廓
// =====================================================================

// 每个角色/敌人的外观描述（用于占位图绘制）
interface CharacterAppearance {
  bodyColor: number;
  hairColor: number;
  cloakColor: number;
  hairStyle: "long" | "short" | "tied" | "spiky" | "horns";
  hasStaff?: boolean;
  hasAxe?: boolean;
  hasSword?: boolean;
  hasCape?: boolean;
  hasHorns?: boolean;
  glowColor?: number;
}

const APPEARANCES: Record<string, CharacterAppearance> = {
  frieren: {
    bodyColor: 0xf8f9fa,
    hairColor: 0xc8d6e5,
    cloakColor: 0xf1f2f6,
    hairStyle: "long",
    hasStaff: true,
    hasCape: true,
    glowColor: 0xc4b5fd,
  },
  fern: {
    bodyColor: 0x6c5ce7,
    hairColor: 0x2d3436,
    cloakColor: 0x6c5ce7,
    hairStyle: "tied",
    hasStaff: true,
    glowColor: 0xddd6fe,
  },
  stark: {
    bodyColor: 0xd63031,
    hairColor: 0xe17055,
    cloakColor: 0x2d3436,
    hairStyle: "spiky",
    hasAxe: true,
    hasCape: true,
  },
  demon_soldier: {
    bodyColor: 0x636e72,
    hairColor: 0x2d3436,
    cloakColor: 0x2d3436,
    hairStyle: "horns",
    hasSword: true,
    hasHorns: true,
  },
  aura: {
    bodyColor: 0x6c5ce7,
    hairColor: 0xdfe6e9,
    cloakColor: 0x2d3436,
    hairStyle: "long",
    hasHorns: true,
    hasCape: true,
    glowColor: 0xd8b4fe,
  },
};

function generatePlaceholderTexture(
  app: Application,
  unitId: string,
  visual: CharacterVisual,
  _isEnemy: boolean,
): Texture {
  const g = new Graphics();
  const w = visual.width;
  const h = visual.height;
  const baseId = unitId.replace(/_\d+$/, "");
  const look = APPEARANCES[baseId] || APPEARANCES["demon_soldier"];

  // 阴影
  g.ellipse(w / 2, h - 4, w * 0.35, 6);
  g.fill({ color: 0x000000, alpha: 0.25 });

  // 披风
  if (look.hasCape) {
    g.moveTo(w * 0.25, h * 0.3);
    g.bezierCurveTo(w * 0.1, h * 0.6, w * 0.15, h * 0.85, w * 0.2, h * 0.92);
    g.lineTo(w * 0.8, h * 0.92);
    g.bezierCurveTo(w * 0.85, h * 0.85, w * 0.9, h * 0.6, w * 0.75, h * 0.3);
    g.fill({ color: look.cloakColor, alpha: 0.7 });
  }

  // 身体
  g.roundRect(w * 0.28, h * 0.32, w * 0.44, h * 0.52, 6);
  g.fill({ color: look.bodyColor, alpha: 0.9 });

  // 肩膀
  g.ellipse(w * 0.26, h * 0.36, w * 0.1, h * 0.06);
  g.fill({ color: look.bodyColor, alpha: 0.8 });
  g.ellipse(w * 0.74, h * 0.36, w * 0.1, h * 0.06);
  g.fill({ color: look.bodyColor, alpha: 0.8 });

  // 腿部
  g.roundRect(w * 0.3, h * 0.78, w * 0.16, h * 0.18, 3);
  g.fill({ color: look.cloakColor, alpha: 0.85 });
  g.roundRect(w * 0.54, h * 0.78, w * 0.16, h * 0.18, 3);
  g.fill({ color: look.cloakColor, alpha: 0.85 });

  // 头部
  const headCx = w / 2;
  const headCy = h * 0.22;
  const headR = w * 0.18;
  g.circle(headCx, headCy, headR);
  g.fill({ color: 0xffeaa7, alpha: 0.95 });

  // 眼睛
  g.circle(headCx - headR * 0.35, headCy, 2);
  g.fill({ color: 0x2d3436 });
  g.circle(headCx + headR * 0.35, headCy, 2);
  g.fill({ color: 0x2d3436 });

  // 头发
  if (look.hairStyle === "long") {
    // 长发（芙莉蓮/阿乌拉）
    g.moveTo(headCx - headR * 1.1, headCy - headR * 0.2);
    g.bezierCurveTo(
      headCx - headR * 1.2,
      headCy + headR * 2,
      headCx - headR * 0.6,
      h * 0.65,
      headCx - headR * 0.3,
      h * 0.55,
    );
    g.lineTo(headCx, headCy - headR * 0.9);
    g.fill({ color: look.hairColor, alpha: 0.9 });
    g.moveTo(headCx + headR * 1.1, headCy - headR * 0.2);
    g.bezierCurveTo(
      headCx + headR * 1.2,
      headCy + headR * 2,
      headCx + headR * 0.6,
      h * 0.65,
      headCx + headR * 0.3,
      h * 0.55,
    );
    g.lineTo(headCx, headCy - headR * 0.9);
    g.fill({ color: look.hairColor, alpha: 0.9 });
    // 刘海
    g.ellipse(headCx, headCy - headR * 0.7, headR * 1.15, headR * 0.6);
    g.fill({ color: look.hairColor, alpha: 0.95 });
  } else if (look.hairStyle === "tied") {
    // 扎发（费伦）
    g.ellipse(headCx, headCy - headR * 0.7, headR * 1.1, headR * 0.55);
    g.fill({ color: look.hairColor, alpha: 0.95 });
    g.moveTo(headCx + headR * 0.5, headCy - headR * 0.3);
    g.bezierCurveTo(
      headCx + headR * 1.5,
      headCy,
      headCx + headR * 1.2,
      headCy + headR * 1.5,
      headCx + headR * 0.6,
      headCy + headR * 2,
    );
    g.stroke({ color: look.hairColor, width: 4, alpha: 0.8 });
  } else if (look.hairStyle === "spiky") {
    // 刺发（修塔尔克）
    for (let i = -2; i <= 2; i++) {
      const sx = headCx + i * headR * 0.4;
      g.moveTo(sx - 4, headCy - headR * 0.5);
      g.lineTo(sx, headCy - headR * 1.5 - Math.abs(i) * 3);
      g.lineTo(sx + 4, headCy - headR * 0.5);
      g.fill({ color: look.hairColor, alpha: 0.9 });
    }
  } else if (look.hairStyle === "horns") {
    // 短发（魔族士兵）
    g.ellipse(headCx, headCy - headR * 0.6, headR * 1.05, headR * 0.5);
    g.fill({ color: look.hairColor, alpha: 0.9 });
  }

  // 角（魔族）
  if (look.hasHorns) {
    g.moveTo(headCx - headR * 0.6, headCy - headR * 0.7);
    g.lineTo(headCx - headR * 0.9, headCy - headR * 1.8);
    g.lineTo(headCx - headR * 0.3, headCy - headR * 0.6);
    g.fill({ color: 0x636e72, alpha: 0.9 });
    g.moveTo(headCx + headR * 0.6, headCy - headR * 0.7);
    g.lineTo(headCx + headR * 0.9, headCy - headR * 1.8);
    g.lineTo(headCx + headR * 0.3, headCy - headR * 0.6);
    g.fill({ color: 0x636e72, alpha: 0.9 });
  }

  // 武器
  if (look.hasStaff) {
    g.moveTo(w * 0.15, h * 0.25);
    g.lineTo(w * 0.12, h * 0.9);
    g.stroke({ color: 0x8b6914, width: 3 });
    g.circle(w * 0.15, h * 0.22, 5);
    g.fill({ color: look.glowColor || 0xa78bfa, alpha: 0.9 });
    g.circle(w * 0.15, h * 0.22, 8);
    g.stroke({ color: look.glowColor || 0xa78bfa, width: 1, alpha: 0.4 });
  }
  if (look.hasAxe) {
    g.moveTo(w * 0.82, h * 0.2);
    g.lineTo(w * 0.85, h * 0.85);
    g.stroke({ color: 0x8b6914, width: 3 });
    g.moveTo(w * 0.76, h * 0.2);
    g.bezierCurveTo(w * 0.7, h * 0.12, w * 0.92, h * 0.08, w * 0.92, h * 0.22);
    g.bezierCurveTo(w * 0.92, h * 0.3, w * 0.82, h * 0.28, w * 0.82, h * 0.25);
    g.fill({ color: 0xb2bec3, alpha: 0.9 });
  }
  if (look.hasSword) {
    g.moveTo(w * 0.82, h * 0.15);
    g.lineTo(w * 0.85, h * 0.6);
    g.stroke({ color: 0xb2bec3, width: 2 });
    g.moveTo(w * 0.78, h * 0.6);
    g.lineTo(w * 0.92, h * 0.6);
    g.stroke({ color: 0x8b6914, width: 3 });
  }

  // 魔力光环
  if (look.glowColor) {
    g.circle(w / 2, h * 0.45, w * 0.45);
    g.stroke({ color: look.glowColor, width: 1, alpha: 0.15 });
    g.circle(w / 2, h * 0.45, w * 0.55);
    g.stroke({ color: look.glowColor, width: 1, alpha: 0.08 });
  }

  const renderTexture = RenderTexture.create({ width: w, height: h });
  app.renderer.render({ container: g, target: renderTexture });
  g.destroy();
  return renderTexture;
}

// =====================================================================
// 背景占位图生成 — 更丰富的场景细节
// =====================================================================

function generateBackgroundTexture(
  app: Application,
  bgId: string,
  width: number,
  height: number,
): Texture {
  const g = new Graphics();

  if (bgId === "forest") {
    drawForestBackground(g, width, height);
  } else if (bgId === "castle") {
    drawCastleBackground(g, width, height);
  } else {
    drawPlainsBackground(g, width, height);
  }

  const renderTexture = RenderTexture.create({ width, height });
  app.renderer.render({ container: g, target: renderTexture });
  g.destroy();
  return renderTexture;
}

function drawForestBackground(g: Graphics, w: number, h: number): void {
  // 天空渐变（深蓝 → 深紫）
  g.rect(0, 0, w, h);
  g.fill({ color: 0x0c1222 });
  g.rect(0, 0, w, h * 0.3);
  g.fill({ color: 0x0f172a, alpha: 0.8 });

  // 月亮
  g.circle(w * 0.8, h * 0.12, 30);
  g.fill({ color: 0xf1c40f, alpha: 0.2 });
  g.circle(w * 0.8, h * 0.12, 18);
  g.fill({ color: 0xffeaa7, alpha: 0.6 });

  // 月光散射
  g.circle(w * 0.8, h * 0.12, 60);
  g.fill({ color: 0xffeaa7, alpha: 0.03 });

  // 星星
  const starPositions = [
    [0.1, 0.05],
    [0.25, 0.08],
    [0.4, 0.03],
    [0.55, 0.1],
    [0.65, 0.04],
    [0.9, 0.07],
    [0.15, 0.15],
    [0.5, 0.18],
  ];
  for (const [sx, sy] of starPositions) {
    g.circle(w * sx, h * sy, 1 + Math.random());
    g.fill({ color: 0xffffff, alpha: 0.3 + Math.random() * 0.4 });
  }

  // 远景山丘
  g.moveTo(0, h * 0.4);
  g.bezierCurveTo(w * 0.2, h * 0.3, w * 0.4, h * 0.35, w * 0.5, h * 0.38);
  g.bezierCurveTo(w * 0.65, h * 0.32, w * 0.8, h * 0.36, w, h * 0.4);
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.fill({ color: 0x0d2818, alpha: 0.7 });

  // 远景树木（简影）
  for (let i = 0; i < 12; i++) {
    const tx = (w / 12) * i + Math.random() * 40;
    const ty = h * 0.38 - Math.random() * 15;
    const th = 30 + Math.random() * 40;
    const tw = 12 + Math.random() * 10;
    g.moveTo(tx, ty);
    g.lineTo(tx - tw, ty + th);
    g.lineTo(tx + tw, ty + th);
    g.fill({ color: 0x1a3a2a, alpha: 0.6 + Math.random() * 0.3 });
  }

  // 地面
  g.rect(0, h * 0.55, w, h * 0.45);
  g.fill({ color: 0x1b4332, alpha: 0.85 });

  // 草地纹理
  g.moveTo(0, h * 0.55);
  g.bezierCurveTo(w * 0.15, h * 0.53, w * 0.3, h * 0.56, w * 0.5, h * 0.54);
  g.bezierCurveTo(w * 0.7, h * 0.52, w * 0.85, h * 0.56, w, h * 0.54);
  g.lineTo(w, h * 0.58);
  g.lineTo(0, h * 0.58);
  g.fill({ color: 0x2d6a4f, alpha: 0.5 });

  // 近景树木
  const treePosX = [w * 0.02, w * 0.88];
  for (const tx of treePosX) {
    // 树干
    g.roundRect(tx, h * 0.2, 16, h * 0.5, 4);
    g.fill({ color: 0x5a3e2b });
    // 树冠
    g.circle(tx + 8, h * 0.22, 35);
    g.fill({ color: 0x2d6a4f, alpha: 0.8 });
    g.circle(tx + 20, h * 0.18, 25);
    g.fill({ color: 0x1b4332, alpha: 0.7 });
    g.circle(tx - 5, h * 0.26, 28);
    g.fill({ color: 0x40916c, alpha: 0.5 });
  }

  // 光效雾气
  g.ellipse(w * 0.5, h * 0.5, w * 0.3, h * 0.1);
  g.fill({ color: 0x2d6a4f, alpha: 0.08 });

  // 飘落叶子暗示
  for (let i = 0; i < 6; i++) {
    const lx = Math.random() * w;
    const ly = h * 0.25 + Math.random() * h * 0.3;
    g.circle(lx, ly, 2);
    g.fill({ color: 0x40916c, alpha: 0.2 + Math.random() * 0.15 });
  }
}

function drawCastleBackground(g: Graphics, w: number, h: number): void {
  // 天空
  g.rect(0, 0, w, h);
  g.fill({ color: 0x0f0a1e });

  // 紫色雾气
  g.ellipse(w * 0.5, h * 0.35, w * 0.6, h * 0.25);
  g.fill({ color: 0x581c87, alpha: 0.08 });
  g.ellipse(w * 0.3, h * 0.25, w * 0.2, h * 0.15);
  g.fill({ color: 0x7c3aed, alpha: 0.06 });

  // 远景城堡轮廓
  // 中央大厅
  g.rect(w * 0.3, h * 0.15, w * 0.4, h * 0.35);
  g.fill({ color: 0x1a1a2e, alpha: 0.9 });
  // 屋顶
  g.moveTo(w * 0.28, h * 0.15);
  g.lineTo(w * 0.5, h * 0.03);
  g.lineTo(w * 0.72, h * 0.15);
  g.fill({ color: 0x16213e });

  // 左塔
  g.rect(w * 0.15, h * 0.1, w * 0.08, h * 0.42);
  g.fill({ color: 0x16213e });
  g.moveTo(w * 0.14, h * 0.1);
  g.lineTo(w * 0.19, h * 0.02);
  g.lineTo(w * 0.24, h * 0.1);
  g.fill({ color: 0x1a1a2e });

  // 右塔
  g.rect(w * 0.77, h * 0.1, w * 0.08, h * 0.42);
  g.fill({ color: 0x16213e });
  g.moveTo(w * 0.76, h * 0.1);
  g.lineTo(w * 0.81, h * 0.02);
  g.lineTo(w * 0.86, h * 0.1);
  g.fill({ color: 0x1a1a2e });

  // 窗户光
  const windowPositions = [
    [0.38, 0.22],
    [0.5, 0.22],
    [0.62, 0.22],
    [0.38, 0.35],
    [0.5, 0.35],
    [0.62, 0.35],
    [0.19, 0.15],
    [0.19, 0.28],
    [0.19, 0.38],
    [0.81, 0.15],
    [0.81, 0.28],
    [0.81, 0.38],
  ];
  for (const [wx, wy] of windowPositions) {
    g.roundRect(w * wx - 3, h * wy - 4, 6, 8, 1);
    g.fill({ color: 0xffc107, alpha: 0.3 + Math.random() * 0.2 });
  }

  // 地面
  g.rect(0, h * 0.52, w, h * 0.48);
  g.fill({ color: 0x16213e, alpha: 0.9 });

  // 石板路纹理
  for (let i = 0; i < 8; i++) {
    const sx = (w / 8) * i;
    g.moveTo(sx, h * 0.52);
    g.lineTo(sx + 5, h);
    g.stroke({ color: 0x533483, width: 1, alpha: 0.15 });
  }

  // 紫色魔法圈暗示
  g.circle(w * 0.5, h * 0.65, 80);
  g.stroke({ color: 0x7c3aed, width: 1, alpha: 0.1 });
  g.circle(w * 0.5, h * 0.65, 60);
  g.stroke({ color: 0x7c3aed, width: 1, alpha: 0.06 });

  // 蜡烛/火焰光点
  const firePositions = [
    [0.25, 0.48],
    [0.75, 0.48],
    [0.1, 0.5],
    [0.9, 0.5],
  ];
  for (const [fx, fy] of firePositions) {
    g.circle(w * fx, h * fy, 3);
    g.fill({ color: 0xffc107, alpha: 0.6 });
    g.circle(w * fx, h * fy, 8);
    g.fill({ color: 0xffc107, alpha: 0.08 });
  }
}

function drawPlainsBackground(g: Graphics, w: number, h: number): void {
  g.rect(0, 0, w, h);
  g.fill({ color: 0x0d1b2a });
  g.rect(0, h * 0.55, w, h * 0.45);
  g.fill({ color: 0x1b2838, alpha: 0.8 });
  g.moveTo(0, h * 0.55);
  g.bezierCurveTo(w * 0.25, h * 0.5, w * 0.75, h * 0.58, w, h * 0.53);
  g.lineTo(w, h * 0.58);
  g.lineTo(0, h * 0.58);
  g.fill({ color: 0x2a4a5e, alpha: 0.3 });
}

// =====================================================================
// AssetLoader 类
// =====================================================================

export class AssetLoader {
  private app: Application;
  private textureCache: Map<string, Texture> = new Map();
  private pngLoadPromises: Map<string, Promise<Texture | null>> = new Map();

  constructor(app: Application) {
    this.app = app;
  }

  // 获取角色纹理（优先加载 PNG，无则使用占位图）
  async getCharacterTextureAsync(
    unitId: string,
    visual: CharacterVisual,
    isEnemy: boolean = false,
  ): Promise<Texture> {
    const cacheKey = `char_${unitId}`;
    if (this.textureCache.has(cacheKey)) {
      return this.textureCache.get(cacheKey)!;
    }

    // 尝试加载 PNG 文件
    const baseId = unitId.replace(/_\d+$/, "");
    const folder = isEnemy ? "enemies" : "characters";
    const pngPath = `/assets/${folder}/${baseId}.png`;

    // 共享同一 pngPath 的加载 Promise，避免并行预加载时的竞态条件
    if (!this.pngLoadPromises.has(pngPath)) {
      this.pngLoadPromises.set(
        pngPath,
        Assets.load(pngPath).catch(() => null),
      );
    }

    const tex = await this.pngLoadPromises.get(pngPath)!;
    if (tex) {
      this.textureCache.set(cacheKey, tex);
      return tex;
    }

    return this.getCharacterTexture(unitId, visual, isEnemy);
  }

  // 同步版（使用占位图）
  getCharacterTexture(
    unitId: string,
    visual: CharacterVisual,
    isEnemy: boolean = false,
  ): Texture {
    const cacheKey = `char_${unitId}`;
    if (this.textureCache.has(cacheKey)) {
      return this.textureCache.get(cacheKey)!;
    }

    const tex = generatePlaceholderTexture(this.app, unitId, visual, isEnemy);
    this.textureCache.set(cacheKey, tex);
    return tex;
  }

  // 获取战斗背景（优先加载 PNG）
  async getBackgroundTextureAsync(
    bgId: string,
    width: number,
    height: number,
  ): Promise<Texture> {
    const cacheKey = `bg_${bgId}`;
    if (this.textureCache.has(cacheKey)) {
      return this.textureCache.get(cacheKey)!;
    }

    const pngPath = `/assets/backgrounds/${bgId}.png`;
    if (!this.pngLoadPromises.has(pngPath)) {
      this.pngLoadPromises.set(
        pngPath,
        Assets.load(pngPath).catch(() => null),
      );
    }

    const tex = await this.pngLoadPromises.get(pngPath)!;
    if (tex) {
      this.textureCache.set(cacheKey, tex);
      return tex;
    }

    return this.getBackgroundTexture(bgId, width, height);
  }

  // 同步版（使用生成背景）
  getBackgroundTexture(bgId: string, width: number, height: number): Texture {
    const cacheKey = `bg_${bgId}`;
    if (this.textureCache.has(cacheKey)) {
      return this.textureCache.get(cacheKey)!;
    }

    const tex = generateBackgroundTexture(this.app, bgId, width, height);
    this.textureCache.set(cacheKey, tex);
    return tex;
  }

  // 预加载所有已知资源（在战斗开始前调用）
  async preloadBattleAssets(
    partyIds: string[],
    enemyIds: string[],
    bgId: string,
    width: number,
    height: number,
    partyVisuals: Record<string, CharacterVisual>,
    enemyVisuals: Record<string, CharacterVisual>,
  ): Promise<void> {
    const promises: Promise<any>[] = [];

    for (const id of partyIds) {
      promises.push(this.getCharacterTextureAsync(id, partyVisuals[id], false));
    }
    for (const id of enemyIds) {
      promises.push(this.getCharacterTextureAsync(id, enemyVisuals[id], true));
    }
    promises.push(this.getBackgroundTextureAsync(bgId, width, height));

    await Promise.allSettled(promises);
  }

  clearCache(): void {
    this.textureCache.forEach((tex) => tex.destroy(true));
    this.textureCache.clear();
    this.pngLoadPromises.clear();
  }
}
