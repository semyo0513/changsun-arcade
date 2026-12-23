// 모두의 횡단보도: 1인 플레이가 끝나면 점수와 캐릭터를 오락실로 보낸다. (원본 게임은 바꾸지 않는다)
(function () {
  const end = gameOver;
  gameOver = function (reason) {
    const was = gameState;
    end(reason);
    if (was === 'playing' && gameState === 'gameover' && !isTwoPlayer)
      parent.postMessage({ type: 'arcade-score', score: player.maxZ, note: player.charDef.name }, '*');
  };
})();
