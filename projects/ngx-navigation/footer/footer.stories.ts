import { provideRouter, withHashLocation } from '@angular/router';
import { faCamera } from '@fortawesome/free-solid-svg-icons/faCamera';
import { NavImageComponent } from '@service-soft/ngx-navigation/nav-image';
import { NavLinkComponent } from '@service-soft/ngx-navigation/nav-link';
import { NavTextComponent } from '@service-soft/ngx-navigation/nav-text';
import { FooterRow } from '@service-soft/ngx-navigation/navigation';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';

import { FooterComponent } from './footer.component';

const ROWS: FooterRow[] = [
    {
        elements: [
            { type: 'image', url: '/logo.svg', alt: '', width: 32, height: 32 },
            { type: 'text', text: '© 2026 Shop' },
            { type: 'link', name: 'Imprint', route: 'imprint', position: 'end' },
            { type: 'link', name: 'Privacy', route: 'privacy', position: 'end' }
        ]
    },
    { elements: [{ type: 'link', name: 'Status of the services', url: 'https://status.example.com', openInNewTab: true, position: 'center' }] }
];

const meta: Meta<FooterComponent> = {
    title: 'Navigation/Footer',
    component: FooterComponent,
    // the hash keeps the router off the path of the iframe storybook renders in.
    decorators: [applicationConfig({ providers: [provideRouter([], withHashLocation())] })]
};
export default meta;

type Story = StoryObj<FooterComponent>;

export const Default: Story = {
    args: { rows: ROWS, components: { image: NavImageComponent, text: NavTextComponent, link: NavLinkComponent } }
};

// columns of the same width, like the business, its opening hours and its contact, above a line and a row of groups
// with the copyright and the legal links. Narrower, the columns go below each other.
export const Columns: Story = {
    args: {
        rows: [
            {
                layout: 'columns',
                elements: [
                    { type: 'text', text: 'Shop – everything for your garden, since 1998.' },
                    { type: 'text', text: 'Mon – Fri 9:00 – 18:00, Sat 9:00 – 14:00', position: 'center' },
                    { type: 'text', text: 'Garden Street 1, 12345 Example Town', position: 'end' }
                ]
            },
            {
                divider: true,
                elements: [
                    { type: 'text', text: '© 2026 Shop' },
                    { type: 'link', name: 'Imprint', route: 'imprint', position: 'end' },
                    { type: 'link', name: 'Privacy', route: 'privacy', position: 'end' }
                ]
            }
        ],
        components: { text: NavTextComponent, link: NavLinkComponent }
    }
};

// a dark footer in both modes, whose rows take the colors of dark mode, with a link that shows only its icon.
export const Inverse: Story = {
    args: {
        color: 'inverse',
        rows: [
            {
                elements: [
                    { type: 'text', text: '© 2026 Garden shop' },
                    { type: 'link', name: 'Photos of the shop', url: 'https://example.com/photos', icon: faCamera, hideText: 'always', position: 'center' },
                    { type: 'link', name: 'Imprint', route: 'imprint', position: 'end' },
                    { type: 'link', name: 'Privacy', route: 'privacy', position: 'end' }
                ]
            }
        ],
        components: { text: NavTextComponent, link: NavLinkComponent }
    }
};