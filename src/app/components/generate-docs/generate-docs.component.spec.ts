import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GenerateDocsComponent } from './generate-docs.component';
import { ExcelService } from '@services/documents/excel.service';
import { PdfService } from '@services/documents/pdf.service';
import { AsdMenuDrop, AsdButton, AsdIcon } from '@bech/asd';
import { CommonModule } from '@angular/common';

class MockExcelService {
  createExcel = jest.fn();
}

class MockPdfService {
  createPdf = jest.fn();
}

describe('GenerateDocsComponent', () => {
  let component: GenerateDocsComponent;
  let fixture: ComponentFixture<GenerateDocsComponent>;
  let excelService: MockExcelService;
  let pdfService: MockPdfService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GenerateDocsComponent, AsdMenuDrop, AsdButton, CommonModule],
      declarations: [],
      providers: [
        { provide: ExcelService, useClass: MockExcelService },
        { provide: PdfService, useClass: MockPdfService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GenerateDocsComponent);
    component = fixture.componentInstance;
    excelService = TestBed.inject(ExcelService) as unknown as MockExcelService;
    pdfService = TestBed.inject(PdfService) as unknown as MockPdfService;
    fixture.detectChanges();
  });

  it('debe crear el componente', () => {
    expect(component).toBeTruthy();
  });

  it('debe llamar a createPdf cuando la opción sea createPdf', () => {
    component.onOptionsSelected('createPdf');
    expect(pdfService.createPdf).toHaveBeenCalled();
  });

  it('debe llamar a createExcel cuando la opción sea createExcel', () => {
    component.onOptionsSelected('createExcel');
    expect(excelService.createExcel).toHaveBeenCalled();
  });

  it('no debe llamar a ningún servicio cuando la opción no sea válida', () => {
    component.onOptionsSelected('invalidOption');
    expect(pdfService.createPdf).not.toHaveBeenCalled();
    expect(excelService.createExcel).not.toHaveBeenCalled();
  });
});
