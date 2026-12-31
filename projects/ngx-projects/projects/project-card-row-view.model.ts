import { ProjectNode } from './project-node.model';

/**
 * A project below the one of a card, as a row of the card.
 */
export type ProjectCardRowView = {
    /**
     * The project, with its link.
     */
    node: ProjectNode,
    /**
     * How many tasks of it and the projects below it are open.
     */
    openTaskCount: number,
    /**
     * How many of them are overdue.
     */
    overdueTaskCount: number
};