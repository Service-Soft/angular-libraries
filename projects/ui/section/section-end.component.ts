import { booleanAttribute, Component, computed, inject, input, InputSignalWithTransform, Signal } from '@angular/core';

import { SectionConfig } from './section-config.model';
import { SECTION_CONFIG } from './section-config.provider';

// the end of a section with a border overlaps it by its width, so the current folder tab covers the line below it and
// opens into the section below. A named group, which the folder tabs of ui-link inside it take their border and their
// shadow from, by the data attributes.
const END_CLASSES: Record<'plain' | 'border', string> = {
    plain: 'group/section-end block pt-section-end',
    border: 'group/section-end block pt-section-end -mb-px'
};

/**
 * What sits on the bottom edge of a ui-section, below its content, like tabs that lead into the section below it:
 * `<ui-section><ui-section-end><ngx-secondary-nav appearance="folder" … /></ui-section-end></ui-section>`. The section has
 * no space below it then, so its end touches the next section, which has only the space of --spacing-section-end above
 * its content. The end has that space above it as well, on top of the gap to the content of its section, so it stands
 * apart from that and belongs to the section below.
 * With border, a line separates the section from the next one, and with shadow, the next one casts a shadow onto it.
 * The current folder tab inside it takes both, so it opens into the next section. Unset inputs fall back to the values
 * provided with provideSectionConfig.
 */
@Component({
    selector: 'ui-section-end',
    templateUrl: './section-end.component.html',
    host: {
        '[class]': 'classes()',
        '[attr.data-border]': 'border() || null',
        '[attr.data-shadow]': 'shadow() || null'
    }
})
export class SectionEndComponent {
    private readonly config: SectionConfig = inject(SECTION_CONFIG);

    /**
     * Whether a line in outline-variant separates the section from the next one, which the current folder tab opens
     * into, outlined in it as well. The default comes from provideSectionConfig.
     */
    readonly border: InputSignalWithTransform<boolean, unknown> = input(this.config.endBorder, { transform: booleanAttribute });

    /**
     * Whether the next section casts a shadow onto the bottom edge of the section, --shadow-section-end, and the current
     * folder tab one onto the section it rises out of, --shadow-link-folder. The default comes from
     * provideSectionConfig.
     */
    readonly shadow: InputSignalWithTransform<boolean, unknown> = input(this.config.endShadow, { transform: booleanAttribute });

    /**
     * The tailwind classes of the element itself.
     */
    protected readonly classes: Signal<string> = computed(() => END_CLASSES[this.border() ? 'border' : 'plain']);
}