/**
 * Whether the accounts of a fiscal year are filed, like its E-Bilanz: 'unknown' without a FiscalYearFilingResolver and
 * while it couldn't tell.
 */
export type FiscalYearFiling = 'filed' | 'notFiled' | 'unknown';