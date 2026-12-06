import { HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, InputSignal, linkedSignal, LOCALE_ID, resource, ResourceRef, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { APPROVAL_REQUESTS_CONFIG, ApprovalRequestsConfig, ApprovalRequestService, ApprovalRequestsLabels } from '@service-soft/ngx-approval-requests/api';
import { ChangeValueUtilities } from '@service-soft/ngx-change-sets/changes';
import { ErrorResponseUtilities } from '@service-soft/ngx-error-handling/error-response';
import { BadgeComponent } from '@service-soft/ui/badge';
import { ButtonComponent } from '@service-soft/ui/button';
import { CalloutComponent, CalloutTone } from '@service-soft/ui/callout';
import { DataListComponent, DataListItem } from '@service-soft/ui/data-list';
import { ConfirmDialogComponent, ConfirmDialogData, DialogService } from '@service-soft/ui/dialog';
import { HeadingComponent, HeadingLevel } from '@service-soft/ui/heading';
import { InputTextareaComponent } from '@service-soft/ui/input-textarea';
import { LoadingDirective } from '@service-soft/ui/loading';
import { ApprovalActorKind, ApprovalDecisionInputModel, ApprovalDecisionModel, ApprovalRequestDetailsModel, ApprovalRequestStatus, ErrorResponseBody } from 'zibri-contract';

import { ApprovalRequestChangesComponent } from './approval-request-changes.component';
import { ApprovalRequestView } from './approval-request-view.model';

// a decided request is told by its outcome; pending is never shown as one.
const OUTCOME_TONES: Record<ApprovalRequestStatus, CalloutTone> = {
    [ApprovalRequestStatus.PENDING]: 'info',
    [ApprovalRequestStatus.APPROVED]: 'success',
    [ApprovalRequestStatus.REJECTED]: 'neutral',
    [ApprovalRequestStatus.EXPIRED]: 'neutral',
    [ApprovalRequestStatus.FAILED]: 'error'
};

// the sections are headed one level below the review, and a review of level 6 has no level below.
const SECTION_LEVELS: Record<HeadingLevel, HeadingLevel> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 6 };

/**
 * The names of who proposed and who decided a request, as the ApprovalRequestService resolves them.
 */
type ActorNames = {
    /**
     * Who or what proposed it.
     */
    proposedBy: string,
    /**
     * Who or what decided it, undefined while nobody did.
     */
    decidedBy: string | undefined
};

/**
 * The review of an approval request of the api of provideApprovalRequestsConfig: what it does, who or what proposed it
 * and why, and the values it would change, each before and after. While it waits for a decision, the user approves or
 * rejects it with a note, after confirming either, and then sees the outcome, or the message of the api when it
 * refuses the decision, like for a request whose rows changed since it was proposed. The list shows it in a dialog,
 * see `APPROVAL_REQUESTS_ROUTE`, and what is projected into it shows beside its heading, like a button closing it. Or use
 * it as the component of a route
 * with the id as the parameter requestId: `{ path: 'approval-requests/:requestId', loadComponent: … }` with
 * `withComponentInputBinding()`.
 */
@Component({
    selector: 'ngx-approval-request',
    templateUrl: './approval-request.component.html',
    imports: [
        ApprovalRequestChangesComponent,
        BadgeComponent,
        ButtonComponent,
        CalloutComponent,
        DataListComponent,
        HeadingComponent,
        InputTextareaComponent,
        LoadingDirective
    ],
    host: { class: 'flex flex-col gap-6' }
})
export class ApprovalRequestComponent {
    private readonly config: ApprovalRequestsConfig = inject(APPROVAL_REQUESTS_CONFIG);
    private readonly approvalRequestService: ApprovalRequestService = inject(ApprovalRequestService);
    private readonly dialogService: DialogService = inject(DialogService);
    private readonly locale: string = inject(LOCALE_ID);
    private readonly injector: Injector = inject(Injector);

    private readonly outcome: Signal<ElementRef<HTMLElement> | undefined> = viewChild<ElementRef<HTMLElement>>('outcome');

    /**
     * The id of the request to review.
     */
    readonly requestId: InputSignal<string> = input.required<string>();

    /**
     * The texts of the review.
     */
    protected readonly labels: ApprovalRequestsLabels = this.config.labels;

    /**
     * The level of the heading of the review.
     */
    protected readonly headingLevel: HeadingLevel = this.config.headingLevel;

    /**
     * The level of the headings of its sections, one below.
     */
    protected readonly sectionLevel: HeadingLevel = SECTION_LEVELS[this.config.headingLevel];

    /**
     * The note the user sends with the decision. It starts over with another request.
     */
    protected readonly note: WritableSignal<string> = linkedSignal({ source: this.requestId, computation: () => '' });

    /**
     * Whether a decision is being sent.
     */
    protected readonly deciding: WritableSignal<boolean> = signal(false);

    /**
     * Why the api refused the last decision, its paragraphs one per line. Undefined while it refused none, and with
     * another request.
     */
    protected readonly decisionError: WritableSignal<string | undefined> = linkedSignal<string, string | undefined>({
        source: this.requestId,
        computation: () => undefined
    });

    private readonly loaded: ResourceRef<ApprovalRequestDetailsModel | undefined> = resource({
        params: () => this.requestId(),
        loader: async ({ params }) => await this.approvalRequestService.resolveRequest(params)
    });

    /**
     * Whether the request is loading.
     */
    protected readonly isLoading: Signal<boolean> = computed(() => this.loaded.isLoading());

