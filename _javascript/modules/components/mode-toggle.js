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
