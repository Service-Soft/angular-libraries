import { provideHttpClient } from '@angular/common/http';
import { provideApprovalRequestsConfig } from '@service-soft/ngx-approval-requests/api';
import { BankConfigChanges, provideBankConfig } from '@service-soft/ngx-bank/api';
import { applicationConfig } from '@storybook/angular';
import { FakeAnswer } from 'testing/http';

import { BankBackendUtilities } from './bank-backend.utilities';
import { APPROVAL_REQUESTS_BASE_URL, BANK_URLS } from './bank.fixtures';

/**
 * Utilities for the stories of the views of the bank, which render them against the answers of the fixtures.
 */
export abstract class BankStoryUtilities {
    /**
     * Provides a backend answering like the bank, approval request, invoicing and bookkeeping routes would: from the
     * fixtures, and with the answers of the story.
     * @param answers - What else to answer, or to answer differently, like `{ 'GET /api/bank/accounts': … }`.
     * @param config - The config of the story beside the urls.
     * @returns The decorator of the story.
     */
    static provideBackend(answers: Record<string, FakeAnswer> = {}, config: BankConfigChanges = {}): ReturnType<typeof applicationConfig> {
        const backend: Record<string, FakeAnswer> = { ...BankBackendUtilities.getAnswers(), ...answers };
        return applicationConfig({
            providers: [
                provideHttpClient(),
                BankBackendUtilities.provideAnswers(backend),
                provideBankConfig({ ...BANK_URLS, ...config }),
                provideApprovalRequestsConfig({
                    baseUrl: APPROVAL_REQUESTS_BASE_URL,
                    actions: { 'bank.match': 'Match a bank transaction' }
                })
            ]
        });
    }
}