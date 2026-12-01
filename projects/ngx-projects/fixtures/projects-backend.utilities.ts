import { HttpRequest } from '@angular/common/http';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { Provider } from '@angular/core';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { FakeWebsocket } from 'testing/websocket';
import { PROJECT_BOARD_WEBSOCKET_EVENT, ProjectBoardMessageModel, ProjectBoardModel, ProjectCallerAccessModel, ProjectWithAccessModel, TaskModel } from 'zibri-contract';

import { BOARD, COMMENTS, FAIR, GRACE_SHARE, IDS, MEMBER_ACCESS, PROJECTS, PROJECTS_BASE_URL, RECURRING_TASKS, SHARED_USERS, TASKS, TENANT_CALENDAR, TEXTS_DETAILS, USERS, WEBSITE, WEBSITE_CALENDAR } from './projects.fixtures';

/**
 * A backend for the specs and stories that answers like the projects routes and their websocket would, from the
 * fixtures. An answer is named by the method and the path of its request, like 'GET /api/projects/<id>/board', and may
 * name values of the query the request needs to have, like 'GET /api/projects?includeArchived=true'. The answer naming
 * the most values a request has wins.
 */
export abstract class ProjectsBackendUtilities {
    /**
     * Gets the answers of the routes from the fixtures: the projects, the board, users, shares, recurring tasks and
     * calendar of the website, and the tasks with their comments.
     * @param access - What the caller may do on the website, which its board and the website answer. A caller without
     * full access, like a guest, gets the users without their emails. A member who writes every project by default.
     * @returns The answers.
     */
    static getAnswers(access: ProjectCallerAccessModel = MEMBER_ACCESS): Record<string, FakeAnswer> {
        const users: object[] = access.fullAccess ? USERS : SHARED_USERS;
        const board: ProjectBoardModel = { ...BOARD, users: access.fullAccess ? USERS : SHARED_USERS, access };
        const website: ProjectWithAccessModel = { ...WEBSITE, access };
        const tasks: [string, FakeAnswer][] = TASKS.map(task => [
            `GET ${PROJECTS_BASE_URL}/tasks/${task.id}`,
            { status: 200, body: task.id === IDS.texts ? TEXTS_DETAILS : { ...task, changeSets: [] } }
        ]);
        const comments: [string, FakeAnswer][] = TASKS.map(task => [
            `GET ${PROJECTS_BASE_URL}/tasks/${task.id}/comments`,
            { status: 200, body: task.id === IDS.texts ? COMMENTS : { items: [], totalAmount: 0, users: [] } }
        ]);
        return {
            [`GET ${PROJECTS_BASE_URL}`]: this.getPage(PROJECTS),
            [`GET ${PROJECTS_BASE_URL}?includeArchived=true`]: this.getPage(
                [...PROJECTS, FAIR].sort((a, b) => a.name.localeCompare(b.name))
            ),
            [`GET ${PROJECTS_BASE_URL}/${IDS.website}`]: { status: 200, body: website },
            [`GET ${PROJECTS_BASE_URL}/${IDS.website}/board`]: { status: 200, body: board },
            [`GET ${PROJECTS_BASE_URL}/${IDS.website}/users`]: { status: 200, body: users },
            [`GET ${PROJECTS_BASE_URL}/${IDS.website}/shares`]: { status: 200, body: [GRACE_SHARE] },
            [`GET ${PROJECTS_BASE_URL}/${IDS.website}/recurring-tasks`]: { status: 200, body: RECURRING_TASKS },
            [`GET ${PROJECTS_BASE_URL}/${IDS.website}/calendar`]: { status: 200, body: WEBSITE_CALENDAR },
            [`GET ${PROJECTS_BASE_URL}/calendar`]: { status: 200, body: TENANT_CALENDAR },
            ...Object.fromEntries(tasks),
            ...Object.fromEntries(comments)
        };
    }

