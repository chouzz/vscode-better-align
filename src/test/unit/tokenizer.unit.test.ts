import * as assert from 'assert';
import { resolveEffectiveLanguageId } from '../../core/languageRules';
import { TokenType } from '../../core/types';
import { alignLines, createDocument } from './formatter.unit.test';

describe('Table-Driven Tokenizer & Language Rules Unit Tests', () => {
    it('supports PHP ??= nullish coalescing assignment (#107)', () => {
        const input = [
            "        $item['id_specific_price_rule'] ??= 0;",
            "        $item['id_cart'] ??= 0;",
            "        $item['id_currency'] ??= 0;",
        ];
        const actual = alignLines(input, 0, 'php');
        assert.deepStrictEqual(actual, [
            "        $item['id_specific_price_rule'] ??= 0;",
            "        $item['id_cart']                ??= 0;",
            "        $item['id_currency']            ??= 0;",
        ]);
    });

    it('does not split <= and >= comparison operators into < = in JS/TS (#130)', () => {
        const input = [
            'function isExpired(d) {',
            '  return new Date() <= d;',
            '}',
        ];
        const actual = alignLines(input, 1, 'javascript');
        assert.deepStrictEqual(actual, ['  return new Date() <= d;']);
    });

    it('supports VHDL <= signal assignment and -- comments (#149)', () => {
        const input = [
            "                cnt_delay <= (others => '0'); -- reset counter",
            "                start_flag <= '0'; -- clear flag",
        ];
        const actual = alignLines(input, 0, 'vhdl');
        assert.deepStrictEqual(actual, [
            "                cnt_delay  <= (others => '0');  -- reset counter",
            "                start_flag <= '0';              -- clear flag",
        ]);
    });

    it('handles PowerShell <# #> block comments and <##> cleanly (#152, #124)', () => {
        const input = [
            '<##>',
            '<# block comment #>',
        ];
        const actual = alignLines(input, 0, 'powershell');
        assert.deepStrictEqual(actual, [
            '<##>',
            '<# block comment #>',
        ]);
    });

    it('supports LaTeX .tex & alignment and % comments (#131)', () => {
        const input = [
            '    a & 1 \\\\ % first',
            '    longer & 2 \\\\ % second',
        ];
        const actual = alignLines(input, 0, 'latex');
        assert.deepStrictEqual(actual, [
            '    a      & 1 \\\\  % first',
            '    longer & 2 \\\\  % second',
        ]);
    });

    it('supports compound assignment operators **=, <<=, >>=, >>>=', () => {
        const input = [
            'a **= 2;',
            'bb <<= 1;',
            'ccc >>= 3;',
            'd >>>= 1;',
        ];
        const actual = alignLines(input, 0, 'javascript');
        assert.deepStrictEqual(actual, [
            'a    **= 2;',
            'bb   <<= 1;',
            'ccc  >>= 3;',
            'd   >>>= 1;',
        ]);
    });

    it('detects fenced code block language in Markdown (#148)', () => {
        const lines = [
            '# Title',
            '```python',
            'a = 1 # short',
            'longer = 2 # long',
            '```',
            '```sql',
            'x = 1 -- sql comment',
            'yy = 2 -- another',
            '```',
        ];
        const doc = createDocument(lines, 'markdown');
        assert.strictEqual(resolveEffectiveLanguageId(doc, 0), 'markdown');
        assert.strictEqual(resolveEffectiveLanguageId(doc, 2), 'python');
        assert.strictEqual(resolveEffectiveLanguageId(doc, 6), 'sql');

        const pyAligned = alignLines(lines, 2, 'markdown');
        assert.deepStrictEqual(pyAligned, [
            'a      = 1  # short',
            'longer = 2  # long',
        ]);

        const sqlAligned = alignLines(lines, 6, 'markdown');
        assert.deepStrictEqual(sqlAligned, [
            'x  = 1  -- sql comment',
            'yy = 2  -- another',
        ]);
    });

    it('supports custom language-specific operators via languageConfigs (#108)', () => {
        const input = [
            'foo ~> bar',
            'longer ~> baz',
        ];
        const actual = alignLines(input, 0, 'customlang', {
            languageConfigs: {
                customlang: {
                    lineComments: ['#'],
                    blockComments: [],
                    operators: [{ text: '~>', type: TokenType.Arrow }],
                },
            },
        });
        assert.deepStrictEqual(actual, [
            'foo    ~> bar',
            'longer ~> baz',
        ]);
    });

    it('handles escaped backslashes at the end of string literals', () => {
        const input = [
            'const a = "path\\\\";',
            'const longer = "x";',
        ];
        const actual = alignLines(input, 0, 'javascript');
        assert.deepStrictEqual(actual, [
            'const a      = "path\\\\";',
            'const longer = "x";',
        ]);
    });
});
