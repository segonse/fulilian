// 对话画面 — ADV 风格对话框 + 角色立绘 + 打字机效果 + 选项分支
import { Container, Graphics, Text, Sprite } from "pixi.js";
import gsap from "gsap";
import type { GameScene } from "../core/SceneManager";
import { GameApp } from "../core/GameApp";
import { DataManager } from "../data/DataManager";
import { Theme } from "../ui/theme/Theme";
import type {
  DialogueScript,
  DialogueLine,
  DialogueChoice,
} from "../data/types.new";

// 对话完成后的回调类型
type DialogueCallback = () => void | Promise<void>;

export class DialogueScreen implements GameScene {
  name = "dialogue";
  container = new Container();

  // 层级
  private _bgLayer = new Container();
  private _portraitLayer = new Container();
  private _uiLayer = new Container();

  // 状态
  private _script: DialogueScript | null = null;
  private _lineIndex = 0;
  private _isTyping = false;
  private _typingTimerId: number | null = null;
  private _fullText = "";
  private _onComplete: DialogueCallback | null = null;

  // UI 引用
  private _dialogueBox: Container | null = null;
  private _nameText: Text | null = null;
  private _bodyText: Text | null = null;
  private _indicator: Text | null = null;

  // 立绘缓存
  private _leftPortrait: Sprite | null = null;
  private _rightPortrait: Sprite | null = null;

  async init(): Promise<void> {
    const { width: W, height: H } = GameApp.instance;

    this.container.addChild(this._bgLayer);
    this.container.addChild(this._portraitLayer);
    this.container.addChild(this._uiLayer);

    // 从全局临时变量获取对话配置
    const cfg = (GameApp.instance as any)._dialogueConfig as
      | {
          scriptId: string;
          onComplete?: DialogueCallback;
        }
      | undefined;

    if (!cfg) {
      console.error("未设置对话配置");
      return;
    }

    this._script = DataManager.getDialogue(cfg.scriptId) ?? null;
    this._onComplete = cfg.onComplete ?? null;
    this._lineIndex = 0;

    if (!this._script) {
      console.error(`对话脚本 ${cfg.scriptId} 不存在`);
      await this._finish();
      return;
    }

    // 绘制背景
    await this._drawBackground(W, H);

    // 构建对话框 UI
    this._buildDialogueBox(W, H);

    // 点击推进
    this.container.eventMode = "static";
    this.container.on("pointertap", () => this._advance());

    // 显示第一行
    this._showLine();
  }

  update(_delta: number): void {}

  destroy(): void {
    if (this._typingTimerId !== null) {
      clearInterval(this._typingTimerId);
      this._typingTimerId = null;
    }
    this._dialogueBox = null;
    this._nameText = null;
    this._bodyText = null;
    this._indicator = null;
    this._leftPortrait = null;
    this._rightPortrait = null;
    this._script = null;
    this.container.destroy({ children: true });
    this.container = new Container();
  }

  // ===== 背景 =====

  private async _drawBackground(W: number, H: number): Promise<void> {
    const bgId = this._script?.background ?? "forest";
    const tex = await GameApp.instance.assets.getBackgroundTextureAsync(
      bgId,
      W,
      H,
    );
    const sprite = new Sprite(tex);
    sprite.width = W;
    sprite.height = H;
    this._bgLayer.addChild(sprite);

    // 暗化
    const overlay = new Graphics();
    overlay.rect(0, 0, W, H);
    overlay.fill({ color: 0x000000, alpha: 0.3 });
    this._bgLayer.addChild(overlay);
  }

  // ===== 对话框 UI =====

  private _buildDialogueBox(W: number, H: number): void {
    const boxH = 150;
    const boxY = H - boxH;
    const box = new Container();

    // 半透明背景
    const bg = new Graphics();
    bg.rect(0, boxY, W, boxH);
    bg.fill({ color: 0x0a0a1e, alpha: 0.85 });
    bg.moveTo(0, boxY);
    bg.lineTo(W, boxY);
    bg.stroke({ color: Theme.colors.accent, width: 1, alpha: 0.3 });
    box.addChild(bg);

    // 说话者名字
    const nameBg = new Graphics();
    nameBg.roundRect(16, boxY - 18, 140, 28, 6);
    nameBg.fill({ color: Theme.colors.primary, alpha: 0.8 });
    box.addChild(nameBg);

    this._nameText = new Text({
      text: "",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 14,
        fill: 0xffffff,
        fontWeight: "bold",
      },
    });
    this._nameText.x = 24;
    this._nameText.y = boxY - 14;
    box.addChild(this._nameText);

