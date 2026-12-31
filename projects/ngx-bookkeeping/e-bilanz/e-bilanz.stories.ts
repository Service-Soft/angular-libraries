import { LOCALE_ID } from '@angular/core';
import { Meta, StoryObj } from '@storybook/angular';
import { DomTestingUtilities } from 'testing/dom';
import { EBilanzAccountingStandard } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { FISCAL_YEAR_IDS } from '../fixtures/bookkeeping.fixtures';
import { EBilanzComponent } from './e-bilanz.component';

// goes on from the details to the review of their preview, which loads by itself.
async function review(canvasElement: HTMLElement): Promise<void> {
    const step: HTMLElement = await DomTestingUtilities.waitForElement(canvasElement, 'ui-stepper ui-form:not([hidden])');
    await DomTestingUtilities.waitForElement(canvasElement, 'ngx-e-bilanz-findings');
    (await DomTestingUtilities.waitForElement<HTMLButtonElement>(step, 'button', 'Next')).click();
    await DomTestingUtilities.waitForElement(canvasElement, 'ui-stepper li[aria-current="step"]', '2 Review');
}

// scrolls to the records below the steps.
async function showRecords(canvasElement: HTMLElement): Promise<void> {
    (await DomTestingUtilities.waitForElement(canvasElement, 'ngx-e-bilanz-filings')).scrollIntoView();
}

const meta: Meta<EBilanzComponent> = {
    title: 'Bookkeeping/E-Bilanz',
    component: EBilanzComponent,
    render: () => ({
        template: `<ngx-e-bilanz class="max-w-5xl" closedFiscalYearId="${FISCAL_YEAR_IDS.year2025}" canPrepare canTransmit canManage />`
    })
};
export default meta;

type Story = StoryObj<EBilanzComponent>;

// not prepared: the details, with the Einheitsbilanz the api proposes, as no earlier E-Bilanz was filed.
export const NotPrepared: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend()]
};

// money in transit mapped to a position of its own already, so the details show it in the table of the mappings.
export const AccountMapped: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ transitMapped: true })]
};

// the balance sheet the api proposes, as filed for an earlier fiscal year, which the hint names.
export const ProposedFromEarlierYear: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideEBilanzBackend({
            accountingStandardProposal: { accountingStandard: EBilanzAccountingStandard.TAX, fiscalYearId: FISCAL_YEAR_IDS.year2026 }
        })
    ]
};

// books whose tax balance sheet states them otherwise, like pension provisions: the select offers only the commercial
// balance sheet with its reconciliation the api proposes, whose hint says why.
export const ProposedCommercial: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideEBilanzBackend({
            // eslint-disable-next-line unicorn/no-null -- the api answers null for a proposal no earlier filing states
            accountingStandardProposal: { accountingStandard: EBilanzAccountingStandard.COMMERCIAL, fiscalYearId: null }
        })
    ]
};

// the review of the commercial balance sheet: its statement of changes in fixed assets with the tax balance sheet
// values, beside the values of the commercial balance sheet and the reconciliation values.
export const CommercialFixedAssets: Story = {
    decorators: ProposedCommercial.decorators,
    play: async ({ canvasElement }) => {
        await review(canvasElement);
        for (const tab of ['Statement of changes in fixed assets', 'Tax balance sheet values']) {
            (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, '[role="tab"]', tab)).click();
        }
    }
};

// an api before zibri 3.5, which proposes no balance sheet: the select starts empty, and nothing is previewed until the
// user chose one.
export const WithoutProposal: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideEBilanzBackend({
            // eslint-disable-next-line unicorn/no-null -- the api answers null for a value it has none of
            accountingStandardProposal: null
        })
    ]
};

// prepared, but the app can't send it: the test is disabled with plain words on how to file it by hand instead, and
// the last step still downloads it and marks it as filed.
export const NoTransmitter: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'prepared', transmitter: 'missing' })]
};

// prepared with a transmitter: it opens at the last step, and is sent for real once a test of the same content was
// accepted.
export const BeforeTest: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'prepared', transmitter: 'configured' })]
};

// the test was accepted: it opens at the last step, where it is sent for real or filed by hand.
export const AfterAcceptedTest: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'tested', transmitter: 'configured' })]
};

