import { describe, expect, test } from 'vitest';
import { ProjectModel } from 'zibri-contract';

import { FAIR, IDS, LISTED_WEBSITE, PROJECTS, WEBSITE } from '../fixtures/projects.fixtures';
import { ProjectNode } from './project-node.model';
import { ProjectTreeUtilities } from './project-tree.utilities';

function getLink(projectId: string): string[] {
    return ['/projects', projectId];
}

// the names of the tree from the top down, each indented by its depth
function resolveOutline(nodes: ProjectNode[], depth: number = 0): string[] {
    return nodes.flatMap(node => [`${'  '.repeat(depth)}${node.project.name}`, ...resolveOutline(node.children, depth + 1)]);
}

describe('ProjectTreeUtilities', () => {
    test('builds the tree of the projects, each level by name, with the links and whether a project is archived', () => {
        // the api answers them by name, not by their place in the tree
        const tree: ProjectNode[] = ProjectTreeUtilities.buildTree([...PROJECTS, FAIR].reverse(), '', getLink);

        expect(resolveOutline(tree)).toEqual([
            'External',
            '  Customer GmbH',
            '    Website',
            'Internal',
            '  Marketing',
            '    SEO blog',
            '  Trade fair 2025',
            'Office'
        ]);
        const internal: ProjectNode | undefined = tree.find(node => node.project.id === IDS.internal);
        expect(internal?.link).toEqual(['/projects', IDS.internal]);
        expect(internal?.archived).toBe(false);
        expect(internal?.children.map(node => [node.project.name, node.archived])).toEqual([['Marketing', false], ['Trade fair 2025', true]]);
    });

    test('puts a project whose parent the user doesn\'t see at the top, like the one shared with a guest', () => {
        expect(resolveOutline(ProjectTreeUtilities.buildTree([LISTED_WEBSITE], '', getLink))).toEqual(['Website']);
    });

    test('keeps the projects whose name contains the search, in any case, with the projects above them', () => {
        expect(resolveOutline(ProjectTreeUtilities.buildTree(PROJECTS, '  seo ', getLink))).toEqual(['Internal', '  Marketing', '    SEO blog']);
        // a match keeps the projects above it, but not the ones below it that don't match
        expect(resolveOutline(ProjectTreeUtilities.buildTree(PROJECTS, 'MARKETING', getLink))).toEqual(['Internal', '  Marketing']);
        expect(ProjectTreeUtilities.buildTree(PROJECTS, 'nothing like it', getLink)).toEqual([]);
        expect(resolveOutline(ProjectTreeUtilities.buildTree(PROJECTS, '   ', getLink))).toHaveLength(PROJECTS.length);
    });

    test('builds no tree of no projects', () => {
        expect(ProjectTreeUtilities.buildTree([], '', getLink)).toEqual([]);
    });

    test('finds a project of the tree at any depth', () => {
        const tree: ProjectNode[] = ProjectTreeUtilities.buildTree(PROJECTS, '', getLink);

        expect(ProjectTreeUtilities.findNode(tree, IDS.internal)?.children.map(node => node.project.name)).toEqual(['Marketing']);
        expect(ProjectTreeUtilities.findNode(tree, IDS.seoBlog)?.project.name).toBe('SEO blog');
        expect(ProjectTreeUtilities.findNode(tree, IDS.fair)).toBeUndefined();
    });

    test('gets the names of a project and the ones above it, as far as the user sees them', () => {
        const seoBlog: ProjectModel | undefined = PROJECTS.find(project => project.id === IDS.seoBlog);
        if (seoBlog == undefined) {
            throw new Error('The fixtures have no SEO blog.');
        }
        expect(ProjectTreeUtilities.getPath(seoBlog, PROJECTS)).toBe('Internal › Marketing › SEO blog');
        expect(ProjectTreeUtilities.getPath(WEBSITE, [WEBSITE])).toBe('Website');
        expect(ProjectTreeUtilities.getPath(WEBSITE, PROJECTS.filter(project => project.id !== IDS.external))).toBe('Customer GmbH › Website');
    });

    test('ends the path of projects that are each other\'s parent', () => {
        const first: ProjectModel = { ...WEBSITE, id: 'first', name: 'First', parentId: 'second' };
        const second: ProjectModel = { ...WEBSITE, id: 'second', name: 'Second', parentId: 'first' };

        expect(ProjectTreeUtilities.getPath(first, [first, second])).toBe('Second › First');
    });
});