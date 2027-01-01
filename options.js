const PREFIX = 'site:';
const statusEl = document.getElementById('status');
const sitesEl = document.getElementById('sites');

document.title = `Kakusu — ${t('optionsTitle')}`;

chrome.storage.onChanged.addListener((_changes, area) => {
  if (area === 'local') render();
});
render();

function el(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function button(label, onClick) {
  const node = el('button', label);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

async function removeRule(key, selector) {
  const current = (await chrome.storage.local.get(key))[key] ?? [];
  const next = current.filter((s) => s !== selector);
  if (next.length) await chrome.storage.local.set({ [key]: next });
  else await chrome.storage.local.remove(key);
}

async function render() {
  const all = await chrome.storage.local.get(null);
  const sites = Object.keys(all)
    .filter((key) => key.startsWith(PREFIX) && Array.isArray(all[key]) && all[key].length)
    .sort();

  statusEl.textContent = sites.length ? t('optionsCount', sites.length) : t('optionsEmpty');

  sitesEl.replaceChildren(
    ...sites.map((key) => {
      const section = el('section');
      const heading = el('h2');
      heading.append(
        el('span', key.slice(PREFIX.length)),
        button(t('removeSite'), () => chrome.storage.local.remove(key)),
      );
      const list = el('ul');
      for (const selector of all[key]) {
        const item = el('li');
        item.append(el('code', selector), button(t('remove'), () => removeRule(key, selector)));
        list.append(item);
      }
      section.append(heading, list);
      return section;
    }),
  );
}
