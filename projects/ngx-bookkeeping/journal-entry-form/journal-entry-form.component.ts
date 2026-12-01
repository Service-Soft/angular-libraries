import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, afterRenderEffect, Component, computed, ElementRef, inject, Injector, LOCALE_ID, output, OutputEmitterRef, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingAmountUtilities, BookkeepingCommonLabels, BookkeepingConfig, BookkeepingDayUtilities, BookkeepingEntryFormLabels, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { FormComponent } from '@service-soft/ui/form';
import { InputOption } from '@service-soft/ui/input';
import { InputAutocompleteComponent } from '@service-soft/ui/input-autocomplete';
import { InputDateComponent } from '@service-soft/ui/input-date';
import { InputNumberComponent } from '@service-soft/ui/input-number';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { LoadingDirective } from '@service-soft/ui/loading';
import { BookkeepingAccountModel, BookkeepingSettingsModel, JournalEntryDetailsModel, NewJournalEntryLineModel, NewJournalEntryModel } from 'zibri-contract';

import { JournalEntryFormLine } from './journal-entry-form-line.model';
import { JournalEntryFormLineView } from './journal-entry-form-line-view.model';

/**
 * The format of the currency of the books, and the decimals of its minor unit.
 */
type CurrencyFormat = {
    /**
     * Writes amounts in the language of the app with the currency.
     */
    format: Intl.NumberFormat,
    /**
     * The decimals of the minor unit, like 2 for EUR.
     */
    fractionDigits: number
};

/**
 * The sums of the lines being typed, in minor units.
 */
type LineSums = {
    /**
     * The sum of the debits.
     */
    debit: number,
    /**
     * The sum of the credits.
     */
    credit: number
};

const MIN_LINES: number = 2;

let nextId: number = 0;

/**
 * Posts an entry into the books of provideBookkeepingConfig: `<ngx-journal-entry-form (posted)="…" />`. The user
 * gives the days of the document and of the posting, the number of the document and what was booked, and two or more
 * lines, each on an open account with a debit or a credit. The sums of both sides and their difference show while the
 * user types, and the browser only submits the form once they are equal: an unbalanced entry shows why instead, and is
 * never sent. Once the api posted it, the form says so with the number of the entry, emits it and starts over; a
 * refusal of the api, like for a day of a closed fiscal year, shows its message.
 */
@Component({
    selector: 'ngx-journal-entry-form',
    templateUrl: './journal-entry-form.component.html',
    imports: [
        ButtonComponent,
        CalloutComponent,
        DataListComponent,
        FormComponent,
        InputAutocompleteComponent,
        InputDateComponent,
        InputNumberComponent,
        InputStringComponent,
        LoadingDirective
    ],
    host: { class: 'block' }
})
export class JournalEntryFormComponent {
    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly injector: Injector = inject(Injector);

    private readonly balanceInput: Signal<ElementRef<HTMLInputElement> | undefined> = viewChild<ElementRef<HTMLInputElement>>('balance');

    private readonly addLineButton: Signal<ElementRef<HTMLButtonElement> | undefined> = viewChild('addLineButton', { read: ElementRef });

    private readonly postedMessage: Signal<ElementRef<HTMLElement> | undefined> = viewChild<ElementRef<HTMLElement>>('postedMessage');

    /**
     * Emits each entry once the api posted it.
     */
    readonly posted: OutputEmitterRef<JournalEntryDetailsModel> = output<JournalEntryDetailsModel>();

    /**
     * The texts of the form.
     */
    protected readonly labels: BookkeepingEntryFormLabels = this.config.labels.entryForm;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: BookkeepingCommonLabels = this.config.labels.common;

    /**
     * The id of the error of an unbalanced entry.
     */
    protected readonly unbalancedId: string = `ngx-journal-entry-form-${nextId++}-unbalanced`;

