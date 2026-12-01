import { describe, expect, test } from 'vitest';
import { ProjectBoardModel } from 'zibri-contract';

import { BOARD, HOSTING, IDS, IMPRINT, PHOTOS, PRIVACY, TEXTS } from '../fixtures/projects.fixtures';
import { ProjectBoardUtilities } from './project-board.utilities';

function findTitles(board: ProjectBoardModel, columnId: string): string[] {
    return ProjectBoardUtilities.findColumnTasks(board, columnId).map(task => task.title);
}

describe('ProjectBoardUtilities', () => {
    test('moves a task between its new neighbours, first, or last', () => {
        const between: ProjectBoardModel = ProjectBoardUtilities.moveTask(BOARD, IDS.hosting, IDS.todo, IDS.texts);
        expect(findTitles(between, IDS.todo)).toEqual([TEXTS.title, HOSTING.title, PHOTOS.title, IMPRINT.title]);
        expect(between.tasks.find(task => task.id === IDS.hosting)?.position).toBe(1.5);

        expect(findTitles(ProjectBoardUtilities.moveTask(BOARD, IDS.imprint, IDS.todo, undefined), IDS.todo)).toEqual([IMPRINT.title, TEXTS.title, PHOTOS.title]);
        expect(findTitles(ProjectBoardUtilities.moveTask(BOARD, IDS.texts, IDS.doing, IDS.privacy), IDS.doing)).toEqual([PRIVACY.title, TEXTS.title]);
        // the board given stays as it is
        expect(findTitles(BOARD, IDS.todo)).toEqual([TEXTS.title, PHOTOS.title, IMPRINT.title]);
    });

    test('applies a change once, however often it arrives', () => {
        const moved: ProjectBoardModel = ProjectBoardUtilities.applyMessage(BOARD, {
            type: 'task-moved',
            projectId: IDS.website,
            task: { ...PHOTOS, columnId: IDS.done, position: 0 }
        });
        expect(ProjectBoardUtilities.applyMessage(moved, { type: 'task-moved', projectId: IDS.website, task: { ...PHOTOS, columnId: IDS.done, position: 0 } }))
            .toEqual(moved);
        expect(findTitles(moved, IDS.done)).toEqual([PHOTOS.title, HOSTING.title]);
    });

    test('takes a deleted label off its tasks, and makes the parts of a deleted task parts of nothing', () => {
        const withoutLabel: ProjectBoardModel = ProjectBoardUtilities.applyMessage(BOARD, { type: 'label-deleted', projectId: IDS.website, labelId: IDS.content });
        expect(withoutLabel.labels.map(label => label.name)).toEqual(['Bug', 'Design']);
        expect(withoutLabel.tasks.find(task => task.id === IDS.texts)?.labelIds).toEqual([]);

        const withoutTask: ProjectBoardModel = ProjectBoardUtilities.applyMessage(BOARD, { type: 'task-deleted', projectId: IDS.website, taskId: IDS.texts });
        expect(withoutTask.tasks.find(task => task.id === IDS.imprint)).toEqual(expect.objectContaining({ parentTaskId: undefined }));
        expect(withoutTask.tasks).toHaveLength(4);
    });

    test('changes nothing for a change of another board, or of a comment', () => {
        expect(ProjectBoardUtilities.applyMessage(BOARD, { type: 'task-deleted', projectId: IDS.internal, taskId: IDS.texts })).toBe(BOARD);
        expect(ProjectBoardUtilities.applyMessage(BOARD, { type: 'comment-deleted', projectId: IDS.website, taskId: IDS.texts, commentId: IDS.question }))
            .toBe(BOARD);
    });
});