import { Meta, StoryObj } from '@storybook/angular';

import { MarkdownComponent } from './markdown.component';

const meta: Meta<MarkdownComponent> = {
    title: 'UI/Markdown',
    component: MarkdownComponent,
    render: args => ({ props: args, template: '<ui-markdown class="max-w-prose" [markdown]="markdown" />' })
};
export default meta;

type Story = StoryObj<MarkdownComponent>;

export const Default: Story = {
    args: {
        markdown: [
            '## Relaunch of the website',
            '',
            'The new site goes live **before the trade fair**. Until then:',
            '',
            '1. Write the texts of the *services* pages',
            '2. Replace the photos of the team',
            '3. Check the [privacy policy](https://example.com/privacy)',
            '',
            '> The fair starts on March 3.',
            '',
            'Deploy with `npm run deploy`:',
            '',
            '```',
            'npm run build',
            'npm run deploy',
            '```',
            '',
            '| Page | Owner |',
            '|---|---|',
            '| Home | Jane |',
            '| Services | John |'
        ].join('\n')
    }
};

export const Comment: Story = {
    args: {
        markdown: 'Looks good to me.\nThe photos are in the shared folder: https://example.com/photos'
    }
};

export const HtmlInTheText: Story = {
    args: {
        markdown: 'Html shows as it is typed: <b>not bold</b>, and <script>alert("no script")</script> runs nothing.'
    }
};
