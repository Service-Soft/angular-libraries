import { Component, computed, effect, ErrorHandler, inject, resource, ResourceRef, Signal } from '@angular/core';
import { BookkeepingAccountUtilities, BookkeepingService } from '@service-soft/ngx-bookkeeping/api';
import { BaseEntityFieldDirective } from '@service-soft/ngx-entity/field-base';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { BookkeepingAccountModel, ZibriBookkeepingAccountFieldData } from 'zibri-contract';

/**
 * Validates that the data of a property says which accounts its field offers.
 * @param data - The data.
 * @returns Whether it does.
 */
function validateFieldData(data: unknown): data is ZibriBookkeepingAccountFieldData {
    return typeof data === 'object' && data != undefined
        && (!('statementPositions' in data)
            || (Array.isArray(data.statementPositions) && data.statementPositions.every(position => typeof position === 'string')));
}

/**
 * The field of the id of an account, the component the api names with `ZIBRI_BOOKKEEPING_ACCOUNT_FIELD`: a select of
 * the open accounts, searched by typing, each by its number and its name. With `statementPositions` in its data it
 * offers only the accounts of those positions of the statements. The account chosen already shows in any case.
 */
@Component({
    selector: 'ngx-bookkeeping-account-field',
    templateUrl: './account-field.component.html',
    imports: [InputSelectComponent],
    host: { class: 'contents' }
})
export class AccountFieldComponent<T extends object> extends BaseEntityFieldDirective<T, string> {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    private readonly accounts: ResourceRef<BookkeepingAccountModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.resolveAccounts()
    });

    /**
     * The accounts to choose from, none while they load or when they couldn't be loaded, which goes to the ErrorHandler.
     */
    protected readonly options: Signal<InputOption<string>[]> = computed(() => {
        const accounts: BookkeepingAccountModel[] = this.accounts.hasValue() ? this.accounts.value() : [];
        const { metadata } = this.property();
        const data: unknown = metadata.type === 'custom' ? metadata.data : undefined;
        const positions: string[] | undefined = validateFieldData(data) ? data.statementPositions : undefined;
        const chosenId: string | undefined = this.value();
        return BookkeepingAccountUtilities.resolveOptions(
            accounts.filter(({ id, statementPosition }) => positions == undefined
                || (statementPosition != undefined && positions.includes(statementPosition))
                || id === chosenId),
            chosenId
        );
    });

    private readonly errorHandler: ErrorHandler = inject(ErrorHandler);

    constructor() {
        super();
        effect(() => {
            const error: Error | undefined = this.accounts.error();
            if (error != undefined) {
                this.errorHandler.handleError(error);
            }
        });
    }
}
