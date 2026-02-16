// ADV 式对话引擎 — 剧情脚本解析 + 对话框控制
import { eventBus } from '../core/EventBus';
import { AudioManager } from '../core/AudioManager';

// ===== 剧情脚本数据结构 =====

export interface DialogueLine {
  speaker?: string;           // 说话人名称（留空则为旁白）
  speakerIcon?: string;       // 说话人头像 emoji
  text: string;               // 对话文本
  expression?: string;        // 表情（预留）
  voiceId?: string;           // 语音 ID（预留）
  speed?: number;             // 打字速度（ms/字，默认 40）
  wait?: number;              // 说完后额外等待时间 ms
}

export interface DialogueChoice {
  text: string;
  nextLabel?: string;         // 跳转到的标签
  effect?: () => void;        // 选择后的副作用
}

export interface DialogueCommand {
  type: 'dialogue';
  line: DialogueLine;
}

export interface ChoiceCommand {
  type: 'choice';
  prompt?: string;
  choices: DialogueChoice[];
}

export interface LabelCommand {
  type: 'label';
  name: string;
}

export interface WaitCommand {
  type: 'wait';
  ms: number;
}

export interface SetBgCommand {
  type: 'set_bg';
  bg: string;
}

export interface PlayBgmCommand {
  type: 'play_bgm';
  bgmId: string;
}

export type ScriptCommand = DialogueCommand | ChoiceCommand | LabelCommand | WaitCommand | SetBgCommand | PlayBgmCommand;

export type DialogueScript = ScriptCommand[];

// ===== 对话引擎 =====

export class DialogueEngine {
  private script: DialogueScript = [];
  private cursor = 0;
  private isRunning = false;
  private waitingForInput = false;
  private waitingForChoice = false;

  // DOM 元素
  private overlay!: HTMLElement;

  // 完成回调
  private onComplete: (() => void) | null = null;

  // 打字机状态
  private typewriterTimer: number | null = null;
  private currentFullText = '';
  private currentDisplayText = '';
  private charIndex = 0;

  constructor() {
    this.createOverlay();
  }

  private createOverlay(): void {
    this.overlay = document.createElement('div');
    this.overlay.className = 'dialogue-overlay';
    this.overlay.innerHTML = `
      <div class="dialogue-bg" id="dialogue-bg"></div>
      <div class="dialogue-box" id="dialogue-box">
        <div class="dialogue-speaker" id="dialogue-speaker"></div>
        <div class="dialogue-text" id="dialogue-text"></div>
        <div class="dialogue-indicator" id="dialogue-indicator">▼</div>
      </div>
      <div class="dialogue-choices" id="dialogue-choices"></div>
    `;
    this.overlay.style.display = 'none';
  }

  // 开始播放脚本
  async play(script: DialogueScript, onComplete?: () => void): Promise<void> {
    this.script = script;
    this.cursor = 0;
    this.isRunning = true;
    this.onComplete = onComplete || null;

    document.getElementById('ui-layer')!.appendChild(this.overlay);
    this.overlay.style.display = '';

    // 点击推进对话
    this.overlay.onclick = () => this.advance();

    await this.processNext();
  }

  // 推进对话
  private advance(): void {
    if (!this.isRunning) return;

    // 如果正在打字，立即显示全文
    if (this.typewriterTimer !== null) {
      this.finishTypewriter();
      return;
    }

    if (this.waitingForChoice) return; // 等待选择时不能跳过

    if (this.waitingForInput) {
      this.waitingForInput = false;
      this.processNext();
    }
  }

  // 处理下一条命令
  private async processNext(): Promise<void> {
    if (this.cursor >= this.script.length) {
      this.finish();
      return;
    }

    const cmd = this.script[this.cursor];
    this.cursor++;

    switch (cmd.type) {
      case 'dialogue':
        await this.showDialogue(cmd.line);
        break;
      case 'choice':
        await this.showChoices(cmd.prompt, cmd.choices);
        break;
      case 'label':
        // 标签本身无操作，直接处理下一条
        await this.processNext();
        break;
      case 'wait':
        await this.delay(cmd.ms);
        await this.processNext();
        break;
      case 'set_bg':
        this.setBg(cmd.bg);
        await this.processNext();
        break;
      case 'play_bgm':
        AudioManager.getInstance().playBgm(cmd.bgmId as any);
        await this.processNext();
        break;
    }
  }

