'use strict';
module.exports=async function deskAction(page,category,label){
 if(category==='bible'){
  const panel=page.locator('#next-bible-panel');
  if(!(await panel.isVisible()))await page.locator('#next-bible').click();
  await panel.waitFor();return;
 }
 const panel=page.locator('#next-add-panel');
 if(!(await panel.isVisible()))await page.locator('#next-add').click();
 const control=page.locator(category==='song'?'#next-add-song':'#desk-add-'+category);
 if(!(await control.isVisible()))await panel.getByRole('button',{name:'Back',exact:true}).click();
 await control.click();
 if(category==='media'){
  const actions={'Presentation (PDF / PowerPoint)':'document',Images:'images',Videos:'videos'};
  if(!actions[label])throw new Error('Unknown media action '+label);
  await page.locator('#next-add-'+actions[label]).click();
 }
};
