/* eslint-disable unicorn/no-null -- the api answers null for every value a row doesn't have, which the fixtures mirror */
import { ChangeSetType, ProjectBoardModel, ProjectCalendarModel, ProjectCalendarSyncTargetModel, ProjectCallerAccessModel, ProjectColumnModel, ProjectModel, ProjectShareModel, ProjectWithSummaryModel, ProjectUserModel, RecurringTaskModel, TaskCommentModel, TaskCommentPageModel, TaskLabelModel, TaskModel } from 'zibri-contract';

import { WEB_DAV_IDS } from '../../ngx-web-dav/fixtures/web-dav.fixtures';

// The projects of a small agency as the projects routes of zibri answer them: internal ones, Internal > Marketing >
// SEO blog, and the ones of its customers, External > Customer GmbH > Website, which is shared with Grace of the
// customer as a commenter, and an archived one. The website has a board of three columns, the last one of done tasks,
// with five tasks, one of them overdue and one a part of another, three labels and comments. Its recurring tasks are a
// yearly filing, a monthly report and a paused weekly backup, and it takes the holidays of its customer's state. Dates
// are the strings of json, as the api writes them.

/**
 * The url the specs and stories have the projects routes at.
 */
export const PROJECTS_BASE_URL: string = '/api/projects';

const TENANT_ID: string = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';

/**
 * The ids of the rows of the fixtures, by what they are.
 */
export const IDS: Record<
    'jane' | 'john' | 'grace' | 'office' | 'internal' | 'marketing' | 'seoBlog' | 'external' | 'customer' | 'website' | 'fair'
    | 'todo' | 'doing' | 'done' | 'bug' | 'design' | 'content' | 'texts' | 'photos' | 'privacy' | 'hosting' | 'imprint'
    | 'question' | 'answer' | 'filing' | 'report' | 'backup' | 'nextcloud' | 'officeServer',
    string
> = {
    jane: 'a1000000-0000-4000-8000-000000000001',
    john: 'a1000000-0000-4000-8000-000000000002',
    grace: 'a1000000-0000-4000-8000-000000000003',
    office: 'b2000000-0000-4000-8000-000000000008',
    internal: 'b2000000-0000-4000-8000-000000000001',
    marketing: 'b2000000-0000-4000-8000-000000000002',
    seoBlog: 'b2000000-0000-4000-8000-000000000003',
    external: 'b2000000-0000-4000-8000-000000000004',
    customer: 'b2000000-0000-4000-8000-000000000005',
    website: 'b2000000-0000-4000-8000-000000000006',
    fair: 'b2000000-0000-4000-8000-000000000007',
    todo: 'c3000000-0000-4000-8000-000000000001',
    doing: 'c3000000-0000-4000-8000-000000000002',
    done: 'c3000000-0000-4000-8000-000000000003',
    bug: 'd4000000-0000-4000-8000-000000000001',
    design: 'd4000000-0000-4000-8000-000000000002',
    content: 'd4000000-0000-4000-8000-000000000003',
    texts: 'e5000000-0000-4000-8000-000000000001',
    photos: 'e5000000-0000-4000-8000-000000000002',
    privacy: 'e5000000-0000-4000-8000-000000000003',
    hosting: 'e5000000-0000-4000-8000-000000000004',
    imprint: 'e5000000-0000-4000-8000-000000000005',
    question: 'f6000000-0000-4000-8000-000000000001',
    answer: 'f6000000-0000-4000-8000-000000000002',
    filing: 'a7000000-0000-4000-8000-000000000001',
    report: 'a7000000-0000-4000-8000-000000000002',
    backup: 'a7000000-0000-4000-8000-000000000003',
    // the WebDAV connections of the agency, as the fixtures of ngx-web-dav answer them
    nextcloud: WEB_DAV_IDS.nextcloud,
    officeServer: WEB_DAV_IDS.officeServer
};

/**
 * The users who see the website, with their emails, as a member who sees every project gets them.
 */
export const USERS: ProjectUserModel[] = [
    { id: IDS.jane, name: 'Jane Doe', email: 'jane@agency.example' },
    { id: IDS.john, name: 'John Smith', email: 'john@agency.example' },
    { id: IDS.grace, name: 'Grace Miller', email: 'grace@customer.example' }
];

/**
 * The same users as a guest gets them: by name, without their emails.
 */
export const SHARED_USERS: ProjectUserModel[] = USERS.map(({ id, name }) => ({ id, name }));

