import { afterNextRender, booleanAttribute, Component, computed, effect, ElementRef, inject, Injector, input, InputSignal, InputSignalWithTransform, linkedSignal, resource, ResourceRef, Signal, signal, untracked, viewChild, WritableSignal } from '@angular/core';
import { BookkeepingVatLabels, BookkeepingViewDirective, JournalEntryOptionUtilities } from '@service-soft/ngx-bookkeeping/api';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { ListComponent, ListItemComponent } from '@service-soft/ui/list';
import { LoadingDirective } from '@service-soft/ui/loading';
import { PaginationComponent } from '@service-soft/ui/pagination';
import { ExpenseModel, JournalEntryDetailsModel, VatQuestionKind, VatQuestionModel } from 'zibri-contract';

import { VatQuestionView } from './vat-question-view.model';
import { VatQuestionComponent } from './vat-question.component';
import { VatQuestionUtilities } from './vat-question.utilities';

// each question has a form, so a page holds fewer than one of a table.
const PAGE_SIZE: number = 10;

/**
 * The open questions about the VAT of the books of provideBookkeepingConfig, what the api couldn't work out by itself,
 * like when an invoice reached the company, the earliest entry first: `<ngx-vat-questions canAnswer canManageExpenses />`.
 * Each is answered right there and then gone, those about an expense with `canManageExpenses` and the others with
 * `canAnswer`: an invoice that states its VAT wrongly by issuing one in place of it, one that charges no VAT by saying what
 * was sold with each item, one whose customer has a VAT ID that isn't valid by saying why it is a business all the same,
 * and what is missing on the list of the input tax to correct by adding it there. VAT on an
 * account the posting rules don't name, and VAT that waits for a payment the books don't hold, is settled in the books,
 * which the question says how. Exchange rates that aren't published yet settle themselves. They load again after every
 * posting of the app. The api answers them with `vatRoutes` of its bookkeeping controller, from zibri 3.5 on. It shows
 * nothing while the books have no VAT method. With the texts `vat`, `vatInvoiceCorrection` and `inputTaxObjects` of
 * provideBookkeepingConfig.
 */
@Component({
    selector: 'ngx-vat-questions',
    templateUrl: './vat-questions.component.html',
    imports: [HeadingComponent, ListComponent, ListItemComponent, LoadingDirective, PaginationComponent, VatQuestionComponent],
    host: { class: 'block' }
})
export class VatQuestionsComponent extends BookkeepingViewDirective {
    private readonly injector: Injector = inject(Injector);

    private readonly status: Signal<ElementRef<HTMLElement>> = viewChild.required<ElementRef<HTMLElement>>('status');

    /**
     * Whether the user may answer the questions about entries, invoices and the input tax to correct, like with
     * `bookkeeping.post`. The canPostEntries of provideBookkeepingConfig by default.
     */
    readonly canAnswer: InputSignalWithTransform<boolean, unknown> = input(this.config.canPostEntries, { transform: booleanAttribute });

    /**
     * Whether the user may answer the questions about expenses, like with `bookkeeping.expenses.manage`. The
     * canManageExpenses of provideBookkeepingConfig by default.
     */
    readonly canManageExpenses: InputSignalWithTransform<boolean, unknown> = input(this.config.canManageExpenses, {
        transform: booleanAttribute
    });

    /**
     * The level of its heading, the headingLevel of provideBookkeepingConfig by default.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input<HeadingLevel>(this.config.headingLevel);

    /**
     * The texts of the VAT.
     */
    protected readonly labels: BookkeepingVatLabels = this.config.labels.vat;

    /**
     * How many questions a page has.
     */
    protected readonly pageSize: number = PAGE_SIZE;

