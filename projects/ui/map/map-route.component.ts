import { Component, computed, inject, input, InputSignal, Signal } from '@angular/core';
import { faDiamondTurnRight } from '@fortawesome/free-solid-svg-icons/faDiamondTurnRight';
import { ButtonComponent } from '@service-soft/ui/button';
import { IconComponent, IconDefinition } from '@service-soft/ui/icon';
import { LINK_CONFIG } from '@service-soft/ui/link';

import { MapConfig } from './map-config.model';
import { MAP_CONFIG } from './map-config.provider';
import { MapLocation } from './map-location.model';
import { MapProvider } from './map-provider.model';

/**
 * The link that plans the route to a location with a map provider, in a new tab: the one below a ui-map, for a place of
 * its own, like next to the directions: `<ui-map-route [location]="practice" />` with `<ui-map [routeLink]="false">`.
 * It is only a link, which sends nothing to the provider before the user follows it, so it needs no consent.
 * Unset inputs and the text fall back to the values provided with provideMapConfig.
 */
@Component({
    selector: 'ui-map-route',
    templateUrl: './map-route.component.html',
    imports: [ButtonComponent, IconComponent],
    host: {
        class: 'block'
    }
})
export class MapRouteComponent {
    private readonly config: MapConfig = inject(MAP_CONFIG);

    /**
     * Where the route leads: an address, its coordinates, or both.
     */
    readonly location: InputSignal<MapLocation> = input.required<MapLocation>();

    /**
     * Who plans the route. The default comes from provideMapConfig, Google Maps.
     */
    readonly provider: InputSignal<MapProvider> = input<MapProvider>(this.config.provider);

    /**
     * The text of the link.
     */
    protected readonly label: string = this.config.routeLabel;

    /**
     * Read after the text of the link, which opens in a new tab.
     */
    protected readonly newTabLabel: string = inject(LINK_CONFIG).newTabLabel;

    /**
     * The icon of the link.
     */
    protected readonly icon: IconDefinition = faDiamondTurnRight;

    /**
     * The url of the route to the location.
     */
    protected readonly url: Signal<string> = computed(() => this.provider().resolveRouteUrl(this.location()));
}