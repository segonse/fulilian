// 技能视觉特效系统 — 基于 SkillEffectConfig 渲染粒子、光束、屏幕震动等
import { Container, Graphics, BlurFilter } from 'pixi.js';
import gsap from 'gsap';
import type { SkillEffectConfig } from '../data/types.new';

// ===== 粒子定义 =====

interface Particle {
  graphic: Graphics;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  gravity: number;
  fadeOut: boolean;
}

// ===== SkillVFX 类 =====

export class SkillVFX {
  private _layer: Container;
  private _battleContainer: Container;
  private _screenW: number;
  private _screenH: number;

  constructor(vfxLayer: Container, battleContainer: Container, screenW: number, screenH: number) {
    this._layer = vfxLayer;
    this._battleContainer = battleContainer;
    this._screenW = screenW;
    this._screenH = screenH;
  }

  /**
   * 播放完整技能特效序列
   * @param config VFX 配置
   * @param casterPos 施法者位置
   * @param targetPos 目标位置（可选，AOE 时为 null）
   * @param targetPositions 多目标位置（AOE 用）
   */
  async play(
    config: SkillEffectConfig,
    casterPos: { x: number; y: number },
    targetPos: { x: number; y: number } | null,
    targetPositions?: { x: number; y: number }[],
  ): Promise<void> {
    const duration = config.effectDuration / 1000;
    const promises: Promise<void>[] = [];

    // 1. 施法者动画
    promises.push(this._playCasterAnim(config.casterAnim, casterPos, targetPos, duration * 0.3));

    // 2. 光束（单体/多体）
    if (config.hasBeam && targetPos) {
      promises.push(
        this._playBeam(
          casterPos,
          targetPos,
          config.beamColor ?? config.color,
          config.beamWidth ?? 3,
          duration * 0.5,
        ),
      );
    }

    // 3. 粒子（在目标位置爆发）
    const impactPositions = targetPositions ?? (targetPos ? [targetPos] : [casterPos]);
    for (const pos of impactPositions) {
      promises.push(this._emitParticles(pos, config.color, config.particleCount, config.hitEffect, duration));
    }

    // 4. 屏幕震动
    if (config.screenShake > 0) {
      promises.push(this._screenShake(config.screenShake, duration * 0.4));
    }

    // 5. 屏幕闪白/闪色
    if (config.screenFlash) {
      promises.push(this._screenFlash(config.screenFlashColor ?? 0xffffff, duration * 0.2));
    }

    await Promise.all(promises);
  }

  // ===== 施法者动画 =====

  private _playCasterAnim(
    type: 'attack' | 'cast',
    casterPos: { x: number; y: number },
    targetPos: { x: number; y: number } | null,
    duration: number,
  ): Promise<void> {
    return new Promise(resolve => {
      if (type === 'cast') {
        // 魔法蓄力光环
        const glow = new Graphics();
        glow.circle(0, 0, 30);
        glow.fill({ color: 0xffffff, alpha: 0.4 });
        glow.x = casterPos.x;
        glow.y = casterPos.y;
        glow.alpha = 0;
        glow.scale.set(0.3);
        this._layer.addChild(glow);

        gsap.to(glow, {
          alpha: 0.6,
          duration: duration * 0.5,
          ease: 'power2.out',
        });
        gsap.to(glow.scale, {
          x: 1.5,
          y: 1.5,
          duration: duration,
          ease: 'power2.out',
          onComplete: () => {
            gsap.to(glow, {
              alpha: 0,
              duration: 0.15,
              onComplete: () => {
                glow.destroy();
                resolve();
              },
            });
          },
        });
      } else {
        // 物理冲刺 — 只在有目标时冲向目标
        if (targetPos) {
          // 用一个虚拟对象表示位移
          const dashObj = { progress: 0 };
          const dx = (targetPos.x - casterPos.x) * 0.35;
          const dy = (targetPos.y - casterPos.y) * 0.15;

          // 冲刺残影
          const trail = new Graphics();
          trail.circle(0, 0, 8);
          trail.fill({ color: 0xffffff, alpha: 0.3 });
          trail.x = casterPos.x;
          trail.y = casterPos.y;
          this._layer.addChild(trail);

          gsap.to(trail, {
            x: casterPos.x + dx,
            y: casterPos.y + dy,
            alpha: 0,
            duration: duration,
            ease: 'power2.in',
            onComplete: () => {
              trail.destroy();
              resolve();
            },
          });
        } else {
          resolve();
        }
      }
    });
  }

