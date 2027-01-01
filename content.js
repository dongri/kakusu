(() => {
  'use strict';

  // A previous copy can be left behind when the extension is updated or
  // reloaded. Its chrome.* bindings are dead, so replace it entirely.
  try {
    window.__kakusuTeardown?.();
  } catch {}

  const abort = new AbortController();
  const { signal } = abort;
  const teardowns = [() => abort.abort()];
  window.__kakusuTeardown = () => {
    for (const fn of teardowns.splice(0)) {
      try {
        fn();
      } catch {}
    }
  };

  const RELAY = '__kakusu_contextmenu__';
  const isTop = window.top === window;
  const uiHosts = new Set();
  let lastTarget = null;

  // ---------------------------------------------------------------------
  // Right-click target tracking
  // ---------------------------------------------------------------------
  // The contextMenus API does not say which element was clicked, so remember
  // it here. A click inside an iframe is relayed upward, and each parent
  // resolves it to its own <iframe> element.

  window.addEventListener(
    'contextmenu',
    (e) => {
      // Ignore events fabricated by page scripts.
      if (!e.isTrusted) return;
      if (!isTop) {
        window.parent.postMessage(RELAY, '*');
        return;
      }
      // While the picker is open its overlay receives the event instead.
      const el = uiHosts.has(e.target) ? elementAt(e.clientX, e.clientY) : e.target;
      if (el instanceof Element) lastTarget = el;
    },
    { capture: true, signal },
  );

  window.addEventListener(
    'message',
    (e) => {
      if (e.data !== RELAY || !e.source) return;
      const frame = findFrame(e.source);
      if (!frame) return;
      if (isTop) lastTarget = frame;
      else window.parent.postMessage(RELAY, '*');
    },
    { signal },
  );

  function elementAt(x, y) {
    return (
      document
        .elementsFromPoint(x, y)
        .find((el) => !uiHosts.has(el) && el !== document.documentElement && el !== document.body) ?? null
    );
  }

  // Scrolls the nearest scroll container under the point that can still move
  // that way. False when there is none, which leaves it to the viewport.
  const SCROLLABLE = /^(?:auto|scroll|overlay)$/;

  function scrollUnder(x, y, dx, dy) {
    for (let el = elementAt(x, y) ?? document.body; el && el !== document.documentElement; el = flatParent(el)) {
      const style = getComputedStyle(el);
      const left = SCROLLABLE.test(style.overflowX) ? dx : 0;
      const top = SCROLLABLE.test(style.overflowY) ? dy : 0;
      if (!left && !top) continue;
      const { scrollLeft, scrollTop } = el;
      el.scrollBy({ left, top, behavior: 'instant' });
      if (el.scrollLeft !== scrollLeft || el.scrollTop !== scrollTop) return true;
    }
    return false;
  }

  // The parent as rendered: through a slot, or out of a shadow root.
  function flatParent(el) {
    return el.assignedSlot ?? el.parentElement ?? el.getRootNode().host ?? null;
  }

  function findFrame(source) {
    for (const frame of document.querySelectorAll('iframe, frame, object')) {
      if (frame.contentWindow === source) return frame;
    }
    return null;
  }

  if (!isTop) return;

  // Localized via _locales/, following the browser's UI language.
  function t(key, ...substitutions) {
    try {
      return chrome.i18n.getMessage(key, substitutions.map(String)) || key;
    } catch {
      return key;
    }
  }

  // ---------------------------------------------------------------------
  // Applying saved rules
  // ---------------------------------------------------------------------

  const KEY = 'site:' + location.hostname;
  let selectors = [];
  let styleEl = null;

  function setRules(list) {
    selectors = list;
    applyStyle();
  }

  // A stored rule is only ever allowed to become "<selector> { display: none }".
  // The text is never pasted into the stylesheet as-is: it is parsed as a
  // single rule and re-serialized by the browser, so an unclosed comment or
  // string, an at-rule or extra braces cannot smuggle in other CSS.
  const scratchFragment = document.createDocumentFragment();
  let scratchSheet = null;

  function canonicalSelector(selector) {
    try {
      if (typeof selector !== 'string' || !selector.trim()) return null;
      scratchFragment.querySelector(selector);
      scratchSheet ??= new CSSStyleSheet();
      scratchSheet.replaceSync('');
      scratchSheet.insertRule(`${selector}{}`);
      const rule = scratchSheet.cssRules[0];
      if (scratchSheet.cssRules.length !== 1 || !(rule instanceof CSSStyleRule)) return null;
      if (rule.cssRules?.length || rule.style.length) return null;
      const canonical = rule.selectorText;
      scratchFragment.querySelector(canonical);
      return canonical;
    } catch {
      return null;
    }
  }

  function applyStyle() {
    const css = selectors
      .map(canonicalSelector)
      .filter(Boolean)
      .map((s) => `${s}{display:none!important}`)
      .join('\n');
    if (!css) {
      styleEl?.remove();
      styleEl = null;
      return;
    }
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.dataset.kakusu = '';
    }
    styleEl.textContent = css;
    attachStyle();
  }

  function attachStyle() {
    if (!styleEl || styleEl.isConnected || !document.documentElement) return;
    document.documentElement.append(styleEl);
    watchRoot();
  }

  // Pages that rebuild <html> (hydration, document.write) can drop the style.
  const guard = new MutationObserver(attachStyle);
  function watchRoot() {
    guard.disconnect();
    guard.observe(document, { childList: true });
    if (document.documentElement) guard.observe(document.documentElement, { childList: true });
  }
  teardowns.push(() => {
    guard.disconnect();
    styleEl?.remove();
  });

  async function readRules() {
    const stored = await chrome.storage.local.get(KEY);
    return Array.isArray(stored[KEY]) ? stored[KEY] : [];
  }

  async function addRule(selector) {
    const list = await readRules();
    if (!list.includes(selector)) {
      list.push(selector);
      await chrome.storage.local.set({ [KEY]: list });
    }
    setRules(list);
  }

  async function removeRule(selector) {
    const list = (await readRules()).filter((s) => s !== selector);
    if (list.length) await chrome.storage.local.set({ [KEY]: list });
    else await chrome.storage.local.remove(KEY);
    setRules(list);
  }

  readRules().then((list) => {
    setRules(list);
  });

  const onStorageChanged = (changes, area) => {
    if (area !== 'local' || !changes[KEY]) return;
    setRules(Array.isArray(changes[KEY].newValue) ? changes[KEY].newValue : []);
  };
  chrome.storage.onChanged.addListener(onStorageChanged);

  const onMessage = (msg, _sender, sendResponse) => {
    if (msg?.type !== 'start-picker') return;
    startPicker(msg.useTarget ? lastTarget : null);
    sendResponse({ ok: true });
  };
  chrome.runtime.onMessage.addListener(onMessage);

  teardowns.push(() => {
    chrome.storage.onChanged.removeListener(onStorageChanged);
    chrome.runtime.onMessage.removeListener(onMessage);
  });

  // ---------------------------------------------------------------------
  // Selector generation
  // ---------------------------------------------------------------------

  // Class names and ids that look generated or that describe transient state
  // make rules that stop matching on the next visit.
  const UNSTABLE_CLASS =
    /\d{4,}|[^\w-]|^(?:active|current|selected|open|opened|closed|show|shown|hide|hidden|visible|hover|focus|focused|loading|loaded|disabled|enabled|collapsed|expanded|sticky|fixed|animate\w*)$|^(?:is|has|js|no)-/i;
  const UNSTABLE_ID = /\d{4,}|[^\w-]/;

  function isRoot(el) {
    return el === document.documentElement || el === document.body;
  }

  function stableId(el) {
    const id = el.id;
    if (!id || id.length > 60 || UNSTABLE_ID.test(id)) return null;
    const selector = '#' + CSS.escape(id);
    return document.querySelectorAll(selector).length === 1 ? selector : null;
  }

  function segmentFor(el) {
    const id = stableId(el);
    if (id) return { text: id, anchored: true };

    const classes = [...el.classList].filter((c) => c.length <= 40 && !UNSTABLE_CLASS.test(c)).slice(0, 3);
    let text = CSS.escape(el.localName) + classes.map((c) => '.' + CSS.escape(c)).join('');

    const siblings = el.parentElement ? [...el.parentElement.children] : [];
    if (siblings.some((s) => s !== el && s.matches(text))) {
      const sameType = siblings.filter((s) => s.localName === el.localName);
      text += `:nth-of-type(${sameType.indexOf(el) + 1})`;
    }
    return { text, anchored: false };
  }

  function generateSelector(el) {
    const parts = [];
    for (let node = el; node && node !== document.documentElement; node = node.parentElement) {
      const segment = segmentFor(node);
      parts.unshift(segment.text);
      if (segment.anchored || node === document.body) break;
      const found = document.querySelectorAll(parts.join(' > '));
      if (found.length === 1 && found[0] === el) break;
    }
    return parts.join(' > ');
  }

  // ---------------------------------------------------------------------
  // UI plumbing
  // ---------------------------------------------------------------------

  function h(tag, props, ...children) {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
  }

  const HOST_STYLE = [
    'all:initial',
    'display:block',
    'position:fixed',
    'inset:0',
    'z-index:2147483647',
    'pointer-events:none',
  ]
    .map((rule) => rule + '!important')
    .join(';');

  const UI_CSS = `
    .catcher { position: fixed; inset: 0; pointer-events: auto; cursor: crosshair; }
    .box { position: fixed; left: 0; top: 0; display: none; box-sizing: border-box;
      background: rgba(255, 69, 58, .28); outline: 2px solid #ff453a; outline-offset: -1px; }
    .box.hover { background: rgba(10, 132, 255, .12); outline: 2px dashed #0a84ff; }
    .card { position: fixed; right: 12px; bottom: 12px; box-sizing: border-box;
      width: min(440px, calc(100vw - 24px)); padding: 12px; border-radius: 10px;
      pointer-events: auto; color-scheme: dark; color: #f2f2f7; background: #1c1c1e;
      border: 1px solid #3a3a3c; box-shadow: 0 8px 32px rgba(0, 0, 0, .45);
      font: 13px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; }
    .card.top { top: 12px; bottom: auto; }
    .head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
    .title { font-weight: 600; }
    .count { color: #aeaeb2; font-size: 12px; white-space: nowrap; }
    .count.bad { color: #ff9f0a; }
    input { display: block; box-sizing: border-box; width: 100%; margin: 8px 0 6px; padding: 6px 8px;
      border-radius: 6px; border: 1px solid #48484a; background: #2c2c2e; color: inherit;
      font: 12px/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    input:focus { outline: 2px solid #0a84ff; outline-offset: -1px; }
    .hint { color: #aeaeb2; font-size: 12px; }
    .row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    .grow { flex: 1; }
    button { padding: 5px 10px; border-radius: 6px; border: 1px solid #48484a; background: #2c2c2e;
      color: inherit; font: inherit; cursor: pointer; }
    button:hover:not(:disabled) { background: #3a3a3c; }
    button:disabled { opacity: .4; cursor: default; }
    button.primary { background: #ff453a; border-color: #ff453a; color: #fff; font-weight: 600; }
    button.primary:hover:not(:disabled) { background: #ff5e55; }
    .toast { display: flex; align-items: center; gap: 12px; width: auto; max-width: calc(100vw - 24px); }  `;

  function createHost() {
    const host = document.createElement('div');
    host.setAttribute('style', HOST_STYLE);
    try {
      // Lets the browser pick the right CJK glyph variants for the UI text.
      host.lang = chrome.i18n.getUILanguage();
    } catch {}
    const shadow = host.attachShadow({ mode: 'closed' });
    shadow.append(h('style', { textContent: UI_CSS }));
    uiHosts.add(host);
    document.documentElement.append(host);
    try {
      // Top layer, so the UI stays above fullscreen elements and dialogs.
      host.popover = 'manual';
      host.showPopover();
    } catch {}
    return { host, shadow };
  }

  function destroyHost(host) {
    uiHosts.delete(host);
    host.remove();
  }

  // ---------------------------------------------------------------------
  // Toast
  // ---------------------------------------------------------------------

  let closeToast = null;

  function showToast(text, undo) {
    closeToast?.();
    const { host, shadow } = createHost();
    const card = h('div', { className: 'card toast' }, h('span', {}, text));
    if (undo) {
      const button = h('button', { type: 'button' }, t('undo'));
      button.addEventListener('click', () => {
        close();
        undo();
      });
      card.append(button);
    }
    shadow.append(card);
    const timer = setTimeout(() => close(), 6000);
    function close() {
      clearTimeout(timer);
      destroyHost(host);
      if (closeToast === close) closeToast = null;
    }
    closeToast = close;
  }
  teardowns.push(() => closeToast?.());

  // ---------------------------------------------------------------------
  // Picker
  // ---------------------------------------------------------------------

  const MAX_BOXES = 50;
  let closePicker = null;
  teardowns.push(() => closePicker?.());

  function startPicker(initial) {
    closePicker?.();
    closeToast?.();

    const ctl = new AbortController();
    const { host, shadow } = createHost();

    const boxLayer = h('div');
    const hoverBox = h('div', { className: 'box hover' });
    const count = h('span', { className: 'count' });
    const input = h('input', { type: 'text', spellcheck: false, autocomplete: 'off' });
    input.setAttribute('aria-label', t('selectorLabel'));
    const hint = h('div', { className: 'hint' });
    const widen = h('button', { type: 'button' }, t('widen'));
    const narrow = h('button', { type: 'button' }, t('narrow'));
    const cancel = h('button', { type: 'button' }, t('cancel'));
    const ok = h('button', { type: 'button', className: 'primary' }, t('hide'));
    const card = h(
      'div',
      { className: 'card' },
      h('div', { className: 'head' }, h('span', { className: 'title' }, t('pickerTitle')), count),
      input,
      hint,
      h('div', { className: 'row' }, widen, narrow, h('span', { className: 'grow' }), cancel, ok),
    );    const catcher = h('div', { className: 'catcher' });
    shadow.append(catcher, boxLayer, hoverBox, card);

    let current = null;
    let history = [];
    let selector = '';
    let matches = [];
    let hovered = null;

    function setSelector(text) {
      selector = text.trim();
      matches = [];
      let problem = '';
      try {
        if (selector) matches = [...document.querySelectorAll(selector)].filter((el) => !uiHosts.has(el));
        if (matches.some(isRoot)) problem = t('errorWholePage');
        else if (selector && !canonicalSelector(selector)) problem = t('errorInvalidSelector');
      } catch {
        problem = t('errorInvalidSelector');
      }
      if (problem) matches = [];
      if (!selector) count.textContent = '';
      else count.textContent = problem || (matches.length ? t('matchCount', matches.length) : t('matchNone'));
      count.classList.toggle('bad', !matches.length);
      ok.disabled = !selector || Boolean(problem);
    }

    function select(el, keepHistory) {
      current = el;
      if (!keepHistory) history = [];
      input.value = generateSelector(el);
      setSelector(input.value);
      const parent = el.parentElement;
      widen.disabled = !parent || isRoot(parent);
      narrow.disabled = !history.length;
      hint.textContent = t('hintSelected');
      // Keep the panel away from the selected element.
      const rect = el.getBoundingClientRect();
      card.classList.toggle('top', rect.top + rect.height / 2 > window.innerHeight / 2);
    }

    function close() {
      ctl.abort();
      cancelAnimationFrame(frame);
      destroyHost(host);
      if (closePicker === close) closePicker = null;    }
    closePicker = close;

    async function confirm() {
      if (ok.disabled) return;
      const saved = canonicalSelector(selector);
      if (!saved) return;
      close();
      try {
        await addRule(saved);
        showToast(t('toastSaved'), () => removeRule(saved).catch(() => {}));
      } catch {
        showToast(t('toastSaveFailed'));
      }
    }

    input.addEventListener('input', () => setSelector(input.value));
    widen.addEventListener('click', () => {
      const parent = current?.parentElement;
      if (!parent || isRoot(parent)) return;
      history.push(current);
      select(parent, true);
    });
    narrow.addEventListener('click', () => {
      const previous = history.pop();
      if (previous) select(previous, true);
    });
    cancel.addEventListener('click', close);
    ok.addEventListener('click', confirm);

    // Typing in the panel must not trigger the page's keyboard shortcuts.
    for (const type of ['keydown', 'keyup', 'keypress']) {
      card.addEventListener(type, (e) => e.stopPropagation());
    }

    // The catcher covers the viewport, so the page (and any iframe) never sees
    // the pointer while picking; the element is resolved from coordinates.
    let pointer = null;
    catcher.addEventListener('mousemove', (e) => {
      pointer = { x: e.clientX, y: e.clientY };
      hovered = elementAt(e.clientX, e.clientY);
    });
    catcher.addEventListener('mouseleave', () => {
      pointer = null;
      hovered = null;
    });

    // The catcher takes the wheel too, and from there only the viewport
    // scrolls. A page that scrolls inside a container of its own would be
    // stuck, so the scroll is handed to whatever is under the pointer.
    catcher.addEventListener(
      'wheel',
      (e) => {
        // Ctrl + wheel and a trackpad pinch zoom the page instead.
        if (e.ctrlKey) return;
        const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1;
        let dx = e.deltaX * unit;
        let dy = e.deltaY * unit;
        if (e.shiftKey && !dx) [dx, dy] = [dy, 0];
        if (scrollUnder(e.clientX, e.clientY, dx, dy)) e.preventDefault();
      },
      { passive: false },
    );

    // Scrolling moves the page under a pointer that stays where it is.
    document.addEventListener(
      'scroll',
      () => {
        if (pointer) hovered = elementAt(pointer.x, pointer.y);
      },
      { capture: true, passive: true, signal: ctl.signal },
    );
    catcher.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      const el = elementAt(e.clientX, e.clientY);
      if (el) select(el);
    });

    // After a right-click inside an iframe the keyboard focus is in that
    // frame, and Enter / Esc would never reach this document.
    if (document.activeElement?.matches('iframe, frame, object, embed')) input.focus({ preventScroll: true });

    const capture = { capture: true, signal: ctl.signal };
    window.addEventListener(
      'keydown',
      (e) => {
        // Only real key presses may confirm; a page script must not be able to.
        if (!e.isTrusted || e.isComposing || e.keyCode === 229) return;
        const onPanelButton = e.target === host && shadow.activeElement?.localName === 'button';
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          close();
        } else if (e.key === 'Enter' && !onPanelButton) {
          e.preventDefault();
          e.stopImmediatePropagation();
          confirm();
        }
      },
      capture,
    );

    const pool = [];
    function place(box, rect) {
      box.style.cssText = `display:block;transform:translate(${rect.left}px,${rect.top}px);width:${rect.width}px;height:${rect.height}px`;
    }
    let frame = 0;
    function draw() {
      frame = requestAnimationFrame(draw);
      let used = 0;
      for (const el of matches) {
        if (used >= MAX_BOXES) break;
        const rect = el.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        pool[used] ??= boxLayer.appendChild(h('div', { className: 'box' }));
        place(pool[used++], rect);
      }
      for (let i = used; i < pool.length; i++) pool[i].style.display = 'none';
      if (hovered?.isConnected && !matches.includes(hovered)) place(hoverBox, hovered.getBoundingClientRect());
      else hoverBox.style.display = 'none';
    }

    if (initial?.isConnected && !isRoot(initial)) {
      select(initial);
    } else {
      setSelector('');
      widen.disabled = narrow.disabled = true;
      hint.textContent = t('hintPick');
    }
    draw();
  }
})();
