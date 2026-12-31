// the DialogService renders the dialogs into the body, so the tests find them there.
import { Component, createEnvironmentInjector, EnvironmentInjector, inject, InjectionToken, Injector } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DialogTestingUtilities } from 'testing/dialog';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { provideDialogConfig } from './dialog-config.provider';
import { DialogRef } from './dialog-ref.model';
import { DialogComponent } from './dialog.component';
import { DialogService } from './dialog.service';

// what a part of the app provides, which the content of a dialog opened there injects.
const SECTION: InjectionToken<string> = new InjectionToken<string>('SECTION', { factory: () => 'app' });

@Component({
    selector: 'ui-section-content',
    template: '<h2>{{ section }}</h2>'
})
class SectionContentComponent {
    protected readonly section: string = inject(SECTION);
}

@Component({
    selector: 'ui-empty-content',
    template: '<p>The details of the order.</p>'
})
class EmptyContentComponent {}

@Component({
    selector: 'ui-confirm-content',
    template: '<button type="button">Delete</button>'
})
class ConfirmContentComponent {}

@Component({
    selector: 'ui-wide-section',
    template: '',
    providers: [provideDialogConfig({ size: 'lg', fullHeight: true }), { provide: SECTION, useValue: 'wide section' }]
})
class WideSectionComponent {
    readonly dialogService: DialogService = inject(DialogService);

    readonly injector: Injector = inject(Injector);
}

@Component({
    selector: 'ui-template-dialog',
    template: '<ui-dialog #dialog><h2>In the template</h2></ui-dialog>',
    imports: [DialogComponent],
    providers: [provideDialogConfig({ size: 'lg', closeOnEscape: false })]
})
class TemplateDialogComponent {}

function findDialog(): HTMLDialogElement {
    const dialog: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
    if (dialog == undefined) {
        throw new Error('No dialog is open.');
    }
    return dialog;
}

describe('DialogService', () => {
    let removeModalDialogs: () => void;

    beforeEach(() => {
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
    });

    afterEach(() => {
        removeModalDialogs();
        for (const dialog of document.querySelectorAll('ui-dialog')) {
            dialog.remove();
        }
    });

    test('opens a dialog as narrow as its content, which escape closes, without a config', () => {
        TestBed.inject(DialogService).open(SectionContentComponent);

        const dialog: HTMLDialogElement = findDialog();
        expect(dialog.classList).toContain('max-w-lg');
        expect(dialog.classList).not.toContain('h-full');
        expect(dialog.hasAttribute('closedby')).toBe(false);
    });

    test('opens with the defaults of provideDialogConfig, which the options of a dialog override', () => {
        TestBed.configureTestingModule({ providers: [provideDialogConfig({ size: 'lg', fullHeight: true, closeOnEscape: false })] });
        const dialogService: DialogService = TestBed.inject(DialogService);

        dialogService.open(SectionContentComponent);
        expect(findDialog().classList).toContain('max-w-4xl');
        expect(findDialog().classList).toContain('h-full');
        expect(findDialog().getAttribute('closedby')).toBe('none');

        dialogService.open(SectionContentComponent, undefined, { size: 'md', fullHeight: false, closeOnEscape: true });
        expect(findDialog().classList).toContain('max-w-lg');
        expect(findDialog().classList).not.toContain('h-full');
        expect(findDialog().hasAttribute('closedby')).toBe(false);
    });

    test('opens with the config of the part of the app it is injected in, with the content injecting from there', () => {
        const section: WideSectionComponent = TestBed.createComponent(WideSectionComponent).componentInstance;

        section.dialogService.open(SectionContentComponent);
        expect(findDialog().classList).toContain('max-w-4xl');
        expect(findDialog().classList).toContain('h-full');
        expect(findDialog().textContent).toContain('wide section');

        TestBed.inject(DialogService).open(SectionContentComponent);
        expect(findDialog().classList).toContain('max-w-lg');
        expect(findDialog().textContent).toContain('app');
    });

    test('gives the content the injector of its options, like the one of the component that opens it', () => {
        const section: WideSectionComponent = TestBed.createComponent(WideSectionComponent).componentInstance;

        // the DialogService of the app, opened from a part that provides something of its own
        TestBed.inject(DialogService).open(SectionContentComponent, undefined, { injector: section.injector });
        expect(findDialog().textContent).toContain('wide section');
        // its own config still decides how the dialog looks
        expect(findDialog().classList).toContain('max-w-lg');
    });

    test('gives the content what the route of the injector of its options provides', () => {
        // like the injector of a route, which a component on it falls back to
        const route: EnvironmentInjector = createEnvironmentInjector(
            [{ provide: SECTION, useValue: 'route section' }],
            TestBed.inject(EnvironmentInjector)
        );
        const injector: Injector = Injector.create({ providers: [], parent: route });

        TestBed.inject(DialogService).open(SectionContentComponent, undefined, { injector });
        expect(findDialog().textContent).toContain('route section');
    });

    test('shows only the component without a heading or a close button', () => {
        TestBed.inject(DialogService).open(SectionContentComponent);

        const dialog: HTMLDialogElement = findDialog();
        expect([...dialog.querySelectorAll('h2')].map(heading => heading.textContent)).toEqual(['app']);
        expect(dialog.querySelector('button')).toBeNull();
    });

    test('shows the heading of its options, which names it, with a button that closes it', async () => {
        const dialogRef: DialogRef<string> = TestBed.inject(DialogService).open<string>(EmptyContentComponent, undefined, {
            heading: 'Order 2026-041',
            closeButton: true
        });
        const dialog: HTMLDialogElement = findDialog();
        const heading: HTMLHeadingElement | null = dialog.querySelector('h2');
        expect(heading?.textContent).toBe('Order 2026-041');
        expect(dialog.getAttribute('aria-labelledby')).toBe(heading?.id);

        dialog.querySelector<HTMLButtonElement>('button[aria-label="Close"]')?.click();
        expect(await dialogRef.closed).toBeUndefined();
    });

    test('puts the close button after the content, so the browser focuses the content first when it opens', () => {
        TestBed.inject(DialogService).open(ConfirmContentComponent, undefined, { heading: 'Delete the order?', closeButton: true });

        expect([...findDialog().querySelectorAll('button')].map(button => button.getAttribute('aria-label') ?? button.textContent))
            .toEqual(['Delete', 'Close']);
    });

    test('keeps its close button from closing it while something it started runs', async () => {
        TestBed.configureTestingModule({ providers: [provideDialogConfig({ closeButton: true, closeLabel: 'Schließen' })] });
        const dialogRef: DialogRef = TestBed.inject(DialogService).open(EmptyContentComponent);
        let finish: () => void = () => undefined;
        const working: Promise<void> = dialogRef.keepOpenWhile(new Promise(resolve => finish = resolve));
        TestBed.tick();

        const close: HTMLButtonElement | null = findDialog().querySelector('button[aria-label="Schließen"]');
        expect(close?.disabled).toBe(true);
        finish();
        await working;
        TestBed.tick();
        expect(close?.disabled).toBe(false);
    });

    test('gives a dialog in a template the defaults of provideDialogConfig', () => {
        const fixture: ComponentFixture<TemplateDialogComponent> = TestBed.createComponent(TemplateDialogComponent);
        fixture.detectChanges();

        const dialog: HTMLDialogElement | null = (fixture.nativeElement as HTMLElement).querySelector('dialog');
        expect(dialog?.classList).toContain('max-w-4xl');
        expect(dialog?.getAttribute('closedby')).toBe('none');
    });
});