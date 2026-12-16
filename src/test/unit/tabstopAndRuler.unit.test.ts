import * as assert from 'assert';
import { computeCommentsOnlyReplacements } from '../../core/customAlign';
import { displayWidth, snapToTabStop } from '../../core/width';
import { alignLines, createConfig, createDocument, singleLineSelection } from './formatter.unit.test';

describe('Tab Stop & Ruler Column Alignment Unit Tests (#118, #142)', () => {
    it('snaps columns up to the nearest tab stop', () => {
        assert.strictEqual(snapToTabStop(0, 4), 0);
        assert.strictEqual(snapToTabStop(1, 4), 4);
        assert.strictEqual(snapToTabStop(4, 4), 4);
        assert.strictEqual(snapToTabStop(5, 4), 8);
        assert.strictEqual(snapToTabStop(10, 4), 12);
        assert.strictEqual(snapToTabStop(5, 2), 6);
    });

    it('aligns operators and trailing comments to multiples of tabSize when alignToTabStop=true (#118)', () => {
        const input = [
            'const a = 1; // first',
            'const abc = 2; // second',
        ];
        const actual = alignLines(input, 0, 'javascript', {
            alignToTabStop: true,
            tabSize: 4,
        });
        assert.deepStrictEqual(actual, [
            'const a     = 1;    // first',
            'const abc   = 2;    // second',
        ]);
        for (const line of actual) {
            assert.strictEqual(displayWidth(line.slice(0, line.indexOf('='))) % 4, 0);
            assert.strictEqual(displayWidth(line.slice(0, line.indexOf('//'))) % 4, 0);
        }
    });

    it('aligns trailing comments to configured commentColumn / ruler (#142)', () => {
        const input = [
            'a = 1 # short',
            'longer = 2 # long',
        ];
        const actual = alignLines(input, 0, 'python', { commentColumn: 40 });
        for (const line of actual) {
            assert.strictEqual(displayWidth(line.slice(0, line.indexOf('#'))), 40);
        }
    });

    it('falls back gracefully when code exceeds commentColumn (#142)', () => {
        const input = [
            'short = 1 # one',
            'very_very_long_variable_name_exceeding_col = 12345 # two',
        ];
        const actual = alignLines(input, 0, 'python', { commentColumn: 20 });
        const hashCols = actual.map((line) => displayWidth(line.slice(0, line.indexOf('#'))));
        assert.strictEqual(new Set(hashCols).size, 1);
        assert.ok(hashCols[0] > 50);
    });

    it('honors commentColumn in Align Comments Only mode (#142, #77)', () => {
        const doc = createDocument(
            [
                'x=1 # one',
                'yy=2 # two',
            ],
            'python',
        );
        const reps = computeCommentsOnlyReplacements(
            doc,
            [singleLineSelection(0)],
            createConfig({ commentColumn: 30 }),
        );
        assert.strictEqual(reps.length, 1);
        const lines = reps[0].text.split('\n');
        for (const line of lines) {
            assert.strictEqual(displayWidth(line.slice(0, line.indexOf('#'))), 30);
        }
    });
});
