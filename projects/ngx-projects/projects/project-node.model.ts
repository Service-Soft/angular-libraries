import { ProjectWithSummaryModel } from 'zibri-contract';

/**
 * A project of the tree, with the projects below it.
 */
export type ProjectNode = {
    /**
     * The project, with what is open on it.
     */
    project: ProjectWithSummaryModel,
    /**
     * The link to its board.
     */
    link: string[],
    /**
     * Whether it is archived.
     */
    archived: boolean,
    /**
     * The projects directly below it, by name.
     */
    children: ProjectNode[]
};