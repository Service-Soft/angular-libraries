import { ProjectBoardLabels } from './project-board-labels.model';
import { ProjectCalendarLabels } from './project-calendar-labels.model';
import { ProjectSharingLabels } from './project-sharing-labels.model';
import { ProjectTaskLabels } from './project-task-labels.model';
import { ProjectTasksLabels } from './project-tasks-labels.model';
import { ProjectsCommonLabels } from './projects-common-labels.model';
import { ProjectsTreeLabels } from './projects-tree-labels.model';
import { RecurringTasksLabels } from './recurring-tasks-labels.model';

/**
 * The texts of the views of the projects, to translate them, by the view that shows them.
 */
export type ProjectsLabels = {
    /**
     * The texts several views show.
     */
    common: ProjectsCommonLabels,
    /**
     * The texts of the tree of the projects.
     */
    projects: ProjectsTreeLabels,
    /**
     * The texts of the board.
     */
    board: ProjectBoardLabels,
    /**
     * The texts of the details of a task.
     */
    task: ProjectTaskLabels,
    /**
     * The texts of the sharing of a project.
     */
    sharing: ProjectSharingLabels,
    /**
     * The texts of the recurring tasks.
     */
    recurringTasks: RecurringTasksLabels,
    /**
     * The texts of the working calendar.
     */
    calendar: ProjectCalendarLabels,
    /**
     * The texts of the list of tasks across projects.
     */
    tasks: ProjectTasksLabels
};