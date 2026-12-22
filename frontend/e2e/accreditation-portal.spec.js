import { expect, test } from '@playwright/test';

// Logo de prueba (PNG 1x1) para no depender de la red.
const LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const brand = { nombre: 'Constructora Demo SpA', logo_url: null, logo_base64: LOGO, color_primario: null };

function mockPortal(page, tipo, { clave = 'ABC123', calls = [] } = {}) {
  const entity = {
    id: 9, empresa: 'DEMO', empresa_nombre: tipo === 'subcontrato' ? 'Sub Demo Ltda' : 'Proveedor Demo', rut_empresa: '76.123.456-7', obra_asociada: 'Obra Demo', estado: 'Pendiente', estado_cumplimiento: 0,
    companyDocs: { rut_empresa: { fileName: 'rut.pdf', base64: 'storage://archivos-empresa/DEMO/acreditaciones/rut.pdf', status: 'Rechazado', motivo_rechazo: 'Documento vencido' } },
    personalList: [], equiposList: [],
  };
  return page.route('**/functions/v1/acreditacion-publica', async route => {
    const body = route.request().postDataJSON();
    calls.push(body);
    expect(body.tipo).toBe(tipo);
    if (body.action === 'marca') return route.fulfill({ json: { marca: brand } });
    if (body.clave !== clave) return route.fulfill({ status: 403, json: { error: 'Credenciales inválidas' } });
    if (body.action === 'guardar') return route.fulfill({ json: { entidad: { ...entity, companyDocs: body.companyDocs, personalList: body.personalList, equiposList: body.equiposList }, configuracion: null, marca: brand } });
    return route.fulfill({ json: { entidad: entity, configuracion: null, marca: brand } });
  });
}

for (const tipo of ['subcontrato', 'proveedor']) {
  test(`minisitio de ${tipo}: logo de la empresa, clave, carga de documentos y guardado`, async ({ page }) => {
    const calls = [];
    await mockPortal(page, tipo, { calls });
    page.on('dialog', dialog => dialog.dismiss());
    await page.goto(`/?acreditacion_${tipo === 'subcontrato' ? 'subcontrato' : 'proveedor'}=demo&token=${tipo === 'subcontrato' ? 'sub' : 'prov'}_test123`);

    // Antes de ingresar ya se ve el logo de la empresa que solicita, no el de Obraxis.
    const logo = page.getByRole('img', { name: 'Logo de Constructora Demo SpA' });
    await expect(logo).toBeVisible();
    await expect(logo).toHaveAttribute('src', LOGO);
    await expect(page.getByRole('img', { name: 'Obraxis', exact: true })).toHaveCount(0);
    await expect(page.getByText('Minisitio de Constructora Demo SpA')).toBeVisible();
    expect(calls[0]).toMatchObject({ action: 'marca' });

    // Clave incorrecta: mensaje claro del servidor.
    await page.getByPlaceholder('Ingrese la clave recibida por correo').fill('MALA');
    await page.getByRole('button', { name: /Ingresar al Portal/ }).click();
    await expect(page.getByRole('alert')).toHaveText('Credenciales inválidas');

    await page.getByPlaceholder('Ingrese la clave recibida por correo').fill('abc123');
    await page.getByRole('button', { name: /Ingresar al Portal/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(tipo === 'subcontrato' ? 'Sub Demo Ltda' : 'Proveedor Demo');
    await expect(page.getByRole('img', { name: 'Logo de Constructora Demo SpA' })).toBeVisible();
    await expect(page.getByText('Documento rechazado por Constructora Demo SpA:')).toBeVisible();
    await expect(page.getByText('Documento vencido')).toBeVisible();

    // Reemplaza el documento rechazado y sube uno nuevo.
    const pdf = { name: 'nuevo.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 prueba') };
    await page.locator('input[type=file]').first().setInputFiles(pdf);
    await expect(page.getByText('¡Documento nuevo.pdf cargado!')).toBeVisible();
    await page.locator('input[type=file]').nth(1).setInputFiles({ ...pdf, name: 'otro.pdf' });

    // Registra una persona.
    await page.getByRole('button', { name: /2\. (Personal|Choferes)/ }).click();
    await page.getByRole('button', { name: /Registrar/ }).first().click();
    const dialog = page.locator('form').filter({ has: page.getByRole('button', { name: /Registrar|Guardar|Agregar/ }) }).last();
    const inputs = dialog.locator('input:not([type=file])');
    await inputs.nth(0).fill('Ana Pérez');
    await inputs.nth(1).fill('111111111');
    await dialog.locator('button[type=submit]').click();
    await expect(page.getByText('Ana Pérez', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: /Guardar y Sincronizar/ }).first().click();
    await expect(page.getByText(/sincronizada exitosamente!/)).toBeVisible();
    const saved = calls.find(call => call.action === 'guardar');
    expect(saved.companyDocs.rut_empresa.fileName).toBe('nuevo.pdf');
    expect(saved.companyDocs.rut_empresa.status).toBe('Pendiente de Revisión');
    expect(saved.companyDocs.rut_empresa.base64).toMatch(/^data:application\/pdf;base64,/);
    expect(Object.keys(saved.companyDocs)).toHaveLength(2);
    expect(saved.personalList).toEqual([expect.objectContaining({ nombre: 'Ana Pérez', rut: '11.111.111-1' })]);
  });
}

test('si la empresa no tiene logo, el minisitio muestra su nombre', async ({ page }) => {
  await page.route('**/functions/v1/acreditacion-publica', route => route.fulfill({ json: { marca: { nombre: 'Empresa Sin Logo', logo_url: null, logo_base64: null } } }));
  await page.goto('/?acreditacion_subcontrato=demo&token=sub_test123');
  await expect(page.getByRole('banner')).toHaveText('Empresa Sin Logo');
  await expect(page.getByRole('img', { name: 'Obraxis', exact: true })).toHaveCount(0);
});

test('el minisitio muestra sólo las pestañas que la empresa pidió', async ({ page }) => {
  await page.route('**/functions/v1/acreditacion-publica', route => {
    const body = route.request().postDataJSON();
    if (body.action === 'marca') return route.fulfill({ json: { marca: brand } });
    return route.fulfill({ json: { entidad: { id: 1, empresa: 'DEMO', empresa_nombre: 'Sólo Personal', secciones: ['personal'], companyDocs: {}, personalList: [], equiposList: [] }, configuracion: null, marca: brand } });
  });
  await page.goto('/?acreditacion_subcontrato=demo&token=sub_test123');
  await page.getByPlaceholder('Ingrese la clave recibida por correo').fill('X');
  await page.getByRole('button', { name: /Ingresar al Portal/ }).click();
  await expect(page.getByRole('button', { name: /Personal \(0\)/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Docs\. Empresa/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Equipos \(/ })).toHaveCount(0);
  await expect(page.getByText('Estado de Cumplimiento Empresa:')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Registrar Trabajador/ })).toBeVisible();
});