// sent and accepted: every step is done, with how it was filed, and nothing is sent again.
export const Filed: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'transmitted', transmitter: 'configured' })]
};

// the review of an E-Bilanz not prepared yet: the account without a position, the balance sheet that doesn't
// balance, and the figures of the statement of changes in fixed assets the books don't hold, in red up the positions.
// The account mappings show below the details.
export const Findings: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend()],
    play: async ({ canvasElement }) => {
        await review(canvasElement);
    }
};

// the books changed since the preparation: back at the review, with why.
export const BooksChanged: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'tested', transmitter: 'configured', booksChanged: true })]
};

// a user who only reads: no buttons that prepare, file or change anything, and neither the mappings nor the
// certificate.
export const ReadOnly: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'tested', transmitter: 'configured' })],
    render: () => ({ template: `<ngx-e-bilanz class="max-w-5xl" closedFiscalYearId="${FISCAL_YEAR_IDS.year2025}" />` })
};

// amounts and days in the format of the language of the app. The texts are German once the app merged the
// translations of the package.
export const German: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideEBilanzBackend(
            { stage: 'tested', transmitter: 'configured' },
            {},
            [{ provide: LOCALE_ID, useValue: 'de' }]
        )
    ]
};

// the records of an E-Bilanz sent for real: its preparation, its test and its transmission with the protocol.
export const Records: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'transmitted', transmitter: 'configured' })],
    play: async ({ canvasElement }) => {
        await showRecords(canvasElement);
    }
};

// no certificate is uploaded yet, which sending needs: it shows below the last step.
export const Certificate: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'prepared', transmitter: 'no-certificate' })]
};

// being sent in the background, which takes long here: it says so, and every button that sends waits.
export const Sending: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideEBilanzBackend({
            stage: 'sending',
            transmitter: 'configured',
            transmissionDurationInMs: 60 * 60 * 1000
        })
    ]
};

// being sent when it opened: it loads again until the result is there, after a few seconds.
export const SendingEnds: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'sending', transmitter: 'configured' })]
};

// the transmitter didn't answer in time, so it may have reached the tax administration: check ELSTER first, then mark
// it as filed by hand or say that ELSTER didn't receive it. Until then, it isn't sent again.
export const UnknownResult: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'unknown', transmitter: 'configured' })]
};

// the question before saying that ELSTER didn't receive it, and what that means.
export const ConfirmNotReceived: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'unknown', transmitter: 'configured' })],
    play: async ({ canvasElement }) => {
        const transmission: HTMLElement = await DomTestingUtilities.waitForElement(canvasElement, 'ngx-e-bilanz-transmission');
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(transmission, 'button', 'ELSTER did not receive it')).click();
        await DomTestingUtilities.waitForElement(document, 'dialog[open]');
    }
};

// failed while it may have been sent, with what failed: the same warning as for a result that is not known.
export const FailedMayHaveBeenSent: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideEBilanzBackend({
            stage: 'sending',
            transmitter: 'configured',
            transmissionOutcome: 'failed',
            transmissionDurationInMs: 500
        })
    ],
    play: async ({ canvasElement }) => {
        await DomTestingUtilities.waitForElement(canvasElement, 'ngx-e-bilanz-transmission [role="alert"]');
    }
};

// failed before anything was sent, with what failed: it can be sent again.
export const FailedNotSent: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideEBilanzBackend({
            stage: 'sending',
            transmitter: 'configured',
            transmissionOutcome: 'not-sent',
            transmissionDurationInMs: 500
        })
    ],
    play: async ({ canvasElement }) => {
        await DomTestingUtilities.waitForElement(canvasElement, 'div[tabindex="-1"] > [role="alert"]');
    }
};

// filed, and the books changed since, like after reopening the fiscal year: it is prepared again as a correction,
// which says what it corrects.
export const Correction: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'transmitted', transmitter: 'configured', booksChanged: true })]
};

// the records of a correction, which name the filing they correct.
export const CorrectionRecords: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'correcting', transmitter: 'configured' })],
    play: async ({ canvasElement }) => {
        await showRecords(canvasElement);
    }
};
// no version of the taxonomy covers the fiscal year, like one long before the books were kept here: it is only marked
// as filed elsewhere, and its steps show once it is.
export const WithoutTaxonomy: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ withoutTaxonomy: true }, { apiRecordsFiledElsewhere: true })]
};