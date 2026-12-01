import { describe, expect, test } from 'vitest';
import { ProjectModel } from 'zibri-contract';

import { FAIR, WEBSITE } from '../fixtures/projects.fixtures';
import { ProjectRoleUtilities } from './project-role.utilities';

describe('ProjectRoleUtilities', () => {
    test('lets a commenter and an editor comment, and a viewer not', () => {
        expect(ProjectRoleUtilities.mayComment('viewer', WEBSITE)).toBe(false);
        expect(ProjectRoleUtilities.mayComment('commenter', WEBSITE)).toBe(true);
        expect(ProjectRoleUtilities.mayComment('editor', WEBSITE)).toBe(true);
    });

    test('lets only an editor edit', () => {
        expect(ProjectRoleUtilities.mayEdit('viewer', WEBSITE)).toBe(false);
        expect(ProjectRoleUtilities.mayEdit('commenter', WEBSITE)).toBe(false);
        expect(ProjectRoleUtilities.mayEdit('editor', WEBSITE)).toBe(true);
    });

    test('allows nothing on an archived project, and nothing while the role or the project loads', () => {
        const archived: ProjectModel[] = [FAIR, { ...WEBSITE, archivedAt: '2026-11-20T10:00:00.000Z' }];
        for (const project of archived) {
            expect(ProjectRoleUtilities.mayComment('editor', project)).toBe(false);
            expect(ProjectRoleUtilities.mayEdit('editor', project)).toBe(false);
        }
        expect(ProjectRoleUtilities.mayComment(undefined, WEBSITE)).toBe(false);
        expect(ProjectRoleUtilities.mayEdit(undefined, WEBSITE)).toBe(false);
        expect(ProjectRoleUtilities.mayComment('editor', undefined)).toBe(false);
        expect(ProjectRoleUtilities.mayEdit('editor', undefined)).toBe(false);
    });
});