/**
 * Creates a project.
 * @param id - Its id.
 * @param name - Its name.
 * @param parentId - The project it is below, or null.
 * @returns The project, not archived and with nothing of a calendar of its own.
 */
function createProject(id: string, name: string, parentId: string | null): ProjectModel {
    return {
        id,
        tenantId: TENANT_ID,
        name,
        description: null,
        parentId,
        archivedAt: null,
        workingWeekdays: null,
        holidayCalendarId: null,
        nonWorkingDay: null
    };
}

/**
 * The website of the customer, whose board the fixtures have.
 */
export const WEBSITE: ProjectModel = {
    ...createProject(IDS.website, 'Website', IDS.customer),
    description: 'The relaunch of the website before the trade fair.',
    holidayCalendarId: 'de-nw'
};

/**
 * Adds what is open on a project, as `GET /` lists it.
 * @param project - The project.
 * @param openTaskCount - How many of its tasks are open.
 * @param openTaskDueDays - The due days of those that have one.
 * @param shareCount - How many people it is shared with.
 * @returns The project as listed.
 */
function list(
    project: ProjectModel,
    openTaskCount: number = 0,
    openTaskDueDays: string[] = [],
    shareCount: number = 0
): ProjectWithSummaryModel {
    return { ...project, openTaskCount, openTaskDueDays, shareCount };
}

/**
 * The website as `GET /` lists it to a member: the four open tasks of its board, the privacy policy overdue since
 * 2026-11-20 and the texts due on 2027-03-01, and shared with Grace.
 */
export const LISTED_WEBSITE: ProjectWithSummaryModel = list(
    WEBSITE,
    4,
    ['2026-11-20T00:00:00.000Z', '2027-03-01T00:00:00.000Z'],
    1
);

/**
 * The projects that aren't archived, by name, as `GET /` answers them to a member.
 */
export const PROJECTS: ProjectWithSummaryModel[] = [
    list(createProject(IDS.customer, 'Customer GmbH', IDS.external)),
    list(createProject(IDS.external, 'External', null)),
    list(createProject(IDS.internal, 'Internal', null)),
    list(
        {
            ...createProject(IDS.marketing, 'Marketing', IDS.internal),
            description: 'The **campaigns** of the agency and its [blog](https://example.com/blog): everything that goes out to '
                + 'customers and the press, from the newsletter to the posts about the trade fair and the people behind the projects.'
        },
        1,
        ['2026-12-01T00:00:00.000Z']
    ),
    list({ ...createProject(IDS.office, 'Office', null), description: 'Supplies, the coffee machine and the plants.' }),
    list(createProject(IDS.seoBlog, 'SEO blog', IDS.marketing), 2),
    LISTED_WEBSITE
];

/**
 * The project of the last trade fair, archived.
 */
export const FAIR: ProjectWithSummaryModel = list({
    ...createProject(IDS.fair, 'Trade fair 2025', IDS.internal),
    archivedAt: '2025-10-01T09:00:00.000Z'
});

/**
 * Creates a column of the board of the website.
 * @param id - Its id.
 * @param name - Its name.
 * @param position - Its place.
 * @param isDone - Whether its tasks are done.
 * @returns The column.
 */
function createColumn(id: string, name: string, position: number, isDone: boolean): ProjectColumnModel {
    return { id, tenantId: TENANT_ID, projectId: IDS.website, name, position, isDone };
}

/**
 * The columns of the board, in their order.
 */
export const COLUMNS: ProjectColumnModel[] = [
    createColumn(IDS.todo, 'To do', 1, false),
    createColumn(IDS.doing, 'Doing', 2, false),
    createColumn(IDS.done, 'Done', 3, true)
];

/**
 * The labels of the website, by name, each in a color token of ui.
 */
export const LABELS: TaskLabelModel[] = [
    { id: IDS.bug, tenantId: TENANT_ID, projectId: IDS.website, name: 'Bug', color: 'error' },
    { id: IDS.content, tenantId: TENANT_ID, projectId: IDS.website, name: 'Content', color: 'primary' },
    { id: IDS.design, tenantId: TENANT_ID, projectId: IDS.website, name: 'Design', color: 'secondary' }
];

/**
 * Creates a task of the website.
 * @param id - Its id.
 * @param columnId - Its column.
 * @param position - Its place in the column.
 * @param title - Its title.
 * @returns The task, without a due date, assignees, labels and change sets.
 */
function createTask(id: string, columnId: string, position: number, title: string): TaskModel {
    return {
        id,
        tenantId: TENANT_ID,
        projectId: IDS.website,
        columnId,
        title,
        description: null,
        position,
        dueOn: null,
        assigneeIds: [],
        labelIds: [],
        doneAt: null,
        parentTaskId: null,
        recurringTaskId: null
    };
}

