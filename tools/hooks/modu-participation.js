// 모두의 사회참여: 오락실의 격리된 창은 폼 제출을 막으므로, 시작 단추를 누르면 submit 신호를 직접 보낸다. (원본 게임은 바꾸지 않는다)
document.addEventListener('click', function (e) {
  const b = e.target.closest && e.target.closest('button');
  if (!b || b.type !== 'submit' || !b.form) return;
  e.preventDefault();
  if (b.form.reportValidity()) b.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
});
