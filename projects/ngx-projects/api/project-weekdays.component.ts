import { booleanAttribute, Component, inject, input, InputSignalWithTransform, LOCALE_ID, model, ModelSignal } from '@angular/core';
import { InputBooleanComponent } from '@service-soft/ui/input-boolean';

import { ProjectDayUtilities } from './project-day.utilities';

/**
 * A weekday to choose.
 */
type WeekdayOption = {
    /**
     * The weekday, 0 for Sunday to 6 for Saturday.
     */
    weekday: number,
    /**
     * Its name.
     */
    label: string
};

/**
 * A checkbox for each weekday, from Monday, named in the language of the app: `<ngx-project-weekdays [(value)]="weekdays" />`.
 * Used by the views of the projects, like for the working weekdays of a calendar.
 */
@Component({
    selector: 'ngx-project-weekdays',
    templateUrl: './project-weekdays.component.html',
    imports: [InputBooleanComponent],
    host: { class: 'contents' }
})
export class ProjectWeekdaysComponent {
    private readonly locale: string = inject(LOCALE_ID);

    /**
     * The chosen weekdays, 0 for Sunday to 6 for Saturday.
     */
    readonly value: ModelSignal<number[]> = model.required<number[]>();

    /**
     * Whether the weekdays only show, like in a form the user may not change.
     */
    readonly disabled: InputSignalWithTransform<boolean, unknown> = input(false, { transform: booleanAttribute });

    /**
     * The weekdays, from Monday.
     */
    protected readonly options: WeekdayOption[] = ProjectDayUtilities.getWeekdays().map(weekday => ({
        weekday,
        label: ProjectDayUtilities.getWeekdayName(weekday, this.locale)
    }));

    /**
     * Whether a weekday is chosen.
     * @param weekday - The weekday.
     * @returns Whether it is.
     */
    protected isWeekday(weekday: number): boolean {
        return this.value().includes(weekday);
    }

    /**
     * Chooses a weekday, or not.
     * @param weekday - The weekday.
     * @param chosen - Whether it is chosen.
     */
    protected setWeekday(weekday: number, chosen: boolean): void {
        this.value.update(weekdays => chosen ? [...new Set([...weekdays, weekday])] : weekdays.filter(candidate => candidate !== weekday));
    }
}