    /**
     * The open questions.
     */
    protected readonly questions: ResourceRef<VatQuestionModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.findVatQuestions()
    });

    /**
     * Whether the questions load first. While they load again, those there are stay, with what the user typed.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.questions.status() === 'loading' || this.settings.status() === 'loading');

    /**
     * Whether the questions or the settings couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return this.questions.error() != undefined || this.settings.error() != undefined;
    });

    /**
     * That an answer was saved.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    /**
     * The currency of the books, undefined while it loads.
     */
    protected readonly currency: Signal<string | undefined> = computed(() => this.settings.hasValue() ? this.settings.value()?.currency : undefined);

    /**
     * How many questions are open.
     */
    protected readonly totalAmount: Signal<number> = computed(() => this.getQuestions().length);

    /**
     * The page that shows, the last one once the page it was on is answered.
     */
    protected readonly page: WritableSignal<number> = linkedSignal<number, number>({
        source: () => Math.max(1, Math.ceil(this.totalAmount() / PAGE_SIZE)),
        computation: (lastPage, previous) => Math.min(previous?.value ?? 1, lastPage)
    });

    private readonly pageQuestions: Signal<VatQuestionModel[]> = computed(() => {
        return this.getQuestions().slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE);
    });

    // the entries and the expenses loaded so far, by their ids, so an answer doesn't load those of the others again.
    private readonly entries: WritableSignal<ReadonlyMap<string, JournalEntryDetailsModel>> = signal(new Map());

    private readonly expenses: WritableSignal<ReadonlyMap<string, ExpenseModel>> = signal(new Map());

    /**
     * The questions of the page.
     */
    protected readonly views: Signal<VatQuestionView[]> = computed(() => this.pageQuestions().map(question => {
        const { kind, expenseId, invoiceId, entryId, accountId, fixedAssetId, inputTaxObjectId, rate }: VatQuestionModel = question;
        const entry: JournalEntryDetailsModel | undefined = VatQuestionUtilities.isAnsweredByEntry(question)
            ? this.entries().get(entryId ?? '')
            : undefined;
        const expense: ExpenseModel | undefined = this.expenses().get(expenseId ?? '');
        return {
            key: [kind, expenseId, invoiceId, entryId, accountId, fixedAssetId, inputTaxObjectId, rate].join(' '),
            question,
            title: this.resolveTitle(entry, expense),
            entry,
            expense,
            // the list of the input tax to correct isn't part of the expense
            canAnswer: expenseId == undefined || kind === VatQuestionKind.INPUT_TAX ? this.canAnswer() : this.canManageExpenses()
        };
    }));

    constructor() {
        super();
        let handled: unknown = this.bookkeepingService.lastPosting();
        effect(() => {
            const posting: unknown = this.bookkeepingService.lastPosting();
            if (posting !== handled) {
                handled = posting;
                // reloaded rather than a param of the resource, which would drop the questions while it loads
                untracked(() => {
                    this.questions.reload();
                    // the posting can be the VAT method itself
                    this.settings.reload();
                });
            }
        });
        effect(() => {
            const questions: VatQuestionModel[] = this.pageQuestions();
            untracked(() => void this.loadSubjects(questions));
        });
    }

    /**
     * Says that an answer was saved. The questions load again with the lastPosting of the service.
     * @param text - What it says.
     */
    protected answered(text: string): void {
        this.announcement.set(text);
        afterNextRender(() => this.status().nativeElement.focus(), { injector: this.injector });
    }

    // what the questions of the page are about, each only once.
    private async loadSubjects(questions: VatQuestionModel[]): Promise<void> {
        const entryIds: string[] = questions
            .flatMap(question => VatQuestionUtilities.isAnsweredByEntry(question) ? question.entryId ?? [] : [])
            .filter(id => !this.entries().has(id));
        const expenseIds: string[] = questions
            .flatMap(({ expenseId }) => expenseId ?? [])
            .filter((id, index, ids) => ids.indexOf(id) === index && !this.expenses().has(id));
        try {
            const [entries, expenses] = await Promise.all([
                Promise.all(entryIds.map(async id => await this.bookkeepingService.resolveEntry(id))),
                Promise.all(expenseIds.map(async id => await this.bookkeepingService.resolveExpense(id)))
            ]);
            this.entries.update(loaded => new Map([...loaded, ...entries.map(details => [details.entry.id, details] as const)]));
            this.expenses.update(loaded => new Map([...loaded, ...expenses.map(expense => [expense.id, expense] as const)]));
        }
        catch (error) {
            // handed on rather than thrown: nothing awaits an effect.
            this.errorHandler.handleError(error);
        }
    }

    private resolveTitle(entry: JournalEntryDetailsModel | undefined, expense: ExpenseModel | undefined): string | undefined {
        if (entry != undefined) {
            return JournalEntryOptionUtilities.resolveOptions([entry], this.config, this.locale)[0]?.label;
        }
        return expense == undefined
            ? undefined
            : `${expense.supplier.name} · ${expense.documentNumber} · ${this.formatDay(expense.documentDate)}`;
    }

    private getQuestions(): VatQuestionModel[] {
        return this.questions.hasValue() ? this.questions.value() : [];
    }
}