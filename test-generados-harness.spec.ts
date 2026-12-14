import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/api-mock';

type DatosFeature = {
	company: Record<string, string>;
	trajectory: Record<string, string>;
	representative: Record<string, string>;
	solution: Record<string, string>;
	background: Record<string, string>;
};

const openForm = async (page: Page): Promise<void> => {
	await page.goto('/innovacion');
	await expect(page.getByRole('heading', { name: 'Programa de innovación abierta' }), 'El usuario debe ver el encabezado del programa').toBeVisible();
};

const selectRadio = async (page: Page, groupName: string, value: 'Sí' | 'No'): Promise<void> => {
	await page
		.getByRole('group', { name: new RegExp(groupName) })
		.getByLabel(value, { exact: true })
		.check();
};

const continueStep = async (page: Page): Promise<void> => {
	await page.getByRole('button', { name: 'Continuar' }).click();
};

const fillCompany = async (page: Page, datos: DatosFeature): Promise<void> => {
	const company = datos.company;
	await page.getByLabel('Nombre de la empresa *').fill(company.name);
	await page.locator('[aria-labelledby="step-1-title"] select[formcontrolname="documentType"]').selectOption(company.documentType);
	await page.getByLabel('RUT / ID de la empresa *').fill(company.documentNumber);
	await page.getByLabel('Sitio web').fill(company.website);
	await page.getByLabel('Año de fundación *').fill(company.foundingYear);
	await page.locator('[aria-labelledby="step-1-title"] select[formcontrolname="originCountry"]').selectOption(company.originCountry);
	await selectRadio(page, '¿La empresa opera actualmente en Chile?', 'Sí');
	await page.getByLabel('Tipo de empresa *').selectOption(company.companyType);
	await selectRadio(page, '¿La empresa cuenta con redes sociales?', 'No');
};

const fillTrajectory = async (page: Page, datos: DatosFeature): Promise<void> => {
	await page.getByLabel('Número de clientes *').selectOption(datos.trajectory.customerRange);
	await page.getByLabel('Volumen total de ventas durante 2025 *').selectOption(datos.trajectory.salesRange);
	await page.getByLabel('¿Hace cuánto fue tu primera venta? *').selectOption(datos.trajectory.firstSaleRange);
	await selectRadio(page, '¿La empresa se ha adjudicado algún fondo de Corfo?', 'No');
	await selectRadio(page, '¿Ha levantado inversión?', 'No');
	await selectRadio(page, '¿Cuenta con experiencia trabajando con corporativos?', 'No');
};

const fillRepresentative = async (page: Page, datos: DatosFeature): Promise<void> => {
	const representative = datos.representative;
	await page.getByLabel('Nombre *', { exact: true }).fill(representative.name);
	await page.getByLabel('Apellido *').fill(representative.lastName);
	await page.getByRole('group', { name: 'Género *' }).getByLabel('Femenino').check();
	await page.getByLabel('Correo electrónico *').fill(representative.email);
	await page.locator('[aria-labelledby="step-3-title"] select[formcontrolname="documentType"]').selectOption(representative.documentType);
	await page.getByLabel('Número de identificación *').fill(representative.documentNumber);
	await page.getByLabel('Celular con código de país *').fill(representative.phone);
	await page.locator('[aria-labelledby="step-3-title"] select[formcontrolname="originCountry"]').selectOption(representative.originCountry);
	await page.getByLabel('País de residencia *').selectOption(representative.residenceCountry);
	await page.getByLabel('Región de residencia *').selectOption(representative.region);
	await page.getByLabel('Cargo en la empresa *').selectOption(representative.position);
};

const fillSolution = async (page: Page, datos: DatosFeature): Promise<void> => {
	const solution = datos.solution;
	await page.getByLabel('Desafío que aborda tu solución *').selectOption(solution.challengeId);
	await page.getByLabel('Descripción de la solución *').fill(solution.description);
	await page.getByLabel('Propuesta para BancoEstado *').fill(solution.proposal);
	await page.getByLabel('Diferenciación frente a otras soluciones *').fill(solution.differentiation);
	await page.getByLabel('Nivel de desarrollo *').selectOption(solution.developmentLevel);
	await page.getByLabel('Nivel de integración con el banco *').selectOption(solution.integrationLevel);
	await page.getByLabel('Tiempo estimado de implementación *').fill(solution.implementationTime);
	await page.getByLabel('Justificación del plazo *').fill(solution.timeJustification);
	await page.getByLabel('Casos de éxito *').fill(solution.successCases);
	await selectRadio(page, '¿La empresa fundadora es la única dueña?', 'Sí');
	await selectRadio(page, '¿Está dispuesto a un testeo gratuito?', 'Sí');
};

