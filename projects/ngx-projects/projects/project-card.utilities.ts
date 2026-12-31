import { ProjectDayUtilities } from '@service-soft/ngx-projects/api';
import { MarkdownUtilities } from '@service-soft/ui/markdown';
import { ProjectWithSummaryModel } from 'zibri-contract';

import { ProjectCardRowView } from './project-card-row-view.model';
import { ProjectCardView } from './project-card-view.model';
import { ProjectNode } from './project-node.model';
import { ProjectSectionView } from './project-section-view.model';

/**
 * What is open on projects together.
 */
type OpenTasks = Pick<ProjectCardView, 'openTaskCount' | 'overdueTaskCount' | 'nextDueDay'>;

/**
 * Builds the cards of the projects from their tree, each with what is open on it and the projects below it.
 */
export abstract class ProjectCardUtilities {
    /**
     * Builds a section for each project at the top that has projects below it, with their cards, headed by it, and
     * before them one of the cards of the projects at the top that have none.
     * @param tree - The projects at the top, each with the ones below it, as ProjectTreeUtilities.buildTree builds them.
     * @param search - Keeps the cards whose project, or a project below it, has a name containing it, in any case, and
     * every card of a section whose project has. Empty for every card.
     * @param today - The day it is for the user, like `2027-07-31`, which a due day before is overdue for.
     * @returns The sections that have any card.
     */
    static buildSections(tree: ProjectNode[], search: string, today: string): ProjectSectionView[] {
        const query: string = search.trim().toLocaleLowerCase();
        const sections: ProjectSectionView[] = tree
            .filter(node => node.children.length > 0)
            .map(node => {
                const own: OpenTasks = this.countOpenTasks([node.project], today);
                const shown: ProjectNode[] = this.hasMatchingName(node, query)
                    ? node.children
                    : node.children.filter(child => this.matches(child, query));
                return {
                    id: node.project.id,
                    node,
                    openTaskCount: own.openTaskCount,
                    overdueTaskCount: own.overdueTaskCount,
                    cards: shown.map(child => this.buildCard(child, today))
                };
            })
            .filter(section => section.cards.length > 0);
        const alone: ProjectNode[] = tree.filter(node => !node.children.length && this.matches(node, query));
        if (!alone.length) {
            return sections;
        }
        return [
            { id: '', node: undefined, openTaskCount: 0, overdueTaskCount: 0, cards: alone.map(node => this.buildCard(node, today)) },
            ...sections
        ];
    }

    /**
     * Builds the cards of the projects directly below a project.
     * @param node - The project, with the ones below it.
     * @param today - The day it is for the user, like `2027-07-31`, which a due day before is overdue for.
     * @returns The cards, in the order of the projects.
     */
    static buildCards(node: ProjectNode, today: string): ProjectCardView[] {
        return node.children.map(child => this.buildCard(child, today));
    }

    // a card counts the tasks of the projects below its own as well, so a project that only groups others shows what
    // is open in them; a row of the card does the same for the projects below it
    private static buildCard(node: ProjectNode, today: string): ProjectCardView {
        return {
            node,
            description: MarkdownUtilities.resolvePlainText(node.project.description ?? ''),
            ...this.countOpenTasks(this.flatten(node), today),
            shareCount: node.project.shareCount ?? 0,
            rows: node.children.map((child): ProjectCardRowView => {
                const open: OpenTasks = this.countOpenTasks(this.flatten(child), today);
                return { node: child, openTaskCount: open.openTaskCount, overdueTaskCount: open.overdueTaskCount };
            })
        };
    }

    // the due days are compared with the day of the user rather than counted by the api, which doesn't know where the
    // user is: a day before today is overdue, the earliest of the others is due next
    private static countOpenTasks(projects: ProjectWithSummaryModel[], today: string): OpenTasks {
        const days: string[] = projects.flatMap(project => project.openTaskDueDays.map(day => ProjectDayUtilities.getDayOf(day)));
        const upcoming: string[] = days.filter(day => day >= today).sort();
        return {
            openTaskCount: projects.reduce((count, project) => count + project.openTaskCount, 0),
            overdueTaskCount: days.length - upcoming.length,
            nextDueDay: upcoming[0]
        };
    }

    private static flatten(node: ProjectNode): ProjectWithSummaryModel[] {
        return [node.project, ...node.children.flatMap(child => this.flatten(child))];
    }

    private static matches(node: ProjectNode, query: string): boolean {
        return this.hasMatchingName(node, query) || node.children.some(child => this.matches(child, query));
    }

    private static hasMatchingName(node: ProjectNode, query: string): boolean {
        return query === '' || node.project.name.toLocaleLowerCase().includes(query);
    }
}