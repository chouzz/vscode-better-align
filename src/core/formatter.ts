import {
    CompiledLanguageRules,
    compileLanguageRules,
    DEFAULT_LANGUAGE_CONFIGS,
    FALLBACK_CONFIG,
    getLanguageSyntaxConfig,
    resolveEffectiveLanguageId,
} from './languageRules';
import { tokenizeLine } from './tokenizer';
import {
    ConfigProvider,
    LanguageSyntaxConfig,
    LineInfo,
    LineRange,
    LineReplacement,
    SelectionLike,
    TextDocumentLike,
    TokenType,
} from './types';
import { displayWidth, snapToTabStop } from './width';

export { DEFAULT_LANGUAGE_CONFIGS, FALLBACK_CONFIG };

const REG_WS = /\s/;

export const DEFAULT_SURROUND_SPACE: Record<string, any> = {
    colon: [0, 1],
    assignment: [1, 1],
    comment: 2,
    arrow: [1, 1],
    from: [1, 1],
};

export function whitespace(count: number): string {
    if (!Number.isFinite(count) || count <= 0) {
        return '';
    }
    return ' '.repeat(Math.floor(count));
}

export class CoreFormatter {
    public computeReplacements(
        document: TextDocumentLike,
        selections: SelectionLike[],
        config: ConfigProvider,
    ): LineReplacement[] {
        const ranges = this.getLineRanges(document, selections, config);
        const replacements: LineReplacement[] = [];

        for (const range of ranges) {
            const formatted = this.format(range, config);
            const infos = range.infos;
            const lastline = infos[infos.length - 1].line;
            replacements.push({
                startLine: infos[0].line.lineNumber,
                endLine: lastline.lineNumber,
                endChar: lastline.text.length,
                text: formatted.join(document.eol),
            });
        }

        return replacements;
    }

    public getLineRanges(
        document: TextDocumentLike,
        selections: SelectionLike[],
        config: ConfigProvider,
    ): LineRange[] {
        const ranges: LineRange[] = [];
        selections.forEach((sel) => {
            const indentBase = config.get<string>('indentBase', 'firstline');
            const importantIndent = indentBase === 'dontchange';

            if (sel.isSingleLine) {
                ranges.push(this.narrow(document, config, 0, document.lineCount - 1, sel.activeLine, importantIndent));
            } else {
                let start = sel.startLine;
                const end = sel.endLine;

                while (true) {
                    const res = this.narrow(document, config, start, end, start, importantIndent);
                    const lastLine = res.infos[res.infos.length - 1];

                    if (lastLine.line.lineNumber > end) {
                        break;
                    }

                    if (res.infos[0] && res.infos[0].sgfntTokenType !== TokenType.Invalid) {
                        ranges.push(res);
                    }

                    if (lastLine.line.lineNumber === end) {
                        break;
                    }

                    start = lastLine.line.lineNumber + 1;
                }
            }
        });
        return ranges;
    }

    public getLanguageConfig(languageId: string, config: ConfigProvider): LanguageSyntaxConfig {
        return getLanguageSyntaxConfig(languageId, config);
    }

    public tokenize(
        document: TextDocumentLike,
        config: ConfigProvider,
        line: number,
        cachedRules?: CompiledLanguageRules,
    ): LineInfo {
        const rules = cachedRules ?? compileLanguageRules(resolveEffectiveLanguageId(document, line), config);
        return tokenizeLine(document.lineAt(line), rules);
    }

