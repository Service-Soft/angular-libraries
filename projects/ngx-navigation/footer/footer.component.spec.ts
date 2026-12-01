import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NavLinkComponent } from '@service-soft/ngx-navigation/nav-link';
import { NavTextComponent } from '@service-soft/ngx-navigation/nav-text';
import { FooterRow, provideNavigationConfig } from '@service-soft/ngx-navigation/navigation';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { describe, expect, test } from 'vitest';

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