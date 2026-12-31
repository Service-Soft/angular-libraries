import { ProjectCardView } from './project-card-view.model';
import { ProjectNode } from './project-node.model';

/**
 * The projects directly below one at the top, as cards, or the projects at the top that have none below them.
 */
export type ProjectSectionView = {
    /**
     * The id of the project at the top, or empty for the projects at the top without any below them.
     */
    id: string,
    /**
     * The project at the top, whose name heads the section, or undefined for the projects at the top without any below
     * them, which need no heading.
     */
    node: ProjectNode | undefined,
    /**
     * How many tasks of the project at the top itself are open, without those below it.
     */
    openTaskCount: number,
    /**
     * How many of them are overdue.
     */
    overdueTaskCount: number,
    /**
     * The cards.
     */
    cards: ProjectCardView[]
};