import { HttpClient } from '@angular/common/http';
import { inject, Service, Signal, signal, WritableSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApprovalActorKind, ApprovalDecisionInputModel, ApprovalDecisionModel, ApprovalRequestDetailsModel, ApprovalRequestModel, ApprovalRequestStatus, NewApprovalRequestModel, PaginationResult } from 'zibri-contract';

import { ApprovalRequestsConfig } from './approval-requests-config.model';
import { APPROVAL_REQUESTS_CONFIG } from './approval-requests-config.provider';
import { ApprovalRequestsQuery } from './approval-requests-query.model';

/**
 * The query of a request for a page of approval requests.
 */
type RequestsParams = Record<string, string | number>;

/**
 * Sends the requests of the approval request routes at the baseUrl of provideApprovalRequestsConfig: `GET /` for a page
 * of requests, `POST /` to propose one, `GET /:id` for one with its decision, and `POST /:id/approve` and
 * `POST /:id/reject` to decide one. It answers the models of zibri-contract, with their dates as Date. It needs HttpClient, from provideHttpClient. Extend it
 * to show the names of users instead of their ids, and provide your class in its place.
 */
@Service()
export class ApprovalRequestService {
    /**
     * Sends the requests.
     */
    protected readonly http: HttpClient = inject(HttpClient);

    private readonly config: ApprovalRequestsConfig = inject(APPROVAL_REQUESTS_CONFIG);

    private readonly lastDecisionSignal: WritableSignal<ApprovalRequestDetailsModel | undefined> = signal(undefined);

    /**
     * The last request this service approved or rejected, with its decision, or undefined before the first. Read it in
     * the params of a resource of the pending count, which then loads again after every decision of the app.
     */
    readonly lastDecision: Signal<ApprovalRequestDetailsModel | undefined> = this.lastDecisionSignal.asReadonly();

    /**
     * Loads a page of the approval requests, the latest proposed first.
     * @param query - The page, and the status and action to filter by.
     * @returns The requests of the page, and how many match on all pages together.
     */
    async resolveRequests(query: ApprovalRequestsQuery): Promise<PaginationResult<ApprovalRequestModel>> {
        const params: RequestsParams = {
            page: query.page,
            limit: query.limit,
            ...query.status == undefined ? {} : { status: query.status },
            ...query.action == undefined ? {} : { action: query.action }
        };
        const page: PaginationResult<ApprovalRequestModel> = await firstValueFrom(
            this.http.get<PaginationResult<ApprovalRequestModel>>(this.resolveUrl(), { params })
        );
        return { ...page, items: page.items.map(request => this.toRequest(request)) };
    }

    /**
     * Loads how many requests wait for a decision, like for a count badge on a link to them.
     * @returns The number of pending requests.
     */
    async resolvePendingCount(): Promise<number> {
        const page: PaginationResult<ApprovalRequestModel> = await this.resolveRequests({
            page: 1,
            limit: 1,
            status: ApprovalRequestStatus.PENDING
        });
        return page.totalAmount;
    }

    /**
     * Loads a request and its decision.
     * @param id - The id of the request.
     * @returns The request, and its decision or null while there is none.
     */
    async resolveRequest(id: string): Promise<ApprovalRequestDetailsModel> {
        return this.toDetails(await firstValueFrom(this.http.get<ApprovalRequestDetailsModel>(this.resolveUrl(id))));
    }

    /**
     * Proposes an action as the logged in user, which runs once a person with its permission approves it. Rejects with
     * the error of the request when the api refuses it, like for a user without the permission to propose it, or an
     * input the action doesn't take.
     * @param request - The name of the action, what it runs with, and why it is proposed.
     * @returns The request proposed, with no decision yet.
     */
    async propose(request: NewApprovalRequestModel): Promise<ApprovalRequestDetailsModel> {
        return this.toDetails(await firstValueFrom(this.http.post<ApprovalRequestDetailsModel>(this.resolveUrl(), request)));
    }

    /**
     * Approves a request, which runs its action in the name of the logged in user. Rejects with the error of the
     * request when the api refuses it, like for a request that changed since it was proposed, one the user proposed
     * themselves, or one that takes a second factor.
     * @param id - The id of the request.
     * @param input - The note for the proposer.
     * @returns The request, and its decision with the result or the error of its action.
     */
    async approve(id: string, input: ApprovalDecisionInputModel): Promise<ApprovalRequestDetailsModel> {
        return await this.decide(id, this.config.paths.approve, input);
    }

    /**
     * Rejects a request, whose action then never runs. Rejects with the error of the request when the api refuses it.
     * @param id - The id of the request.
     * @param input - The note for the proposer, like why it was rejected.
     * @returns The request, and its decision.
     */
    async reject(id: string, input: ApprovalDecisionInputModel): Promise<ApprovalRequestDetailsModel> {
        return await this.decide(id, this.config.paths.reject, input);
    }

    /**
     * Resolves the name shown for who or what proposed or decided a request.
     * @param name - The id of the user, or the name of the part of the application or of the policy.
     * @param kind - Whether a user, the system or a policy it is.
     * @returns The id or name as it is by default. Override it to show the name of a user instead of their id.
     */
    resolveActorName(name: string, kind: ApprovalActorKind): string | Promise<string> {
        // the default needs only the name. The kind is there for an override, which looks up only the ids of users.
        void kind;
        return name;
    }

    private async decide(id: string, path: string, input: ApprovalDecisionInputModel): Promise<ApprovalRequestDetailsModel> {
        const details: ApprovalRequestDetailsModel = this.toDetails(
            await firstValueFrom(this.http.post<ApprovalRequestDetailsModel>(this.resolveUrl(id, path), input))
        );
        this.lastDecisionSignal.set(details);
        return details;
    }

    private resolveUrl(...segments: string[]): string {
        if (this.config.baseUrl == undefined) {
            throw new Error('The ApprovalRequestService needs the url of the approval request routes of your api. '
                + 'Add provideApprovalRequestsConfig({ baseUrl }) to the providers of your app.');
        }
        return [this.config.baseUrl, ...segments.map(segment => encodeURIComponent(segment))].join('/');
    }

    // the dates arrive as the strings of json, which the models of zibri-contract declare as Date.
    private toDetails(details: ApprovalRequestDetailsModel): ApprovalRequestDetailsModel {
        return {
            request: this.toRequest(details.request),
            decision: details.decision == undefined ? details.decision : this.toDecision(details.decision)
        };
    }

    private toRequest(request: ApprovalRequestModel): ApprovalRequestModel {
        return { ...request, proposedAt: new Date(request.proposedAt), expiresAt: new Date(request.expiresAt) };
    }

    private toDecision(decision: ApprovalDecisionModel): ApprovalDecisionModel {
        return { ...decision, decidedAt: new Date(decision.decidedAt) };
    }
}