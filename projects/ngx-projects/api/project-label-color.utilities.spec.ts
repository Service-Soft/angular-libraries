import { BadgeColor } from '@service-soft/ui/badge';
import { describe, expect, test } from 'vitest';

import { ProjectLabelColorUtilities } from './project-label-color.utilities';

describe('ProjectLabelColorUtilities', () => {
    test('gets the colors of the badges of ui, neutral first, as a list of its own for every caller', () => {
        const colors: BadgeColor[] = ProjectLabelColorUtilities.getColors();
        expect(colors).toEqual(['neutral', 'primary', 'secondary', 'success', 'error']);

        colors.pop();
        expect(ProjectLabelColorUtilities.getColors()).toHaveLength(5);
    });

    test('finds the badge of a color the api keeps, and neutral for one ui has no badge of', () => {
        expect(ProjectLabelColorUtilities.findBadgeColor('success')).toBe('success');
        // written by another app, or a color value instead of the name of a token
        expect(ProjectLabelColorUtilities.findBadgeColor('warning')).toBe('neutral');
        expect(ProjectLabelColorUtilities.findBadgeColor('#ff0000')).toBe('neutral');
        expect(ProjectLabelColorUtilities.findBadgeColor('Primary')).toBe('neutral');
        expect(ProjectLabelColorUtilities.findBadgeColor('')).toBe('neutral');
    });
});
