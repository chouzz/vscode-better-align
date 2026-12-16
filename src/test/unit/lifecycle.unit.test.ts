import * as assert from 'assert';
import { shouldTriggerAlignAfterEnter } from '../../core/enterTrigger';
import { whitespace } from '../../core/formatter';
import { alignLines } from './formatter.unit.test';

describe('Lifecycle & Stability Unit Tests', () => {
    describe('shouldTriggerAlignAfterEnter (#54, #160)', () => {
        it('triggers on single Enter newline', () => {
            assert.strictEqual(
                shouldTriggerAlignAfterEnter(true, false, {
                    isUndoOrRedo: false,
                    isActiveDocument: true,
                    contentChanges: [{ text: '\n' }],
                }),
                true,
            );
        });

        it('triggers on CRLF Enter with auto-indentation', () => {
            assert.strictEqual(
                shouldTriggerAlignAfterEnter(true, false, {
                    isUndoOrRedo: false,
                    isActiveDocument: true,
                    contentChanges: [{ text: '\r\n    ' }],
                }),
                true,
            );
        });

        it('does not trigger on Undo or Redo (#54)', () => {
            assert.strictEqual(
                shouldTriggerAlignAfterEnter(true, false, {
                    isUndoOrRedo: true,
                    isActiveDocument: true,
                    contentChanges: [{ text: '\n' }],
                }),
                false,
            );
        });

        it('does not trigger when already aligning (re-entrancy guard, #160)', () => {
            assert.strictEqual(
                shouldTriggerAlignAfterEnter(true, true, {
                    isUndoOrRedo: false,
                    isActiveDocument: true,
                    contentChanges: [{ text: '\n' }],
                }),
                false,
            );
        });

        it('does not trigger when disabled or on inactive document', () => {
            assert.strictEqual(
                shouldTriggerAlignAfterEnter(false, false, {
                    isUndoOrRedo: false,
                    isActiveDocument: true,
                    contentChanges: [{ text: '\n' }],
                }),
                false,
            );
            assert.strictEqual(
                shouldTriggerAlignAfterEnter(true, false, {
                    isUndoOrRedo: false,
                    isActiveDocument: false,
                    contentChanges: [{ text: '\n' }],
                }),
                false,
            );
        });

        it('does not trigger on multi-line paste or normal typing', () => {
            assert.strictEqual(
                shouldTriggerAlignAfterEnter(true, false, {
                    isUndoOrRedo: false,
                    isActiveDocument: true,
                    contentChanges: [{ text: 'const a = 1;\nconst b = 2;' }],
                }),
                false,
            );
            assert.strictEqual(
                shouldTriggerAlignAfterEnter(true, false, {
                    isUndoOrRedo: false,
                    isActiveDocument: true,
                    contentChanges: [{ text: 'a' }],
                }),
                false,
            );
            assert.strictEqual(
                shouldTriggerAlignAfterEnter(true, false, {
                    isUndoOrRedo: false,
                    isActiveDocument: true,
                    contentChanges: [],
                }),
                false,
            );
        });
    });

    describe('whitespace & empty line safety (#112)', () => {
        it('returns empty string for zero, negative, or non-finite counts instead of throwing RangeError', () => {
            assert.strictEqual(whitespace(0), '');
            assert.strictEqual(whitespace(-1), '');
            assert.strictEqual(whitespace(-100), '');
            assert.strictEqual(whitespace(NaN), '');
            assert.strictEqual(whitespace(Infinity), '');
            assert.strictEqual(whitespace(3), '   ');
        });

        it('does not throw on empty or whitespace-only lines', () => {
            assert.doesNotThrow(() => alignLines([''], 0));
            assert.doesNotThrow(() => alignLines(['    '], 0));
            assert.doesNotThrow(() => alignLines(['\t\t'], 0));
        });
    });
});
