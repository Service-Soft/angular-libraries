import { ProjectsConfig } from './projects-config.model';
import { ProjectsLabelsChanges } from './projects-labels-changes.model';

/**
 * The values to change in the config of the projects. Everything is optional, including every single path and label,
 * but the requests need the baseUrl once.
 */
export type ProjectsConfigChanges = Partial<Omit<ProjectsConfig, 'baseUrl' | 'paths' | 'labels'>> & {
    /**
     * The url of the projects routes of your api, like 'https://api.example.com/projects'.
     */
    baseUrl?: string,
    /**
     * The paths to change.
     */
    paths?: Partial<ProjectsConfig['paths']>,
    /**
     * The labels to change, by the view that shows them.
     */
    labels?: ProjectsLabelsChanges
};
