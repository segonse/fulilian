// 音频管理器 — BGM + SE
// 优先使用 Howler.js 加载 mp3，文件缺失时自动回退到 Web Audio API 合成音效
import { Howl, Howler } from "howler";

// 音效 ID 枚举
export type SoundEffectId =
  | "attack_physical"
  | "attack_magical"
  | "skill_cast"
  | "heal"
  | "buff"
  | "debuff"
  | "critical"
  | "death"
  | "defend"
  | "victory"
  | "defeat"
  | "ui_click"
  | "ui_cancel"
  | "ui_confirm"
  | "ultimate";

export type BgmId = "title" | "battle" | "boss" | "victory" | "intermission";

// 音频文件配置（路径基于 public/audio/）
const BGM_CONFIG: Record<
  BgmId,
  { src: string; volume: number; loop: boolean }
> = {
  title: { src: "/audio/bgm/title.mp3", volume: 0.4, loop: true },
  battle: { src: "/audio/bgm/battle.mp3", volume: 0.35, loop: true },
  boss: { src: "/audio/bgm/boss.mp3", volume: 0.4, loop: true },
  victory: { src: "/audio/bgm/victory.mp3", volume: 0.5, loop: false },
  intermission: {
    src: "/audio/bgm/intermission.mp3",
    volume: 0.35,
    loop: true,
  },
};

const SE_CONFIG: Record<SoundEffectId, { src: string; volume: number }> = {
  attack_physical: { src: "/audio/se/attack_physical.mp3", volume: 0.5 },
  attack_magical: { src: "/audio/se/attack_magical.mp3", volume: 0.5 },
  skill_cast: { src: "/audio/se/skill_cast.mp3", volume: 0.45 },
  heal: { src: "/audio/se/heal.mp3", volume: 0.5 },
  buff: { src: "/audio/se/buff.mp3", volume: 0.4 },
  debuff: { src: "/audio/se/debuff.mp3", volume: 0.4 },
  critical: { src: "/audio/se/critical.mp3", volume: 0.6 },
  death: { src: "/audio/se/death.mp3", volume: 0.5 },
  defend: { src: "/audio/se/defend.mp3", volume: 0.4 },
  victory: { src: "/audio/se/victory.mp3", volume: 0.6 },
  defeat: { src: "/audio/se/defeat.mp3", volume: 0.5 },
  ui_click: { src: "/audio/se/ui_click.mp3", volume: 0.3 },
  ui_cancel: { src: "/audio/se/ui_cancel.mp3", volume: 0.3 },
  ui_confirm: { src: "/audio/se/ui_confirm.mp3", volume: 0.35 },
  ultimate: { src: "/audio/se/ultimate.mp3", volume: 0.6 },
};

// ===== Web Audio API 合成音效引擎 =====

class SynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmNodes: OscillatorNode[] = [];
  private bgmGain: GainNode | null = null;
  private bgmInterval: ReturnType<typeof setInterval> | null = null;

  private getCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    return this.ctx;
  }

  private getGain(): GainNode {
    this.getCtx();
    return this.masterGain!;
  }

  setVolume(v: number): void {
    if (this.masterGain) this.masterGain.gain.value = v;
  }

  // 播放合成音效
  playSe(id: SoundEffectId, volume: number): void {
    const ctx = this.getCtx();
    const t = ctx.currentTime;

    switch (id) {
      case "attack_physical":
        this._playNoise(t, 0.08, 800, volume * 0.5);
        this._playTone(t, 0.05, 150, "square", volume * 0.3);
        break;
      case "attack_magical":
        this._playSweep(t, 400, 800, 0.15, "sine", volume * 0.4);
        this._playSweep(t + 0.02, 600, 1200, 0.12, "sine", volume * 0.2);
        break;
      case "skill_cast":
        this._playSweep(t, 300, 900, 0.25, "sine", volume * 0.3);
        this._playSweep(t + 0.05, 450, 1100, 0.2, "triangle", volume * 0.2);
        break;
      case "heal":
        this._playNote(t, 523, 0.12, "sine", volume * 0.3); // C5
        this._playNote(t + 0.1, 659, 0.12, "sine", volume * 0.3); // E5
        this._playNote(t + 0.2, 784, 0.2, "sine", volume * 0.3); // G5
        break;
      case "buff":
        this._playSweep(t, 400, 800, 0.15, "triangle", volume * 0.3);
        this._playNote(t + 0.1, 880, 0.1, "sine", volume * 0.2);
        break;
      case "debuff":
        this._playSweep(t, 600, 200, 0.2, "sawtooth", volume * 0.2);
        break;
      case "critical":
        this._playNoise(t, 0.06, 1200, volume * 0.6);
        this._playTone(t, 0.03, 200, "square", volume * 0.4);
        this._playSweep(t + 0.03, 800, 1600, 0.1, "sine", volume * 0.3);
        break;
      case "death":
        this._playSweep(t, 400, 80, 0.5, "sawtooth", volume * 0.3);
        this._playNoise(t, 0.15, 400, volume * 0.2);
        break;
      case "defend":
        this._playTone(t, 0.04, 600, "square", volume * 0.3);
        this._playTone(t + 0.05, 0.06, 800, "square", volume * 0.2);
        break;
      case "victory":
        this._playNote(t, 523, 0.15, "triangle", volume * 0.3);
        this._playNote(t + 0.15, 659, 0.15, "triangle", volume * 0.3);
        this._playNote(t + 0.3, 784, 0.15, "triangle", volume * 0.3);
        this._playNote(t + 0.45, 1047, 0.3, "triangle", volume * 0.4);
        break;
      case "defeat":
        this._playNote(t, 392, 0.2, "sine", volume * 0.3);
        this._playNote(t + 0.2, 330, 0.2, "sine", volume * 0.3);
        this._playNote(t + 0.4, 262, 0.4, "sine", volume * 0.3);
        break;
      case "ui_click":
        this._playTone(t, 0.03, 1000, "sine", volume * 0.2);
        break;
      case "ui_cancel":
        this._playSweep(t, 600, 300, 0.08, "sine", volume * 0.2);
        break;
      case "ui_confirm":
        this._playSweep(t, 500, 900, 0.08, "sine", volume * 0.25);
        break;
      case "ultimate":
        this._playSweep(t, 200, 1200, 0.4, "sawtooth", volume * 0.3);
        this._playSweep(t + 0.1, 300, 1500, 0.35, "sine", volume * 0.2);
        this._playNoise(t + 0.2, 0.15, 600, volume * 0.3);
        break;
    }
  }

  // 播放合成 BGM
  playBgm(id: BgmId, volume: number): void {
    this.stopBgm();
    const ctx = this.getCtx();

    this.bgmGain = ctx.createGain();
    this.bgmGain.gain.value = 0;
    this.bgmGain.connect(this.getGain());

    // 根据 BGM ID 选择不同的音乐模式
    const patterns = BGM_PATTERNS[id];
    let step = 0;
    const bpm = patterns.bpm;
    const stepDuration = 60 / bpm;

    const playStep = () => {
      if (!this.bgmGain) return;
      const t = ctx.currentTime;
      const note = patterns.melody[step % patterns.melody.length];
      const bass = patterns.bass[step % patterns.bass.length];

      if (note > 0) {
        this._playBgmNote(
          t,
          note,
          stepDuration * 0.8,
          "triangle",
          volume * 0.15,
        );
      }
      if (bass > 0) {
        this._playBgmNote(t, bass, stepDuration * 0.9, "sine", volume * 0.1);
      }

      step++;
    };

    // 淡入
    this.bgmGain.gain.setValueAtTime(0, ctx.currentTime);
    this.bgmGain.gain.linearRampToValueAtTime(1, ctx.currentTime + 1);

    playStep();
    this.bgmInterval = setInterval(playStep, stepDuration * 1000);
  }

  stopBgm(): void {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
    this.bgmNodes.forEach((n) => {
      try {
        n.stop();
      } catch (_) {
        /* 忽略 */
      }
    });
    this.bgmNodes = [];
    if (this.bgmGain) {
      this.bgmGain.disconnect();
      this.bgmGain = null;
    }
  }

  setBgmVolume(v: number): void {
    if (this.bgmGain) this.bgmGain.gain.value = v;
  }

  // ===== 内部合成方法 =====

  private _playTone(
    t: number,
    dur: number,
    freq: number,
    type: OscillatorType,
    vol: number,
  ): void {
    const ctx = this.getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.getGain());
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  private _playNote(
    t: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
  ): void {
    const ctx = this.getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.setValueAtTime(vol, t + dur * 0.7);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.getGain());
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  private _playSweep(
    t: number,
    freqStart: number,
    freqEnd: number,
    dur: number,
    type: OscillatorType,
    vol: number,
  ): void {
    const ctx = this.getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.linearRampToValueAtTime(freqEnd, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.getGain());
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  private _playNoise(
    t: number,
    dur: number,
    filterFreq: number,
    vol: number,
  ): void {
    const ctx = this.getCtx();
    const bufferSize = ctx.sampleRate * dur;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.getGain());
    source.start(t);
    source.stop(t + dur + 0.01);
  }

  private _playBgmNote(
    t: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
  ): void {
    const ctx = this.getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.setValueAtTime(vol * 0.8, t + dur * 0.5);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    if (this.bgmGain) {
      gain.connect(this.bgmGain);
    } else {
      gain.connect(this.getGain());
    }
    osc.start(t);
    osc.stop(t + dur + 0.01);
    this.bgmNodes.push(osc);
    // 清理已停止的节点
    setTimeout(
      () => {
        const idx = this.bgmNodes.indexOf(osc);
        if (idx >= 0) this.bgmNodes.splice(idx, 1);
      },
      (dur + 0.1) * 1000,
    );
  }

  destroy(): void {
    this.stopBgm();
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }
}

