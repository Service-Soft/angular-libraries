import { inject, InjectionToken, Provider } from '@angular/core';

import { EntityFormConfig } from './entity-form-config.model';

/**
 * The texts of entity forms when nothing changes them. They are $localize, which an app translates like its own texts,
 * and resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultEntityFormConfig(): EntityFormConfig {
    return {
        // the first tab is where every field without a tab goes, so it is the one that is left unnamed without anyone
        // choosing to: it holds what the entity is about. Another tab was given its number on purpose, and should be named.
        tabLabel: tab => tab === 1
            ? $localize`:@@ngx-entity.form.tabLabel.first:General`
            : $localize`:@@ngx-entity.form.tabLabel.other:Tab ${tab}:tab:`,
        createTitle: $localize`:@@ngx-entity.form.createTitle:Create`,
        editTitle: $localize`:@@ngx-entity.form.editTitle:Edit`,
        viewTitle: $localize`:@@ngx-entity.form.viewTitle:Details`,
        saveLabel: $localize`:@@ngx-entity.form.saveLabel:Save`,
        savingLabel: $localize`:@@ngx-entity.form.savingLabel:Saving…`,
        cancelLabel: $localize`:@@ngx-entity.form.cancelLabel:Cancel`,
        closeLabel: $localize`:@@ngx-entity.form.closeLabel:Close`,
        backLabel: $localize`:@@ngx-entity.form.backLabel:Back`,
        unsavedChangesLabel: $localize`:@@ngx-entity.form.unsavedChangesLabel:Unsaved changes`,
        deleteLabel: $localize`:@@ngx-entity.form.deleteLabel:Delete`,
        actionsLabel: $localize`:@@ngx-entity.form.actionsLabel:Actions`,
        // a text of its own for each form, as $localize has no plurals.
        changesLabel: count => count === 1
            ? $localize`:@@ngx-entity.form.changesLabel.one:1 change`
            : $localize`:@@ngx-entity.form.changesLabel.other:${count}:count: changes`,
        changesTitle: $localize`:@@ngx-entity.form.changesTitle:Changed fields`,
        conflictLabel: text => text === ''
            ? $localize`:@@ngx-entity.form.conflictLabel.empty:Someone else removed this meanwhile.`
            : $localize`:@@ngx-entity.form.conflictLabel.value:Someone else changed this meanwhile to: ${text}:text:`,
        useTheirsLabel: $localize`:@@ngx-entity.form.useTheirsLabel:Use theirs`,
        confirmCreate: false,
        confirmSave: false,
        confirmDiscardActionForm: false,
        confirmCreateTitle: $localize`:@@ngx-entity.form.confirmCreateTitle:Create this entry?`,
        confirmSaveTitle: $localize`:@@ngx-entity.form.confirmSaveTitle:Save your changes?`,
        confirmParagraphs: [],
        confirmCancelLabel: $localize`:@@ngx-entity.form.confirmCancelLabel:Back to editing`,
        notifyChanges: false,
        createdMessage: $localize`:@@ngx-entity.form.createdMessage:Created.`,
        savedMessage: $localize`:@@ngx-entity.form.savedMessage:Saved.`,
        deletedMessage: $localize`:@@ngx-entity.form.deletedMessage:Deleted.`
    };
}

/**
 * The texts of every entity form below this injector, and of the dialogs and pages they are in. Change them with
 * provideEntityFormConfig.
 */
export const ENTITY_FORM_CONFIG: InjectionToken<EntityFormConfig> = new InjectionToken<EntityFormConfig>('ENTITY_FORM_CONFIG', {
    providedIn: 'root',
    factory: () => getDefaultEntityFormConfig()
});

/**
 * Changes the texts of every entity form, like to translate them.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it.
 * Values you leave out are taken from the parent injector.
 * @param config - The values to change.
 * @returns The provider for ENTITY_FORM_CONFIG.
 */
export function provideEntityFormConfig(config: Partial<EntityFormConfig>): Provider {
    return {
        provide: ENTITY_FORM_CONFIG,
        useFactory: (): EntityFormConfig => ({
            ...inject(ENTITY_FORM_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultEntityFormConfig(),
            ...config
        })
    };
}