import { ButtonComponent } from '@service-soft/ui/button';
import { InputTextBadge } from '@service-soft/ui/input';
import { Meta, moduleMetadata, StoryObj } from '@storybook/angular';

import { InputStringComponent } from './input-string.component';

const meta: Meta<InputStringComponent> = {
    title: 'UI/Input string',
    component: InputStringComponent,
    decorators: [moduleMetadata({ imports: [ButtonComponent] })],
    argTypes: {
        type: { control: 'inline-radio', options: ['text', 'email', 'password', 'search', 'tel', 'url'] },
        size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
        required: { control: 'boolean' },
        disabled: { control: 'boolean' },
        readonly: { control: 'boolean' }
    },
    args: {
        type: 'text',
        size: 'md',
        required: true,
        disabled: false,
        readonly: false
    },
    render: args => ({
        props: { ...args, value: 'Jane Doe' },
        template: `
            <div class="grid max-w-80 gap-2">
                <ui-input-string
                    label="Name"
                    hint="As in your passport"
                    [type]="type"
                    [size]="size"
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

type Story = StoryObj<InputStringComponent>;

export const Playground: Story = {};

export const States: Story = {
    render: () => ({
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-string label="Empty" placeholder="Placeholder" [required]="false" />
                <ui-input-string label="Filled" value="Filled" />
                <ui-input-string label="Read only" value="Read only" readonly />
                <ui-input-string label="Disabled" value="Disabled" disabled />
            </div>
        `
    })
};

// the native validation of the browser, with the errors shown right away instead of once the user left a field.
export const Validation: Story = {
    render: () => ({
        props: {
            validateUsername: (value: string) => value === 'admin' ? 'This username is taken.' : undefined
        },
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-string label="Email" type="email" autocomplete="email" value="no email" [showValidationError]="true" />
                <ui-input-string label="Postcode" hint="5 digits" pattern="\\d{5}" value="1234" [showValidationError]="true" />
                <ui-input-string
                    label="Password"
                    type="password"
                    autocomplete="new-password"
                    [minLength]="10"
                    [showValidationError]="true"
                />
                <ui-input-string
                    label="Username"
                    value="admin"
                    [customValidation]="validateUsername"
                    [showValidationError]="true"
                />
            </div>
        `
    })
};

// a password has a button that shows it as text, in every size. The code asks phones for a number pad.
export const PasswordAndCode: Story = {
    render: () => ({
        template: `
            <div class="grid max-w-80 gap-4">
                @for (size of ['sm', 'md', 'lg']; track size) {
                    <ui-input-string label="Password" type="password" autocomplete="current-password" value="correct horse" [size]="size" />
                }
                <ui-input-string label="Password" type="password" value="correct horse" disabled />
                <ui-input-string label="Code" inputMode="numeric" autocomplete="one-time-code" pattern="\\d{6}" [maxLength]="6" />
            </div>
        `
    })
};

// a new password shows how hard it is to guess, in every strength.
export const PasswordStrength: Story = {
    render: () => ({
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-string label="New password" type="password" autocomplete="new-password" passwordStrength />
                <ui-input-string label="New password" type="password" autocomplete="new-password" value="secret" passwordStrength />
                <ui-input-string label="New password" type="password" autocomplete="new-password" value="Secret-123" passwordStrength />
                <ui-input-string label="New password" type="password" value="Correct-horse-battery-1" passwordStrength />
            </div>
        `
    })
};

// a search has an icon at its start and a button that empties it while it has a text, in every size.
export const Search: Story = {
    render: () => ({
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-string label="Search" type="search" placeholder="Search the news" [required]="false" />
                @for (size of ['sm', 'md', 'lg']; track size) {
                    <ui-input-string label="Search" type="search" value="Swimming" [required]="false" [size]="size" />
                }
                <ui-input-string label="Search" type="search" value="Read only" [required]="false" readonly />
                <ui-input-string label="Search" type="search" value="Disabled" [required]="false" disabled />
            </div>
        `
    })
};

// inputs and buttons of the same size line up in a row.
export const NextToAButton: Story = {
    render: () => ({
        template: `
            <div class="grid gap-4">
                @for (size of ['sm', 'md', 'lg']; track size) {
                    <div class="flex max-w-96 items-end gap-2">
                        <ui-input-string class="grow" label="Search" type="search" [required]="false" [size]="size" />
                        <button ui-button type="button" [size]="size">Search</button>
                    </div>
                }
            </div>
        `
    })
};
// the hint of the first input is in the tip of its info button, so all three line up; the one of the postcode is a
// format everyone needs, so it shows below it.
export const Hints: Story = {
    render: () => ({
        template: `
            <div class="grid max-w-2xl gap-4">
                <div class="grid grid-cols-3 gap-3">
                    <ui-input-string label="Name" hint="As in your passport" />
                    <ui-input-string label="Email" type="email" />
                    <ui-input-string label="Phone" type="tel" [required]="false" />
                </div>
                <div class="grid grid-cols-3 gap-3">
                    <ui-input-string label="Street" />
                    <ui-input-string label="Postcode" hint="Five digits" hintDisplay="text" />
                    <ui-input-string label="City" />
                </div>
            </div>
        `
    })
};

const SUBJECT: string = 'Call pseudonym-3f2a9c41d07e at [redacted] about the order of last week';
const SUBJECT_BADGES: InputTextBadge[] = [
    { start: SUBJECT.indexOf('pseudonym'), length: 'pseudonym-3f2a9c41d07e'.length },
    { start: SUBJECT.indexOf('[redacted]'), length: '[redacted]'.length }
];

// parts of the text shown as badges, like a pseudonym and a redacted value in the subject of a task someone may not read
// the personal data of. Deleting into one deletes all of it, and the cursor skips it. The subject is longer than the
// input, so the badges scroll with the text.
export const Badges: Story = {
    render: () => ({
        props: { value: SUBJECT, badges: SUBJECT_BADGES, name: 'pseudonym-8be01d5c3a90' },
        template: `
            <div class="grid max-w-80 gap-4">
                <ui-input-string label="Subject" [(value)]="value" [(badges)]="badges" />
                <ui-input-string label="Name" [value]="name" [badges]="[{ start: 0, length: name.length }]" />
                <ui-input-string label="Read only" [value]="value" [badges]="badges" readonly />
                <ui-input-string label="Disabled" [value]="value" [badges]="badges" disabled />
                <ui-input-string label="Search" type="search" [required]="false" [value]="value" [badges]="badges" />
                @for (size of ['sm', 'lg']; track size) {
                    <ui-input-string label="Subject" [size]="size" [value]="value" [badges]="badges" />
                }
            </div>
        `
    })
};