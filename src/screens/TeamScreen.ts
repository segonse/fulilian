// 编队画面 — 选择角色、前后排、多预设
import { Container, Graphics, Text, Sprite } from "pixi.js";
import gsap from "gsap";
import type { GameScene } from "../core/SceneManager";
import { GameApp } from "../core/GameApp";
import { TeamSystem } from "../systems/TeamSystem";
import { CharacterSystem } from "../systems/CharacterSystem";
import { SaveManager } from "../core/SaveManager";
import { Theme, getRarityColor } from "../ui/theme/Theme";
import type { FormationRow } from "../data/types.new";

export class TeamScreen implements GameScene {
  name = "team";
  container = new Container();

  async init(): Promise<void> {
    const { width: W, height: H } = GameApp.instance;

    // 背景
    const bg = new Graphics();
    bg.rect(0, 0, W, H);
    bg.fill({ color: Theme.colors.bg });
    this.container.addChild(bg);

    // 顶部栏
    this._buildTopBar(W);

    // 预设标签
    this._buildPresetTabs(W);

    // 当前编队展示
    this._buildTeamDisplay(W, H);

    // 可选角色列表
    this._buildCharPool(W, H);

    // 返回按钮
    this._buildBackBtn();
  }

  update(_delta: number): void {}

  destroy(): void {
    this.container.destroy({ children: true });
    this.container = new Container();
  }

  private _buildTopBar(W: number): void {
    const bar = new Graphics();
    bar.rect(0, 0, W, 44);
    bar.fill({ color: Theme.colors.surface, alpha: 0.85 });
    this.container.addChild(bar);

    const title = new Text({
      text: "编队",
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

    // 总战力
    const power = TeamSystem.getTeamPower();
    const powerText = new Text({
      text: `⚔️ 总战力: ${power}`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 13,
        fill: Theme.colors.energy,
      },
    });
    powerText.x = W - 160;
    powerText.y = 14;
    this.container.addChild(powerText);
  }

  private _buildPresetTabs(W: number): void {
    const presets = TeamSystem.getAllPresets();
    const save = SaveManager.data;
    if (!save) return;

    const tabContainer = new Container();
    tabContainer.y = 52;

    const tabW = 100;
    const gap = 6;
    const startX = 12;

    presets.forEach((preset, i) => {
      const tab = new Container();
      tab.x = startX + i * (tabW + gap);

      const isActive = i === save.activeTeamIndex;
      const tabBg = new Graphics();
      tabBg.roundRect(0, 0, tabW, 28, 6);
      tabBg.fill({
        color: isActive ? Theme.colors.primary : Theme.colors.surface,
        alpha: isActive ? 0.7 : 0.4,
      });
      tab.addChild(tabBg);

      const label = new Text({
        text: preset.name,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 11,
          fill: isActive ? 0xffffff : Theme.colors.textDim,
        },
      });
      label.anchor.set(0.5);
      label.x = tabW / 2;
      label.y = 14;
      tab.addChild(label);

      tab.eventMode = "static";
      tab.cursor = "pointer";
      tab.on("pointertap", () => {
        TeamSystem.setActivePreset(i);
        this._rebuild();
      });

      // 删除按钮（至少保留 1 个预设，第一个不可删）
      if (presets.length > 1 && i > 0) {
        const delBtn = new Text({
          text: "✕",
          style: { fontSize: 10, fill: Theme.colors.danger },
        });
        delBtn.anchor.set(0.5);
        delBtn.x = tabW - 8;
        delBtn.y = 6;
        delBtn.eventMode = "static";
        delBtn.cursor = "pointer";
        delBtn.on("pointertap", (e) => {
          e.stopPropagation();
          this._confirmDeletePreset(i, preset.name);
        });
        tab.addChild(delBtn);
      }

      tabContainer.addChild(tab);
    });

    // 新建预设按钮
    if (presets.length < 5) {
      const addTab = new Container();
      addTab.x = startX + presets.length * (tabW + gap);

      const addBg = new Graphics();
      addBg.roundRect(0, 0, 36, 28, 6);
      addBg.fill({ color: Theme.colors.surface, alpha: 0.3 });
      addTab.addChild(addBg);

      const plus = new Text({
        text: "+",
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 16,
          fill: Theme.colors.textMuted,
        },
      });
      plus.anchor.set(0.5);
      plus.x = 18;
      plus.y = 14;
      addTab.addChild(plus);

      addTab.eventMode = "static";
      addTab.cursor = "pointer";
      addTab.on("pointertap", () => {
        TeamSystem.createPreset(`队伍 ${presets.length + 1}`);
        this._rebuild();
      });

      tabContainer.addChild(addTab);
    }