    public format(range: LineRange, config: ConfigProvider): string[] {
        // 0. Remove indentation and trailing whitespace
        const indentBase = config.get<string>('indentBase', 'firstline');
        let anchorLine = range.infos[0];

        if (indentBase === 'activeline') {
            for (const info of range.infos) {
                if (info.line.lineNumber === range.anchor) {
                    anchorLine = info;
                    break;
                }
            }
        }
        if (!anchorLine.tokens.length) {
            return [];
        }

        const anchorIndent =
            anchorLine.tokens[0].type === TokenType.Whitespace ? anchorLine.tokens[0].text : '';

        let minIndentLen = Infinity;
        let minIndentText = '';
        for (const info of range.infos) {
            if (!info.tokens.length) {
                continue;
            }
            const leadingWs = info.tokens[0].type === TokenType.Whitespace ? info.tokens[0].text : '';
            const firstNonSpaceCharIndex = info.line.text.search(/\S/);
            if (firstNonSpaceCharIndex >= 0 && leadingWs.length < minIndentLen) {
                minIndentLen = leadingWs.length;
                minIndentText = leadingWs;
            }
            if (info.tokens[0].type === TokenType.Whitespace) {
                info.tokens.shift();
            }
            if (info.tokens.length > 1 && info.tokens[info.tokens.length - 1].type === TokenType.Whitespace) {
                info.tokens.pop();
            }
        }

        const indentation =
            indentBase === 'activeline' || indentBase === 'dontchange' ? anchorIndent : minIndentText;

        // Pure standalone comment block: align all comment lines to base indentation (idempotent)
        const isPureCommentBlock =
            range.infos.length > 0 &&
            range.infos.every((info) => info.tokens.length === 1 && info.tokens[0].type === TokenType.Comment);
        if (isPureCommentBlock) {
            return range.infos.map((info) => indentation + info.tokens[0].text);
        }

        const alignFirstWord = config.get<boolean>('alignFirstWord', true);
        const alignComma = config.get<boolean>('alignComma', false);

        // 1. Special treatment for Word-Word-Operator (e.g. var abc = )
        // Only apply when enabled and when the left-hand side is a simple 1-or-2-word declaration
        // (no inline commas like tuple unpacking, and no 3+ word expressions).
        let canAlignFirstWord = alignFirstWord;
        let firstWordLength = 0;
        if (canAlignFirstWord) {
            for (const info of range.infos) {
                let count = 0;
                for (const token of info.tokens) {
                    if (token.type === info.sgfntTokenType) {
                        count = -count;
                        break;
                    }
                    if (token.type === TokenType.Comma) {
                        canAlignFirstWord = false;
                        break;
                    }
                    if (token.type === TokenType.Block) {
                        continue;
                    }
                    if (token.type !== TokenType.Whitespace) {
                        ++count;
                    }
                }
                if (!canAlignFirstWord) {
                    break;
                }
                if (count < -2) {
                    // 3+ words before operator (e.g. `constexpr auto NaN = ...`): skip first-word alignment
                    canAlignFirstWord = false;
                    break;
                }
                if (count === -2) {
                    firstWordLength = Math.max(firstWordLength, displayWidth(info.tokens[0].text));
                }
            }
        }

        if (canAlignFirstWord && firstWordLength > 0) {
            const wordSpace = {
                type: TokenType.Insertion,
                text: whitespace(firstWordLength + 1),
            };
            const oneSpace = { type: TokenType.Insertion, text: ' ' };

            for (const info of range.infos) {
                let count = 0;
                for (const token of info.tokens) {
                    if (token.type === info.sgfntTokenType) {
                        count = -count;
                        break;
                    }
                    if (token.type === TokenType.Block) {
                        continue;
                    }
                    if (token.type !== TokenType.Whitespace) {
                        ++count;
                    }
                }

                if (count === -1) {
                    info.tokens.unshift(wordSpace);
                } else if (count < -1) {
                    if (info.tokens[1].type === TokenType.Whitespace) {
                        info.tokens[1] = oneSpace;
                    } else if (info.tokens[0].type === TokenType.CommaAsWord) {
                        info.tokens.splice(1, 0, oneSpace);
                    }
                    const firstTokenWidth = displayWidth(info.tokens[0].text);
                    if (firstTokenWidth !== firstWordLength) {
                        const ws = {
                            type: TokenType.Insertion,
                            text: whitespace(firstWordLength - firstTokenWidth),
                        };
                        if (info.tokens[0].type === TokenType.CommaAsWord) {
                            info.tokens.unshift(ws);
                        } else {
                            info.tokens.splice(1, 0, ws);
                        }
                    }
                }
            }
        }

        // 2. Remove whitespace surrounding operator
        for (const info of range.infos) {
            let i = 1;
            while (i < info.tokens.length) {
                if (
                    info.tokens[i].type === info.sgfntTokenType ||
                    (alignComma && info.tokens[i].type === TokenType.Comma)
                ) {
                    if (info.tokens[i - 1].type === TokenType.Whitespace) {
                        info.tokens.splice(i - 1, 1);
                        --i;
                    }
                    if (info.tokens[i + 1] && info.tokens[i + 1].type === TokenType.Whitespace) {
                        info.tokens.splice(i + 1, 1);
                    }
                }
                ++i;
            }
        }

        // 3. Align
        const configOP = config.get<string>('operatorPadding', 'right');
        const configWS = config.get<Record<string, any>>('surroundSpace', DEFAULT_SURROUND_SPACE);
        const alignToTabStop = config.get<boolean>('alignToTabStop', false);
        const tabSize = config.get<number>('tabSize', 4);
        const commentColumn = config.get<number>('commentColumn', 0);
        const stt = TokenType[range.infos[0].sgfntTokenType].toLowerCase();
        const configSTT = configWS[stt] || DEFAULT_SURROUND_SPACE[stt];
        const configComment = configWS['comment'] ?? DEFAULT_SURROUND_SPACE['comment'];

        const rangeSize = range.infos.length;
        const column = new Array<number>(rangeSize).fill(0);
        const result = new Array<string>(rangeSize).fill(indentation);

        let exceed = 0;
        let resultSize = 0;

        while (exceed < rangeSize) {
            let operatorSize = 0;

            // First pass: for each line, scan until we reach the next operator
            for (let l = 0; l < rangeSize; ++l) {
                let i = column[l];
                const info = range.infos[l];
                const tokenSize = info.tokens.length;

                if (i === -1) {
                    continue;
                }

                let end = tokenSize;
                let res = result[l];

                if (tokenSize > 1 && info.tokens[tokenSize - 1].type === TokenType.Comment) {
                    if (tokenSize > 2 && info.tokens[tokenSize - 2].type === TokenType.Whitespace) {
                        end = tokenSize - 2;
                    } else {
                        end = tokenSize - 1;
                    }
                }

                for (; i < end; ++i) {
                    const token = info.tokens[i];
                    if (
                        token.type === info.sgfntTokenType ||
                        (alignComma && token.type === TokenType.Comma && i !== 0)
                    ) {
                        operatorSize = Math.max(operatorSize, displayWidth(token.text));
                        break;
                    } else {
                        res += token.text;
                    }
                }

                result[l] = res;
                if (i < end) {
                    resultSize = Math.max(resultSize, displayWidth(res, tabSize));
                }

                if (i === end) {
                    ++exceed;
                    column[l] = -1;
                    info.tokens.splice(0, end);
                } else {
                    column[l] = i;
                }
            }

            // Second pass: align
            for (let l = 0; l < rangeSize; ++l) {
                const i = column[l];
                if (i === -1) {
                    continue;
                }

                const info = range.infos[l];
                let res = result[l];

                const rawOp = info.tokens[i].text;
                const opWidth = displayWidth(rawOp, tabSize);
                let op = rawOp;
                if (opWidth < operatorSize) {
                    if (configOP === 'right') {
                        op = whitespace(operatorSize - opWidth) + op;
                    } else {
                        op = op + whitespace(operatorSize - opWidth);
                    }
                }

                const resWidth = displayWidth(res, tabSize);
                let padding = '';
                if (resultSize > resWidth) {
                    padding = whitespace(resultSize - resWidth);
                }

                if (alignComma && info.tokens[i].type === TokenType.Comma) {
                    res += op;
                    if (i < info.tokens.length - 1) {
                        res += padding + ' ';
                    }
                } else if (info.tokens.length === 1 && info.tokens[0].type === TokenType.Comment) {
                    exceed++;
                    break;
                } else {
                    if (configSTT[0] < 0) {
                        if (configSTT[1] < 0) {
                            let z = res.length - 1;
                            while (z >= 0) {
                                const ch = res.charAt(z);
                                if (ch.match(REG_WS)) {
                                    break;
                                }
                                --z;
                            }
                            res = res.substring(0, z + 1) + padding + res.substring(z + 1) + op;
                        } else {
                            // Stick operator directly to left-hand word; place operator-width delta in right padding (#117)
                            res = res + rawOp;
                            if (i < info.tokens.length - 1) {
                                res += whitespace(resultSize - resWidth + (operatorSize - opWidth));
                            }
                        }
                    } else {
                        const targetOpCol = alignToTabStop
                            ? snapToTabStop(resultSize + configSTT[0], tabSize)
                            : resultSize + configSTT[0];
                        res = res + whitespace(targetOpCol - resWidth) + op;
                    }
                    if (configSTT[1] > 0) {
                        res += whitespace(configSTT[1]);
                    }
                }

                result[l] = res;
                column[l] = i + 1;
            }
        }

        // 4. Align trailing comment
        if (configComment < 0) {
            for (let l = 0; l < rangeSize; ++l) {
                const info = range.infos[l];
                for (const token of info.tokens) {
                    result[l] += token.text;
                }
            }
        } else {
            resultSize = 0;
            for (const res of result) {
                resultSize = Math.max(displayWidth(res, tabSize), resultSize);
            }
            let targetCommentCol = Math.max(resultSize + configComment, commentColumn > 0 ? commentColumn : 0);
            if (alignToTabStop) {
                targetCommentCol = snapToTabStop(targetCommentCol, tabSize);
            }
            for (let l = 0; l < rangeSize; ++l) {
                const info = range.infos[l];
                if (info.tokens.length) {
                    const res = result[l];
                    result[l] =
                        res +
                        whitespace(targetCommentCol - displayWidth(res, tabSize)) +
                        info.tokens.pop()?.text;
                }
            }
        }

        return result;
    }

