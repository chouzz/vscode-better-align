import * as assert from 'assert';
import { DEFAULT_SURROUND_SPACE } from '../../core/formatter';
import { alignLines } from './formatter.unit.test';

describe('Configurable Heuristics Unit Tests', () => {
    it('does not misalign Python tuple unpacking with first-word padding (#102)', () => {
        const input = [
            "report = func1('rname')",
            "year, month, day = format(date, 'abcd')",
            'filepath = report.get_filepath(year, month, date)',
        ];
        const actual = alignLines(input, 0, 'python');
        assert.deepStrictEqual(actual, [
            "report           = func1('rname')",
            "year, month, day = format(date, 'abcd')",
            'filepath         = report.get_filepath(year, month, date)',
        ]);
    });

    it('does not insert extra spaces inside 3+ word C++ declarations (#116)', () => {
        const input = [
            'constexpr auto NaN = std::numeric_limits<double>::quiet_NaN();',
            'Eigen::VectorXd current_penalties = Eigen::VectorXd::Constant(constrain_number, NaN);',
        ];
        const actual = alignLines(input, 0, 'cpp');
        assert.deepStrictEqual(actual, [
            'constexpr auto NaN                = std::numeric_limits<double>::quiet_NaN();',
            'Eigen::VectorXd current_penalties = Eigen::VectorXd::Constant(constrain_number, NaN);',
        ]);
    });

    it('keeps colon/!:/?: attached to left word when surroundSpace.colon is [-1, 1] (#117, #74)', () => {
        const input = [
            'private a: number;',
            'private another: number;',
            'private explicit!: number;',
            'private optional?: number;',
        ];
        const actual = alignLines(input, 0, 'typescript', {
            surroundSpace: { ...DEFAULT_SURROUND_SPACE, colon: [-1, 1] },
        });
        assert.deepStrictEqual(actual, [
            'private a:         number;',
            'private another:   number;',
            'private explicit!: number;',
            'private optional?: number;',
        ]);
    });

    it('allows disabling first-word alignment via alignFirstWord=false (#135)', () => {
        const input = [
            'var abc = 123;',
            'var fsdafsf = 32423;',
            'fasdf = 1231321;',
        ];
        const actual = alignLines(input, 0, 'javascript', { alignFirstWord: false });
        assert.deepStrictEqual(actual, [
            'var abc     = 123;',
            'var fsdafsf = 32423;',
            'fasdf       = 1231321;',
        ]);
    });

    it('does not implicitly align inline commas by default (#121)', () => {
        const input = [
            '$a = Select col1, col2, col3',
            '$longer = Select x, y, z',
        ];
        const actual = alignLines(input, 0, 'powershell');
        assert.deepStrictEqual(actual, [
            '$a      = Select col1, col2, col3',
            '$longer = Select x, y, z',
        ]);
    });

    it('supports opting into inline comma alignment via alignComma=true', () => {
        const input = [
            '$a = col1, col2',
            '$longer = longer_col1, col2',
        ];
        const actual = alignLines(input, 0, 'powershell', { alignComma: true });
        assert.deepStrictEqual(actual, [
            '$a      = col1,        col2',
            '$longer = longer_col1, col2',
        ]);
    });

    it('does not split bracketed expressions when mixed with two-word declarations', () => {
        const input = [
            'const a = 1;',
            'arr[0] = 2;',
        ];
        const actual = alignLines(input, 0, 'javascript');
        assert.deepStrictEqual(actual, [
            'const a      = 1;',
            '      arr[0] = 2;',
        ]);
    });
});