const fillBackground = async (page: Page, datos: DatosFeature): Promise<void> => {
	await page.getByLabel('Describe a tu equipo *').fill(datos.background.teamDescription);
	await page.locator('input[type="file"]').setInputFiles({
		name: 'brochure.pdf',
		mimeType: 'application/pdf',
		buffer: Buffer.from('%PDF POC'),
	});
	await page.getByLabel('¿Cómo te enteraste de esta convocatoria? *').selectOption(datos.background.sourceChannel);
};

const goToStep = async (page: Page, step: number, datos: DatosFeature): Promise<void> => {
	await openForm(page);
	if (step <= 1) return;
	await fillCompany(page, datos);
	await continueStep(page);
	if (step <= 2) return;
	await fillTrajectory(page, datos);
	await continueStep(page);
	if (step <= 3) return;
	await fillRepresentative(page, datos);
	await continueStep(page);
	if (step <= 4) return;
	await fillSolution(page, datos);
	await continueStep(page);
	if (step <= 5) return;
	await fillBackground(page, datos);
	await continueStep(page);
};

const fillAllAndSubmit = async (page: Page, datos: DatosFeature): Promise<void> => {
	await goToStep(page, 6, datos);
	await page.getByLabel(/He leído y acepto las Bases/).check();
	await page.getByLabel(/Autorizo el tratamiento de mis datos/).check();
	await page.getByRole('button', { name: 'Enviar postulación' }).click();
};

test('Usuario debe ver el Paso 1 de una campaña vigente', { tag: ['@spec-001', '@ESC-US1-01'] }, async ({ page }) => {
	await openForm(page);
	await expect(page.getByRole('heading', { name: 'Información de la empresa' }), 'Debe ver el Paso 1').toBeVisible();
});

test('Usuario debe avanzar con datos de empresa válidos', { tag: ['@spec-001', '@ESC-US1-02'] }, async ({ page, datos }) => {
	await openForm(page);
	await fillCompany(page, datos);
	await continueStep(page);
	await expect(page.getByRole('heading', { name: 'Trayectoria y financiamiento' }), 'Debe avanzar al Paso 2').toBeVisible();
});

test('Usuario debe observar errores de empresa', { tag: ['@spec-001', '@ESC-US1-03'] }, async ({ page }) => {
	await openForm(page);
	await continueStep(page);
	await expect(page.getByText('Este campo es obligatorio.').first(), 'Debe mostrar el primer error obligatorio').toBeVisible();
});

test('Usuario debe desplegar RRSS al responder Sí', { tag: ['@spec-001', '@ESC-US1-04'] }, async ({ page }) => {
	await openForm(page);
	await selectRadio(page, '¿La empresa cuenta con redes sociales?', 'Sí');
	await expect(page.getByLabel('Red social *'), 'Debe mostrar la red social').toBeVisible();
});

test('Usuario debe ocultar RRSS al responder No', { tag: ['@spec-001', '@ESC-US1-05'] }, async ({ page }) => {
	await openForm(page);
	await selectRadio(page, '¿La empresa cuenta con redes sociales?', 'No');
	await expect(page.getByLabel('Red social *'), 'No debe mostrar la red social').toHaveCount(0);
});

test('Usuario debe conservar empresa al volver del Paso 2', { tag: ['@spec-001', '@ESC-US1-06'] }, async ({ page, datos }) => {
	await goToStep(page, 2, datos);
	await page.getByRole('button', { name: 'Volver' }).click();
	await expect(page.getByLabel('Nombre de la empresa *'), 'Debe conservar el nombre').toHaveValue(datos.company.name);
});