  // ===== 光束 =====

  private _playBeam(
    from: { x: number; y: number },
    to: { x: number; y: number },
    color: number,
    width: number,
    duration: number,
  ): Promise<void> {
    return new Promise(resolve => {
      const beam = new Graphics();
      beam.alpha = 0;
      this._layer.addChild(beam);

      // 光束发射动画（从起点延伸到终点）
      const obj = { progress: 0 };
      gsap.to(obj, {
        progress: 1,
        duration: duration * 0.6,
        ease: 'power3.in',
        onUpdate: () => {
          beam.clear();
          const cx = from.x + (to.x - from.x) * obj.progress;
          const cy = from.y + (to.y - from.y) * obj.progress;

          // 主光束
          beam.moveTo(from.x, from.y);
          beam.lineTo(cx, cy);
          beam.stroke({ color, width: width * 2, alpha: 0.8 });

          // 外发光
          beam.moveTo(from.x, from.y);
          beam.lineTo(cx, cy);
          beam.stroke({ color: 0xffffff, width: width, alpha: 0.5 });
        },
        onStart: () => {
          beam.alpha = 1;
        },
      });

      // 消退
      gsap.to(beam, {
        alpha: 0,
        duration: duration * 0.4,
        delay: duration * 0.6,
        onComplete: () => {
          beam.destroy();
          resolve();
        },
      });
    });
  }

  // ===== 粒子系统 =====

  private _emitParticles(
    pos: { x: number; y: number },
    color: number,
    count: number,
    hitEffect: 'burst' | 'slash' | 'explode' | 'none',
    duration: number,
  ): Promise<void> {
    return new Promise(resolve => {
      const particles: Particle[] = [];
      const container = new Container();
      this._layer.addChild(container);

      for (let i = 0; i < count; i++) {
        const g = new Graphics();
        const size = hitEffect === 'explode' ? 3 + Math.random() * 5 : 1.5 + Math.random() * 3;

        if (hitEffect === 'slash') {
          // 斩击：线状粒子
          const angle = -Math.PI / 4 + Math.random() * Math.PI / 2;
          const len = 8 + Math.random() * 12;
          g.moveTo(0, 0);
          g.lineTo(Math.cos(angle) * len, Math.sin(angle) * len);
          g.stroke({ color, width: 2, alpha: 0.8 });
        } else {
          // 圆形粒子
          g.circle(0, 0, size);
          g.fill({ color, alpha: 0.8 });
        }

        g.x = pos.x;
        g.y = pos.y;
        container.addChild(g);

        // 速度和方向
        let vx: number, vy: number, gravity: number;
        switch (hitEffect) {
          case 'burst':
            // 径向爆发
            const burstAngle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
            const speed = 60 + Math.random() * 80;
            vx = Math.cos(burstAngle) * speed;
            vy = Math.sin(burstAngle) * speed;
            gravity = 50;
            break;
          case 'slash':
            // 斩击向右上扩散
            vx = 30 + Math.random() * 60;
            vy = -40 - Math.random() * 40;
            gravity = 80;
            break;
          case 'explode':
            // 大范围爆炸
            const expAngle = Math.random() * Math.PI * 2;
            const expSpeed = 100 + Math.random() * 150;
            vx = Math.cos(expAngle) * expSpeed;
            vy = Math.sin(expAngle) * expSpeed;
            gravity = 30;
            break;
          default:
            vx = (Math.random() - 0.5) * 40;
            vy = -20 - Math.random() * 40;
            gravity = 60;
        }

        const life = duration * 0.6 + Math.random() * duration * 0.4;
        particles.push({ graphic: g, vx, vy, life, maxLife: life, gravity, fadeOut: true });
      }

      // 命中闪光（impact flash）
      if (hitEffect !== 'none') {
        const flash = new Graphics();
        const flashSize = hitEffect === 'explode' ? 40 : hitEffect === 'slash' ? 25 : 20;
        flash.circle(0, 0, flashSize);
        flash.fill({ color: 0xffffff, alpha: 0.9 });
        flash.x = pos.x;
        flash.y = pos.y;
        flash.scale.set(0.1);
        container.addChild(flash);

        gsap.to(flash.scale, { x: 1, y: 1, duration: 0.1, ease: 'power2.out' });
        gsap.to(flash, { alpha: 0, duration: 0.25, delay: 0.05, onComplete: () => flash.destroy() });
      }

      // 粒子更新循环
      const startTime = performance.now();
      const totalDuration = duration * 1000;

      const tick = () => {
        const now = performance.now();
        const elapsed = now - startTime;
        if (elapsed >= totalDuration) {
          container.destroy({ children: true });
          resolve();
          return;
        }

        const dt = 1 / 60; // 固定步长
        for (const p of particles) {
          if (p.life <= 0) continue;
          p.life -= dt;
          p.graphic.x += p.vx * dt;
          p.graphic.y += p.vy * dt;
          p.vy += p.gravity * dt;

          // 淡出
          const lifeRatio = Math.max(0, p.life / p.maxLife);
          p.graphic.alpha = lifeRatio * 0.8;
          p.graphic.scale.set(0.5 + lifeRatio * 0.5);
        }

        requestAnimationFrame(tick);
      };

      requestAnimationFrame(tick);
    });
  }

