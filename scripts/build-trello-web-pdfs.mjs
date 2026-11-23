import {execFileSync} from 'node:child_process';
import {writeFileSync,readFileSync} from 'node:fs';
export const WEB_REF='ec5a2f5cc8bac0218ba51264c8aca3c41ad3eb84';
const source=path=>execFileSync('git',['show',`${WEB_REF}:${path}`],{encoding:'utf8'});
const change=(text,from,to)=>{if(!text.includes(from))throw new Error(`Web PDF source changed: ${from}`);return text.replace(from,to);};
export function webPdfFiles(){
 let pdf=source('frontend/src/utils/pdfGenerator.js');
 pdf=change(pdf,"import { loadPdfEngine } from '../services/documentEngines';",'// Engine injection only; renderer sourced unchanged from the published web commit.');
 pdf=change(pdf,"'../components/questionMatrixRows.mjs'","'./questionMatrixRows.mjs'");
 pdf=change(pdf,"'../../../supabase/functions/_shared/formFields.mjs'","'./formFields.mjs'");
 pdf=change(pdf,'mainSignature, companyLogo })','mainSignature, companyLogo, jsPDF })');
 pdf=change(pdf,'  const jsPDF = await loadPdfEngine();','');
 let machinery=source('frontend/src/utils/machineryExports.js').split('export function historySheets')[0];
 machinery=change(machinery,"'./machineryPdfLayout.js'","'./machineryPdfLayout.mjs'");
 machinery=change(machinery,"import { loadPdfEngine, loadSpreadsheetEngine } from '../services/documentEngines.js';",'// Engine injection only; export sourced from the published web commit.');
 machinery=change(machinery,'const jsPDF = await loadPdfEngine();','const jsPDF = data.jsPDF;');
 return {'pdf.mjs':pdf,'machinery.mjs':machinery,'machineryPdfLayout.mjs':source('frontend/src/utils/machineryPdfLayout.js'),'questionMatrixRows.mjs':source('frontend/src/components/questionMatrixRows.mjs'),'formFields.mjs':source('supabase/functions/_shared/formFields.mjs')};
}
if(process.argv[1]?.endsWith('build-trello-web-pdfs.mjs')){
 for(const [name,content] of Object.entries(webPdfFiles())){
  const path=`supabase/functions/trello-registros/${name}`;
  if(process.argv.includes('--check')){if(readFileSync(path,'utf8').replace(/\r\n/g,'\n')!==content.replace(/\r\n/g,'\n'))throw new Error(`PDF differs from published web: ${name}`);}
  else writeFileSync(path,content);
 }
 console.log(`Web PDF parity: ${WEB_REF}`);
}