    /**
     * Gets the answer of a page of a list that holds all of its items.
     * @param items - The items.
     * @returns The answer, a PaginationResult.
     */
    static getPage(items: object[]): FakeAnswer {
        return { status: 200, body: { items, totalAmount: items.length } };
    }

    /**
     * Gets the answer of a task, as the api writes it.
     * @param task - The task.
     * @returns The answer.
     */
    static getTask(task: TaskModel): FakeAnswer {
        return { status: 200, body: task };
    }

    /**
     * Creates the websocket of the board subscriptions, which answers subscribing to and unsubscribing from a board, and
     * pushes the changes given right after a board was subscribed to, like the change of another user.
     * @param changes - The changes the board gets live.
     * @returns The fake websocket, whose createClient goes into provideWebsocketConfig.
     */
    static createWebsocket(changes: ProjectBoardMessageModel[] = []): FakeWebsocket {
        const websocket: FakeWebsocket = new FakeWebsocket();
        websocket.answer('projects:subscribe', body => {
            // after the answer, as the server sends the changes once the subscription is stored
            setTimeout(() => {
                for (const change of changes) {
                    websocket.push(PROJECT_BOARD_WEBSOCKET_EVENT, change);
                }
            });
            return { data: body };
        });
        websocket.answer('projects:unsubscribe', body => ({ data: body }));
        return websocket;
    }

    /**
     * Finds the answer of a request.
     * @param request - The request.
     * @param answers - The answers, by the method, the path and the values of the query they need.
     * @returns The answer naming the most values of the query of the request, or undefined for none.
     */
    static findAnswer(request: HttpRequest<unknown>, answers: Record<string, FakeAnswer>): FakeAnswer | undefined {
        const url: URL = new URL(request.urlWithParams, document.baseURI);
        const matching: [URL, FakeAnswer][] = Object.entries(answers).flatMap(([key, answer]): [URL, FakeAnswer][] => {
            const [method, path = ''] = key.split(' ');
            const keyUrl: URL = new URL(path, document.baseURI);
            const isMatch: boolean = method === request.method
                && keyUrl.pathname === url.pathname
                && [...keyUrl.searchParams].every(([name, value]) => url.searchParams.get(name) === value);
            return isMatch ? [[keyUrl, answer]] : [];
        });
        const best: [URL, FakeAnswer] | undefined = matching.reduce<[URL, FakeAnswer] | undefined>((found, candidate) => {
            return found == undefined || [...candidate[0].searchParams].length > [...found[0].searchParams].length ? candidate : found;
        }, undefined);
        return best?.[1];
    }

    /**
     * Provides a backend that answers requests itself, right away, so a story shows the state they lead to once it
     * rendered. The answers of a story replace those of its meta, see HttpTestingUtilities.provideBackend.
     * @param answers - What to answer.
     * @returns The provider. A request it has no answer for fails with 404.
     */
    static provideAnswers(answers: Record<string, FakeAnswer>): Provider {
        return HttpTestingUtilities.provideBackend(request => this.findAnswer(request, answers));
    }

    /**
     * Answers every open request of a HttpTestingController there is an answer for.
     * @param controller - The controller of the test.
     * @param answers - What to answer.
     * @returns The requests it answered, to check what they sent. Requests without an answer stay open.
     */
    static flushAll(controller: HttpTestingController, answers: Record<string, FakeAnswer>): TestRequest[] {
        const requests: TestRequest[] = controller.match(request => this.findAnswer(request, answers) != undefined);
        for (const request of requests) {
            const answer: FakeAnswer = this.findAnswer(request.request, answers) ?? { status: 404 };
            // eslint-disable-next-line unicorn/no-null -- an answer without a body is null, as the browser hands it over
            request.flush(answer.body ?? null, { status: answer.status, statusText: answer.status < 400 ? 'OK' : 'Error' });
        }
        return requests;
    }
}