  // ===== 屏幕震动 =====

  private _screenShake(intensity: number, duration: number): Promise<void> {
    return new Promise(resolve => {
      const originalX = this._battleContainer.x;
      const originalY = this._battleContainer.y;
      const shakeObj = { t: 0 };

      gsap.to(shakeObj, {
        t: 1,
        duration,
        ease: 'none',
        onUpdate: () => {
          const decay = 1 - shakeObj.t;
          this._battleContainer.x = originalX + (Math.random() - 0.5) * intensity * 2 * decay;
          this._battleContainer.y = originalY + (Math.random() - 0.5) * intensity * 2 * decay;
        },
        onComplete: () => {
          this._battleContainer.x = originalX;
          this._battleContainer.y = originalY;
          resolve();
        },
      });
    });
  }

  // ===== 屏幕闪白 =====

  private _screenFlash(color: number, duration: number): Promise<void> {
    return new Promise(resolve => {
      const flash = new Graphics();
      flash.rect(0, 0, this._screenW, this._screenH);
      flash.fill({ color, alpha: 0.6 });
      flash.alpha = 0;
      this._layer.addChild(flash);

      gsap.to(flash, {
        alpha: 1,
        duration: duration * 0.3,
        ease: 'power2.in',
        onComplete: () => {
          gsap.to(flash, {
            alpha: 0,
            duration: duration * 0.7,
            ease: 'power2.out',
            onComplete: () => {
              flash.destroy();
              resolve();
            },
          });
        },
      });
    });
  }

  // ===== 便捷方法：属性克制特效 =====

  playElementEffect(pos: { x: number; y: number }, advantage: 'super' | 'resist'): void {
    const color = advantage === 'super' ? 0xff4444 : 0x4488ff;
    const ring = new Graphics();
    ring.circle(0, 0, 25);
    ring.stroke({ color, width: 2, alpha: 0.7 });
    ring.x = pos.x;
    ring.y = pos.y;
    ring.scale.set(0.3);
    ring.alpha = 0.8;
    this._layer.addChild(ring);

    gsap.to(ring.scale, { x: 1.5, y: 1.5, duration: 0.4, ease: 'power2.out' });
    gsap.to(ring, { alpha: 0, duration: 0.5, onComplete: () => ring.destroy() });
  }

  // ===== 暴击强调特效 =====

  playCriticalEffect(pos: { x: number; y: number }): void {
    // 星形爆裂
    const burst = new Graphics();
    const spikes = 6;
    const outerR = 30;
    const innerR = 12;
    burst.moveTo(pos.x + outerR, pos.y);
    for (let i = 1; i <= spikes * 2; i++) {
      const angle = (Math.PI * i) / spikes;
      const r = i % 2 === 0 ? outerR : innerR;
      burst.lineTo(pos.x + Math.cos(angle) * r, pos.y + Math.sin(angle) * r);
    }
    burst.closePath();
    burst.fill({ color: 0xffdd00, alpha: 0.7 });
    burst.scale.set(0.1);
    burst.alpha = 0;
    this._layer.addChild(burst);

    gsap.to(burst, { alpha: 1, duration: 0.08 });
    gsap.to(burst.scale, { x: 1.2, y: 1.2, duration: 0.2, ease: 'back.out(2)' });
    gsap.to(burst, {
      alpha: 0,
      duration: 0.3,
      delay: 0.15,
      onComplete: () => burst.destroy(),
    });
  }

  // ===== 护盾破碎特效 =====

