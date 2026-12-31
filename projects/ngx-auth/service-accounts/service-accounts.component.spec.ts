// the DialogService renders the dialogs into the body, so the tests find them there.
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { Component, Service, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { authInterceptor, AuthService, provideAuth } from '@service-soft/ngx-auth/auth';
import { DialogTestingUtilities } from 'testing/dialog';
import { DomTestingUtilities } from 'testing/dom';
import { ErrorHandlerTestingUtilities } from 'testing/error-handler';
import { FormTestingUtilities } from 'testing/form';
import { HttpTestingUtilities } from 'testing/http';
import { PopoverTestingUtilities } from 'testing/popover';
import { ResizeObserverTestingUtilities } from 'testing/resize-observer';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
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
 * @param errors - The list the errors the app reports are added to.
 * @returns The element, the fixture and the backend.
 */
async function render(
    config: ServiceAccountsConfigChanges = {},
    canManage: boolean = true,
    errors: unknown[] = []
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
            provideServiceAccountsConfig({ ...CONFIG, ...config }),
            ErrorHandlerTestingUtilities.provideErrorList(errors)
        ]
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    fixture.componentInstance.canManage.set(canManage);
    document.body.append(fixture.nativeElement as HTMLElement);
    // rendered without waiting for it to be stable, which it is once the list it loads arrived
    fixture.detectChanges();
    const backend: HttpTestingController = TestBed.inject(HttpTestingController);
    const list: TestRequest = await answerList(backend);
    expect(list.request.headers.get('authorization')).toBe('Bearer access-1');
    expect(list.request.headers.get('x-tenant-id')).toBe(TENANT_ID);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    await vi.waitFor(() => expect(findRows(root)).toHaveLength(2));
    return [root, fixture, backend];
}

// the api has no route of one service account, so the table and a dialog closing after a change load the list.
async function answerList(backend: HttpTestingController, serviceAccounts: ServiceAccountModel[] = SERVICE_ACCOUNTS): Promise<TestRequest> {
    const list: TestRequest = await vi.waitFor(() => {
        TestBed.tick();
        return backend.expectOne({ method: 'GET', url: ACCOUNTS });
    });
    list.flush(serviceAccounts);
    return list;
}

// the texts of the cells of each row, a space between two cells, without the header each cell repeats for small screens
function findRows(root: HTMLElement): string[] {
    return [...root.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('td > :not([aria-hidden])')].map(cell => getText(cell))
        .filter(text => text !== '')
        .join(' '));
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

// the dialog on top, the one of an account below a question or a form of a key
function findDialog(): HTMLDialogElement {
    const dialog: HTMLDialogElement | undefined = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
    if (dialog == undefined) {
        throw new Error('No dialog is open.');
    }
    return dialog;
}

async function waitForDialog(heading: string): Promise<HTMLDialogElement> {
    return await vi.waitFor(() => {
        TestBed.tick();
        expect(FormTestingUtilities.getText(findDialog(), 'h2')).toBe(heading);
        return findDialog();
    });
}

// opens the dialog of an account, and waits for its keys
async function open(root: HTMLElement, name: string): Promise<HTMLDialogElement> {
    DomTestingUtilities.findButton(root.querySelector('tbody') ?? root, name).click();
    const dialog: HTMLDialogElement = await waitForDialog(name);
    await vi.waitFor(() => {
        TestBed.tick();
        expect(dialog.querySelector('ngx-service-account-api-keys-field ui-list')).not.toBeNull();
    });
    return dialog;
}

// saves once the form saw the change, which enables its button
async function save(dialog: HTMLDialogElement): Promise<void> {
    const button: HTMLButtonElement = await vi.waitFor(() => {
        TestBed.tick();
        const saveButton: HTMLButtonElement = DomTestingUtilities.findButton(dialog, 'Save');
        expect(saveButton.disabled).toBe(false);
        return saveButton;
    });
    button.click();
}

