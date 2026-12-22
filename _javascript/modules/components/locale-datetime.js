class LocaleHelper {
  static datetimeAttr = 'datetime';

  static get locale() {
    return document.documentElement.getAttribute('lang').substring(0, 2);
  }

  static getDatetime(elem) {
    return elem.getAttribute(this.datetimeAttr);
  }
}

export function initLocaleDatetime() {
  dayjs.locale(LocaleHelper.locale);
  dayjs.extend(window.dayjs_plugin_localizedFormat);

  document
    .querySelectorAll(`[${LocaleHelper.datetimeAttr}]`)
    .forEach((elem) => {
      const date = dayjs(LocaleHelper.getDatetime(elem));
      elem.textContent = date.format(elem.dataset.df);
      delete elem.dataset.df;

      if ('bsToggle' in elem.dataset && elem.dataset.bsToggle === 'tooltip') {

        const tooltipText = date.format('llll');
        elem.dataset.bsTitle = tooltipText;
      }
    });
}
