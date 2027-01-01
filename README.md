<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="Kakusu icon" />

# Kakusu

**Right-click anything on a web page to hide it. It stays hidden on that site.**

_Kakusu (隠す) is Japanese for "to hide"._

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4)
![Chrome 114+](https://img.shields.io/badge/Chrome-114%2B-4285F4?logo=googlechrome&logoColor=white)
![Dependencies: none](https://img.shields.io/badge/dependencies-none-2ea44f)
![No build step](https://img.shields.io/badge/build-not%20needed-2ea44f)
[![License: MIT](https://img.shields.io/badge/license-MIT-2ea44f)](LICENSE)

English | [日本語](README.ja.md) | [한국어](README.ko.md) | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md)

</div>

---

Cookie banners that never go away, "recommended for you" sidebars, sticky headers, a chat bubble covering the button you need. Kakusu removes them with one right-click and remembers your choice for the next visit.

It is a small Chrome extension written in plain JavaScript. It has no dependencies, needs no build step, and makes no network requests.

## How it works

1. **Right-click** the element you want gone and choose **Hide this element**.
2. **Adjust** the selection if needed: expand to the parent element, or edit the CSS selector directly. Every element the rule will hide is highlighted as you go.
3. Press **Enter**. The element disappears and stays hidden every time you visit that site.

Changed your mind? Click **Undo** in the confirmation toast. Later on, open the picker again or the toolbar popup: both list what is hidden on the site, with a **Delete** button for each rule.

## Features

- **Visual picker.** Hover to preview, click to select, and see a live count of matching elements.
- **Expand to parent / Back.** Grow the selection step by step when the element you clicked is too small, and step back if you go too far.
- **Editable selectors.** The generated CSS selector is shown in a text field, so you can hand-tune it.
- **Selectors that last.** The generator prefers stable ids and class names and skips ones that look auto-generated (`item-83920`) or describe temporary state (`active`, `is-open`).
- **Per-site rules.** The picker and the toolbar popup list the rules for the current site. The options page lists every rule for every site. Deleting a rule shows the element again right away.
- **Works with iframes.** Right-clicking inside an embedded frame selects the frame itself.
- **Can't break the page.** A rule that would hide `<html>` or `<body>` is rejected.
- **Localized.** English, Japanese, Korean, Simplified Chinese and Traditional Chinese, following the browser's UI language.

### Keyboard

| Key     | Action                       |
| ------- | ---------------------------- |
| `Enter` | Save the rule and hide       |
| `Esc`   | Close the picker, save nothing |

## Install

Kakusu is loaded as an unpacked extension.

1. Clone the repository:
   ```sh
   git clone https://github.com/dongri/kakusu.git
   ```
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the `kakusu` folder.

Requires Chrome 114 or later.

## Where your rules are stored

Rules are saved in `chrome.storage.local`, inside your browser profile. Each site has one entry: the key is `site:` plus the hostname, and the value is a list of CSS selectors.

```json
{
  "site:www.example.com": ["#sidebar", "div.promo-banner"]
}
```

- **Rules are per hostname.** `example.com`, `www.example.com` and `blog.example.com` each have their own rules.
- **A rule applies to every page on that hostname**, whatever the path, protocol or port.
- **Only selectors are stored.** Kakusu does not record page content or the URLs you visit.
- **Rules are not synced** between devices or Chrome profiles, and they are deleted when you remove the extension.

## Privacy and permissions

Kakusu makes no network requests. It has no analytics, no remote code, and no account.

| Permission                        | Why it is needed                                                                                 |
| --------------------------------- | ------------------------------------------------------------------------------------------------ |
| `contextMenus`                    | Adds **Hide this element** to the right-click menu.                                              |
| `storage`                         | Saves your hide rules in the browser.                                                            |
| `activeTab`, `scripting`          | Starts the picker in a tab that was already open when the extension was installed or updated.    |
| Content script on `http`/`https`  | Applies your rules as each page starts loading, and notes which element you right-clicked.       |

## Design notes

A few decisions that are worth knowing about if you read the code.

- **A rule can only ever hide.** A saved selector is never pasted into a stylesheet as text. It is parsed as a single CSS rule and re-serialized by the browser, so the only thing it can become is `<selector> { display: none !important }`. An unclosed comment, an at-rule or extra braces cannot inject other CSS.
- **Pages can't drive the picker.** Synthetic events are ignored, so a page script cannot confirm a rule on your behalf.
- **The UI is isolated from the page.** The picker lives in a closed shadow root in the browser's top layer, so site styles don't leak in and it stays above fullscreen elements and dialogs.
- **Rules survive page rebuilds.** If a page replaces its `<html>` element (hydration, `document.write`), the style is re-attached.

## Limitations

- Kakusu hides elements with CSS. It does not block network requests, so it is not an ad blocker: hidden content is still downloaded.
- Elements inside an iframe can't be hidden individually. You can hide the whole frame.
- A site redesign can change its markup so that an old rule stops matching. Delete the rule and pick the element again.
- It doesn't run on browser pages such as `chrome://` URLs or the Chrome Web Store.
- There is no import, export or sync of rules yet.

## Development

There is nothing to install or build. Edit the files, then click the reload icon for Kakusu on `chrome://extensions` and refresh the page you are testing on.

| File            | Role                                                                   |
| --------------- | ---------------------------------------------------------------------- |
| `manifest.json` | Extension manifest (Manifest V3).                                      |
| `background.js` | Service worker: context menu, and starting the picker in a tab.        |
| `content.js`    | Applies saved rules, generates selectors, and renders the picker UI.   |
| `popup.html/js` | Toolbar popup: rules for the current site.                             |
| `options.html/js` | Options page: all rules for all sites.                               |
| `i18n.js`       | Translation helper shared by the popup and the options page.           |
| `ui.css`        | Styles for the popup and the options page.                             |
| `_locales/`     | Translations.                                                          |

## Contributing

Issues and pull requests are welcome.

To add a language, copy `_locales/en/messages.json` into a new folder named with the [locale code](https://developer.chrome.com/docs/extensions/reference/api/i18n#locales) and translate each `message` value. Leave the keys, the `description` fields and the `$COUNT$` placeholders as they are.

## License

[MIT](LICENSE)