  // 显示一行对话
  private async showDialogue(line: DialogueLine): Promise<void> {
    const speakerEl = document.getElementById('dialogue-speaker')!;
    const textEl = document.getElementById('dialogue-text')!;
    const indicatorEl = document.getElementById('dialogue-indicator')!;

    // 设置说话人
    if (line.speaker) {
      speakerEl.style.display = '';
      speakerEl.textContent = `${line.speakerIcon || ''} ${line.speaker}`;
    } else {
      speakerEl.style.display = 'none';
    }

    // 打字机效果
    indicatorEl.style.opacity = '0';
    this.currentFullText = line.text;
    this.currentDisplayText = '';
    this.charIndex = 0;
    textEl.textContent = '';

    const speed = line.speed || 40;

    await new Promise<void>((resolve) => {
      this.typewriterTimer = window.setInterval(() => {
        if (this.charIndex < this.currentFullText.length) {
          this.currentDisplayText += this.currentFullText[this.charIndex];
          textEl.textContent = this.currentDisplayText;
          this.charIndex++;
        } else {
          this.finishTypewriter();
          resolve();
        }
      }, speed);
    });

    // 显示继续提示
    indicatorEl.style.opacity = '1';

    // 可选额外等待
    if (line.wait) {
      await this.delay(line.wait);
    }

    // 等待玩家点击
    this.waitingForInput = true;
  }

  private finishTypewriter(): void {
    if (this.typewriterTimer !== null) {
      clearInterval(this.typewriterTimer);
      this.typewriterTimer = null;
    }
    const textEl = document.getElementById('dialogue-text');
    if (textEl) {
      textEl.textContent = this.currentFullText;
    }
    const indicatorEl = document.getElementById('dialogue-indicator');
    if (indicatorEl) {
      indicatorEl.style.opacity = '1';
    }
  }

  // 显示选项
  private async showChoices(prompt: string | undefined, choices: DialogueChoice[]): Promise<void> {
    this.waitingForChoice = true;
    const choicesEl = document.getElementById('dialogue-choices')!;
    const textEl = document.getElementById('dialogue-text')!;
    const indicatorEl = document.getElementById('dialogue-indicator')!;

    indicatorEl.style.opacity = '0';
    if (prompt) {
      textEl.textContent = prompt;
    }

    choicesEl.innerHTML = '';
    choicesEl.style.display = 'flex';

    for (let i = 0; i < choices.length; i++) {
      const btn = document.createElement('button');
      btn.className = 'dialogue-choice-btn';
      btn.textContent = choices[i].text;
      btn.onclick = (e) => {
        e.stopPropagation();
        const choice = choices[i];
        if (choice.effect) choice.effect();
        if (choice.nextLabel) this.jumpToLabel(choice.nextLabel);
        choicesEl.style.display = 'none';
        this.waitingForChoice = false;
        this.processNext();
      };
      choicesEl.appendChild(btn);
    }
  }

  // 跳转到标签
  private jumpToLabel(name: string): void {
    for (let i = 0; i < this.script.length; i++) {
      if (this.script[i].type === 'label' && (this.script[i] as LabelCommand).name === name) {
        this.cursor = i + 1;
        return;
      }
    }
    console.warn(`[DialogueEngine] 标签 "${name}" 未找到`);
  }

  // 设置背景
  private setBg(bg: string): void {
    const bgEl = document.getElementById('dialogue-bg');
    if (bgEl) {
      bgEl.style.backgroundImage = bg ? `url(${bg})` : '';
    }
  }

  // 结束对话
  private finish(): void {
    this.isRunning = false;
    this.overlay.style.display = 'none';
    this.overlay.remove();
    if (this.onComplete) this.onComplete();
  }

  // 销毁
  destroy(): void {
    this.finishTypewriter();
    this.isRunning = false;
    this.overlay.remove();
  }

  private delay(ms: number): Promise<void> {
    return new Promise(r => setTimeout(r, ms));
  }
}
