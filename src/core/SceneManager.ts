// 场景管理器 — 控制场景切换和生命周期
import type { Scene } from '../data/types';

export class SceneManager {
  private currentScene: Scene | null = null;
  private scenes: Map<string, () => Scene> = new Map();

  // 注册场景工厂
  register(name: string, factory: () => Scene): void {
    this.scenes.set(name, factory);
  }

  // 切换到指定场景
  async switchTo(name: string): Promise<void> {
    // 销毁当前场景
    if (this.currentScene) {
      this.currentScene.destroy();
      this.currentScene = null;
    }

    // 创建并初始化新场景
    const factory = this.scenes.get(name);
    if (!factory) {
      console.error(`场景 "${name}" 未注册`);
      return;
    }

    const scene = factory();
    await scene.init();
    this.currentScene = scene;
  }

  // 每帧更新当前场景
  update(delta: number): void {
    if (this.currentScene) {
      this.currentScene.update(delta);
    }
  }

  getCurrentScene(): Scene | null {
    return this.currentScene;
  }
}
