// 轻量有限状态机 — 类型安全的状态管理
// 用于游戏主流程和战斗流程

export interface FSMTransition<S extends string> {
  from: S | S[];
  to: S;
  // 守卫条件：返回 false 则阻止转换
  guard?: () => boolean;
}

export interface FSMConfig<S extends string, E extends string> {
  initial: S;
  transitions: Record<E, FSMTransition<S>>;
  // 生命周期回调
  onEnter?: Partial<Record<S, () => void | Promise<void>>>;
  onExit?: Partial<Record<S, () => void | Promise<void>>>;
  onTransition?: (from: S, to: S, event: E) => void;
}

export class FSM<S extends string, E extends string> {
  private _state: S;
  private _config: FSMConfig<S, E>;
  private _transitioning = false;
  private _history: S[] = [];
  private _maxHistory = 20;

  constructor(config: FSMConfig<S, E>) {
    this._config = config;
    this._state = config.initial;
    this._history.push(config.initial);
  }

  // 当前状态
  get state(): S {
    return this._state;
  }

  // 是否正在转换中
  get isTransitioning(): boolean {
    return this._transitioning;
  }

  // 状态历史
  get history(): readonly S[] {
    return this._history;
  }

  // 上一个状态
  get previousState(): S | undefined {
    return this._history.length >= 2
      ? this._history[this._history.length - 2]
      : undefined;
  }

  // 发送事件触发状态转换
  async send(event: E): Promise<boolean> {
    if (this._transitioning) {
      console.warn(`FSM: 忽略事件 "${event}"，正在转换中`);
      return false;
    }

    const transition = this._config.transitions[event];
    if (!transition) {
      console.warn(`FSM: 未知事件 "${event}"`);
      return false;
    }

    // 检查 from 状态
    const validFrom = Array.isArray(transition.from)
      ? transition.from.includes(this._state)
      : transition.from === this._state;

    if (!validFrom) {
      console.warn(
        `FSM: 事件 "${event}" 不能从状态 "${this._state}" 触发（需要 "${transition.from}"）`,
      );
      return false;
    }

    // 检查守卫条件
    if (transition.guard && !transition.guard()) {
      console.warn(`FSM: 事件 "${event}" 被守卫条件阻止`);
      return false;
    }

    // 执行转换
    this._transitioning = true;
    const from = this._state;
    const to = transition.to;

    try {
      // 退出旧状态
      const exitFn = this._config.onExit?.[from];
      if (exitFn) await exitFn();

      // 更新状态
      this._state = to;
      this._history.push(to);
      if (this._history.length > this._maxHistory) {
        this._history.shift();
      }

      // 通知转换
      this._config.onTransition?.(from, to, event);

      // 进入新状态
      const enterFn = this._config.onEnter?.[to];
      if (enterFn) await enterFn();
    } catch (error) {
      console.error(`FSM: 状态转换出错 (${from} → ${to}):`, error);
      // 回滚
      this._state = from;
      this._history.pop();
    } finally {
      this._transitioning = false;
    }

    return this._state === to;
  }

  // 检查某事件是否可以在当前状态触发
  can(event: E): boolean {
    const transition = this._config.transitions[event];
    if (!transition) return false;
    const validFrom = Array.isArray(transition.from)
      ? transition.from.includes(this._state)
      : transition.from === this._state;
    if (!validFrom) return false;
    if (transition.guard && !transition.guard()) return false;
    return true;
  }

  // 检查当前是否处于某个状态
  is(state: S): boolean {
    return this._state === state;
  }

  // 强制设置状态（调试用，跳过生命周期）
  _forceState(state: S): void {
    this._state = state;
    this._history.push(state);
  }

  // 重置到初始状态
  reset(): void {
    this._state = this._config.initial;
    this._history = [this._config.initial];
    this._transitioning = false;
  }
}

// ===== 游戏主流程状态机定义 =====

