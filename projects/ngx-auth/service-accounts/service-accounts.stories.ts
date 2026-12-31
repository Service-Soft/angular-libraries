import { HttpRequest, provideHttpClient, withInterceptors } from '@angular/common/http';
import { Service } from '@angular/core';
import { provideRouter } from '@angular/router';
import { authInterceptor, AuthService, provideAuth } from '@service-soft/ngx-auth/auth';
import { applicationConfig, Meta, StoryObj } from '@storybook/angular';
import { DomTestingUtilities } from 'testing/dom';
import { FakeAnswer, HttpTestingUtilities } from 'testing/http';
import { McpToolSummaryModel, ServiceAccountApiKeyModel, ServiceAccountModel } from 'zibri-contract';

import { ServiceAccountsConfigChanges } from './service-accounts-config-changes.model';
import { provideServiceAccountsConfig } from './service-accounts-config.provider';
import { ServiceAccountsComponent } from './service-accounts.component';

@Service()
class StoryAuthService extends AuthService {}

const TENANT_ID: string = 'tenant-1';

const ACCOUNTS_PATH: string = '/api/service-accounts';

const TOOLS_PATH: string = '/api/service-account-tools';

const READ_TASKS: string = 'tasks.read';

const PROPOSE_TASKS: string = 'tasks.propose';

// the assistant of the team, with a key bound to the tenant, and an importer acting in every tenant.
const SERVICE_ACCOUNTS: ServiceAccountModel[] = [
    {
        id: 'assistant-id',
        name: 'assistant',
        roles: [],
        tenantRoles: ['member'],
        apiKeys: [
            {
                id: 'key-1',
                name: 'Claude of the team',
                permissions: [READ_TASKS, PROPOSE_TASKS],
                tenantId: TENANT_ID,
                lastUsedAt: '2026-11-25T09:30:00.000Z',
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
                permissions: [READ_TASKS],
                expiresAt: '2027-01-01T00:00:00.000Z',
                createdAt: '2026-10-01T10:00:00.000Z',
                requireDpop: true
            }
        ]
    }
];

const TOOLS: McpToolSummaryModel[] = [
    { name: 'tasks.find', title: 'Find tasks', description: 'Finds the tasks of the team.', kind: 'read', permission: READ_TASKS },
    { name: 'tasks.close', title: 'Close a task', description: 'Proposes closing a task.', kind: 'write', permission: PROPOSE_TASKS }
];

const CONFIG: ServiceAccountsConfigChanges = {
    baseUrl: ACCOUNTS_PATH,
    roles: [{ label: 'User', value: 'user' }],
    tenantRoles: [{ label: 'Member', value: 'member' }, { label: 'Owner', value: 'owner' }],
    permissions: [
        { label: 'Read tasks', value: READ_TASKS },
        { label: 'Propose changes of tasks', value: PROPOSE_TASKS }
    ]
};

// what the AuthService finds in the browser when the app starts: a login of Ada, who acts in her team.
async function startLoggedIn(): Promise<object> {
    localStorage.setItem('authData', JSON.stringify({
        strategy: 'cookie',
        userId: 'user-1',
        roles: [],
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        activeTenantId: TENANT_ID,
        user: {
            id: 'user-1',
            email: 'ada@example.com',
            kind: 'person',
            memberships: [{ tenantId: TENANT_ID, permissions: [] }],
            platformPermissions: []
        }
    }));
    return await Promise.resolve({});
}

// a text of the body as the api reads it, empty for anything else
function readString(body: unknown, key: string): string {
    const value: unknown = Reflect.get(new Object(body), key);
    return typeof value === 'string' ? value : '';
}

// texts of the body as the api reads them, leaving out anything else
function readStrings(body: unknown, key: string): string[] {
    const value: unknown = Reflect.get(new Object(body), key);
    return Array.isArray(value) ? value.filter((item: unknown) => typeof item === 'string') : [];
}

/**
 * Answers like the routes of the service accounts and of their MCP tools would, keeping what the story changes.
 * @param initial - The service accounts it starts with.
 * @returns The provider of the backend.
 */
