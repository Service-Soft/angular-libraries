import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { booleanAttribute, Component, computed, effect, ErrorHandler, inject, input, InputSignal, InputSignalWithTransform, linkedSignal, LOCALE_ID, model, ModelSignal, resource, ResourceRef, Signal, untracked } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingCountryUtilities, BookkeepingDayUtilities, BookkeepingService, BookkeepingVatLabels } from '@service-soft/ngx-bookkeeping/api';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { ExpenseModel, ExpenseSupplierModel, VatPurchaseKindModel, VatPurchaseQuestionModel } from 'zibri-contract';

import { VatReasonChoice } from './vat-reason-choice.model';
import { VatReasonQuestion } from './vat-reason-question.model';
import { VatReason } from './vat-reason.model';
import { VatReasonUtilities } from './vat-reason.utilities';

/**
 * What the api is asked about.
 */
type QuestionParams = {
    /**
     * The day of the document, as `2026-11-30`.
     */
    day: string,
    /**
     * The country of the supplier, undefined while it isn't known.
     */
    countryId: string | undefined,
    /**
     * The VAT rates of the amounts in percent.
     */
    rates: number[]
};

/**
 * The answer of the api about the amounts of a VAT rate.
 */
type RateQuestion = Pick<VatReasonQuestion, 'rate'> & {
    /**
     * The question, undefined for an api that doesn't ask it.
     */
    question: VatPurchaseQuestionModel | undefined
};

/**
 * The answers of the api for a country.
 */
type CountryQuestions = Pick<QuestionParams, 'countryId'> & {
    /**
     * The answer about each VAT rate.
     */
    ofRates: RateQuestion[]
};

// how many expenses of the supplier are looked through for its last answer.
const LAST_EXPENSES: number = 10;

/**
 * Asks what the amounts of an expense are for the VAT, like why the document states none, as the api asks it for the country
 * of the supplier: the answer, with what it means below it, and the VAT rate where the company owes the VAT itself and several
 * apply. It asks for the country only where the supplier states none, starting with the one of its VAT ID. The answer starts
 * with the one of its last expense, which it says above. It shows nothing for books that don't ask, unless it is answered
 * already. Only used by the forms of the expenses and of the open questions.
 */
@Component({
    selector: 'ngx-vat-reason',
    templateUrl: './vat-reason.component.html',
    imports: [CalloutComponent, DataListComponent, InputSelectComponent],
    // the form it is a field of leaves no gap for it while it asks nothing
    host: { class: 'grid gap-4 empty:hidden', 'data-entity-field-optional': '' }
})
export class VatReasonComponent {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The reason. The user changes it, bind it with [(reason)].
     */
    readonly reason: ModelSignal<VatReason | undefined> = model<VatReason>();

    /**
     * Who issued the document, as far as it is known.
     */
    readonly supplier: InputSignal<Partial<ExpenseSupplierModel> | undefined> = input.required<Partial<ExpenseSupplierModel> | undefined>();

    /**
     * The id of the supplier of the app, whose last answer is proposed. Undefined for none.
     */
    readonly supplierId: InputSignal<string | null | undefined> = input<string | null>();

    /**
     * The day of the document at midnight UTC, undefined while it isn't known.
     */
    readonly day: InputSignal<Date | undefined> = input.required<Date | undefined>();

    /**
     * The VAT rates in percent of the amounts it asks about, 0 for those without VAT. Several only with forItems.
     */
    readonly rates: InputSignal<number[]> = input<number[]>([0]);

    /**
     * Whether it only shows the reason.
     */
    readonly readonly: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Whether it asks also where the api records the expense without an answer, like for one that is recorded already. It then
     * shows the country the supplier states, which no field of the expense beside it does.
     */
    readonly recorded: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * Whether the items of the expense ask for the reason themselves, from the answers the reason holds. It then only asks for
     * the country, and says which answer it proposes them.
     */
    readonly forItems: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * What the api said is wrong with the reason, which shows as the error of the answer.
     */
    readonly problem: InputSignal<string | undefined> = input<string>();

    /**
     * The texts of the VAT.
     */
    protected readonly labels: BookkeepingVatLabels = inject(BOOKKEEPING_CONFIG).labels.vat;

