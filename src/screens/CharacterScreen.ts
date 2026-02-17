// 角色详情画面 — 属性、技能、觉醒、好感度
import { Container, Graphics, Text, Sprite } from "pixi.js";
import gsap from "gsap";
import type { GameScene } from "../core/SceneManager";
import { GameApp } from "../core/GameApp";
import {
  CharacterSystem,
  type FullCharacterInfo,
} from "../systems/CharacterSystem";
import { DataManager } from "../data/DataManager";
import { Theme, getRarityColor, getElementColor } from "../ui/theme/Theme";

export class CharacterScreen implements GameScene {
  name = "character";
  container = new Container();

  private _selectedIdx = 0;
  private _charList: FullCharacterInfo[] = [];
  private _detailContainer: Container | null = null;

  async init(): Promise<void> {
    const { width: W, height: H } = GameApp.instance;

    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, W, H);
    bg.fill({ color: Theme.colors.bg });
    this.container.addChild(bg);

    this._charList = CharacterSystem.getAllUnlockedCharacters();

    // 顶部栏
    this._buildTopBar(W);

    // 左侧角色列表
    await this._buildCharList(W, H);

    // 右侧详情面板
    await this._buildDetail(W, H);

    // 返回按钮
    this._buildBackBtn();
  }

  update(_delta: number): void {}

  destroy(): void {
    this._detailContainer = null;
    this.container.destroy({ children: true });
    this.container = new Container();
  }

  // ===== 顶部栏 =====

  private _buildTopBar(W: number): void {
    const bar = new Graphics();
    bar.rect(0, 0, W, 44);
    bar.fill({ color: Theme.colors.surface, alpha: 0.85 });
    this.container.addChild(bar);

    const title = new Text({
      text: "角色",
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
  }

  // ===== 左侧角色列表 =====

  private async _buildCharList(W: number, H: number): Promise<void> {
    const listW = 160;
    const listContainer = new Container();
    listContainer.y = 52;

    // 背景
    const listBg = new Graphics();
    listBg.rect(0, 0, listW, H - 52);
    listBg.fill({ color: Theme.colors.surface, alpha: 0.5 });
    listContainer.addChild(listBg);

    for (let i = 0; i < this._charList.length; i++) {
      const info = this._charList[i];
      const item = new Container();
      item.y = i * 60;

      const isSelected = i === this._selectedIdx;
      const itemBg = new Graphics();
      itemBg.rect(0, 0, listW, 56);
      itemBg.fill({
        color: isSelected ? Theme.colors.primary : Theme.colors.surface,
        alpha: isSelected ? 0.4 : 0.2,
      });
      if (isSelected) {
        itemBg.moveTo(0, 0);
        itemBg.lineTo(0, 56);
        itemBg.stroke({ color: Theme.colors.accent, width: 3 });
      }
      item.addChild(itemBg);

      // 角色图像
      const tex = await GameApp.instance.assets.getCharacterTextureAsync(
        info.def.id,
        info.def.visual,
        false,
      );
      const charSprite = new Sprite(tex);
      const sScale = 36 / tex.height;
      charSprite.scale.set(sScale);
      charSprite.anchor.set(0.5);
      charSprite.x = 24;
      charSprite.y = 28;
      item.addChild(charSprite);

      // 名字
      const name = new Text({
        text: info.def.name,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 13,
          fill: Theme.colors.textPrimary,
        },
      });
      name.x = 46;
      name.y = 8;
      item.addChild(name);

      // 等级 + 稀有度
      const sub = new Text({
        text: `Lv.${info.state?.level ?? 1}  ${info.def.rarity}`,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 10,
          fill: getRarityColor(info.def.rarity),
        },
      });
      sub.x = 46;
      sub.y = 28;
      item.addChild(sub);

      // 战力
      const cp = new Text({
        text: `⚔️${info.combatPower}`,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 10,
          fill: Theme.colors.textMuted,
        },
      });
      cp.x = 46;
      cp.y = 42;
      item.addChild(cp);

      item.eventMode = "static";
      item.cursor = "pointer";
      item.on("pointertap", () => {
        this._selectedIdx = i;
        this._rebuild();
      });

      listContainer.addChild(item);
    }

    this.container.addChild(listContainer);
  }

  // ===== 右侧详情面板 =====

  private async _buildDetail(W: number, H: number): Promise<void> {
    if (this._detailContainer) {
      this.container.removeChild(this._detailContainer);
      this._detailContainer.destroy({ children: true });
    }

    const info = this._charList[this._selectedIdx];
    if (!info) return;

    const panel = new Container();
    panel.x = 170;
    panel.y = 52;
    const panelW = W - 180;
    const panelH = H - 60;

    // 角色大图
    const tex = await GameApp.instance.assets.getCharacterTextureAsync(
      info.def.id,
      info.def.visual,
      false,
    );
    const portrait = new Sprite(tex);
    const pScale = 120 / tex.height;
    portrait.scale.set(pScale);
    portrait.anchor.set(0.5);
    portrait.x = 80;
    portrait.y = 60;
    panel.addChild(portrait);

    // 名字
    const name = new Text({
      text: info.def.name,
      style: {
        fontFamily: Theme.fonts.display,
        fontSize: 24,
        fill: Theme.colors.textPrimary,
      },
    });
    name.x = 150;
    name.y = 16;
    panel.addChild(name);

    // 稀有度/属性/职业
    const rarityText = `${info.def.rarity}  ·  ${info.def.element}  ·  ${info.def.role}`;
    const meta = new Text({
      text: rarityText,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 12,
        fill: getRarityColor(info.def.rarity),
      },
    });
    meta.x = 150;
    meta.y = 46;
    panel.addChild(meta);

    // 觉醒星级
    const stars = new Text({
      text:
        "★".repeat(info.state?.awakening ?? 1) +
        "☆".repeat(6 - (info.state?.awakening ?? 1)),
      style: { fontSize: 14, fill: Theme.colors.energy },
    });
    stars.x = 150;
    stars.y = 66;
    panel.addChild(stars);

    // 描述
    const desc = new Text({
      text: info.def.description,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 11,
        fill: Theme.colors.textDim,
        wordWrap: true,
        wordWrapWidth: panelW - 30,
      },
    });
    desc.x = 16;
    desc.y = 110;
    panel.addChild(desc);

    // 属性面板
    if (info.computedStats) {
      const statsY = 155;
      const stats = info.computedStats;
      const statLines = [
        [`❤️ HP: ${stats.maxHp}`, `💧 MP: ${stats.maxMp}`],
        [`⚔️ 攻击: ${stats.atk}`, `🔮 魔力: ${stats.mag}`],
        [`🛡️ 防御: ${stats.def}`, `✨ 魔防: ${stats.mdf}`],
        [`💨 速度: ${stats.spd}`, `💥 暴击: ${stats.crit}%`],
      ];

      statLines.forEach((pair, row) => {
        pair.forEach((text, col) => {
          const t = new Text({
            text,
            style: {
              fontFamily: Theme.fonts.body,
              fontSize: 12,
              fill: Theme.colors.text,
            },
          });
          t.x = 16 + col * 200;
          t.y = statsY + row * 22;
          panel.addChild(t);
        });
      });
    }

    // 技能列表
    const skillY = 250;
    const skillTitle = new Text({
      text: "— 技能 —",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 13,
        fill: Theme.colors.accent,
      },
    });
    skillTitle.x = 16;
    skillTitle.y = skillY;
    panel.addChild(skillTitle);

    const skills = DataManager.getCharacterSkills(info.def.id);
    skills.forEach((skill, si) => {
      const lvl = CharacterSystem.getSkillLevel(info.def.id, skill.id);
      const sText = new Text({
        text: `${skill.name} Lv.${lvl} — ${skill.description}`,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 11,
          fill: Theme.colors.text,
          wordWrap: true,
          wordWrapWidth: panelW - 40,
        },
      });
      sText.x = 24;
      sText.y = skillY + 24 + si * 22;
      panel.addChild(sText);
    });

    // 觉醒按钮
    if (info.canAwaken) {
      const awBtn = this._makeSmallBtn("觉醒 ⭐", panelW - 100, 60, () => {
        CharacterSystem.awaken(info.def.id);
        this._rebuild();
      });
      panel.addChild(awBtn);
    }

    // 好感度
    const affY = skillY + 24 + skills.length * 22 + 20;
    const aff = new Text({
      text: `💕 好感度: ${info.state?.affinity ?? 0}/100`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 12,
        fill: Theme.colors.accent,
      },
    });
    aff.x = 16;
    aff.y = affY;
    panel.addChild(aff);

    this._detailContainer = panel;
    this.container.addChild(panel);
  }

  // ===== 返回按钮 =====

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

  private _makeSmallBtn(
    label: string,
    x: number,
    y: number,
    onClick: () => void,
  ): Container {
    const btn = new Container();
    btn.x = x;
    btn.y = y;

    const bg = new Graphics();
    bg.roundRect(0, 0, 80, 30, 6);
    bg.fill({ color: Theme.colors.energy, alpha: 0.7 });
    btn.addChild(bg);

    const txt = new Text({
      text: label,
      style: { fontFamily: Theme.fonts.body, fontSize: 12, fill: 0x000000 },
    });
    txt.anchor.set(0.5);
    txt.x = 40;
    txt.y = 15;
    btn.addChild(txt);

    btn.eventMode = "static";
    btn.cursor = "pointer";
    btn.on("pointertap", onClick);
    return btn;
  }

  private async _rebuild(): Promise<void> {
    const children = [...this.container.children];
    children.forEach((c) => c.destroy({ children: true }));
    this.container.removeChildren();
    await this.init();
  }
}
