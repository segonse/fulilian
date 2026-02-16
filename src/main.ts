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

  // 启动标题画面
  await app.scenes.switchTo("title", { type: "fade", duration: 0.6 });
}

bootstrap().catch(console.error);