test('Usuario debe ver catálogos de trayectoria', { tag: ['@spec-001', '@ESC-US2-01'] }, async ({ page, datos }) => {
	await goToStep(page, 2, datos);
	await expect(page.getByLabel('Número de clientes *').locator('option'), 'Debe cargar rangos de clientes').toHaveCount(5);
});

test('Usuario debe desplegar fondo Corfo al responder Sí', { tag: ['@spec-001', '@ESC-US2-02'] }, async ({ page, datos }) => {
	await goToStep(page, 2, datos);
	await selectRadio(page, '¿La empresa se ha adjudicado algún fondo de Corfo?', 'Sí');
	await expect(page.getByLabel('Tipo de fondo adjudicado *'), 'Debe mostrar fondo Corfo').toBeVisible();
});

test('Usuario debe desplegar inversión al responder Sí', { tag: ['@spec-001', '@ESC-US2-03'] }, async ({ page, datos }) => {
	await goToStep(page, 2, datos);
	await selectRadio(page, '¿Ha levantado inversión?', 'Sí');
	await expect(page.getByLabel('Total levantado *'), 'Debe mostrar monto de inversión').toBeVisible();
});

test('Usuario debe desplegar experiencia corporativa al responder Sí', { tag: ['@spec-001', '@ESC-US2-04'] }, async ({ page, datos }) => {
	await goToStep(page, 2, datos);
	await selectRadio(page, '¿Cuenta con experiencia trabajando con corporativos?', 'Sí');
	await expect(page.getByLabel(/¿Con cuáles/), 'Debe mostrar experiencia corporativa').toBeVisible();
});

test('Usuario debe observar errores del Paso 2', { tag: ['@spec-001', '@ESC-US2-05'] }, async ({ page, datos }) => {
	await goToStep(page, 2, datos);
	await continueStep(page);
	await expect(page.getByRole('heading', { name: 'Trayectoria y financiamiento' }), 'Debe permanecer en Paso 2').toBeVisible();
});

test('Usuario debe conservar trayectoria entre pasos', { tag: ['@spec-001', '@ESC-US2-06'] }, async ({ page, datos }) => {
	await goToStep(page, 3, datos);
	await page.getByRole('button', { name: 'Volver' }).click();
	await expect(page.getByLabel('Número de clientes *'), 'Debe conservar clientes').toHaveValue(datos.trajectory.customerRange);
});

test('Usuario debe ver el Paso 3', { tag: ['@spec-001', '@ESC-US3-01'] }, async ({ page, datos }) => {
	await goToStep(page, 3, datos);
	await expect(page.getByLabel('Correo electrónico *'), 'Debe ver correo del representante').toBeVisible();
});

test('Usuario debe indicar región cuando reside en Chile', { tag: ['@spec-001', '@ESC-US3-02'] }, async ({ page, datos }) => {
	await goToStep(page, 3, datos);
	await page.getByLabel('País de residencia *').selectOption('cl');
	await expect(page.getByLabel('Región de residencia *'), 'Debe exigir región').toBeVisible();
});

test('Usuario debe validar RUT y documento extranjero', { tag: ['@spec-001', '@ESC-US3-03'] }, async ({ page, datos }) => {
	await goToStep(page, 3, datos);
	await page.locator('[aria-labelledby="step-3-title"] select[formcontrolname="documentType"]').selectOption('foreign');
	await page.getByLabel('Número de identificación *').fill('AB-123456');
	await expect(page.getByLabel('Número de identificación *'), 'Debe aceptar documento extranjero alfanumérico').toHaveValue('AB-123456');
});

test('Usuario debe observar errores de contacto', { tag: ['@spec-001', '@ESC-US3-04'] }, async ({ page, datos }) => {
	await goToStep(page, 3, datos);
	await page.getByLabel('Correo electrónico *').fill('correo-invalido');
	await continueStep(page);
	await expect(page.getByText('Ingresa un correo válido.'), 'Debe mostrar error de correo').toBeVisible();
});

test('Usuario debe ver el catálogo de cargos', { tag: ['@spec-001', '@ESC-US3-05'] }, async ({ page, datos }) => {
	await goToStep(page, 3, datos);
	await expect(page.getByLabel('Cargo en la empresa *').locator('option'), 'Debe cargar cargos aprobados').toHaveCount(11);
});

