export function startClock(el) {
  if (!el) return;
  const tick = () => {
    el.textContent = `Local ${new Date().toLocaleTimeString('en-GB', { hour12: false })}`;
  };
  tick();
  setInterval(tick, 1000);
}

// A visible copy: growing the hidden h1 to full screen counts as the whole page jumping.
export function fallbackTitle(h) {
  const copy = document.createElement('p');
  copy.className = 'fallback-title';
  copy.setAttribute('aria-hidden', 'true');
  copy.textContent = h.textContent;
  h.after(copy);
}

// Opens the hero canvas with the settings dots.js asks for, so the dots reuse this context instead of starting a second one.
export function canDraw3d(canvas) {
  return Boolean(canvas.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance' }));
}
