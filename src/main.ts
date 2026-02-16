// 游戏入口
import './styles/main.css';
import { Game } from './core/Game';
import { eventBus } from './core/EventBus';
import { TitleScene } from './scenes/TitleScene';
import { BattleScene } from './scenes/BattleScene';
import { IntermissionScene } from './scenes/IntermissionScene';

async function bootstrap() {
  const game = Game.getInstance();
  await game.init();

  let currentStage = 0;

  // 注册场景
  game.sceneManager.register('title', () => new TitleScene());
  game.sceneManager.register('battle-soldiers', () => new BattleScene('soldiers'));
  game.sceneManager.register('battle-boss', () => new BattleScene('boss'));

  // 事件路由
  eventBus.on('start-game', async () => {
    currentStage = 1;
    await game.sceneManager.switchTo('battle-soldiers');
  });

  window.addEventListener('battle-end', async (e) => {
    const result = (e as CustomEvent).detail;

    if (result === 'defeat') {
      if (currentStage === 1) await game.sceneManager.switchTo('battle-soldiers');
      else if (currentStage === 2) await game.sceneManager.switchTo('battle-boss');
      return;
    }

    // 胜利
    if (currentStage === 1) {
      currentStage = 2;
      game.sceneManager.register('intermission-1', () =>
        new IntermissionScene(
          '魔族巡逻队已被击败',
          '前方感应到强大的魔力反应...\n那是魔族将军阿乌拉！',
          '迎战 Boss',
          'go-boss'
        )
      );
      await game.sceneManager.switchTo('intermission-1');
    } else if (currentStage === 2) {
      game.sceneManager.register('intermission-2', () =>
        new IntermissionScene(
          '🎊 恭喜通关！',
          '芙莉蓮一行成功击败了魔族将军阿乌拉。\n旅途还在继续...',
          '返回标题',
          'back-title'
        )
      );
      await game.sceneManager.switchTo('intermission-2');
    }
  });

  eventBus.on('go-boss', async () => {
    await game.sceneManager.switchTo('battle-boss');
  });

  eventBus.on('back-title', async () => {
    currentStage = 0;
    await game.sceneManager.switchTo('title');
  });

  // 启动标题场景
  await game.sceneManager.switchTo('title');
}

bootstrap().catch(console.error);
