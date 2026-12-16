import { BlockComment, ConfigProvider, LanguageSyntaxConfig, OperatorRule, TextDocumentLike, TokenType } from './types';

export interface CompiledLanguageRules {
    readonly languageId: string;
    readonly lineComments: readonly string[];
    readonly blockComments: readonly BlockComment[];
    readonly operators: readonly OperatorRule[];
}

const BASE_OPERATORS: readonly OperatorRule[] = [
    // 4-char operators
    { text: '>>>=', type: TokenType.Assignment },
    // 3-char operators
    { text: '??=', type: TokenType.Assignment },
    { text: '&&=', type: TokenType.Assignment },
    { text: '||=', type: TokenType.Assignment },
    { text: '**=', type: TokenType.Assignment },
    { text: '<<=', type: TokenType.Assignment },
    { text: '>>=', type: TokenType.Assignment },
    { text: '===', type: TokenType.Assignment },
    { text: '!==', type: TokenType.Assignment },
    { text: '<=>', type: TokenType.Word },
    { text: '<?=', type: TokenType.Word },
    // 2-char operators
    { text: '=>', type: TokenType.Arrow },
    { text: '+=', type: TokenType.Assignment },
    { text: '-=', type: TokenType.Assignment },
    { text: '*=', type: TokenType.Assignment },
    { text: '/=', type: TokenType.Assignment },
    { text: '%=', type: TokenType.Assignment },
    { text: '~=', type: TokenType.Assignment },
    { text: '|=', type: TokenType.Assignment },
    { text: '^=', type: TokenType.Assignment },
    { text: '.=', type: TokenType.Assignment },
    { text: ':=', type: TokenType.Assignment },
    { text: '&=', type: TokenType.Assignment },
    { text: '==', type: TokenType.Assignment },
    { text: '!=', type: TokenType.Assignment },
    { text: '<=', type: TokenType.Word },
    { text: '>=', type: TokenType.Word },
    { text: '::', type: TokenType.Word },
    { text: '?:', type: TokenType.Colon },
    { text: '!:', type: TokenType.Colon },
    // 1-char operators
    { text: '=', type: TokenType.Assignment },
    { text: ':', type: TokenType.Colon },
];

const JS_TS_OPERATORS: readonly OperatorRule[] = [
    { text: 'from', type: TokenType.From, wordBoundary: true },
];

const HDL_OPERATORS: readonly OperatorRule[] = [
    // VHDL / Verilog / SystemVerilog signal & non-blocking assignment
    { text: '<=', type: TokenType.Assignment },
];

const LATEX_OPERATORS: readonly OperatorRule[] = [
    // LaTeX table and align environment column separator
    { text: '&', type: TokenType.Assignment },
];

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
    gdscript: { lineComments: ['#'], blockComments: [] },
    go: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    haskell: { lineComments: ['--'], blockComments: [{ start: '{-', end: '-}' }] },
    html: { lineComments: [], blockComments: [{ start: '<!--', end: '-->' }] },
    ini: { lineComments: ['#', ';'], blockComments: [] },
    java: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    javascript: {
        lineComments: ['//'],
        blockComments: [{ start: '/*', end: '*/' }],
        operators: [...JS_TS_OPERATORS],
    },
    javascriptreact: {
        lineComments: ['//'],
        blockComments: [{ start: '/*', end: '*/' }],
        operators: [...JS_TS_OPERATORS],
    },
    julia: { lineComments: ['#'], blockComments: [{ start: '#=', end: '=#' }] },
    kotlin: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    latex: { lineComments: ['%'], blockComments: [], operators: [...LATEX_OPERATORS] },
    less: { lineComments: ['//'], blockComments: [{ start: '/*', end: '*/' }] },
    lisp: { lineComments: [';'], blockComments: [] },
    lua: { lineComments: ['--'], blockComments: [{ start: '--[[', end: ']]' }] },
    makefile: { lineComments: ['#'], blockComments: [] },
    matlab: { lineComments: ['%'], blockComments: [{ start: '%{', end: '%}' }] },
    perl: { lineComments: ['#'], blockComments: [] },
    php: { lineComments: ['//', '#'], blockComments: [{ start: '/*', end: '*/' }] },
    powershell: { lineComments: ['#'], blockComments: [{ start: '<#', end: '#>' }] },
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
    systemverilog: {
        lineComments: ['//'],
        blockComments: [{ start: '/*', end: '*/' }],
        operators: [...HDL_OPERATORS],
    },
    tex: { lineComments: ['%'], blockComments: [], operators: [...LATEX_OPERATORS] },
    toml: { lineComments: ['#'], blockComments: [] },
    typescript: {
        lineComments: ['//'],
        blockComments: [{ start: '/*', end: '*/' }],
        operators: [...JS_TS_OPERATORS],
    },
    typescriptreact: {
        lineComments: ['//'],
        blockComments: [{ start: '/*', end: '*/' }],
        operators: [...JS_TS_OPERATORS],
    },
    verilog: {
        lineComments: ['//'],
        blockComments: [{ start: '/*', end: '*/' }],
        operators: [...HDL_OPERATORS],
    },
    vhdl: {
        lineComments: ['--'],
        blockComments: [{ start: '/*', end: '*/' }],
        operators: [...HDL_OPERATORS],
    },
    vim: { lineComments: ['"'], blockComments: [] },
    xml: { lineComments: [], blockComments: [{ start: '<!--', end: '-->' }] },
    yaml: { lineComments: ['#'], blockComments: [] },
    zsh: { lineComments: ['#'], blockComments: [] },
};

