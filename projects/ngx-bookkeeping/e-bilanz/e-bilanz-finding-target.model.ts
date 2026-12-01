import { EBilanzContentTab } from './e-bilanz-content-tab.type';

/**
 * The element a finding links to, and where the E-Bilanz shows it: the figures of a row of the statement of changes in
 * fixed assets in the step that prepares it, a row of a tab of its content, or an account in the account mappings.
 */
export type EBilanzFindingTarget = {
    /**
     * The id of the element, which takes the focus once it shows.
     */
    id: string,
    /**
     * Where it shows.
     */
    place: EBilanzContentTab | 'figures' | 'account'
};
