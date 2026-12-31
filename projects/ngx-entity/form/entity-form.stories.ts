import { Component, inject, Injector, input, InputSignal, linkedSignal, signal, WritableSignal } from '@angular/core';
import { DateRange, EntityClass, EntityUtilities, Property, ValidateCustom } from '@service-soft/ngx-entity/entity';
import { ButtonComponent } from '@service-soft/ui/button';
import { FormComponent } from '@service-soft/ui/form';
import { Meta, StoryObj } from '@storybook/angular';
import { ValidationProblem } from 'zibri-contract';

import { EntityFormMode } from './entity-form-mode.type';
import { EntityFormComponent } from './entity-form.component';

enum ProjectStatus {
    PLANNED = 'Planned',
    RUNNING = 'Running',
    DONE = 'Done'
}

class Site {
    @Property.string({ displayName: 'Street' })
    street!: string;

    @Property.string({ displayName: 'City' })
    city!: string;
}

const OFFICES: Site[] = [{ street: 'Main street 1', city: 'Berlin' }, { street: 'Harbour road 5', city: 'Hamburg' }];

// a property of every kind of field, on three tabs.
class Project {
    @Property.string({ displayName: 'Id', omitForCreate: true, readonly: true, defaultWidths: [12, 12, 12] })
    id!: string;

    @Property.string({ displayName: 'Name', minLength: 3, position: { row: 1, order: 1 } })
    name!: string;

    @Property.string({ displayName: 'Status', enum: ProjectStatus, default: ProjectStatus.PLANNED, position: { row: 1, order: 2 } })
    status!: ProjectStatus;

    @Property.string({ displayName: 'Client', displayStyle: 'autocomplete', options: ['ACME', 'Atlas', 'Harbor'], required: false })
    client?: string;

    // next to the client, so its first field lines up with the input of the client
    @Property.array({
        displayName: 'Milestones',
        required: false,
        defaultWidths: [6, 6, 12],
        items: { type: 'string', displayStyle: 'textarea' }
    })
    milestones!: string[];

    @Property.string({ displayName: 'Description', displayStyle: 'textarea', required: false, defaultWidths: [12, 12, 12] })
    description?: string;

    @Property.number({ displayName: 'Budget', description: 'In euros', min: 0, required: false })
    budget?: number;

    @Property.number({ displayName: 'Progress', displayStyle: 'slider', format: 'integer', min: 0, max: 100 })
    progress!: number;

    @Property.date({ displayName: 'Starts', position: { tab: 2, tabName: 'Schedule', row: 1 } })
    startsAt!: Date;

    @Property.date({ displayName: 'Ends', after: project => project.startsAt, position: { tab: 2, row: 1 } })
    endsAt!: Date;

    @Property.dateRange({ displayName: 'Freeze', description: 'No releases in this time', required: false, position: { tab: 2, row: 4 } })
    freeze?: DateRange;

    @Property.boolean({ displayName: 'Public', displayStyle: 'switch', position: { tab: 2, row: 2 } })
    public!: boolean;

    @Property.boolean({ displayName: 'Reviewed by legal', mustBeChecked: project => project.public === true, position: { tab: 2, row: 2 } })
    reviewed!: boolean;

    @Property.string({
        displayName: 'Access code',
        description: 'For guests of the preview',
        password: true,
        required: false,
        position: { tab: 2, row: 3 }
    })
    accessCode?: string;

    @Property.object({ displayName: 'Site', cls: () => Site, position: { tab: 3, tabName: 'Location', row: 1 } })
    site!: Site;

    // optional: its fields are only required once one has a value
    @Property.object({ displayName: 'Second site', cls: () => Site, required: false, position: { tab: 3, row: 3 } })
    secondSite?: Site;

    @Property.object({
        displayName: 'Office',
        cls: () => Site,
        displayStyle: 'dropdown',
        options: OFFICES.map(office => ({ label: office.city, value: office })),
        position: { tab: 3, row: 2 }
    })
    office!: Site;
}

@Component({
    selector: 'ngx-project-form',
    templateUrl: './entity-form.stories.html',
    imports: [FormComponent, EntityFormComponent, ButtonComponent]
})
class ProjectFormComponent {
    readonly mode: InputSignal<EntityFormMode> = input<EntityFormMode>('create');
    readonly problems: InputSignal<ValidationProblem[]> = input<ValidationProblem[]>([]);
    readonly initial: InputSignal<Partial<Project>> = input(EntityUtilities.resolveDefaults(Project, inject(Injector)));

    readonly entity: EntityClass<Project> = Project;
    readonly value: WritableSignal<Partial<Project>> = linkedSignal(() => this.initial());
    readonly saved: WritableSignal<boolean> = signal(false);
}

