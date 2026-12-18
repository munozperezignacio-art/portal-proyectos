import {test,expect} from '@playwright/test';
test('created costs are readable, searchable, editable and removable',async({page},testInfo)=>{
 await page.goto('/e2e/fixtures/projected-costs.html');
 const list=page.getByRole('region',{name:'Costos proyectados creados'});
 await expect(list.getByRole('article')).toHaveCount(2);
 await list.getByRole('searchbox').fill('operativo');
 await expect(list.getByRole('article')).toHaveCount(1);
 await expect(list).toContainText('$20.000');
 await list.getByRole('button',{name:'Editar',exact:true}).click();
 await expect(list).toContainText('$25.000');
 await list.getByRole('button',{name:'Eliminar',exact:true}).click();
 await expect(list.getByRole('article')).toHaveCount(0);
 await list.getByRole('searchbox').fill('');
 await expect(list.getByRole('article')).toHaveCount(1);
 await list.screenshot({path:testInfo.outputPath('projected-cost-cards.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
