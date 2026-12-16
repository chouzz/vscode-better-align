# Better Align for Visual Studio Code

[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![GitHub Release](https://flat.badgen.net/github/release/chouzz/vscode-better-align)](https://github.com/chouzz/vscode-better-align/releases)
[![Visual Studio Marketplace Version](https://flat.badgen.net/vs-marketplace/v/Chouzz.vscode-better-align)](https://marketplace.visualstudio.com/items?itemName=Chouzz.vscode-better-align)
[![Visual Studio Marketplace Installs](https://flat.badgen.net/vs-marketplace/i/Chouzz.vscode-better-align)](https://marketplace.visualstudio.com/items?itemName=Chouzz.vscode-better-align)
[![GitHub Actions Workflow](https://github.com/chouzz/vscode-better-align/actions/workflows/CI.yaml/badge.svg)](https://github.com/chouzz/vscode-better-align/actions/workflows/CI.yaml)

> **Better vertical alignment with or without selection in any language, for any characters, words, or regular expressions.**

---

## ✨ Features

- 🌐 **Multi-language & Context-Aware** — Table-driven syntax rules for 40+ languages (including JS/TS/JSX/TSX, PHP, Python, C/C++, Rust, Go, PowerShell, VHDL, LaTeX, XAML, Markdown fenced code blocks, and more)
- 🎯 **Smart Alignment** — Align with or without text selection
- 🔤 **Align by Any Character / Pattern** — Align by any literal character, word, or `/regex/` (including commas inside parentheses, chained `->` calls, and multiple attributes per line)
- 💬 **Comments-Only & Ruler Alignment** — Align trailing comments without touching code, optionally aligned to a fixed column or `editor.rulers`
- 🀄 **CJK / Fullwidth Visual Width** — Accurate monospace column alignment for Chinese, Japanese, Korean, and fullwidth characters
- 🔒 **100% Offline** — Zero telemetry and zero outbound network requests

---

## 🚀 Usage

Place your cursor on the block you want to align (or select multiple lines), then run one of the commands:

| Command | Shortcut | Description |
| :--- | :--- | :--- |
| **Align** (`vscode-better-align.align`) | `Alt + A` (`Option + A` on Mac) | Auto-detect operators (`=`, `:`, `=>`, `from`, etc.) and trailing comments |
| **Align by Character / Pattern** (`vscode-better-align.alignBy`) | Command Palette | Prompt for any literal character, word, or `/regex/` (e.g. `,`, `->`, `<`, `#`, `/\s+(?=\w+=)/`) |
| **Align Comments Only** (`vscode-better-align.alignComments`) | Command Palette | Align trailing comments using the active language's comment syntax without altering code |

---

## 📸 Demo

![Auto-align Characters](https://github.com/chouzz/vscode-better-align/blob/main/images/auto-align-characters.gif)

---

## ⚙️ Configuration

### `betterAlign.surroundSpace`

Control the spacing around alignment operators.

```jsonc
"betterAlign.surroundSpace": {
  "colon":      [0, 1],  // [left space, right space]
  "assignment": [1, 1],  // [left space, right space]
  "arrow":      [1, 1],  // [left space, right space]
  "from":       [1, 1],  // [left space, right space]
  "comment":    2        // Space between code and trailing comment (negative = do not align)
}
```

Use `-1` for the left spacing (e.g. `"colon": [-1, 1]`) to keep the operator attached to the left-hand identifier while aligning the right-hand side.

### Additional Settings

| Setting | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `betterAlign.operatorPadding` | `"left" \| "right"` | `"right"` | Where to insert padding when aligning operators of different lengths (e.g. `=` and `+=`). |
| `betterAlign.indentBase` | `"firstline" \| "activeline" \| "dontchange"` | `"firstline"` | Base indentation strategy for aligned blocks. |
| `betterAlign.alignAfterTypeEnter` | `boolean` | `false` | Automatically align after pressing `Enter` (ignores Undo/Redo and multi-line pastes). |
| `betterAlign.alignFirstWord` | `boolean` | `true` | Align the second word in simple two-word declarations (e.g. `var abc = 1` with `def = 2`). Set to `false` to keep left-hand sides strictly left-aligned. |
| `betterAlign.alignComma` | `boolean` | `false` | Also align inline commas as secondary columns during standard `Align`. |
| `betterAlign.alignToTabStop` | `boolean` | `false` | Snap aligned operators and trailing comments to multiples of `editor.tabSize`. |
| `betterAlign.commentColumn` | `number` | `0` | Minimum 0-based column at which to align trailing comments (e.g. `80`). `0` aligns relative to the longest line. |
| `betterAlign.alignCommentToRuler` | `boolean` | `false` | When `true` and `betterAlign.commentColumn` is `0`, align trailing comments to the first column in `editor.rulers`. |
| `betterAlign.languageConfigs` | `object` | `{}` | Language-specific comment and operator overrides keyed by VS Code language ID. |

### `betterAlign.languageConfigs` Example

Override comment syntax or custom operators for any VS Code language ID (for example, GDScript or a custom DSL):

```jsonc
"betterAlign.languageConfigs": {
  "gdscript": {
    "lineComments": ["##", "#"],
    "blockComments": []
  },
  "my-dsl": {
    "lineComments": ["#"],
    "blockComments": [],
    "operators": [
      { "text": "~>", "type": "Arrow" }
    ]
  }
}
```

---

## 🔄 Upgrading from Original `better-align` or `v1.x`

- **From `WarWithinMe.better-align`**: `chouzz.vscode-better-align` is a drop-in replacement—your existing `betterAlign.*` settings work without changes.
- **From `v1.x` to `v2.0`**:
  - Telemetry has been completely removed.
  - Implicit inline comma alignment (`betterAlign.alignComma`) now defaults to `false` to prevent unexpected spacing in SQL, PowerShell, and function calls. Set `"betterAlign.alignComma": true` to restore `v1.x` behavior, or use **Align by Character / Pattern** with `,`.

---

## 🐛 Issues & Contribution

- **Found a bug?** [Open an issue](https://github.com/chouzz/vscode-better-align/issues)
- **Want to contribute?** [Fork the repo](https://github.com/chouzz/vscode-better-align) and submit a pull request

---

## 📄 License

This work is licensed under the [Apache License 2.0](https://opensource.org/licenses/Apache-2.0).

---

## 🙏 Credits

The codebase is based on [better-align](https://github.com/WarWithinMe/better-align).
Special thanks to [@WarWithinMe](https://github.com/WarWithinMe).