// ===== BGM 旋律模式定义 =====
// 使用频率值，0 表示休止符

const BGM_PATTERNS: Record<
  BgmId,
  { bpm: number; melody: number[]; bass: number[] }
> = {
  title: {
    bpm: 90,
    melody: [
      523, 0, 659, 0, 784, 0, 659, 0, 523, 0, 784, 0, 659, 0, 523, 0, 440, 0,
      523, 0, 659, 0, 523, 0, 440, 0, 523, 0, 392, 0, 0, 0,
    ],
    bass: [
      262, 0, 0, 262, 330, 0, 0, 330, 262, 0, 0, 262, 330, 0, 0, 330, 220, 0, 0,
      220, 262, 0, 0, 262, 220, 0, 0, 220, 196, 0, 0, 0,
    ],
  },
  battle: {
    bpm: 140,
    melody: [
      330, 330, 0, 392, 440, 0, 392, 0, 330, 330, 0, 494, 440, 0, 392, 0, 523,
      0, 494, 0, 440, 0, 392, 0, 330, 0, 392, 0, 440, 392, 330, 0,
    ],
    bass: [
      165, 0, 165, 0, 220, 0, 220, 0, 165, 0, 165, 0, 247, 0, 220, 0, 262, 0,
      247, 0, 220, 0, 196, 0, 165, 0, 196, 0, 220, 196, 165, 0,
    ],
  },
  boss: {
    bpm: 155,
    melody: [
      330, 0, 392, 330, 0, 440, 392, 0, 494, 0, 440, 494, 0, 523, 0, 494, 440,
      0, 392, 440, 330, 0, 392, 0, 330, 0, 311, 0, 294, 0, 330, 0,
    ],
    bass: [
      165, 165, 0, 165, 220, 0, 220, 0, 247, 247, 0, 247, 262, 0, 262, 0, 220,
      220, 0, 220, 165, 0, 196, 0, 165, 0, 156, 0, 147, 0, 165, 0,
    ],
  },
  victory: {
    bpm: 120,
    melody: [
      523, 0, 659, 0, 784, 0, 1047, 0, 784, 0, 1047, 0, 0, 0, 0, 0, 880, 0, 784,
      0, 659, 0, 784, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
    bass: [
      262, 0, 330, 0, 392, 0, 523, 0, 392, 0, 523, 0, 0, 0, 0, 0, 440, 0, 392,
      0, 330, 0, 392, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ],
  },
  intermission: {
    bpm: 80,
    melody: [
      523, 0, 0, 440, 0, 0, 392, 0, 0, 440, 0, 0, 523, 0, 0, 0, 494, 0, 0, 440,
      0, 0, 392, 0, 0, 349, 0, 0, 392, 0, 0, 0,
    ],
    bass: [
      262, 0, 0, 0, 220, 0, 0, 0, 196, 0, 0, 0, 262, 0, 0, 0, 247, 0, 0, 0, 220,
      0, 0, 0, 196, 0, 0, 0, 196, 0, 0, 0,
    ],
  },
};

// ===== AudioManager 主类 =====

export class AudioManager {
  private static instance: AudioManager;

  private bgmCache: Map<string, Howl> = new Map();
  private seCache: Map<string, Howl> = new Map();
  private currentBgm: Howl | null = null;
  private currentBgmId: string | null = null;

  // 合成音效引擎（文件缺失时回退）
  private synth = new SynthEngine();
  private synthBgmActive = false;

  // 全局音量
  private _masterVolume = 1.0;
  private _bgmVolume = 0.7;
  private _seVolume = 0.8;
  private _muted = false;

  // 音频文件是否存在（避免 404 报错）
  private missingFiles: Set<string> = new Set();
  // 已确认可用的文件
  private validFiles: Set<string> = new Set();

  // 是否已解锁（用户交互后才能播放音频）
  private _unlocked = false;
  private _pendingBgmId: BgmId | null = null;

  private constructor() {
    // 监听首次用户交互以解锁音频
    const unlock = () => {
      if (this._unlocked) return;
      this._unlocked = true;
      // 恢复可能被暂停的 AudioContext
      try {
        (this.synth as any).ctx?.resume();
      } catch (_) {
        /* 忽略 */
      }
      // 重试被阻止的 BGM
      if (this._pendingBgmId) {
        const id = this._pendingBgmId;
        this._pendingBgmId = null;
        this.currentBgmId = null; // 重置以允许重新播放
        this.playBgm(id);
      }
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
    };
    document.addEventListener("pointerdown", unlock, { once: false });
    document.addEventListener("keydown", unlock, { once: false });
  }

  static getInstance(): AudioManager {
    if (!AudioManager.instance) {
      AudioManager.instance = new AudioManager();
    }
    return AudioManager.instance;
  }

  // ===== BGM =====

  playBgm(id: BgmId, fadeInMs = 1000): void {
    if (this.currentBgmId === id) return;

    // 淡出当前 BGM
    this.stopBgm(fadeInMs);

    this.currentBgmId = id;

    // 浏览器自动播放策略：未交互前缓存 BGM ID，交互后自动播放
    if (!this._unlocked) {
      this._pendingBgmId = id;
      return;
    }

    const config = BGM_CONFIG[id];
    if (!config) return;

    // 如果文件已知缺失，直接用合成
    if (this.missingFiles.has(config.src)) {
      this._playSynthBgm(id);
      return;
    }

    // 如果文件已知可用，直接播放
    if (this.validFiles.has(config.src)) {
      this._playHowlBgm(id, config, fadeInMs);
      return;
    }

    // 首次加载：尝试 Howler，失败时回退合成
    const howl = new Howl({
      src: [config.src],
      volume: 0,
      loop: config.loop,
      onload: () => {
        this.validFiles.add(config.src);
        this.bgmCache.set(id, howl);
        // 确认当前仍要播放此 BGM
        if (this.currentBgmId === id) {
          this.currentBgm = howl;
          const targetVol =
            config.volume * this._bgmVolume * this._masterVolume;
          howl.play();
          howl.fade(0, this._muted ? 0 : targetVol, fadeInMs);
        }
      },
      onloaderror: () => {
        this.missingFiles.add(config.src);
        console.warn(
          `[AudioManager] BGM 文件缺失，使用合成音乐: ${config.src}`,
        );
        if (this.currentBgmId === id) {
          this._playSynthBgm(id);
        }
      },
    });
  }

  private _playHowlBgm(
    id: BgmId,
    config: (typeof BGM_CONFIG)[BgmId],
    fadeInMs: number,
  ): void {
    let howl = this.bgmCache.get(id);
    if (!howl) {
      howl = new Howl({
        src: [config.src],
        volume: 0,
        loop: config.loop,
      });
      this.bgmCache.set(id, howl);
    }
    this.currentBgm = howl;
    const targetVol = config.volume * this._bgmVolume * this._masterVolume;
    howl.volume(0);
    howl.play();
    howl.fade(0, this._muted ? 0 : targetVol, fadeInMs);
  }

  private _playSynthBgm(id: BgmId): void {
    const vol = this._muted ? 0 : this._bgmVolume * this._masterVolume;
    this.synth.playBgm(id, vol);
    this.synthBgmActive = true;
  }

  stopBgm(fadeOutMs = 800): void {
    if (this.currentBgm) {
      const bgm = this.currentBgm;
      bgm.fade(bgm.volume(), 0, fadeOutMs);
      setTimeout(() => {
        bgm.stop();
      }, fadeOutMs);
      this.currentBgm = null;
    }
    if (this.synthBgmActive) {
      this.synth.stopBgm();
      this.synthBgmActive = false;
    }
    this.currentBgmId = null;
  }

  // ===== SE =====

  playSe(id: SoundEffectId): void {
    if (this._muted) return;

    const config = SE_CONFIG[id];
    if (!config) return;

    // 如果文件已知缺失，直接用合成
    if (this.missingFiles.has(config.src)) {
      this.synth.playSe(
        id,
        config.volume * this._seVolume * this._masterVolume,
      );
      return;
    }

    // 如果文件已知可用，直接播放
    if (this.validFiles.has(config.src)) {
      const howl = this.seCache.get(id);
      if (howl) {
        howl.volume(config.volume * this._seVolume * this._masterVolume);
        howl.play();
      }
      return;
    }

    // 首次加载：尝试 Howler，失败时回退合成
    const howl = new Howl({
      src: [config.src],
      volume: config.volume * this._seVolume * this._masterVolume,
      onload: () => {
        this.validFiles.add(config.src);
        this.seCache.set(id, howl);
        howl.play();
      },
      onloaderror: () => {
        this.missingFiles.add(config.src);
        // 回退到合成音效
        this.synth.playSe(
          id,
          config.volume * this._seVolume * this._masterVolume,
        );
      },
    });
  }

  // ===== 音量控制 =====

  get masterVolume(): number {
    return this._masterVolume;
  }
  set masterVolume(v: number) {
    this._masterVolume = Math.max(0, Math.min(1, v));
    Howler.volume(this._masterVolume);
    this.synth.setVolume(this._masterVolume);
    this._updateBgmVolume();
  }

  get bgmVolume(): number {
    return this._bgmVolume;
  }
  set bgmVolume(v: number) {
    this._bgmVolume = Math.max(0, Math.min(1, v));
    this._updateBgmVolume();
  }

  get seVolume(): number {
    return this._seVolume;
  }
  set seVolume(v: number) {
    this._seVolume = Math.max(0, Math.min(1, v));
  }

  get muted(): boolean {
    return this._muted;
  }
  set muted(v: boolean) {
    this._muted = v;
    Howler.mute(v);
    if (this.synthBgmActive) {
      this.synth.setBgmVolume(v ? 0 : this._bgmVolume * this._masterVolume);
    }
  }

  toggleMute(): void {
    this.muted = !this._muted;
  }

  private _updateBgmVolume(): void {
    if (this.currentBgm && this.currentBgmId) {
      const config = BGM_CONFIG[this.currentBgmId as BgmId];
      if (config) {
        this.currentBgm.volume(
          config.volume * this._bgmVolume * this._masterVolume,
        );
      }
    }
    if (this.synthBgmActive) {
      this.synth.setBgmVolume(
        this._muted ? 0 : this._bgmVolume * this._masterVolume,
      );
    }
  }

  // ===== 清理 =====

  destroy(): void {
    this.stopBgm(0);
    for (const h of this.bgmCache.values()) h.unload();
    for (const h of this.seCache.values()) h.unload();
    this.bgmCache.clear();
    this.seCache.clear();
    this.synth.destroy();
  }
}
