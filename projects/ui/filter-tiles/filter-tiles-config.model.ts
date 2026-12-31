import { IconDefinition } from '@service-soft/ui/icon';

import { FilterTilesColor } from './filter-tiles-color.type';
import { FilterTilesCountDisplay } from './filter-tiles-count-display.type';
import { FilterTilesLayout } from './filter-tiles-layout.type';
import { FilterTilesSize } from './filter-tiles-size.type';

/**
 * The values filter tiles use when their inputs are not set.
 */
export type FilterTilesConfig = {
    /**
     * The color of the tiles.
     */
    color: FilterTilesColor,
    /**
     * How the tiles fill their row.
     */
    layout: FilterTilesLayout,
    /**
     * How large the tiles are.
     */
    size: FilterTilesSize,
    /**
     * Whether the label shows above the tiles, or is for screen readers only.
     */
    showLabel: boolean,
    /**
     * How a tile shows how many items it has.
     */
    countDisplay: FilterTilesCountDisplay,
    /**
     * The label of the tile that shows everything.
     */
    allLabel: string,
    /**
     * The icon of the tile that shows everything, while the other tiles have icons.
     */
    allIcon: IconDefinition,
    /**
     * The count of a tile in words, like '12 items': what screen readers read, and what the tile shows with countDisplay
     * 'label'.
     */
    countLabel: (count: number) => string
};