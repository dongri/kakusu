// Shared by the popup and the options page. Text comes from _locales/ and
// follows the browser's UI language, falling back to English.
const t = (key, ...substitutions) => chrome.i18n.getMessage(key, substitutions.map(String)) || key;

document.documentElement.lang = chrome.i18n.getUILanguage();
for (const node of document.querySelectorAll('[data-i18n]')) {
  node.textContent = t(node.dataset.i18n);
}
