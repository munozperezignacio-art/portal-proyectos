import { test, expect } from '@playwright/test';

test('Cámara y galería: foto, adjuntos múltiples y grupo repetible', async ({page}, info) => {
  const fields = [
    {id:'photo',type:'photo',label:'Evidencia',required:true},
    {id:'attachments',type:'attachments',label:'Adjuntos',multiple:true,maxFiles:2},
    {id:'group',type:'repeater',label:'Visita',subFields:[{id:'detail',type:'photo',label:'Detalle'}]}
  ];
  let sent;
  await page.route('**/functions/v1/formulario-publico', async route => {
    const body = route.request().postDataJSON();
    if (body.action==='enviar') { sent=body.respuestas; return route.fulfill({json:{id:1}}); }
    return route.fulfill({json:{form:{id:1,titulo:'Fotos',empresa:'Prueba',campos:fields}}});
  });
  await page.goto('/?prevencion_form=test-token-123');
  await page.getByPlaceholder('Nombre del responsable').fill('Prueba');
  const cameras=page.getByRole('button',{name:'Tomar foto'});
  await expect(cameras).toHaveCount(3);
  const image={name:'prueba.png',mimeType:'image/png',buffer:await page.screenshot({clip:{x:0,y:0,width:40,height:40}})};
  const choose=async (button, native=false) => {
    const [picker]=await Promise.all([page.waitForEvent('filechooser'),button.click()]);
    expect(await picker.element().getAttribute('capture')).toBe(native?'environment':null);
    await picker.setFiles(image);
  };
  const gallery=page.getByRole('button',{name:'Elegir imagen',exact:true});
  await choose(gallery.first());
  await expect(page.getByAltText('Evidencia')).toBeVisible();
  await choose(page.getByRole('button',{name:'Elegir imágenes'}));
  await expect(page.getByAltText('prueba.png')).toHaveCount(1);
  if (info.project.use.isMobile) {
    await choose(cameras.nth(1),true);
    await expect(page.getByAltText('prueba.png')).toHaveCount(2);
    await choose(cameras.last(),true);
  } else {
    await page.evaluate(() => {
      const canvas=document.createElement('canvas');
      const stream=canvas.captureStream(5);
      window.testCamera=stream;
      Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>stream}});
      setInterval(()=>canvas.getContext('2d').fillRect(0,0,5,5),100);
    });
    await cameras.nth(1).click();
    await page.getByRole('button',{name:'Capturar foto'}).click();
    await expect.poll(()=>page.evaluate(()=>window.testCamera.getVideoTracks()[0].readyState)).toBe('ended');
    await choose(gallery.last());
  }
  await expect(page.getByAltText('Detalle')).toBeVisible();
  await expect(cameras).toHaveCount(2);
  await page.getByRole('button',{name:'Enviar',exact:true}).click();
  await expect.poll(()=>sent?.attachments?.length).toBe(2);
  expect(sent.photo).toMatch(/^data:image\/png/);
  expect(sent.attachments[1].data).toMatch(/^data:image\/(jpeg|png)/);
  expect(sent.group[0].detail).toMatch(/^data:image\/png/);
});
