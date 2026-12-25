// The game plays like an app: no pinch zoom, no double-tap zoom, no
// browser zoom with Ctrl/Cmd and the wheel or +/-. iOS Safari ignores
// "user-scalable=no" in the viewport tag, so pinch is stopped here too.

export function preventZoom() {
  if (typeof window === 'undefined') return;
  const stop = (e: Event) => e.preventDefault();
  // Safari's pinch gestures.
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(type, stop, { passive: false });
  // Two-finger moves (pinch) on other touch browsers.
  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1) e.preventDefault();
    },
    { passive: false },
  );
  // Ctrl/Cmd + wheel or trackpad pinch on computers.
  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    },
    { passive: false },
  );
  // Ctrl/Cmd + plus, minus or zero.
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0', '_'].includes(e.key)) e.preventDefault();
  });
}
