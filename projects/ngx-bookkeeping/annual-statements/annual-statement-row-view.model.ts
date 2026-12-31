import { AnnualStatementPhase, BookkeepingLink } from '@service-soft/ngx-bookkeeping/api';
import { BadgeColor } from '@service-soft/ui/badge';

/**
 * A fiscal year as a row of the table of the annual statements.
 */
export type AnnualStatementRowView = {
    /**
     * The id of the fiscal year.
     */
    id: string,
    /**
     * What the fiscal year is called, like '2026'.
     */
    fiscalYear: string,
    /**
     * The link to its annual statement.
     */
    link: BookkeepingLink,
    /**
     * Its first and its last day.
     */
    period: string,
    /**
     * How far its annual statement is.
     */
    phase: AnnualStatementPhase,
    /**
     * How far its annual statement is, as it shows.
     */
    status: string,
    /**
     * The color of the badge of its status.
     */
    statusColor: BadgeColor,
    /**
     * The deadline of its next obligation that isn't done, or an empty string while none is known.
     */
    nextDeadline: string
};