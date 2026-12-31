import { MirroredFileConflict, MirroredFileModel, TenantWebDavConnectionModel, UserCalendarConnectionModel, WebDavConnectionKind } from 'zibri-contract';

// The connections of a small agency as the WebDAV connection routes of zibri answer them: its Nextcloud, which the
// due dates of its projects are written into, and the server of its office. The ids and names are the ones the
// fixtures of ngx-projects name the connections of its calendars by.

/**
 * The url the specs and stories have the WebDAV connection routes at.
 */
export const WEB_DAV_CONNECTIONS_BASE_URL: string = '/api/web-dav-connections';

/**
 * The tenant the connections belong to, the one of the fixtures of ngx-projects.
 */
export const WEB_DAV_TENANT_ID: string = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';

/**
 * The ids of the connections, by what they are.
 */
export const WEB_DAV_IDS: Record<'nextcloud' | 'officeServer', string> = {
    nextcloud: 'a8000000-0000-4000-8000-000000000001',
    officeServer: 'a8000000-0000-4000-8000-000000000002'
};

/**
 * The password the connections of the fixtures log in with.
 */
export const WEB_DAV_PASSWORD: string = 'app-password';

/**
 * The Nextcloud of the agency.
 */
export const NEXTCLOUD_CONNECTION: TenantWebDavConnectionModel = {
    id: WEB_DAV_IDS.nextcloud,
    tenantId: WEB_DAV_TENANT_ID,
    name: 'Nextcloud',
    kind: WebDavConnectionKind.NEXTCLOUD,
    url: 'https://cloud.example.com/remote.php/dav/',
    username: 'agency'
};

/**
 * The server of the office of the agency.
 */
export const OFFICE_SERVER_CONNECTION: TenantWebDavConnectionModel = {
    id: WEB_DAV_IDS.officeServer,
    tenantId: WEB_DAV_TENANT_ID,
    name: 'Office server',
    kind: WebDavConnectionKind.WEB_DAV,
    url: 'https://office.example.com/dav/',
    username: 'ada'
};

/**
 * The connections of the tenant, by name.
 */
export const WEB_DAV_CONNECTIONS: TenantWebDavConnectionModel[] = [NEXTCLOUD_CONNECTION, OFFICE_SERVER_CONNECTION];

/**
 * The url the specs and stories have the file mirror routes at.
 */
export const FILE_MIRROR_BASE_URL: string = '/api/file-mirror';

/**
 * The ids of the mirrored files in conflict, by what they are.
 */
export const MIRRORED_FILE_IDS: Record<'changed' | 'moved' | 'missing', string> = {
    changed: 'b8000000-0000-4000-8000-000000000001',
    moved: 'b8000000-0000-4000-8000-000000000002',
    missing: 'b8000000-0000-4000-8000-000000000003'
};

/**
 * The invoice of Ada Lovelace, which the customer signed in the Nextcloud before a corrected one was mirrored.
 */
export const CHANGED_MIRRORED_FILE: MirroredFileModel = {
    id: MIRRORED_FILE_IDS.changed,
    tenantId: WEB_DAV_TENANT_ID,
    sourceType: 'invoice',
    sourceId: '2026-041',
    connectionId: WEB_DAV_IDS.nextcloud,
    path: 'files/agency/Customers/Ada Lovelace/Invoices/2026-041.pdf',
    currentPath: 'files/agency/Customers/Ada Lovelace/Invoices/2026-041.pdf',
    fileId: '1843',
    etag: '"5f2c1a"',
    contentHash: '9b74c9897bac770ffc029102a200c5de',
    mirroredAt: new Date('2026-11-02T09:30:00Z'),
    conflict: MirroredFileConflict.CHANGED,
    conflictAt: new Date('2026-11-20T14:05:00Z')
};

/**
 * The invoice of Grace Hopper, which somebody moved into her archive and changed there.
 */
export const MOVED_MIRRORED_FILE: MirroredFileModel = {
    id: MIRRORED_FILE_IDS.moved,
    tenantId: WEB_DAV_TENANT_ID,
    sourceType: 'invoice',
    sourceId: '2026-038',
    connectionId: WEB_DAV_IDS.nextcloud,
    path: 'files/agency/Customers/Grace Hopper/Invoices/2026-038.pdf',
    currentPath: 'files/agency/Customers/Grace Hopper/Archive/2026-038 signed.pdf',
    fileId: '1906',
    etag: '"a1b2c3"',
    contentHash: '1f3870be274f6c49b3e31a0c6728957f',
    mirroredAt: new Date('2026-10-28T08:00:00Z'),
    conflict: MirroredFileConflict.CHANGED,
    conflictAt: new Date('2026-11-18T10:45:00Z')
};

/**
 * The report of the office server, which somebody deleted there.
 */
export const MISSING_MIRRORED_FILE: MirroredFileModel = {
    id: MIRRORED_FILE_IDS.missing,
    tenantId: WEB_DAV_TENANT_ID,
    sourceType: 'report',
    sourceId: 'q3-2026',
    connectionId: WEB_DAV_IDS.officeServer,
    path: 'Reports/2026/Q3.pdf',
    currentPath: 'Reports/2026/Q3.pdf',
    fileId: undefined,
    etag: '"e4d909"',
    contentHash: '45c48cce2e2d7fbdea1afc51c7c6ad26',
    mirroredAt: new Date('2026-10-01T06:00:00Z'),
    conflict: MirroredFileConflict.MISSING,
    conflictAt: new Date('2026-11-12T07:20:00Z')
};

/**
 * The mirrored files of the tenant in conflict, the latest first.
 */
export const MIRRORED_FILE_CONFLICTS: MirroredFileModel[] = [CHANGED_MIRRORED_FILE, MOVED_MIRRORED_FILE, MISSING_MIRRORED_FILE];

/**
 * The folder of Ada Lovelace on the Nextcloud, which the specs and stories share by link.
 */
export const SHARED_FOLDER_PATH: string = 'files/agency/Customers/Ada Lovelace';

/**
 * Where the api says the Nextcloud is used, which keeps it from being deleted.
 */
export const NEXTCLOUD_USAGES: string[] = [
    'It is the calendar of the due dates of the projects Website, SEO blog.',
    'It is the calendar of the due dates of every project that sets none of its own.'
];
/**
 * The url the specs and stories have the routes of the calendar connection of the current user at.
 */
export const CALENDAR_CONNECTION_URL: string = '/api/me/calendar-connection';

/**
 * The personal calendar of Ada Lovelace on the Nextcloud of the agency, below the url of her connection.
 */
export const CALENDAR_PATH: string = 'calendars/ada/personal';

/**
 * The connection of Ada Lovelace to her personal calendar, which works.
 */
export const CALENDAR_CONNECTION: UserCalendarConnectionModel = {
    id: 'a8000000-0000-4000-8000-000000000101',
    userId: '3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f',
    kind: WebDavConnectionKind.NEXTCLOUD,
    url: 'https://cloud.example.com/remote.php/dav/',
    username: 'ada',
    calendarPath: CALENDAR_PATH,
    // eslint-disable-next-line unicorn/no-null -- the api answers a connection that works so
    pausedAt: null,
    // eslint-disable-next-line unicorn/no-null -- the api answers a connection that works so
    pauseProblem: null
};

/**
 * The connection of Ada Lovelace, paused since her calendar was missing on the server.
 */
export const PAUSED_CALENDAR_CONNECTION: UserCalendarConnectionModel = {
    ...CALENDAR_CONNECTION,
    pausedAt: '2026-12-14T08:30:00.000Z',
    pauseProblem: 'folder'
};