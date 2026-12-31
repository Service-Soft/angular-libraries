import { booleanAttribute, Component, computed, inject, Injector, input, InputSignal, InputSignalWithTransform, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { BookkeepingVatLabels, BookkeepingViewDirective } from '@service-soft/ngx-bookkeeping/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { DialogService } from '@service-soft/ui/dialog';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { LoadingDirective } from '@service-soft/ui/loading';
import { BookkeepingSettingsModel, BookkeepingVatMethodModel, VatMethod, VatMethodOfferModel } from 'zibri-contract';

import { VatMethodDialogData } from './vat-method-dialog-data.model';
import { VatMethodDueView } from './vat-method-due-view.model';

/**
 * The VAT methods of the books of provideBookkeepingConfig, by which the books work out which month the VAT of each
 * invoice and expense belongs to, each with the day it applies from: `<ngx-vat-method canManage />`. With `canManage`,
 * like with `bookkeeping.manage`, it says which change the law asks for, like of a small business that exceeded its
 * limit, and a button changes the method in a dialog, which offers the changes the company needs to make or may make and
 * shows what each does before it is saved. The api answers that with `vatRoutes` of its bookkeeping controller, from
 * zibri 3.5 on. It is for a company that charges no VAT as well. With the texts `vat` of provideBookkeepingConfig.
 */
@Component({
    selector: 'ngx-vat-method',
    templateUrl: './vat-method.component.html',
    imports: [ButtonComponent, CalloutComponent, DataListComponent, HeadingComponent, LoadingDirective],
    host: { class: 'block' }
})
export class VatMethodComponent extends BookkeepingViewDirective {
    private readonly dialogService: DialogService = inject(DialogService);

    private readonly injector: Injector = inject(Injector);

    /**
     * Whether the user may choose the method, like with `bookkeeping.manage`. The canManageFiscalYears of
     * provideBookkeepingConfig by default.
     */
    readonly canManage: InputSignalWithTransform<boolean, unknown> = input(this.config.canManageFiscalYears, { transform: booleanAttribute });

    /**
     * The level of its heading, the headingLevel of provideBookkeepingConfig by default.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input<HeadingLevel>(this.config.headingLevel);

    /**
     * The texts of the VAT.
     */
    protected readonly labels: BookkeepingVatLabels = this.config.labels.vat;

    // the changes the company needs to make or may make, only for who may make them, as the api answers them to no one else.
    private readonly offers: ResourceRef<VatMethodOfferModel[]> = resource({
        params: () => this.canManage() ? {} : undefined,
        loader: async () => await this.bookkeepingService.findVatMethodOffers(),
        defaultValue: []
    });

    /**
     * Whether the settings, the fiscal years or the changes are loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => {
        return this.settings.isLoading() || this.fiscalYears.isLoading() || this.offers.isLoading();
    });

    /**
     * Whether they couldn't be loaded.
     */
    protected readonly loadingFailed: Signal<boolean> = computed(() => {
        return this.settings.error() != undefined || this.fiscalYears.error() != undefined || this.offers.error() != undefined;
    });

    /**
     * The changes the law asks for.
     */
    protected readonly due: Signal<VatMethodDueView[]> = computed(() => this.getOffers().filter(({ isDue }) => isDue).map(offer => ({
        heading: this.labels.changes[offer.method](this.formatDay(offer.validFrom)),
        reason: offer.reason
    })));

    /**
     * That the method was saved, read by screen readers.
     */
    protected readonly announcement: WritableSignal<string> = signal('');

    private readonly methods: Signal<BookkeepingVatMethodModel[]> = computed(() => {
        return this.settings.hasValue() ? this.settings.value()?.vatMethods ?? [] : [];
    });

    // whether the company charges no VAT, which the api says of books without a method by the changes it offers.
    private readonly isVatFree: Signal<boolean> = computed(() => this.methods().length
        ? this.methods().at(-1)?.method === VatMethod.NO_VAT
        : this.getOffers().some(({ before }) => before === VatMethod.NO_VAT));

    /**
     * How the VAT is owed from the first day of each method on, and before the first one, none while none is chosen.
     */
    protected readonly items: Signal<DataListItem[]> = computed(() => {
        const [first]: BookkeepingVatMethodModel[] = this.methods();
        return [
            ...first?.before == undefined
                ? []
                : [{ label: this.labels.methodBefore(this.formatDay(first.validFrom)), value: this.labels.methods[first.before] }],
            ...this.methods().map(({ method, validFrom }) => ({
                label: this.labels.methodFrom(this.formatDay(validFrom)),
                value: this.labels.methods[method]
            }))
        ];
    });

    /**
     * What it says while no method is chosen.
     */
    protected readonly emptyText: Signal<string> = computed(() => this.isVatFree() ? this.labels.noVat : this.labels.noMethod);

    /**
     * What the button that opens the dialog is called.
     */
    protected readonly openLabel: Signal<string> = computed(() => {
        if (this.isVatFree()) {
            return this.labels.startVat;
        }
        return this.methods().length ? this.labels.changeMethod : this.labels.chooseMethod;
    });

    /**
     * Whether the button stands out, as a method is missing for books with VAT, or as the law asks for a change.
     */
    protected readonly isAsked: Signal<boolean> = computed(() => this.due().length > 0 || (!this.methods().length && !this.isVatFree()));

    /**
     * Opens the dialog that chooses the method, whose code loads only then, and shows the method once it is saved.
     */
    protected async open(): Promise<void> {
        const settings: BookkeepingSettingsModel | undefined = this.settings.hasValue() ? this.settings.value() : undefined;
        if (settings == undefined) {
            return;
        }
        const { VatMethodDialogComponent } = await import('./vat-method-dialog.component');
        const data: VatMethodDialogData = { settings, fiscalYears: this.getFiscalYears(), offers: this.getOffers() };
        const saved: BookkeepingSettingsModel | undefined = await this.dialogService
            .open<BookkeepingSettingsModel>(VatMethodDialogComponent, data, {
                size: 'lg',
                heading: this.openLabel(),
                closeButton: true,
                injector: this.injector
            }).closed;
        if (saved != undefined) {
            this.settings.set(saved);
            this.offers.reload();
            this.announcement.set(this.labels.methodSaved);
        }
    }

    private getOffers(): VatMethodOfferModel[] {
        return this.offers.hasValue() ? this.offers.value() : [];
    }
}