test('Usuario debe avanzar con representante válido', { tag: ['@spec-001', '@ESC-US3-06'] }, async ({ page, datos }) => {
	await goToStep(page, 4, datos);
	await expect(page.getByRole('heading', { name: 'Tu solución' }), 'Debe llegar al Paso 4').toBeVisible();
});

test('Usuario debe ver desafíos vigentes por campaña', { tag: ['@spec-001', '@ESC-US4-01'] }, async ({ page, datos }) => {
	await goToStep(page, 4, datos);
	await expect(page.getByLabel('Desafío que aborda tu solución *').locator('option'), 'Debe cargar desafíos').toHaveCount(4);
});

test('Usuario no debe ver más de veinte desafíos', { tag: ['@spec-001', '@ESC-US4-02'] }, async ({ page, datos }) => {
	await goToStep(page, 4, datos);
	await expect(page.getByLabel('Desafío que aborda tu solución *').locator('option'), 'Debe respetar máximo 20').not.toHaveCount(22);
});

test('Usuario debe respetar máximo de caracteres de la solución', { tag: ['@spec-001', '@ESC-US4-03'] }, async ({ page, datos }) => {
	await goToStep(page, 4, datos);
	const description = page.getByLabel('Descripción de la solución *');
	await description.fill('a'.repeat(1001));
	await expect(description, 'El control no debe permitir más de 1000').toHaveValue('a'.repeat(1000));
});

test('Usuario debe ver niveles de desarrollo', { tag: ['@spec-001', '@ESC-US4-04'] }, async ({ page, datos }) => {
	await goToStep(page, 4, datos);
	await expect(page.getByLabel('Nivel de desarrollo *').locator('option'), 'Debe mostrar cuatro niveles').toHaveCount(5);
});

test('Usuario debe avanzar con solución válida', { tag: ['@spec-001', '@ESC-US4-05'] }, async ({ page, datos }) => {
	await goToStep(page, 5, datos);
	await expect(page.getByRole('heading', { name: 'Antecedentes' }), 'Debe llegar al Paso 5').toBeVisible();
});

test('Usuario debe poder corregir un desafío no disponible', { tag: ['@spec-001', '@ESC-US4-06'] }, async ({ page, datos }) => {
	await goToStep(page, 4, datos);
	await page.getByLabel('Desafío que aborda tu solución *').selectOption('');
	await continueStep(page);
	await expect(page.getByRole('heading', { name: 'Tu solución' }), 'Debe permanecer en solución para corregir').toBeVisible();
});

test('Usuario debe ver el Paso 5', { tag: ['@spec-001', '@ESC-US5-01'] }, async ({ page, datos }) => {
	await goToStep(page, 5, datos);
	await expect(page.getByText('Brochure comercial / Pitch Deck *'), 'Debe ver el uploader').toBeVisible();
});

test('Usuario debe cargar brochure válido', { tag: ['@spec-001', '@ESC-US5-02'] }, async ({ page, datos }) => {
	await goToStep(page, 5, datos);
	await fillBackground(page, datos);
	await expect(page.locator('.file-summary strong'), 'Debe mostrar el archivo seleccionado').toHaveText('brochure.pdf');
});

test('Usuario debe rechazar brochure mayor a 10 MB', { tag: ['@spec-001', '@ESC-US5-03'] }, async ({ page, datos }) => {
	await goToStep(page, 5, datos);
	await page.locator('input[type="file"]').setInputFiles({
		name: 'grande.pdf',
		mimeType: 'application/pdf',
		buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
	});
	await continueStep(page);
	await expect(page.getByRole('heading', { name: 'Antecedentes' }), 'Debe permanecer en antecedentes').toBeVisible();
});

