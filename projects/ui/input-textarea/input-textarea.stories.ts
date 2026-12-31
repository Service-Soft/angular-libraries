import { InputTextBadge } from '@service-soft/ui/input';
import { Meta, StoryObj } from '@storybook/angular';

import { InputTextareaComponent } from './input-textarea.component';

const meta: Meta<InputTextareaComponent> = {
    title: 'UI/Input textarea',
    component: InputTextareaComponent,
    argTypes: {
        size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
        rows: { control: 'number' },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
        readonly: { control: 'boolean' }
    },
    args: {
        size: 'md',
        rows: 3,
        required: true,
        disabled: false,
        readonly: false
    },
    render: args => ({
        props: { ...args, value: 'Please ring twice.' },
        template: `
            <div class="grid max-w-80 gap-2">
                <ui-input-textarea
                    label="Delivery note"
                    hint="Shown to the driver"
                    [size]="size"
                    [rows]="rows"
                    [required]="required"
                    [disabled]="disabled"
                    [readonly]="readonly"
                    [(value)]="value"
                />
                <p class="text-body-sm text-on-surface-variant">Value: {{ value }}</p>
            </div>
        `
    })
};
export default meta;

type Story = StoryObj<InputTextareaComponent>;

export const Playground: Story = {};

export const States: Story = {
    render: () => ({
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-textarea label="Empty" placeholder="Placeholder" [required]="false" />
                <ui-input-textarea label="Filled" value="A first line.\nAnd a second one." />
                <ui-input-textarea label="Read only" value="Read only" readonly />
                <ui-input-textarea label="Disabled" value="Disabled" disabled />
            </div>
        `
    })
};

// the native validation of the browser, with the errors shown right away instead of once the user left a field.
export const Validation: Story = {
    render: () => ({
        props: {
            validateNoLinks: (value: string) => value.includes('http') ? 'Links can\'t be sent.' : undefined
        },
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-textarea label="Message" [showValidationError]="true" />
                <ui-input-textarea
                    label="Review"
                    hint="At least 20 characters"
                    value="Great."
                    [minLength]="20"
                    [showValidationError]="true"
                />
                <ui-input-textarea
                    label="Comment"
                    value="See http://example.com"
                    [customValidation]="validateNoLinks"
                    [showValidationError]="true"
                />
            </div>
        `
    })
};

export const Sizes: Story = {
    render: () => ({
        template: `
            <div class="grid max-w-80 gap-4">
                @for (size of ['sm', 'md', 'lg']; track size) {
                    <ui-input-textarea label="Note" [required]="false" [size]="size" [rows]="2" />
                }
            </div>
        `
    })
};

const NOTE: string = 'Called pseudonym-3f2a9c41d07e about the delivery to [redacted]. '
    + 'They asked to ring twice, and to leave the parcel with pseudonym-8be01d5c3a90 next door if nobody opens. '
    + 'Their phone is [redacted], their email [redacted].\nCall again on Monday.';

/**
 * Finds the badges of the parts of a text, each where it first occurs from the end of the one before.
 * @param text - The text.
 * @param parts - The parts.
 * @returns The badges.
 */
// what a value someone may not read shows as.
const REDACTED: string = '[redacted]';

function findBadges(text: string, parts: string[]): InputTextBadge[] {
    let from: number = 0;
    return parts.map(part => {
        const start: number = text.indexOf(part, from);
        from = start + part.length;
        return { start, length: part.length };
    });
}

const NOTE_BADGES: InputTextBadge[] = findBadges(
    NOTE,
    ['pseudonym-3f2a9c41d07e', REDACTED, 'pseudonym-8be01d5c3a90', REDACTED, REDACTED]
);

// parts of the text shown as badges, like the pseudonyms and the redacted values of a note someone may not read the
// personal data of. Deleting into one deletes all of it, and the cursor skips it. The note is longer than the textarea,
// so the badges scroll with the text.
export const Badges: Story = {
    render: () => ({
        props: { value: NOTE, badges: NOTE_BADGES },
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-textarea label="Note" [(value)]="value" [(badges)]="badges" />
                <ui-input-textarea label="Read only" [value]="value" [badges]="badges" readonly />
                <ui-input-textarea label="Disabled" [value]="value" [badges]="badges" [rows]="2" disabled />
                @for (size of ['sm', 'lg']; track size) {
                    <ui-input-textarea label="Note" [size]="size" [rows]="2" [value]="value" [badges]="badges" />
                }
            </div>
        `
    })
};