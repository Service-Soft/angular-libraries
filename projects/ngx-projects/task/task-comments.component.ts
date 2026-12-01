import { Component, inject, input, InputSignal, model, ModelSignal, output, OutputEmitterRef } from '@angular/core';
import { PROJECTS_CONFIG, ProjectsConfig, ProjectTaskLabels } from '@service-soft/ngx-projects/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { FormComponent } from '@service-soft/ui/form';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputTextareaComponent } from '@service-soft/ui/input-textarea';
import { ZIBRI_PROJECTS_LIMITS } from 'zibri-contract';

import { TaskCommentView } from './task-comment-view.model';
import { TaskCommentComponent } from './task-comment.component';

/**
 * The comments of a task loaded so far, the oldest first, the button that loads more of them, and for a user who
 * writes comments the form that adds one. Only used by the task.
 */
@Component({
    selector: 'ngx-task-comments',
    templateUrl: './task-comments.component.html',
    imports: [ButtonComponent, FormComponent, HeadingComponent, InputTextareaComponent, TaskCommentComponent],
    host: { class: 'contents' }
})
export class TaskCommentsComponent {
    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * The comments loaded so far, the oldest first.
     */
    readonly comments: InputSignal<TaskCommentView[]> = input.required<TaskCommentView[]>();

    /**
     * Whether the task has comments that aren't loaded yet.
     */
    readonly hasMore: InputSignal<boolean> = input.required<boolean>();

    /**
     * Whether the user writes comments.
     */
    readonly commentable: InputSignal<boolean> = input.required<boolean>();

    /**
     * The id of the comment being changed, or undefined.
     */
    readonly editedCommentId: InputSignal<string | undefined> = input.required<string | undefined>();

    /**
     * The level of the heading of the comments.
     */
    readonly headingLevel: InputSignal<HeadingLevel> = input.required<HeadingLevel>();

    /**
     * The comment to write.
     */
    readonly newComment: ModelSignal<string> = model.required<string>();

    /**
     * The new text of the comment being changed.
     */
    readonly editedCommentText: ModelSignal<string> = model.required<string>();

    /**
     * Emits once the user submits the comment to write.
     */
    readonly comment: OutputEmitterRef<void> = output<void>();

    /**
     * Emits once the user wants the next page of the comments.
     */
    readonly loadMore: OutputEmitterRef<void> = output<void>();

    /**
     * Emits the comment the user wants to change.
     */
    readonly startEditing: OutputEmitterRef<TaskCommentView> = output<TaskCommentView>();

    /**
     * Emits once the user stops changing the comment without saving it.
     */
    readonly stopEditing: OutputEmitterRef<void> = output<void>();

    /**
     * Emits once the user saves the comment being changed.
     */
    readonly save: OutputEmitterRef<void> = output<void>();

    /**
     * Emits the comment the user deletes.
     */
    readonly remove: OutputEmitterRef<TaskCommentView> = output<TaskCommentView>();

    /**
     * The texts of the task.
     */
    protected readonly labels: ProjectTaskLabels = this.config.labels.task;

    /**
     * The longest comment.
     */
    protected readonly commentMaxLength: number = ZIBRI_PROJECTS_LIMITS.COMMENT_MAX_LENGTH;
}