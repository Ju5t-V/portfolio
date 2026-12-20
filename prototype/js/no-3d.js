// Runs before any module arrives, so a browser without 3D shows its title at once.
// The settings match what dots.js asks for, so the dots reuse this context instead of starting a second one.
{
  const settings = { alpha: true, antialias: false, powerPreference: 'high-performance' };
  if (!document.querySelector('.hero__canvas').getContext('webgl2', settings)) {
    const h1 = document.querySelector('.hero h1');
    const title = document.createElement('p');
    title.className = 'fallback-title';
    title.setAttribute('aria-hidden', 'true');
    title.textContent = h1.textContent;
    h1.after(title);
    document.documentElement.classList.add('no-3d');
  }
}