/**
 * The texts of the services pages, assigned to Jane, due in March 2027.
 */
export const TEXTS: TaskModel = {
    ...createTask(IDS.texts, IDS.todo, 1, 'Write the texts of the services pages'),
    description: '## What is needed\n\n- A page per service\n- A short **summary** on the home page\n\nThe old texts are in the [shared folder](https://example.com/texts).',
    // a day, as the api answers it: its midnight UTC
    dueOn: '2027-03-01T00:00:00.000Z',
    assigneeIds: [IDS.jane],
    labelIds: [IDS.content]
};

/**
 * The photos of the team, assigned to John and Grace.
 */
export const PHOTOS: TaskModel = {
    ...createTask(IDS.photos, IDS.todo, 2, 'Replace the team photos'),
    assigneeIds: [IDS.john, IDS.grace],
    labelIds: [IDS.design]
};

/**
 * The imprint, a part of the texts.
 */
export const IMPRINT: TaskModel = { ...createTask(IDS.imprint, IDS.todo, 3, 'Update the imprint'), parentTaskId: IDS.texts };

/**
 * The privacy policy, past its due date.
 */
export const PRIVACY: TaskModel = {
    ...createTask(IDS.privacy, IDS.doing, 1, 'Check the privacy policy'),
    dueOn: '2026-11-20T00:00:00.000Z',
    labelIds: [IDS.bug]
};

/**
 * The hosting, done.
 */
export const HOSTING: TaskModel = { ...createTask(IDS.hosting, IDS.done, 1, 'Set up the hosting'), doneAt: '2026-11-10T15:00:00.000Z' };

/**
 * The tasks of the board, by column and position.
 */
export const TASKS: TaskModel[] = [TEXTS, PHOTOS, IMPRINT, PRIVACY, HOSTING];

/**
 * What a member who writes every project may do on one: edit it, and see every project.
 */
export const MEMBER_ACCESS: ProjectCallerAccessModel = { role: 'editor', fullAccess: true };

/**
 * The board of the website, as `GET /:projectId/board` answers it to a member.
 */
export const BOARD: ProjectBoardModel = {
    project: WEBSITE,
    columns: COLUMNS,
    labels: LABELS,
    tasks: TASKS,
    users: USERS,
    access: MEMBER_ACCESS
};

/**
 * The texts with their change sets, as `GET /tasks/:taskId` answers them: created by Jane, then given its due date.
 */
export const TEXTS_DETAILS: TaskModel = {
    ...TEXTS,
    changeSets: [
        {
            id: 'b8000000-0000-4000-8000-000000000001',
            tenantId: TENANT_ID,
            type: ChangeSetType.CREATE,
            createdAt: '1794560400000000000',
            createdBy: IDS.jane,
            changes: [
                {
                    id: 'b9000000-0000-4000-8000-000000000001',
                    key: 'title',
                    previousValue: null,
                    newValue: TEXTS.title,
                    changeSetId: 'b8000000-0000-4000-8000-000000000001'
                }
            ],
            changeSetEntityId: IDS.texts
        },
        {
            id: 'b8000000-0000-4000-8000-000000000002',
            tenantId: TENANT_ID,
            type: ChangeSetType.UPDATE,
            createdAt: '1794646800000000000',
            createdBy: IDS.john,
            changes: [
                {
                    id: 'b9000000-0000-4000-8000-000000000002',
                    key: 'dueOn',
                    previousValue: null,
                    newValue: TEXTS.dueOn,
                    changeSetId: 'b8000000-0000-4000-8000-000000000002'
                }
            ],
            changeSetEntityId: IDS.texts
        }
    ]
};

/**
 * Grace asks about the texts.
 */
export const QUESTION: TaskCommentModel = {
    id: IDS.question,
    tenantId: TENANT_ID,
    taskId: IDS.texts,
    authorId: IDS.grace,
    text: 'Can the home page show our **opening hours** as well?',
    createdAt: '2026-11-24T10:00:00.000Z',
    editedAt: null
};

/**
 * Jane answers.
 */
export const ANSWER: TaskCommentModel = {
    id: IDS.answer,
    tenantId: TENANT_ID,
    taskId: IDS.texts,
    authorId: IDS.jane,
    text: 'Yes, below the summary.\nI add them with the texts.',
    createdAt: '2026-11-24T11:30:00.000Z',
    editedAt: '2026-11-24T11:35:00.000Z'
};

