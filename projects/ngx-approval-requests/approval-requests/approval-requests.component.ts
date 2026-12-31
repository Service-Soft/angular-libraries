import { afterRenderEffect, Component, computed, inject, linkedSignal, LOCALE_ID, model, ModelSignal, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { faXmark } from '@fortawesome/free-solid-svg-icons/faXmark';
import { APPROVAL_REQUESTS_CONFIG, ApprovalRequestsConfig, ApprovalRequestService, ApprovalRequestsLabels, ApprovalRequestsQuery } from '@service-soft/ngx-approval-requests/api';
import { ApprovalRequestComponent } from '@service-soft/ngx-approval-requests/approval-request';
import { ChangeValueUtilities } from '@service-soft/ngx-change-sets/changes';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { DialogComponent } from '@service-soft/ui/dialog';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { InputOption } from '@service-soft/ui/input';
import { InputSelectComponent } from '@service-soft/ui/input-select';
import { LinkComponent } from '@service-soft/ui/link';
import { PaginationComponent } from '@service-soft/ui/pagination';
import { ApprovalRequestModel, ApprovalRequestStatus, PaginationResult } from 'zibri-contract';

import { ApprovalRequestListItem } from './approval-request-list-item.model';

const EMPTY_PAGE: PaginationResult<ApprovalRequestModel> = { items: [], totalAmount: 0 };

/**
 * The approval requests of the api of provideApprovalRequestsConfig, the latest proposed first, a page at a time:
 * `<ngx-approval-requests [requestId]="requestId" />`. It shows the pending ones at first, and filters by status and,
 * with the actions of the config, by action. Each request links to its review at `<reviewPath>/<id>` below the route of
 * the list, see `APPROVAL_REQUESTS_ROUTE`, which shows the review of `requestId` in a dialog over the list. Closing the
 * dialog goes back to the list, which loads again after a decision.
 */
@Component({
    selector: 'ngx-approval-requests',
    templateUrl: './approval-requests.component.html',
    imports: [
        IconComponent,
        ApprovalRequestComponent,
        BadgeComponent,
        ButtonComponent,
        DialogComponent,
        InputSelectComponent,
        LinkComponent,
        PaginationComponent,
        RouterLink
    ],
    host: { class: 'block' }
})
export class ApprovalRequestsComponent {
    /**
     * The icon of the button that closes the dialog.
     */
    protected readonly closeIcon: IconDefinition = faXmark;

    /**
     * The id of the request whose review is open in a dialog over the list, like from the route
     * `<reviewPath>/:requestId` of `APPROVAL_REQUESTS_ROUTE`. Set without that route, closing the dialog sets it to
     * undefined.
     */
    readonly requestId: ModelSignal<string | undefined> = model<string>();

    private readonly config: ApprovalRequestsConfig = inject(APPROVAL_REQUESTS_CONFIG);

    private readonly approvalRequestService: ApprovalRequestService = inject(ApprovalRequestService);

    private readonly locale: string = inject(LOCALE_ID);

    private readonly router: Router = inject(Router);

    private readonly route: ActivatedRoute = inject(ActivatedRoute);

    private readonly reviewDialog: Signal<DialogComponent> = viewChild.required<DialogComponent>('reviewDialog');

    private reviewDialogOpen: boolean = false;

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
        params: (): ApprovalRequestsQuery => {
            // loads again after each decision of the app, like one in the dialog over the list
            this.approvalRequestService.lastDecision();
            return { page: this.page(), limit: this.pageSize, status: this.status(), action: this.action() };
        },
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

    /**
     * The summary of the request open over the list, which names its dialog before the review loaded, when it is on the
     * page.
     */
    protected readonly openSummary: Signal<string | undefined> = computed(() => {
        return this.result().items.find(request => request.id === this.requestId())?.summary;
    });

    constructor() {
        // after rendering, as the dialog is a child of the view
        afterRenderEffect(() => {
            const open: boolean = this.requestId() != undefined;
            if (open === this.reviewDialogOpen) {
                return;
            }
            this.reviewDialogOpen = open;
            if (open) {
                this.reviewDialog().open();
            }
            else {
                this.reviewDialog().close();
            }
        });
    }

    /**
     * Goes back to the list once the dialog of a review closed, by its button or by escape: from the route
     * `<reviewPath>/:requestId` to the route of the list, with the query params and the fragment of the url. A review
     * opened without that route only sets `requestId` to undefined.
     */
    protected async reviewClosed(): Promise<void> {
        this.reviewDialogOpen = false;
        if (this.requestId() == undefined) {
            return;
        }
        if (!this.route.snapshot.paramMap.has('requestId')) {
            this.requestId.set(undefined);
            return;
        }
        // the route of APPROVAL_REQUESTS_ROUTE consumed `<reviewPath>/<requestId>`, two segments, as reviewPath is one.
        await this.router.navigate(['../..'], { relativeTo: this.route, queryParamsHandling: 'preserve', preserveFragment: true });
    }

    private toItem(request: ApprovalRequestModel): ApprovalRequestListItem {
        return {
            id: request.id,
            summary: request.summary,
            link: [this.config.reviewPath, request.id],
            action: this.config.actions[request.action] ?? request.action,
            status: this.labels.statuses[request.status],
            statusColor: this.config.statusColors[request.status],
            proposedAt: ChangeValueUtilities.formatDate(request.proposedAt, this.config.dateFormat, this.locale),
            proposedAtIso: request.proposedAt.toISOString()
        };
    }
}