export enum TokenType {
    Invalid = 'Invalid',
    Word = 'Word',
    Assignment = 'Assignment', // = += -= *= /= %= ~= |= ^= .= :=
    Arrow = 'Arrow', // =>
    Block = 'Block', // {} [] ()
    PartialBlock = 'PartialBlock', // { [ (
    EndOfBlock = 'EndOfBlock', // } ] )
    String = 'String',
    PartialString = 'PartialString',
    Comment = 'Comment',
    Whitespace = 'Whitespace',
    Colon = 'Colon',
    Comma = 'Comma',
    CommaAsWord = 'CommaAsWord',
    Insertion = 'Insertion',
    Spaceship = 'Spaceship', // <=>
    PHPShortEcho = 'PHPShortEcho', // <?=
    From = 'From', // from (import keyword)
}

export interface Token {
    type: TokenType;
    text: string;
}

export interface BlockComment {
    start: string;
    end: string;
}

export interface OperatorRule {
    text: string;
    type: TokenType;
    wordBoundary?: boolean;
}

export interface LanguageSyntaxConfig {
    lineComments: string[];
    blockComments: BlockComment[];
    operators?: OperatorRule[];
}

export interface TextLineLike {
    readonly lineNumber: number;
    readonly text: string;
}

export interface TextDocumentLike {
    readonly languageId: string;
    readonly lineCount: number;
    readonly eol: '\n' | '\r\n';
    lineAt(line: number): TextLineLike;
}

export interface SelectionLike {
    readonly isSingleLine: boolean;
    readonly activeLine: number;
    readonly startLine: number;
    readonly endLine: number;
}

export interface ConfigProvider {
    get<T>(key: string, defaultValue?: T): T;
}

export interface LineInfo {
    line: TextLineLike;
    sgfntTokenType: TokenType;
    sgfntTokens: TokenType[];
    tokens: Token[];
}

export interface LineRange {
    anchor: number;
    infos: LineInfo[];
}

export interface LineReplacement {
    startLine: number;
    endLine: number;
    endChar: number;
    text: string;
}
