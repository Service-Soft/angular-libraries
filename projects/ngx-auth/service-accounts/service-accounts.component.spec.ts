// the DialogService renders the questions into the body, so the tests find them there.
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, Service, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { authInterceptor, AuthService, provideAuth } from '@service-soft/ngx-auth/auth';
import { DialogTestingUtilities } from 'testing/dialog';
import { FormTestingUtilities } from 'testing/form';
import { HttpTestingUtilities } from 'testing/http';
import { PopoverTestingUtilities } from 'testing/popover';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { CreatedServiceAccountApiKeyModel, McpToolSummaryModel, ServiceAccountModel } from 'zibri-contract';

import { ServiceAccountsConfigChanges } from './service-accounts-config-changes.model';
import { provideServiceAccountsConfig } from './service-accounts-config.provider';
import { ServiceAccountsComponent } from './service-accounts.component';

const API: string = 'https://api.example.com';
const ACCOUNTS: string = `${API}/service-accounts`;
const TOOLS: string = `${API}/service-account-tools`;
const TENANT_ID: string = 'tenant-1';
const HOUR: number = 3_600_000;

@Service()
class AppAuthService extends AuthService {}

@Component({ selector: 'ngx-page', template: '' })
class PageComponent {}

@Component({
    selector: 'ngx-host',
    template: '<ngx-service-accounts [canManage]="canManage()" />',
    imports: [ServiceAccountsComponent]
})
class HostComponent {
    readonly canManage: WritableSignal<boolean> = signal(true);
}

// the assistant of the team, with a key bound to the tenant, and an importer with an old key acting everywhere.
const SERVICE_ACCOUNTS: ServiceAccountModel[] = [
    {
        id: 'assistant-id',
        name: 'assistant',
        roles: [],
        tenantRoles: ['member'],
        apiKeys: [
            {
                id: 'key-1',
                name: 'Claude',
                permissions: ['tasks.read'],
                tenantId: TENANT_ID,
                createdAt: '2026-11-01T10:00:00.000Z',
                requireDpop: false
            }
        ]
    },
    {
        id: 'importer-id',
        name: 'importer',
        roles: ['user'],
        tenantRoles: [],
        apiKeys: [
            {
                id: 'key-2',
                name: 'Nightly import',
                permissions: ['tasks.read', 'tasks.write'],
                expiresAt: '2027-01-01T00:00:00.000Z',
                lastUsedAt: '2026-11-20T03:00:00.000Z',
                createdAt: '2026-10-01T10:00:00.000Z',
                requireDpop: false
            }
        ]
    }
];

const TOOLS_OF_ASSISTANT: McpToolSummaryModel[] = [
    { name: 'tasks.find', title: 'Find tasks', description: 'Finds the tasks of the team.', kind: 'read', permission: 'tasks.read' },
    { name: 'tasks.close', description: 'Proposes closing a task.', kind: 'write', permission: 'tasks.propose' }
];

const CONFIG: ServiceAccountsConfigChanges = {
    baseUrl: ACCOUNTS,
    roles: [{ label: 'User', value: 'user' }],
    tenantRoles: [{ label: 'Member', value: 'member' }, { label: 'Owner', value: 'owner' }],
    permissions: [{ label: 'Read tasks', value: 'tasks.read' }, { label: 'Write tasks', value: 'tasks.write' }]
};

function inMs(ms: number): string {
    return new Date(Date.now() + ms).toISOString();
}

/**
 * Renders the service accounts for a user logged in with tokens, who acts in a tenant, and answers the list.
 * @param config - What to change of the config of the suite, like the url of the MCP tools.
 * @param canManage - Whether the user manages the service accounts.
 * @returns The element, the fixture and the backend.
 */
