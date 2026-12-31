import { EmptyStateVariant } from '@service-soft/ui/empty-state';

/**
 * What a tab of the projects says while it shows no project.
 */
export type ProjectsEmptyView = {
    /**
     * Why it shows none, like that there is none yet.
     */
    title: string,
    /**
     * Whether there is none at all, or none matches the search.
     */
    variant: EmptyStateVariant
};