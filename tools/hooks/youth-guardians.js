// 유스 가디언즈: 이기면 '왕관 × 100 + 남은 초'를 점수로 보낸다. 왕관 없이 비기거나 지면 보내지 않는다. (원본 게임은 바꾸지 않는다)
window.addEventListener('clash-match-end', function (e) {
  const game = window.clashGameInstance;
  if (e.detail.outcome !== 'victory' || !e.detail.crowns || !game) return;
  const score = Math.min(3, e.detail.crowns) * 100 + Math.ceil(game.timeLeft);
  parent.postMessage({ type: 'arcade-score', score: score, note: '챕터 ' + (game.chapterIndex + 1) }, '*');
});
