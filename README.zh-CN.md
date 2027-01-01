<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="Kakusu 图标" />

# Kakusu

**右键点击网页上碍眼的元素，把它隐藏。之后在这个网站上它会一直保持隐藏。**

_Kakusu（隠す）在日语中是“隐藏”的意思。_

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4)
![Chrome 114+](https://img.shields.io/badge/Chrome-114%2B-4285F4?logo=googlechrome&logoColor=white)
![Dependencies: none](https://img.shields.io/badge/dependencies-none-2ea44f)
![No build step](https://img.shields.io/badge/build-not%20needed-2ea44f)
[![License: MIT](https://img.shields.io/badge/license-MIT-2ea44f)](LICENSE)

[English](README.md) | [日本語](README.ja.md) | [한국어](README.ko.md) | 简体中文 | [繁體中文](README.zh-TW.md)

</div>

---

关不掉的 Cookie 横幅、“为你推荐”侧边栏、粘在屏幕上的顶栏、挡住按钮的聊天气泡。Kakusu 让你右键一次就能去掉它们，下次访问时也依然隐藏。

这是一个用原生 JavaScript 编写的小型 Chrome 扩展程序。没有依赖，不需要构建，也不发起任何网络请求。

## 使用方法

1. **右键点击**想去掉的元素，选择**隐藏此元素**。
2. 如有需要，**调整**选择范围：可以扩大到父元素，也可以直接修改 CSS 选择器。规则会隐藏的所有元素都会实时高亮显示。
3. 按 **Enter**。元素消失，之后每次打开这个网站时它都处于隐藏状态。

想反悔？保存后会弹出提示，点其中的**撤销**即可。以后想恢复时，再次打开选择面板或工具栏弹出窗口，两处都会列出该网站上已隐藏的内容，每条规则都有**删除**按钮。

## 功能

- **可视化选择。** 悬停预览，点击选中，并实时显示匹配元素的数量。
- **扩大到父元素 / 返回。** 点到的元素太小时可以一级一级扩大，扩得太大时可以退回。
- **选择器可编辑。** 生成的 CSS 选择器显示在输入框里，可以手动微调。
- **经久耐用的选择器。** 优先使用稳定的 id 和类名，跳过看起来是自动生成的名称（`item-83920`）和表示临时状态的名称（`active`、`is-open`）。
- **按网站管理规则。** 选择面板和工具栏弹出窗口列出当前网站的规则，选项页面列出所有网站的全部规则。删除规则后，对应元素会立即重新显示。
- **支持 iframe。** 在嵌入的框架内右键点击时，选中的是框架本身。
- **不会弄坏页面。** 会隐藏 `<html>` 或 `<body>` 的规则无法保存。
- **多语言。** 英语、日语、韩语、简体中文和繁体中文，跟随浏览器的界面语言。

### 键盘操作

| 按键    | 操作                 |
| ------- | -------------------- |
| `Enter` | 保存规则并隐藏       |
| `Esc`   | 关闭选择面板，不保存 |

## 安装

以未打包的扩展程序方式加载。

1. 克隆仓库：
   ```sh
   git clone https://github.com/dongri/kakusu.git
   ```
2. 在 Chrome 中打开 `chrome://extensions`。
3. 打开右上角的**开发者模式**。
4. 点击**加载未打包的扩展程序**（Load unpacked），选择 `kakusu` 文件夹。

需要 Chrome 114 或更高版本。

## 规则保存在哪里

规则保存在浏览器个人资料内的 `chrome.storage.local` 中。每个网站一条记录：键是 `site:` 加上主机名，值是 CSS 选择器数组。

```json
{
  "site:www.example.com": ["#sidebar", "div.promo-banner"]
}
```

- **规则以主机名为单位。** `example.com`、`www.example.com` 和 `blog.example.com` 各有各的规则。
- **同一主机名下的所有页面都适用**，不区分路径、协议和端口。
- **只保存选择器。** Kakusu 不记录页面内容，也不记录你访问过的网址。
- **规则不会同步**到其他设备或其他 Chrome 个人资料，移除扩展程序时会一并删除。

## 隐私与权限

Kakusu 不发起任何网络请求。没有统计分析，没有远程代码，也不需要账号。

| 权限                       | 用途                                                           |
| -------------------------- | -------------------------------------------------------------- |
| `contextMenus`             | 在右键菜单中添加**隐藏此元素**。                               |
| `storage`                  | 把隐藏规则保存在浏览器中。                                     |
| `activeTab`、`scripting`   | 在安装或更新扩展程序之前就已打开的标签页中启动选择面板。       |
| `http`/`https` 内容脚本    | 在页面开始加载时应用规则，并记下你右键点击的是哪个元素。       |

## 设计说明

阅读代码时值得了解的几项设计决定。

- **规则只能用来隐藏。** 保存的选择器不会以文本形式直接拼进样式表。它会被浏览器当作单条 CSS 规则解析并重新序列化，所以最终只可能是 `<选择器> { display: none !important }`。未闭合的注释、@规则或多余的花括号都无法注入其他 CSS。
- **页面无法操控选择面板。** 脚本合成的事件会被忽略，页面脚本不能替你确认规则。
- **界面与页面隔离。** 选择面板位于封闭的 Shadow DOM 中，并显示在浏览器的顶层，因此不受网站样式影响，也始终位于全屏元素和对话框之上。
- **页面重建后规则依然有效。** 如果页面替换了 `<html>` 元素（水合、`document.write`），样式会被重新挂上。

## 限制

- Kakusu 只是用 CSS 隐藏元素，并不拦截网络请求，所以它不是广告拦截器：被隐藏的内容仍然会被下载。
- 无法单独隐藏 iframe 内部的元素，但可以隐藏整个框架。
- 网站改版后标记结构可能变化，旧规则可能不再匹配。请删除该规则并重新选择元素。
- 在 `chrome://` 页面、Chrome 应用商店等浏览器自身的页面上无法运行。
- 暂不支持规则的导入、导出和同步。

## 开发

无需安装或构建任何东西。修改文件后，在 `chrome://extensions` 中点击 Kakusu 的重新加载图标，再刷新正在测试的页面即可。

| 文件              | 作用                                               |
| ----------------- | -------------------------------------------------- |
| `manifest.json`   | 扩展程序清单（Manifest V3）。                      |
| `background.js`   | Service Worker：右键菜单，以及在标签页中启动选择面板。 |
| `content.js`      | 应用已保存的规则、生成选择器、渲染选择面板界面。   |
| `popup.html/js`   | 工具栏弹出窗口：当前网站的规则。                   |
| `options.html/js` | 选项页面：所有网站的全部规则。                     |
| `i18n.js`         | 弹出窗口和选项页面共用的翻译辅助函数。             |
| `ui.css`          | 弹出窗口和选项页面的样式。                         |
| `_locales/`       | 翻译文件。                                         |

## 参与贡献

欢迎提交 Issue 和 Pull Request。

要添加一种语言，请把 `_locales/en/messages.json` 复制到以[语言区域代码](https://developer.chrome.com/docs/extensions/reference/api/i18n#locales)命名的新文件夹中，然后翻译每个 `message` 的值。键、`description` 字段和 `$COUNT$` 占位符请保持原样。

## 许可证

[MIT](LICENSE)
