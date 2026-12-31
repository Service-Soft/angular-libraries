import { Component, inject, Injector, input, InputSignal, linkedSignal, WritableSignal } from '@angular/core';
import { EntityClass, EntityUtilities, Property } from '@service-soft/ngx-entity/entity';
import { EntityFormComponent } from '@service-soft/ngx-entity/form';
import { ButtonComponent } from '@service-soft/ui/button';
import { FormComponent } from '@service-soft/ui/form';
import { Meta, StoryObj } from '@storybook/angular';
import { ValidationProblem } from 'zibri-contract';

import { EntityCardsFieldComponent } from './entity-cards-field.component';

enum Plan {
    BASIC = 'basic',
    PRO = 'pro',
    TEAM = 'team'
}

enum ShirtSize {
    S = 'S',
    M = 'M',
    L = 'L',
    XL = 'XL'
}

enum Priority {
    LOW = 1,
    NORMAL = 2,
    HIGH = 3
}

// an enum as cards and as segments, of strings and of numbers.
class Order {
    @Property.string({
        displayName: 'Plan',
        description: 'You can change it any time',
        enum: Plan,
        enumLabels: { [Plan.BASIC]: 'Basic', [Plan.PRO]: 'Professional', [Plan.TEAM]: 'Team' },
        displayStyle: 'cards',
        defaultWidths: [12, 12, 12]
    })
    plan!: Plan;

    @Property.string({ displayName: 'Shirt size', enum: ShirtSize, displayStyle: 'segmented' })
    size!: ShirtSize;

    @Property.number({
        displayName: 'Priority',
        enum: Priority,
        enumLabels: { [Priority.LOW]: 'Low', [Priority.NORMAL]: 'Normal', [Priority.HIGH]: 'High' },
        displayStyle: 'segmented',
        required: false
    })
    priority?: Priority;
}

@Component({
    selector: 'ngx-order-form',
    templateUrl: './entity-cards-field.stories.html',
    imports: [FormComponent, EntityFormComponent, ButtonComponent]
})
class OrderFormComponent {
    readonly problems: InputSignal<ValidationProblem[]> = input<ValidationProblem[]>([]);
    readonly initial: InputSignal<Partial<Order>> = input(EntityUtilities.resolveDefaults(Order, inject(Injector)));

    readonly entity: EntityClass<Order> = Order;
    readonly value: WritableSignal<Partial<Order>> = linkedSignal(() => this.initial());
}

const FILLED: Partial<Order> = { plan: Plan.PRO, size: ShirtSize.M, priority: Priority.HIGH };

const meta: Meta<EntityCardsFieldComponent<Order>> = {
    title: 'Entity/Cards',
    component: EntityCardsFieldComponent
};
export default meta;

type Story = StoryObj<EntityCardsFieldComponent<Order>>;

// nothing chosen yet: Save shows the errors of the required ones.
export const Empty: Story = {
    render: () => ({ template: '<ngx-order-form />', moduleMetadata: { imports: [OrderFormComponent] } })
};

export const Filled: Story = {
    render: () => ({
        props: { filled: FILLED },
        template: '<ngx-order-form [initial]="filled" />',
        moduleMetadata: { imports: [OrderFormComponent] }
    })
};

// what the server refused, shown as the errors of the cards and the segments right away.
export const WithProblems: Story = {
    render: () => ({
        props: {
            filled: FILLED,
            problems: [
                { key: 'plan', code: 'unavailable', message: 'This plan is sold out.' },
                { key: 'size', code: 'unavailable', message: 'This size is out of stock.' }
            ]
        },
        template: '<ngx-order-form [initial]="filled" [problems]="problems" />',
        moduleMetadata: { imports: [OrderFormComponent] }
    })
};