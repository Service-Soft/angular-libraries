import { PropertyPosition } from '@service-soft/entity-form-definitions';

import { PropertyText } from './base-property-shape.model';
import { DefinitionMode, LiveMode } from './definition-mode.model';

/**
 * Where a field shows in the form: in a definition the PropertyPosition, whose tab is named by a text, and in the
 * metadata of a library a text or a function that resolves it, like a label the app configures.
 */
// a definition gets the PropertyPosition itself, which the shapes are checked to equal.
export type PositionShape<M extends DefinitionMode> = M extends LiveMode
    ? Omit<PropertyPosition, 'tabName'> & {
        /**
         * The label of the tab, or a function that resolves it. One field of a tab is enough to name it.
         */
        tabName?: PropertyText<M>
    }
    : PropertyPosition;