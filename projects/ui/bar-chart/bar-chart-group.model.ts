/**
 * A bar of a bar chart as it is drawn.
 */
export type BarChartBar = {
    /**
     * Its svg path.
     */
    path: string,
    /**
     * Its css color.
     */
    color: string
};

/**
 * The bars of a category of a bar chart as they are drawn, with the area that shows their tooltip.
 */
export type BarChartGroup = {
    /**
     * The category, like 'Mar'.
     */
    category: string,
    /**
     * The left edge of the area of the category.
     */
    x: number,
    /**
     * The width of the area of the category.
     */
    width: number,
    /**
     * The middle of the area, where its label stands.
     */
    center: number,
    /**
     * Its bars, one for each series.
     */
    bars: BarChartBar[],
    /**
     * Whether the axis shows its label, as only every so many fit side by side.
     */
    labeled: boolean,
    /**
     * Its values written out, one for each series, for its tooltip and its table row.
     */
    values: string[],
    /**
     * What a screen reader reads for it: the category and the value of each series.
     */
    description: string
};