const EXISTING: Partial<Project> = {
    id: '3f1c2a9e-0b7d-4c55-9a51-6c1e8f2d4b70',
    name: 'Website',
    status: ProjectStatus.RUNNING,
    milestones: ['Design approved by the client', 'Content of every page written'],
    progress: 40,
    startsAt: new Date(2026, 2, 1),
    endsAt: new Date(2026, 5, 30),
    public: false,
    reviewed: false,
    site: { street: 'Elm street 2', city: 'Munich' },
    // a copy, like the json of a server, which the select shows as its option
    office: { street: 'Harbour road 5', city: 'Hamburg' }
};

const meta: Meta<EntityFormComponent<Project>> = {
    title: 'Entity/Form',
    component: EntityFormComponent
};
export default meta;

type Story = StoryObj<EntityFormComponent<Project>>;

export const Create: Story = {
    render: () => ({ template: '<ngx-project-form />', moduleMetadata: { imports: [ProjectFormComponent] } })
};

// the id the server set shows, read only.
export const Update: Story = {
    render: () => ({
        props: { existing: EXISTING },
        template: '<ngx-project-form mode="update" [initial]="existing" />',
        moduleMetadata: { imports: [ProjectFormComponent] }
    })
};

// what zibri answered for the values it refused.
export const WithProblems: Story = {
    render: () => ({
        props: { existing: EXISTING, problems: [{ key: 'name', code: 'unique', message: 'A project with this name exists already.' }] },
        template: '<ngx-project-form mode="update" [initial]="existing" [problems]="problems" />',
        moduleMetadata: { imports: [ProjectFormComponent] }
    })
};

enum TransportKind {
    S3 = 's3',
    SFTP = 'sftp',
    NOTE = 'note'
}

class S3Settings {
    @Property.string({ displayName: 'Bucket' })
    bucket!: string;

    @Property.string({ displayName: 'Region', default: 'eu-central-1' })
    region!: string;
}

class SftpSettings {
    @Property.string({ displayName: 'Host' })
    host!: string;

    @Property.number({ displayName: 'Port', format: 'integer', min: 1, max: 65_535, default: 22 })
    port!: number;
}

// both ways of a oneOf: settings of the kind the transport picks, and zibri's { shape, value } with a select of the shape.
class Transport {
    @Property.string({ displayName: 'Name', position: { row: 1 } })
    name!: string;

    @Property.string({
        displayName: 'Kind',
        enum: TransportKind,
        enumLabels: { [TransportKind.S3]: 'S3', [TransportKind.SFTP]: 'SFTP', [TransportKind.NOTE]: 'Copied by hand' },
        position: { row: 1 }
    })
    kind!: TransportKind;

    @Property.oneOf<Transport>({
        displayName: 'Settings',
        shape: transport => transport.kind,
        position: { row: 2 },
        shapes: {
            [TransportKind.S3]: { type: 'object', cls: () => S3Settings },
            [TransportKind.SFTP]: { type: 'object', cls: () => SftpSettings },
            [TransportKind.NOTE]: {
                type: 'string',
                displayStyle: 'textarea',
                description: 'Who copies the backups, and where to',
                defaultWidths: [12, 12, 12]
            }
        }
    })
    settings!: S3Settings | SftpSettings | string;

    @Property.oneOf({
        displayName: 'Notify',
        shapeDisplayName: 'Notify by',
        shapeLabels: { email: 'Email', webhook: 'Webhook' },
        position: { row: 3 },
        shapes: {
            email: { type: 'string', format: 'email' },
            webhook: { type: 'string', description: 'Called after each backup' }
        }
    })
    notify!: { shape: 'email', value: string } | { shape: 'webhook', value: string };
}

@Component({
    selector: 'ngx-transport-form',
    templateUrl: './entity-form.stories.html',
    imports: [FormComponent, EntityFormComponent, ButtonComponent]
})
class TransportFormComponent {
    readonly mode: InputSignal<EntityFormMode> = input<EntityFormMode>('create');
    readonly problems: InputSignal<ValidationProblem[]> = input<ValidationProblem[]>([]);
    readonly initial: InputSignal<Partial<Transport>> = input(EntityUtilities.resolveDefaults(Transport, inject(Injector)));

    readonly entity: EntityClass<Transport> = Transport;
    readonly value: WritableSignal<Partial<Transport>> = linkedSignal(() => this.initial());
    readonly saved: WritableSignal<boolean> = signal(false);
}

// a value of one of several shapes: the transport picks the one of its settings, the user the one of its notification.
export const OneOf: Story = {
    render: () => ({
        props: {
            existing: {
                name: 'Nightly backups',
                kind: TransportKind.S3,
                settings: { bucket: 'backups', region: 'eu-central-1' },
                notify: { shape: 'email', value: 'ops@example.com' }
            }
        },
        template: '<ngx-transport-form mode="update" [initial]="existing" />',
        moduleMetadata: { imports: [TransportFormComponent] }
    })
};

// a line books a debit or a credit, and keeps its amounts once the entry is posted
@ValidateCustom<JournalLine>(line => (line.debit == undefined) === (line.credit == undefined)
    ? [{ property: 'debit', code: 'oneSide', message: 'Book either a debit or a credit.' }]
    : [])
