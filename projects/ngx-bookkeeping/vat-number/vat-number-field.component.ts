import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { Component, computed, effect, ErrorHandler, inject, LOCALE_ID, resource, ResourceRef, Signal, signal, untracked, WritableSignal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingConfig, BookkeepingDayUtilities, BookkeepingService, BookkeepingVatLabels } from '@service-soft/ngx-bookkeeping/api';
import { EntityUtilities } from '@service-soft/ngx-entity/entity';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent, CalloutTone } from '@service-soft/ui/callout';
import { InputStringComponent } from '@service-soft/ui/input-string';
import { InputTextareaComponent } from '@service-soft/ui/input-textarea';
import { VatNumberCheckDetailsModel, VatNumberCheckRequestModel, VatNumberResult } from 'zibri-contract';

import { VatNumberCustomer } from './vat-number-customer.model';
import { VatNumberUtilities } from './vat-number.utilities';

// what the api answers where it checks no VAT IDs, or not this one, like one of its own country, or not for this user
const NOT_CHECKED: ReadonlySet<number> = new Set([
    HttpStatusCode.BadRequest,
    HttpStatusCode.Forbidden,
    HttpStatusCode.NotFound,
    HttpStatusCode.Conflict
]);

/**
 * The VAT ID of a customer, which the api checks at the office that knows it once the user entered it: whether it is valid, and
 * registered with the name of the customer. For one that isn't, it takes why the customer is a business all the same, which
 * counts for every invoice of the customer. It never keeps the form from being saved. The component of a `@Property.custom` of a
 * customer or an address that states its VAT ID, its name and its city like VatNumberCustomer.
 */
@Component({
    selector: 'ngx-vat-number-field',
    templateUrl: './vat-number-field.component.html',
    imports: [ButtonComponent, CalloutComponent, InputStringComponent, InputTextareaComponent],
    host: { class: 'flex flex-col gap-3' }
})
export class VatNumberFieldComponent extends BaseEntityFieldDirective<VatNumberCustomer, string> {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly config: BookkeepingConfig = inject(BOOKKEEPING_CONFIG);

    /**
     * The texts of the VAT.
     */
    protected readonly labels: BookkeepingVatLabels = this.config.labels.vat;

    /**
     * Why the customer is a business although the check says otherwise.
     */
    protected readonly explanation: WritableSignal<string> = signal('');

    /**
     * Whether the explanation is being saved.
     */
    protected readonly saving: WritableSignal<boolean> = signal(false);

    private readonly request: Signal<VatNumberCheckRequestModel | undefined> = computed(() => {
        return VatNumberUtilities.resolveRequest(this.value(), this.entity());
    }, { equal: (a, b) => EntityUtilities.isEqual(a, b) });

    // what the user left the field with last
    private readonly requested: WritableSignal<VatNumberCheckRequestModel | undefined> = signal(undefined, {
        equal: (a, b) => EntityUtilities.isEqual(a, b)
    });

    private readonly loaded: ResourceRef<VatNumberCheckDetailsModel | undefined> = resource({
        params: () => this.requested(),
        loader: async ({ params }) => await this.findCheck(params)
    });

    // of the VAT ID that is in the field, as another one says nothing about it
    private readonly check: Signal<VatNumberCheckDetailsModel | undefined> = computed(() => {
        return this.loaded.hasValue() && this.request()?.vatNumber === this.requested()?.vatNumber ? this.loaded.value() : undefined;
    });

    /**
     * What the check says, undefined while there is none.
     */
    protected readonly answer: Signal<string | undefined> = computed(() => {
        const check: VatNumberCheckDetailsModel | undefined = this.check();
        if (check == undefined) {
            return undefined;
        }
        if (check.problem != undefined) {
            return check.problem;
        }
        switch (check.result) {
            case VatNumberResult.VALID: {
                return this.labels.vatNumberValid(BookkeepingDayUtilities.formatMoment(check.checkedAt, this.config.dateFormat, this.locale));
            }
            case VatNumberResult.OPEN: {
                return this.labels.vatNumberOpen;
            }
            case VatNumberResult.INVALID:
            case VatNumberResult.COMPANY_INVALID: {
                // without a problem, it is explained already
                return this.labels.vatNumberExplained;
            }
        }
    });

    /**
     * How the answer shows.
     */
    protected readonly tone: Signal<CalloutTone> = computed(() => {
        const check: VatNumberCheckDetailsModel | undefined = this.check();
        return check?.problem != undefined ? 'warning' : check?.result === VatNumberResult.VALID ? 'success' : 'info';
    });

    /**
     * Whether the user can say why the customer is a business all the same.
     */
    protected readonly isExplainable: Signal<boolean> = computed(() => !this.readonly() && this.check()?.isExplainable === true);

    constructor() {
        super();
        effect(() => {
            const error: Error | undefined = this.loaded.error();
            if (error != undefined) {
                // handed on rather than thrown: nothing awaits an effect.
                untracked(() => this.errorHandler.handleError(error));
            }
        });
    }

    /**
     * Takes the text of the input, nothing for an empty one.
     * @param text - The text.
     */
    protected changeText(text: string): void {
        this.value.set(text === '' ? undefined : text);
    }

    /**
     * Has the VAT ID checked once the user left the field, unless it is the one that was checked last.
     */
    protected requestCheck(): void {
        if (!this.readonly()) {
            this.requested.set(this.request());
        }
    }

    /**
     * Saves why the customer is a business all the same.
     */
    protected async explain(): Promise<void> {
        const check: VatNumberCheckDetailsModel | undefined = this.check();
        const explanation: string = this.explanation().trim();
        if (check == undefined || !explanation) {
            return;
        }
        this.saving.set(true);
        try {
            this.loaded.set(await this.bookkeepingService.explainVatNumber(check.id, { explanation }));
            this.explanation.set('');
        }
        finally {
            this.saving.set(false);
        }
    }

    private async findCheck(request: VatNumberCheckRequestModel): Promise<VatNumberCheckDetailsModel | undefined> {
        try {
            return await this.bookkeepingService.resolveVatNumberCheck(request);
        }
        catch (error) {
            if (error instanceof HttpErrorResponse && NOT_CHECKED.has(error.status)) {
                return undefined;
            }
            throw error;
        }
    }
}
