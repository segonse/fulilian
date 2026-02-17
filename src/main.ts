// 游戏入口 — 新架构 Phase 3
import "./styles/main.css";
import { GameApp } from "./core/GameApp";

// 画面导入
import { TitleScreen } from "./screens/TitleScreen";
import { LobbyScreen } from "./screens/LobbyScreen";
import { MapScreen } from "./screens/MapScreen";
import { BattleScreen } from "./screens/BattleScreen";
import { ResultScreen } from "./screens/ResultScreen";
import { CharacterScreen } from "./screens/CharacterScreen";
import { GachaScreen } from "./screens/GachaScreen";
import { TeamScreen } from "./screens/TeamScreen";
import { InventoryScreen } from "./screens/InventoryScreen";
import { QuestScreen } from "./screens/QuestScreen";
import { DialogueScreen } from "./screens/DialogueScreen";
import { SettingsScreen } from "./screens/SettingsScreen";

async function bootstrap() {
  const app = GameApp.instance;
  await app.init();

  // 注册所有画面
  app.scenes.register("title", () => new TitleScreen());
  app.scenes.register("lobby", () => new LobbyScreen());
  app.scenes.register("map", () => new MapScreen());
  app.scenes.register("battle", () => new BattleScreen());
  app.scenes.register("result", () => new ResultScreen());
  app.scenes.register("character", () => new CharacterScreen());
  app.scenes.register("gacha", () => new GachaScreen());
  app.scenes.register("team", () => new TeamScreen());
  app.scenes.register("inventory", () => new InventoryScreen());
  app.scenes.register("quest", () => new QuestScreen());
  app.scenes.register("dialogue", () => new DialogueScreen());
  app.scenes.register("settings", () => new SettingsScreen());

  // 启动标题画面
  await app.scenes.switchTo("title", { type: "fade", duration: 0.6 });
}

bootstrap().catch(console.error);
