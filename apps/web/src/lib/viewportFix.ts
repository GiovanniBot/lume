/**
 * iPhone Safari sometimes leaves the page's "layout viewport" short after the keyboard closes (typing to the tutor in
 * a bottom sheet, then closing it). Fixed elements then sit where the keyboard's top was: the tab bar floats
 * mid-screen with content below it. Scrolling to where the page already is makes Safari measure again.
 */
export function installViewportFix(win: Window = window) {
  const viewport = win.visualViewport;
  if (!viewport) return;
  let keyboardOpen = false;
  const settle = () => win.scrollTo(win.scrollX, win.scrollY);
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
}
