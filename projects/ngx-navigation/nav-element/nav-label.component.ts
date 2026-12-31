import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input, InputSignal, Signal } from '@angular/core';
import { NavHideText, NavLogo } from '@service-soft/ngx-navigation/navigation';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';

// the name with a subtitle: above it, in two lines.
const TWO_LINES_CLASSES: string = 'flex flex-col text-start leading-tight';

// up to the width the text hides at, only screen readers get it, where it still names the link around it. The widths
// are the ones of NavCollapse.
const HIDE_TEXT_CLASSES: Record<NavHideText, string> = {
    sm: 'max-md:sr-only',
    md: 'max-lg:sr-only',
    lg: 'max-xl:sr-only',
    always: 'sr-only'
};

/**
 * The name of an element, with its logo or icon in front if it has one, and a subtitle below it if it has one.
 */
@Component({
    selector: 'ngx-nav-label',
    templateUrl: './nav-label.component.html',
    imports: [IconComponent, NgOptimizedImage],
    host: {
        // the icon and the name sit in the link or button around them, which sizes and spaces them.
        class: 'contents'
    }
})
export class NavLabelComponent {
    /**
     * The name.
     */
    readonly name: InputSignal<string> = input.required<string>();

    /**
     * The icon in front of the name.
     */
    readonly icon: InputSignal<IconDefinition | undefined> = input<IconDefinition>();

    /**
     * A second line below the name, smaller, like the name of the owner below the name of a business.
     */
    readonly subtitle: InputSignal<string | undefined> = input<string>();

    /**
     * A logo in front of the name, decorative, as the name says what it is.
     */
    readonly logo: InputSignal<NavLogo | undefined> = input<NavLogo>();

    /**
     * Up to which width of the screen the name and the subtitle are only for screen readers, leaving the logo or the
     * icon, or always. Always shown when there is none.
     */
    readonly hideText: InputSignal<NavHideText | undefined> = input<NavHideText>();

    /**
     * The classes of the name, without a subtitle.
     */
    protected readonly nameClasses: Signal<string> = computed(() => this.resolveHideTextClasses());

    /**
     * The classes of the name and the subtitle below it.
     */
    protected readonly twoLinesClasses: Signal<string> = computed(() => `${TWO_LINES_CLASSES} ${this.resolveHideTextClasses()}`);

    private resolveHideTextClasses(): string {
        const hideText: NavHideText | undefined = this.hideText();
        return hideText == undefined ? '' : HIDE_TEXT_CLASSES[hideText];
    }
}