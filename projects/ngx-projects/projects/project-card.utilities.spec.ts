import { describe, expect, test } from 'vitest';

import { IDS, PROJECTS } from '../fixtures/projects.fixtures';
import { ProjectCardView } from './project-card-view.model';
import { ProjectCardUtilities } from './project-card.utilities';
import { ProjectNode } from './project-node.model';
import { ProjectSectionView } from './project-section-view.model';
import { ProjectTreeUtilities } from './project-tree.utilities';

const TREE: ProjectNode[] = ProjectTreeUtilities.buildTree(PROJECTS, '', projectId => ['/projects', projectId]);

// the names of the cards of each section, after the name of its project or a dash for the one without
function resolveOutline(sections: ProjectSectionView[]): string[] {
    return sections.map(section => `${section.node?.project.name ?? '-'}: ${section.cards.map(card => card.node.project.name).join(', ')}`);
}

describe('ProjectCardUtilities', () => {
    test('builds the cards of the projects at the top without any below first, then a section of each other one', () => {
        expect(resolveOutline(ProjectCardUtilities.buildSections(TREE, '', '2026-11-26'))).toEqual([
            '-: Office',
            'External: Customer GmbH',
            'Internal: Marketing'
        ]);
        expect(ProjectCardUtilities.buildSections([], '', '2026-11-26')).toEqual([]);
    });

    test('counts what is open on a card with the projects below it, against the day of the user', () => {
        const [, external] = ProjectCardUtilities.buildSections(TREE, '', '2026-11-26');
        const customer: ProjectCardView | undefined = external?.cards[0];

        expect(customer).toMatchObject({ openTaskCount: 4, overdueTaskCount: 1, nextDueDay: '2027-03-01', shareCount: 0 });
        expect(customer?.rows.map(row => [row.node.project.name, row.openTaskCount, row.overdueTaskCount])).toEqual([['Website', 4, 1]]);
        // due today isn't overdue, and nothing is due once every due day passed
        const later: ProjectCardView | undefined = ProjectCardUtilities.buildSections(TREE, '', '2027-03-01')[1]?.cards[0];
        expect(later).toMatchObject({ overdueTaskCount: 1, nextDueDay: '2027-03-01' });
        const latest: ProjectCardView | undefined = ProjectCardUtilities.buildSections(TREE, '', '2027-03-02')[1]?.cards[0];
        expect(latest).toMatchObject({ overdueTaskCount: 2, nextDueDay: undefined });
    });

    test('keeps the cards matching the search, with every card of a section whose project matches it', () => {
        expect(resolveOutline(ProjectCardUtilities.buildSections(TREE, ' WEB ', '2026-11-26'))).toEqual(['External: Customer GmbH']);
        expect(resolveOutline(ProjectCardUtilities.buildSections(TREE, 'internal', '2026-11-26'))).toEqual(['Internal: Marketing']);
        expect(ProjectCardUtilities.buildSections(TREE, 'nothing like it', '2026-11-26')).toEqual([]);
    });

    test('builds the cards of the projects directly below a project, with the description as plain text', () => {
        const internal: ProjectNode | undefined = ProjectTreeUtilities.findNode(TREE, IDS.internal);
        const cards: ProjectCardView[] = internal == undefined ? [] : ProjectCardUtilities.buildCards(internal, '2026-11-26');

        expect(cards.map(card => card.node.project.name)).toEqual(['Marketing']);
        expect(cards[0]?.description).toMatch(/^The campaigns of the agency and its blog: everything/);
    });
});