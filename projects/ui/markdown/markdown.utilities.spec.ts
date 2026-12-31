import { describe, expect, test } from 'vitest';

import { MarkdownUtilities } from './markdown.utilities';

describe('MarkdownUtilities', () => {
    test('resolves the text of markdown on one line, its blocks apart by a space and without formatting', () => {
        const markdown: string = [
            '# Relaunch',
            '',
            'The **new** website, with [the shop](https://example.com/shop) & `code`.',
            '',
            '- Texts',
            '- Photos ![of the team](https://example.com/team.jpg)',
            '',
            'A line  ',
            'and the next <b>bold</b> one.'
        ].join('\n');

        expect(MarkdownUtilities.resolvePlainText(markdown))
            .toBe('Relaunch The new website, with the shop & code. Texts Photos of the team A line and the next bold one.');
    });

    test('resolves nothing for empty markdown', () => {
        expect(MarkdownUtilities.resolvePlainText('  \n\n ')).toBe('');
    });
});