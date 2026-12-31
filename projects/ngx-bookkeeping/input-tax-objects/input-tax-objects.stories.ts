import { Meta, StoryObj } from '@storybook/angular';
import { FakeAnswer } from 'testing/http';
import { InputTaxObjectDetailsModel } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { INPUT_TAX_OBJECTS, SERVERS_INPUT_TAX, VAT_SETTINGS } from '../fixtures/bookkeeping.fixtures';
import { InputTaxObjectsComponent } from './input-tax-objects.component';

const LIST: string = 'GET input-tax-objects';

const meta: Meta<InputTaxObjectsComponent> = {
    title: 'Bookkeeping/Input tax to correct',
    component: InputTaxObjectsComponent,
    render: args => ({ props: args, template: '<ngx-input-tax-objects class="max-w-4xl" [canManage]="canManage" />' }),
    args: { canManage: true }
};
export default meta;

type Story = StoryObj<InputTaxObjectsComponent>;

// the list only shows in books with a VAT method.
const VAT_BOOKS: Record<string, FakeAnswer> = { 'GET settings': BookkeepingStoryUtilities.getAnswer(VAT_SETTINGS) };

const OBJECTS: Record<string, FakeAnswer> = {
    ...VAT_BOOKS,
    [LIST]: BookkeepingStoryUtilities.getAnswer(INPUT_TAX_OBJECTS),
    'POST input-tax-objects': BookkeepingStoryUtilities.getAnswer(SERVERS_INPUT_TAX),
    ...Object.fromEntries(INPUT_TAX_OBJECTS.flatMap(object => [
        [`PUT input-tax-objects/${object.id}`, BookkeepingStoryUtilities.getAnswer(object)],
        [`DELETE input-tax-objects/${object.id}`, { status: 204 }]
    ]))
};

// a machine used for longer, goods that are still there and a van that was sold. The fake backend answers the same list
// again after a change, unlike the api.
export const Default: Story = { decorators: [BookkeepingStoryUtilities.provideBackend(OBJECTS)] };

export const ReadOnly: Story = { args: { canManage: false }, decorators: [BookkeepingStoryUtilities.provideBackend(OBJECTS)] };

const MANY_OBJECTS: InputTaxObjectDetailsModel[] = Array.from({ length: 48 }, (_, index) => ({
    ...SERVERS_INPUT_TAX,
    id: `a1000001-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    name: `Servers of batch ${index + 1}`
}));

export const Pages: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ ...VAT_BOOKS, [LIST]: BookkeepingStoryUtilities.getAnswer(MANY_OBJECTS) })]
};

export const Empty: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ ...VAT_BOOKS, [LIST]: BookkeepingStoryUtilities.getAnswer([]) })]
};

export const LoadingFailed: Story = { decorators: [BookkeepingStoryUtilities.provideBackend({ ...VAT_BOOKS, [LIST]: { status: 503 } })] };
