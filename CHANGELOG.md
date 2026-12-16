# v2.0.0 [#](https://github.com/chouzz/vscode-better-align/releases/tag/v2.0.0)

### New Features
- Add **Align by Character / Pattern** (`vscode-better-align.alignBy`) command supporting arbitrary characters, words, `/regex/` patterns, bracket-interior commas, chained calls (`->`), and multi-attribute lines (#78, #106, #115, #122, #129, #133)
- Add **Align Comments Only** (`vscode-better-align.alignComments`) command to align trailing comments without altering code operators (#77)
- Add CJK / fullwidth visual display width calculation for accurate alignment of Chinese, Japanese, Korean, and wide characters (#51, #146)
- Add `betterAlign.alignToTabStop` option to snap aligned operators and comments to `editor.tabSize` multiples (#118)
- Add `betterAlign.commentColumn` and `betterAlign.alignCommentToRuler` options to align trailing comments to a fixed column or `editor.rulers` (#142)
- Add `betterAlign.alignFirstWord` (default: `true`) and `betterAlign.alignComma` (default: `false`) settings (#121, #135)
- Add Markdown fenced code block syntax detection (#148)
- Add language rules for VHDL (`<=`, `--`), LaTeX/TeX (`&`, `%`), PowerShell (`<# #>`), XAML, GDScript, and Verilog/SystemVerilog (#124, #128, #131, #149, #152)
- Support custom `operators` overrides in `betterAlign.languageConfigs` (#108)

### Bug Fixes & Improvements
- Reimplement tokenizer as a pre-compiled, longest-match-first, table-driven lexer supporting `??=`, `**=`, `<<=`, `>>=`, `>>>=`, `&&=`, `||=`, `!:` and preventing `<=` / `>=` comparison operators from splitting (#107, #108, #130)
- Add context-aware exclusion rules for URLs (`https://...`), CSS/SCSS nested pseudo-selectors (`&:hover`), XAML namespaces (`xmlns:x`, `x:Name`), and embedded HTML markup in PHP files (#79, #128, #144, #159)
- Fix standalone comment blocks (including `///` doc comments) shifting right on repeated alignment (#105, #120, #160)
- Fix `betterAlign.alignAfterTypeEnter` triggering on Undo/Redo, multi-line pastes, or re-entrant edits (#54, #160)
- Fix `indentBase: "activeline"` and preserve exact tab indentation in PHP and other languages (#73)
- Narrow `alignFirstWord` heuristic to avoid misaligning Python tuple unpacking and multi-keyword C++ declarations (#102, #116)
- Fix sticky-left operator alignment when `surroundSpace[op][0] < 0` (e.g., `"colon": [-1, 1]` with `?:` and `!:`) (#74, #117)
- Guard whitespace generation against negative counts to prevent `RangeError: Invalid array length` (#112)
- Remove legacy telemetry (`@vscode/extension-telemetry`) so the extension makes zero outbound network requests (#112)
- Decouple core alignment engine into pure TypeScript with a fast Node unit test suite

# v1.4.5 [#](https://github.com/chouzz/vscode-better-align/releases/tag/v1.4.5)

- Add support for 'from' keyword vertical alignment in TypeScript, TypeScript React, and JavaScript files

# v1.4.4 [#](https://github.com/chouzz/vscode-better-align/releases/tag/v1.4.4)

- Fix error in PHP

# v1.4.3 [#](https://github.com/chouzz/vscode-better-align/releases/tag/v1.4.3)

- CI: Update publishing workflow to use `HaaLeo/publish-vscode-extension@v2`, chain VSIX from Open VSX output, and remove redundant artifact download in release job
- Add language-aware comment support for multi-language alignment


# v1.4.2 [#](https://github.com/chouzz/vscode-better-align/releases/tag/v1.4.2)

- Fix assignment like C style

# v1.4.1 [#](https://github.com/chouzz/vscode-better-align/releases/tag/v1.4.1)

- Fix tab indentation replaced by space indentation
- Align command support `?:` operator

# v1.4.0 [#](https://github.com/chouzz/vscode-better-align/releases/tag/v1.4.0)

- Fix errors align with empty line
- Fix format with double colon
- Add support for three character operators
- Fix incorrect indent during align with blocks
- Add credit for origin author's contribution
- Don't edit file if there is no any changes
- Fix alignment with double slash comment
- Fix add spaces if double align codes

# v1.3.2 [#](https://github.com/chouzz/vscode-better-align/releases/tag/v1.3.2)

- Add support autohotkey syntax `:=`
- Update badges for vscode marketplace in readme

# v1.3.1 [#](https://github.com/chouzz/vscode-better-align/releases/tag/v1.3.1)

- Improve extension stability and quality
- Update Dependencies

# v1.3.0 [#](https://github.com/chouzz/vscode-better-align/releases/tag/v1.3.0)

- Fix commands broken if cursor in empty line
- Add web extension support

# v1.2.0 [#](https://github.com/chouzz/vscode-better-align/releases/tag/v1.2.0)

- Initial release