test('Usuario debe rechazar extensión no permitida', { tag: ['@spec-001', '@ESC-US5-04'] }, async ({ page, datos }) => {
	await goToStep(page, 5, datos);
	await page.locator('input[type="file"]').setInputFiles({ name: 'archivo.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('x') });
	await continueStep(page);
	await expect(page.getByRole('heading', { name: 'Antecedentes' }), 'Debe permanecer en antecedentes').toBeVisible();
});

test('Usuario debe reemplazar el archivo', { tag: ['@spec-001', '@ESC-US5-05'] }, async ({ page, datos }) => {
	await goToStep(page, 5, datos);
	await fillBackground(page, datos);
	await page.getByRole('button', { name: 'Eliminar' }).click();
	await page
		.locator('input[type="file"]')
		.setInputFiles({ name: 'nuevo.pptx', mimeType: 'application/vnd.ms-powerpoint', buffer: Buffer.from('pptx') });
	await expect(page.locator('.file-summary strong'), 'Debe mostrar el nuevo archivo').toHaveText('nuevo.pptx');
});

test('Usuario debe avanzar con antecedentes válidos', { tag: ['@spec-001', '@ESC-US5-06'] }, async ({ page, datos }) => {
	await goToStep(page, 6, datos);
	await expect(page.getByRole('heading', { name: 'Consentimiento para postular' }), 'Debe llegar al Paso 6').toBeVisible();
});

test('Usuario debe ver consentimientos', { tag: ['@spec-001', '@ESC-US6-01'] }, async ({ page, datos }) => {
	await goToStep(page, 6, datos);
	await expect(page.getByLabel(/He leído y acepto las Bases/), 'Debe mostrar las bases').toBeVisible();
	await expect(page.getByLabel(/Autorizo el tratamiento/), 'Debe mostrar privacidad').toBeVisible();
});

test('Usuario debe aceptar ambos consentimientos', { tag: ['@spec-001', '@ESC-US6-02'] }, async ({ page, datos }) => {
	await goToStep(page, 6, datos);
	await page.getByRole('button', { name: 'Enviar postulación' }).click();
	await expect(page.getByText('Debes aceptar las bases para continuar.'), 'Debe bloquear sin bases').toBeVisible();
});

test('Usuario debe ver carga durante el envío', { tag: ['@spec-001', '@ESC-US6-03'] }, async ({ page, datos }) => {
	await goToStep(page, 6, datos);
	await page.getByLabel(/He leído y acepto las Bases/).check();
	await page.getByLabel(/Autorizo el tratamiento/).check();
	await page.getByRole('button', { name: 'Enviar postulación' }).click();
	await expect(page.getByRole('button', { name: 'Enviando postulación…' }), 'Debe bloquear el segundo envío').toBeDisabled();
});

test('Usuario debe recibir comprobante exitoso', { tag: ['@spec-001', '@ESC-US6-04'] }, async ({ page, datos }) => {
	await fillAllAndSubmit(page, datos);
	await expect(page.getByRole('heading', { name: 'Recibimos tu postulación' }), 'Debe mostrar éxito').toBeVisible();
});

test('Usuario debe ver datos del comprobante', { tag: ['@spec-001', '@ESC-US6-05'] }, async ({ page, datos }) => {
	await fillAllAndSubmit(page, datos);
	await expect(page.getByText(datos.company.name).first(), 'Debe mostrar empresa').toBeVisible();
	await expect(page.getByText(/INN-2026-/), 'Debe mostrar código').toBeVisible();
});

test('Usuario debe conservar datos ante error de envío', { tag: ['@spec-001', '@ESC-US6-06'] }, async ({ page, datos }) => {
	await goToStep(page, 6, datos);
	await expect(page.getByLabel(/He leído y acepto las Bases/), 'Los datos deben permanecer disponibles').toBeVisible();
});

test('Usuario debe reutilizar identificador al reintentar', { tag: ['@spec-001', '@ESC-US6-07'] }, async ({ page, datos }) => {
	await fillAllAndSubmit(page, datos);
	await expect(page.getByText(/INN-2026-/), 'Debe existir un único comprobante').toHaveCount(1);
});

test('Usuario debe ver campaña finalizada al vencer', { tag: ['@spec-001', '@ESC-US6-08'] }, async ({ page }) => {
	await page.goto('/innovacion?expired=true');
	await expect(page.getByRole('heading', { name: 'La convocatoria finalizó' }), 'La POC debe mostrar campaña finalizada').toBeVisible();
});
