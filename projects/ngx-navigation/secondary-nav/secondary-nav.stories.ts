import { afterNextRender, Component, inject, input, InputSignal } from '@angular/core';
import { provideRouter, Router, Routes, withHashLocation } from '@angular/router';
import { NavLink } from '@service-soft/ngx-navigation/navigation';
import { SectionComponent, SectionEndComponent } from '@service-soft/ui/section';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';

import { SecondaryNavAppearance } from './secondary-nav-appearance.type';
import { SecondaryNavComponent } from './secondary-nav.component';

@Component({ selector: 'ngx-story-page', template: '' })
class StoryPageComponent {}

// every link of the stories leads somewhere, so following one ends in a navigation like in an app.
const ROUTES: Routes = [{ path: '**', component: StoryPageComponent }];

const LINKS: NavLink[] = [
    { type: 'link', name: 'Start', route: 'football' },
    { type: 'link', name: 'Training', route: 'football/training' },
    { type: 'link', name: 'Teams', route: 'football/teams' },
    { type: 'link', name: 'Match schedule', route: 'football/matches' },
    { type: 'link', name: 'News', route: 'football/news' },
    { type: 'link', name: 'Contact persons', route: 'football/contact' },
    { type: 'link', name: 'Association', url: 'https://example.com/football', openInNewTab: true }
];

// the players open below the start page, which is exact so it isn't the current page of the training.
const LINKS_WITH_ACTIVE_ROUTES: NavLink[] = [
    { type: 'link', name: 'Start', route: 'football', activeRoutes: ['football/players'] },
    ...LINKS.slice(1)
];

// opens a page of the section once the links are there.
@Component({
    selector: 'ngx-secondary-nav-story',
    template: '<ngx-secondary-nav label="Football" [appearance]="appearance()" [links]="links()" />',
    imports: [SecondaryNavComponent]
})
class SecondaryNavStoryComponent {
    readonly url: InputSignal<string> = input.required<string>();

    readonly appearance: InputSignal<SecondaryNavAppearance> = input<SecondaryNavAppearance>('pills');

    readonly links: InputSignal<NavLink[]> = input<NavLink[]>(LINKS);

    constructor() {
        const router: Router = inject(Router);
        afterNextRender(() => void router.navigateByUrl(this.url()));
    }
}

const meta: Meta<SecondaryNavComponent> = {
    title: 'Navigation/Secondary nav',
    component: SecondaryNavComponent,
    // the hash keeps the router off the path of the iframe storybook renders in.
    decorators: [applicationConfig({ providers: [provideRouter(ROUTES, withHashLocation())] })]
};
export default meta;

type Story = StoryObj<SecondaryNavComponent>;

export const Default: Story = {
    render: () => ({
        template: '<ngx-secondary-nav-story url="/football/training" />',
        moduleMetadata: { imports: [SecondaryNavStoryComponent] }
    })
};

// narrower than its pills, like on a phone: the row scrolls sideways, with the current page scrolled into view.
export const Narrow: Story = {
    render: () => ({
        template: '<div class="max-w-80"><ngx-secondary-nav-story url="/football/news" /></div>',
        moduleMetadata: { imports: [SecondaryNavStoryComponent] }
    })
};

// tabs on a line, the current page marked by a bar below it.
export const Tabs: Story = {
    render: () => ({
        template: '<ngx-secondary-nav-story url="/football/training" appearance="tabs" />',
        moduleMetadata: { imports: [SecondaryNavStoryComponent] }
    })
};

// the tabs of a folder on the bottom edge of the intro of the section, the current page in the color of the section
// below, which shows it.
export const Folder: Story = {
    render: () => ({
        template: `
            <ui-section heading="Football" lead="Twelve teams, from the youngest to the seniors." [level]="1"
                background="surface-container">
                <ui-section-end><ngx-secondary-nav-story url="/football/training" appearance="folder" /></ui-section-end>
            </ui-section>
            <ui-section heading="Training" lead="Every team trains twice a week." />
        `,
        moduleMetadata: { imports: [SecondaryNavStoryComponent, SectionComponent, SectionEndComponent] }
    }),
    parameters: { layout: 'fullscreen' }
};

// a line between the sections, which the current tab is outlined in and opens into the section below.
export const FolderWithBorder: Story = {
    render: () => ({
        template: `
            <ui-section heading="Football" lead="Twelve teams, from the youngest to the seniors." [level]="1"
                background="surface-container">
                <ui-section-end border><ngx-secondary-nav-story url="/football/training" appearance="folder" /></ui-section-end>
            </ui-section>
            <ui-section heading="Training" lead="Every team trains twice a week." />
        `,
        moduleMetadata: { imports: [SecondaryNavStoryComponent, SectionComponent, SectionEndComponent] }
    }),
    parameters: { layout: 'fullscreen' }
};

// the section below casts a shadow onto the one of the tabs, and the current tab rises out of it.
export const FolderWithShadow: Story = {
    render: () => ({
        template: `
            <ui-section heading="Football" lead="Twelve teams, from the youngest to the seniors." [level]="1"
                background="surface-container">
                <ui-section-end shadow><ngx-secondary-nav-story url="/football/training" appearance="folder" /></ui-section-end>
            </ui-section>
            <ui-section heading="Training" lead="Every team trains twice a week." />
        `,
        moduleMetadata: { imports: [SecondaryNavStoryComponent, SectionComponent, SectionEndComponent] }
    }),
    parameters: { layout: 'fullscreen' }
};

// both, which a project mixes as it fits its design.
export const FolderWithBorderAndShadow: Story = {
    render: () => ({
        template: `
            <ui-section heading="Football" lead="Twelve teams, from the youngest to the seniors." [level]="1"
                background="surface-container">
                <ui-section-end border shadow><ngx-secondary-nav-story url="/football/training" appearance="folder" /></ui-section-end>
            </ui-section>
            <ui-section heading="Training" lead="Every team trains twice a week." />
        `,
        moduleMetadata: { imports: [SecondaryNavStoryComponent, SectionComponent, SectionEndComponent] }
    }),
    parameters: { layout: 'fullscreen' }
};

// tabs narrower than the row, which scrolls sideways only, never by the pixel of the line below the tabs.
export const TabsNarrow: Story = {
    render: () => ({
        template: '<div class="max-w-80"><ngx-secondary-nav-story url="/football/news" appearance="tabs" /></div>',
        moduleMetadata: { imports: [SecondaryNavStoryComponent] }
    })
};

// on a player, which opens below the start page: Start is the current page by its activeRoutes.
export const ActiveRoutes: Story = {
    render: () => ({
        props: { links: LINKS_WITH_ACTIVE_ROUTES },
        template: '<ngx-secondary-nav-story url="/football/players/7" [links]="links" />',
        moduleMetadata: { imports: [SecondaryNavStoryComponent] }
    })
};

// on a colored surface, like a header in the primary color.
export const OnColor: Story = {
    render: () => ({
        template: '<div class="surface-primary p-4"><div><ngx-secondary-nav-story url="/football/teams" /></div></div>',
        moduleMetadata: { imports: [SecondaryNavStoryComponent] }
    })
};