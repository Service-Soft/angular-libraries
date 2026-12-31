import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, contentChild, inject, input, InputSignal, InputSignalWithTransform, Signal } from '@angular/core';
import { HeadingComponent, HeadingLevel, HeadingSize } from '@service-soft/ui/heading';

import { SectionActionsComponent } from './section-actions.component';
import { SectionAlign } from './section-align.type';
import { SectionBackground } from './section-background.type';
import { SectionConfig } from './section-config.model';
import { SECTION_CONFIG } from './section-config.provider';
import { SectionEndComponent } from './section-end.component';
import { SectionSemanticHeading } from './section-semantic-heading.type';

// one counter for every section, so no two headings get the same id.
let nextId: number = 0;

// a theme color is a colored surface, which gives the content inside of it the on- colors of it, so its eyebrow, lead,
// links, buttons and cards keep their contrast.
const BACKGROUND_CLASSES: Record<SectionBackground, string> = {
    surface: 'bg-surface text-on-surface',
    'surface-container': 'bg-surface-container text-on-surface',
    primary: 'surface-primary',
    secondary: 'surface-secondary',
    inverse: 'surface-inverse'
};

/**
 * How deep a section is in its page, by the level of its heading.
 */
type SectionDepth = 'intro' | 'section' | 'subsection';

// the intro at the top of a page is the largest text of it, a section of it a step smaller, and everything deeper is
// the size of the title of a component, like a card.
const HEADING_SIZES: Record<SectionDepth, HeadingSize> = {
    intro: 'display',
    section: 'headline',
    subsection: 'title'
};

// the large text that isn't the heading looks like it, the classes of ui-heading in its size
const HEADING_TEXT_CLASSES: Record<SectionDepth, string> = {
    intro: 'font-heading text-display',
    section: 'font-heading text-headline',
    subsection: 'font-heading text-title'
};

// the space above and below, or about half of it, like for a hero right below the navbar. Only above with an end,
// which touches the next section.
const PADDING_CLASSES: Record<'regular' | 'compact', Record<'both' | 'top', string>> = {
    regular: { both: 'py-section-padding', top: 'pt-section-padding' },
    compact: { both: 'py-section-padding-compact', top: 'pt-section-padding-compact' }
};

// the space above a section right after one with an end, like tabs that lead into it: less than the usual, so the tabs
// are closer to the content they lead to than to the one above them. Not the compact space, which an app may make as
// large as the usual one on a wide screen, like for a hero that is only compact on a phone. A section knows its own end only, so it
// finds the one before it by the selector, of its own <section>, which only ever has its own end as a grandchild.
const AFTER_END_CLASSES: string = '[ui-section:has(>section>div>ui-section-end)+ui-section>&]:pt-section-end';

// the line and the shadow between a section with an end and the next one. The shadow is inset, so it is below the
// content of the section, and the current folder tab covers it like it covers the line, where it opens into the next
// section. A shadow of the next section itself would need it above this one, which the tab would then have to be above.
const END_BORDER_CLASSES: string = 'border-b border-outline-variant';
const END_SHADOW_CLASSES: string = 'shadow-section-end';

// the actions at the end of the heading, at its last line, or below it where both don't fit beside each other
const HEADER_CLASSES: Record<SectionAlign, string> = {
    start: 'flex flex-wrap items-end justify-between gap-x-6 gap-y-4',
    center: 'flex flex-col items-center gap-4 text-center'
};

// beside actions, the heading and the lead leave them room, rather than pushing them below on every wide screen
const INTRO_CLASSES: Record<SectionAlign, Record<'plain' | 'actions', string>> = {
    start: { plain: 'flex flex-col gap-3', actions: 'flex max-w-2xl flex-col gap-3' },
    center: { plain: 'flex flex-col items-center gap-3 text-center', actions: 'flex max-w-2xl flex-col items-center gap-3 text-center' }
};

/**
 * A section of a page, like the ones a website repeats from top to bottom: its content in the width of the token
 * --container-section, with the space of --spacing-section-padding above and below it, and optionally a heading with a small
 * eyebrow above and a lead text below it. With a heading of level 1 it is the intro at the top of a page.
 * `<ui-section sectionId="prices" heading="Prices" eyebrow="Membership" lead="…">…</ui-section>`. A ui-section-actions
 * inside of it stands at the end of the heading, like a link to all of its items. With semanticHeading, the eyebrow is
 * the heading instead, or neither, where the large text only looks like one.
 * Screen readers know it by its heading, and the links of ngx-nav-anchors scroll to it by its sectionId. A
 * ui-section-end inside of it sits on its bottom edge, like tabs that lead into the next section.
 * Unset inputs fall back to the values provided with provideSectionConfig.
 */
