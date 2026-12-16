import { DEFAULT_SURROUND_SPACE, whitespace } from './formatter';
import { compileLanguageRules, resolveEffectiveLanguageId } from './languageRules';
import { tokenizeLine } from './tokenizer';
import { ConfigProvider, LineReplacement, SelectionLike, TextDocumentLike, TokenType } from './types';
import { displayWidth, snapToTabStop } from './width';

export interface CustomAlignOptions {
    isRegex?: boolean;
    ignoreStrings?: boolean;
    padAfterDelimiter?: boolean;
}

export interface ParsedPattern {
    pattern: string;
    isRegex: boolean;
}

interface DelimiterMatch {
    start: number;
    end: number;
    text: string;
}

function escapeRegExp(literal: string): string {
    return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseUserPattern(rawInput: string): ParsedPattern {
    if (rawInput.length >= 3 && rawInput.startsWith('/') && rawInput.endsWith('/')) {
        return {
            pattern: rawInput.slice(1, -1),
            isRegex: true,
        };
    }
    return {
        pattern: rawInput,
        isRegex: false,
    };
}

function isEscaped(text: string, pos: number): boolean {
    let backslashes = 0;
    let i = pos - 1;
    while (i >= 0 && text.charAt(i) === '\\') {
        ++backslashes;
        --i;
    }
    return backslashes % 2 === 1;
}

function buildMatcher(pattern: string, isRegex: boolean): RegExp | null {
    if (!pattern) {
        return null;
    }
    try {
        const source = isRegex ? pattern : escapeRegExp(pattern);
        return new RegExp(source, 'y');
    } catch {
        return null;
    }
}

export function findDelimiterMatches(line: string, matcher: RegExp, ignoreStrings: boolean): DelimiterMatch[] {
    const matches: DelimiterMatch[] = [];
    let pos = 0;
    let activeQuote: string | null = null;

    while (pos < line.length) {
        const ch = line.charAt(pos);

        if (ignoreStrings) {
            if (activeQuote) {
                if (ch === activeQuote && !isEscaped(line, pos)) {
                    activeQuote = null;
                }
                ++pos;
                continue;
            }
            if (ch === '"' || ch === "'" || ch === '`') {
                activeQuote = ch;
                ++pos;
                continue;
            }
        }

        matcher.lastIndex = pos;
        const m = matcher.exec(line);
        if (m && m[0].length > 0) {
            matches.push({ start: pos, end: pos + m[0].length, text: m[0] });
            pos += m[0].length;
        } else {
            ++pos;
        }
    }

    return matches;
}

/**
 * Align lines by an arbitrary literal character, word, or regular expression.
 * Works inside brackets/parentheses (e.g. aligning commas in function arguments)
 * and across multiple occurrences per line (e.g. multiple attributes on one line).
 */
export function alignLinesByPattern(
    lines: string[],
    rawPattern: string,
    options: CustomAlignOptions = {},
): string[] {
    const parsed = options.isRegex !== undefined ? { pattern: rawPattern, isRegex: options.isRegex } : parseUserPattern(rawPattern);
    const matcher = buildMatcher(parsed.pattern, parsed.isRegex);
    if (!matcher) {
        return [...lines];
    }

    const startsWithQuote = parsed.pattern === '"' || parsed.pattern === "'" || parsed.pattern === '`';
    const ignoreStrings = options.ignoreStrings ?? !startsWithQuote;
    const padAfterDelimiter = options.padAfterDelimiter ?? (!parsed.isRegex && parsed.pattern === ',');

    interface SplitLine {
        original: string;
        segments: string[];
        delimiters: string[];
    }

    const splitLines: SplitLine[] = lines.map((line) => {
        const matches = findDelimiterMatches(line, matcher, ignoreStrings);
        if (matches.length === 0) {
            return { original: line, segments: [], delimiters: [] };
        }
        const segments: string[] = [];
        const delimiters: string[] = [];
        let cursor = 0;
        for (const m of matches) {
            const rawSeg = line.slice(cursor, m.start);
            segments.push(cursor === 0 ? rawSeg.trimEnd() : rawSeg.trim());
            delimiters.push(m.text);
            cursor = m.end;
        }
        segments.push(line.slice(cursor).trim());
        return { original: line, segments, delimiters };
    });

    const maxCols = splitLines.reduce((max, s) => Math.max(max, s.delimiters.length), 0);
    if (maxCols === 0) {
        return [...lines];
    }

    const colWidths = new Array<number>(maxCols).fill(0);
    const delimWidths = new Array<number>(maxCols).fill(0);

    for (const s of splitLines) {
        for (let c = 0; c < s.delimiters.length; ++c) {
            colWidths[c] = Math.max(colWidths[c], displayWidth(s.segments[c]));
            delimWidths[c] = Math.max(delimWidths[c], displayWidth(s.delimiters[c]));
        }
    }

    const padSpaceBefore = !padAfterDelimiter && !parsed.isRegex && parsed.pattern !== '->' && parsed.pattern !== '.' && parsed.pattern !== ':';
    const padSpaceAfter = padAfterDelimiter || (!parsed.isRegex && parsed.pattern !== '->' && parsed.pattern !== '.');

    return splitLines.map((s) => {
        if (s.delimiters.length === 0) {
            return s.original;
        }

        let out = '';
        for (let c = 0; c < s.delimiters.length; ++c) {
            const seg = s.segments[c];
            const delim = s.delimiters[c];
            const segWidth = displayWidth(seg);
            const padCount = colWidths[c] - segWidth;
            const hasMoreContent = c < s.delimiters.length - 1 || s.segments[c + 1].length > 0;

            if (padAfterDelimiter) {
                out += seg + delim;
                if (hasMoreContent) {
                    out += whitespace(padCount) + ' ';
                }
            } else {
                const delimPad = delimWidths[c] - displayWidth(delim);
                out += seg + whitespace(padCount);
                if (padSpaceBefore && seg.trim().length > 0) {
                    out += ' ';
                }
                out += delim + whitespace(delimPad);
                if (padSpaceAfter && hasMoreContent) {
                    out += ' ';
                }
            }
        }

        const tail = s.segments[s.segments.length - 1];
        if (tail.length > 0) {
            out += tail;
        }

        return out;
    });
}

export function computeCustomAlignReplacements(
    document: TextDocumentLike,
    selections: SelectionLike[],
    rawPattern: string,
    options: CustomAlignOptions = {},
): LineReplacement[] {
    const parsed = options.isRegex !== undefined ? { pattern: rawPattern, isRegex: options.isRegex } : parseUserPattern(rawPattern);
    const matcher = buildMatcher(parsed.pattern, parsed.isRegex);
    if (!matcher) {
        return [];
    }

    const startsWithQuote = parsed.pattern === '"' || parsed.pattern === "'" || parsed.pattern === '`';
    const ignoreStrings = options.ignoreStrings ?? !startsWithQuote;
    const replacements: LineReplacement[] = [];

    for (const sel of selections) {
        let startLine = sel.startLine;
        let endLine = sel.endLine;

        if (sel.isSingleLine) {
            const anchorText = document.lineAt(sel.activeLine).text;
            if (findDelimiterMatches(anchorText, matcher, ignoreStrings).length === 0) {
                continue;
            }
            while (startLine > 0) {
                const prevText = document.lineAt(startLine - 1).text;
                if (prevText.trim().length === 0 || findDelimiterMatches(prevText, matcher, ignoreStrings).length === 0) {
                    break;
                }
                --startLine;
            }
            while (endLine < document.lineCount - 1) {
                const nextText = document.lineAt(endLine + 1).text;
                if (nextText.trim().length === 0 || findDelimiterMatches(nextText, matcher, ignoreStrings).length === 0) {
                    break;
                }
                ++endLine;
            }
        }

        const lines: string[] = [];
        for (let i = startLine; i <= endLine; ++i) {
            lines.push(document.lineAt(i).text);
        }

        const aligned = alignLinesByPattern(lines, rawPattern, options);
        replacements.push({
            startLine,
            endLine,
            endChar: document.lineAt(endLine).text.length,
            text: aligned.join(document.eol),
        });
    }

    return replacements;
}

/**
 * Align only trailing comments without modifying any code operators on those lines (#77).
 */
export function computeCommentsOnlyReplacements(
    document: TextDocumentLike,
    selections: SelectionLike[],
    config: ConfigProvider,
): LineReplacement[] {
    const surroundSpace = config.get<Record<string, any>>('surroundSpace', DEFAULT_SURROUND_SPACE);
    const commentGap = Math.max(0, Number(surroundSpace['comment'] ?? DEFAULT_SURROUND_SPACE['comment']));
    const commentColumn = config.get<number>('commentColumn', 0);
    const alignToTabStop = config.get<boolean>('alignToTabStop', false);
    const tabSize = config.get<number>('tabSize', 4);
    const replacements: LineReplacement[] = [];

    const splitTrailingComment = (lineNum: number): { code: string; comment: string | null } => {
        const effectiveLang = resolveEffectiveLanguageId(document, lineNum);
        const rules = compileLanguageRules(effectiveLang, config);
        const info = tokenizeLine(document.lineAt(lineNum), rules);
        const tokens = info.tokens;
        if (tokens.length === 0) {
            return { code: document.lineAt(lineNum).text, comment: null };
        }
        // Ignore trailing whitespace after comment if any
        let lastIdx = tokens.length - 1;
        while (lastIdx >= 0 && tokens[lastIdx].type === TokenType.Whitespace) {
            --lastIdx;
        }
        if (lastIdx <= 0 || tokens[lastIdx].type !== TokenType.Comment) {
            // Either no comment, or standalone comment-only line (keep untouched)
            return { code: document.lineAt(lineNum).text, comment: null };
        }
        // Check if all tokens before lastIdx are only whitespace (standalone comment line)
        let hasCode = false;
        for (let i = 0; i < lastIdx; ++i) {
            if (tokens[i].type !== TokenType.Whitespace) {
                hasCode = true;
                break;
            }
        }
        if (!hasCode) {
            return { code: document.lineAt(lineNum).text, comment: null };
        }
        let code = '';
        for (let i = 0; i < lastIdx; ++i) {
            code += tokens[i].text;
        }
        return { code: code.trimEnd(), comment: tokens[lastIdx].text };
    };

    for (const sel of selections) {
        let startLine = sel.startLine;
        let endLine = sel.endLine;

        if (sel.isSingleLine) {
            if (!splitTrailingComment(sel.activeLine).comment) {
                continue;
            }
            while (startLine > 0 && splitTrailingComment(startLine - 1).comment) {
                --startLine;
            }
            while (endLine < document.lineCount - 1 && splitTrailingComment(endLine + 1).comment) {
                ++endLine;
            }
        }

        const parsed: Array<{ code: string; comment: string | null; original: string }> = [];
        let maxCodeWidth = 0;

        for (let i = startLine; i <= endLine; ++i) {
            const res = splitTrailingComment(i);
            parsed.push({ ...res, original: document.lineAt(i).text });
            if (res.comment) {
                maxCodeWidth = Math.max(maxCodeWidth, displayWidth(res.code, tabSize));
            }
        }

        if (maxCodeWidth === 0) {
            continue;
        }

        let targetCol = Math.max(maxCodeWidth + commentGap, commentColumn > 0 ? commentColumn : 0);
        if (alignToTabStop) {
            targetCol = snapToTabStop(targetCol, tabSize);
        }

        const aligned = parsed.map((p) => {
            if (!p.comment) {
                return p.original;
            }
            const pad = targetCol - displayWidth(p.code, tabSize);
            return p.code + whitespace(pad) + p.comment;
        });

        replacements.push({
            startLine,
            endLine,
            endChar: document.lineAt(endLine).text.length,
            text: aligned.join(document.eol),
        });
    }

    return replacements;
}
