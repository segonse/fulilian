// 技能特效渲染 — 粒子、光束、闪光等
import { Container, Graphics } from 'pixi.js';
import type { SkillEffectConfig } from '../data/types';

// 延迟工具
function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

// 粒子类
class Particle extends Graphics {
  vx: number;
  vy: number;
  life: number;
  maxLife: number;

  constructor(color: number, x: number, y: number, vx: number, vy: number, life: number) {
    super();
    this.circle(0, 0, 3 + Math.random() * 3);
    this.fill({ color, alpha: 0.9 });
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.maxLife = life;
  }

  tick(delta: number): boolean {
    this.life -= delta * 16.67;
    this.x += this.vx * delta;
    this.y += this.vy * delta;
    this.alpha = Math.max(0, this.life / this.maxLife);
    this.scale.set(this.alpha);
    return this.life > 0;
  }
}

export class SkillEffectRenderer {
  private container: Container;

  constructor(parentContainer: Container) {
    this.container = new Container();
    parentContainer.addChild(this.container);
  }

  // 在目标位置播放粒子爆发
  async playBurst(x: number, y: number, config: SkillEffectConfig): Promise<void> {
    const particles: Particle[] = [];

    for (let i = 0; i < config.particleCount; i++) {
      const angle = (i / config.particleCount) * Math.PI * 2 + Math.random() * 0.5;
      const speed = 1.5 + Math.random() * 2;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const p = new Particle(config.color, x, y, vx, vy, config.effectDuration);
      this.container.addChild(p);
      particles.push(p);
    }

    return new Promise((resolve) => {
      const ticker = (dt: { deltaTime: number }) => {
        let alive = false;
        for (const p of particles) {
          if (p.tick(dt.deltaTime)) alive = true;
        }
        if (!alive) {
          // @ts-ignore
          this.container.parent?.parent?.ticker?.remove(ticker);
          particles.forEach((p) => { p.removeFromParent(); p.destroy(); });
          resolve();
        }
      };
      // 用 setTimeout 作为备用
      const duration = config.effectDuration + 100;
      setTimeout(() => {
        particles.forEach((p) => { p.removeFromParent(); p.destroy(); });
        resolve();
      }, duration);

      // 简单帧循环
      let elapsed = 0;
      const step = () => {
        elapsed += 16;
        for (const p of particles) p.tick(1);
        if (elapsed < duration) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  // 播放斩击特效
  async playSlash(x: number, y: number, config: SkillEffectConfig): Promise<void> {
    const slash = new Graphics();
    const size = 30 + config.screenShake * 3;

    slash.moveTo(x - size, y - size * 0.3);
    slash.lineTo(x + size, y + size * 0.3);
    slash.stroke({ color: config.color, width: 3, alpha: 0.9 });

    slash.moveTo(x - size * 0.3, y - size);
    slash.lineTo(x + size * 0.3, y + size);
    slash.stroke({ color: config.color, width: 2, alpha: 0.7 });

    this.container.addChild(slash);

    await wait(300);
    slash.removeFromParent();
    slash.destroy();
  }

  // 播放爆炸特效
  async playExplode(x: number, y: number, config: SkillEffectConfig): Promise<void> {
    const explosion = new Graphics();
    const maxR = 40;
    let frame = 0;
    const totalFrames = 20;

    const animate = () => {
      frame++;
      const progress = frame / totalFrames;
      const r = maxR * progress;

      explosion.clear();
      explosion.circle(x, y, r);
      explosion.fill({ color: config.color, alpha: 1 - progress });
      explosion.circle(x, y, r * 0.6);
      explosion.fill({ color: 0xffffff, alpha: (1 - progress) * 0.5 });

      if (frame < totalFrames) {
        requestAnimationFrame(animate);
      } else {
        explosion.removeFromParent();
        explosion.destroy();
      }
    };

    this.container.addChild(explosion);
    animate();
    await wait(totalFrames * 16);
  }

  // 播放光束
  async playBeam(fromX: number, fromY: number, toX: number, toY: number, config: SkillEffectConfig): Promise<void> {
    if (!config.hasBeam) return;

    const beam = new Graphics();
    const color = config.beamColor || config.color;
    const width = config.beamWidth || 3;

    beam.moveTo(fromX, fromY);
    beam.lineTo(toX, toY);
    beam.stroke({ color, width, alpha: 0.9 });

    // 光晕
    beam.moveTo(fromX, fromY);
    beam.lineTo(toX, toY);
    beam.stroke({ color, width: width + 4, alpha: 0.3 });

    this.container.addChild(beam);
    await wait(300);
    beam.removeFromParent();
    beam.destroy();
  }

  // 播放全屏闪光
  async playScreenFlash(width: number, height: number, config: SkillEffectConfig): Promise<void> {
    if (!config.screenFlash) return;

    const flash = new Graphics();
    flash.rect(0, 0, width, height);
    flash.fill({ color: config.screenFlashColor || config.color, alpha: 0.3 });

    this.container.addChild(flash);

    let alpha = 0.3;
    const fade = () => {
      alpha -= 0.02;
      flash.alpha = alpha;
      if (alpha > 0) {
        requestAnimationFrame(fade);
      } else {
        flash.removeFromParent();
        flash.destroy();
      }
    };
    requestAnimationFrame(fade);
    await wait(400);
  }

  // 根据配置播放完整命中特效
  async playHitEffect(x: number, y: number, config: SkillEffectConfig): Promise<void> {
    switch (config.hitEffect) {
      case 'burst':
        await this.playBurst(x, y, config);
        break;
      case 'slash':
        await Promise.all([
          this.playSlash(x, y, config),
          this.playBurst(x, y, { ...config, particleCount: Math.floor(config.particleCount / 2) }),
        ]);
        break;
      case 'explode':
        await Promise.all([
          this.playExplode(x, y, config),
          this.playBurst(x, y, config),
        ]);
        break;
      case 'none':
        break;
    }
  }

  // 播放回复粒子（绿色上升）
  async playHealEffect(x: number, y: number): Promise<void> {
    const particles: Particle[] = [];
    for (let i = 0; i < 8; i++) {
      const vx = (Math.random() - 0.5) * 1;
      const vy = -1.5 - Math.random() * 1;
      const p = new Particle(0x4ade80, x + (Math.random() - 0.5) * 30, y, vx, vy, 600);
      this.container.addChild(p);
      particles.push(p);
    }

    let elapsed = 0;
    const step = () => {
      elapsed += 16;
      for (const p of particles) p.tick(1);
      if (elapsed < 700) requestAnimationFrame(step);
      else particles.forEach((p) => { p.removeFromParent(); p.destroy(); });
    };
    requestAnimationFrame(step);
    await wait(700);
  }

  // 播放防御护盾
  async playShield(x: number, y: number): Promise<void> {
    const shield = new Graphics();
    let frame = 0;
    const totalFrames = 15;

    const animate = () => {
      frame++;
      const progress = frame / totalFrames;
      shield.clear();
      shield.circle(x, y - 20, 25 + progress * 10);
      shield.stroke({ color: 0x60a5fa, width: 3, alpha: 1 - progress });
      shield.circle(x, y - 20, 15 + progress * 5);
      shield.fill({ color: 0x60a5fa, alpha: (1 - progress) * 0.2 });

      if (frame < totalFrames) requestAnimationFrame(animate);
      else { shield.removeFromParent(); shield.destroy(); }
    };

    this.container.addChild(shield);
    animate();
    await wait(totalFrames * 20);
  }

  destroy(): void {
    this.container.removeFromParent();
    this.container.destroy({ children: true });
  }
}
