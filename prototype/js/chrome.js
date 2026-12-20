export function startClock(el) {
  if (!el) return;
  const tick = () => {
    el.textContent = `Local ${new Date().toLocaleTimeString('en-GB', { hour12: false })}`;
  };
  tick();
  setInterval(tick, 1000);
}

export function fallbackTitle(h) {
  h.classList.remove('sr-only');
  h.classList.add('fallback-title');
}
