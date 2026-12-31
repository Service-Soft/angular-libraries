import { DestroyRef, Directive, DOCUMENT, ElementRef, inject } from '@angular/core';

// drawn like a menu, a step smaller: on the surface, with a border, on elevation 2. It is a popover in the top layer,
// whose place the browser would center in the page: inset-auto and m-0 undo that, and the code places it at its
// element. It takes the pointer, so the pointer can move onto it without it closing (WCAG 1.4.13).
const TOOLTIP_CLASSES: string = `
    fixed inset-auto m-0 max-w-xs rounded-menu border border-outline-variant bg-surface px-2 py-1 text-start text-body-sm font-normal
    text-on-surface shadow-2
`;

// how long the pointer rests on the element before the tooltip shows, so it doesn't flash up while the pointer passes,
// and how long it may take from the element onto the tooltip.
const SHOW_DELAY: number = 400;
const HIDE_DELAY: number = 150;

// the space between the element and the tooltip, and the least space to the edges of the window, in px.
const GAP: number = 6;

let nextId: number = 0;

/**
 * Shows the name of an element that has no text of its own, like an icon-only button, as a tooltip:
 * `<a href="…" uiTooltip aria-label="Our code on GitHub"><ui-icon [icon]="faGithub" /></a>`. Every `ui-button` has it
 * already, so an `iconOnly` button shows its `aria-label` without anything else. The text is its `aria-label`, or the
 * text of the elements its `aria-labelledby` names, read whenever it shows, so a bound label stays current. It shows
 * after the pointer rested on the element, and right away when the keyboard focuses it; it stays while the pointer
 * moves onto it, and escape closes it. Screen readers read the name already, so they skip it. An element with text of
 * its own shows none.
 */
@Directive({
    selector: '[uiTooltip]',
    host: {
        '(pointerenter)': 'scheduleShow($event)',
        '(pointerleave)': 'scheduleHide()',
        '(focusin)': 'showOnKeyboardFocus()',
        '(focusout)': 'hide()',
        '(click)': 'hide()'
    }
})
export class TooltipDirective {
    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    private readonly document: Document = inject(DOCUMENT);

    private tooltip: HTMLElement | undefined;

    private shown: boolean = false;

    private timer: ReturnType<typeof setTimeout> | undefined;

    constructor() {
        inject(DestroyRef).onDestroy(() => {
            this.hide();
            this.tooltip?.remove();
        });
    }

    // escape closes it wherever the focus is, also while only the pointer rests on the element.
    private readonly hideOnEscape: (event: KeyboardEvent) => void = event => {
        if (event.key === 'Escape') {
            this.hide();
        }
    };

    /**
     * Shows the tooltip once the pointer rested on the element. A touch shows none, as it is a tap.
     * @param event - The pointer that entered.
     */
    // every ui-button has this directive, so one with text, which never shows a tooltip, starts no timer either.
    protected scheduleShow(event: PointerEvent): void {
        if (event.pointerType === 'touch' || this.findText() == undefined) {
            return;
        }
        this.clearTimer();
        this.timer = setTimeout(() => this.show(), SHOW_DELAY);
    }

    /**
     * Hides the tooltip unless the pointer reaches it in time.
     */
    protected scheduleHide(): void {
        if (!this.shown && this.timer == undefined) {
            return;
        }
        this.clearTimer();
        this.timer = setTimeout(() => this.hide(), HIDE_DELAY);
    }

    /**
     * Shows the tooltip right away when the keyboard focused the element, not when a click did.
     */
    protected showOnKeyboardFocus(): void {
        if (this.element.matches(':focus-visible')) {
            this.show();
        }
    }

    /**
     * Hides the tooltip.
     */
    protected hide(): void {
        this.clearTimer();
        this.document.removeEventListener('keydown', this.hideOnEscape);
        if (this.shown) {
            this.shown = false;
            this.tooltip?.hidePopover();
        }
    }

    private show(): void {
        this.clearTimer();
        const text: string | undefined = this.findText();
        if (text == undefined) {
            return;
        }
        const tooltip: HTMLElement = this.resolveTooltip();
        tooltip.textContent = text;
        if (!this.shown) {
            this.shown = true;
            tooltip.showPopover();
        }
        this.place(tooltip);
        this.document.addEventListener('keydown', this.hideOnEscape);
    }

    // the name, read when it shows. Only an element without text of its own shows it: one with text shows its name.
    private findText(): string | undefined {
        if (this.element.textContent.trim() !== '') {
            return undefined;
        }
        const labelledBy: string | null = this.element.getAttribute('aria-labelledby');
        const text: string = labelledBy == undefined
            ? this.element.getAttribute('aria-label') ?? ''
            : labelledBy.split(/\s+/)
                .map(id => this.document.getElementById(id)?.textContent.trim() ?? '')
                .join(' ');
        return text.trim() === '' ? undefined : text.trim();
    }

    // made when it first shows, next to the element, so it takes the colors of the theme of the part of the page the
    // element is in. A hidden popover takes no room, and a shown one is in the top layer.
    private resolveTooltip(): HTMLElement {
        if (this.tooltip != undefined) {
            return this.tooltip;
        }
        const tooltip: HTMLElement = this.document.createElement('span');
        tooltip.id = `ui-tooltip-${nextId++}`;
        tooltip.className = TOOLTIP_CLASSES;
        tooltip.setAttribute('popover', 'manual');
        tooltip.setAttribute('aria-hidden', 'true');
        tooltip.addEventListener('pointerenter', () => this.clearTimer());
        tooltip.addEventListener('pointerleave', () => this.scheduleHide());
        this.element.after(tooltip);
        this.tooltip = tooltip;
        return tooltip;
    }

    // above the element, centered, or below it where the window has no room above. It stays inside the window.
    private place(tooltip: HTMLElement): void {
        const anchor: DOMRect = this.element.getBoundingClientRect();
        const { width, height } = tooltip.getBoundingClientRect();
        const above: number = anchor.top - height - GAP;
        const top: number = above >= GAP ? above : anchor.bottom + GAP;
        const centered: number = anchor.left + ((anchor.width - width) / 2);
        const left: number = Math.max(GAP, Math.min(centered, this.document.documentElement.clientWidth - width - GAP));
        tooltip.style.top = `${top}px`;
        tooltip.style.left = `${left}px`;
    }

    private clearTimer(): void {
        if (this.timer != undefined) {
            clearTimeout(this.timer);
            this.timer = undefined;
        }
    }
}