import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { faCamera } from '@fortawesome/free-solid-svg-icons/faCamera';
import { NavLinkComponent } from '@service-soft/ngx-navigation/nav-link';
import { NavTextComponent } from '@service-soft/ngx-navigation/nav-text';
import { FooterRow, provideNavigationConfig } from '@service-soft/ngx-navigation/navigation';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { describe, expect, test } from 'vitest';

import { provideFooterConfig } from './footer-config.provider';
import { FooterComponent } from './footer.component';

const ROWS: FooterRow[] = [
    {
        elements: [
            { type: 'text', text: '© Service Soft' },
            { type: 'link', name: 'Imprint', route: 'imprint', position: 'end' },
            { type: 'link', name: 'Privacy', route: 'privacy', position: 'end' },
            { type: 'text', text: 'Hidden', position: 'center', condition: () => false }
        ]
    },
    { elements: [{ type: 'link', name: 'Status', url: 'https://status.example.com', position: 'center' }] }
];

describe('FooterComponent', () => {
    test('places the elements whose condition holds at the start, in the center and at the end of their rows', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
        const fixture: ComponentFixture<FooterComponent> = TestBed.createComponent(FooterComponent);
        fixture.componentRef.setInput('rows', ROWS);
        fixture.componentRef.setInput('components', { text: NavTextComponent, link: NavLinkComponent });
        await fixture.whenStable();
        const rows: Element[] = [...(fixture.nativeElement as HTMLElement).querySelectorAll('footer > ngx-nav-row')];

        expect(rows.map(row => [...row.children].map(group => group.textContent.replaceAll(/\s+/g, ' ').trim()))).toEqual([
            ['© Service Soft', '', 'Imprint Privacy'],
            ['', 'Status', '']
        ]);
    });

    test('is the container color of the page, or the color it or the config gives it, like a dark footer', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
        const fixture: ComponentFixture<FooterComponent> = TestBed.createComponent(FooterComponent);
        fixture.componentRef.setInput('rows', ROWS);
        fixture.componentRef.setInput('components', { text: NavTextComponent, link: NavLinkComponent });
        await fixture.whenStable();
        const footer: HTMLElement | null = (fixture.nativeElement as HTMLElement).querySelector('footer');
        expect(footer?.classList).toContain('bg-surface-container');
        // the line above it as well
        expect(footer?.classList).toContain('border-t');

        fixture.componentRef.setInput('color', 'inverse');
        await fixture.whenStable();
        expect(footer?.classList).toContain('surface-inverse');
        expect(footer?.classList).not.toContain('bg-surface-container');
        expect(footer?.classList).toContain('border-t');

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: [provideRouter([]), provideFooterConfig({ color: 'primary' })] });
        const configured: ComponentFixture<FooterComponent> = TestBed.createComponent(FooterComponent);
        configured.componentRef.setInput('rows', ROWS);
        configured.componentRef.setInput('components', { text: NavTextComponent, link: NavLinkComponent });
        await configured.whenStable();
        expect((configured.nativeElement as HTMLElement).querySelector('footer')?.classList).toContain('surface-primary');
    });

    test('shows only the icon of a link that hides its name always, which stays its name for screen readers', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
        const fixture: ComponentFixture<FooterComponent> = TestBed.createComponent(FooterComponent);
        fixture.componentRef.setInput('rows', [{ elements: [{ type: 'link', name: 'Gallery', url: 'https://example.com/gallery', icon: faCamera, hideText: 'always' }] }]);
        fixture.componentRef.setInput('components', { link: NavLinkComponent });
        await fixture.whenStable();
        const link: HTMLAnchorElement | null = (fixture.nativeElement as HTMLElement).querySelector('footer a');

        expect(link?.querySelector('svg')).not.toBeNull();
        expect(link?.querySelector('[data-text]')?.classList).toContain('sr-only');
        expect(link?.textContent.trim()).toBe('Gallery');
    });

    test('stacks the start, the center and the end of a row on a phone, centered, an empty one without a line of its own', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([]), provideNavigationConfig({ rowWidth: 'content' })] });
        const fixture: ComponentFixture<FooterComponent> = TestBed.createComponent(FooterComponent);
        fixture.componentRef.setInput('rows', ROWS);
        fixture.componentRef.setInput('components', { text: NavTextComponent, link: NavLinkComponent });
        await fixture.whenStable();
        const row: Element | null = (fixture.nativeElement as HTMLElement).querySelector('footer > ngx-nav-row');

        for (const group of row?.children ?? []) {
            expect(group.classList).toContain('basis-full');
            expect(group.classList).toContain('justify-center');
            expect(group.classList).toContain('empty:hidden');
        }
        expect(row?.children[0]?.classList).toContain('sm:justify-start');
        expect(row?.children[2]?.classList).toContain('sm:justify-end');
        // as wide as the content of the page, from provideNavigationConfig
        expect(row?.classList).toContain('max-w-section');
    });

    test('gives the end of a row without a center what its start leaves, from sm on, and the same space with a center', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
        const fixture: ComponentFixture<FooterComponent> = TestBed.createComponent(FooterComponent);
        fixture.componentRef.setInput('rows', ROWS);
        fixture.componentRef.setInput('components', { text: NavTextComponent, link: NavLinkComponent });
        await fixture.whenStable();
        const [side, centered] = [...(fixture.nativeElement as HTMLElement).querySelectorAll('footer > ngx-nav-row')];

        // the copyright as wide as it is, the legal links the rest of the row, so they wrap only where it is full
        expect(side?.children[0]?.classList).toContain('sm:basis-auto');
        expect(side?.children[0]?.classList).not.toContain('sm:flex-1');
        expect(side?.children[2]?.classList).toContain('sm:flex-1');
        // the start and the end the same, so the center is in the middle
        expect(centered?.children[0]?.classList).toContain('sm:flex-1');
        expect(centered?.children[2]?.classList).toContain('sm:flex-1');
    });

    test('lays out a row as columns of the same width in the order of the start, the center and the end', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
        const fixture: ComponentFixture<FooterComponent> = TestBed.createComponent(FooterComponent);
        fixture.componentRef.setInput('rows', [
            {
                layout: 'columns',
                elements: [
                    { type: 'text', text: 'Contact', position: 'end' },
                    { type: 'text', text: 'Opening hours', position: 'center' },
                    { type: 'text', text: 'Practice' }
                ]
            }
        ] satisfies FooterRow[]);
        fixture.componentRef.setInput('components', { text: NavTextComponent });
        await fixture.whenStable();
        const row: Element | null = (fixture.nativeElement as HTMLElement).querySelector('footer > ngx-nav-row');
        const columns: Element[] = [...row?.children ?? []];

        expect(columns.map(column => column.textContent.trim())).toEqual(['Practice', 'Opening hours', 'Contact']);
        // lined up at their top, each starting at the same width and growing by the same share
        expect(row?.classList).toContain('items-start');
        for (const column of columns) {
            expect(column.classList).toContain('basis-60');
            expect(column.classList).toContain('grow');
        }
    });

    test('separates a row with a divider from the rows above by a line', async () => {
        TestBed.configureTestingModule({ providers: [provideRouter([])] });
        const fixture: ComponentFixture<FooterComponent> = TestBed.createComponent(FooterComponent);
        fixture.componentRef.setInput('rows', [
            { layout: 'columns', elements: [{ type: 'text', text: 'Practice' }] },
            { divider: true, elements: [{ type: 'text', text: '© Service Soft' }] }
        ] satisfies FooterRow[]);
        fixture.componentRef.setInput('components', { text: NavTextComponent });
        await fixture.whenStable();
        const footer: Element | null = (fixture.nativeElement as HTMLElement).querySelector('footer');
        const rows: Element[] = [...footer?.querySelectorAll(':scope > ngx-nav-row') ?? []];

        // space between the rows, and a line only above the one with the divider
        expect(footer?.classList).toContain('gap-8');
        // and a line above the footer, which sets it apart from a section of its color
        expect(footer?.classList).toContain('border-t');
        expect(rows.map(row => row.classList.contains('border-t'))).toEqual([false, true]);
    });

    test('throws in development builds for a type without a component', async () => {
        // the error handler of the app gets it first, whose default would log it
        const errors: unknown[] = [];
        TestBed.configureTestingModule({ providers: [provideRouter([]), ErrorHandlerTestingUtilities.provideErrorList(errors)] });
        const fixture: ComponentFixture<FooterComponent> = TestBed.createComponent(FooterComponent);
        fixture.componentRef.setInput('rows', ROWS);
        fixture.componentRef.setInput('components', { link: NavLinkComponent });

        await expect(fixture.whenStable()).rejects.toThrow('The footer needs a component for "text"');
        expect(errors).toHaveLength(1);
    });
});