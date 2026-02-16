// 音频管理器 — BGM + SE，基于 Howler.js
import { Howl, Howler } from 'howler';

// 音效 ID 枚举
export type SoundEffectId =
  | 'attack_physical' | 'attack_magical' | 'skill_cast'
  | 'heal' | 'buff' | 'debuff'
  | 'critical' | 'death' | 'defend'
  | 'victory' | 'defeat'
  | 'ui_click' | 'ui_cancel' | 'ui_confirm'
  | 'ultimate';

export type BgmId = 'title' | 'battle' | 'boss' | 'victory' | 'intermission';

// 音频文件配置（路径基于 public/audio/）
const BGM_CONFIG: Record<BgmId, { src: string; volume: number; loop: boolean }> = {
  title:        { src: '/audio/bgm/title.mp3',        volume: 0.4, loop: true },
  battle:       { src: '/audio/bgm/battle.mp3',       volume: 0.35, loop: true },
  boss:         { src: '/audio/bgm/boss.mp3',         volume: 0.4, loop: true },
  victory:      { src: '/audio/bgm/victory.mp3',      volume: 0.5, loop: false },
  intermission: { src: '/audio/bgm/intermission.mp3', volume: 0.35, loop: true },
};

const SE_CONFIG: Record<SoundEffectId, { src: string; volume: number }> = {
  attack_physical: { src: '/audio/se/attack_physical.mp3', volume: 0.5 },
  attack_magical:  { src: '/audio/se/attack_magical.mp3',  volume: 0.5 },
  skill_cast:      { src: '/audio/se/skill_cast.mp3',      volume: 0.45 },
  heal:            { src: '/audio/se/heal.mp3',             volume: 0.5 },
  buff:            { src: '/audio/se/buff.mp3',             volume: 0.4 },
  debuff:          { src: '/audio/se/debuff.mp3',           volume: 0.4 },
  critical:        { src: '/audio/se/critical.mp3',         volume: 0.6 },
  death:           { src: '/audio/se/death.mp3',            volume: 0.5 },
  defend:          { src: '/audio/se/defend.mp3',           volume: 0.4 },
  victory:         { src: '/audio/se/victory.mp3',          volume: 0.6 },
  defeat:          { src: '/audio/se/defeat.mp3',           volume: 0.5 },
  ui_click:        { src: '/audio/se/ui_click.mp3',         volume: 0.3 },
  ui_cancel:       { src: '/audio/se/ui_cancel.mp3',        volume: 0.3 },
  ui_confirm:      { src: '/audio/se/ui_confirm.mp3',       volume: 0.35 },
  ultimate:        { src: '/audio/se/ultimate.mp3',         volume: 0.6 },
};

export class AudioManager {
  private static instance: AudioManager;

  private bgmCache: Map<string, Howl> = new Map();
  private seCache: Map<string, Howl> = new Map();
  private currentBgm: Howl | null = null;
  private currentBgmId: string | null = null;

  // 全局音量
  private _masterVolume = 1.0;
  private _bgmVolume = 0.7;
  private _seVolume = 0.8;
  private _muted = false;

  // 音频文件是否存在（避免 404 报错）
  private missingFiles: Set<string> = new Set();

  private constructor() {}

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
    if (this.currentBgm) {
      const old = this.currentBgm;
      old.fade(old.volume(), 0, fadeInMs);
      setTimeout(() => { old.stop(); }, fadeInMs);
    }

    const config = BGM_CONFIG[id];
    if (!config || this.missingFiles.has(config.src)) {
      this.currentBgm = null;
      this.currentBgmId = null;
      return;
    }

    let howl = this.bgmCache.get(id);
    if (!howl) {
      howl = new Howl({
        src: [config.src],
        volume: 0,
        loop: config.loop,
        onloaderror: () => {
          this.missingFiles.add(config.src);
          console.warn(`[AudioManager] BGM 文件缺失: ${config.src}`);
        },
      });
      this.bgmCache.set(id, howl);
    }

    this.currentBgm = howl;
    this.currentBgmId = id;

    const targetVol = config.volume * this._bgmVolume * this._masterVolume;
    howl.volume(0);
    howl.play();
    howl.fade(0, this._muted ? 0 : targetVol, fadeInMs);
  }

  stopBgm(fadeOutMs = 800): void {
    if (this.currentBgm) {
      const bgm = this.currentBgm;
      bgm.fade(bgm.volume(), 0, fadeOutMs);
      setTimeout(() => { bgm.stop(); }, fadeOutMs);
      this.currentBgm = null;
      this.currentBgmId = null;
    }
  }

  // ===== SE =====

  playSe(id: SoundEffectId): void {
    const config = SE_CONFIG[id];
    if (!config || this.missingFiles.has(config.src)) return;

    let howl = this.seCache.get(id);
    if (!howl) {
      howl = new Howl({
        src: [config.src],
        volume: config.volume * this._seVolume * this._masterVolume,
        onloaderror: () => {
          this.missingFiles.add(config.src);
          // SE 缺失不打印警告，静默忽略
        },
      });
      this.seCache.set(id, howl);
    }

    if (this._muted) return;
    howl.volume(config.volume * this._seVolume * this._masterVolume);
    howl.play();
  }

  // ===== 音量控制 =====

  get masterVolume(): number { return this._masterVolume; }
  set masterVolume(v: number) {
    this._masterVolume = Math.max(0, Math.min(1, v));
    Howler.volume(this._masterVolume);
    this.updateBgmVolume();
  }

  get bgmVolume(): number { return this._bgmVolume; }
  set bgmVolume(v: number) {
    this._bgmVolume = Math.max(0, Math.min(1, v));
    this.updateBgmVolume();
  }

  get seVolume(): number { return this._seVolume; }
  set seVolume(v: number) {
    this._seVolume = Math.max(0, Math.min(1, v));
  }

  get muted(): boolean { return this._muted; }
  set muted(v: boolean) {
    this._muted = v;
    Howler.mute(v);
  }

  toggleMute(): void {
    this.muted = !this._muted;
  }

  private updateBgmVolume(): void {
    if (this.currentBgm && this.currentBgmId) {
      const config = BGM_CONFIG[this.currentBgmId as BgmId];
      if (config) {
        this.currentBgm.volume(config.volume * this._bgmVolume * this._masterVolume);
      }
    }
  }

  // ===== 清理 =====

  destroy(): void {
    this.stopBgm(0);
    for (const h of this.bgmCache.values()) h.unload();
    for (const h of this.seCache.values()) h.unload();
    this.bgmCache.clear();
    this.seCache.clear();
  }
}
