import { Provider } from '@angular/core';
import { provideEntityDefinitions } from '@service-soft/ngx-entity/entity';
import { ZIBRI_BOOKKEEPING_ACCOUNT_FIELD, ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD } from 'zibri-contract';

/**
 * Gives the definitions of the bookkeeping api the fields of this library their custom properties name: the journal
 * entry of `ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD`, a searchable select of the entries of the fiscal year a dialog
 * changes, or of every one, and the account of `ZIBRI_BOOKKEEPING_ACCOUNT_FIELD`, a searchable select of the open accounts. Provide it in the providers of the app, beside its own provideEntityDefinitions, so the check at startup of
 * provideEntityDefinitionCheck knows them. Its code only loads once a form shows such a field.
 * @returns The providers of the fields.
 */
export function provideBookkeepingEntityDefinitions(): Provider[] {
    return provideEntityDefinitions({
        components: {
            [ZIBRI_BOOKKEEPING_ACCOUNT_FIELD]: async () => (await import('./account-field.component')).AccountFieldComponent,
            [ZIBRI_BOOKKEEPING_JOURNAL_ENTRY_FIELD]: async () => (await import('./journal-entry-field.component')).JournalEntryFieldComponent
        }
    });
}