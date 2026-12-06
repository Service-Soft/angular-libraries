import { Injector } from '@angular/core';

/**
 * Whether the table of a relation to many entities may change or delete one of them: always the same, or a function of
 * the other entity and the injector of the field, like one that asks the permissions of the user:
 * `(invoice, injector) => invoice.issuedAt == undefined && injector.get(AuthService).hasPermission('invoices.write')`.
 */
export type RelationCondition<R> = boolean | ((entity: Partial<R>, injector: Injector) => boolean);

/**
 * Whether the table of a relation to many entities may create one: always the same, or a function of the injector of
 * the field, like one that asks the permissions of the user.
 */
export type RelationCreateCondition = boolean | ((injector: Injector) => boolean);