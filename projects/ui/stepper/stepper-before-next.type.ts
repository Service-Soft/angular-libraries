/**
 * A check a stepper runs once the controls of a step are valid, before it goes on, like whether the chosen car is still
 * available. It gets the index of the current step and says whether to go on, right away or once a request answered.
 * A text stays on the step as well, and shows as the error of the button that goes on.
 * @param step - The index of the current step, from 0.
 * @returns Whether the stepper goes on, or finishes on the last step, or why it doesn't.
 */
export type StepperBeforeNext = (step: number) => boolean | string | Promise<boolean | string>;