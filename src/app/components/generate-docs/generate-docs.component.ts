import { Component, inject } from '@angular/core';
import { AsdButton, AsdIcon, AsdMenuDrop } from '@bech/asd';
import { ExcelService } from '@services/documents/excel.service';
import { PdfService } from '@services/documents/pdf.service';

const ARANDANO = [AsdIcon, AsdMenuDrop, AsdButton];

@Component({
	selector: 'be-generate-docs',
	standalone: true,
	imports: [...ARANDANO],
	templateUrl: './generate-docs.component.html',
	styleUrls: ['./generate-docs.component.scss'],
})
export class GenerateDocsComponent {
	private excelService = inject(ExcelService);
	private pdfService = inject(PdfService);

	public menuItems = [
		{ id: 'createPdf', icon: 'asd_file_pdf', label: 'A PDF' },
		{ id: 'createExcel', icon: 'asd_file_excel', label: 'A Excel' },
	];

	onOptionsSelected(option: string): void {
		if (option === 'createPdf') this.pdfService.createPdf();
		else if (option === 'createExcel') this.excelService.createExcel();
		return;
	}
}
