import { booleanAttribute, Component, computed, inject, input, InputSignal, InputSignalWithTransform, SecurityContext, Signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { RichTextComponent } from '@service-soft/ui/rich-text';

import { MarkdownConfig } from './markdown-config.model';
import { MARKDOWN_CONFIG } from './markdown-config.provider';
import { MarkdownUtilities } from './markdown.utilities';

/**
 * Markdown someone wrote, like a comment or the description of a task, as html in the look of a rich text:
 * `<ui-markdown [markdown]="comment.text" />`. It is rendered with marked: html inside of the markdown shows as the text
 * it is, links open in a new tab without access to the page, and the sanitizer of Angular makes the result safe to
 * show, which turns links to `javascript:` into dead ones.
 */
@Component({
    selector: 'ui-markdown',
    templateUrl: './markdown.component.html',
    imports: [RichTextComponent],
    host: {
        class: 'block'
    }
})
export class MarkdownComponent {
    private readonly config: MarkdownConfig = inject(MARKDOWN_CONFIG);

    private readonly domSanitizer: DomSanitizer = inject(DomSanitizer);

    /**
     * The markdown to show. Its headings keep the level the markdown gives them, `##` an h2.
     */
    readonly markdown: InputSignal<string> = input.required<string>();

    /**
     * Whether a single line break of the text is a line break, rather than only an empty line starting a new
     * paragraph. The default comes from provideMarkdownConfig.
     */
    readonly breaks: InputSignalWithTransform<boolean, unknown> = input(this.config.breaks, { transform: booleanAttribute });

    /**
     * The html of the markdown, sanitized.
     */
    // sanitized here rather than by the rich text alone, which uses a less strict sanitizer once an app provides one:
    // what a user typed is always held to the sanitizer of Angular.
    protected readonly html: Signal<string> = computed(() => {
        return this.domSanitizer.sanitize(SecurityContext.HTML, MarkdownUtilities.render(this.markdown(), this.breaks())) ?? '';
    });
}
