import * as assert from 'assert';
import { alignLines } from './formatter.unit.test';

describe('Comment Alignment & Indentation Unit Tests', () => {
    describe('Standalone comment idempotency (#160, #120, #105)', () => {
        it('does not shift /// doc comments right on repeated alignment (#160)', () => {
            const input = [
                '    /// Summary line 1',
                '    /// Summary line 2',
            ];
            const first = alignLines(input, 0, 'csharp');
            assert.deepStrictEqual(first, input);

            const second = alignLines(first, 0, 'csharp');
            assert.deepStrictEqual(second, input);
        });

        it('does not shift a single standalone comment on first line (#105)', () => {
            const input = ['// First line comment'];
            const first = alignLines(input, 0, 'javascript');
            assert.deepStrictEqual(first, input);

            const second = alignLines(first, 0, 'javascript');
            assert.deepStrictEqual(second, input);
        });

        it('aligns misaligned standalone comments to base indentation and stays idempotent (#120)', () => {
            const input = [
                '    // comment 1',
                '        // comment 2',
                '  // comment 3',
            ];
            const expected = [
                '  // comment 1',
                '  // comment 2',
                '  // comment 3',
            ];
            const first = alignLines(input, 0, 'javascript');
            assert.deepStrictEqual(first, expected);

            const second = alignLines(first, 0, 'javascript');
            assert.deepStrictEqual(second, expected);
        });

        it('still aligns trailing comments after code with configured spacing', () => {
            const input = [
                'const a = 1; // short',
                'const longerVar = 2; // long',
            ];
            const actual = alignLines(input, 0, 'javascript');
            assert.deepStrictEqual(actual, [
                'const a         = 1;  // short',
                'const longerVar = 2;  // long',
            ]);
        });
    });

    describe('Indentation preservation & indentBase (#73)', () => {
        it('preserves single and multi-level tab indentation in PHP (#73)', () => {
            const input = [
                '\t\t$testing = \'test\';',
                '\t\t$testing_123 = 456;',
            ];
            const actual = alignLines(input, 0, 'php');
            assert.deepStrictEqual(actual, [
                '\t\t$testing     = \'test\';',
                '\t\t$testing_123 = 456;',
            ]);
        });

        it('does not replace tab indentation with spaces when later lines have extra spaces (#73)', () => {
            const input = [
                '\t$a = 1;',
                '\t  $bb = 2;',
            ];
            const actual = alignLines(input, 0, 'php');
            assert.deepStrictEqual(actual, [
                '\t$a  = 1;',
                '\t$bb = 2;',
            ]);
        });

        it('honors indentBase=activeline', () => {
            const input = [
                '  const a = 1;',
                '      const bb = 2;',
            ];
            const actual = alignLines(input, 1, 'javascript', { indentBase: 'activeline' });
            assert.deepStrictEqual(actual, [
                '      const a  = 1;',
                '      const bb = 2;',
            ]);
        });

        it('honors indentBase=dontchange and preserves tabs', () => {
            const input = [
                '\t$a = 1;',
                '\t$bb = 2;',
                '\t\t$cc = 3;',
            ];
            const actual = alignLines(input, 0, 'php', { indentBase: 'dontchange' });
            assert.deepStrictEqual(actual, [
                '\t$a  = 1;',
                '\t$bb = 2;',
            ]);
        });
    });
});
