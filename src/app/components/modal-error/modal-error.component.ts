import { Component, inject } from '@angular/core';
import { AsdButton, AsdIcon, AsdModal } from '@bech/asd';
import { ErrorHandlerService } from '@services/commons/error-handler.service';

@Component({
	selector: 'be-modal-error',
	standalone: true,
	imports: [AsdModal, AsdButton, AsdIcon],
	templateUrl: './modal-error.component.html',
	styles: [],
})
export class ModalErrorComponent {
	public errorHandler: ErrorHandlerService = inject(ErrorHandlerService);
}
