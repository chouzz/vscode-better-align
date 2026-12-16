import { CompiledLanguageRules } from './languageRules';
import { LineInfo, OperatorRule, TextLineLike, TokenType } from './types';

const REG_WS = /\s/;
const WORD_CHAR_RE = /[A-Za-z0-9_$]/;
const BRACKET_PAIR: Record<string, string> = {
    '{': '}',
    '[': ']',
    '(': ')',
};

const SIGNIFICANT_TYPES = new Set<TokenType>([
    TokenType.Assignment,
    TokenType.Colon,
    TokenType.Arrow,
    TokenType.Comment,
    TokenType.From,
]);

function isEscaped(text: string, pos: number): boolean {
    let backslashes = 0;
    let i = pos - 1;
    while (i >= 0 && text.charAt(i) === '\\') {
        ++backslashes;
        --i;
    }
    return backslashes % 2 === 1;
}

function matchComment(
    rules: CompiledLanguageRules,
    text: string,
    pos: number,
): { endPos: number; isPartial: boolean; isBlock: boolean } | null {
    for (const comment of rules.lineComments) {
        if (text.startsWith(comment, pos)) {
            if (comment === '//' && pos > 0 && text.charAt(pos - 1) === ':') {
                continue;
            }
            return { endPos: text.length, isPartial: false, isBlock: false };
        }
    }

    for (const comment of rules.blockComments) {
        if (text.startsWith(comment.start, pos)) {
            const closeIdx = text.indexOf(comment.end, pos + comment.start.length);
            if (closeIdx !== -1) {
                return { endPos: closeIdx + comment.end.length, isPartial: false, isBlock: true };
            }
            return { endPos: text.length, isPartial: true, isBlock: true };
        }
    }

    return null;
}

function matchOperator(rules: CompiledLanguageRules, text: string, pos: number): OperatorRule | null {
    for (const op of rules.operators) {
        if (!text.startsWith(op.text, pos)) {
            continue;
        }
        if (op.wordBoundary) {
            const before = pos > 0 ? text.charAt(pos - 1) : '';
            const after = pos + op.text.length < text.length ? text.charAt(pos + op.text.length) : '';
            if ((before && WORD_CHAR_RE.test(before)) || (after && WORD_CHAR_RE.test(after))) {
                continue;
            }
        }
        return op;
    }
    return null;
}

const CSS_PSEUDO_SELECTOR_RE = /:[a-zA-Z_-][a-zA-Z0-9_-]*/y;
const CSS_LANGS = new Set(['css', 'scss', 'less']);
const HTML_EMBEDDED_LANGS = new Set(['html', 'php']);

function matchWordPattern(rules: CompiledLanguageRules, text: string, pos: number, isCssSelectorLine: boolean): string | null {
    for (const pattern of rules.wordPatterns) {
        pattern.lastIndex = pos;
        const match = pattern.exec(text);
        if (match && match[0].length > 0) {
            return match[0];
        }
    }
    if (isCssSelectorLine) {
        CSS_PSEUDO_SELECTOR_RE.lastIndex = pos;
        const match = CSS_PSEUDO_SELECTOR_RE.exec(text);
        if (match && match[0].length > 0) {
            return match[0];
        }
    }
    return null;
}

/**
 * Tokenize a single line using pre-compiled, longest-match-first language rules.
 */
