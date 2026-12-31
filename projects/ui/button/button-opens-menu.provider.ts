import { InjectionToken } from '@angular/core';

/**
 * Says that a `ui-button` opens a menu, which it then shows with a chevron after its text. `uiMenuTrigger` of
 * `@service-soft/ui/menu` provides it, so a button that opens a menu shows it without anything else; a directive of
 * your own that opens a menu from a button provides it as well: `providers: [{ provide: BUTTON_OPENS_MENU, useValue: true }]`.
 */
export const BUTTON_OPENS_MENU: InjectionToken<boolean> = new InjectionToken<boolean>('BUTTON_OPENS_MENU');