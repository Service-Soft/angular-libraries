import { Meta, StoryObj } from '@storybook/angular';
import { FakeAnswer } from 'testing/http';
import { FixedAssetDetailsModel, PaginationResult } from 'zibri-contract';

import { BookkeepingStoryUtilities } from '../fixtures/bookkeeping-story.utilities';
import { ACCOUNTS, DESK_ASSET, FIXED_ASSET_IDS, FIXED_ASSET_PAGE, LAPTOP_ASSET, LAPTOP_SCHEDULE, LAPTOP_VALUE_CHANGES, OFFICE_EQUIPMENT, OFFICE_EQUIPMENT_ENTRIES, PAINTING_ASSET } from '../fixtures/bookkeeping.fixtures';
import { FixedAssetsComponent } from './fixed-assets.component';

const FIXED_ASSETS: string = 'GET fixed-assets';

const meta: Meta<FixedAssetsComponent> = {
    title: 'Bookkeeping/Fixed assets',
    component: FixedAssetsComponent,
    render: args => ({ props: args, template: '<ngx-fixed-assets class="max-w-4xl" [canManage]="canManage" />' }),
    args: { canManage: true }
};
export default meta;

type Story = StoryObj<FixedAssetsComponent>;

const DISPOSED_LAPTOP: FixedAssetDetailsModel = { ...LAPTOP_ASSET, disposalDate: new Date('2026-12-01T00:00:00.000Z'), bookValue: '0' };

// the account of the office equipment beside the accounts of the books, and what each asset opens.
const ASSETS: Record<string, FakeAnswer> = {
    'GET accounts': BookkeepingStoryUtilities.getAnswer([OFFICE_EQUIPMENT, ...ACCOUNTS]),
    [FIXED_ASSETS]: BookkeepingStoryUtilities.getAnswer(FIXED_ASSET_PAGE),
    [`GET fixed-assets/${FIXED_ASSET_IDS.laptop}`]: BookkeepingStoryUtilities.getAnswer(LAPTOP_ASSET),
    [`GET fixed-assets/${FIXED_ASSET_IDS.desk}`]: BookkeepingStoryUtilities.getAnswer(DESK_ASSET),
    [`GET fixed-assets/${FIXED_ASSET_IDS.laptop}/schedule`]: BookkeepingStoryUtilities.getAnswer(LAPTOP_SCHEDULE),
    [`GET fixed-assets/${FIXED_ASSET_IDS.laptop}/value-changes`]: BookkeepingStoryUtilities.getAnswer(LAPTOP_VALUE_CHANGES),
    [`GET fixed-assets/${FIXED_ASSET_IDS.desk}/value-changes`]: BookkeepingStoryUtilities.getAnswer([]),
    'GET entries': BookkeepingStoryUtilities.getAnswer({
        items: OFFICE_EQUIPMENT_ENTRIES,
        totalAmount: OFFICE_EQUIPMENT_ENTRIES.length,
        debit: '80',
        credit: '140.46'
    }),
    [`GET fixed-assets/${FIXED_ASSET_IDS.desk}/schedule`]: BookkeepingStoryUtilities.getAnswer(LAPTOP_SCHEDULE.slice(0, 1))
};

// an asset in use is corrected, written down or disposed of, one shows its schedule, and a new one is recorded in the dialog.
export const Default: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            ...ASSETS,
            'POST fixed-assets': BookkeepingStoryUtilities.getAnswer(LAPTOP_ASSET),
            [`POST fixed-assets/${FIXED_ASSET_IDS.laptop}/correction`]: BookkeepingStoryUtilities.getAnswer(LAPTOP_ASSET),
            [`POST fixed-assets/${FIXED_ASSET_IDS.laptop}/disposal`]: BookkeepingStoryUtilities.getAnswer(DISPOSED_LAPTOP),
            [`POST fixed-assets/${FIXED_ASSET_IDS.desk}/disposal/cancellation`]: BookkeepingStoryUtilities.getAnswer(LAPTOP_ASSET),
            [`POST fixed-assets/${FIXED_ASSET_IDS.laptop}/value-changes`]: BookkeepingStoryUtilities.getAnswer(LAPTOP_ASSET)
        })
    ]
};

// without the permission to manage fixed assets, they and their schedules are only read.
export const ReadOnly: Story = {
    args: { canManage: false },
    decorators: [BookkeepingStoryUtilities.provideBackend(ASSETS)]
};

const PAGE_WITH_PAINTING: PaginationResult<FixedAssetDetailsModel> = { items: [PAINTING_ASSET, ...FIXED_ASSET_PAGE.items], totalAmount: 3 };

// an asset that doesn't wear out has no useful life and no schedule.
export const WithoutUsefulLife: Story = {
    decorators: [
        BookkeepingStoryUtilities.provideBackend({
            ...ASSETS,
            [FIXED_ASSETS]: BookkeepingStoryUtilities.getAnswer(PAGE_WITH_PAINTING),
            [`GET fixed-assets/${FIXED_ASSET_IDS.painting}`]: BookkeepingStoryUtilities.getAnswer(PAINTING_ASSET),
            [`GET fixed-assets/${FIXED_ASSET_IDS.painting}/value-changes`]: BookkeepingStoryUtilities.getAnswer([]),
            [`POST fixed-assets/${FIXED_ASSET_IDS.painting}/correction`]: BookkeepingStoryUtilities.getAnswer(PAINTING_ASSET),
            'POST fixed-assets': BookkeepingStoryUtilities.getAnswer(PAINTING_ASSET)
        })
    ]
};

const PAGE_OF_MANY:PaginationResult<FixedAssetDetailsModel> = { ...FIXED_ASSET_PAGE, totalAmount: 48 };

export const Pages: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ ...ASSETS, [FIXED_ASSETS]: BookkeepingStoryUtilities.getAnswer(PAGE_OF_MANY) })]
};

const EMPTY_PAGE: PaginationResult<FixedAssetDetailsModel> = { items: [], totalAmount: 0 };

export const NoFixedAssets: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [FIXED_ASSETS]: BookkeepingStoryUtilities.getAnswer(EMPTY_PAGE) })]
};

export const LoadingFailed: Story = {
    decorators: [BookkeepingStoryUtilities.provideBackend({ [FIXED_ASSETS]: { status: 503 } })]
};