import { Injector } from '@angular/core';
import { EntityActionConfirm } from '@service-soft/ngx-entity/entity';
import { DialogSize } from '@service-soft/ui/dialog';

/**
 * How a dialog that creates or edits an entity opens.
 */
export type EntityDialogFormOptions = {
    /**
     * How wide the dialog gets at most.
     * @default size of provideEntityDialogConfig, 'lg'
     */
    size?: DialogSize,
    /**
     * Whether the dialog takes the full height a modal dialog gets, whatever its form, like one with tabs.
     * @default fullHeight of provideEntityDialogConfig, false
     */
    fullHeight?: boolean,
    /**
     * What shows next to the buttons while the entity is saved, like 'Testing the connection…' where the server tests
     * what it is sent first.
     * @default savingLabel of provideEntityFormConfig, 'Saving…'
     */
    savingLabel?: string,
    /**
     * The label of the button that saves, like 'Post entry', which also confirms the question before saving.
     * @default saveLabel of provideEntityFormConfig, 'Save'
     */
    saveLabel?: string,
    /**
     * The question before saving, like 'Post this entry?' for an entity that can't be changed once it is saved. Asked
     * whatever confirmCreate and confirmSave of provideEntityFormConfig say.
     */
    confirm?: EntityActionConfirm,
    /**
     * What the form injects from, like the injector of the component that opens it, so its fields get the services
     * provided there, on its route included, like those of a relation.
     * @default the injector the DialogService is provided in
     */
    injector?: Injector
};