    private readonly params: Signal<QuestionParams | undefined> = computed(() => {
        const day: Date | undefined = this.day();
        const reason: VatReason | undefined = this.reason();
        const rates: number[] = this.rates();
        return day == undefined || !rates.length || (this.readonly() && reason?.vatKind == undefined)
            ? undefined
            : {
                day: BookkeepingDayUtilities.getQueryValue(day),
                countryId: reason?.countryId ?? VatReasonUtilities.findCountryId(this.supplier()),
                rates
            };
    }, { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) });

    // what the api answered already, so that typing another rate asks only about that one
    private readonly known: Map<string, Promise<VatPurchaseQuestionModel | undefined>> = new Map();

    private readonly loaded: ResourceRef<CountryQuestions | undefined> = resource({
        params: () => this.params(),
        loader: async ({ params }) => ({
            countryId: params.countryId,
            ofRates: await Promise.all(params.rates.map(async rate => ({ rate, question: await this.findQuestion(params, rate) })))
        })
    });

    // what the api asks. The questions before while another country or day loads, so that the fields stay.
    private readonly questions: Signal<RateQuestion[]> = linkedSignal<CountryQuestions | undefined, RateQuestion[]>({
        source: () => this.loaded.hasValue() ? this.loaded.value() : undefined,
        computation: (loaded, previous) => loaded?.ofRates ?? previous?.value ?? []
    }).asReadonly();

    /**
     * What the api asks where the items don't ask themselves, undefined where it doesn't.
     */
    protected readonly question: Signal<VatPurchaseQuestionModel | undefined> = computed(() => this.questions()[0]?.question);

    /**
     * Whether it shows anything.
     */
    protected readonly isAsked: Signal<boolean> = computed(() => this.questions().some(({ question }) => this.isQuestionAsked(question)));

    /**
     * Whether it asks for the country: until the supplier states one, and while it is the one the user chose here, which the
     * form may give the supplier.
     */
    protected readonly isCountryAsked: Signal<boolean> = computed(() => {
        return this.supplier()?.countryId == undefined || this.reason()?.isCountryChosen === true;
    });

    /**
     * The countries to choose from.
     */
    protected readonly countries: Signal<InputOption<string>[]> = computed(() => {
        return BookkeepingCountryUtilities.resolveOptions(this.locale, this.reason()?.countryId);
    });

    /**
     * The hint of the country, while the VAT ID of the supplier says it.
     */
    protected readonly countryHint: Signal<string | undefined> = computed(() => {
        const isByVatId: boolean = this.reason()?.isCountryChosen !== true
            && this.reason()?.countryId != undefined
            && this.supplier()?.countryId == undefined;
        return isByVatId ? this.labels.supplierCountryHint : undefined;
    });

    /**
     * The answers to choose from, each with what it means.
     */
    protected readonly options: Signal<InputOption<string>[]> = computed(() => {
        return this.getKinds().map(({ name, displayName, description }) => ({ value: name, label: displayName, description }));
    });

    /**
     * What the answer means, once there is one.
     */
    protected readonly description: Signal<string | undefined> = computed(() => this.findKind()?.description);

    /**
     * What the answers were filled in by, while those of the last expenses are only proposed: one, or none, but for items of
     * several VAT rates.
     */
    protected readonly proposals: Signal<string[]> = computed(() => {
        const documentNumbers: string[] = (this.reason()?.questions ?? []).flatMap(({ proposedBy }) => proposedBy ?? []);
        return [...new Set(documentNumbers)].map(documentNumber => this.labels.reasonProposed(documentNumber));
    });

    /**
     * The check that makes the problem of the api the error of the answer, while there is one.
     */
    protected readonly problemValidation: Signal<(() => string) | undefined> = computed(() => {
        const problem: string | undefined = this.problem();
        return problem == undefined ? undefined : () => problem;
    });

    /**
     * The VAT rates to choose from, none where only one applies.
     */
    protected readonly owedRates: Signal<InputOption<number>[]> = computed(() => {
        const rates: number[] = this.findKind()?.owedRates ?? [];
        return rates.length > 1 ? rates.map(rate => ({ label: this.formatRate(rate), value: rate })) : [];
    });

    /**
     * What a reason that only shows says.
     */
    protected readonly items: Signal<DataListItem[]> = computed(() => {
        const reason: VatReason = this.reason() ?? {};
        const kind: VatPurchaseKindModel | undefined = this.findKind();
        return this.forItems() ? this.countryItems() : [
            ...this.countryItems(),
            { label: this.question()?.question ?? '', value: kind?.displayName ?? reason.vatKind ?? '' },
            ...reason.owedRate == undefined ? [] : [{ label: this.labels.owedRate, value: this.formatRate(reason.owedRate) }]
        ];
    });

    /**
     * The country where it only shows, none where the form shows the one of the supplier already.
     */
    protected readonly countryItems: Signal<DataListItem[]> = computed(() => {
        const countryId: string | undefined = this.reason()?.countryId;
        return countryId == undefined || (!this.recorded() && this.supplier()?.countryId != undefined)
            ? []
            : [{ label: this.labels.supplierCountry, value: BookkeepingCountryUtilities.resolveName(countryId, this.locale) }];
    });

    // the last expenses of the supplier, once there is a question their answer may be proposed for.
    private readonly lastExpenses: ResourceRef<ExpenseModel[] | undefined> = resource({
        params: () => this.isAsked() && !this.readonly() ? this.supplierId() ?? undefined : undefined,
        loader: async ({ params }) => (await this.bookkeepingService.resolveExpenses({ page: 1, limit: LAST_EXPENSES, supplierId: params })).items
    });

    constructor() {
        effect(() => this.takeCountry(this.supplier(), this.reason()));
        effect(() => {
            const loaded: CountryQuestions | undefined = this.loaded.hasValue() ? this.loaded.value() : undefined;
            const reason: VatReason | undefined = this.reason();
            if (loaded != undefined && loaded.countryId === reason?.countryId) {
                this.takeQuestions(loaded.ofRates, reason);
            }
        });
        effect(() => {
            const expenses: ExpenseModel[] | undefined = this.lastExpenses.hasValue() ? this.lastExpenses.value() : undefined;
            this.takeLast(expenses ?? [], this.reason());
        });
        effect(() => {
            const error: Error | undefined = this.loaded.error() ?? this.lastExpenses.error();
            if (error != undefined) {
                this.errorHandler.handleError(error);
            }
        });
    }

    /**
     * Takes the country the user chose, which asks again, as the answers mean something else for each country.
     * @param countryId - Its code.
     */
    protected chooseCountry(countryId: string | undefined): void {
        this.reason.set(countryId == undefined ? { isCountryChosen: true } : { countryId, isCountryChosen: true });
    }

    /**
     * Takes the answer the user chose, with the usual VAT rate where the company owes the VAT itself.
     * @param vatKind - Its name.
     */
    protected chooseKind(vatKind: string | undefined): void {
        const owedRate: number | undefined = this.getKinds().find(({ name }) => name === vatKind)?.owedRates[0];
        this.choose(vatKind == undefined ? undefined : { vatKind, ...owedRate == undefined ? {} : { owedRate } });
    }

    /**
     * Takes the VAT rate the user chose.
     * @param owedRate - The rate in percent.
     */
    protected chooseRate(owedRate: number | undefined): void {
        const vatKind: string | undefined = this.reason()?.vatKind;
        this.choose(vatKind == undefined ? undefined : { vatKind, ...owedRate == undefined ? {} : { owedRate } });
    }

    // what the user chose is no longer proposed
    private choose(choice: VatReasonChoice | undefined): void {
        const { questions, ...subject }: VatReason = this.resolveSubject(this.reason());
        this.reason.set({
            ...subject,
            ...questions == undefined ? {} : { questions: questions.map(question => ({ ...question, proposedBy: undefined })) },
            ...choice
        });
    }

    private isQuestionAsked(question: VatPurchaseQuestionModel | undefined): boolean {
        const reason: VatReason | undefined = this.reason();
        return question != undefined
            // an answer of the expense shows also in books that don't ask, where there is one to choose
            && (question.isRequired || this.recorded() || (reason?.vatKind != undefined && (question.kinds.length > 0 || reason.countryId == undefined)));
    }

    // the country of the supplier, which one the user chose here only stands in for. Another country than before asks again.
    private takeCountry(supplier: Partial<ExpenseSupplierModel> | undefined, reason: VatReason | undefined): void {
        const isChosen: boolean = supplier?.countryId == undefined && reason?.isCountryChosen === true;
        if (this.readonly() ? reason?.countryId != undefined : isChosen) {
            return;
        }
        const countryId: string | undefined = VatReasonUtilities.findCountryId(supplier);
        if (countryId === reason?.countryId) {
            return;
        }
        // the first one completes a reason the expense has already
        const kept: VatReason = reason?.countryId == undefined ? { ...reason } : {};
        this.reason.set(countryId == undefined ? kept : { ...kept, countryId });
    }

    // the answers of the country, which the items choose from as well, without one that isn't among them.
    private takeQuestions(ofRates: RateQuestion[], reason: VatReason | undefined): void {
        const questions: VatReasonQuestion[] = ofRates.map(({ rate, question }) => {
            // none for books that don't ask, whose form then asks nothing about the items either
            const isAsked: boolean = this.isQuestionAsked(question);
            const kinds: VatPurchaseKindModel[] = isAsked ? question?.kinds ?? [] : [];
            const { proposed, proposedBy }: Partial<VatReasonQuestion> = VatReasonUtilities.findQuestion(reason, rate) ?? {};
            return {
                rate,
                isAsked,
                kinds,
                ...proposed != undefined && VatReasonUtilities.isOffered(proposed, kinds) ? { proposed, proposedBy } : {}
            };
        });
        if (JSON.stringify(reason?.questions) === JSON.stringify(questions)) {
            return;
        }
        const isKept: boolean = this.readonly() || questions.some(({ kinds }) => VatReasonUtilities.isOffered(reason ?? {}, kinds));
        this.reason.set({ ...isKept ? reason : this.resolveSubject(reason), questions });
    }

    // the answers of the last expenses, once for each VAT rate. The items take them themselves, where the user chose none.
    private takeLast(expenses: ExpenseModel[], reason: VatReason | undefined): void {
        const { countryId, questions, vatKind }: VatReason = reason ?? {};
        const isAnswered: boolean = vatKind != undefined && !untracked(this.forItems);
        if (untracked(this.readonly) || isAnswered || countryId == undefined || questions == undefined) {
            return;
        }
        const proposed: VatReasonQuestion[] = questions.map(question => {
            const last: ReturnType<typeof VatReasonUtilities.findLast> = question.proposed == undefined
                ? VatReasonUtilities.findLast(expenses, countryId, question.rate)
                : undefined;
            return last != undefined && VatReasonUtilities.isOffered(last.proposed, question.kinds) ? { ...question, ...last } : question;
        });
        if (proposed.some((question, index) => question !== questions[index])) {
            this.reason.set({ ...reason, questions: proposed, ...untracked(this.forItems) ? {} : proposed[0]?.proposed });
        }
    }

    // a reason without its answer
    private resolveSubject(reason: VatReason | undefined): VatReason {
        const { countryId, isCountryChosen, questions }: VatReason = reason ?? {};
        return {
            ...countryId == undefined ? {} : { countryId },
            ...isCountryChosen == undefined ? {} : { isCountryChosen },
            ...questions == undefined ? {} : { questions }
        };
    }

    private async findQuestion({ day, countryId }: QuestionParams, rate: number): Promise<VatPurchaseQuestionModel | undefined> {
        const key: string = JSON.stringify([day, countryId, rate]);
        const question: Promise<VatPurchaseQuestionModel | undefined> = this.known.get(key) ?? this.loadQuestion(new Date(day), countryId, rate);
        this.known.set(key, question);
        try {
            return await question;
        }
        catch (error) {
            this.known.delete(key);
            throw error;
        }
    }

    private async loadQuestion(day: Date, countryId: string | undefined, rate: number): Promise<VatPurchaseQuestionModel | undefined> {
        try {
            return await this.bookkeepingService.resolveVatPurchaseQuestion(day, countryId, rate);
        }
        catch (error) {
            // an api that didn't turn its routes of the VAT on asks nothing
            if (error instanceof HttpErrorResponse && error.status === HttpStatusCode.NotFound) {
                return undefined;
            }
            throw error;
        }
    }

    private getKinds(): VatPurchaseKindModel[] {
        return this.question()?.kinds ?? [];
    }

    private findKind(): VatPurchaseKindModel | undefined {
        return this.getKinds().find(({ name }) => name === this.reason()?.vatKind);
    }

    private formatRate(rate: number): string {
        return new Intl.NumberFormat(this.locale, { style: 'percent', maximumFractionDigits: 2 }).format(rate / 100);
    }
}