    /**
     * That the request couldn't be loaded, or nothing while it could.
     */
    protected readonly loadingError: Signal<string> = computed(() => {
        return this.loaded.error() == undefined ? '' : this.labels.loadingRequestFailed;
    });

    // the request as it was loaded, and as a decision answered it afterwards.
    private readonly details: WritableSignal<ApprovalRequestDetailsModel | undefined> = linkedSignal(() => {
        return this.loaded.hasValue() ? this.loaded.value() : undefined;
    });

    private readonly actorNames: ResourceRef<ActorNames | undefined> = resource({
        params: () => this.details(),
        loader: async ({ params }) => await this.resolveActorNames(params)
    });

    /**
     * The request as the review shows it, undefined until it is loaded.
     */
    protected readonly view: Signal<ApprovalRequestView | undefined> = computed(() => {
        const details: ApprovalRequestDetailsModel | undefined = this.details();
        return details == undefined ? undefined : this.toView(details);
    });

    /**
     * Approves the request with the note, after the user confirmed it.
     */
    protected async approve(): Promise<void> {
        await this.decide(this.config.approveConfirmDialogData, async (id, decision) => {
            return await this.approvalRequestService.approve(id, decision);
        });
    }

    /**
     * Rejects the request with the note, after the user confirmed it.
     */
    protected async reject(): Promise<void> {
        await this.decide(this.config.rejectConfirmDialogData, async (id, decision) => {
            return await this.approvalRequestService.reject(id, decision);
        });
    }

    private async decide(
        question: ConfirmDialogData,
        send: (id: string, decision: ApprovalDecisionInputModel) => Promise<ApprovalRequestDetailsModel>
    ): Promise<void> {
        const confirmed: boolean | undefined = await this.dialogService.open<boolean>(ConfirmDialogComponent, question).closed;
        if (confirmed !== true) {
            return;
        }
        this.deciding.set(true);
        this.decisionError.set(undefined);
        try {
            const note: string = this.note().trim();
            this.details.set(await send(this.requestId(), note ? { note } : {}));
            // the buttons are gone with the pending request, which would leave focus nowhere.
            afterNextRender(() => this.outcome()?.nativeElement.focus(), { injector: this.injector });
        }
        catch (error) {
            // a refusal of the api is the answer to the decision, like a request that changed since it was proposed, or
            // a second factor the user didn't give. Anything else is a mistake, which goes on to the error handler.
            if (!(error instanceof HttpErrorResponse)) {
                throw error;
            }
            this.decisionError.set(this.resolveErrorMessage(error));
        }
        finally {
            this.deciding.set(false);
        }
    }

    private resolveErrorMessage(error: HttpErrorResponse): string {
        const body: ErrorResponseBody | undefined = ErrorResponseUtilities.findErrorResponseBody(error);
        if (body == undefined) {
            return this.labels.decisionFailed;
        }
        return body.paragraphs.length ? body.paragraphs.join('\n') : body.message;
    }

    private async resolveActorNames(details: ApprovalRequestDetailsModel | undefined): Promise<ActorNames | undefined> {
        if (details == undefined) {
            return undefined;
        }
        const decision: ApprovalDecisionModel | null = details.decision;
        const [proposedBy, decidedBy] = await Promise.all([
            this.approvalRequestService.resolveActorName(details.request.proposedBy, details.request.proposedByKind),
            decision == undefined ? undefined : this.approvalRequestService.resolveActorName(decision.decidedBy, decision.decidedByKind)
        ]);
        return { proposedBy, decidedBy };
    }

    private toView(details: ApprovalRequestDetailsModel): ApprovalRequestView {
        const { request, decision } = details;
        // the names may come from a request, until then the actor shows that something is still coming.
        const names: ActorNames | undefined = this.actorNames.hasValue() ? this.actorNames.value() : undefined;
        const items: DataListItem[] = [
            { label: this.labels.action, value: this.config.actions[request.action] ?? request.action },
            { label: this.labels.proposedBy, value: this.getActor(names?.proposedBy, request.proposedByKind) },
            { label: this.labels.proposedAt, value: this.formatDate(request.proposedAt) },
            { label: this.labels.expiresAt, value: this.formatDate(request.expiresAt) },
            { label: this.labels.reason, value: request.reason ?? undefined }
        ];
        return {
            summary: request.summary,
            status: this.labels.statuses[request.status],
            statusColor: this.config.statusColors[request.status],
            isPending: request.status === ApprovalRequestStatus.PENDING,
            outcome: this.labels.outcomes[request.status],
            outcomeTone: OUTCOME_TONES[request.status],
            items: this.findShownItems(items),
            rows: request.changes.map(change => ({ entity: change.entity, id: change.id ?? this.labels.newRow, changes: change.changes })),
            decisionItems: decision == undefined
                ? []
                : this.findShownItems([
                    { label: this.labels.decidedBy, value: this.getActor(names?.decidedBy, decision.decidedByKind) },
                    { label: this.labels.decidedAt, value: this.formatDate(decision.decidedAt) },
                    { label: this.labels.note, value: decision.note ?? undefined },
                    { label: this.labels.error, value: decision.error ?? undefined }
                ])
        };
    }

    // the data list shows the label of a value that isn't there, like a request without a reason.
    private findShownItems(items: DataListItem[]): DataListItem[] {
        return items.filter(item => item.value != undefined);
    }

    private getActor(name: string | undefined, kind: ApprovalActorKind): string {
        return `${name ?? '…'} (${this.labels.actorKinds[kind]})`;
    }

    private formatDate(date: Date): string {
        return ChangeValueUtilities.formatDate(date, this.config.dateFormat, this.locale);
    }
}