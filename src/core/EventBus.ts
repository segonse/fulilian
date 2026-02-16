// 全局事件总线 — 类型安全，解耦模块间通信

// ===== 事件类型映射 =====
export interface GameEventMap {
  // 场景流转
  "start-game": void;
  "go-boss": void;
  "back-title": void;
  "battle-end": "victory" | "defeat";
  resize: { width: number; height: number };

  // 战斗内目标选择
  "enable-target-select": (targetId: string) => void;
  "disable-target-select": void;

  // 战斗控制
  "battle-speed-change": number; // 倍速: 1, 2, 3
  "battle-auto-toggle": boolean;
}

type EventCallback<T = any> = T extends void
  ? () => void
  : (payload: T) => void;

class EventBus {
  private listeners: Map<string, Function[]> = new Map();

  on<K extends keyof GameEventMap>(
    event: K,
    callback: EventCallback<GameEventMap[K]>,
  ): void;
  on(event: string, callback: (...args: any[]) => void): void;
  on(event: string, callback: Function): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
  }

  off<K extends keyof GameEventMap>(
    event: K,
    callback: EventCallback<GameEventMap[K]>,
  ): void;
  off(event: string, callback: (...args: any[]) => void): void;
  off(event: string, callback: Function): void {
    const cbs = this.listeners.get(event);
    if (cbs) {
      this.listeners.set(
        event,
        cbs.filter((cb) => cb !== callback),
      );
    }
  }

  emit<K extends keyof GameEventMap>(
    event: K,
    ...args: GameEventMap[K] extends void ? [] : [GameEventMap[K]]
  ): void;
  emit(event: string, ...args: any[]): void;
  emit(event: string, ...args: any[]): void {
    const cbs = this.listeners.get(event);
    if (cbs) {
      cbs.forEach((cb) => (cb as Function)(...args));
    }
  }

  once<K extends keyof GameEventMap>(
    event: K,
    callback: EventCallback<GameEventMap[K]>,
  ): void;
  once(event: string, callback: (...args: any[]) => void): void;
  once(event: string, callback: Function): void {
    const wrapper = (...args: any[]) => {
      (callback as Function)(...args);
      this.off(event, wrapper as any);
    };
    this.on(event, wrapper as any);
  }

  clear(): void {
    this.listeners.clear();
  }
}

export const eventBus = new EventBus();
