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
import { displayWidth } from './width';

const REG_WS = /\s/;
const BRACKET_PAIR: Record<string, string> = {
    '{': '}',
    '[': ']',
    '(': ')',
};

// Default language syntax configurations
export const DEFAULT_LANGUAGE_CONFIGS: { [languageId: string]: LanguageSyntaxConfig } = {
    bash: { lineComments: ['#'], blockComments: [] },
    c: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    clojure: { lineComments: [';'], blockComments: [] },
    cpp: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    csharp: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    css: { lineComments: [], blockComments: [{ start: '/*', end: '*/' }] },
    dockerfile: { lineComments: ['#'], blockComments: [] },
    elm: { lineComments: ['--'], blockComments: [{ start: '{-', end: '-}' }] },
    fish: { lineComments: ['#'], blockComments: [] },
    go: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    haskell: { lineComments: ['--'], blockComments: [{ start: '{-', end: '-}' }] },
    html: { lineComments: [], blockComments: [{ start: '<!--', end: '-->' }] },
    ini: { lineComments: ['#', ';'], blockComments: [] },
    java: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    javascript: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    julia: { lineComments: ['#'], blockComments: [{ start: '#=', end: '=#' }] },
    kotlin: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    less: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    lisp: { lineComments: [';'], blockComments: [] },
    lua: { lineComments: ['--'], blockComments: [{ start: '--[[', end: ']]' }] },
    makefile: { lineComments: ['#'], blockComments: [] },
    matlab: { lineComments: ['%'], blockComments: [{ start: '%{', end: '%}' }] },
    perl: { lineComments: ['#'], blockComments: [] },
    php: { lineComments: ['//', '#'], blockComments: [{ start: '/*', end: '*/' }] },
    powershell: { lineComments: ['#'], blockComments: [] },
    python: { lineComments: ['#'], blockComments: [] },
    r: { lineComments: ['#'], blockComments: [] },
    ruby: { lineComments: ['#'], blockComments: [] },
    rust: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    scala: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    scheme: { lineComments: [';'], blockComments: [] },
    scss: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    shellscript: { lineComments: ['#'], blockComments: [] },
    sql: { lineComments: ['--'], blockComments: [{ start: '/*', end: '*/' }] },
    swift: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    toml: { lineComments: ['#'], blockComments: [] },
    typescript: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    vim: { lineComments: ['"'], blockComments: [] },
    xml: { lineComments: [], blockComments: [{ start: '<!--', end: '-->' }] },
    yaml: { lineComments: ['#'], blockComments: [] },
    zsh: { lineComments: ['#'], blockComments: [] },
};

