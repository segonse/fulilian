// 统一输入管理器 — 鼠标/触控/键盘事件的抽象层
import { EventEmitter } from 'pixi.js';

export interface InputState {
  // 鼠标/触控位置
  pointerX: number;
  pointerY: number;
  isPointerDown: boolean;
  // 键盘
  keysDown: Set<string>;
}

type InputEventMap = {
  'key_down': [key: string];
  'key_up': [key: string];
  'pointer_down': [x: number, y: number];
  'pointer_up': [x: number, y: number];
  'pointer_move': [x: number, y: number];
  // 快捷键
  'shortcut_confirm': [];
  'shortcut_cancel': [];
  'shortcut_menu': [];
  'shortcut_speed': [];
  'shortcut_auto': [];
};

class InputManagerClass {
  private _state: InputState = {
    pointerX: 0,
    pointerY: 0,
    isPointerDown: false,
    keysDown: new Set(),
  };

  private _emitter = new EventEmitter();
  private _initialized = false;

  // 快捷键映射
  private _keyBindings: Record<string, keyof InputEventMap> = {
    'Enter': 'shortcut_confirm',
    ' ': 'shortcut_confirm',
    'Escape': 'shortcut_cancel',
    'm': 'shortcut_menu',
    'f': 'shortcut_speed',
    'a': 'shortcut_auto',
  };

  init(canvas: HTMLCanvasElement): void {
    if (this._initialized) return;

    // 键盘事件
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    // 鼠标/触控（通过 canvas）
    canvas.addEventListener('pointerdown', this._onPointerDown);
    canvas.addEventListener('pointerup', this._onPointerUp);
    canvas.addEventListener('pointermove', this._onPointerMove);

    // 阻止右键菜单
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this._initialized = true;
  }

  // ===== 状态查询 =====

  get state(): Readonly<InputState> {
    return this._state;
  }

  isKeyDown(key: string): boolean {
    return this._state.keysDown.has(key);
  }

  // ===== 事件监听 =====

  on<K extends keyof InputEventMap>(
    event: K,
    handler: (...args: InputEventMap[K]) => void,
  ): void {
    this._emitter.on(event, handler as any);
  }

  off<K extends keyof InputEventMap>(
    event: K,
    handler: (...args: InputEventMap[K]) => void,
  ): void {
    this._emitter.off(event, handler as any);
  }

  once<K extends keyof InputEventMap>(
    event: K,
    handler: (...args: InputEventMap[K]) => void,
  ): void {
    this._emitter.once(event, handler as any);
  }

  // ===== 内部事件处理 =====

  private _onKeyDown = (e: KeyboardEvent): void => {
    // 忽略输入框中的按键
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;

    this._state.keysDown.add(e.key);
    this._emitter.emit('key_down', e.key);

    // 快捷键
    const shortcut = this._keyBindings[e.key];
    if (shortcut) {
      this._emitter.emit(shortcut);
    }
  };

  private _onKeyUp = (e: KeyboardEvent): void => {
    this._state.keysDown.delete(e.key);
    this._emitter.emit('key_up', e.key);
  };

  private _onPointerDown = (e: PointerEvent): void => {
    this._state.isPointerDown = true;
    this._state.pointerX = e.clientX;
    this._state.pointerY = e.clientY;
    this._emitter.emit('pointer_down', e.clientX, e.clientY);
  };

  private _onPointerUp = (e: PointerEvent): void => {
    this._state.isPointerDown = false;
    this._state.pointerX = e.clientX;
    this._state.pointerY = e.clientY;
    this._emitter.emit('pointer_up', e.clientX, e.clientY);
  };

  private _onPointerMove = (e: PointerEvent): void => {
    this._state.pointerX = e.clientX;
    this._state.pointerY = e.clientY;
    this._emitter.emit('pointer_move', e.clientX, e.clientY);
  };

  // ===== 修改快捷键绑定 =====

  setKeyBinding(key: string, action: keyof InputEventMap): void {
    this._keyBindings[key] = action;
  }

  // ===== 销毁 =====

  destroy(): void {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this._emitter.removeAllListeners();
    this._initialized = false;
  }
}

export const InputManager = new InputManagerClass();
