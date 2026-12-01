import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, ElementRef, inject, input, InputSignal, LOCALE_ID, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    BookkeepingFileUtilities,
    E_BILANZ_CONFIG,
    EBilanzPreparationLabels,
    EBilanzRecordsLabels,
    EBilanzService } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { ScrollRegionDirective } from '@service-soft/ui/scroll-region';
import { EBilanzFilingModel, EBilanzRevisionStatus, FileReference } from 'zibri-contract';

import { EBilanzFilingView } from './e-bilanz-filing-view.model';
import { EBilanzViewUtilities } from './e-bilanz-view.utilities';

/**
 * The records of the E-Bilanz of a fiscal year, the earliest first: its preparations, tests, transmissions and filings
 * by hand, each with when it was recorded, the ticket and the result of a transmission, what the tax administration
 * answered, and its protocol to download. Only used by the E-Bilanz.
 */
@Component({
    selector: 'ngx-e-bilanz-filings',
    templateUrl: './e-bilanz-filings.component.html',
    imports: [ButtonComponent, HeadingComponent, ScrollRegionDirective],
    host: { class: 'grid gap-3' }
})
export class EBilanzFilingsComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly eBilanzService: EBilanzService = inject(EBilanzService);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly heading: Signal<ElementRef<HTMLElement> | undefined> = viewChild('heading', { read: ElementRef });

    /**
     * The records, the earliest first.
     */
    readonly filings: InputSignal<EBilanzFilingModel[]> = input.required<EBilanzFilingModel[]>();

    /**
     * The level of its heading.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The texts of the records.
     */
    protected readonly labels: EBilanzRecordsLabels = inject(E_BILANZ_CONFIG).labels.records;

    private readonly preparationLabels: EBilanzPreparationLabels = inject(E_BILANZ_CONFIG).labels.preparation;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * The records as they show.
     */
    protected readonly views: Signal<EBilanzFilingView[]> = computed(() => this.filings().map(filing => this.toView(filing)));

    /**
     * Whether the last protocol couldn't be downloaded.
     */
    protected readonly downloadFailed: WritableSignal<boolean> = signal(false);

    /**
     * Moves the focus to the heading of the records, like once the E-Bilanz opened their tab.
     */
    focusHeading(): void {
        this.heading()?.nativeElement.focus();
    }

    /**
     * Downloads a protocol and saves it.
     * @param protocol - The protocol.
     */
    protected async downloadProtocol(protocol: FileReference): Promise<void> {
        this.downloadFailed.set(false);
        try {
            BookkeepingFileUtilities.save(await this.eBilanzService.resolveProtocol(protocol));
        }
        catch (error) {
            // a failed request is the answer to the download, anything else a mistake for the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.downloadFailed.set(true);
        }
    }

    private toView(filing: EBilanzFilingModel): EBilanzFilingView {
        // a protocol without a url has no route it downloads from, so only its name shows
        const protocol: FileReference | undefined = filing.protocol?.url == undefined ? undefined : filing.protocol;
        return {
            id: filing.id,
            kind: this.labels.kinds[filing.kind],
            correction: this.resolveCorrection(filing),
            recordedAt: this.formatMoment(filing.createdAt),
            ticket: filing.ticket ?? '',
            // the record a transmission started with is `transmitting`, those of its result say how it ended
            result: filing.status == undefined ? '' : this.labels.statuses[filing.status],
            messages: [...filing.messages, ...EBilanzViewUtilities.getErrorParagraphs(filing)],
            protocol,
            downloadLabel: this.labels.downloadProtocol(filing.protocol?.name ?? '')
        };
    }

    // the filing a preparation corrects is one of the records, the earlier ones.
    private resolveCorrection(filing: EBilanzFilingModel): string {
        const corrected: EBilanzFilingModel | undefined = filing.correctsFilingId == undefined
            ? undefined
            : this.filings().find(candidate => candidate.id === filing.correctsFilingId);
        if (corrected == undefined) {
            return '';
        }
        const revisionStatus: EBilanzRevisionStatus | null | undefined = filing.input?.revisionStatus;
        const status: string = EBilanzViewUtilities.isCorrectionStatus(revisionStatus)
            ? this.preparationLabels.revisionStatuses[revisionStatus]
            : revisionStatus ?? '';
        return this.labels.corrects(this.labels.kinds[corrected.kind], this.formatMoment(corrected.createdAt), status);
    }

    private formatMoment(moment: string): string {
        return BookkeepingDayUtilities.formatMoment(new Date(moment), this.config.dateFormat, this.locale);
    }
}