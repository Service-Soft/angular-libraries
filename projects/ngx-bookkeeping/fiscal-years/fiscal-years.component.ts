import { booleanAttribute,
    Component,
    computed,
    inject,
    Injector,
    input,
    InputSignalWithTransform,
    LOCALE_ID,
    Signal,
    TemplateRef,
    viewChild } from '@angular/core';
import { faPen } from '@fortawesome/free-solid-svg-icons/faPen';
import { BOOKKEEPING_CONFIG,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    BookkeepingFiscalYearsLabels } from '@service-soft/ngx-bookkeeping/api';
import { EntityAction } from '@service-soft/ngx-entity/service';
import { EntityRowActionsComponent, EntityTableColumnInput, EntityTableComponent } from '@service-soft/ngx-entity/table';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { ConfirmDialogData, DialogOptions, DialogService } from '@service-soft/ui/dialog';
import { EmptyStateComponent } from '@service-soft/ui/empty-state';
import { TableCellContext } from '@service-soft/ui/table';
import { FiscalYearModel } from 'zibri-contract';

import { FiscalYearCreationDialogComponent } from './fiscal-year-creation-dialog.component';
import { FiscalYearEditDialogData } from './fiscal-year-edit-dialog-data.model';
import { FiscalYearEditDialogComponent } from './fiscal-year-edit-dialog.component';
import { FiscalYear } from './fiscal-year.entity';
import { FiscalYearService } from './fiscal-year.service';

/**
 * The fiscal years of the books of provideBookkeepingConfig, the latest first, in an ngx-entity-table:
 * `<ngx-fiscal-years canManage />`.
 *
 * A row shows what the fiscal year is called, its days and whether it is closed. With `canManage`, like with
 * `bookkeeping.manage`, a button adds a fiscal year in a dialog, with everything the api requires of it, and each open
 * fiscal year is changed in a dialog of its own: what it holds for its statements and its posting rules. The latest one
 * is deleted after a question while nothing is in it. Its default is canManageFiscalYears of provideBookkeepingConfig.
 * Its annual statement is the one of `ngx-annual-statements`.
 */
@Component({
    selector: 'ngx-fiscal-years',
    templateUrl: './fiscal-years.component.html',
    imports: [BadgeComponent, ButtonComponent, EmptyStateComponent, EntityRowActionsComponent, EntityTableComponent],
    // here rather than in the root, so it reads with the BookkeepingService of the config of where it is used.
    providers: [FiscalYearService],
    host: { class: 'block' }
})
export class FiscalYearsComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly dialogService: DialogService = inject(DialogService);

    private readonly injector: Injector = inject(Injector);

    /**
     * Reads and deletes the fiscal years.
     */
    protected readonly service: FiscalYearService = inject(FiscalYearService);

    /**
     * Whether the user may add, change and delete fiscal years, like with `bookkeeping.manage`. The
     * canManageFiscalYears of provideBookkeepingConfig by default.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(
        this.config.canManageFiscalYears,
        { transform: booleanAttribute }
    );

    /**
     * The texts of the fiscal years.
     */
    protected readonly labels: BookkeepingFiscalYearsLabels = this.config.labels.fiscalYears;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * The question before a fiscal year is deleted.
     */
    protected readonly deleteQuestion: ConfirmDialogData = this.config.deleteFiscalYearConfirmDialogData;

    private readonly table: Signal<EntityTableComponent<FiscalYear>> = viewChild.required<EntityTableComponent<FiscalYear>>(
        EntityTableComponent
    );

    private readonly statusCell: Signal<TemplateRef<TableCellContext<FiscalYear>>> = viewChild.required<
        TemplateRef<TableCellContext<FiscalYear>>
    >('statusCell');

    /**
     * The columns of the table: what a fiscal year is called, its days and whether it is closed.
     */
    protected readonly columns: Signal<EntityTableColumnInput<FiscalYear>[]> = computed(() => [
        { key: 'start', label: this.commonLabels.fiscalYear, value: fiscalYear => this.service.getLabel(fiscalYear) },
        {
            key: 'end',
            label: this.commonLabels.period,
            value: fiscalYear => `${this.formatDay(fiscalYear.start)} – ${this.formatDay(fiscalYear.end)}`
        },
        {
            key: 'closedAt',
            label: this.labels.status,
            value: fiscalYear => fiscalYear.closedAt == undefined ? this.labels.open : this.labels.closed,
            cell: this.statusCell()
        }
    ]);

    /**
     * Whether a fiscal year can be deleted: with canManage, the one the api deletes.
     */
    protected readonly canDelete: Signal<(fiscalYear: Partial<FiscalYear>) => boolean> = computed(() => {
        const canManage: boolean = this.canManage();
        return fiscalYear => canManage && fiscalYear.deletable === true;
    });

    /**
     * Changes an open fiscal year in the dialog of its details and its posting rules.
     */
    protected readonly editActions: EntityAction<FiscalYear>[] = [
        {
            label: this.labels.edit,
            icon: faPen,
            run: async fiscalYear => await this.openEdit(fiscalYear),
            after: 'reload'
        }
    ];

    /**
     * Opens the dialog that adds a fiscal year after the last, after which the table shows it.
     */
    protected async openCreation(): Promise<void> {
        const created: FiscalYearModel | undefined = await this.dialogService
            .open<FiscalYearModel>(FiscalYearCreationDialogComponent, undefined, { size: 'lg', injector: this.injector })
            .closed;
        if (created != undefined) {
            this.table().reload();
        }
    }

    // the dialog saves the fiscal year itself, which the table then loads again.
    private async openEdit(fiscalYear: FiscalYear): Promise<void> {
        const data: FiscalYearEditDialogData = { fiscalYear, isFollowed: fiscalYear.isLatest !== true };
        const options: DialogOptions = { size: 'lg', injector: this.injector };
        await this.dialogService.open<FiscalYearModel>(FiscalYearEditDialogComponent, data, options).closed;
    }

    private formatDay(day: Date): string {
        return BookkeepingDayUtilities.format(day, this.config.dateFormat, this.locale);
    }
}