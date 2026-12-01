import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRichTextConfig } from '@service-soft/ui/rich-text';
import { describe, expect, test } from 'vitest';

import { MarkdownComponent } from './markdown.component';

@Component({
    selector: 'ui-host',
    template: '<ui-markdown [markdown]="markdown()" [breaks]="breaks()" />',
    imports: [MarkdownComponent]
})
class HostComponent {
    readonly markdown: WritableSignal<string> = signal('');
    readonly breaks: WritableSignal<boolean> = signal(true);
}

async function render(markdown: string, breaks: boolean = true): Promise<HTMLElement> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.markdown.set(markdown);
    fixture.componentInstance.breaks.set(breaks);
    await fixture.whenStable();
    const content: HTMLElement | null = (fixture.nativeElement as HTMLElement).querySelector('ui-rich-text > div');
    if (content == undefined) {
        throw new Error('The markdown rendered nothing.');
    }
    return content;
}

// every way a text could bring code into the page: elements and attributes that run it, urls that do, and the quotes
// that would end an attribute early.
const ATTACKS: string[] = [
    '<script>alert(1)</script>',
    '<img src="x" onerror="alert(1)">',
    'Hello <b onmouseover="alert(1)">you</b>',
    '<iframe src="javascript:alert(1)"></iframe>',
    '<a href="javascript:alert(1)">raw link</a>',
    '[click](javascript:alert(1))',
    '[click](JaVaScRiPt:alert(1))',
    '![image](javascript:alert(1))',
    '[click](https://example.com" onclick="alert(1))',
    '[click](https://example.com "a\\" onclick=\\"alert(1)")',
    '<svg onload="alert(1)"></svg>',
    '<details open ontoggle="alert(1)">x</details>',
    '```\n<script>alert(1)</script>\n```',
    '<javascript:alert(1)>'
];

function findRunnableCode(content: HTMLElement): string[] {
    const elements: Element[] = [...content.querySelectorAll('*')];
    const handlers: string[] = elements.flatMap(element => [...element.attributes]
        .filter(attribute => attribute.name.startsWith('on'))
        .map(attribute => `${element.tagName} ${attribute.name}`));
    const urls: string[] = elements.flatMap(element => ['href', 'src']
        .map(name => element.getAttribute(name))
        .filter(url => url != undefined && /^\s*javascript:/i.test(url))
        .map(url => `${element.tagName} ${url}`));
    const tags: string[] = elements.filter(element => ['SCRIPT', 'IFRAME', 'SVG', 'OBJECT', 'EMBED'].includes(element.tagName.toUpperCase()))
        .map(element => element.tagName);
    return [...handlers, ...urls, ...tags];
}

describe('MarkdownComponent', () => {
    test('renders headings, emphasis, lists, code and tables in a rich text', async () => {
        const content: HTMLElement = await render([
            '## Steps',
            '',
            'Write **bold** and *italic* with `code`.',
            '',
            '- one',
            '- two',
            '',
            '| A | B |',
            '|---|---|',
            '| 1 | 2 |'
        ].join('\n'));

        expect(content.querySelector('h2')?.textContent).toBe('Steps');
        expect(content.querySelector('strong')?.textContent).toBe('bold');
        expect(content.querySelector('em')?.textContent).toBe('italic');
        expect(content.querySelector('code')?.textContent).toBe('code');
        expect([...content.querySelectorAll('li')].map(item => item.textContent)).toEqual(['one', 'two']);
        expect(content.querySelector('td')?.textContent).toBe('1');
    });

    test('opens links in a new tab without access to the page, also urls written as they are', async () => {
        const content: HTMLElement = await render('See [the docs](https://example.com/docs "Docs") or https://example.com/faq');
        const links: HTMLAnchorElement[] = [...content.querySelectorAll('a')];

        expect(links.map(link => [link.getAttribute('href'), link.textContent, link.target, link.rel])).toEqual([
            ['https://example.com/docs', 'the docs', '_blank', 'noopener noreferrer'],
            ['https://example.com/faq', 'https://example.com/faq', '_blank', 'noopener noreferrer']
        ]);
        expect(links[0]?.title).toBe('Docs');
    });

    test('shows html inside of the markdown as the text it is', async () => {
        const content: HTMLElement = await render('A <b>bold</b> claim\n\n<div class="x">block</div>');

        expect(content.querySelector('b')).toBeNull();
        expect(content.querySelector('div')).toBeNull();
        expect(content.textContent).toContain('A <b>bold</b> claim');
        expect(content.textContent).toContain('<div class="x">block</div>');
    });

    test.for(ATTACKS)('runs no code of %s', async attack => {
        const content: HTMLElement = await render(attack);

        expect(findRunnableCode(content)).toEqual([]);
    });

    test('keeps a link to javascript: dead, as the sanitizer of Angular makes it', async () => {
        const content: HTMLElement = await render('[click](javascript:alert(1))');

        expect(content.querySelector('a')?.getAttribute('href')).toBe('unsafe:javascript:alert(1)');
    });

    test('stays safe when the rich texts of the app trust their html as it is', async () => {
        TestBed.configureTestingModule({ providers: [provideRichTextConfig({ sanitize: html => html })] });

        for (const attack of ATTACKS) {
            expect(findRunnableCode(await render(attack)), attack).toEqual([]);
        }
    });

    test('makes a single line break one, or only an empty line a new paragraph without breaks', async () => {
        expect((await render('first\nsecond')).querySelectorAll('br')).toHaveLength(1);

        const content: HTMLElement = await render('first\nsecond', false);
        expect(content.querySelectorAll('br')).toHaveLength(0);
        expect(content.querySelectorAll('p')).toHaveLength(1);
    });
});