export function tokenizeLine(textline: TextLineLike, rules: CompiledLanguageRules): LineInfo {
    const text = textline.text;
    const trimmed = text.trim();
    const isCssSelectorLine = CSS_LANGS.has(rules.languageId) && text.trimEnd().endsWith('{');
    const isHtmlMarkupLine =
        HTML_EMBEDDED_LANGS.has(rules.languageId) && trimmed.startsWith('<') && !trimmed.startsWith('<?');
    const lt: LineInfo = {
        line: textline,
        sgfntTokenType: TokenType.Invalid,
        sgfntTokens: [],
        tokens: [],
    };

    const pushToken = (type: TokenType, tokenText: string) => {
        if (!tokenText) {
            return;
        }
        const prev = lt.tokens[lt.tokens.length - 1];
        // Merge adjacent Whitespace or Word tokens (except when Word is separated by non-Word)
        if (prev && prev.type === type && (type === TokenType.Whitespace || type === TokenType.Word)) {
            prev.text += tokenText;
        } else {
            lt.tokens.push({ type, text: tokenText });
        }

        if (SIGNIFICANT_TYPES.has(type) && !lt.sgfntTokens.includes(type)) {
            lt.sgfntTokens.push(type);
        }
    };

    let pos = 0;
    while (pos < text.length) {
        const char = text.charAt(pos);

        // 1. Whitespace
        if (REG_WS.test(char)) {
            let end = pos + 1;
            while (end < text.length && REG_WS.test(text.charAt(end))) {
                ++end;
            }
            pushToken(TokenType.Whitespace, text.substring(pos, end));
            pos = end;
            continue;
        }

        // 2. Comments (checked before strings/operators so PowerShell <# #> and Vim " comments work)
        const commentMatch = matchComment(rules, text, pos);
        if (commentMatch) {
            pushToken(TokenType.Comment, text.substring(pos, commentMatch.endPos));
            pos = commentMatch.endPos;
            continue;
        }

        // 3. String literals
        if (char === '"' || char === "'" || char === '`') {
            let end = pos + 1;
            while (end < text.length) {
                if (text.charAt(end) === char && !isEscaped(text, end)) {
                    ++end;
                    break;
                }
                ++end;
            }
            const isClosed = end > pos + 1 && text.charAt(end - 1) === char && !isEscaped(text, end - 1);
            pushToken(isClosed ? TokenType.String : TokenType.PartialString, text.substring(pos, end));
            pos = end;
            continue;
        }

        // 4. Bracket blocks
        if (char === '{' || char === '(' || char === '[') {
            const closeChar = BRACKET_PAIR[char];
            let end = pos + 1;
            let depth = 1;
            while (end < text.length && depth > 0) {
                const c = text.charAt(end);
                if (c === char && !isEscaped(text, end)) {
                    ++depth;
                } else if (c === closeChar && !isEscaped(text, end)) {
                    --depth;
                }
                ++end;
            }
            pushToken(depth === 0 ? TokenType.Block : TokenType.PartialBlock, text.substring(pos, end));
            pos = end;
            continue;
        }

        // 5. Unmatched closing bracket
        if (char === '}' || char === ')' || char === ']') {
            pushToken(TokenType.EndOfBlock, char);
            ++pos;
            continue;
        }

        // 6. Comma
        if (char === ',') {
            const isLeadingComma =
                lt.tokens.length === 0 || (lt.tokens.length === 1 && lt.tokens[0].type === TokenType.Whitespace);
            pushToken(isLeadingComma ? TokenType.CommaAsWord : TokenType.Comma, ',');
            ++pos;
            continue;
        }

        // 7. Context-aware protected word patterns (URLs, CSS pseudo-selectors, XML/XAML namespaces)
        const protectedWord = matchWordPattern(rules, text, pos, isCssSelectorLine);
        if (protectedWord) {
            pushToken(TokenType.Word, protectedWord);
            pos += protectedWord.length;
            continue;
        }

        // 8. Table-driven longest-match operators
        const opMatch = matchOperator(rules, text, pos);
        if (opMatch) {
            if (isHtmlMarkupLine && (opMatch.type === TokenType.Assignment || opMatch.type === TokenType.Colon)) {
                pushToken(TokenType.Word, opMatch.text);
            } else {
                pushToken(opMatch.type, opMatch.text);
            }
            pos += opMatch.text.length;
            continue;
        }

        // 9. Default word character
        pushToken(TokenType.Word, char);
        ++pos;
    }

    return lt;
}
