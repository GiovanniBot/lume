/**
 * iPhone Safari sometimes leaves the page's "layout viewport" short after the keyboard closes (typing to the tutor in
 * a bottom sheet, then closing it). Fixed elements then sit where the keyboard's top was: the tab bar floats
 * mid-screen with content below it. Scrolling to where the page already is makes Safari measure again.
 */
export function installViewportFix(win: Window = window) {
  const viewport = win.visualViewport;
  if (!viewport) return;
  let keyboardOpen = false;
  // A bottom sheet (the tutor) moves itself above the keyboard: re-measuring under it would fight that and throw the
  // sheet off the screen, so the fix only runs when no sheet is open.
  const settle = () => {
    if (win.document.querySelector('[data-vaul-drawer]')) return;
    win.scrollTo(win.scrollX, win.scrollY);
  };
  viewport.addEventListener('resize', () => {
    // The visual viewport is clearly shorter than the window only while the keyboard is up.
    const open = viewport.height < win.innerHeight - 120;
    if (keyboardOpen && !open) requestAnimationFrame(settle);
    keyboardOpen = open;
  });
  // A field that loses focus without another one taking it: the keyboard is going away.
  win.document.addEventListener('focusout', () => {
    setTimeout(() => {
      const active = win.document.activeElement;
      if (!(active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement)) settle();
    }, 300);
  });
  // The sheet closed (often right after the keyboard did): measure again now that nothing is moving itself.
  let sheetOpen = false;
  new MutationObserver(() => {
    const open = win.document.querySelector('[data-vaul-drawer]') !== null;
    if (sheetOpen && !open) setTimeout(settle, 100);
    sheetOpen = open;
  }).observe(win.document.body, { childList: true });
}
