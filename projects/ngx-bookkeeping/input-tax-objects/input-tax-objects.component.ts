import { booleanAttribute, Component, computed, effect, inject, Injector, input, InputSignal, InputSignalWithTransform, Signal, untracked, viewChild } from '@angular/core';
import { BookkeepingInputTaxObjectsLabels, BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { EntityAction } from '@service-soft/ngx-entity/entity';
import { EntityTableColumnInput, EntityTableComponent } from '@service-soft/ngx-entity/table';
import { DialogService } from '@service-soft/ui/dialog';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';

import { InputTaxObjectCorrectionsDialogData } from './input-tax-object-corrections-dialog-data.model';
import { InputTaxObjectCorrectionsDialogComponent } from './input-tax-object-corrections-dialog.component';
import { InputTaxObject } from './input-tax-object.entity';
import { InputTaxObjectService } from './input-tax-object.service';

/**
 * The list of the input tax to correct of the books of provideBookkeepingConfig: `<ngx-input-tax-objects [canManage]="…" />`,
 * an ngx-entity-table of the InputTaxObjectService, with what the company bought before it changed whether it charges VAT,
 * and what the books corrected of its input tax so far. One opens to be read, with every correction, posted or still to
 * come. With `canManage`, like with `bookkeeping.post`, the user adds to the list, says when something was sold or used
 * up, and takes something off it, each of which corrects what is posted. The open questions about the VAT ask about what
 * is missing on it. Nothing shows while the books have no VAT method. It loads again after every posting of the app. The
 * api answers it with an InputTaxObjectsController, from zibri 3.5 on.
 */
@Component({
    selector: 'ngx-input-tax-objects',
    templateUrl: './input-tax-objects.component.html',
    imports: [EmptyStateComponent, EntityTableComponent, HeadingComponent],
    // here rather than in the root, so it reads with the BookkeepingService of the config of where it is used.
    providers: [InputTaxObjectService],
    host: { class: 'block' }
})
export class InputTaxObjectsComponent extends BookkeepingViewDirective {
    private readonly dialogService: DialogService = inject(DialogService);

    private readonly injector: Injector = inject(Injector);

    /**
     * Reads and writes the list.
     */
    protected readonly service: InputTaxObjectService = inject(InputTaxObjectService);

    private readonly table: Signal<EntityTableComponent<InputTaxObject> | undefined> = viewChild<EntityTableComponent<InputTaxObject>>(
        EntityTableComponent
    );

    /**
     * Whether the user may change the list, like with `bookkeeping.post`. The canPostEntries of provideBookkeepingConfig by
     * default.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.config.canPostEntries, { transform: booleanAttribute });

    /**
     * The level of its heading, the headingLevel of provideBookkeepingConfig by default.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input<HeadingLevel>(this.config.headingLevel);

    /**
     * The texts of the list.
     */
    protected readonly labels: BookkeepingInputTaxObjectsLabels = this.config.labels.inputTaxObjects;

    /**
     * How many rows a page has.
     */
    protected readonly pageSize: number = this.config.pageSize;

    /**
     * The columns: the name, the use, how many it is, the day it was gone, the last day it is corrected for and what the
     * books corrected so far.
     */
    // the values read the format of the currency as they show, so that the columns stay the same once it loads, which
    // would load the page again.
    protected readonly columns: EntityTableColumnInput<InputTaxObject>[] = [
        'name',
        { key: 'kind', value: ({ kind }) => this.labels.kinds[kind] },
        { key: 'quantity', align: 'end' },
        { key: 'goneOn', value: ({ goneOn }) => goneOn == undefined ? '' : this.formatDay(goneOn) },
        { key: 'correctedUntil', value: ({ correctedUntil }) => correctedUntil == undefined ? '' : this.formatDay(correctedUntil) },
        { key: 'corrected', value: ({ corrected }) => this.formatMoney(corrected), align: 'end' }
    ];

    /**
     * Shows what is corrected of the input tax, once the format of the currency loaded.
     */
    protected readonly actions: EntityAction<InputTaxObject>[] = [
        {
            label: this.labels.corrections,
            name: ({ name }) => this.labels.correctionsOf(name),
            enabled: () => this.format() != undefined,
            run: async object => await this.openCorrections(object)
        }
    ];

    /**
     * Whether the settings couldn't be loaded, which the amounts are formatted by. The table says when the list couldn't be.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => this.settings.error() != undefined);

    /**
     * Resolves the heading of the dialog of a row.
     * @param object - What the row is about.
     * @returns The heading, with its name.
     */
    protected readonly editTitle: (object: InputTaxObject) => string = object => this.labels.editTitle(object.name);

    /**
     * Resolves the question before something is taken off the list.
     * @param object - What is taken off.
     * @returns The question, with its name.
     */
    protected readonly deleteTitle: (object: InputTaxObject) => string = object => this.labels.deleteTitle(object.name);

    constructor() {
        super();
        let handled: unknown = this.bookkeepingService.lastPosting();
        effect(() => {
            const posting: unknown = this.bookkeepingService.lastPosting();
            if (posting !== handled) {
                handled = posting;
                // an answer to an open question adds to the list, and another posting can change what is corrected
                untracked(() => {
                    this.settings.reload();
                    this.table()?.reload();
                });
            }
        });
    }

    // nothing while the format of the currency loads.
    private formatMoney(amount: string | undefined): string {
        const format: Intl.NumberFormat | undefined = this.format();
        return format == undefined || amount == undefined ? '' : this.formatAmount(amount, format);
    }

    private async openCorrections({ name, corrections = [] }: InputTaxObject): Promise<void> {
        const format: Intl.NumberFormat | undefined = this.format();
        if (format == undefined) {
            return;
        }
        const data: InputTaxObjectCorrectionsDialogData = { name, corrections, format };
        await this.dialogService.open(InputTaxObjectCorrectionsDialogComponent, data, {
            size: 'lg',
            heading: this.labels.correctionsOf(name),
            closeButton: true,
            injector: this.injector
        }).closed;
    }
}
