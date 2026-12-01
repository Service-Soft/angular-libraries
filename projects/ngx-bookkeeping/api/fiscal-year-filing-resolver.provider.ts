import { inject, InjectionToken, Provider, Type } from '@angular/core';

import { FiscalYearFilingResolver } from './fiscal-year-filing-resolver.model';

/**
 * What the dialog that reopens a fiscal year asks whether its accounts are filed, undefined while none is provided. It
 * then doesn't know, and lets the user say whether the reopening corrects filed accounts.
 */
export const FISCAL_YEAR_FILING_RESOLVER: InjectionToken<FiscalYearFilingResolver | undefined> = new InjectionToken<
    FiscalYearFilingResolver | undefined
>('FISCAL_YEAR_FILING_RESOLVER', { providedIn: 'root', factory: () => undefined });

/**
 * Tells the dialog that reopens a fiscal year whether its accounts are filed, like with the E-Bilanz of this library:
 * `provideFiscalYearFilingResolver(EBilanzService)`. Provided where the fiscal years show, it keeps the fiscal years
 * independent of the E-Bilanz, whose code only loads where it is provided.
 * @param resolver - The injectable that knows, like EBilanzService.
 * @returns The provider for FISCAL_YEAR_FILING_RESOLVER.
 */
export function provideFiscalYearFilingResolver(resolver: Type<FiscalYearFilingResolver>): Provider {
    return { provide: FISCAL_YEAR_FILING_RESOLVER, useFactory: () => inject(resolver) };
}