    // 对话正文
    this._bodyText = new Text({
      text: "",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 15,
        fill: Theme.colors.text,
        wordWrap: true,
        wordWrapWidth: W - 48,
        lineHeight: 24,
      },
    });
    this._bodyText.x = 24;
    this._bodyText.y = boxY + 18;
    box.addChild(this._bodyText);

    // 继续指示器（▼ 闪烁）
    this._indicator = new Text({
      text: "▼",
      style: { fontSize: 12, fill: Theme.colors.accent },
    });
    this._indicator.anchor.set(1, 1);
    this._indicator.x = W - 20;
    this._indicator.y = H - 12;
    this._indicator.alpha = 0;
    box.addChild(this._indicator);

    gsap.to(this._indicator, {
      alpha: 1,
      duration: 0.5,
      yoyo: true,
      repeat: -1,
      ease: "sine.inOut",
    });

    this._dialogueBox = box;
    this._uiLayer.addChild(box);
  }

  // ===== 显示当前行 =====

  private async _showLine(): Promise<void> {
    if (!this._script || this._lineIndex >= this._script.lines.length) {
      await this._finish();
      return;
    }

    const line = this._script.lines[this._lineIndex];

    // 更新说话者名字
    if (this._nameText) {
      this._nameText.text = line.speaker || "旁白";
    }

    // 隐藏继续指示器
    if (this._indicator) this._indicator.visible = false;

    // 画面特效
    if (line.effect) {
      await this._playEffect(line.effect);
    }

    // 更新立绘
    await this._updatePortrait(line);

    // 打字机效果
    this._startTyping(line.text);
  }

  // ===== 打字机效果 =====

  private _startTyping(text: string): void {
    this._fullText = text;
    this._isTyping = true;

    if (this._bodyText) this._bodyText.text = "";

    let charIdx = 0;
    const speed = 30; // 每字符毫秒数

    if (this._typingTimerId !== null) {
      clearInterval(this._typingTimerId);
    }

    this._typingTimerId = window.setInterval(() => {
      if (!this._bodyText) return;

      charIdx++;
      this._bodyText.text = this._fullText.slice(0, charIdx);

      if (charIdx >= this._fullText.length) {
        this._finishTyping();
      }
    }, speed);
  }

  private _finishTyping(): void {
    if (this._typingTimerId !== null) {
      clearInterval(this._typingTimerId);
      this._typingTimerId = null;
    }

    this._isTyping = false;

    if (this._bodyText) {
      this._bodyText.text = this._fullText;
    }

    // 显示继续指示器（除非有选项）
    const line = this._script?.lines[this._lineIndex];
    if (line?.choices && line.choices.length > 0) {
      this._showChoices(line.choices);
    } else if (this._indicator) {
      this._indicator.visible = true;
    }
  }

  // ===== 推进对话 =====

  private _advance(): void {
    if (this._isTyping) {
      // 跳过打字机，直接显示全文
      this._finishTyping();
      return;
    }

    // 有选项时不自动推进
    const line = this._script?.lines[this._lineIndex];
    if (line?.choices && line.choices.length > 0) return;

    // 下一行
    this._lineIndex++;
    this._showLine();
  }

  // ===== 选项显示 =====

  private _showChoices(choices: DialogueChoice[]): void {
    const { width: W, height: H } = GameApp.instance;
    const choiceContainer = new Container();
    const boxY = H - 150;
    const startY = boxY - choices.length * 44 - 10;

    choices.forEach((choice, i) => {
      const btn = new Container();
      btn.y = startY + i * 44;

      const bg = new Graphics();
      bg.roundRect(W * 0.2, 0, W * 0.6, 36, 8);
      bg.fill({ color: Theme.colors.surface, alpha: 0.85 });
      bg.roundRect(W * 0.2, 0, W * 0.6, 36, 8);
      bg.stroke({ color: Theme.colors.accent, width: 1, alpha: 0.4 });
      btn.addChild(bg);

      const txt = new Text({
        text: choice.text,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 14,
          fill: Theme.colors.textPrimary,
        },
      });
      txt.anchor.set(0.5);
      txt.x = W / 2;
      txt.y = 18;
      btn.addChild(txt);

      // 入场动画
      btn.alpha = 0;
      btn.y += 10;
      gsap.to(btn, { alpha: 1, y: btn.y - 10, duration: 0.2, delay: i * 0.08 });

      btn.eventMode = "static";
      btn.cursor = "pointer";
      btn.on("pointerover", () => gsap.to(bg, { alpha: 1, duration: 0.1 }));
      btn.on("pointerout", () => gsap.to(bg, { alpha: 0.85, duration: 0.1 }));
      btn.on("pointertap", (e) => {
        e.stopPropagation();
        choiceContainer.destroy({ children: true });

        // 处理好感度变化
        if (choice.affinity) {
          // 后续接入 CharacterSystem
          console.log(
            `好感度变化: ${choice.affinity.charId} +${choice.affinity.amount}`,
          );
        }

        // 跳转或继续
        if (choice.nextDialogueId) {
          this._script = DataManager.getDialogue(choice.nextDialogueId) ?? null;
          this._lineIndex = 0;
        } else {
          this._lineIndex++;
        }
        this._showLine();
      });

      choiceContainer.addChild(btn);
    });

    this._uiLayer.addChild(choiceContainer);
  }

  // ===== 立绘更新 =====

  private async _updatePortrait(line: DialogueLine): Promise<void> {
    const { width: W, height: H } = GameApp.instance;

    if (!line.speakerId) return;

    const isLeft = line.speakerPosition === "left";
    const isRight = line.speakerPosition === "right";

    // 获取角色定义
    const charDef = DataManager.getCharacter(line.speakerId);
    // 敌方角色没有 charDef，尝试从敌人数据获取
    const isEnemy = !charDef;

    const visual = charDef?.visual ?? {
      primaryColor: 0x888888,
      secondaryColor: 0x444444,
      icon: "👤",
      width: 100,
      height: 130,
    };

    const tex = await GameApp.instance.assets.getCharacterTextureAsync(
      line.speakerId,
      visual,
      isEnemy,
    );

    const portraitH = H * 0.55;
    const scale = portraitH / tex.height;

    if (isLeft) {
      // 更新左侧立绘
      if (this._leftPortrait) {
        gsap.to(this._leftPortrait, {
          alpha: 0,
          duration: 0.15,
          onComplete: () => {
            this._leftPortrait?.destroy();
            this._leftPortrait = null;
          },
        });
      }

      const portrait = new Sprite(tex);
      portrait.scale.set(scale);
      portrait.anchor.set(0.5, 1);
      portrait.x = W * 0.2;
      portrait.y = H - 150;
      portrait.alpha = 0;
      this._portraitLayer.addChild(portrait);
      this._leftPortrait = portrait;

      gsap.to(portrait, { alpha: 1, duration: 0.2 });

      // 降低对面立绘亮度
      if (this._rightPortrait) {
        gsap.to(this._rightPortrait, { alpha: 0.4, duration: 0.15 });
      }
    } else if (isRight) {
      // 更新右侧立绘
      if (this._rightPortrait) {
        gsap.to(this._rightPortrait, {
          alpha: 0,
          duration: 0.15,
          onComplete: () => {
            this._rightPortrait?.destroy();
            this._rightPortrait = null;
          },
        });
      }

      const portrait = new Sprite(tex);
      portrait.scale.set(scale);
      portrait.anchor.set(0.5, 1);
      portrait.x = W * 0.8;
      portrait.y = H - 150;
      portrait.alpha = 0;
      this._portraitLayer.addChild(portrait);
      this._rightPortrait = portrait;

      gsap.to(portrait, { alpha: 1, duration: 0.2 });

      // 降低对面立绘亮度
      if (this._leftPortrait) {
        gsap.to(this._leftPortrait, { alpha: 0.4, duration: 0.15 });
      }
    }
  }

  // ===== 画面特效 =====

  private _playEffect(effect: string): Promise<void> {
    const { width: W, height: H } = GameApp.instance;

    return new Promise((resolve) => {
      switch (effect) {
        case "shake": {
          const orig = { x: this.container.x, y: this.container.y };
          gsap.to(this.container, {
            x: orig.x + 5,
            duration: 0.05,
            yoyo: true,
            repeat: 5,
            onComplete: () => {
              this.container.x = orig.x;
              this.container.y = orig.y;
              resolve();
            },
          });
          break;
        }
        case "flash": {
          const flash = new Graphics();
          flash.rect(0, 0, W, H);
          flash.fill({ color: 0xffffff, alpha: 0.7 });
          flash.alpha = 0;
          this._uiLayer.addChild(flash);
          gsap.to(flash, { alpha: 1, duration: 0.1 });
          gsap.to(flash, {
            alpha: 0,
            duration: 0.3,
            delay: 0.1,
            onComplete: () => {
              flash.destroy();
              resolve();
            },
          });
          break;
        }
        case "fadeIn": {
          const cover = new Graphics();
          cover.rect(0, 0, W, H);
          cover.fill({ color: 0x000000 });
          this._bgLayer.addChild(cover);
          gsap.to(cover, {
            alpha: 0,
            duration: 0.8,
            onComplete: () => {
              cover.destroy();
              resolve();
            },
          });
          break;
        }
        case "fadeOut": {
          const fadeOut = new Graphics();
          fadeOut.rect(0, 0, W, H);
          fadeOut.fill({ color: 0x000000 });
          fadeOut.alpha = 0;
          this._uiLayer.addChild(fadeOut);
          gsap.to(fadeOut, {
            alpha: 1,
            duration: 0.8,
            onComplete: () => resolve(),
          });
          break;
        }
        default:
          resolve();
      }
    });
  }

  // ===== 结束对话 =====

  private async _finish(): Promise<void> {
    if (this._onComplete) {
      await this._onComplete();
    } else {
      // 默认返回上一个场景
      await GameApp.instance.scenes.switchTo("lobby", {
        type: "fade",
        duration: 0.3,
      });
    }
  }
}