@Component({
    selector: 'ui-section',
    templateUrl: './section.component.html',
    imports: [HeadingComponent, NgTemplateOutlet],
    host: {
        class: 'block'
    }
})
export class SectionComponent {
    private readonly config: SectionConfig = inject(SECTION_CONFIG);

    private readonly generatedId: string = `ui-section-${nextId++}`;

    private readonly end: Signal<SectionEndComponent | undefined> = contentChild(SectionEndComponent);

    private readonly actions: Signal<SectionActionsComponent | undefined> = contentChild(SectionActionsComponent);

    /**
     * The id of the section, which a link scrolls to with it as its fragment, like the anchors of ngx-navigation.
     * Not called id, which would put the same id on the component's own element as well.
     */
    readonly sectionId: InputSignal<string | undefined> = input<string>();

    /**
     * The heading of the section, which screen readers name it by. Without one, there is no heading, no eyebrow and no
     * lead.
     */
    readonly heading: InputSignal<string | undefined> = input<string>();

    /**
     * The level of the heading, 1 for the intro at the top of a page. The default comes from provideSectionConfig.
     */
    readonly level: InputSignal<HeadingLevel> = input<HeadingLevel>(this.config.level);

    /**
     * A short text above the heading, like the topic of the section, or the heading itself with semanticHeading
     * 'eyebrow'.
     */
    readonly eyebrow: InputSignal<string | undefined> = input<string>();

    /**
     * A text below the heading that leads into the section.
     */
    readonly lead: InputSignal<string | undefined> = input<string>();

    /**
     * Which text of the header is the heading that screen readers and search engines read, and that names the section:
     * the heading, the eyebrow, like 'Treatments' above a question that only looks like the heading of the page, or none,
     * like an intro above tabs whose pages have their own. Without an eyebrow, the heading is the heading. The default
     * comes from provideSectionConfig.
     */
    readonly semanticHeading: InputSignal<SectionSemanticHeading> = input<SectionSemanticHeading>(this.config.semanticHeading);

    /**
     * The background. The default comes from provideSectionConfig.
     */
    readonly background: InputSignal<SectionBackground> = input<SectionBackground>(this.config.background);

    /**
     * Where the heading, the eyebrow and the lead stand. The default comes from provideSectionConfig.
     */
    readonly align: InputSignal<SectionAlign> = input<SectionAlign>(this.config.align);

    /**
     * Whether the section has the space of --spacing-section-padding-compact above and below it, about half of the
     * usual, like a hero right below the navbar. The default comes from provideSectionConfig.
     */
    readonly compact: InputSignalWithTransform<boolean, unknown> = input(this.config.compact, { transform: booleanAttribute });

    /**
     * The id of the heading, which names the section.
     */
    protected readonly headingId: Signal<string> = computed(() => `${this.sectionId() ?? this.generatedId}-heading`);

    /**
     * The tailwind classes of the section.
     */
    protected readonly classes: Signal<string> = computed(() => {
        const padding: Record<'both' | 'top', string> = PADDING_CLASSES[this.compact() ? 'compact' : 'regular'];
        const end: SectionEndComponent | undefined = this.end();
        return [
            end ? padding.top : padding.both,
            AFTER_END_CLASSES,
            BACKGROUND_CLASSES[this.background()],
            end?.border() === true ? END_BORDER_CLASSES : '',
            end?.shadow() === true ? END_SHADOW_CLASSES : ''
        ].filter(Boolean).join(' ');
    });

    /**
     * Which text is the heading, the heading itself while there is no eyebrow.
     */
    protected readonly resolvedSemanticHeading: Signal<SectionSemanticHeading> = computed(() => {
        const semanticHeading: SectionSemanticHeading = this.semanticHeading();
        return semanticHeading === 'eyebrow' && !this.eyebrow() ? 'heading' : semanticHeading;
    });

    private readonly depth: Signal<SectionDepth> = computed(() => {
        const level: HeadingLevel = this.level();
        if (level === 1) {
            return 'intro';
        }
        return level === 2 ? 'section' : 'subsection';
    });

    /**
     * The size of the heading, a step larger than in an app, as a website has room for it.
     */
    protected readonly headingSize: Signal<HeadingSize> = computed(() => HEADING_SIZES[this.depth()]);

    /**
     * The tailwind classes of the large text while it isn't the heading.
     */
    protected readonly headingTextClasses: Signal<string> = computed(() => HEADING_TEXT_CLASSES[this.depth()]);

    /**
     * The tailwind classes of the header, the heading with its eyebrow and lead, and the actions.
     */
    protected readonly headerClasses: Signal<string> = computed(() => HEADER_CLASSES[this.align()]);

    /**
     * The tailwind classes of the heading, the eyebrow and the lead together.
     */
    protected readonly introClasses: Signal<string> = computed(() => INTRO_CLASSES[this.align()][this.actions() ? 'actions' : 'plain']);
}