// the field is named at its native select, which hands focus on to the combobox
async function chooseOption(root: HTMLElement, name: string, text: string): Promise<void> {
    const combobox: HTMLElement = await vi.waitFor(() => {
        TestBed.tick();
        return root.querySelector(`select[name="${name}"]`)?.closest('ui-input-multi-select')
            ?.querySelector<HTMLElement>('[role="combobox"]')
            ?? Promise.reject(new Error(`There is no multi select named "${name}".`));
    });
    combobox.click();
    const option: HTMLElement = await vi.waitFor(() => {
        TestBed.tick();
        return [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(candidate => candidate.textContent.trim() === text)
            ?? Promise.reject(new Error(`There is no option "${text}".`));
    });
    option.click();
    TestBed.tick();
}

describe('ServiceAccountsComponent', () => {
    beforeEach(() => {
        document.body.replaceChildren();
        onTestFinished(DialogTestingUtilities.addModalDialogs());
        // the options of the roles and the permissions open as a popover
        onTestFinished(PopoverTestingUtilities.addPopovers());
        onTestFinished(ResizeObserverTestingUtilities.addResizeObservers());
    });

    afterEach(() => {
        localStorage.clear();
        TestBed.inject(HttpTestingController).verify();
    });

    test('lists the service accounts with their roles and keys, never a secret, and nothing that changes them without canManage', async () => {
        const [root] = await render({}, false);
        const format: Intl.DateTimeFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

        expect(getText(root.querySelector('h2'))).toBe('Service accounts');
        expect(getText(root.querySelector('thead'))).toBe('Name Roles Roles in this tenant API keys');
        expect(findRows(root)).toEqual(['assistant None Member 1', 'importer User None 1']);
        expect(DomTestingUtilities.findButtons(root, 'Create a service account')).toHaveLength(0);
        expect(root.querySelector('button[aria-label^="Delete"]')).toBeNull();

        const dialog: HTMLDialogElement = await open(root, 'importer');
        expect(getText(dialog.querySelector('ui-list-item'))).toBe(
            `Nightly import Permissions Read tasks, Write tasks Acts in Every tenant of the account Expires ${format.format(new Date('2027-01-01T00:00:00.000Z'))} Last used ${format.format(new Date('2026-11-20T03:00:00.000Z'))} Created ${format.format(new Date('2026-10-01T10:00:00.000Z'))}`
        );
        expect(DomTestingUtilities.findButtons(dialog, 'Add an API key')).toHaveLength(0);
        expect(DomTestingUtilities.findButtons(dialog, 'Revoke')).toHaveLength(0);
        // without the url of their route, the tools are neither loaded nor shown
        expect(dialog.textContent).not.toContain('MCP tools');
        FormTestingUtilities.click(dialog, 'Close');
    });

    test('shows the MCP tools a service account can use in its dialog, whether they read or propose changes', async () => {
        const [root, , backend] = await render({ mcpToolsBaseUrl: TOOLS }, false);

        const dialog: HTMLDialogElement = await open(root, 'assistant');
        (await vi.waitFor(() => backend.expectOne(`${TOOLS}/assistant-id`))).flush(TOOLS_OF_ASSISTANT);

        await vi.waitFor(() => {
            TestBed.tick();
            expect(getText(dialog)).toContain('MCP tools it can use By its roles in the tenant you act in. A key that lists fewer permissions opens fewer of them. Find tasks tasks.find Reads tasks.close Proposes changes, which a person approves, or a rule of the app at once');
        });
        FormTestingUtilities.click(dialog, 'Close');
    });

    test('creates a service account with its roles, starting with the one platform role offered', async () => {
        const [root, , backend] = await render();

        FormTestingUtilities.click(root, 'Create a service account');
        const dialog: HTMLDialogElement = await waitForDialog('Create a service account');
        await vi.waitFor(() => expect(FormTestingUtilities.findInput(dialog, 'name')).not.toBeNull());
        // keys are added to an account once it is created
        expect(dialog.querySelector('ngx-service-account-api-keys-field')).toBeNull();
        FormTestingUtilities.type(dialog, 'name', ' reports ');
        await chooseOption(dialog, 'tenantRoles', 'Owner');
        await save(dialog);
        const create: TestRequest = await vi.waitFor(() => backend.expectOne({ method: 'POST', url: ACCOUNTS }));
        expect(create.request.body).toEqual({ name: 'reports', roles: ['user'], tenantRoles: ['owner'] });
        create.flush({ id: 'reports-id', name: 'reports', roles: ['user'], tenantRoles: ['owner'], apiKeys: [] });

        await answerList(backend, [...SERVICE_ACCOUNTS, { id: 'reports-id', name: 'reports', roles: ['user'], tenantRoles: ['owner'], apiKeys: [] }]);
        await vi.waitFor(() => expect(findRows(root)).toEqual(['assistant None Member 1', 'importer User None 1', 'reports User Owner 0']));
    });

    // an app offering its AI assistant one role and nothing else, which the form chooses for it
    test('offers no platform roles when the app offers none, and starts with the one role it offers', async () => {
        const [root, , backend] = await render({ roles: [], tenantRoles: [{ label: 'Assistant', value: 'member' }] });

        // no column of platform roles
        expect(getText(root.querySelector('thead'))).toBe('Name Roles in this tenant API keys Actions');
        FormTestingUtilities.click(root, 'Create a service account');
        const dialog: HTMLDialogElement = await waitForDialog('Create a service account');
        await vi.waitFor(() => expect(FormTestingUtilities.findInput(dialog, 'name')).not.toBeNull());
        expect(dialog.querySelector('[name="roles"]')).toBeNull();
        FormTestingUtilities.type(dialog, 'name', 'helper');
        await save(dialog);
        const create: TestRequest = await vi.waitFor(() => backend.expectOne({ method: 'POST', url: ACCOUNTS }));

        expect(create.request.body).toEqual({ name: 'helper', roles: [], tenantRoles: ['member'] });
        create.flush({ id: 'helper-id', name: 'helper', roles: [], tenantRoles: ['member'], apiKeys: [] });
        await answerList(backend);
    });

    test('hands what the api refuses of a new service account to the error handler, and keeps its dialog open', async () => {
        const errors: unknown[] = [];
        const [root, , backend] = await render({}, true, errors);

        FormTestingUtilities.click(root, 'Create a service account');
        const dialog: HTMLDialogElement = await waitForDialog('Create a service account');
        await vi.waitFor(() => expect(FormTestingUtilities.findInput(dialog, 'name')).not.toBeNull());
        FormTestingUtilities.type(dialog, 'name', 'assistant');
        await save(dialog);
        (await vi.waitFor(() => backend.expectOne({ method: 'POST', url: ACCOUNTS }))).flush(
            { name: 'ConflictError', message: 'A service account with this name exists already.', paragraphs: ['A service account with this name exists already.'] },
            { status: 409, statusText: 'Conflict' }
        );

        await vi.waitFor(() => expect(errors).toHaveLength(1));
        expect(findDialog()).toBe(dialog);
    });

    test('changes the roles of a service account, and loads the table again', async () => {
        const [root, , backend] = await render();
        const dialog: HTMLDialogElement = await open(root, 'assistant');

        // named once, as it is created, and headed by its name after that
        expect(FormTestingUtilities.findInput(dialog, 'name')).toBeNull();
        await chooseOption(dialog, 'roles', 'User');
        await save(dialog);
        const update: TestRequest = await vi.waitFor(() => backend.expectOne({ method: 'PUT', url: `${ACCOUNTS}/assistant-id/roles` }));
        expect(update.request.body).toEqual({ roles: ['user'], tenantRoles: ['member'] });
        update.flush({ ...SERVICE_ACCOUNTS[0], roles: ['user'] });

        await answerList(backend, [{ ...SERVICE_ACCOUNTS[0], roles: ['user'] }, SERVICE_ACCOUNTS[1]]);
        await vi.waitFor(() => expect(findRows(root)[0]).toBe('assistant User Member 1'));
    });

    test('adds a key bound to the tenant, shows its secret once with a button that copies it, and loads the table again as the dialog closes', async () => {
        const writeText: (text: string) => Promise<void> = vi.fn(async () => await Promise.resolve());
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
        onTestFinished(() => {
            Reflect.deleteProperty(navigator, 'clipboard');
        });
        const [root, , backend] = await render();
        const dialog: HTMLDialogElement = await open(root, 'assistant');

        FormTestingUtilities.click(dialog, 'Add an API key');
        const form: HTMLDialogElement = await waitForDialog('Add an API key');
        await vi.waitFor(() => expect(FormTestingUtilities.findInput(form, 'bindToTenant')?.checked).toBe(true));
        expect(FormTestingUtilities.findInput(form, 'requireDpop')?.checked).toBe(false);
        FormTestingUtilities.type(form, 'name', 'Assistant of the team');
        await chooseOption(form, 'permissions', 'Read tasks');
        FormTestingUtilities.click(form.querySelector('form') ?? form, 'Add an API key');
        const create: TestRequest = await vi.waitFor(() => backend.expectOne({ method: 'POST', url: `${ACCOUNTS}/assistant-id/api-keys` }));
        expect(create.request.body).toEqual({ name: 'Assistant of the team', permissions: ['tasks.read'], tenantId: TENANT_ID, requireDpop: false });
        const created: CreatedServiceAccountApiKeyModel = {
            apiKey: { id: 'key-3', name: 'Assistant of the team', permissions: ['tasks.read'], tenantId: TENANT_ID, createdAt: '2026-11-26T10:00:00.000Z', requireDpop: false },
            key: 'zibri_secret-of-the-assistant'
        };
        create.flush(created);

        await vi.waitFor(() => {
            TestBed.tick();
            expect(getText(dialog)).toContain('zibri_secret-of-the-assistant');
        });
        expect(findDialog()).toBe(dialog);
        expect(getText(dialog)).toContain('You won\'t see it again');
        await vi.waitFor(() => expect(document.activeElement?.getAttribute('data-action')).toBe('copy'));
        FormTestingUtilities.click(dialog, 'Copy the key');
        await vi.waitFor(() => expect(FormTestingUtilities.getText(dialog, 'ngx-service-account-api-keys-field > [role="status"]')).toBe('The key was copied.'));
        expect(writeText).toHaveBeenCalledWith('zibri_secret-of-the-assistant');
        expect(dialog.querySelectorAll('ui-list-item')).toHaveLength(2);
        FormTestingUtilities.click(dialog, 'Done');
        TestBed.tick();
        expect(dialog.textContent).not.toContain('zibri_secret-of-the-assistant');

        // the key is saved already, so cancelling closes the dialog with the account as the api has it now
        FormTestingUtilities.click(dialog, 'Cancel');
        const withKey: ServiceAccountModel[] = [{ ...SERVICE_ACCOUNTS[0], apiKeys: [...SERVICE_ACCOUNTS[0].apiKeys, created.apiKey] }, SERVICE_ACCOUNTS[1]];
        await answerList(backend, withKey);
        await answerList(backend, withKey);
        await vi.waitFor(() => expect(findRows(root)[0]).toBe('assistant None Member 2'));
    });

    test('revokes a key once the user confirmed it', async () => {
        const [root, , backend] = await render();
        const dialog: HTMLDialogElement = await open(root, 'importer');

        FormTestingUtilities.click(dialog.querySelector('ui-list-item') ?? dialog, 'Revoke');
        const question: HTMLDialogElement = await waitForDialog('Revoke the API key Nightly import?');
        FormTestingUtilities.click(question, 'Revoke');
        HttpTestingUtilities.flushNoContent(await vi.waitFor(() => backend.expectOne({ method: 'DELETE', url: `${ACCOUNTS}/importer-id/api-keys/key-2` })));

        await vi.waitFor(() => {
            TestBed.tick();
            expect(dialog.querySelector('ui-list-item')).toBeNull();
        });
        expect(FormTestingUtilities.getText(dialog, 'ngx-service-account-api-keys-field > [role="status"]')).toBe('The API key Nightly import was revoked.');
        FormTestingUtilities.click(dialog, 'Cancel');
        const withoutKey: ServiceAccountModel[] = [SERVICE_ACCOUNTS[0], { ...SERVICE_ACCOUNTS[1], apiKeys: [] }];
        await answerList(backend, withoutKey);
        await answerList(backend, withoutKey);
        await vi.waitFor(() => expect(findRows(root)[1]).toBe('importer User None 0'));
    });

    test('deletes a service account once the user confirmed it', async () => {
        const [root, , backend] = await render();

        DomTestingUtilities.findButton(root, 'Delete importer').click();
        const question: HTMLDialogElement = await waitForDialog('Delete the service account importer?');
        expect(getText(question)).toContain('Its API keys are revoked');
        FormTestingUtilities.click(question, 'Delete');
        HttpTestingUtilities.flushNoContent(await vi.waitFor(() => backend.expectOne({ method: 'DELETE', url: `${ACCOUNTS}/importer-id` })));

        await answerList(backend, [SERVICE_ACCOUNTS[0]]);
        await vi.waitFor(() => expect(findRows(root)).toEqual(['assistant None Member 1']));
    });
});