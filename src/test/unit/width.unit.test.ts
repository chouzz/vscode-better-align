import * as assert from 'assert';
import { displayWidth } from '../../core/width';
import { alignLines } from './formatter.unit.test';

describe('Visual Display Width & CJK Alignment Unit Tests (#146, #51)', () => {
    it('computes display width for ASCII, CJK, fullwidth, combining marks, and tabs', () => {
        assert.strictEqual(displayWidth('hello'), 5);
        assert.strictEqual(displayWidth('我的'), 4);
        assert.strictEqual(displayWidth("'我的'"), 6);
        assert.strictEqual(displayWidth('a中b'), 4);
        assert.strictEqual(displayWidth('e\u0301'), 1); // combining acute accent
        assert.strictEqual(displayWidth('\t'), 4);
        assert.strictEqual(displayWidth('a\t'), 4);
    });

    it('aligns PHP associative array with Chinese keys by visual width (#146)', () => {
        const input = [
            "            '我的' => 1,",
            "            '我的人' => 1,",
            "            '的' => 1,",
            "            '我的问题' => 1,",
        ];
        const actual = alignLines(input, 0, 'php');
        assert.deepStrictEqual(actual, [
            "            '我的'     => 1,",
            "            '我的人'   => 1,",
            "            '的'       => 1,",
            "            '我的问题' => 1,",
        ]);

        // Verify all '=>' start at the exact same visual column
        const arrowCols = actual.map((line) => displayWidth(line.slice(0, line.indexOf('=>'))));
        assert.deepStrictEqual(new Set(arrowCols).size, 1);
    });

    it('aligns PHP array with Chinese values and trailing comments (#51)', () => {
        const input = [
            "            self::LAUNCH  => '发起退款', // comment 1",
            "            self::WAIT   => '未退款', // comment 2",
            "            self::FAIL => '退款失败', // comment 3",
            "            self::AGREE => '同意退款', // comment 4",
            "            self::REFUSE => '拒绝退款', // comment 5",
        ];
        const actual = alignLines(input, 0, 'php');
        const arrowCols = actual.map((line) => displayWidth(line.slice(0, line.indexOf('=>'))));
        const commentCols = actual.map((line) => displayWidth(line.slice(0, line.indexOf('//'))));
        assert.strictEqual(new Set(arrowCols).size, 1);
        assert.strictEqual(new Set(commentCols).size, 1);
    });

    it('aligns mixed ASCII and CJK keys in JavaScript objects', () => {
        const input = [
            '    "name": "Alice",',
            '    "中文键": "Bob",',
            '    "id": 123,',
        ];
        const actual = alignLines(input, 0, 'javascript');
        const colonCols = actual.map((line) => displayWidth(line.slice(0, line.indexOf(':'))));
        assert.strictEqual(new Set(colonCols).size, 1);
    });
});
