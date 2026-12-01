/**
 * Knows whether the accounts of a fiscal year are filed with the tax administration, like by an accepted E-Bilanz. A
 * fiscal year whose accounts are filed is reopened only to correct them, which the dialog that reopens it asks for
 * then. EBilanzService is one, for the E-Bilanz of this library.
 */
export type FiscalYearFilingResolver = {
    /**
     * Resolves whether the accounts of a fiscal year are filed.
     * @param fiscalYearId - The id of the fiscal year.
     * @returns Whether they are filed.
     */
    resolveFiled: (fiscalYearId: string) => Promise<boolean>
};