export type GameFlowState =
  | 'boot'         // 启动加载
  | 'title'        // 标题画面
  | 'lobby'        // 主大厅
  | 'map'          // 章节地图
  | 'team'         // 编队
  | 'battle'       // 战斗中
  | 'result'       // 战斗结算
  | 'dialogue'     // 剧情对话
  | 'character'    // 角色详情
  | 'inventory'    // 背包
  | 'gacha'        // 抽卡
  | 'shop'         // 商店
  | 'settings';    // 设置

export type GameFlowEvent =
  | 'boot_complete'
  | 'start_game'
  | 'continue_game'
  | 'go_lobby'
  | 'go_map'
  | 'go_team'
  | 'go_battle'
  | 'battle_end'
  | 'go_dialogue'
  | 'dialogue_end'
  | 'go_character'
  | 'go_inventory'
  | 'go_gacha'
  | 'go_shop'
  | 'go_settings'
  | 'back'
  | 'go_title';

export function createGameFlowFSM(): FSM<GameFlowState, GameFlowEvent> {
  return new FSM<GameFlowState, GameFlowEvent>({
    initial: 'boot',
    transitions: {
      boot_complete: { from: 'boot', to: 'title' },
      start_game: { from: 'title', to: 'lobby' },
      continue_game: { from: 'title', to: 'lobby' },
      go_lobby: { from: ['map', 'team', 'result', 'dialogue', 'character', 'inventory', 'gacha', 'shop', 'settings'], to: 'lobby' },
      go_map: { from: 'lobby', to: 'map' },
      go_team: { from: ['lobby', 'map'], to: 'team' },
      go_battle: { from: ['map', 'team'], to: 'battle' },
      battle_end: { from: 'battle', to: 'result' },
      go_dialogue: { from: ['lobby', 'map', 'battle', 'result'], to: 'dialogue' },
      dialogue_end: { from: 'dialogue', to: 'lobby' },
      go_character: { from: ['lobby', 'team'], to: 'character' },
      go_inventory: { from: 'lobby', to: 'inventory' },
      go_gacha: { from: 'lobby', to: 'gacha' },
      go_shop: { from: 'lobby', to: 'shop' },
      go_settings: { from: ['lobby', 'title'], to: 'settings' },
      back: { from: ['map', 'team', 'character', 'inventory', 'gacha', 'shop', 'settings', 'result'], to: 'lobby' },
      go_title: { from: ['lobby', 'settings'], to: 'title' },
    },
  });
}

// ===== 战斗流程状态机定义 =====

export type BattleFlowState =
  | 'init'            // 初始化
  | 'round_start'     // 回合开始
  | 'turn_start'      // 单位回合开始
  | 'player_input'    // 等待玩家输入
  | 'enemy_ai'        // 敌人 AI 决策
  | 'execute_action'  // 执行行动
  | 'animate'         // 播放动画
  | 'turn_end'        // 单位回合结束
  | 'round_end'       // 回合结束
  | 'victory'         // 胜利
  | 'defeat';         // 失败

export type BattleFlowEvent =
  | 'start'
  | 'next_turn'
  | 'player_ready'
  | 'ai_ready'
  | 'action_ready'
  | 'animate_done'
  | 'turn_done'
  | 'round_done'
  | 'win'
  | 'lose'
  | 'all_turns_done';

export function createBattleFlowFSM(): FSM<BattleFlowState, BattleFlowEvent> {
  return new FSM<BattleFlowState, BattleFlowEvent>({
    initial: 'init',
    transitions: {
      start: { from: 'init', to: 'round_start' },
      next_turn: { from: ['round_start', 'turn_end'], to: 'turn_start' },
      player_ready: { from: 'turn_start', to: 'player_input' },
      ai_ready: { from: 'turn_start', to: 'enemy_ai' },
      action_ready: { from: ['player_input', 'enemy_ai'], to: 'execute_action' },
      animate_done: { from: 'animate', to: 'turn_end' },
      turn_done: { from: 'turn_end', to: 'turn_start' },
      round_done: { from: 'turn_end', to: 'round_end' },
      all_turns_done: { from: 'round_end', to: 'round_start' },
      win: { from: ['turn_end', 'animate'], to: 'victory' },
      lose: { from: ['turn_end', 'animate'], to: 'defeat' },
    },
  });
}