function provideBackend(initial: ServiceAccountModel[]): ReturnType<typeof HttpTestingUtilities.provideBackend> {
    let serviceAccounts: ServiceAccountModel[] = structuredClone(initial);
    let created: number = 0;
    return HttpTestingUtilities.provideBackend((request: HttpRequest<unknown>): FakeAnswer | undefined => {
        const path: string[] = new URL(request.url, document.baseURI).pathname.split('/').slice(3);
        const [id, child, childId] = path;
        // what the cookie login sends with every request that changes something
        if (request.url.endsWith('/api/auth/csrf-token')) {
            return { status: 200, body: { csrfToken: 'story-csrf-token' } };
        }
        if (request.url.includes(TOOLS_PATH)) {
            return { status: 200, body: serviceAccounts.find(serviceAccount => serviceAccount.id === id)?.tenantRoles.length ? TOOLS : [] };
        }
        switch (`${request.method} ${path.length}`) {
            case 'GET 0': {
                return { status: 200, body: serviceAccounts };
            }
            case 'POST 0': {
                const serviceAccount: ServiceAccountModel = {
                    id: `account-${++created}`,
                    name: readString(request.body, 'name'),
                    roles: readStrings(request.body, 'roles'),
                    tenantRoles: readStrings(request.body, 'tenantRoles'),
                    apiKeys: []
                };
                serviceAccounts = [...serviceAccounts, serviceAccount];
                return { status: 200, body: serviceAccount };
            }
            case 'PUT 2': {
                serviceAccounts = serviceAccounts.map(serviceAccount => serviceAccount.id === id
                    ? {
                        ...serviceAccount,
                        roles: readStrings(request.body, 'roles'),
                        tenantRoles: readStrings(request.body, 'tenantRoles')
                    }
                    : serviceAccount);
                return { status: 200, body: serviceAccounts.find(serviceAccount => serviceAccount.id === id) };
            }
            case 'POST 2': {
                const apiKey: ServiceAccountApiKeyModel = {
                    id: `key-${++created}`,
                    name: readString(request.body, 'name'),
                    permissions: readStrings(request.body, 'permissions'),
                    tenantId: Reflect.get(new Object(request.body), 'tenantId') === TENANT_ID ? TENANT_ID : undefined,
                    createdAt: new Date().toISOString(),
                    requireDpop: Reflect.get(new Object(request.body), 'requireDpop') === true
                };
                serviceAccounts = serviceAccounts.map(serviceAccount => serviceAccount.id === id
                    ? { ...serviceAccount, apiKeys: [...serviceAccount.apiKeys, apiKey] }
                    : serviceAccount);
                return { status: 200, body: { apiKey, key: 'zibri_3q2-7wEAAAB6tSeyxNfLtB9kWqQ2cVd0mYpZrA' } };
            }
            case 'DELETE 3': {
                if (child !== 'api-keys' || childId == undefined) {
                    return undefined;
                }
                serviceAccounts = serviceAccounts.map(serviceAccount => serviceAccount.id === id
                    ? { ...serviceAccount, apiKeys: serviceAccount.apiKeys.filter(apiKey => apiKey.id !== childId) }
                    : serviceAccount);
                return { status: 204 };
            }
            case 'DELETE 1': {
                serviceAccounts = serviceAccounts.filter(serviceAccount => serviceAccount.id !== id);
                return { status: 204 };
            }
            default: {
                return undefined;
            }
        }
    });
}

function provideStory(serviceAccounts: ServiceAccountModel[], config: ServiceAccountsConfigChanges): ReturnType<typeof applicationConfig> {
    return applicationConfig({
        providers: [
            provideRouter([]),
            provideHttpClient(withInterceptors([authInterceptor])),
            provideAuth(StoryAuthService, { apiUrl: '/api/auth', strategy: 'cookie' }),
            provideBackend(serviceAccounts),
            provideServiceAccountsConfig({ ...CONFIG, ...config })
        ]
    });
}

const meta: Meta<ServiceAccountsComponent> = {
    title: 'Auth/Service accounts',
    component: ServiceAccountsComponent,
    loaders: [startLoggedIn],
    render: args => ({
        props: args,
        template: '<ngx-service-accounts class="max-w-4xl" [canManage]="canManage" />'
    })
};
export default meta;

type Story = StoryObj<ServiceAccountsComponent>;

// creates service accounts, changes their roles, adds and revokes keys and deletes them, with the MCP tools of each.
export const List: Story = {
    args: { canManage: true },
    decorators: [provideStory(SERVICE_ACCOUNTS, { mcpToolsBaseUrl: TOOLS_PATH })]
};

// lists the service accounts without the controls that change them, like without `service-accounts.manage`.
export const ReadOnly: Story = {
    args: { canManage: false },
    decorators: [provideStory(SERVICE_ACCOUNTS, { mcpToolsBaseUrl: TOOLS_PATH })]
};

// an app without the MCP plugin, which shows no tools.
export const WithoutMcpTools: Story = {
    args: { canManage: true },
    decorators: [provideStory(SERVICE_ACCOUNTS, {})]
};

export const Empty: Story = {
    args: { canManage: true },
    decorators: [provideStory([], { mcpToolsBaseUrl: TOOLS_PATH })]
};

// an app offering roles in the tenant only, like the one role of its AI assistant: the dialog creating an account
// shows that field alone. The dialogs render into the body, beside the canvas.
export const OnlyTenantRoles: Story = {
    args: { canManage: true },
    decorators: [provideStory(SERVICE_ACCOUNTS, { roles: [] })],
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'button', 'Create a service account')).click();
        await DomTestingUtilities.waitForElement(document, 'dialog[open] select[name="tenantRoles"]');
    }
};

// a key just added to the assistant in its dialog, whose secret shows once.
export const NewApiKey: Story = {
    args: { canManage: true },
    decorators: [provideStory(SERVICE_ACCOUNTS, { mcpToolsBaseUrl: TOOLS_PATH })],
    play: async ({ canvasElement }) => {
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(canvasElement, 'tbody button', 'assistant')).click();
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(document, 'dialog[open] button', 'Add an API key')).click();
        // the form of the key, a dialog over the one of the account
        const form: HTMLDialogElement = await DomTestingUtilities.waitForElement(document, 'dialog[open]:has(select[name="permissions"])');
        const name: HTMLInputElement = await DomTestingUtilities.waitForElement(form, 'input[name="name"]');
        name.value = 'Assistant of the support';
        name.dispatchEvent(new Event('input'));
        // the field is named at its native select
        const combobox: string = 'ui-input-multi-select:has(select[name="permissions"]) [role="combobox"]';
        (await DomTestingUtilities.waitForElement<HTMLElement>(form, combobox)).click();
        (await DomTestingUtilities.waitForElement<HTMLElement>(form, '[role="option"]', 'Read tasks')).click();
        // chosen as a property of the native option, not an attribute
        const select: HTMLSelectElement = await DomTestingUtilities.waitForElement(form, 'select[name="permissions"]');
        for (let attempt: number = 0; attempt < 50 && select.selectedOptions.length === 0; attempt++) {
            await new Promise(resolve => setTimeout(resolve, 20));
        }
        (await DomTestingUtilities.waitForElement<HTMLButtonElement>(form, 'button[type="submit"]')).click();
        await DomTestingUtilities.waitForElement(document, 'dialog[open] [data-action="copy"]');
    }
};