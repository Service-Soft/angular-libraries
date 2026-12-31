import { Component, computed, ErrorHandler, inject, input, InputSignal, Signal, signal, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCommonLabels, BookkeepingConfig, BookkeepingFileUtilities, BookkeepingFiscalYearsLabels, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';
import { FiscalYearModel } from 'zibri-contract';

/**
 * Downloads the export of a fiscal year for a tax audit, with its documents or without. Only used by the annual statement.
 */
@Component({
    selector: 'ngx-fiscal-year-export',
    templateUrl: './fiscal-year-export.component.html',
    imports: [ButtonComponent, HeadingComponent, InputBooleanComponent],
    host: { class: 'grid gap-3' }
})
export class FiscalYearExportComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    /**
     * The fiscal year to export.
     */
    readonly fiscalYear: InputSignal<FiscalYearModel> = input.required<FiscalYearModel>();

    /**
     * The level of its heading.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The texts of the fiscal years.
     */
    protected readonly labels: BookkeepingFiscalYearsLabels = this.config.labels.fiscalYears;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * Whether the export holds the documents behind the entries.
     */
    protected readonly withDocuments: WritableSignal<boolean> = signal(true);

    /**
     * Whether the export is downloading, which can take a while for the documents of a year.
     */
    protected readonly exporting: WritableSignal<boolean> = signal(false);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * Whether the fiscal year is open, whose export can still change.
     */
    protected readonly isOpen: Signal<boolean> = computed(() => this.fiscalYear().closedAt == undefined);

    /**
     * Downloads the export and saves it.
     */
    protected async downloadExport(): Promise<void> {
        this.exporting.set(true);
        try {
            const documents: boolean = this.withDocuments();
            BookkeepingFileUtilities.save(await this.bookkeepingService.resolveExport(this.fiscalYear().id, { documents }));
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
        finally {
            this.exporting.set(false);
        }
    }
}