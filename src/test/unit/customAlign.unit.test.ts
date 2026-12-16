import * as assert from 'assert';
import {
    alignLinesByPattern,
    computeCommentsOnlyReplacements,
    computeCustomAlignReplacements,
    parseUserPattern,
} from '../../core/customAlign';
import { createConfig, createDocument, singleLineSelection } from './formatter.unit.test';

describe('Custom Delimiter, Regex & Comments-Only Alignment Unit Tests', () => {
    it('parses literal patterns and /regex/ syntax', () => {
        assert.deepStrictEqual(parseUserPattern(','), { pattern: ',', isRegex: false });
        assert.deepStrictEqual(parseUserPattern('->'), { pattern: '->', isRegex: false });
        assert.deepStrictEqual(parseUserPattern('/\\s+(?=\\w+=)/'), { pattern: '\\s+(?=\\w+=)', isRegex: true });
    });

    it('aligns by any arbitrary character such as < or # (#78, #115, #133)', () => {
        const input = [
            'a < 10',
            'longerVar < 20',
            'x < 30',
        ];
        assert.deepStrictEqual(alignLinesByPattern(input, '<'), [
            'a         < 10',
            'longerVar < 20',
            'x         < 30',
        ]);
    });

    it('aligns commas inside parentheses/brackets (#129)', () => {
        const input = [
            '    parser.add_argument("--a", required=True, type=str)',
            '    parser.add_argument("--long-flag", required=False, type=int)',
        ];
        assert.deepStrictEqual(alignLinesByPattern(input, ','), [
            '    parser.add_argument("--a",         required=True,  type=str)',
            '    parser.add_argument("--long-flag", required=False, type=int)',
        ]);
    });

    it('aligns chained method calls by -> (#106)', () => {
        const input = [
            "    $person->setName('My Person')",
            "    $otherUser->setDocument('123456789')",
            '    $p->getPerson();',
        ];
        assert.deepStrictEqual(alignLinesByPattern(input, '->'), [
            "    $person   ->setName('My Person')",
            "    $otherUser->setDocument('123456789')",
            '    $p        ->getPerson();',
        ]);
    });

    it('aligns multiple attributes on one line using regex (#122)', () => {
        const input = [
            'property name="projectId" type="string" dbtype="varchar" maxlength="36";',
            'property name="eventId" type="string" dbtype="varchar" maxlength="36";',
            'property name="source" type="string" dbtype="varchar" maxlength="50";',
        ];
        const actual = alignLinesByPattern(input, '/\\s+(?=\\w+=)/');
        const typeCols = actual.map((l) => l.indexOf('type='));
        const dbtypeCols = actual.map((l) => l.indexOf('dbtype='));
        const maxCols = actual.map((l) => l.indexOf('maxlength='));
        assert.strictEqual(new Set(typeCols).size, 1);
        assert.strictEqual(new Set(dbtypeCols).size, 1);
        assert.strictEqual(new Set(maxCols).size, 1);
    });

    it('auto-expands single-line selection across neighboring lines containing the delimiter', () => {
        const doc = createDocument([
            'unrelated header',
            'a | 1',
            'longer | 2',
            '',
            'other | 3',
        ]);
        const reps = computeCustomAlignReplacements(doc, [singleLineSelection(1)], '|');
        assert.strictEqual(reps.length, 1);
        assert.strictEqual(reps[0].startLine, 1);
        assert.strictEqual(reps[0].endLine, 2);
        assert.strictEqual(reps[0].text, 'a      | 1\nlonger | 2');
    });

    it('handles invalid regex gracefully without throwing', () => {
        const input = ['a = 1', 'bb = 2'];
        assert.deepStrictEqual(alignLinesByPattern(input, '/[unclosed/'), input);
    });

    it('aligns trailing comments only without modifying code operators (#77)', () => {
        const doc = createDocument(
            [
                'const a=1; // first',
                'const veryLongVariable=2; // second',
                'const b=3; // third',
            ],
            'javascript',
        );
        const config = createConfig();
        const reps = computeCommentsOnlyReplacements(doc, [singleLineSelection(0)], config);
        assert.strictEqual(reps.length, 1);
        assert.strictEqual(
            reps[0].text,
            [
                'const a=1;                 // first',
                'const veryLongVariable=2;  // second',
                'const b=3;                 // third',
            ].join('\n'),
        );
    });

    it('aligns Python # trailing comments only (#77)', () => {
        const doc = createDocument(
            [
                'x=1 # one',
                'longer_name=2 # two',
            ],
            'python',
        );
        const reps = computeCommentsOnlyReplacements(doc, [singleLineSelection(0)], createConfig());
        assert.strictEqual(reps.length, 1);
        assert.strictEqual(
            reps[0].text,
            [
                'x=1            # one',
                'longer_name=2  # two',
            ].join('\n'),
        );
    });
});
