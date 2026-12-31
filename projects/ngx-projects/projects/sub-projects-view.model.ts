import { ProjectModel } from 'zibri-contract';

import { ProjectCardView } from './project-card-view.model';

/**
 * The projects directly below a project, on its page.
 */
export type SubProjectsView = {
    /**
     * The project.
     */
    parent: ProjectModel,
    /**
     * The cards of the projects directly below it: the active ones, or of an archived project its archived ones.
     */
    cards: ProjectCardView[]
};