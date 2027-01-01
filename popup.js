const hostEl = document.getElementById('host');
const statusEl = document.getElementById('status');
const rulesEl = document.getElementById('rules');
const pickButton = document.getElementById('pick');

document.getElementById('all').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

init();

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let url = null;
  try {
    url = new URL(tab.url);
  } catch {}
  if (!tab?.id || !url || !/^https?:$/.test(url.protocol)) {
    statusEl.textContent = t('popupUnavailable');
    pickButton.disabled = true;
    return;
  }

  const key = 'site:' + url.hostname;
  hostEl.textContent = url.hostname;

  pickButton.addEventListener('click', async () => {
    const result = await chrome.runtime.sendMessage({ type: 'start-picker-in-tab', tabId: tab.id });
    if (result?.ok) window.close();
    else statusEl.textContent = t('popupPickFailed');
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[key]) render(changes[key].newValue ?? []);
  });
  const stored = await chrome.storage.local.get(key);
  render(stored[key] ?? []);

  function render(selectors) {
    statusEl.textContent = selectors.length ? t('popupCount', selectors.length) : t('popupEmpty');
    rulesEl.replaceChildren(
      ...selectors.map((selector) => {
        const item = document.createElement('li');
        const code = document.createElement('code');
        code.textContent = selector;
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = t('remove');
        remove.addEventListener('click', async () => {
          const current = (await chrome.storage.local.get(key))[key] ?? [];
          const next = current.filter((s) => s !== selector);
          if (next.length) await chrome.storage.local.set({ [key]: next });
          else await chrome.storage.local.remove(key);
        });
        item.append(code, remove);
        return item;
      }),
    );
  }
}
