import { afterEveryRender, afterRenderEffect, computed, Directive, model, ModelSignal, signal, Signal, WritableSignal } from '@angular/core';

import { BaseInputDirective } from './base-input.directive';
import { INPUT_BOX_BACKGROUND_CLASSES } from './input-box-classes';
import { INPUT_SIZE_CLASSES } from './input-size-classes';
import { InputTextBadge } from './input-text-badge.model';
import { InputTextBadgeUtilities } from './input-text-badge.utilities';
import { InputTextEdit } from './input-text-edit.model';
import { InputTextSelection } from './input-text-selection.model';

// the box of the native input, with its border, padding and font, so the text of the layer behind it lies under its
// text. The native input is disabled by its own opacity, which doesn't reach what is behind it.
const BADGE_LAYER_CLASSES: string = 'rounded-input border border-transparent text-body';
const DISABLED_BADGE_LAYER_CLASSES: string = 'opacity-50';

/**
 * What a text input has, beside what every input has: badges, parts of its text that are deleted as a whole and that
 * the cursor never stops inside, like a name that stands for another one. A control extends it, renders
 * ui-input-text-badges behind its native input or textarea, marked #nativeInput, while showsBadges is true, and calls
 * changeText on its input event, followSelection whenever the selection may have changed and followScroll on its
 * scroll event.
 */
@Directive()
export abstract class BaseTextInputDirective<E extends HTMLInputElement | HTMLTextAreaElement> extends BaseInputDirective<string, E> {
    /**
     * The parts of the text that show as badges. An edit that cuts into one removes it as a whole, and the cursor
     * passes over it. They move with the text as the user edits it, bind them with [(badges)] to keep up with them. A
     * badge that doesn't fit into the text doesn't show.
     */
    readonly badges: ModelSignal<InputTextBadge[]> = model<InputTextBadge[]>([]);

    /**
     * The badges that fit into the text, in their order.
     */
    protected readonly shownBadges: Signal<InputTextBadge[]> = computed(() => {
        return this.allowsBadges() ? InputTextBadgeUtilities.resolveFitting(this.value(), this.badges()) : [];
    });

    /**
     * Whether the input shows badges, behind its native input.
     */
    protected readonly showsBadges: Signal<boolean> = computed(() => this.shownBadges().length > 0);

    /**
     * How far the native input is scrolled to the right, which the badges follow.
     */
    protected readonly scrollLeft: WritableSignal<number> = signal(0);

    /**
     * How far the native input is scrolled down, which the badges follow.
     */
    protected readonly scrollTop: WritableSignal<number> = signal(0);

    /**
     * The id of the text that tells screen readers how the badges are edited.
     */
    protected readonly badgesDescriptionId: Signal<string> = computed(() => `${this.inputId()}-badges`);

    /**
     * The text that tells screen readers how the badges are edited.
     */
    protected readonly badgesDescription: string = this.config.textBadgesDescription;

    /**
     * The ids the native input is described by: the hint or the error, and how the badges are edited while there are.
     */
    protected readonly nativeDescribedBy: Signal<string | undefined> = computed(() => {
        const ids: string[] = [this.describedBy(), this.showsBadges() ? this.badgesDescriptionId() : undefined]
            .filter(id => id != undefined);
        return ids.length > 0 ? ids.join(' ') : undefined;
    });

    /**
     * The tailwind classes of the layer that draws the badges.
     */
    protected readonly badgeLayerClasses: Signal<string> = computed(() => {
        return [
            BADGE_LAYER_CLASSES,
            INPUT_BOX_BACKGROUND_CLASSES[this.readonly() ? 'readonly' : 'editable'],
            INPUT_SIZE_CLASSES[this.size()],
            this.disabled() ? DISABLED_BADGE_LAYER_CLASSES : '',
            this.resolveBadgeLayerClasses()
        ].join(' ');
    });

    // what was selected after the last change of the selection, which tells the direction the cursor moved in.
    private selection: InputTextSelection = { start: 0, end: 0 };

    constructor() {
        super();
        // instead of [value], which writes the value after every keystroke: once an edit of a badge changed it, Chromium
        // and Firefox move the cursor to the end as the value it already has is written again. Like the value accessor
        // of Angular forms, only a value set from code is written.
        afterRenderEffect({
            write: () => {
                const element: E = this.nativeInput().nativeElement;
                const value: string = this.value();
                if (element.value !== value) {
                    element.value = value;
                }
            }
        });
        afterEveryRender(() => {
            // the text scrolls without a scroll event as well, like when a value set from code is shorter.
            if (this.showsBadges()) {
                this.followScroll();
            }
        });
    }

    /**
     * Takes the text the user changed the native input to, and keeps the badges in place: an edit that cut into a
     * badge removes it as a whole, and the badges after it move with their text. Call it on the input event of the
     * native input.
     * @param event - The input event.
     */
    protected changeText(event: Event): void {
        const element: E = this.nativeInput().nativeElement;
        const badges: InputTextBadge[] = this.shownBadges();
        if (badges.length === 0) {
            this.value.set(element.value);
            return;
        }
        const caret: number = element.selectionStart ?? element.value.length;
        // an input method that composes a text keeps it apart until it is done, which a changed text would break.
        const composing: boolean = event instanceof InputEvent && event.isComposing;
        const edit: InputTextEdit = InputTextBadgeUtilities.resolveEdit(this.value(), element.value, caret, badges, !composing);
        if (edit.caret != undefined) {
            element.value = edit.value;
            element.setSelectionRange(edit.caret, edit.caret);
        }
        const end: number = edit.caret ?? caret;
        this.selection = { start: end, end };
        this.badges.set(edit.badges);
        this.value.set(edit.value);
    }

    /**
     * Moves the cursor and the ends of the selection out of the badges: past a badge in the direction they moved, or
     * to hold the whole badge for a selection made at once, like by a double click. Call it whenever the selection of
     * the native input may have changed.
     */
    protected followSelection(): void {
        const element: E = this.nativeInput().nativeElement;
        const { selectionStart, selectionEnd } = element;
        if (selectionStart == undefined || selectionEnd == undefined) {
            return;
        }
        const selection: InputTextSelection = { start: selectionStart, end: selectionEnd };
        const followed: InputTextSelection | undefined = InputTextBadgeUtilities.resolveSelection(
            selection,
            this.selection,
            this.shownBadges()
        );
        if (followed != undefined) {
            element.setSelectionRange(followed.start, followed.end, element.selectionDirection ?? 'none');
        }
        this.selection = followed ?? selection;
    }

    /**
     * Moves the badges along as the native input scrolls. Call it on the scroll event of the native input.
     */
    protected followScroll(): void {
        const element: E = this.nativeInput().nativeElement;
        this.scrollLeft.set(element.scrollLeft);
        this.scrollTop.set(element.scrollTop);
    }

    /**
     * Resolves the background of the native input, transparent while the badges behind it show, whose layer draws it.
     * @returns The tailwind classes.
     */
    // positioned, so it lies above the layer, which is positioned as well and comes before it.
    protected override resolveBackgroundClasses(): string {
        return this.showsBadges() ? 'relative bg-transparent' : super.resolveBackgroundClasses();
    }

    /**
     * Resolves the classes the layer of the badges needs to wrap and place its text like the native input, like the
     * room the native input leaves for a button over it.
     * @returns The tailwind classes.
     */
    protected abstract resolveBadgeLayerClasses(): string;

    /**
     * Whether the text may show badges, like not while it shows as something else.
     * @returns True by default.
     */
    protected allowsBadges(): boolean {
        return true;
    }
}