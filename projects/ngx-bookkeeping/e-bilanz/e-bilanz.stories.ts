import { LOCALE_ID } from '@angular/core';
import { Meta, StoryObj } from '@storybook/angular';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { EBilanzComponent } from './e-bilanz.component';

// previews the E-Bilanz not prepared yet with the balance sheet that is the tax balance sheet as well.
async function preview(canvasElement: HTMLElement): Promise<void> {
    const preparation: HTMLElement = await BookkeepingStoryUtilities.waitForElement(canvasElement, 'ngx-e-bilanz-preparation');
    (await BookkeepingStoryUtilities.waitForElement<HTMLElement>(preparation, '[role="combobox"]')).click();
    (await BookkeepingStoryUtilities.waitForElement<HTMLElement>(document, '[role="option"]')).click();
    await new Promise(resolve => setTimeout(resolve, 50));
    (await BookkeepingStoryUtilities.waitForElement<HTMLButtonElement>(preparation, 'button', 'Preview')).click();
    await BookkeepingStoryUtilities.waitForElement(canvasElement, 'ngx-e-bilanz-findings');
}

// opens a tab of the E-Bilanz by its label.
async function openTab(canvasElement: HTMLElement, label: string): Promise<void> {
    (await BookkeepingStoryUtilities.waitForElement<HTMLElement>(canvasElement, '[role="tab"]', label)).click();
    await new Promise(resolve => setTimeout(resolve, 50));
}

const meta: Meta<EBilanzComponent> = {
    title: 'Bookkeeping/E-Bilanz',
    component: EBilanzComponent,
    render: () => ({ template: '<ngx-e-bilanz class="max-w-5xl" canPrepare canTransmit canManage />' })
};
export default meta;

type Story = StoryObj<EBilanzComponent>;

// prepared, but the app can't send it: the test is disabled with plain words on how to file it by hand instead, and
// the last step still downloads it and marks it as filed.
export const NoTransmitter: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'prepared', transmitter: 'missing' })],
    play: async ({ canvasElement }) => {
        const step: HTMLElement = await BookkeepingStoryUtilities.waitForElement(canvasElement, 'ui-stepper ui-form:not([hidden])');
        (await BookkeepingStoryUtilities.waitForElement<HTMLButtonElement>(step, 'button', 'Next')).click();
        await BookkeepingStoryUtilities.waitForElement(canvasElement, 'ui-stepper li[aria-current="step"]', '3 Test');
    }
};

// prepared with a transmitter: it opens at the review, and is sent for real once a test of the same content was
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

// the preview of an E-Bilanz not prepared yet: the account without a position, the balance sheet that doesn't
// balance, and the figures of the statement of changes in fixed assets the books don't hold.
export const Findings: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend()],
    play: async ({ canvasElement }) => {
        await preview(canvasElement);
    }
};

// the books changed since the preparation: back at preparing it, with why.
export const BooksChanged: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'tested', transmitter: 'configured', booksChanged: true })]
};

// a user who only reads: no buttons that prepare, file or change anything, and no tabs of the mappings and the
// certificate.
export const ReadOnly: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'tested', transmitter: 'configured' })],
    render: () => ({ template: '<ngx-e-bilanz class="max-w-5xl" />' })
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
        await openTab(canvasElement, 'Records');
    }
};

// the account a preview says needs a position, and the form that maps it.
export const AccountMappings: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend()],
    play: async ({ canvasElement }) => {
        await preview(canvasElement);
        await openTab(canvasElement, 'Account mappings');
    }
};

// no certificate is uploaded yet, which sending needs.
export const Certificate: Story = {
    decorators: [BookkeepingStoryUtilities.provideEBilanzBackend({ stage: 'prepared', transmitter: 'no-certificate' })],
    play: async ({ canvasElement }) => {
        await openTab(canvasElement, 'ELSTER certificate');
    }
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
        const transmission: HTMLElement = await BookkeepingStoryUtilities.waitForElement(canvasElement, 'ngx-e-bilanz-transmission');
        (await BookkeepingStoryUtilities.waitForElement<HTMLButtonElement>(transmission, 'button', 'ELSTER did not receive it')).click();
        await BookkeepingStoryUtilities.waitForElement(document, 'dialog[open]');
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
        await BookkeepingStoryUtilities.waitForElement(canvasElement, 'ngx-e-bilanz-transmission [role="alert"]');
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
        await BookkeepingStoryUtilities.waitForElement(canvasElement, 'div[tabindex="-1"] > [role="alert"]');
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
        await openTab(canvasElement, 'Records');
    }
};