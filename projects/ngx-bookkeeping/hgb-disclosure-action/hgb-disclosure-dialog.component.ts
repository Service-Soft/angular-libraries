import { Component, computed, ErrorHandler, inject, LOCALE_ID, Signal, signal, WritableSignal } from '@angular/core';
import { AnnualStatementObligationDialogData,
    BOOKKEEPING_CONFIG,
    BookkeepingAnnualStatementLabels,
    BookkeepingCommonLabels,
    BookkeepingConfig,
    BookkeepingDayUtilities,
    BookkeepingFile,
    BookkeepingFileUtilities,
    BookkeepingHgbDisclosureLabels,
    BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { DIALOG_DATA, DialogRef } from '@service-soft/ui/dialog';
import { InputDateComponent } from '@service-soft/ui/input-date';
import { LinkComponent } from '@service-soft/ui/link';
import { BookkeepingObligationAction, BookkeepingObligationModel } from 'zibri-contract';

/**
 * The form of the document a micro GmbH or UG deposits its balance sheet with.
 */
const DEPOSIT_FORM: string = 'deposit';

/**
 * Where the annual accounts are submitted to the company register.
 */
const PLATFORM_URL: string = 'https://www.publikations-plattform.de';

/**
 * The dialog of the disclosure of the annual accounts to the company register, the obligation `disclosure` of
 * `hgb-corporation`: downloads the balance sheet to deposit, while the api offers it, links to the Publikations-Plattform
 * to upload it, and marks the disclosure as done, once the deposit was downloaded, and as not done again.
 */
@Component({
    selector: 'ngx-hgb-disclosure-dialog',
    templateUrl: './hgb-disclosure-dialog.component.html',
    imports: [BadgeComponent, ButtonComponent, DataListComponent, InputDateComponent, LinkComponent]
})
export class HgbDisclosureDialogComponent {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The fiscal year, and its disclosure as the api answered it when the dialog opened.
     */
    protected readonly data: AnnualStatementObligationDialogData = inject<AnnualStatementObligationDialogData>(DIALOG_DATA);

    /**
     * The dialog, to close it.
     */
    protected readonly dialogRef: DialogRef = inject(DialogRef);

    /**
     * The texts of the dialog.
     */
    protected readonly labels: BookkeepingHgbDisclosureLabels = this.config.labels.hgbDisclosure;

    /**
     * The texts of the obligations of the annual statement, like marking one as done.
     */
    protected readonly obligationLabels: BookkeepingAnnualStatementLabels = this.config.labels.annualStatement;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * Where the annual accounts are submitted.
     */
    protected readonly platformUrl: string = PLATFORM_URL;

    /**
     * The disclosure, as the api last answered it or as downloading the deposit changed it.
     */
    protected readonly obligation: WritableSignal<BookkeepingObligationModel> = signal(this.data.obligation);

    /**
     * Whether the company deposits its balance sheet, which the api offers as a document of the disclosure.
     */
    protected readonly deposits: Signal<boolean> = computed(() => this.obligation().documentForms?.includes(DEPOSIT_FORM) === true);

    /**
     * Whether the user may download the deposit and mark the disclosure as done, as the api grants it.
     */
    protected readonly canFulfill: boolean = this.data.obligation.grantedActions.includes(BookkeepingObligationAction.FULFILL);

    /**
     * Whether it is done.
     */
    protected readonly isDone: Signal<boolean> = computed(() => this.obligation().fulfilledAt != undefined);

    /**
     * Whether it can be marked as done: a deposit only once it was downloaded, which the api refuses otherwise.
     */
    protected readonly canMark: Signal<boolean> = computed(() => !this.deposits() || this.obligation().documentIssuedAt != undefined);

    /**
     * Its deadline, and the day it was done on.
     */
    protected readonly items: Signal<DataListItem[]> = computed(() => {
        const { dueOn, fulfilledAt } = this.obligation();
        return [
            { label: this.obligationLabels.dueOn, value: this.formatDay(dueOn) },
            ...fulfilledAt == undefined ? [] : [{ label: this.obligationLabels.fulfilledOn, value: this.formatDay(fulfilledAt) }]
        ];
    });

    /**
     * When the deposit was last downloaded, undefined while it wasn't.
     */
    protected readonly downloadedOn: Signal<string | undefined> = computed(() => {
        const issuedAt: string | null | undefined = this.obligation().documentIssuedAt;
        return issuedAt == undefined ? undefined : this.labels.downloadedOn(this.formatDay(issuedAt));
    });

    /**
     * The day to mark it as done on, today at first, in the time zone of the browser, as the date input holds it.
     */
    protected readonly day: WritableSignal<Date | undefined> = signal(
        BookkeepingDayUtilities.resolveLocalDate(BookkeepingDayUtilities.resolveToday())
    );

    /**
     * Whether a request is under way.
     */
    protected readonly sending: WritableSignal<boolean> = signal(false);

    /**
     * What it last said about the disclosure, or an empty string.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * What the api answered when it refused a request, undefined while it didn't.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    /**
     * Downloads the deposit, which the api records as issued, and so allows marking the disclosure as done.
     */
    protected async download(): Promise<void> {
        const { conformance, name } = this.obligation();
        await this.send(async () => {
            const file: BookkeepingFile = await this.bookkeepingService.resolveObligationDocument(
                this.data.fiscalYear.id,
                conformance,
                name,
                DEPOSIT_FORM
            );
            BookkeepingFileUtilities.save(file);
            // as the api recorded it, which the annual statement loads again once the dialog closes
            this.obligation.update(obligation => ({ ...obligation, documentIssuedAt: new Date().toISOString() }));
        }, '');
    }

    /**
     * Marks it as done on the day of the input.
     */
    protected async fulfill(): Promise<void> {
        const day: Date | undefined = this.day();
        if (day == undefined) {
            return;
        }
        const { conformance, name } = this.obligation();
        await this.send(async () => this.obligation.set(await this.bookkeepingService.fulfillObligation(
            this.data.fiscalYear.id,
            conformance,
            name,
            { fulfilledAt: BookkeepingDayUtilities.resolveDay(day) }
        )), this.obligationLabels.fulfilled);
    }

    /**
     * Marks it as not done again.
     */
    protected async revoke(): Promise<void> {
        const { conformance, name } = this.obligation();
        await this.send(
            async () => this.obligation.set(
                await this.bookkeepingService.revokeObligationFulfillment(this.data.fiscalYear.id, conformance, name)
            ),
            this.obligationLabels.revoked
        );
    }

    private async send(request: () => Promise<void>, announcement: string): Promise<void> {
        this.sending.set(true);
        this.announcement.set('');
        try {
            await request();
            this.announcement.set(announcement);
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
        finally {
            this.sending.set(false);
        }
    }

    // the api answers the days of an obligation as strings, each at midnight UTC, and when the deposit was issued as a
    // moment, which is shown as the day it was in the browser
    private formatDay(day: string): string {
        return BookkeepingDayUtilities.format(new Date(day), this.config.dateFormat, this.locale);
    }
}