export const FALLBACK_CONFIG: LanguageSyntaxConfig = {
    lineComments: ['//'],
    blockComments: [{ start: '/*', end: '*/' }],
};

const MARKDOWN_LANG_ALIASES: Record<string, string> = {
    js: 'javascript',
    jsx: 'javascriptreact',
    ts: 'typescript',
    tsx: 'typescriptreact',
    py: 'python',
    rb: 'ruby',
    sh: 'shellscript',
    shell: 'shellscript',
    ps1: 'powershell',
    pwsh: 'powershell',
    cs: 'csharp',
    'c++': 'cpp',
    yml: 'yaml',
    sv: 'systemverilog',
    v: 'verilog',
    vhd: 'vhdl',
};

const FENCE_RE = /^\s*(`{3,}|~{3,})\s*([a-zA-Z0-9_+#.-]*)/;

/**
 * If the document is Markdown and `line` is inside a fenced code block (```lang ... ```),
 * return the normalized language ID of that code block; otherwise return `document.languageId`.
 */
export function resolveEffectiveLanguageId(document: TextDocumentLike, line: number): string {
    if (document.languageId !== 'markdown') {
        return document.languageId;
    }

    let activeFenceChar: string | null = null;
    let activeFenceLen = 0;
    let activeLang = 'markdown';

    const maxLine = Math.min(line, document.lineCount - 1);
    for (let i = 0; i <= maxLine; ++i) {
        const text = document.lineAt(i).text;
        const match = FENCE_RE.exec(text);
        if (!match) {
            continue;
        }
        const fence = match[1];
        const langRaw = match[2].toLowerCase();

        if (!activeFenceChar) {
            activeFenceChar = fence[0];
            activeFenceLen = fence.length;
            activeLang = langRaw ? MARKDOWN_LANG_ALIASES[langRaw] || langRaw : 'plaintext';
        } else if (fence[0] === activeFenceChar && fence.length >= activeFenceLen && !langRaw) {
            activeFenceChar = null;
            activeFenceLen = 0;
            activeLang = 'markdown';
        }
    }

    return activeFenceChar ? activeLang : 'markdown';
}

export function getLanguageSyntaxConfig(languageId: string, config: ConfigProvider): LanguageSyntaxConfig {
    const userLanguageConfigs = config.get<{ [key: string]: Partial<LanguageSyntaxConfig> }>('languageConfigs', {});
    const base = DEFAULT_LANGUAGE_CONFIGS[languageId] || FALLBACK_CONFIG;
    const userOverride = userLanguageConfigs[languageId];

    if (!userOverride) {
        return base;
    }

    return {
        lineComments: userOverride.lineComments ?? base.lineComments,
        blockComments: userOverride.blockComments ?? base.blockComments,
        operators: userOverride.operators ?? base.operators,
    };
}

export function compileLanguageRules(languageId: string, config: ConfigProvider): CompiledLanguageRules {
    const syntax = getLanguageSyntaxConfig(languageId, config);

    const lineComments = [...syntax.lineComments].sort((a, b) => b.length - a.length);
    const blockComments = [...syntax.blockComments].sort((a, b) => b.start.length - a.start.length);

    // Merge language-specific operators over base operators (language-specific wins on exact text match)
    const opMap = new Map<string, OperatorRule>();
    for (const op of BASE_OPERATORS) {
        opMap.set(op.text, op);
    }
    if (syntax.operators) {
        for (const op of syntax.operators) {
            opMap.set(op.text, op);
        }
    }

    const operators = Array.from(opMap.values()).sort((a, b) => b.text.length - a.text.length);

    return {
        languageId,
        lineComments,
        blockComments,
        operators,
    };
}
