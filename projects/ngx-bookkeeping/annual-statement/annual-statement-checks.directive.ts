import { Directive, inject, TemplateRef } from '@angular/core';

import { AnnualStatementChecksContext } from './annual-statement-checks-context.model';

/**
 * What the app checks before a fiscal year is closed, beside the books, like whether every transaction of the bank is
 * matched: `<ng-template ngxAnnualStatementChecks let-fiscalYear>…</ng-template>`, inside of the annual statement. Its
 * first step shows it with the fiscal year that shows, and nothing while none does.
 */
@Directive({
    selector: 'ng-template[ngxAnnualStatementChecks]'
})
export class AnnualStatementChecksDirective {
    /**
     * The template, which the first step renders with the fiscal year.
     */
    readonly template: TemplateRef<AnnualStatementChecksContext> = inject<TemplateRef<AnnualStatementChecksContext>>(TemplateRef);

    /**
     * Tells the compiler what the template gets, so `let-fiscalYear` is typed.
     * @param directive - The directive on the template.
     * @param context - What the template gets.
     * @returns Always true.
     */
    // only the type checker of the templates calls it, with both arguments, and the predicate is all it reads.
    // eslint-disable-next-line unusedImports/no-unused-vars
    static ngTemplateContextGuard(directive: AnnualStatementChecksDirective, context: unknown): context is AnnualStatementChecksContext {
        return true;
    }
}