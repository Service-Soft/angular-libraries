import { DOCUMENT } from '@angular/common';
import { Component, inject, signal, WritableSignal } from '@angular/core';
import { faCopy } from '@fortawesome/free-solid-svg-icons/faCopy';
import { BOOKKEEPING_CONFIG, BookkeepingConfig, BookkeepingFillInLabels } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { DIALOG_DATA } from '@service-soft/ui/dialog';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { BookkeepingObligationFillInFieldModel } from 'zibri-contract';

import { ObligationFillInDialogData } from './obligation-fill-in-dialog-data.model';

/**
 * The guide to filling in the forms of an obligation with `fillIn` by hand, like a tax return in Mein ELSTER, which the
 * annual statement opens: what the api warns of, each form with its fields by line and the value to enter, which a
 * button copies, and the values to compare at the end. Its forms, fields and checks are in the language of the forms,
 * as the api answers them.
 */
@Component({
    selector: 'ngx-obligation-fill-in-dialog',
    templateUrl: './obligation-fill-in-dialog.component.html',
    imports: [IconComponent, ButtonComponent, CalloutComponent, DataListComponent]
})
export class ObligationFillInDialogComponent {
    /**
     * The icon of the buttons that copy.
     */
    protected readonly copyIcon: IconDefinition = faCopy;

    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly document: Document = inject(DOCUMENT);

    /**
     * How to fill in the forms, as the api answered it before the dialog opened.
     */
    protected readonly data: ObligationFillInDialogData = inject<ObligationFillInDialogData>(DIALOG_DATA);

    /**
     * The texts of the guide.
     */
    protected readonly labels: BookkeepingFillInLabels = this.config.labels.fillIn;

    /**
     * The values to compare at the end.
     */
    protected readonly checks: DataListItem[] = (this.data.guide.checks ?? []).map(check => ({ label: check.label, value: check.value }));

    /**
     * What it last said about copying, or an empty string.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * What it says when the browser refused to copy, undefined while it didn't.
     */
    protected readonly copyError: WritableSignal<string | undefined> = signal(undefined);

    /**
     * Where a field is on its form: its line, or that it isn't known, and its Kennzahl where it has one.
     * @param field - The field.
     * @returns The place, like `Line 39 · Code 10`.
     */
    protected resolvePlace(field: BookkeepingObligationFillInFieldModel): string {
        const line: string = field.line == undefined ? this.labels.lineUnknown : this.labels.line(field.line);
        return field.code == undefined ? line : `${line} · ${this.labels.code(field.code)}`;
    }

    /**
     * Copies the value of a field, to paste it into the form.
     * @param field - The field.
     */
    protected async copy(field: BookkeepingObligationFillInFieldModel): Promise<void> {
        this.announcement.set('');
        this.copyError.set(undefined);
        // undefined without a secure context, like on plain http, where the user copies the value themselves
        const clipboard: Clipboard | undefined = this.document.defaultView?.navigator.clipboard;
        const copied: boolean = clipboard != undefined && await clipboard.writeText(field.value).then(() => true, () => false);
        if (!copied) {
            this.copyError.set(this.labels.copyFailed);
            return;
        }
        this.announcement.set(this.labels.copied(`${this.resolvePlace(field)} ${field.label}`));
    }
}