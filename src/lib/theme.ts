const STORAGE_KEY = 'theme'
const CHANGE_EVENT = 'portfolio:theme'

// Parser-blocking in the root head. Only this fixed string is injected.
export const THEME_SCRIPT = `(() => {
  let theme = 'dark';
  try {
    if (localStorage.getItem('${STORAGE_KEY}') === 'light') theme = 'light';
  } catch {}
  document.documentElement.dataset.theme = theme;
})();`

export function isLightTheme() {
  return document.documentElement.dataset.theme === 'light'
}

export function toggleTheme() {
  const theme = isLightTheme() ? 'dark' : 'light'
  document.documentElement.dataset.theme = theme
  window.dispatchEvent(new Event(CHANGE_EVENT))
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // The selection still applies for this page when storage is unavailable.
  }
}

export function subscribeToTheme(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => window.removeEventListener(CHANGE_EVENT, onChange)
}
