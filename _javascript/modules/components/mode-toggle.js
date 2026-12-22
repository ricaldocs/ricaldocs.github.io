/**
 * Sets up the theme mode options, allowing users to switch between light, dark, and system themes.
 *
 * The same options live in two places, and both stay in sync:
 *  - the grid dropdown opened from the avatar (desktop)
 *  - the dropdown of the mode toggle button in the bottom row of the sidebar (mobile)
 * Both also hold other items (e.g. contact links), so only the items carrying
 * `data-theme-mode` are treated as theme options.
 *
 * Dependencies:
 *  - Theme (${JS_ROOT}/theme.js)
 */

import 'bootstrap/js/src/dropdown.js';

const ACTIVE_CLASS = 'active';
const OPTION_SELECTOR = '#sidebar .dropdown-item[data-theme-mode]';
const activeMode = Theme.isSystemTheme
  ? Theme.Mode.SYSTEM
  : Theme.resolvedTheme;

export function modeWatcher() {
  if (!Theme.isToggleable) {
    return;
  }

  const options = document.querySelectorAll(OPTION_SELECTOR);

  const markActive = (mode) => {
    options.forEach((option) => {
      option.classList.toggle(ACTIVE_CLASS, option.dataset.themeMode === mode);
    });
  };

  markActive(activeMode);

  options.forEach((option) => {
    option.addEventListener('click', () => {
      if (option.classList.contains(ACTIVE_CLASS)) {
        return;
      }

      markActive(option.dataset.themeMode);
      Theme.update(option.dataset.themeMode);
    });
  });
}
