import { afterNextRender, Component, ElementRef, inject, input, InputSignal, signal, WritableSignal } from '@angular/core';
import { faPlus } from '@fortawesome/free-solid-svg-icons/faPlus';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { IconComponent } from '@service-soft/ui/icon';
import { LinkComponent } from '@service-soft/ui/link';
import { Meta, StoryObj } from '@storybook/angular';

import { BoardColumn } from './board-column.model';
import { BoardMove } from './board-move.model';
import { BoardComponent } from './board.component';

/**
 * A deal of the sales pipeline of the stories.
 */
type Deal = {
    /**
     * Its id.
     */
    id: string,
    /**
     * Whom it is with.
     */
    customer: string,
    /**
     * What it is worth.
     */
    value: string
};

// a sales pipeline rather than tasks, as the board knows nothing about what its cards are.
const COLUMNS: BoardColumn<Deal>[] = [
    {
        key: 'lead',
        label: 'Lead',
        items: [
            { id: 'd1', customer: 'Example Ltd.', value: '€4,800' },
            { id: 'd2', customer: 'Sample Corp', value: '€1,200' }
        ]
    },
    { key: 'offer', label: 'Offer sent', items: [{ id: 'd3', customer: 'Miller & Sons', value: '€12,000' }] },
    { key: 'won', label: 'Won', items: [] }
];

// a component with state, which the template of a story doesn't have.
@Component({
    selector: 'ui-pipeline',
    template: `
        <ui-board
            label="Sales pipeline"
            [movable]="movable()"
            [card]="card"
            [columnHeader]="withActions() ? header : undefined"
            [columnFooter]="withActions() ? footer : undefined"
            [itemKey]="getKey"
            [itemLabel]="getCustomer"
            [(columns)]="columns"
            (move)="moved($event)"
        />
        <ng-template #card let-deal>
            <div class="grid justify-items-start gap-1">
                <a ui-link href="#{{ deal.id }}" class="text-body wrap-break-word">{{ deal.customer }}</a>
                <ui-badge size="sm" variant="tinted">{{ deal.value }}</ui-badge>
            </div>
        </ng-template>
        <ng-template #header let-column><span class="text-label text-on-surface-variant">{{ column.items.length }}</span></ng-template>
        <ng-template #footer let-column>
            <button ui-button type="button" variant="text" size="sm"><ui-icon [icon]="faPlus" /> Add a deal</button>
        </ng-template>
        <p class="mt-4 text-body-sm text-on-surface-variant">{{ last() }}</p>
    `,
    imports: [BadgeComponent, BoardComponent, ButtonComponent, IconComponent, LinkComponent]
})
class PipelineComponent {
    private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    readonly faPlus: typeof faPlus = faPlus;
    readonly movable: InputSignal<boolean> = input(true);
    readonly withActions: InputSignal<boolean> = input(false);
    // shows the story with the menu of the first card open.
    readonly openOnRender: InputSignal<boolean> = input(false);
    readonly columns: WritableSignal<BoardColumn<Deal>[]> = signal(COLUMNS);
    readonly last: WritableSignal<string> = signal('');
    readonly getKey: (deal: Deal) => string = deal => deal.id;
    readonly getCustomer: (deal: Deal) => string = deal => deal.customer;

    constructor() {
        afterNextRender(() => {
            if (this.openOnRender()) {
                this.element.querySelector<HTMLButtonElement>('button[aria-label^="Move"]')?.click();
            }
        });
    }

    moved(move: BoardMove<Deal>): void {
        this.last.set(`Moved ${move.item.customer} from ${move.from} to ${move.to}.`);
    }
}

const meta: Meta<PipelineComponent> = {
    title: 'UI/Board',
    component: PipelineComponent
};
export default meta;

type Story = StoryObj<PipelineComponent>;

export const Default: Story = {};

export const WithColumnActions: Story = {
    args: { withActions: true }
};

export const MenuOpen: Story = {
    args: { openOnRender: true }
};

export const NotMovable: Story = {
    args: { movable: false }
};
