import { ISteps } from "./stepper-store.model";

export const INIT_STEPPER: ISteps = ({
    dataSource: [
        {
            id: 0,
            label: '1.Selección',
            state: 'active',
            path: 'search',
            showExportButton: true,
            showPdfButton: false
        },
        {
            id: 1,
            label: '2.Confirmación',
            state: 'inactive',
            path: 'signature',
            showExportButton: false,
            showPdfButton: false
        },
        {
            id: 2,
            label: '3.Comprobante',
            state: 'inactive',
            path: 'voucher',
            showExportButton: false,
            showPdfButton: true
        }
    ],
    active: 0,
    showStepper: false
})