// 내 고향 진주 만들기: 오락실의 격리된 창은 새 창을 막으므로, 영수증을 게임 화면 안에서 바로 인쇄한다. (원본 게임은 바꾸지 않는다)
(function () {
  const css = document.createElement('style');
  css.textContent = `@media print{
    @page{size:A5 portrait;margin:12mm}
    body{background:#fff}
    #app{padding:0;min-height:0}
    .frame{border:0;border-radius:0;box-shadow:none;background:#fff}
    #screen{padding:0}
    #screen:has(.receipt)>*:not(.receipt){display:none!important}
    .receipt{max-width:none;margin:0;overflow-wrap:anywhere}
  }`;
  document.head.append(css);
  printReceipt = function () { window.print(); };
})();