    private readonly settings: ResourceRef<BookkeepingSettingsModel | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveSettings()
    });

    private readonly accounts: ResourceRef<BookkeepingAccountModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveAccounts()
    });

    /**
     * Whether the settings or the accounts are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.settings.isLoading() || this.accounts.isLoading());

    /**
     * Whether the settings or the accounts couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return this.settings.error() != undefined || this.accounts.error() != undefined;
    });

    /**
     * The open accounts to book on, by number.
     */
    protected readonly accountOptions: Signal<InputOption<string>[]> = computed(() => {
        const accounts: BookkeepingAccountModel[] = this.accounts.hasValue() ? this.accounts.value() ?? [] : [];
        return accounts
            .filter(account => account.closedAt == undefined)
            .map(account => ({ label: `${account.number} ${account.name}`, value: account.id }));
    });

    /**
     * Whether the form shows. It is gone for one render after posting, so its inputs start over, errors that showed
     * included.
     */
    protected readonly showForm: WritableSignal<boolean> = signal(true);

    /**
     * The day of the document, today at first.
     */
    protected readonly documentDate: WritableSignal<Date | undefined> = signal(new Date());

    /**
     * The day the entry is booked on, today at first.
     */
    protected readonly postingDate: WritableSignal<Date | undefined> = signal(new Date());

    /**
     * The number of the document.
     */
    protected readonly documentReference: WritableSignal<string> = signal('');

    /**
     * What was booked.
     */
    protected readonly text: WritableSignal<string> = signal('');

    private readonly lines: WritableSignal<JournalEntryFormLine[]> = signal(this.createLines());

    private nextLineKey: number = MIN_LINES;

    /**
     * Whether a line can be removed, which an entry of two lines can't.
     */
    protected readonly canRemoveLine: Signal<boolean> = computed(() => this.lines().length > MIN_LINES);

    /**
     * The lines as the form shows them.
     */
    protected readonly lineViews: Signal<JournalEntryFormLineView[]> = computed(() => this.lines().map((line, index) => ({
        line,
        label: this.labels.line(index + 1),
        removeLabel: this.labels.removeLineOf(index + 1),
        validateAmount: () => this.validateAmount(line)
    })));

    private readonly currency: Signal<CurrencyFormat | undefined> = computed(() => {
        const settings: BookkeepingSettingsModel | undefined = this.settings.hasValue() ? this.settings.value() : undefined;
        if (settings == undefined) {
            return undefined;
        }
        const format: Intl.NumberFormat = BookkeepingAmountUtilities.resolveFormat(settings.currency, this.locale);
        return { format, fractionDigits: BookkeepingAmountUtilities.resolveFractionDigits(format) };
    });

    /**
     * The smallest amount, and the step of the amounts: one minor unit of the currency, like 0.01 for EUR.
     */
    protected readonly step: Signal<number> = computed(() => 1 / (10 ** (this.currency()?.fractionDigits ?? 2)));

    // in minor units, which add up exactly, unlike the decimals of the inputs.
    private readonly sums: Signal<LineSums> = computed(() => {
        const fractionDigits: number = this.currency()?.fractionDigits ?? 2;
        return this.lines().reduce((sums, line) => ({
            debit: sums.debit + BookkeepingAmountUtilities.resolveMinorUnits(line.debit ?? 0, fractionDigits),
            credit: sums.credit + BookkeepingAmountUtilities.resolveMinorUnits(line.credit ?? 0, fractionDigits)
        }), { debit: 0, credit: 0 });
    });

    /**
     * The sums of both sides and their difference, as they show.
     */
    protected readonly summary: Signal<DataListItem[]> = computed(() => {
        const { debit, credit } = this.sums();
        return [
            { label: this.labels.totalDebit, value: this.formatMinorUnits(debit) },
            { label: this.labels.totalCredit, value: this.formatMinorUnits(credit) },
            { label: this.labels.difference, value: this.formatMinorUnits(Math.abs(debit - credit)) }
        ];
    });

    /**
     * Why the entry can't be posted while its sides differ, or undefined while they are equal.
     */
    protected readonly unbalancedError: Signal<string | undefined> = computed(() => {
        const { debit, credit } = this.sums();
        return debit === credit ? undefined : this.labels.unbalanced(this.formatMinorUnits(Math.abs(debit - credit)));
    });

    /**
     * Whether the error of an unbalanced entry shows, from the first submit on.
     */
    protected readonly showUnbalanced: WritableSignal<boolean> = signal(false);

    /**
     * Whether the entry is being sent.
     */
    protected readonly posting: WritableSignal<boolean> = signal(false);

    /**
     * What the form says about the last entry it posted, or undefined before the first.
     */
    protected readonly postedLabel: WritableSignal<string | undefined> = signal(undefined);

    /**
     * Why the api refused the entry, its paragraphs one per line, or undefined while it refused none.
     */
    protected readonly error: WritableSignal<string | undefined> = signal(undefined);

    constructor() {
        // no control holds the balance, so a hidden input is what the browser checks: invalid while the sides differ,
        // which keeps the form from submitting like any invalid control.
        afterRenderEffect({
            write: () => this.balanceInput()?.nativeElement.setCustomValidity(this.unbalancedError() ?? '')
        });
    }

    /**
     * Updates a line as the user types.
     * @param key - The key of the line.
     * @param change - What changed.
     */
    protected updateLine(key: number, change: Partial<Omit<JournalEntryFormLine, 'key'>>): void {
        this.lines.update(lines => lines.map(line => line.key === key ? { ...line, ...change } : line));
    }

    /**
     * Adds an empty line.
     */
    protected addLine(): void {
        this.lines.update(lines => [...lines, this.createLine()]);
    }

    /**
     * Removes a line, and gives the focus to the button that adds one, as the line that had it is gone.
     * @param key - The key of the line.
     */
    protected removeLine(key: number): void {
        this.lines.update(lines => lines.filter(line => line.key !== key));
        this.addLineButton()?.nativeElement.focus();
    }

    /**
     * Shows the error of an unbalanced entry once the form was submitted, instead of the popup of the browser.
     * @param event - The invalid event of the hidden input of the balance.
     */
    protected showUnbalancedError(event: Event): void {
        event.preventDefault();
        this.showUnbalanced.set(true);
    }

    /**
     * Hands the focus the form gives the hidden input of the balance on to the button that adds a line, which the error
     * describes.
     */
    protected focusAddLine(): void {
        this.addLineButton()?.nativeElement.focus();
    }

    /**
     * Posts the entry, which the browser only submits once every line has an account and one amount, and both sides
     * are equal.
     */
    protected async post(): Promise<void> {
        const entry: NewJournalEntryModel | undefined = this.resolveEntry();
        if (entry == undefined) {
            return;
        }
        this.posting.set(true);
        this.error.set(undefined);
        try {
            const posted: JournalEntryDetailsModel = await this.bookkeepingService.postEntry(entry);
            this.posted.emit(posted);
            this.reset(posted);
        }
        catch (error) {
            // a refusal of the api is the answer to the entry, like a day of a closed fiscal year. Anything else is a
            // mistake, which goes on to the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.error.set(ErrorResponseUtilities.findMessage(error) ?? this.commonLabels.requestFailed);
        }
        finally {
            this.posting.set(false);
        }
    }

    private resolveEntry(): NewJournalEntryModel | undefined {
        const documentDate: Date | undefined = this.documentDate();
        const postingDate: Date | undefined = this.postingDate();
        const fractionDigits: number | undefined = this.currency()?.fractionDigits;
        // the form only submits with both days, and its amounts have a step of the currency.
        if (documentDate == undefined || postingDate == undefined || fractionDigits == undefined) {
            return undefined;
        }
        const documentReference: string = this.documentReference().trim();
        return {
            documentDate: BookkeepingDayUtilities.resolveDay(documentDate),
            postingDate: BookkeepingDayUtilities.resolveDay(postingDate),
            // eslint-disable-next-line unicorn/no-null -- the api takes null for an entry without a document number
            documentReference: documentReference || null,
            text: this.text().trim(),
            lines: this.lines().map(line => this.toNewLine(line, fractionDigits))
        };
    }

    // the form only submits lines with an account and an amount on one side, which the api takes in minor units.
    private toNewLine(line: JournalEntryFormLine, fractionDigits: number): NewJournalEntryLineModel {
        const accountId: string = line.accountId ?? '';
        const toDecimal: (amount: number) => string = amount => BookkeepingAmountUtilities.resolveDecimal(
            BookkeepingAmountUtilities.resolveMinorUnits(amount, fractionDigits),
            fractionDigits
        );
        return line.debit == undefined ? { accountId, credit: toDecimal(line.credit ?? 0) } : { accountId, debit: toDecimal(line.debit) };
    }

    // the days stay for the next entry, which is often of the same document.
    private reset(posted: JournalEntryDetailsModel): void {
        this.documentReference.set('');
        this.text.set('');
        this.lines.set(this.createLines());
        this.showUnbalanced.set(false);
        this.postedLabel.set(this.labels.posted(posted.entry.sequence));
        this.showForm.set(false);
        afterNextRender(() => {
            this.showForm.set(true);
            // the button that had the focus is gone with the form, and the message says what happened.
            this.postedMessage()?.nativeElement.focus();
        }, { injector: this.injector });
    }

    private validateAmount(line: JournalEntryFormLine): string | undefined {
        if (line.debit == undefined && line.credit == undefined) {
            return this.labels.amountMissing;
        }
        return line.debit != undefined && line.credit != undefined ? this.labels.amountTwice : undefined;
    }

    private formatMinorUnits(minorUnits: number): string {
        const currency: CurrencyFormat | undefined = this.currency();
        if (currency == undefined) {
            return '';
        }
        const decimal: string = BookkeepingAmountUtilities.resolveDecimal(minorUnits, currency.fractionDigits);
        return BookkeepingAmountUtilities.format(decimal, currency.format);
    }

    private createLines(): JournalEntryFormLine[] {
        return Array.from({ length: MIN_LINES }, (_, key) => ({ key, accountId: undefined, debit: undefined, credit: undefined }));
    }

    private createLine(): JournalEntryFormLine {
        const key: number = this.nextLineKey;
        this.nextLineKey++;
        return { key, accountId: undefined, debit: undefined, credit: undefined };
    }
}