// Fallback configuration for unknown languages
export const FALLBACK_CONFIG: LanguageSyntaxConfig = {
    lineComments: ['//'],
    blockComments: [{ start: '/*', end: '*/' }],
};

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
        const userLanguageConfigs = config.get<{ [key: string]: LanguageSyntaxConfig }>('languageConfigs', {});

        if (userLanguageConfigs[languageId]) {
            return userLanguageConfigs[languageId];
        }

        if (DEFAULT_LANGUAGE_CONFIGS[languageId]) {
            return DEFAULT_LANGUAGE_CONFIGS[languageId];
        }

        return FALLBACK_CONFIG;
    }

    public tokenize(document: TextDocumentLike, config: ConfigProvider, line: number): LineInfo {
        const textline = document.lineAt(line);
        const text = textline.text;
        let pos = 0;
        const lt: LineInfo = {
            line: textline,
            sgfntTokenType: TokenType.Invalid,
            sgfntTokens: [],
            tokens: [],
        };

        let lastTokenType = TokenType.Invalid;
        let tokenStartPos = -1;

        while (pos < text.length) {
            const char = text.charAt(pos);
            const next = text.charAt(pos + 1);
            const third = text.charAt(pos + 2);

            let currTokenType: TokenType;
            let nextSeek = 1;

            // Tokens order are important
            if (char.match(REG_WS)) {
                currTokenType = TokenType.Whitespace;
            } else if (char === '"' || char === "'" || char === '`') {
                currTokenType = TokenType.String;
            } else if (char === '{' || char === '(' || char === '[') {
                currTokenType = TokenType.Block;
            } else if (char === '}' || char === ')' || char === ']') {
                currTokenType = TokenType.EndOfBlock;
            } else if (this.isCommentStart(document.languageId, config, text, pos)) {
                currTokenType = TokenType.Comment;
            } else if (char === ',') {
                if (lt.tokens.length === 0 || (lt.tokens.length === 1 && lt.tokens[0].type === TokenType.Whitespace)) {
                    currTokenType = TokenType.CommaAsWord; // Comma-first style
                } else {
                    currTokenType = TokenType.Comma;
                }
            } else if (char === '<' && next === '=' && third === '>') {
                currTokenType = TokenType.Spaceship;
                nextSeek = 3;
            } else if (char === '<' && next === '?' && third === '=') {
                currTokenType = TokenType.PHPShortEcho;
                nextSeek = 3;
            } else if (char === '=' && next === '>') {
                currTokenType = TokenType.Arrow;
                nextSeek = 2;
            } else if (
                (char === '+' ||
                    char === '-' ||
                    char === '*' ||
                    char === '/' ||
                    char === '%' ||
                    char === '~' ||
                    char === '|' ||
                    char === '^' ||
                    char === '.' ||
                    char === ':' ||
                    char === '!' ||
                    char === '&' ||
                    char === '=') &&
                next === '='
            ) {
                currTokenType = TokenType.Assignment;
                nextSeek = third === '=' ? 3 : 2;
            } else if (char === '=' && next !== '=') {
                currTokenType = TokenType.Assignment;
            } else if (char === ':' && next === ':') {
                currTokenType = TokenType.Word;
                nextSeek = 2;
            } else if ((char === ':' && next !== ':') || (char === '?' && next === ':')) {
                currTokenType = TokenType.Colon;
            } else {
                currTokenType = TokenType.Word;
            }

            if (currTokenType !== lastTokenType) {
                if (tokenStartPos !== -1) {
                    lt.tokens.push({
                        type: lastTokenType,
                        text: textline.text.substring(tokenStartPos, pos),
                    });
                }

                lastTokenType = currTokenType;
                tokenStartPos = pos;

                if (
                    lastTokenType === TokenType.Assignment ||
                    lastTokenType === TokenType.Colon ||
                    lastTokenType === TokenType.Arrow ||
                    lastTokenType === TokenType.Comment
                ) {
                    if (!lt.sgfntTokens.includes(lastTokenType)) {
                        lt.sgfntTokens.push(lastTokenType);
                    }
                }
            }

            // Skip to end of string
            if (currTokenType === TokenType.String) {
                ++pos;
                while (pos < text.length) {
                    const quote = text.charAt(pos);
                    if (quote === char && text.charAt(pos - 1) !== '\\') {
                        break;
                    }
                    ++pos;
                }
                if (pos >= text.length) {
                    lastTokenType = TokenType.PartialString;
                }
            }

            // Skip to end of block
            if (currTokenType === TokenType.Block) {
                ++pos;
                let bracketCount = 1;
                while (pos < text.length) {
                    const bracket = text.charAt(pos);
                    if (bracket === char) {
                        ++bracketCount;
                    } else if (bracket === BRACKET_PAIR[char] && text.charAt(pos - 1) !== '\\') {
                        if (bracketCount === 1) {
                            break;
                        } else {
                            --bracketCount;
                        }
                    }
                    ++pos;
                }
                if (pos >= text.length) {
                    lastTokenType = TokenType.PartialBlock;
                }
            }

            // Handle comment consumption
            if (currTokenType === TokenType.Comment) {
                const commentResult = this.consumeComment(document.languageId, config, text, pos);
                pos = commentResult.endPos;
                if (commentResult.isPartial) {
                    lastTokenType = TokenType.Comment;
                } else if (commentResult.isBlock && commentResult.endPos < text.length) {
                    currTokenType = TokenType.Word;
                }
                continue;
            }

            pos += nextSeek;
        }

        if (tokenStartPos !== -1) {
            lt.tokens.push({
                type: lastTokenType,
                text: textline.text.substring(tokenStartPos, pos),
            });
        }

        // Post-process: detect `from` keyword and reclassify as From token (JS/TS only)
        const langId = document.languageId;
        if (
            langId === 'javascript' ||
            langId === 'javascriptreact' ||
            langId === 'typescript' ||
            langId === 'typescriptreact'
        ) {
            for (const token of lt.tokens) {
                if (token.type === TokenType.Word && token.text === 'from') {
                    token.type = TokenType.From;
                    if (!lt.sgfntTokens.includes(TokenType.From)) {
                        lt.sgfntTokens.push(TokenType.From);
                    }
                }
            }
        }

        return lt;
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

        // 1. Special treatment for Word-Word-Operator (e.g. var abc = )
        let firstWordLength = 0;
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

            if (count < -1) {
                firstWordLength = Math.max(firstWordLength, displayWidth(info.tokens[0].text));
            }
        }

        if (firstWordLength > 0) {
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
                if (info.tokens[i].type === info.sgfntTokenType || info.tokens[i].type === TokenType.Comma) {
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
                    if (token.type === info.sgfntTokenType || (token.type === TokenType.Comma && i !== 0)) {
                        operatorSize = Math.max(operatorSize, displayWidth(token.text));
                        break;
                    } else {
                        res += token.text;
                    }
                }

                result[l] = res;
                if (i < end) {
                    resultSize = Math.max(resultSize, displayWidth(res));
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

                let op = info.tokens[i].text;
                const opWidth = displayWidth(op);
                if (opWidth < operatorSize) {
                    if (configOP === 'right') {
                        op = whitespace(operatorSize - opWidth) + op;
                    } else {
                        op = op + whitespace(operatorSize - opWidth);
                    }
                }

                let padding = '';
                const resWidth = displayWidth(res);
                if (resultSize > resWidth) {
                    padding = whitespace(resultSize - resWidth);
                }

                if (info.tokens[i].type === TokenType.Comma) {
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
                            res = res + op;
                            if (i < info.tokens.length - 1) {
                                res += padding;
                            }
                        }
                    } else {
                        res = res + padding + whitespace(configSTT[0]) + op;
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
                resultSize = Math.max(displayWidth(res), resultSize);
            }
            for (let l = 0; l < rangeSize; ++l) {
                const info = range.infos[l];
                if (info.tokens.length) {
                    const res = result[l];
                    result[l] =
                        res + whitespace(resultSize - displayWidth(res) + configComment) + info.tokens.pop()?.text;
                }
            }
        }

        return result;
    }

    protected isCommentStart(languageId: string, config: ConfigProvider, text: string, pos: number): boolean {
        const langConfig = this.getLanguageConfig(languageId, config);

        const sortedLineComments = [...langConfig.lineComments].sort((a, b) => b.length - a.length);
        for (const comment of sortedLineComments) {
            if (text.substring(pos, pos + comment.length) === comment) {
                if (comment === '//' && pos > 0 && text.charAt(pos - 1) === ':') {
                    continue;
                }
                return true;
            }
        }

        const sortedBlockComments = [...langConfig.blockComments].sort((a, b) => b.start.length - a.start.length);
        for (const comment of sortedBlockComments) {
            if (text.substring(pos, pos + comment.start.length) === comment.start) {
                return true;
            }
        }

        return false;
    }

    protected consumeComment(
        languageId: string,
        config: ConfigProvider,
        text: string,
        pos: number,
    ): { endPos: number; isPartial: boolean; isBlock: boolean } {
        const langConfig = this.getLanguageConfig(languageId, config);

        const sortedLineComments = [...langConfig.lineComments].sort((a, b) => b.length - a.length);
        for (const comment of sortedLineComments) {
            if (text.substring(pos, pos + comment.length) === comment) {
                if (comment === '//' && pos > 0 && text.charAt(pos - 1) === ':') {
                    continue;
                }
                return { endPos: text.length, isPartial: false, isBlock: false };
            }
        }

        const sortedBlockComments = [...langConfig.blockComments].sort((a, b) => b.start.length - a.start.length);
        for (const comment of sortedBlockComments) {
            if (text.substring(pos, pos + comment.start.length) === comment.start) {
                let searchPos = pos + comment.start.length;
                while (searchPos < text.length) {
                    if (text.substring(searchPos, searchPos + comment.end.length) === comment.end) {
                        return { endPos: searchPos + comment.end.length - 1, isPartial: false, isBlock: true };
                    }
                    searchPos++;
                }
                return { endPos: text.length, isPartial: true, isBlock: true };
            }
        }

        return { endPos: pos, isPartial: false, isBlock: false };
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
        const anchorToken = this.tokenize(document, config, anchor);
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
            const token = this.tokenize(document, config, i);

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
            const token = this.tokenize(document, config, i);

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