/**
 * The comments of the texts, as `GET /tasks/:taskId/comments` answers them.
 */
export const COMMENTS: TaskCommentPageModel = {
    items: [QUESTION, ANSWER],
    totalAmount: 2,
    users: SHARED_USERS.filter(user => user.id !== IDS.john)
};

/**
 * The share of the website with Grace, as a commenter.
 */
export const GRACE_SHARE: ProjectShareModel = {
    id: 'c9000000-0000-4000-8000-000000000001',
    userId: IDS.grace,
    role: 'commenter',
    sharedBy: IDS.jane,
    sharedAt: '2026-11-02T09:00:00.000Z',
    user: { id: IDS.grace, name: 'Grace Miller', email: 'grace@customer.example' }
};

/**
 * Creates a recurring task of the website.
 * @param id - Its id.
 * @param title - The title of its occurrences.
 * @param recurrence - When it is due.
 * @returns The recurring task, due at noon in Berlin, created 14 days ahead.
 */
function createRecurringTask(id: string, title: string, recurrence: RecurringTaskModel['recurrence']): RecurringTaskModel {
    return {
        id,
        tenantId: TENANT_ID,
        projectId: IDS.website,
        title,
        description: null,
        assigneeIds: [],
        labelIds: [],
        recurrence,
        // days, as the api answers them: their midnight UTC
        startsOn: '2027-01-01T00:00:00.000Z',
        timezone: 'Europe/Berlin',
        leadTimeInDays: 14,
        nonWorkingDay: null,
        pausedAt: null,
        activeFrom: '2026-11-01T00:00:00.000Z'
    };
}

/**
 * The recurring tasks of the website, by title.
 */
export const RECURRING_TASKS: RecurringTaskModel[] = [
    {
        ...createRecurringTask(IDS.backup, 'Back up the laptops', { every: 1, unit: 'week', weekdays: [5, 1] }),
        pausedAt: '2026-11-15T08:00:00.000Z'
    },
    {
        ...createRecurringTask(IDS.filing, 'File the annual return', { every: 1, unit: 'year', month: 7, dayOfMonth: 31 }),
        leadTimeInDays: 30,
        nonWorkingDay: 'previous',
        assigneeCalendars: true
    },
    createRecurringTask(
        IDS.report,
        'Send the report to the customer',
        { every: 3, unit: 'month', dayOfMonth: -1, until: '2028-12-31T00:00:00.000Z' }
    )
];

/**
 * The calendar of the agency on its Nextcloud, which the due dates of every project are written into.
 */
const AGENCY_CALENDAR: ProjectCalendarSyncTargetModel = { connectionId: IDS.nextcloud, calendarPath: 'calendars/agency/projects' };

/**
 * The working calendar of the website: the holidays of North Rhine-Westphalia, and the rest from the tenant.
 */
export const WEBSITE_CALENDAR: ProjectCalendarModel = {
    projectId: IDS.website,
    own: { workingWeekdays: null, holidayCalendarId: 'de-nw', nonWorkingDay: null, calendarSync: null, assigneeCalendars: null },
    effective: {
        workingWeekdays: [1, 2, 3, 4, 5],
        holidayCalendarId: 'de-nw',
        nonWorkingDay: 'previous',
        calendarSync: AGENCY_CALENDAR,
        assigneeCalendars: true
    },

    inherited: {
        workingWeekdays: [1, 2, 3, 4, 5],
        holidayCalendarId: null,
        nonWorkingDay: 'previous',
        calendarSync: AGENCY_CALENDAR,
        assigneeCalendars: true
    }
};

/**
 * The working calendar of the tenant: a due date on a day off moves to the working day before, and the due dates are
 * written into the calendar of the agency.
 */
export const TENANT_CALENDAR: ProjectCalendarModel = {
    projectId: null,
    own: {
        workingWeekdays: null,
        holidayCalendarId: null,
        nonWorkingDay: 'previous',
        calendarSync: { target: AGENCY_CALENDAR },
        assigneeCalendars: true
    },
    effective: {
        workingWeekdays: [1, 2, 3, 4, 5],
        holidayCalendarId: null,
        nonWorkingDay: 'previous',
        calendarSync: AGENCY_CALENDAR,
        assigneeCalendars: true
    },
    // the calendar without anything set
    inherited: {
        workingWeekdays: [1, 2, 3, 4, 5],
        holidayCalendarId: null,
        nonWorkingDay: 'keep',
        calendarSync: null,
        assigneeCalendars: false
    }
};