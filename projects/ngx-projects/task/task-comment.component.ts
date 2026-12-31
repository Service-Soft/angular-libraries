import { Component, inject, input, InputSignal, model, ModelSignal, output, OutputEmitterRef } from '@angular/core';
import { faPen } from '@fortawesome/free-solid-svg-icons/faPen';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons/faTrashCan';
import { PROJECTS_CONFIG, ProjectsCommonLabels, ProjectsConfig, ProjectTaskLabels } from '@service-soft/ngx-projects/api';
import { ButtonComponent } from '@service-soft/ui/button';
import { FormComponent } from '@service-soft/ui/form';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { InputTextareaComponent } from '@service-soft/ui/input-textarea';
import { MarkdownComponent } from '@service-soft/ui/markdown';
import { ZIBRI_PROJECTS_LIMITS } from 'zibri-contract';

import { TaskCommentView } from './task-comment-view.model';

/**
 * A comment of a task: who wrote it and when, whether it was changed, and its text as markdown, with the buttons that
 * change and delete it where the user may, or the form that changes it. Only used by the task.
 */
@Component({
    selector: 'ngx-task-comment',
    templateUrl: './task-comment.component.html',
    imports: [IconComponent, ButtonComponent, FormComponent, InputTextareaComponent, MarkdownComponent],
    host: { class: 'contents' }
})
export class TaskCommentComponent {
    /**
     * The icon of the buttons that edit.
     */
    protected readonly editIcon: IconDefinition = faPen;

    /**
     * The icon of the buttons that delete.
     */
    protected readonly deleteIcon: IconDefinition = faTrashCan;

    private readonly config: ProjectsConfig = inject(PROJECTS_CONFIG);

    /**
     * The comment.
     */
    readonly comment: InputSignal<TaskCommentView> = input.required<TaskCommentView>();

    /**
     * Whether the form that changes the comment shows.
     */
    readonly editing: InputSignal<boolean> = input.required<boolean>();

    /**
     * The new text of the comment while it is changed.
     */
    readonly text: ModelSignal<string> = model.required<string>();

    /**
     * Emits once the user wants to change the comment.
     */
    readonly startEditing: OutputEmitterRef<void> = output<void>();

    /**
     * Emits once the user stops changing the comment without saving it.
     */
    readonly stopEditing: OutputEmitterRef<void> = output<void>();

    /**
     * Emits once the user saves the changed comment.
     */
    readonly save: OutputEmitterRef<void> = output<void>();

    /**
     * Emits once the user deletes the comment.
     */
    readonly remove: OutputEmitterRef<void> = output<void>();

    /**
     * The texts of the task.
     */
    protected readonly labels: ProjectTaskLabels = this.config.labels.task;

    /**
     * The texts several views show.
     */
    protected readonly commonLabels: ProjectsCommonLabels = this.config.labels.common;

    /**
     * The longest comment.
     */
    protected readonly commentMaxLength: number = ZIBRI_PROJECTS_LIMITS.COMMENT_MAX_LENGTH;
}