class JournalLine {
    @Property.string({ displayName: 'Account', defaultWidths: [6, 6, 12] })
    account!: string;

    @Property.number({
        displayName: 'Debit',
        required: false,
        readonly: (_line, entry?: Partial<JournalEntry>) => entry?.posted === true,
        defaultWidths: [3, 3, 12]
    })
    debit?: number;

    @Property.number({
        displayName: 'Credit',
        required: false,
        readonly: (_line, entry?: Partial<JournalEntry>) => entry?.posted === true,
        defaultWidths: [3, 3, 12]
    })
    credit?: number;
}

// what a document bills, each item on two lines of fields, with a line between them
class InvoiceItem {
    @Property.string({ displayName: 'Description', defaultWidths: [12, 12, 12] })
    description!: string;

    @Property.number({ displayName: 'Net', defaultWidths: [4, 4, 6] })
    net!: number;

    @Property.number({ displayName: 'VAT rate in %', defaultWidths: [4, 4, 6] })
    rate!: number;

    @Property.string({
        displayName: 'Unit',
        displayStyle: 'dropdown',
        options: [
            { label: 'Hour', value: 'hour', description: 'Work, in quarters of an hour' },
            { label: 'Piece', value: 'piece', description: 'Goods, in whole numbers' }
        ],
        defaultWidths: [4, 4, 12]
    })
    unit!: string;
}

class Invoice {
    @Property.array({
        displayName: 'Items',
        minItems: 3,
        items: { type: 'object', cls: () => InvoiceItem, displayStyle: 'rows', divided: true, addLabel: 'Add item' }
    })
    items!: InvoiceItem[];
}

// the lines of an entry as rows of fields, between two and six of them, with their totals below
class JournalEntry {
    @Property.string({ displayName: 'Description' })
    description!: string;

    @Property.boolean({ displayName: 'Posted', displayStyle: 'switch' })
    posted!: boolean;

    @Property.array({
        displayName: 'Lines',
        minItems: 2,
        maxItems: 6,
        items: { type: 'object', cls: () => JournalLine, displayStyle: 'rows', addLabel: 'Add line' },
        summary: entry => [
            { label: 'Total debit', value: String((entry.lines ?? []).reduce((sum, line) => sum + (line.debit ?? 0), 0)) },
            { label: 'Total credit', value: String((entry.lines ?? []).reduce((sum, line) => sum + (line.credit ?? 0), 0)) }
        ]
    })
    lines!: JournalLine[];
}

@Component({
    selector: 'ngx-journal-entry-form',
    // inline, as a third use of the template the other forms share would be a duplicated string
    template: `
        <ui-form class="flex max-w-3xl flex-col gap-form-actions" (submit)="saved.set(true)">
            <ngx-entity-form [entity]="entity" [mode]="mode()" [problems]="problems()" [(value)]="value" />
            <div class="flex gap-2">
                <button ui-button type="submit">Save</button>
            </div>
        </ui-form>
        <p class="mt-4 text-body-sm text-on-surface-variant" role="status">{{ saved() ? 'Saved.' : '' }}</p>
    `,
    imports: [FormComponent, EntityFormComponent, ButtonComponent]
})
class JournalEntryFormComponent {
    readonly mode: InputSignal<EntityFormMode> = input<EntityFormMode>('create');
    readonly problems: InputSignal<ValidationProblem[]> = input<ValidationProblem[]>([]);
    readonly initial: InputSignal<Partial<JournalEntry>> = input(EntityUtilities.resolveDefaults(JournalEntry, inject(Injector)));

    readonly entity: EntityClass<JournalEntry> = JournalEntry;
    readonly value: WritableSignal<Partial<JournalEntry>> = linkedSignal(() => this.initial());
    readonly saved: WritableSignal<boolean> = signal(false);
}

// the objects of an array as rows of fields: a new entry starts with the two lines it needs.
export const Rows: Story = {
    render: () => ({ template: '<ngx-journal-entry-form />', moduleMetadata: { imports: [JournalEntryFormComponent] } })
};

// the objects of an array whose fields span several lines, with a line between them.
export const DividedRows: Story = {
    render: () => ({
        props: { entity: Invoice, value: { items: [{ description: 'Hosting', net: 49, rate: 19, unit: 'piece' }, {}, {}] } },
        template: '<ngx-entity-form class="block max-w-3xl" mode="create" [entity]="entity" [value]="value" />'
    })
};

// an entry zibri refused a line of: its problem shows at the field of the line.
export const RowsWithProblems: Story = {
    render: () => ({
        props: {
            existing: {
                description: 'Office chairs',
                posted: false,
                lines: [
                    { account: '0420', debit: 300 },
                    { account: '9999', credit: 300 }
                ]
            },
            problems: [{ key: 'lines.1.account', code: 'unknownAccount', message: 'The account 9999 does not exist.' }]
        },
        template: '<ngx-journal-entry-form mode="update" [initial]="existing" [problems]="problems" />',
        moduleMetadata: { imports: [JournalEntryFormComponent] }
    })
};