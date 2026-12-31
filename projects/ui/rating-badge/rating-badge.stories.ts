import { Meta, StoryObj } from '@storybook/angular';

import { RatingBadgeComponent } from './rating-badge.component';

// a logo without a request, like one of another review site
const OTHER_LOGO: string = `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="5" fill="#00b67a"/>'
    + '<path d="M12 4l2.2 5.3 5.8.4-4.4 3.8 1.4 5.6L12 16l-5 3.1 1.4-5.6L4 9.7l5.8-.4z" fill="#ffffff"/></svg>'
)}`;

const meta: Meta<RatingBadgeComponent> = {
    title: 'UI/Rating badge',
    component: RatingBadgeComponent,
    render: args => ({
        props: args,
        template: '<a ui-rating-badge href="https://example.com/reviews" target="_blank" [value]="value" [max]="max"></a>'
    }),
    argTypes: {
        value: { control: { type: 'range', min: 0, max: 5, step: 0.1 } }
    },
    args: {
        value: 4.4,
        max: 5
    }
};
export default meta;

type Story = StoryObj<RatingBadgeComponent>;

// the logo of Google by default.
export const Default: Story = {};

export const OtherLogo: Story = {
    render: () => ({
        props: { logo: { src: OTHER_LOGO, alt: 'Example Reviews' } },
        template: '<a ui-rating-badge href="https://example.com/reviews" [value]="4.8" [logo]="logo"></a>'
    })
};

// raised on the surface, so it stands out on a colored header or a picture as well.
export const OnColor: Story = {
    render: () => ({
        template: `
            <div class="flex flex-col items-start gap-4 bg-primary p-8">
                <h1 class="font-heading text-display text-on-primary">SG Example</h1>
                <a ui-rating-badge href="https://example.com/reviews" target="_blank" [value]="4.4"></a>
            </div>
        `
    })
};

// the number of reviews next to the rating.
export const WithCount: Story = {
    render: () => ({
        template: '<a ui-rating-badge href="https://example.com/reviews" target="_blank" [value]="4.4" [count]="128"></a>'
    })
};

// compact, the pill and the card: the number of reviews below the stars, without the value, narrow enough for two next
// to each other on a phone.
export const Compact: Story = {
    render: () => ({
        props: { logo: { src: OTHER_LOGO, alt: 'Example Reviews' } },
        template: `
            <div class="flex flex-col items-start gap-4">
                <div class="flex flex-wrap items-center gap-2">
                    <a ui-rating-badge href="https://example.com/reviews" target="_blank" compact [value]="4.4" [count]="40"></a>
                    <a ui-rating-badge href="https://example.com/reviews" target="_blank" compact [value]="5" [count]="1" [logo]="logo"></a>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <a ui-rating-badge href="https://example.com/reviews" target="_blank" variant="card" compact [value]="4.4" [count]="40"></a>
                    <a ui-rating-badge href="https://example.com/reviews" target="_blank" variant="card" compact [value]="5" [count]="1" [logo]="logo"></a>
                </div>
            </div>
        `
    })
};

// the value large next to the stars, for a rating that is worth showing off, like at the top of a page.
export const Card: Story = {
    render: () => ({
        template: `
            <div class="flex flex-wrap items-center gap-4">
                <a ui-rating-badge href="https://example.com/reviews" target="_blank" variant="card" [value]="4.9" [count]="40"></a>
                <a ui-rating-badge href="https://example.com/reviews" target="_blank" variant="card" [value]="5" [count]="1"></a>
            </div>
        `
    })
};
// compact cards on a phone, two next to each other, and cards with the value large from md on. Resize the canvas to
// switch between them.
export const CompactOnAPhone: Story = {
    render: () => ({
        props: { compact: { default: true, md: false } },
        template: `
            <div class="flex flex-wrap items-center gap-2 md:gap-4">
                <a ui-rating-badge href="https://example.com/reviews" target="_blank" variant="card" [compact]="compact" [value]="4.9" [count]="40"></a>
                <a ui-rating-badge href="https://example.com/reviews" target="_blank" variant="card" [compact]="compact" [value]="5" [count]="1"></a>
            </div>
        `
    })
};