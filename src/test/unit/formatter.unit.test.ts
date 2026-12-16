import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import { CoreFormatter, DEFAULT_SURROUND_SPACE } from '../../core/formatter';
import { ConfigProvider, SelectionLike, TextDocumentLike } from '../../core/types';

export function createDocument(lines: string[], languageId = 'plaintext', eol: '\n' | '\r\n' = '\n'): TextDocumentLike {
    return {
        languageId,
        lineCount: lines.length,
        eol,
        lineAt(line: number) {
            return { lineNumber: line, text: lines[line] };
        },
    };
}

export function createConfig(overrides: Record<string, any> = {}): ConfigProvider {
    const defaults: Record<string, any> = {
        operatorPadding: 'right',
        surroundSpace: { ...DEFAULT_SURROUND_SPACE },
        indentBase: 'firstline',
        languageConfigs: {},
    };
    const merged = { ...defaults, ...overrides };
    return {
        get<T>(key: string, defaultValue?: T): T {
            if (Object.prototype.hasOwnProperty.call(merged, key)) {
                return merged[key] as T;
            }
            return defaultValue as T;
        },
    };
}

export function singleLineSelection(line: number): SelectionLike {
    return {
        isSingleLine: true,
        activeLine: line,
        startLine: line,
        endLine: line,
    };
}

export function alignLines(
    lines: string[],
    selectionLine: number,
    languageId = 'plaintext',
    configOverrides: Record<string, any> = {},
): string[] {
    const formatter = new CoreFormatter();
    const doc = createDocument(lines, languageId);
    const config = createConfig(configOverrides);
    const ranges = formatter.getLineRanges(doc, [singleLineSelection(selectionLine)], config);
    return formatter.format(ranges[0], config);
}

describe('CoreFormatter Unit Test Suite', () => {
    const testcasePath = path.resolve(__dirname, '../../../src/test/data/testcase.txt');
    const testcaseLines = fs.readFileSync(testcasePath, 'utf8').split(/\r?\n/);

    it('should format comment', () => {
        const actual = alignLines(testcaseLines, 0);
        const expected = [
            '      // Only some comments',
            '      // Only some comments',
            '      // Only some comments',
            '      // Only some comments',
            '      // Only some comments',
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should format assignment like =', () => {
        const actual = alignLines(testcaseLines, 6);
        const expected = [
            'var abc     = 123;',
            'var fsdafsf = 32423,',
            '    fasdf   = 1231321;',
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should format colon like :', () => {
        const actual = alignLines(testcaseLines, 12);
        const expected = [
            '    line          : textline',
            '  , sgfntTokenType: TokenType.Invalid',
            '  , tokens        : []',
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should format assignment like :=', () => {
        const actual = alignLines(testcaseLines, 18);
        const expected = [
            'test    := 1',
            'teastas := 2',
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should format assignment like == and !=', () => {
        const actual = alignLines(testcaseLines, 29);
        const expected = [
            'var abc     == 123;',
            'var fsdafsf == 32423,',
            '    fasdf   != 1231321;',
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should format assignment like === and !==', () => {
        const actual = alignLines(testcaseLines, 33);
        const expected = [
            'var abc     === 123;',
            'var fsdafsf === 32423,',
            '    fasdf   !== 1231321;',
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should format assignment like === and !== with special character', () => {
        const actual = alignLines(testcaseLines, 41);
        const expected = [
            `           $x === 'nott test'`,
            '        || $x === 0',
            `        || $x !== 'test'`,
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should not format double Colon like ::', () => {
        const actual = alignLines(testcaseLines, 23);
        const expected = [
            `  self::LAUNCHAAA => 'test',`,
            `  self::WAIT      => 'testtas',`,
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should format code with block', () => {
        const actual = alignLines(testcaseLines, 50);
        const expected = [
            '$item["venue_id"]    = $venue->id;',
            '$item["account_id"]  = $venue->parent_id;',
            '$item["expire_date"] = Carbon::now()->{$carbon_function}();',
            '$acc_license_data[]  = $item;',
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should format comment with words', () => {
        const actual = alignLines(testcaseLines, 57);
        const expected = [
            '    int    myNum;     // Attribute (int variable)',
            '    string myString;  // Attribute (string variable)',
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should format comment with operators', () => {
        const actual = alignLines(testcaseLines, 61);
        const expected = [
            'test    := 1  // Only some comments',
            'teastas := 2  // Only some comments',
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should not format if first line contain space', () => {
        const actual = alignLines(testcaseLines, 64);
        const expected = [
            '       test123  := 123',
            'global test1    := 13',
            '       test2332  = 1234',
            '       test4124 += 124',
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should format operator like ?:', () => {
        const actual = alignLines(testcaseLines, 70);
        const expected = [
            '    click_type : string|number,   // a',
            '    page_type ?: string,',
            '    card_type ?: string,          //c',
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should not break tab indent', () => {
        const actual = alignLines(testcaseLines, 75);
        const expected = [
            '\t$test    = 123;',
            '\t$test123 = 456;',
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should get correct result for c like assignment', () => {
        const actual = alignLines(testcaseLines, 78);
        const expected = [
            'int a &= b;',
            'int c |= d;',
        ];
        assert.deepStrictEqual(actual, expected);
    });

    it('should get language config for different languages', () => {
        const formatter = new CoreFormatter();
        const config = createConfig();

        const jsConfig = formatter.getLanguageConfig('javascript', config);
        assert.ok(jsConfig.lineComments.includes('//'));
        assert.ok(jsConfig.blockComments.some((c) => c.start === '/*' && c.end === '*/'));

        const pyConfig = formatter.getLanguageConfig('python', config);
        assert.ok(pyConfig.lineComments.includes('#'));
        assert.strictEqual(pyConfig.blockComments.length, 0);

        const sqlConfig = formatter.getLanguageConfig('sql', config);
        assert.ok(sqlConfig.lineComments.includes('--'));
        assert.ok(sqlConfig.blockComments.some((c) => c.start === '/*' && c.end === '*/'));
    });

    it('should format import from keyword', () => {
        const actual = alignLines(testcaseLines, 81, 'typescript');
        const expected = [
            "import { canAddMessage, getMessage, getXMessage } from '../utils/API_Msg';",
            "import { getImg }                                 from '../utils/API_Art';",
            "import { getProfileStore }                        from '../utils/Profile';",
        ];
        assert.deepStrictEqual(actual, expected);
    });
});
