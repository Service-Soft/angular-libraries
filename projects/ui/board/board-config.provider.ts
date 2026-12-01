import { inject, InjectionToken, Provider } from '@angular/core';

import { BoardConfig } from './board-config.model';

/**
 * The values of a board when nothing changes them. Its texts are $localize, which an app translates like its own, and
 * resolved once the config is injected, so translations an app loads at runtime apply as well.
 * @returns The default config.
 */
function getDefaultBoardConfig(): BoardConfig {
    return {
        movable: true,
        headingLevel: 2,
        moveLabel: item => $localize`:@@ui.board.moveLabel:Move ${item}:item:`,
        keyboardHint: $localize`:@@ui.board.keyboardHint:Alt and the arrow keys move it.`,
        moveUpLabel: $localize`:@@ui.board.moveUpLabel:Move up`,
        moveDownLabel: $localize`:@@ui.board.moveDownLabel:Move down`,
        moveToLabel: column => $localize`:@@ui.board.moveToLabel:Move to ${column}:column:`,
        movedLabel: (item, column, position, count) => {
            return $localize`:@@ui.board.movedLabel:${item}:item: moved to ${column}:column:, position ${position}:position: of ${count}:count:.`;
        }
    };
}

/**
 * The values every board below this injector uses when its inputs are not set. Change them with provideBoardConfig.
 */
export const BOARD_CONFIG: InjectionToken<BoardConfig> = new InjectionToken<BoardConfig>('BOARD_CONFIG', {
    providedIn: 'root',
    factory: () => getDefaultBoardConfig()
});

/**
 * Changes the values boards use when their inputs are not set, like their texts to translate them.
 * Provide it in the application config for the whole app, or in a component or route for only that part of it.
 * Values you leave out are taken from the parent injector.
 * @param config - The values to change.
 * @returns The provider for BOARD_CONFIG.
 */
export function provideBoardConfig(config: Partial<BoardConfig>): Provider {
    return {
        provide: BOARD_CONFIG,
        useFactory: (): BoardConfig => ({
            ...inject(BOARD_CONFIG, { skipSelf: true, optional: true }) ?? getDefaultBoardConfig(),
            ...config
        })
    };
}
