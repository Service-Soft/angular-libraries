import { Directive, input, InputSignal } from '@angular/core';
import { BUTTON_OPENS_MENU } from '@service-soft/ui/button';

import { MenuComponent } from './menu.component';

/**
 * Opens and closes a menu: `<button ui-button type="button" [uiMenuTrigger]="menu">`. The menu opens below it. A
 * `ui-button` with text shows a chevron after it, so it is clear that it opens something.
 */
@Directive({
    selector: 'button[uiMenuTrigger]',
    providers: [{ provide: BUTTON_OPENS_MENU, useValue: true }],
    host: {
        'aria-haspopup': 'menu',
        '[attr.popovertarget]': 'uiMenuTrigger().id',
        '[style.anchor-name]': 'uiMenuTrigger().anchorName'
    }
})
export class MenuTriggerDirective {
    /**
     * The menu to open.
     */
    readonly uiMenuTrigger: InputSignal<MenuComponent> = input.required<MenuComponent>();
}