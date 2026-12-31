import { Component, computed, ElementRef, ErrorHandler, inject, LOCALE_ID, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { EntityDefinition } from '@service-soft/entity-form-definitions';
import { AnnualStatementObligationDialogData,
    BOOKKEEPING_CONFIG,
    BookkeepingAssessmentLabels,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    BookkeepingFile,
    BookkeepingFileUtilities,
    BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { ENTITY_DEFINITIONS_CONFIG, EntityClass, EntityDefinitionsConfig, EntityDefinitionUtilities } from '@service-soft/ngx-entity/entity';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { ButtonComponent } from '@service-soft/ui/button';
import { ConfirmDialogComponent, DIALOG_DATA, DialogService } from '@service-soft/ui/dialog';
import { InputDateComponent } from '@service-soft/ui/input-date';
import { InputFileComponent, InputFileValue } from '@service-soft/ui/input-file';
import { BookkeepingObligationModel } from 'zibri-contract';

import { AssessmentDocumentView } from './assessment-document-view.model';
import { RecordedNoticeView } from './recorded-notice-view.model';

/**
 * The dialog that records a notice of the tax office for an obligation with `assessment`, like the notice of the
 * corporate income tax of a tax return, which the annual statement opens: the day of the notice and what it assesses,
 * in the form of the api, and the notices recorded before, of which one that posted nothing is deleted. While the api
 * keeps them, the documents of the notices too, like their pdfs, uploaded for the day of the input and downloaded. The
 * api posts what a notice assesses beyond the books or below them on its day.
 */
@Component({
    selector: 'ngx-obligation-assessment-dialog',
    templateUrl: './obligation-assessment-dialog.component.html',
    imports: [ButtonComponent, EntityFormComponent, InputDateComponent, InputFileComponent]
})
export class ObligationAssessmentDialogComponent {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly definitionsConfig: EntityDefinitionsConfig = inject(ENTITY_DEFINITIONS_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly dialogService: DialogService = inject(DialogService);

    // where the focus goes once the button of a deleted notice is gone
    private readonly recordedHeading: Signal<ElementRef<HTMLElement> | undefined> = viewChild<ElementRef<HTMLElement>>('recordedHeading');

    /**
     * The closed fiscal year, and the obligation the notice is recorded for.
     */
    protected readonly data: AnnualStatementObligationDialogData = inject<AnnualStatementObligationDialogData>(DIALOG_DATA);

    /**
     * The texts of the dialog.
     */
    protected readonly labels: BookkeepingAssessmentLabels = this.config.labels.assessment;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * The obligation, as the api last answered it.
     */
    protected readonly obligation: WritableSignal<BookkeepingObligationModel> = signal(this.data.obligation);

    /**
     * The class of what a notice assesses, from the form of the api, undefined for an obligation without one.
     */
    protected readonly entity: EntityClass<object> | undefined = this.resolveEntity(this.data.obligation.assessment);

    /**
     * What the notice assesses, as the user entered it.
     */
    protected readonly values: WritableSignal<Partial<Record<string, unknown>>> = signal({});

    /**
     * The day of the notice, today at first, in the time zone of the browser, as the date input holds it.
     */
    protected readonly day: WritableSignal<Date | undefined>
        = signal(BookkeepingDayUtilities.resolveLocalDate(BookkeepingDayUtilities.resolveToday()));

    /**
     * The notices recorded before, each with its day, the latest last.
     */
    protected readonly recorded: Signal<RecordedNoticeView[]> = computed(() => (this.obligation().assessments ?? [])
        .map(assessment => {
            const day: string = assessment.assesses.length
                ? `${this.formatDay(assessment.assessedOn)} (${assessment.assesses.join(', ')})`
                : this.formatDay(assessment.assessedOn);
            return {
                assessedOn: new Date(assessment.assessedOn),
                number: assessment.number,
                label: this.labels.recordedOn(day),
                deleteLabel: assessment.entryId == undefined ? this.labels.deleteOf(day) : undefined
            };
        }));

    /**
     * The documents of the notices, the latest day last, undefined while the api keeps none.
     */
    protected readonly documents: Signal<AssessmentDocumentView[] | undefined> = computed(() => this.obligation().assessmentDocuments
        ?.map(document => ({
            id: document.id,
            name: document.name,
            label: this.labels.documentOf(document.name, this.formatDay(document.assessedOn))
        })));

    /**
     * The document the user chose to upload.
     */
    protected readonly documentFile: WritableSignal<InputFileValue[]> = signal([]);

    /**
     * The types of files the document input offers.
     */
    protected readonly documentTypes: string = 'application/pdf,image/*';

    /**
     * Whether a request is under way.
     */
    protected readonly sending: WritableSignal<boolean> = signal(false);

    /**
     * What it last said about the notice, or an empty string.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * Records the notice of the day of the input with the values entered.
     */
    protected async record(): Promise<void> {
        const day: Date | undefined = this.day();
        if (day == undefined) {
            return;
        }
        const { conformance, name } = this.obligation();
        await this.send(async () => {
            this.obligation.set(await this.bookkeepingService.recordObligationAssessment(this.data.fiscalYear.id, conformance, name, {
                assessedOn: BookkeepingDayUtilities.resolveDay(day),
                values: this.values()
            }));
            this.values.set({});
            this.announcement.set(this.labels.recorded);
        });
    }

    /**
     * Deletes a notice recorded before that posted nothing, after the user confirmed it.
     * @param notice - The notice.
     */
    protected async remove(notice: RecordedNoticeView): Promise<void> {
        const { conformance, name } = this.obligation();
        this.announcement.set('');
        const deleted: boolean = await this.dialogService.confirm(ConfirmDialogComponent, {
            ...this.config.deleteAssessmentConfirmDialogData,
            run: async () => this.obligation.set(
                await this.bookkeepingService.deleteObligationAssessment(this.data.fiscalYear.id, conformance, name, notice.assessedOn, notice.number)
            )
        });
        if (deleted) {
            this.announcement.set(this.labels.deleted);
            this.recordedHeading()?.nativeElement.focus();
        }
    }

    /**
     * Uploads the document chosen for the notice of the day of the input.
     */
    protected async upload(): Promise<void> {
        const day: Date | undefined = this.day();
        const [file] = this.documentFile();
        if (day == undefined || !(file instanceof File)) {
            return;
        }
        const { conformance, name } = this.obligation();
        await this.send(async () => {
            this.obligation.set(await this.bookkeepingService.createAssessmentDocument(
                this.data.fiscalYear.id,
                conformance,
                name,
                file,
                BookkeepingDayUtilities.resolveDay(day)
            ));
            this.documentFile.set([]);
            this.announcement.set(this.labels.uploaded);
        });
    }

    /**
     * Downloads a document of a notice.
     * @param document - The document.
     */
    protected async download(document: AssessmentDocumentView): Promise<void> {
        await this.send(async () => {
            const file: BookkeepingFile = await this.bookkeepingService.resolveAssessmentDocumentFile(document.id, document.name);
            BookkeepingFileUtilities.save(file);
        });
    }

    private async send(request: () => Promise<void>): Promise<void> {
        this.sending.set(true);
        this.announcement.set('');
        try {
            await request();
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
        finally {
            this.sending.set(false);
        }
    }

    private resolveEntity(definition: EntityDefinition | null | undefined): EntityClass<object> | undefined {
        return definition == undefined ? undefined : EntityDefinitionUtilities.resolveEntityClass(definition, this.definitionsConfig);
    }

    // a day the api sends as an ISO date, in the date format of the books.
    private formatDay(day: string): string {
        return BookkeepingDayUtilities.format(new Date(day), this.config.dateFormat, this.locale);
    }
}