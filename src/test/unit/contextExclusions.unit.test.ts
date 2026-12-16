import * as assert from 'assert';
import { alignLines } from './formatter.unit.test';

describe('Context-Aware Exclusion Rules Unit Tests', () => {
    it('does not split colons in CSS/SCSS nested pseudo-selectors like &:hover (#159)', () => {
        const input = [
            '  color: red;',
            '  background-color: blue;',
            '  &:hover {',
            '    color: green;',
            '  }',
        ];
        // Aligning inside property block stops before &:hover and does not corrupt &:hover
        const propsAligned = alignLines(input, 0, 'scss');
        assert.deepStrictEqual(propsAligned, [
            '  color           : red;',
            '  background-color: blue;',
        ]);

        // Invoking align directly on &:hover line leaves it untouched
        const pseudoAligned = alignLines(input, 2, 'scss');
        assert.deepStrictEqual(pseudoAligned, ['  &:hover {']);
    });

    it('does not split colons in URLs (#144)', () => {
        const input = [
            'homepage = https://example.com:8080/docs',
            'api = http://localhost:3000/v1',
        ];
        const actual = alignLines(input, 0, 'ini');
        assert.deepStrictEqual(actual, [
            'homepage = https://example.com:8080/docs',
            'api      = http://localhost:3000/v1',
        ]);

        // Standalone URL lines should not align on the URL colon
        const urlOnly = [
            'https://short.io/a',
            'https://very-long-domain.example.com/b',
        ];
        const urlAligned = alignLines(urlOnly, 0, 'plaintext');
        assert.deepStrictEqual(urlAligned, ['https://short.io/a']);
    });

    it('does not split colons in XAML namespace prefixes (#128)', () => {
        const input = [
            '    xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"',
            '    x:Name="MainGrid"',
            '    mc:Ignorable="d"',
        ];
        const actual = alignLines(input, 0, 'xaml');
        // No spaces inserted around ':' in xmlns:x, x:Name, mc:Ignorable
        for (const line of actual) {
            assert.ok(!line.includes(': '), `Unexpected space after colon in: ${line}`);
        }
        assert.strictEqual(actual[0].includes('xmlns:x'), true);
        assert.strictEqual(actual[1].includes('x:Name'), true);
        assert.strictEqual(actual[2].includes('mc:Ignorable'), true);
    });

    it('does not mangle HTML markup inside PHP files (#79)', () => {
        const input = [
            '<body>',
            '        <form action="">',
            '            <input type="text" name="" />',
            '        </form>',
            '</body>',
        ];
        const actual = alignLines(input, 1, 'php');
        assert.deepStrictEqual(actual, ['        <form action="">']);

        const inputLine = alignLines(input, 2, 'php');
        assert.deepStrictEqual(inputLine, ['            <input type="text" name="" />']);
    });

    it('still aligns JS/CSS inside <script> and <style> blocks in HTML files', () => {
        const scriptLines = [
            '<script>',
            '  const a = 1;',
            '  const longer = 2;',
            '</script>',
        ];
        assert.deepStrictEqual(alignLines(scriptLines, 1, 'html'), [
            '  const a      = 1;',
            '  const longer = 2;',
        ]);

        const styleLines = [
            '<style>',
            '  color: red;',
            '  background-color: blue;',
            '</style>',
        ];
        assert.deepStrictEqual(alignLines(styleLines, 1, 'html'), [
            '  color           : red;',
            '  background-color: blue;',
        ]);
    });

    it('aligns React TSX import from statements (#151)', () => {
        const input = [
            "import { canAddMessage, getMessage, getOwnMessage } from '../utils/API_Msg';",
            "import { getImgURL } from '../utils/API_Artifacts';",
            "import { useUserProfileStore } from '../utils/State_Profile';",
            "import { useTranslation } from 'react-i18next';",
            'import { ChatTeardropTextIcon } from "@phosphor-icons/react";',
            "import { Trans } from 'react-i18next';",
        ];
        const actual = alignLines(input, 0, 'typescriptreact');
        const fromCols = actual.map((line) => line.indexOf('from '));
        assert.strictEqual(new Set(fromCols).size, 1);
        assert.strictEqual(actual.length, 6);
    });
});