    protected hasPartialToken(info: LineInfo): boolean {
        for (let j = info.tokens.length - 1; j >= 0; --j) {
            const lastT = info.tokens[j];
            if (
                lastT.type === TokenType.PartialBlock ||
                lastT.type === TokenType.EndOfBlock ||
                lastT.type === TokenType.PartialString
            ) {
                return true;
            }
        }
        return false;
    }

    protected hasSameIndent(info1: LineInfo, info2: LineInfo): boolean {
        const t1 = info1.tokens[0];
        const t2 = info2.tokens[0];

        if (t1.type === TokenType.Whitespace) {
            if (t1.text === t2.text) {
                return true;
            }
        } else if (t2.type !== TokenType.Whitespace) {
            return true;
        }

        return false;
    }

    protected arrayAnd(array1: TokenType[], array2: TokenType[]): TokenType[] {
        const res: TokenType[] = [];
        const map: Record<string, boolean> = {};
        for (let i = 0; i < array1.length; ++i) {
            map[array1[i]] = true;
        }
        for (let i = 0; i < array2.length; ++i) {
            if (map[array2[i]]) {
                res.push(array2[i]);
            }
        }
        return res;
    }

    protected narrow(
        document: TextDocumentLike,
        config: ConfigProvider,
        start: number,
        end: number,
        anchor: number,
        importantIndent: boolean,
    ): LineRange {
        const effectiveLang = resolveEffectiveLanguageId(document, anchor);
        const compiledRules = compileLanguageRules(effectiveLang, config);
        const anchorToken = this.tokenize(document, config, anchor, compiledRules);
        const range: LineRange = { anchor, infos: [anchorToken] };

        let tokenTypes = anchorToken.sgfntTokens;

        if (anchorToken.sgfntTokens.length === 0) {
            return range;
        }

        if (this.hasPartialToken(anchorToken)) {
            return range;
        }

        let i = anchor - 1;
        while (i >= start) {
            if (
                (document.languageId === 'markdown' || document.languageId === 'php') &&
                resolveEffectiveLanguageId(document, i) !== effectiveLang
            ) {
                break;
            }
            const token = this.tokenize(document, config, i, compiledRules);

            if (this.hasPartialToken(token)) {
                break;
            }

            const tt = this.arrayAnd(tokenTypes, token.sgfntTokens);
            if (tt.length === 0) {
                break;
            }
            tokenTypes = tt;

            if (importantIndent && !this.hasSameIndent(anchorToken, token)) {
                break;
            }

            range.infos.unshift(token);
            --i;
        }

        i = anchor + 1;
        while (i <= end) {
            if (
                (document.languageId === 'markdown' || document.languageId === 'php') &&
                resolveEffectiveLanguageId(document, i) !== effectiveLang
            ) {
                break;
            }
            const token = this.tokenize(document, config, i, compiledRules);

            const tt = this.arrayAnd(tokenTypes, token.sgfntTokens);
            if (tt.length === 0) {
                break;
            }
            tokenTypes = tt;

            if (importantIndent && !this.hasSameIndent(anchorToken, token)) {
                break;
            }

            if (this.hasPartialToken(token)) {
                range.infos.push(token);
                break;
            }

            range.infos.push(token);
            ++i;
        }

        let sgt: TokenType;
        if (tokenTypes.indexOf(TokenType.Assignment) >= 0) {
            sgt = TokenType.Assignment;
        } else {
            sgt = tokenTypes[0];
        }
        for (const info of range.infos) {
            info.sgfntTokenType = sgt;
        }

        return range;
    }
}
