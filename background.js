const MENU_ID = 'kakusu-hide';

// Rebuilt on every browser start as well, so the title follows a change of
// the browser's UI language.
function createMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: chrome.i18n.getMessage('menuHide'),
      contexts: ['page', 'frame', 'selection', 'link', 'editable', 'image', 'video', 'audio'],
      documentUrlPatterns: ['http://*/*', 'https://*/*'],
    });
  });
}
chrome.runtime.onInstalled.addListener(createMenu);
chrome.runtime.onStartup.addListener(createMenu);

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab?.id) return;
  startPicker(tab.id, true);
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== 'start-picker-in-tab') return;
  startPicker(msg.tabId, false).then(sendResponse);
  return true;
});

// The picker always runs in the top frame. A right-click inside an iframe is
// relayed to the top frame by the content script, which then targets the
// iframe element itself.
async function startPicker(tabId, useTarget) {
  const target = { frameId: 0 };
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'start-picker', useTarget }, target);
    return { ok: true };
  } catch {
    // No live content script: the tab was opened before the extension was
    // installed or updated. Inject it, then start without a preselected element.
  }
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    await chrome.tabs.sendMessage(tabId, { type: 'start-picker', useTarget: false }, target);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: String(error?.message ?? error) };
  }
}
