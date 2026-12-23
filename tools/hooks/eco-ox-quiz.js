// 지구 구출 OX 퀴즈: 결과 화면이 나올 때 점수를 오락실로 보낸다.
(function () {
  const show = showResult;
  showResult = function () {
    show();
    parent.postMessage({ type: 'arcade-score', score: score }, '*');
  };
})();
// 휴대전화에서 '다음 문제' 단추가 화면 밖으로 나가 진행이 막히던 것을 고친다.
(function () {
  const css = document.createElement('style');
  css.textContent = `
    body{overflow-x:hidden;overflow-y:auto}
    @media (max-width:560px){
      .arcade-cabinet{padding:14px;border-width:3px;margin:8px 0}
      .question-box{padding:14px;margin-bottom:12px;min-height:0;font-size:1.2rem}
      .ox-btn{height:96px;font-size:4rem}
      .key-hint{display:none}
      .feedback-box{padding:12px;font-size:1rem}
      .feedback-title{font-size:1.2rem}
    }`;
  document.head.append(css);
  const next = document.getElementById('next-btn');
  new MutationObserver(function () {
    if (next.style.display !== 'none') next.scrollIntoView({ block: 'nearest' });
    else document.scrollingElement.scrollTop = 0;
  }).observe(next, { attributes: true, attributeFilter: ['style'] });
})();
