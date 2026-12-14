import { Component, computed, inject } from '@angular/core';
import { AsdStep, AsdSteps, AsdBreakpointsService } from '@bech/asd';
import { StepperStore } from '../../store/stepper/stepper-store';

@Component({
  selector: 'be-stepper',
  standalone: true,
  imports: [AsdStep, AsdSteps],
  templateUrl: './stepper.component.html',
})
export class StepperComponent {
  private readonly stepperStore: StepperStore = inject(StepperStore);
  private readonly asdBreakpoints = inject(AsdBreakpointsService).breakpoints; 

  public readonly stepperState = this.stepperStore.state;
  public readonly breakpoint = computed<'desktop' | 'mobile' | 'tablet'> (() => this.asdBreakpoints().type);

}
