import { faPen } from '@fortawesome/free-solid-svg-icons/faPen';
import { faShareNodes } from '@fortawesome/free-solid-svg-icons/faShareNodes';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons/faTrashCan';
import { ButtonComponent } from '@service-soft/ui/button';
import { IconComponent } from '@service-soft/ui/icon';
import { Meta, StoryObj } from '@storybook/angular';

import { TooltipDirective } from './tooltip.directive';

// icon-only buttons, which show their aria-label, and a link of its own with the directive, which shows the text its
// aria-labelledby names. Padded, so a tooltip above the first row fits into the frame.
const meta: Meta<TooltipDirective> = {
    title: 'UI/Tooltip',
    component: TooltipDirective,
    render: () => ({
        props: { faPen, faShareNodes, faTrashCan },
        template: `
            <div class="flex items-center gap-2 p-12">
                <button ui-button type="button" variant="text" iconOnly aria-label="Edit the draft"><ui-icon [icon]="faPen" /></button>
                <button ui-button type="button" variant="text" color="error" iconOnly aria-label="Delete the draft">
                    <ui-icon [icon]="faTrashCan" />
                </button>
                <span id="share-name" hidden>Share the link to the draft</span>
                <a href="#share" class="rounded-link p-1 text-primary" uiTooltip aria-labelledby="share-name">
                    <ui-icon [icon]="faShareNodes" />
                </a>
            </div>
        `,
        moduleMetadata: { imports: [ButtonComponent, IconComponent, TooltipDirective] }
    })
};
export default meta;

type Story = StoryObj<TooltipDirective>;

export const Default: Story = {};

// the pointer rests on the first button, which shows its tooltip after a moment.
export const Hovered: Story = {
    play: async ({ canvasElement }) => {
        canvasElement.querySelector('button')?.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
        await new Promise(resolve => setTimeout(resolve, 500));
    }
};

// the keyboard focuses the link, which shows its tooltip right away.
export const Focused: Story = {
    play: ({ canvasElement }) => {
        canvasElement.querySelector<HTMLAnchorElement>('a')?.focus();
    }
};