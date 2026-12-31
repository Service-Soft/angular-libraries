import { HttpErrorResponse } from '@angular/common/http';
import { computed, Directive, ErrorHandler, inject, linkedSignal, LOCALE_ID, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { InputOption } from '@service-soft/ui/input';
import { BookkeepingSettingsModel, FiscalYearModel } from 'zibri-contract';

import { BookkeepingAmountUtilities } from './bookkeeping-amount.utilities';
import { BookkeepingCommonLabels } from './bookkeeping-common-labels.model';
import { BookkeepingConfig } from './bookkeeping-config.model';
import { BOOKKEEPING_CONFIG } from './bookkeeping-config.provider';
import { BookkeepingDayUtilities } from './bookkeeping-day.utilities';
import { BookkeepingFile } from './bookkeeping-file.model';
import { BookkeepingFileUtilities } from './bookkeeping-file.utilities';
import { BookkeepingFiscalYearUtilities } from './bookkeeping-fiscal-year.utilities';
import { BookkeepingService } from './bookkeeping.service';

/**
 * What the views of the books share: the settings, whose currency their amounts are written in, the fiscal year they
 * show, the one of today at first, and downloading a file of the api, like the pdf of a report. The journal, the
 * ledger, the trial balance, the statements and the fiscal years extend it.
 */
@Directive()
export abstract class BookkeepingViewDirective {
    /**
     * The config of the books.
     */
    protected readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    /**
     * Sends the requests of the books.
     */
    protected readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    /**
     * The language of the app, which amounts and days are written in.
     */
    protected readonly locale: string = inject(LOCALE_ID);

    /**
     * Where the errors of what the user does go, like a download the api refused.
     */
    protected readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * The settings of the books.
     */
    protected readonly settings: ResourceRef<BookkeepingSettingsModel | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveSettings()
    });

    /**
     * Whether the books have a VAT method, without which they work out no VAT. False while the settings load.
     */
    protected readonly hasVatMethod: Signal<boolean> = computed(() => {
        return this.settings.hasValue() && (this.settings.value()?.vatMethods?.length ?? 0) > 0;
    });

    /**
     * The fiscal years of the books, the earliest first.
     */
    protected readonly fiscalYears: ResourceRef<FiscalYearModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveFiscalYears()
    });

    /**
     * The fiscal years to choose from, the latest first.
     */
    protected readonly fiscalYearOptions: Signal<InputOption<string>[]> = computed(() => {
        return BookkeepingFiscalYearUtilities.resolveOptions(this.getFiscalYears(), this.config.dateFormat, this.locale);
    });

    /**
     * Whether the books have a fiscal year: undefined until the fiscal years loaded first, and the answer of before
     * while they load again, so what depends on it doesn't show and hide again while they load.
     */
    protected readonly hasFiscalYears: Signal<boolean | undefined> = linkedSignal<boolean | undefined, boolean | undefined>({
        source: () => this.fiscalYears.hasValue() ? this.getFiscalYears().length > 0 : undefined,
        computation: (hasFiscalYears, previous) => hasFiscalYears ?? previous?.value
    });

    /**
     * The id of the fiscal year chosen in the select of the view: the one of today at first, or the latest. It stays
     * while it is one of the fiscal years, also when they change, like after one was added.
     */
    protected readonly selectedFiscalYearId: WritableSignal<string | undefined> = linkedSignal<FiscalYearModel[], string | undefined>({
        source: () => this.getFiscalYears(),
        computation: (fiscalYears, previous) => {
            return previous?.value != undefined && fiscalYears.some(fiscalYear => fiscalYear.id === previous.value)
                ? previous.value
                : BookkeepingFiscalYearUtilities.findFiscalYearOf(fiscalYears, BookkeepingDayUtilities.resolveToday())?.id;
        }
    });

    /**
     * The fiscal year that shows, undefined until the fiscal years are loaded.
     */
    protected readonly fiscalYear: Signal<FiscalYearModel | undefined> = computed(() => {
        return this.getFiscalYears().find(fiscalYear => fiscalYear.id === this.selectedFiscalYearId());
    });

    /**
     * The first day of the fiscal year, in the time zone of the browser, as the date inputs take it.
     */
    protected readonly fiscalYearStart: Signal<Date | undefined> = computed(() => this.resolveLocalDate(this.fiscalYear()?.start));

    /**
     * The last day of the fiscal year, in the time zone of the browser, as the date inputs take it.
     */
    protected readonly fiscalYearEnd: Signal<Date | undefined> = computed(() => this.resolveLocalDate(this.fiscalYear()?.end));

    /**
     * How amounts are written: in the language of the app, with the currency of the books. Undefined until the
     * settings are loaded.
     */
    protected readonly format: Signal<Intl.NumberFormat | undefined> = computed(() => {
        const settings: BookkeepingSettingsModel | undefined = this.settings.hasValue() ? this.settings.value() : undefined;
        return settings == undefined ? undefined : BookkeepingAmountUtilities.resolveFormat(settings.currency, this.locale);
    });

    /**
     * Why the api refused to load what the view shows, as the api says it, for a conflict the user can resolve, like a
     * detail the fiscal year misses. Undefined for any other failure, of which the view says only that it couldn't be
     * loaded.
     */
    protected readonly loadingConflict: Signal<string | undefined> = signal(undefined);

    /**
     * What the view says went wrong: why or that the books couldn't be loaded, or the last file downloaded. Undefined
     * while nothing did.
     */
    protected readonly alert: Signal<string | undefined> = computed(() => {
        return this.loadingFailed() ? this.loadingConflict() ?? this.commonLabels.loadingFailed : undefined;
    });

    /**
     * Whether what the view shows couldn't be loaded, the books or its report.
     */
    protected abstract readonly loadingFailed: Signal<boolean>;

    /**
     * Finds the message of the first conflict the api refused loading something of the view with.
     * @param loaded - What the view loads.
     * @returns The message, or undefined while none was refused with a conflict.
     */
    protected findConflictMessage(loaded: ResourceRef<unknown>[]): string | undefined {
        for (const resourceRef of loaded) {
            const error: unknown = resourceRef.error();
            if (error instanceof HttpErrorResponse && error.status === 409) {
                return ErrorResponseUtilities.findMessage(error);
            }
        }
        return undefined;
    }

    /**
     * Downloads a file and saves it, or says that it couldn't be downloaded.
     * @param resolveFile - Loads the file, like the pdf of a report.
     */
    protected async download(resolveFile: () => Promise<BookkeepingFile>): Promise<void> {
        try {
            BookkeepingFileUtilities.save(await resolveFile());
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits the click.
            this.errorHandler.handleError(error);
        }
    }

    /**
     * Formats an amount of the api in the currency of the books.
     * @param amount - The decimal string.
     * @param format - The format, from format().
     * @returns The amount as it shows.
     */
    protected formatAmount(amount: string, format: Intl.NumberFormat): string {
        return BookkeepingAmountUtilities.format(amount, format);
    }

    /**
     * Formats a day of the books in the date format of the config.
     * @param day - The day, at midnight UTC.
     * @returns The day as it shows.
     */
    protected formatDay(day: Date): string {
        return BookkeepingDayUtilities.format(day, this.config.dateFormat, this.locale);
    }

    /**
     * Gets the fiscal years, or none while they load or couldn't be loaded, whose value can't be read.
     * @returns The fiscal years, the earliest first.
     */
    protected getFiscalYears(): FiscalYearModel[] {
        return this.fiscalYears.hasValue() ? this.fiscalYears.value() ?? [] : [];
    }

    private resolveLocalDate(day: Date | undefined): Date | undefined {
        return day == undefined ? undefined : BookkeepingDayUtilities.resolveLocalDate(day);
    }
}