async function render(
    config: ServiceAccountsConfigChanges = {},
    canManage: boolean = true
): Promise<[HTMLElement, ComponentFixture<HostComponent>, HttpTestingController]> {
    localStorage.setItem('authData', JSON.stringify({
        strategy: 'jwt',
        userId: 'user-1',
        roles: [],
        expiresAt: inMs(24 * HOUR),
        accessToken: { value: 'access-1', expirationDate: inMs(HOUR) },
        refreshToken: { value: 'refresh-1', expirationDate: inMs(24 * HOUR) },
        activeTenantId: TENANT_ID
    }));
    TestBed.configureTestingModule({
        providers: [
            provideRouter([{ path: '**', component: PageComponent }]),
            provideHttpClient(withInterceptors([authInterceptor])),
            provideHttpClientTesting(),
            provideAuth(AppAuthService, { apiUrl: `${API}/auth`, strategy: 'jwt' }),
            provideServiceAccountsConfig({ ...CONFIG, ...config })
        ]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.canManage.set(canManage);
    document.body.append(fixture.nativeElement as HTMLElement);
    // rendered without waiting for it to be stable, which it is once the list it loads arrived
    fixture.detectChanges();
    const backend: HttpTestingController = TestBed.inject(HttpTestingController);
    const list: TestRequest = await vi.waitFor(() => backend.expectOne(ACCOUNTS));
    expect(list.request.headers.get('authorization')).toBe('Bearer access-1');
    expect(list.request.headers.get('x-tenant-id')).toBe(TENANT_ID);
    list.flush(SERVICE_ACCOUNTS);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() => expect(findRows(root)).toHaveLength(2));
    return [root, fixture, backend];
}

// the service accounts, each a list item of the outer list
function findRows(root: HTMLElement): HTMLLIElement[] {
    return [...root.querySelectorAll<HTMLLIElement>('ul.grid > li')];
}

function findRow(root: HTMLElement, name: string): HTMLLIElement {
    const row: HTMLLIElement | undefined = findRows(root).find(candidate => FormTestingUtilities.getText(candidate, 'ui-heading') === name);
    if (row == undefined) {
        throw new Error(`There is no service account "${name}".`);
    }
    return row;
}

// the texts of an element as a reader reads them, a space between those of two elements
function getText(element: Element | null): string {
    if (element == undefined) {
        return '';
    }
    const walker: TreeWalker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    for (let node: Node | null = walker.nextNode(); node != undefined; node = walker.nextNode()) {
        texts.push(node.textContent ?? '');
    }
    return texts.join(' ').replaceAll(/\s+/g, ' ')
        .trim();
}

async function chooseChip(fixture: ComponentFixture<unknown>, root: HTMLElement, name: string, text: string): Promise<void> {
    const input: HTMLInputElement | null = FormTestingUtilities.findInput(root, name);
    if (input == undefined) {
        throw new Error(`There is no input named "${name}".`);
    }
    input.value = text;
    input.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    await fixture.whenStable();
    const option: HTMLElement | undefined = [...root.querySelectorAll<HTMLElement>('[role="option"]')]
        .find(candidate => candidate.textContent.trim() === text);
    if (option == undefined) {
        throw new Error(`There is no option "${text}".`);
    }
    option.click();
    await fixture.whenStable();
}

async function findQuestion(): Promise<HTMLDialogElement> {
    return await vi.waitFor(() => document.querySelector('dialog') ?? Promise.reject(new Error('no question yet')));
}

describe('ServiceAccountsComponent', () => {
    let removeModalDialogs: () => void;
    let removePopovers: () => void;

    beforeEach(() => {
        document.body.replaceChildren();
        removeModalDialogs = DialogTestingUtilities.addModalDialogs();
        // the options of the roles and the permissions open as a popover
        removePopovers = PopoverTestingUtilities.addPopovers();
    });

    afterEach(() => {
        removeModalDialogs();
        removePopovers();
        localStorage.clear();
        TestBed.inject(HttpTestingController).verify();
    });

    test('lists the service accounts with their roles and keys, never a secret, and nothing that changes them without canManage', async () => {
        const [root] = await render({}, false);
        const format: Intl.DateTimeFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

        expect(getText(root.querySelector('h2'))).toBe('Service accounts');
        expect(getText(findRow(root, 'assistant').querySelector('dl'))).toBe('Roles None Roles in this tenant Member');
        expect(getText(findRow(root, 'assistant').querySelector(':scope ul li'))).toBe(
            `Claude Permissions Read tasks Acts in This tenant only Expires Never Last used Never Created ${format.format(new Date('2026-11-01T10:00:00.000Z'))}`
        );
        expect(getText(findRow(root, 'importer').querySelector(':scope ul li dl'))).toContain(
            `Permissions Read tasks, Write tasks Acts in Every tenant of the account Expires ${format.format(new Date('2027-01-01T00:00:00.000Z'))}`
        );
        expect(root.querySelectorAll('button')).toHaveLength(0);
        // without the url of their route, the tools are neither loaded nor shown
        expect(root.textContent).not.toContain('MCP tools');
    });

    test('shows the MCP tools each service account can use, whether they read or propose changes', async () => {
        const [root, , backend] = await render({ mcpToolsBaseUrl: TOOLS }, false);

        (await vi.waitFor(() => backend.expectOne(`${TOOLS}/assistant-id`))).flush(TOOLS_OF_ASSISTANT);
        backend.expectOne(`${TOOLS}/importer-id`).flush([]);

        await vi.waitFor(() => expect(getText(findRow(root, 'assistant'))).toContain('Find tasks tasks.find Reads'));
        expect(getText(findRow(root, 'assistant'))).toContain('MCP tools it can use By its roles in the tenant you act in. A key that lists fewer permissions opens fewer of them. Find tasks tasks.find Reads tasks.close Proposes changes, which a person approves, or a rule of the app at once');
        expect(getText(findRow(root, 'importer'))).toContain('Its roles open none of the tools.');
    });

    test('creates a service account with its roles, and says so', async () => {
        const [root, fixture, backend] = await render();

        FormTestingUtilities.click(root, 'Create a service account');
        await fixture.whenStable();
        expect(document.activeElement?.getAttribute('name')).toBe('name');
        FormTestingUtilities.type(root, 'name', ' reports ');
        await chooseChip(fixture, root, 'tenantRoles', 'Owner');
        FormTestingUtilities.click(root.querySelector('form') ?? root, 'Save');
        const create: TestRequest = await vi.waitFor(() => backend.expectOne({ method: 'POST', url: ACCOUNTS }));
        // with the one platform role offered, which a new account starts with
        expect(create.request.body).toEqual({ name: 'reports', roles: ['user'], tenantRoles: ['owner'] });
        create.flush({ id: 'reports-id', name: 'reports', roles: ['user'], tenantRoles: ['owner'], apiKeys: [] });

        await vi.waitFor(() => expect(findRows(root)).toHaveLength(3));
        expect(findRows(root).map(row => FormTestingUtilities.getText(row, 'ui-heading'))).toEqual(['assistant', 'importer', 'reports']);
        expect(FormTestingUtilities.getText(root, '[role="status"]')).toBe('The service account reports was created.');
        expect(root.querySelector('form')).toBeNull();
    });

    // an app offering its AI assistant one role and nothing else, which the form chooses for it
    test('offers no platform roles when the app offers none, and starts with the one role it offers', async () => {
        const [root, fixture, backend] = await render({ roles: [], tenantRoles: [{ label: 'Assistant', value: 'member' }] });

        FormTestingUtilities.click(root, 'Create a service account');
        await fixture.whenStable();
        expect(root.querySelector('form [name="roles"]')).toBeNull();
        // the roles in the tenant alone take the whole row, not one of its two columns
        expect(root.querySelector('form ui-input-chips')?.classList).toContain('sm:col-span-2');
        FormTestingUtilities.type(root, 'name', 'helper');
        FormTestingUtilities.click(root.querySelector('form') ?? root, 'Save');
        const create: TestRequest = await vi.waitFor(() => backend.expectOne({ method: 'POST', url: ACCOUNTS }));

        expect(create.request.body).toEqual({ name: 'helper', roles: [], tenantRoles: ['member'] });
        // and no line of platform roles for the accounts holding none
        expect(getText(findRow(root, 'assistant'))).not.toContain('Roles None');
        // by its name, as the app offers it no longer
        expect(getText(findRow(root, 'importer'))).toContain('Roles user');
    });

    test('offers no change of the roles when the app offers no roles to choose from', async () => {
        const [root] = await render({ roles: [], tenantRoles: [] });

        for (const row of findRows(root)) {
            expect(getText(row)).toContain('Add an API key');
            expect(getText(row)).not.toContain('Change the roles');
        }
    });

    test('shows the message of the api in the form when it refuses a service account', async () => {
        const [root, fixture, backend] = await render();

        FormTestingUtilities.click(root, 'Create a service account');
        await fixture.whenStable();
        FormTestingUtilities.type(root, 'name', 'assistant');
        FormTestingUtilities.click(root.querySelector('form') ?? root, 'Save');
        (await vi.waitFor(() => backend.expectOne({ method: 'POST', url: ACCOUNTS }))).flush(
            { name: 'ConflictError', message: 'A user with this email exists already.', paragraphs: ['A user with this email exists already.'] },
            { status: 409, statusText: 'Conflict' }
        );

        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, 'form [role="alert"] p')).toBe('A user with this email exists already.'));
        expect(findRows(root)).toHaveLength(2);
    });

    test('changes the roles of a service account', async () => {
        const [root, fixture, backend] = await render();
        const row: HTMLLIElement = findRow(root, 'assistant');

        FormTestingUtilities.click(row, 'Change the roles');
        await fixture.whenStable();
        await chooseChip(fixture, row, 'roles', 'User');
        FormTestingUtilities.click(row, 'Save');
        const update: TestRequest = await vi.waitFor(() => backend.expectOne({ method: 'PUT', url: `${ACCOUNTS}/assistant-id/roles` }));
        expect(update.request.body).toEqual({ roles: ['user'], tenantRoles: ['member'] });
        update.flush({ ...SERVICE_ACCOUNTS[0], roles: ['user'] });

        await vi.waitFor(() => expect(getText(findRow(root, 'assistant').querySelector('dl'))).toBe('Roles User Roles in this tenant Member'));
        expect(FormTestingUtilities.getText(root, '[role="status"]')).toBe('The roles of assistant were saved.');
    });

    test('adds a key bound to the tenant, shows its secret once with a button that copies it, and hides it when the user is done', async () => {
        const writeText: (text: string) => Promise<void> = vi.fn(async () => await Promise.resolve());
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
        const [root, fixture, backend] = await render();
        const row: HTMLLIElement = findRow(root, 'assistant');

        FormTestingUtilities.click(row, 'Add an API key');
        await fixture.whenStable();
        expect(FormTestingUtilities.findInput(row, 'bindToTenant')?.checked).toBe(true);
        expect(FormTestingUtilities.findInput(row, 'requireDpop')?.checked).toBe(false);
        FormTestingUtilities.type(row, 'apiKeyName', 'Assistant of the team');
        await chooseChip(fixture, row, 'permissions', 'Read tasks');
        FormTestingUtilities.click(row, 'Save');
        const create: TestRequest = await vi.waitFor(() => backend.expectOne({ method: 'POST', url: `${ACCOUNTS}/assistant-id/api-keys` }));
        expect(create.request.body).toEqual({ name: 'Assistant of the team', permissions: ['tasks.read'], tenantId: TENANT_ID, requireDpop: false });
        const created: CreatedServiceAccountApiKeyModel = {
            apiKey: { id: 'key-3', name: 'Assistant of the team', permissions: ['tasks.read'], tenantId: TENANT_ID, createdAt: '2026-11-26T10:00:00.000Z', requireDpop: false },
            key: 'zibri_secret-of-the-assistant'
        };
        create.flush(created);

        await vi.waitFor(() => expect(getText(findRow(root, 'assistant'))).toContain('zibri_secret-of-the-assistant'));
        expect(getText(findRow(root, 'assistant'))).toContain('You won\'t see it again');
        expect(document.activeElement?.getAttribute('data-action')).toBe('copy');
        FormTestingUtilities.click(findRow(root, 'assistant'), 'Copy the key');
        await vi.waitFor(() => expect(FormTestingUtilities.getText(root, '[role="status"]')).toBe('The key was copied.'));
        expect(writeText).toHaveBeenCalledWith('zibri_secret-of-the-assistant');
        expect(findRow(root, 'assistant').querySelectorAll(':scope ul li')).toHaveLength(2);

        FormTestingUtilities.click(findRow(root, 'assistant'), 'Done');
        await fixture.whenStable();
        expect(root.textContent).not.toContain('zibri_secret-of-the-assistant');
        Reflect.deleteProperty(navigator, 'clipboard');
    });

    test('revokes a key once the user confirmed it', async () => {
        const [root, fixture, backend] = await render();

        FormTestingUtilities.click(findRow(root, 'importer').querySelector(':scope ul li') ?? root, 'Revoke');
        const question: HTMLDialogElement = await findQuestion();
        expect(FormTestingUtilities.getText(question, 'h2')).toBe('Revoke the API key Nightly import?');
        FormTestingUtilities.click(question, 'Revoke');
        HttpTestingUtilities.flushNoContent(await vi.waitFor(() => backend.expectOne({ method: 'DELETE', url: `${ACCOUNTS}/importer-id/api-keys/key-2` })));

        await vi.waitFor(() => expect(getText(findRow(root, 'importer'))).toContain('It has no API key yet.'));
        await fixture.whenStable();
        expect(FormTestingUtilities.getText(root, '[role="status"]')).toBe('The API key Nightly import was revoked.');
    });

    test('deletes a service account once the user confirmed it, and nothing while they cancel', async () => {
        const [root, fixture, backend] = await render();

        FormTestingUtilities.click(findRow(root, 'importer'), 'Delete');
        const cancelled: HTMLDialogElement = await findQuestion();
        expect(FormTestingUtilities.getText(cancelled, 'h2')).toBe('Delete the service account importer?');
        FormTestingUtilities.click(cancelled, 'Cancel');
        await fixture.whenStable();
        backend.expectNone({ method: 'DELETE' });
        cancelled.remove();

        FormTestingUtilities.click(findRow(root, 'importer'), 'Delete');
        FormTestingUtilities.click(await findQuestion(), 'Delete');
        HttpTestingUtilities.flushNoContent(await vi.waitFor(() => backend.expectOne({ method: 'DELETE', url: `${ACCOUNTS}/importer-id` })));

        await vi.waitFor(() => expect(findRows(root)).toHaveLength(1));
        expect(FormTestingUtilities.getText(root, '[role="status"]')).toBe('The service account importer was deleted.');
    });
});