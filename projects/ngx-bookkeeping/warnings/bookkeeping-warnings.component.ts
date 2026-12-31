import { Component, computed, inject, resource, ResourceRef, Signal } from '@angular/core';
import { BOOKKEEPING_CONFIG, BookkeepingService, BookkeepingWarningsLabels } from '@service-soft/ngx-bookkeeping/api';
import { CalloutComponent } from '@service-soft/ui/callout';
import { BookkeepingWarningModel } from 'zibri-contract';

/**
 * What the conformances of the fiscal year the current day falls in warn of, like the revenue of a small business
 * nearing its limit, as a callout: `<ngx-bookkeeping-warnings />`, wherever the app wants them seen, like above the
 * journal and on a dashboard. Nothing while there are none. The api answers them with `warningsRoute` of its bookkeeping
 * controller, from zibri 3.5 on. With the texts `warnings` of provideBookkeepingConfig.
 */
@Component({
    selector: 'ngx-bookkeeping-warnings',
    templateUrl: './bookkeeping-warnings.component.html',
    imports: [CalloutComponent],
    host: {
        // no box while there is nothing to say, so the gap of a layout around it closes
        class: 'block empty:hidden'
    }
})
export class BookkeepingWarningsComponent {
    private readonly bookkeepingService: BookkeepingService = inject(BookkeepingService);

    /**
     * The texts of the warnings.
     */
    protected readonly labels: BookkeepingWarningsLabels = inject(BOOKKEEPING_CONFIG).labels.warnings;

    /**
     * The warnings the api has about the books.
     */
    protected readonly warnings: ResourceRef<BookkeepingWarningModel[] | undefined> = resource({
        loader: async () => await this.bookkeepingService.findWarnings()
    });

    /**
     * Whether loading the warnings failed.
     */
    protected readonly failed: Signal<boolean> = computed(() => this.warnings.error() != undefined);
}