  playShieldBreak(pos: { x: number; y: number }): void {
    // 碎片飞散
    const container = new Container();
    this._layer.addChild(container);

    for (let i = 0; i < 8; i++) {
      const shard = new Graphics();
      const w = 4 + Math.random() * 6;
      const h = 3 + Math.random() * 5;
      shard.rect(-w / 2, -h / 2, w, h);
      shard.fill({ color: 0x44aaff, alpha: 0.8 });
      shard.x = pos.x + (Math.random() - 0.5) * 20;
      shard.y = pos.y + (Math.random() - 0.5) * 20;
      shard.rotation = Math.random() * Math.PI;
      container.addChild(shard);

      const angle = (Math.PI * 2 * i) / 8;
      const dist = 40 + Math.random() * 30;
      gsap.to(shard, {
        x: shard.x + Math.cos(angle) * dist,
        y: shard.y + Math.sin(angle) * dist + 20,
        rotation: shard.rotation + Math.random() * 4,
        alpha: 0,
        duration: 0.5 + Math.random() * 0.3,
        ease: 'power2.out',
      });
    }

    gsap.delayedCall(1, () => container.destroy({ children: true }));
  }

  // ===== 治疗光柱特效 =====

  playHealEffect(pos: { x: number; y: number }, color: number = 0x44ff88): void {
    const container = new Container();
    this._layer.addChild(container);

    // 上升光柱
    const pillar = new Graphics();
    pillar.rect(-8, -60, 16, 60);
    pillar.fill({ color, alpha: 0.3 });
    pillar.x = pos.x;
    pillar.y = pos.y;
    pillar.alpha = 0;
    container.addChild(pillar);

    gsap.to(pillar, { alpha: 0.6, duration: 0.2 });
    gsap.to(pillar, { alpha: 0, y: pos.y - 40, duration: 0.6, delay: 0.2 });

    // 上浮小粒子
    for (let i = 0; i < 8; i++) {
      const p = new Graphics();
      p.circle(0, 0, 2 + Math.random() * 2);
      p.fill({ color, alpha: 0.7 });
      p.x = pos.x + (Math.random() - 0.5) * 30;
      p.y = pos.y + (Math.random() - 0.5) * 10;
      container.addChild(p);

      gsap.to(p, {
        y: p.y - 40 - Math.random() * 30,
        alpha: 0,
        duration: 0.6 + Math.random() * 0.4,
        delay: Math.random() * 0.3,
        ease: 'power2.out',
      });
    }

    gsap.delayedCall(1.2, () => container.destroy({ children: true }));
  }

  // ===== 防御光盾特效 =====

  playDefendEffect(pos: { x: number; y: number }): void {
    const shield = new Graphics();
    shield.circle(0, 0, 28);
    shield.stroke({ color: 0x44aaff, width: 3, alpha: 0.6 });
    shield.circle(0, 0, 22);
    shield.stroke({ color: 0x88ccff, width: 1.5, alpha: 0.4 });
    shield.x = pos.x;
    shield.y = pos.y;
    shield.alpha = 0;
    shield.scale.set(0.5);
    this._layer.addChild(shield);

    gsap.to(shield, { alpha: 0.8, duration: 0.15 });
    gsap.to(shield.scale, { x: 1, y: 1, duration: 0.2, ease: 'back.out(1.5)' });
    gsap.to(shield, {
      alpha: 0,
      duration: 0.5,
      delay: 0.4,
      onComplete: () => shield.destroy(),
    });
  }

  // ===== BUFF/DEBUFF 箭头特效 =====

  playBuffArrows(pos: { x: number; y: number }, isPositive: boolean): void {
    const color = isPositive ? 0x44ff88 : 0xff4444;
    const direction = isPositive ? -1 : 1; // 上升 or 下降

    for (let i = 0; i < 3; i++) {
      const arrow = new Graphics();
      const ax = pos.x - 10 + i * 10;
      const ay = pos.y;
      arrow.moveTo(ax, ay);
      arrow.lineTo(ax - 4, ay + direction * 8);
      arrow.lineTo(ax + 4, ay + direction * 8);
      arrow.closePath();
      arrow.fill({ color, alpha: 0.7 });
      arrow.alpha = 0;
      this._layer.addChild(arrow);

      gsap.to(arrow, { alpha: 0.8, duration: 0.1, delay: i * 0.08 });
      gsap.to(arrow, {
        y: ay + direction * 25,
        alpha: 0,
        duration: 0.6,
        delay: 0.15 + i * 0.08,
        ease: 'power2.out',
        onComplete: () => arrow.destroy(),
      });
    }
  }

  // ===== 清理 =====

  destroy(): void {
    this._layer.removeChildren();
  }
}
