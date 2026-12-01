import { Component, computed, inject, linkedSignal, LOCALE_ID, resource, ResourceRef, Signal, signal, WritableSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APPROVAL_REQUESTS_CONFIG, ApprovalRequestsConfig, ApprovalRequestService, ApprovalRequestsLabels, ApprovalRequestsQuery } from '@service-soft/ngx-approval-requests/api';
import { ChangeValueUtilities } from '@service-soft/ngx-change-sets/changes';
import { BadgeComponent } from '@service-soft/ui/badge';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LinkComponent } from '@service-soft/ui/link';
import { PaginationComponent } from '@service-soft/ui/pagination';
import { ApprovalRequestModel, ApprovalRequestStatus, PaginationResult } from 'zibri-contract';

import { ApprovalRequestListItem } from './approval-request-list-item.model';

const EMPTY_PAGE: PaginationResult<ApprovalRequestModel> = { items: [], totalAmount: 0 };

/**
 * The approval requests of the api of provideApprovalRequestsConfig, the latest proposed first, a page at a time:
 * `<ngx-approval-requests />`. It shows the pending ones at first, and filters by status and, with the actions of the
 * config, by action. Each request links to its review, at its id below the reviewPath of the config.
 */
@Component({
    selector: 'ngx-approval-requests',
    templateUrl: './approval-requests.component.html',
    imports: [BadgeComponent, InputSelectComponent, LinkComponent, PaginationComponent, RouterLink],
    host: { class: 'block' }
})
export class ApprovalRequestsComponent {
    private readonly config: ApprovalRequestsConfig = inject(APPROVAL_REQUESTS_CONFIG);

    private readonly approvalRequestService: ApprovalRequestService = inject(ApprovalRequestService);

    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The texts of the list.
     */
    protected readonly labels: ApprovalRequestsLabels = this.config.labels;

    /**
     * How many requests a page has.
     */
    protected readonly pageSize: number = this.config.pageSize;

    /**
     * The statuses to filter by.
     */
    protected readonly statusOptions: InputOption<ApprovalRequestStatus>[] = Object.values(ApprovalRequestStatus)
        .map(status => ({ label: this.labels.statuses[status], value: status }));

    /**
     * The actions to filter by, from the config. Without any, there is no filter of the action.
     */
    protected readonly actionOptions: InputOption<string>[] = Object.entries(this.config.actions)
        .map(([value, label]) => ({ label, value }));

    /**
     * The status whose requests show, undefined for every status.
     */
    protected readonly status: WritableSignal<ApprovalRequestStatus | undefined> = signal(ApprovalRequestStatus.PENDING);

    /**
     * The action whose requests show, undefined for every action.
     */
    protected readonly action: WritableSignal<string | undefined> = signal(undefined);

    /**
     * The page that shows. It starts over when a filter changes.
     */
    protected readonly page: WritableSignal<number> = linkedSignal({
        source: () => [this.status(), this.action()],
        computation: () => 1
    });

    /**
     * The page of requests from the api.
     */
    protected readonly requests: ResourceRef<PaginationResult<ApprovalRequestModel>> = resource({
        params: (): ApprovalRequestsQuery => ({ page: this.page(), limit: this.pageSize, status: this.status(), action: this.action() }),
        loader: async ({ params }) => await this.approvalRequestService.resolveRequests(params),
        defaultValue: EMPTY_PAGE
    });

    // reading the value of a resource that failed throws.
    private readonly result: Signal<PaginationResult<ApprovalRequestModel>> = computed(() => {
        return this.requests.hasValue() ? this.requests.value() : EMPTY_PAGE;
    });

    /**
     * The requests of the page.
     */
    protected readonly items: Signal<ApprovalRequestListItem[]> = computed(() => this.result().items.map(request => this.toItem(request)));

    /**
     * How many requests match the filters on all pages together.
     */
    protected readonly totalAmount: Signal<number> = computed(() => this.result().totalAmount);

    private toItem(request: ApprovalRequestModel): ApprovalRequestListItem {
        return {
            id: request.id,
            summary: request.summary,
            link: this.config.reviewPath ? [this.config.reviewPath, request.id] : [request.id],
            action: this.config.actions[request.action] ?? request.action,
            status: this.labels.statuses[request.status],
            statusColor: this.config.statusColors[request.status],
            proposedAt: ChangeValueUtilities.formatDate(request.proposedAt, this.config.dateFormat, this.locale),
            proposedAtIso: request.proposedAt.toISOString()
        };
    }
}