    this.container.addChild(tabContainer);
  }

  private _buildTeamDisplay(W: number, H: number): void {
    const members = TeamSystem.getActiveTeamMembers();
    const display = new Container();
    display.y = 90;

    // 阵型区域
    const areaW = W;
    const areaH = 200;

    // 背景
    const areaBg = new Graphics();
    areaBg.roundRect(12, 0, areaW - 24, areaH, 8);
    areaBg.fill({ color: Theme.colors.surface, alpha: 0.3 });
    display.addChild(areaBg);

    // 前排/后排标签
    const frontLabel = new Text({
      text: "— 前排 —",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 10,
        fill: Theme.colors.textMuted,
      },
    });
    frontLabel.anchor.set(0.5, 0);
    frontLabel.x = areaW * 0.3;
    frontLabel.y = 4;
    display.addChild(frontLabel);

    const backLabel = new Text({
      text: "— 后排 —",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 10,
        fill: Theme.colors.textMuted,
      },
    });
    backLabel.anchor.set(0.5, 0);
    backLabel.x = areaW * 0.7;
    backLabel.y = 4;
    display.addChild(backLabel);

    // 分隔线
    const sep = new Graphics();
    sep.moveTo(areaW / 2, 16);
    sep.lineTo(areaW / 2, areaH - 8);
    sep.stroke({ color: Theme.colors.surfaceBorder, width: 1, alpha: 0.3 });
    display.addChild(sep);

    // 编队成员卡片
    const frontMembers = members.filter((m) => m.position === "front");
    const backMembers = members.filter((m) => m.position === "back");

    const drawMemberCards = (list: typeof members, baseX: number) => {
      list.forEach((m, i) => {
        const info = CharacterSystem.getFullCharacterInfo(m.charId);
        if (!info) return;

        const card = new Container();
        card.x = baseX;
        card.y = 24 + i * 58;

        const cardW = areaW * 0.35;
        const cardH = 52;

        const cardBg = new Graphics();
        cardBg.roundRect(0, 0, cardW, cardH, 6);
        cardBg.fill({ color: Theme.colors.surface, alpha: 0.6 });
        cardBg.roundRect(0, 0, cardW, cardH, 6);
        cardBg.stroke({
          color: getRarityColor(info.def.rarity),
          width: 1,
          alpha: 0.4,
        });
        card.addChild(cardBg);

        const tex = GameApp.instance.assets.getCharacterTexture(
          info.def.id,
          info.def.visual,
          false,
        );
        const charSprite = new Sprite(tex);
        const sScale = 36 / tex.height;
        charSprite.scale.set(sScale);
        charSprite.anchor.set(0.5);
        charSprite.x = 22;
        charSprite.y = 26;
        card.addChild(charSprite);

        const name = new Text({
          text: `${info.def.name} Lv.${info.state?.level ?? 1}`,
          style: {
            fontFamily: Theme.fonts.body,
            fontSize: 12,
            fill: Theme.colors.textPrimary,
          },
        });
        name.x = 42;
        name.y = 8;
        card.addChild(name);

        const role = new Text({
          text: `${info.def.role} · ${info.def.element} · ⚔️${info.combatPower}`,
          style: {
            fontFamily: Theme.fonts.body,
            fontSize: 10,
            fill: Theme.colors.textDim,
          },
        });
        role.x = 42;
        role.y = 28;
        card.addChild(role);

        // 操作按钮区（右侧）
        const btnX = cardW - 58;

        // 移除按钮
        const removeBtn = new Text({
          text: "✕",
          style: { fontSize: 13, fill: Theme.colors.danger },
        });
        removeBtn.x = cardW - 16;
        removeBtn.y = 2;
        removeBtn.anchor.set(0.5, 0);
        removeBtn.eventMode = "static";
        removeBtn.cursor = "pointer";
        removeBtn.on("pointertap", (e) => {
          e.stopPropagation();
          const save = SaveManager.data;
          if (save) {
            TeamSystem.removeMember(save.activeTeamIndex, m.charId);
            this._rebuild();
          }
        });
        card.addChild(removeBtn);

        // 前后排切换按钮
        const switchBtn = new Container();
        switchBtn.x = btnX;
        switchBtn.y = 4;
        const switchBg = new Graphics();
        switchBg.roundRect(0, 0, 36, 16, 4);
        switchBg.fill({ color: Theme.colors.primary, alpha: 0.4 });
        switchBtn.addChild(switchBg);
        const switchLabel = new Text({
          text: m.position === "front" ? "→后排" : "→前排",
          style: {
            fontFamily: Theme.fonts.body,
            fontSize: 8,
            fill: Theme.colors.textPrimary,
          },
        });
        switchLabel.anchor.set(0.5);
        switchLabel.x = 18;
        switchLabel.y = 8;
        switchBtn.addChild(switchLabel);
        switchBtn.eventMode = "static";
        switchBtn.cursor = "pointer";
        switchBtn.on("pointertap", (e) => {
          e.stopPropagation();
          const save = SaveManager.data;
          if (save) {
            TeamSystem.togglePosition(save.activeTeamIndex, m.charId);
            this._rebuild();
          }
        });
        card.addChild(switchBtn);

        // 上移/下移按钮
        const upBtn = new Text({
          text: "▲",
          style: { fontSize: 10, fill: Theme.colors.textDim },
        });
        upBtn.anchor.set(0.5);
        upBtn.x = btnX + 8;
        upBtn.y = 30;
        upBtn.eventMode = "static";
        upBtn.cursor = "pointer";
        upBtn.on("pointertap", (e) => {
          e.stopPropagation();
          const save = SaveManager.data;
          if (save) {
            TeamSystem.reorderInRow(save.activeTeamIndex, m.charId, "up");
            this._rebuild();
          }
        });
        card.addChild(upBtn);

        const downBtn = new Text({
          text: "▼",
          style: { fontSize: 10, fill: Theme.colors.textDim },
        });
        downBtn.anchor.set(0.5);
        downBtn.x = btnX + 28;
        downBtn.y = 30;
        downBtn.eventMode = "static";
        downBtn.cursor = "pointer";
        downBtn.on("pointertap", (e) => {
          e.stopPropagation();
          const save = SaveManager.data;
          if (save) {
            TeamSystem.reorderInRow(save.activeTeamIndex, m.charId, "down");
            this._rebuild();
          }
        });
        card.addChild(downBtn);

        // 序号标签
        const orderLabel = new Text({
          text: `#${i + 1}`,
          style: {
            fontFamily: Theme.fonts.body,
            fontSize: 9,
            fill: Theme.colors.textMuted,
          },
        });
        orderLabel.anchor.set(0.5);
        orderLabel.x = 22;
        orderLabel.y = cardH - 6;
        card.addChild(orderLabel);

        display.addChild(card);
      });
    };

    drawMemberCards(frontMembers, areaW * 0.08);
    drawMemberCards(backMembers, areaW * 0.53);

    // 空位提示
    if (members.length < 5) {
      const emptyText = new Text({
        text: `${members.length}/5 — 从下方添加角色`,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 11,
          fill: Theme.colors.textMuted,
        },
      });
      emptyText.anchor.set(0.5, 1);
      emptyText.x = areaW / 2;
      emptyText.y = areaH - 6;
      display.addChild(emptyText);
    }

    // 自动编队按钮
    const autoBtn = new Container();
    autoBtn.x = areaW - 100;
    autoBtn.y = areaH - 30;

    const autoBg = new Graphics();
    autoBg.roundRect(0, 0, 80, 24, 6);
    autoBg.fill({ color: Theme.colors.primary, alpha: 0.5 });
    autoBtn.addChild(autoBg);

    const autoText = new Text({
      text: "自动编队",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 11,
        fill: Theme.colors.textPrimary,
      },
    });
    autoText.anchor.set(0.5);
    autoText.x = 40;
    autoText.y = 12;
    autoBtn.addChild(autoText);

    autoBtn.eventMode = "static";
    autoBtn.cursor = "pointer";
    autoBtn.on("pointertap", () => {
      const save = SaveManager.data;
      if (save) {
        TeamSystem.autoFormation(save.activeTeamIndex);
        this._rebuild();
      }
    });
    display.addChild(autoBtn);

    this.container.addChild(display);
  }

  private _buildCharPool(W: number, H: number): void {
    const allChars = CharacterSystem.getAllUnlockedCharacters();
    const currentMembers = new Set(TeamSystem.getActiveTeamIds());

    const pool = new Container();
    pool.y = 300;

    const poolLabel = new Text({
      text: "可用角色",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 13,
        fill: Theme.colors.textSecondary,
      },
    });
    poolLabel.x = 16;
    poolLabel.y = 0;
    pool.addChild(poolLabel);

    const cardW = 70;
    const cardH = 80;
    const gap = 8;
    const cols = Math.floor((W - 32) / (cardW + gap));

    allChars.forEach((info, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const inTeam = currentMembers.has(info.def.id);

      const card = new Container();
      card.x = 16 + col * (cardW + gap);
      card.y = 22 + row * (cardH + gap);

      const cardBg = new Graphics();
      cardBg.roundRect(0, 0, cardW, cardH, 6);
      cardBg.fill({
        color: inTeam ? Theme.colors.primary : Theme.colors.surface,
        alpha: inTeam ? 0.3 : 0.5,
      });
      card.addChild(cardBg);

      const tex = GameApp.instance.assets.getCharacterTexture(
        info.def.id,
        info.def.visual,
        false,
      );
      const charSprite = new Sprite(tex);
      const sScale = 36 / tex.height;
      charSprite.scale.set(sScale);
      charSprite.anchor.set(0.5);
      charSprite.x = cardW / 2;
      charSprite.y = 22;
      card.addChild(charSprite);

      const name = new Text({
        text: info.def.name,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 10,
          fill: inTeam ? Theme.colors.textMuted : Theme.colors.text,
        },
      });
      name.anchor.set(0.5);
      name.x = cardW / 2;
      name.y = 48;
      card.addChild(name);

      const lv = new Text({
        text: `Lv.${info.state?.level ?? 1}`,
        style: {
          fontFamily: Theme.fonts.body,
          fontSize: 9,
          fill: Theme.colors.textDim,
        },
      });
      lv.anchor.set(0.5);
      lv.x = cardW / 2;
      lv.y = 63;
      card.addChild(lv);

      if (inTeam) {
        const badge = new Text({
          text: "编队中",
          style: {
            fontFamily: Theme.fonts.body,
            fontSize: 8,
            fill: Theme.colors.success,
          },
        });
        badge.anchor.set(0.5);
        badge.x = cardW / 2;
        badge.y = 74;
        card.addChild(badge);
      }

      if (!inTeam && TeamSystem.hasEmptySlot()) {
        card.eventMode = "static";
        card.cursor = "pointer";
        card.on("pointertap", () => {
          const save = SaveManager.data;
          if (save) {
            const defaultRow: FormationRow =
              info.def.role === "tank" || info.def.role === "attacker"
                ? "front"
                : "back";
            TeamSystem.addMember(save.activeTeamIndex, info.def.id, defaultRow);
            this._rebuild();
          }
        });
      }

      pool.addChild(card);
    });

    this.container.addChild(pool);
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
      SaveManager.autoSave();
      await GameApp.instance.scenes.switchTo("lobby", {
        type: "fade",
        duration: 0.3,
      });
    });

    this.container.addChild(btn);
  }

  private _confirmDeletePreset(index: number, name: string): void {
    const { width: W, height: H } = GameApp.instance;

    // 遮罩层
    const overlay = new Container();
    const mask = new Graphics();
    mask.rect(0, 0, W, H);
    mask.fill({ color: 0x000000, alpha: 0.6 });
    overlay.addChild(mask);

    // 对话框
    const dialogW = 280;
    const dialogH = 130;
    const dx = (W - dialogW) / 2;
    const dy = (H - dialogH) / 2;

    const dialogBg = new Graphics();
    dialogBg.roundRect(dx, dy, dialogW, dialogH, 10);
    dialogBg.fill({ color: Theme.colors.surface, alpha: 0.95 });
    dialogBg.roundRect(dx, dy, dialogW, dialogH, 10);
    dialogBg.stroke({ color: Theme.colors.danger, width: 1, alpha: 0.5 });
    overlay.addChild(dialogBg);

    const msg = new Text({
      text: `确定删除「${name}」吗？`,
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 14,
        fill: Theme.colors.textPrimary,
      },
    });
    msg.anchor.set(0.5);
    msg.x = W / 2;
    msg.y = dy + 35;
    overlay.addChild(msg);

    // 确认按钮
    const confirmBtn = new Container();
    confirmBtn.x = W / 2 - 70;
    confirmBtn.y = dy + 75;
    const confirmBg = new Graphics();
    confirmBg.roundRect(0, 0, 60, 30, 6);
    confirmBg.fill({ color: Theme.colors.danger, alpha: 0.7 });
    confirmBtn.addChild(confirmBg);
    const confirmTxt = new Text({
      text: "删除",
      style: { fontFamily: Theme.fonts.body, fontSize: 12, fill: 0xffffff },
    });
    confirmTxt.anchor.set(0.5);
    confirmTxt.x = 30;
    confirmTxt.y = 15;
    confirmBtn.addChild(confirmTxt);
    confirmBtn.eventMode = "static";
    confirmBtn.cursor = "pointer";
    confirmBtn.on("pointertap", () => {
      TeamSystem.deletePreset(index);
      overlay.destroy({ children: true });
      this._rebuild();
    });
    overlay.addChild(confirmBtn);

    // 取消按钮
    const cancelBtn = new Container();
    cancelBtn.x = W / 2 + 10;
    cancelBtn.y = dy + 75;
    const cancelBg = new Graphics();
    cancelBg.roundRect(0, 0, 60, 30, 6);
    cancelBg.fill({ color: Theme.colors.surface, alpha: 0.6 });
    cancelBg.roundRect(0, 0, 60, 30, 6);
    cancelBg.stroke({ color: Theme.colors.surfaceBorder, width: 1 });
    cancelBtn.addChild(cancelBg);
    const cancelTxt = new Text({
      text: "取消",
      style: {
        fontFamily: Theme.fonts.body,
        fontSize: 12,
        fill: Theme.colors.textDim,
      },
    });
    cancelTxt.anchor.set(0.5);
    cancelTxt.x = 30;
    cancelTxt.y = 15;
    cancelBtn.addChild(cancelTxt);
    cancelBtn.eventMode = "static";
    cancelBtn.cursor = "pointer";
    cancelBtn.on("pointertap", () => {
      overlay.destroy({ children: true });
    });
    overlay.addChild(cancelBtn);

    // 遮罩拦截点击
    mask.eventMode = "static";

    this.container.addChild(overlay);
  }

  private _rebuild(): void {
    const children = [...this.container.children];
    children.forEach((c) => c.destroy({ children: true }));
    this.container.removeChildren();
    this.init();
  }
}
