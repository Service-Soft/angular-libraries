import { ProjectCardRowView } from './project-card-row-view.model';
import { ProjectNode } from './project-node.model';

/**
 * A project as a card: what it is about and what is open on it and the projects below it.
 */
export type ProjectCardView = {
    /**
     * The project, with its link.
     */
    node: ProjectNode,
    /**
     * Its description as plain text, empty for none.
     */
    description: string,
    /**
     * How many tasks of it and the projects below it are open.
     */
    openTaskCount: number,
    /**
     * How many of them are overdue.
     */
    overdueTaskCount: number,
    /**
     * The day the next of them that isn't overdue is due on, like `2027-07-31`, or undefined for none.
     */
    nextDueDay: string | undefined,
    /**
     * How many people the project itself is shared with, 0 for nobody or where the api doesn't tell.
     */
    shareCount: number,
    /**
     * The projects directly below it.
     */
    rows: ProjectCardRowView[]
};