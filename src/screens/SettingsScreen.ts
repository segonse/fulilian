// 设置画面 — 音量控制、数据管理、游戏选项
import { Container, Graphics, Text } from "pixi.js";
import gsap from "gsap";
import type { GameScene } from "../core/SceneManager";
import { GameApp } from "../core/GameApp";
import { SaveManager } from "../core/SaveManager";
import { Theme } from "../ui/theme/Theme";

export class SettingsScreen implements GameScene {
  name = "settings";
  container = new Container();

  private _sliders: Map<
    string,
    { bar: Graphics; handle: Graphics; value: number }
  > = new Map();

  async init(): Promise<void> {
    const { width: W, height: H } = GameApp.instance;

    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, W, H);
    bg.fill({ color: Theme.colors.bg });
    this.container.addChild(bg);

    // 顶部栏
    const bar = new Graphics();
    bar.rect(0, 0, W, 44);
    bar.fill({ color: Theme.colors.surface, alpha: 0.85 });
    this.container.addChild(bar);

    const title = new Text({
      text: "设置",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 18,
        fill: Theme.colors.textPrimary,
      },
    });
    title.anchor.set(0.5, 0.5);
    title.x = W / 2;
    title.y = 22;
    this.container.addChild(title);

    // 返回按钮
    this._buildBackBtn();

    // 内容区域
    let y = 64;
    const contentX = 40;
    const sliderW = W - 120;

    // ===== 音频设置 =====
    this._addSectionTitle("音频设置", contentX, y);
    y += 36;

    const audio = GameApp.instance.audio;

    y = this._addSlider(
      "主音量",
      "masterVolume",
      contentX,
      y,
      sliderW,
      audio.masterVolume,
      (v) => {
        audio.masterVolume = v;
        this._saveAudioSettings();
      },
    );

    y = this._addSlider(
      "BGM 音量",
      "bgmVolume",
      contentX,
      y,
      sliderW,
      audio.bgmVolume,
      (v) => {
        audio.bgmVolume = v;
        this._saveAudioSettings();
      },
    );

    y = this._addSlider(
      "音效音量",
      "seVolume",
      contentX,
      y,
      sliderW,
      audio.seVolume,
      (v) => {
        audio.seVolume = v;
        this._saveAudioSettings();
      },
    );

    // 静音开关
    y = this._addToggleRow("静音", contentX, y, audio.muted, (v) => {
      audio.muted = v;
      this._saveAudioSettings();
    });

    y += 20;

    // ===== 数据管理 =====
    this._addSectionTitle("数据管理", contentX, y);
    y += 36;

    y = this._addButton("导出存档", contentX, y, Theme.colors.info, () => {
      const json = SaveManager.exportToJSON();
      if (json) {
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `fulilian_save_${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
      }
    });

    y = this._addButton("导入存档", contentX, y, Theme.colors.success, () => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json";
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        const text = await file.text();
        const ok = SaveManager.importFromJSON(text);
        if (ok) {
          console.log("存档导入成功");
          // 重新加载
          window.location.reload();
        } else {
          console.error("存档导入失败");
        }
      };
      input.click();
    });

    y = this._addButton("删除存档", contentX, y, Theme.colors.danger, () => {
      if (confirm("确定要删除所有存档数据吗？此操作不可撤销！")) {
        localStorage.clear();
        window.location.reload();
      }
    });

    y += 20;

    // ===== 游戏信息 =====
    this._addSectionTitle("游戏信息", contentX, y);
    y += 36;

    const info = new Text({
      text: "葬送的芙莉蓮 — RPG\nVersion 1.0.0\nPixiJS + GSAP + TypeScript",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 12,
        fill: Theme.colors.textDim,
        lineHeight: 20,
      },
    });
    info.x = contentX;
    info.y = y;
    this.container.addChild(info);
  }

  update(_delta: number): void {}

  destroy(): void {
    this._sliders.clear();
    this.container.destroy({ children: true });
    this.container = new Container();
  }

  // ===== 音量持久化 =====

  private _saveAudioSettings(): void {
    const save = SaveManager.data;
    if (!save) return;
    const audio = GameApp.instance.audio;
    (save as any).settings = {
      ...((save as any).settings ?? {}),
      masterVolume: audio.masterVolume,
      bgmVolume: audio.bgmVolume,
      seVolume: audio.seVolume,
      muted: audio.muted,
    };
    SaveManager.autoSave();
  }

  // ===== UI 构建辅助 =====

  private _addSectionTitle(text: string, x: number, y: number): void {
    const title = new Text({
      text,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 15,
        fill: Theme.colors.accent,
        fontWeight: "bold",
      },
    });
    title.x = x;
    title.y = y;
    this.container.addChild(title);

    const { width: W } = GameApp.instance;
    const line = new Graphics();
    line.moveTo(x, y + 22);
    line.lineTo(W - 40, y + 22);
    line.stroke({ color: Theme.colors.accent, width: 1, alpha: 0.2 });
    this.container.addChild(line);
  }

  private _addSlider(
    label: string,
    id: string,
    x: number,
    y: number,
    w: number,
    initialValue: number,
    onChange: (value: number) => void,
  ): number {
    // 标签
    const lbl = new Text({
      text: label,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 13,
        fill: Theme.colors.textPrimary,
      },
    });
    lbl.x = x;
    lbl.y = y;
    this.container.addChild(lbl);

    // 数值显示
    const valText = new Text({
      text: `${Math.round(initialValue * 100)}%`,
      style: {
        fontFamily: Theme.fonts.mono,
        fontSize: 12,
        fill: Theme.colors.textDim,
      },
    });
    valText.anchor.set(1, 0);
    valText.x = x + w;
    valText.y = y;
    this.container.addChild(valText);

    // 滑块轨道
    const trackY = y + 24;
    const trackH = 6;
    const track = new Graphics();
    track.roundRect(x, trackY, w, trackH, 3);
    track.fill({ color: Theme.colors.surface, alpha: 0.6 });
    this.container.addChild(track);

    // 填充条
    const fill = new Graphics();
    fill.roundRect(x, trackY, w * initialValue, trackH, 3);
    fill.fill({ color: Theme.colors.accent, alpha: 0.7 });
    this.container.addChild(fill);

    // 手柄
    const handle = new Graphics();
    handle.circle(0, 0, 8);
    handle.fill({ color: 0xffffff, alpha: 0.9 });
    handle.circle(0, 0, 8);
    handle.stroke({ color: Theme.colors.accent, width: 2, alpha: 0.6 });
    handle.x = x + w * initialValue;
    handle.y = trackY + trackH / 2;
    handle.eventMode = "static";
    handle.cursor = "pointer";
    this.container.addChild(handle);

    // 拖拽逻辑
    let dragging = false;
    handle.on("pointerdown", () => {
      dragging = true;
    });

    this.container.eventMode = "static";
    this.container.on("pointermove", (e) => {
      if (!dragging) return;
      const localX = e.global.x;
      const ratio = Math.max(0, Math.min(1, (localX - x) / w));
      handle.x = x + w * ratio;

      // 更新填充
      fill.clear();
      fill.roundRect(x, trackY, w * ratio, trackH, 3);
      fill.fill({ color: Theme.colors.accent, alpha: 0.7 });

      valText.text = `${Math.round(ratio * 100)}%`;
      onChange(ratio);
    });

    const stopDrag = () => {
      dragging = false;
    };
    this.container.on("pointerup", stopDrag);
    this.container.on("pointerupoutside", stopDrag);

    this._sliders.set(id, { bar: fill, handle, value: initialValue });

    return y + 44;
  }

  private _addToggleRow(
    label: string,
    x: number,
    y: number,
    initialValue: boolean,
    onChange: (value: boolean) => void,
  ): number {
    const lbl = new Text({
      text: label,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 13,
        fill: Theme.colors.textPrimary,
      },
    });
    lbl.x = x;
    lbl.y = y;
    this.container.addChild(lbl);

    // 开关
    const toggleW = 44;
    const toggleH = 22;
    const toggle = new Container();
    toggle.x = x + 200;
    toggle.y = y;

    const toggleBg = new Graphics();
    toggleBg.roundRect(0, 0, toggleW, toggleH, toggleH / 2);
    toggleBg.fill({
      color: initialValue ? Theme.colors.accent : Theme.colors.surface,
      alpha: 0.7,
    });
    toggle.addChild(toggleBg);

    const knob = new Graphics();
    knob.circle(0, 0, 8);
    knob.fill({ color: 0xffffff });
    knob.x = initialValue ? toggleW - 11 : 11;
    knob.y = toggleH / 2;
    toggle.addChild(knob);

    let state = initialValue;
    toggle.eventMode = "static";
    toggle.cursor = "pointer";
    toggle.on("pointertap", () => {
      state = !state;
      gsap.to(knob, { x: state ? toggleW - 11 : 11, duration: 0.15 });
      toggleBg.clear();
      toggleBg.roundRect(0, 0, toggleW, toggleH, toggleH / 2);
      toggleBg.fill({
        color: state ? Theme.colors.accent : Theme.colors.surface,
        alpha: 0.7,
      });
      onChange(state);
    });

    this.container.addChild(toggle);
    return y + 36;
  }

  private _addButton(
    label: string,
    x: number,
    y: number,
    color: number,
    onClick: () => void,
  ): number {
    const btn = new Container();
    btn.x = x;
    btn.y = y;

    const bg = new Graphics();
    bg.roundRect(0, 0, 160, 34, 8);
    bg.fill({ color, alpha: 0.7 });
    btn.addChild(bg);

    const txt = new Text({
      text: label,
      style: { fontFamily: Theme.fonts.body, fontSize: 13, fill: 0xffffff },
    });
    txt.anchor.set(0.5);
    txt.x = 80;
    txt.y = 17;
    btn.addChild(txt);

    btn.eventMode = "static";
    btn.cursor = "pointer";
    btn.on("pointerover", () => gsap.to(bg, { alpha: 1, duration: 0.1 }));
    btn.on("pointerout", () => gsap.to(bg, { alpha: 0.7, duration: 0.1 }));
    btn.on("pointertap", onClick);

    this.container.addChild(btn);
    return y + 44;
  }

  private _buildBackBtn(): void {
    const btn = new Container();
    btn.x = 16;
    btn.y = 8;

    const bg = new Graphics();
    bg.roundRect(0, 0, 60, 28, 6);
    bg.fill({ color: Theme.colors.surface, alpha: 0.6 });
    btn.addChild(bg);

    const txt = new Text({
      text: "← 返回",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 12,
        fill: Theme.colors.textDim,
      },
    });
    txt.x = 8;
    txt.y = 6;
    btn.addChild(txt);

    btn.eventMode = "static";
    btn.cursor = "pointer";
    btn.on("pointertap", async () => {
      await GameApp.instance.scenes.switchTo("lobby", {
        type: "fade",
        duration: 0.3,
      });
    });

    this.container.addChild(btn);
  }
}
