import { loadPdfEngine } from '../services/documentEngines';
import { companyLogoForPdf } from './companyLogo';
import { groupQuestions } from '../components/questionMatrixRows.mjs';
import { visibleFormFields } from '../../../supabase/functions/_shared/formFields.mjs';
import { inlineFileValues, collectFileRefs } from './storedFiles';
import { instructionLines } from './richText';

/**
 * Genera un archivo PDF a partir del formulario y las respuestas dadas.
 * Retorna la representación en string Base64 del archivo PDF generado.
 */
export async function generateFormPdf({ form, metadata, answers: answerSource, mainSignature: signatureSource, companyLogo: logoSource }) {
  // Fotos y firmas en Storage llegan como referencia o URL firmada: jsPDF necesita el contenido.
  const needsStorage = collectFileRefs([answerSource, signatureSource]).size > 0 || /\/storage\/v1\/object\//.test(JSON.stringify([answerSource ?? null, signatureSource ?? null]));
  const supabase = needsStorage ? (await import('../supabaseClient')).supabase : null;
  const answers = needsStorage ? await inlineFileValues(supabase, answerSource || {}) : (answerSource || {});
  const mainSignature = needsStorage ? await inlineFileValues(supabase, signatureSource) : signatureSource;
  const jsPDF = await loadPdfEngine();
  // Acepta el logo como URL de Storage, data URL o bytes.
  const companyLogo = await companyLogoForPdf(logoSource);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  let y = 20;
  const pageHeight = 297;
  const margin = 20;
  const contentWidth = 170; // 210 - 20*2
  const signatureField = (form.campos || []).find(field => field.type === 'signature');

  const checkPage = (heightNeeded) => {
    if (y + heightNeeded > pageHeight - margin) {
      doc.addPage();
      y = margin;
      drawHeader();
    }
  };

  const drawHeader = () => {
    // Caja del encabezado corporativo de tres columnas Obraxis
    doc.setLineWidth(0.28);doc.setDrawColor(0);
    doc.setFillColor(255, 255, 255);
    doc.rect(margin, y, contentWidth, 24, 'FD');

    // Separadores verticales
    doc.line(margin + 45, y, margin + 45, y + 24);
    doc.line(margin + 125, y, margin + 125, y + 24);

    // Columna 1: Logo
    if (companyLogo) {
      try {
        // Cada empresa puede usar un logo con proporciones distintas. Se escala
        // dentro del recuadro disponible sin deformarlo y se centra visualmente.
        const image = doc.getImageProperties(companyLogo);
        const maxWidth = 39;
        const maxHeight = 18;
        const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
        const logoWidth = image.width * scale;
        const logoHeight = image.height * scale;
        const logoX = margin + (45 - logoWidth) / 2;
        const logoY = y + (24 - logoHeight) / 2;
        doc.addImage(companyLogo, image.fileType || 'PNG', logoX, logoY, logoWidth, logoHeight);
      } catch {
        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text(form.empresa || 'OBRAXIS', margin + 22.5, y + 13, { align: 'center' });
      }
    } else {
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(form.empresa || 'OBRAXIS', margin + 22.5, y + 13, { align: 'center' });
    }

    // Columna 2: Título y Subtítulo Central
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('REGISTRO OPERACIONAL DIGITAL', margin + 85, y + 8, { align: 'center' });
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    const titleText = (form.titulo || 'Formulario de Prevención').toUpperCase();
    doc.text(doc.splitTextToSize(titleText, 74).slice(0, 3), margin + 85, y + 13, { align: 'center' });

    // Columna 3: Metadatos de la Revisión
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`Código: ${form.codigo || 'N/A'}`, margin + 128, y + 7);
    doc.text(`Fecha: ${form.fecha_revision || 'N/A'}`, margin + 128, y + 13);
    doc.text(`Revisión: ${form.revision || 'N/A'}`, margin + 128, y + 19);

    y += 32;
  };

  // 1. Dibujar Encabezado
  drawHeader();

  // 2. Tabla de Metadatos de la Inspección
  doc.setDrawColor(0);
  doc.setFillColor(248, 250, 252); // Slate 50
  
  // Fondo de tabla metadatos
  doc.rect(margin, y, contentWidth, 22, 'FD');
  
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  
  doc.text('Inspector / Autor:', margin + 5, y + 8);
  doc.text('Obra / Proyecto:', margin + 5, y + 16);
  
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(doc.splitTextToSize(metadata.inspector || 'Anónimo', 65).slice(0, 2), margin + 40, y + 6);
  doc.text(doc.splitTextToSize(metadata.proyecto_nombre || 'General', 120).slice(0, 2), margin + 40, y + 15);

  // Fecha y hora a la derecha
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('Fecha:', margin + 110, y + 8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(/^\d{4}-\d{2}-\d{2}$/.test(metadata?.fecha || '') ? metadata.fecha.split('-').reverse().join('-') : new Date().toLocaleDateString('es-CL'), margin + 125, y + 8);
  
  y += 32;

  // 3. Detalle de Respuestas del Formulario
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('Detalle del registro', margin, y);
  y += 6;

  let lastSection='',sectionCount=0,currentSection='';
  const sectionBand=section=>{
    checkPage(34);lastSection=section;sectionCount++;
    doc.setDrawColor(0);doc.setFillColor(237,241,245);doc.setFont('helvetica','bold');doc.setFontSize(10);
    const heading=doc.splitTextToSize(String(sectionCount).padStart(2,'0')+'   '+section.toUpperCase(),contentWidth-8);
    const h=6+heading.length*4.4;doc.rect(margin,y,contentWidth,h,'FD');doc.setTextColor(20,30,43);doc.text(heading,margin+4,y+6);y+=h+2;
  };
  groupQuestions(visibleFormFields(form.campos || [],answers)).forEach(({field,rows,title}) => {
    if (!rows && field.type==='heading') {
      currentSection=String(field.label||'').trim();
      if(currentSection&&currentSection!==lastSection)sectionBand(currentSection);
      return;
    }
    if (!rows && field.type==='instructions') {
      checkPage(16);
      y+=2;
      doc.setTextColor(30,41,59);
      for (const [text,style,size] of [[field.label,'bold',10],...instructionLines(field)]) {
        if (!text) continue;
        doc.setFont('helvetica',style); doc.setFontSize(size);
        for (const line of doc.splitTextToSize(text,contentWidth)) {
          // jsPDF escribe sobre la línea base: se baja el texto dentro de su renglón para no montarse sobre el bloque anterior.
          const lineHeight=Math.max(5,size*0.5);
          checkPage(lineHeight); doc.text(line,margin,y+size*0.36); y+=lineHeight;
        }
        y+=size===10&&style==='bold'?2:1;
      }
      y+=2;
      return;
    }
    const parts=String(rows?title:field.label||'').split(' · ');
    const section=parts.length>1?parts.shift():currentSection||'Registro';
    if(section!==lastSection)sectionBand(section);
    if(!rows && ['text','textarea','date','time','number','select','radio','checkbox','tel','email','rating','data_lookup'].includes(field.type)){
      const v=answers[field.id];
      const value=v==null?'Sin respuesta':Array.isArray(v)?v.join(', '):typeof v==='object'?Object.entries(v).filter(([k])=>!k.startsWith('_')).map(([,x])=>x).filter(Boolean).join(' · ')||v._display:String(v);
      doc.setFont('helvetica','bold');doc.setFontSize(9);const label=doc.splitTextToSize(parts.join(' · ')||field.label,76);
      doc.setFont('helvetica','normal');const answer=doc.splitTextToSize(String(value||'Sin respuesta'),82);
      for(let n=0;n<Math.max(label.length,answer.length);n+=36){
        const a=label.slice(n,n+36),b=answer.slice(n,n+36),h=7+Math.max(a.length,b.length)*4.4;
        checkPage(h+1);doc.setDrawColor(0);doc.setFillColor(248,249,250);doc.rect(margin,y,82,h,'FD');doc.rect(margin+82,y,contentWidth-82,h);
        doc.setTextColor(23,32,45);doc.setFontSize(9);doc.setFont('helvetica','bold');doc.text(a,margin+3,y+5.5);doc.setFont('helvetica','normal');doc.text(b,margin+85,y+5.5);y+=h;
      }y+=1.3;return;
    }
    if(field.type==='notice'){
      y+=4;doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(35,45,60);
      for(const line of doc.splitTextToSize(field.label,contentWidth)){checkPage(5);doc.text(line,margin,y);y+=5;}
      y+=3;return;
    }
    if (rows) {
      // Split wide matrices into column bands; never shrink alternatives to illegibility.
      for(let start=0;start<field.options.length;start+=5){
        const options=field.options.slice(start,start+5);
        const widths=[76,...options.map(()=>(contentWidth-76)/options.length)];
        const wrap=(cells,bold)=>{doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(8);return cells.map((s,i)=>doc.splitTextToSize(String(s),widths[i]-4));};
        const height=lines=>4+Math.max(1,...lines.map(c=>c.length))*3.5;
        const draw=(lines,head)=>{
          const h=height(lines);let x=margin;
          doc.setFont('helvetica',head?'bold':'normal');doc.setFontSize(8);doc.setTextColor(20,38,66);
          lines.forEach((ls,i)=>{doc.setDrawColor(0);doc.setFillColor(...(head?[237,241,245]:[255,255,255]));doc.rect(x,y,widths[i],h,'FD');doc.text(ls,i?x+widths[i]/2:x+2,y+4,{align:i?'center':'left',lineHeightFactor:1.2});x+=widths[i];});y+=h;
        };
        const headers=wrap(['Pregunta',...options],true);
        const heading=()=>{doc.setFont('helvetica','bold');doc.setFontSize(10);doc.setTextColor(20,38,66);doc.text(title,margin,y+4);y+=7;draw(headers,true);};
        rows.forEach(({field:row,question},i)=>{
          const lines=wrap([question,...options.map(o=>answers[row.id]===o?'X':'')],false);
          if(i===0){checkPage(7+height(headers)+height(lines));heading();}
          else if(y+height(lines)>pageHeight-margin){doc.addPage();y=margin;drawHeader();heading();}
          draw(lines,false);
        });y+=5;
      }
      return;
    }
    // La firma principal se almacena separada en respuestas históricas. Si el
    // formulario contiene un campo firma, pertenece a ese campo y no a un
    // segundo bloque genérico de firma al final del documento.
    const val = answers[field.id] ?? (field.id === signatureField?.id ? mainSignature : undefined);
    
    // Calcular altura estimada requerida para la pregunta
    let heightNeeded = 12;
    if (field.type === 'repeater' && Array.isArray(val)) {
      heightNeeded = 15 + (val.length * 15);
    } else if (field.type === 'signature' && val) {
      heightNeeded = 25;
    }
    
    checkPage(heightNeeded);

    // Dibujar Pregunta / Campo
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, margin + contentWidth, y);
    y += 5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    const labelLines = doc.splitTextToSize(field.label || 'Campo', contentWidth);
    labelLines.forEach(line => { checkPage(5); doc.text(line, margin, y); y += 5; });

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);

    if (field.type === 'repeater') {
      if (Array.isArray(val) && val.length > 0) {
        val.forEach((instance, instIdx) => {
          if (instIdx > 0) {
            checkPage(7);
            doc.setDrawColor(226, 232, 240);
            doc.line(margin + 5, y, margin + contentWidth - 5, y);
            y += 5;
          }
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(15, 23, 42);
          
          Object.entries(instance).forEach(([subId, subVal]) => {
            const subField = field.subFields?.find(sf => sf.id === subId);
            const subLabel = subField ? subField.label : subId;
            
            checkPage((subField?.type === 'photo' || subField?.type === 'signature') && subVal ? 45 : 10);
            if ((subField?.type === 'signature' || subField?.type === 'photo') && subVal) {
              doc.text(`- ${subLabel}: ${subField?.type === 'photo' ? '[Evidencia fotográfica]' : '[Firma Digital]'}`, margin + 10, y);
              try {
                doc.addImage(subVal, 'PNG', margin + 50, y - 4, subField?.type === 'photo' ? 60 : 40, subField?.type === 'photo' ? 35 : 15);
                y += subField?.type === 'photo' ? 32 : 12;
              } catch {
                // Si la imagen falla
              }
            } else {
              const lines = doc.splitTextToSize(`- ${subLabel}: ${Array.isArray(subVal) ? subVal.join(', ') : subVal ?? 'Sin respuesta'}`, contentWidth - 15);
              lines.forEach(line => { checkPage(5); doc.text(line, margin + 10, y); y += 5; });
            }
            y += 5;
          });
          y += 2;
        });
      } else {
        doc.setFont('helvetica', 'italic');
        doc.text('Sin registros ingresados', margin + 5, y);
        y += 5;
      }
    } else if (field.type === 'signature' && val) {
      try {
        doc.addImage(val, 'PNG', margin, y - 3, 40, 15);
        y += 15;
      } catch {
        doc.text('[Firma Registrada]', margin, y);
        y += 5;
      }
    } else if (field.type === 'attachments' && Array.isArray(val)) {
      for(const attachment of val){
        const caption=doc.splitTextToSize(attachment.name,contentWidth);
        const image=field.includeInPdf!==false && doc.getImageProperties(attachment.data);
        const scale=image?Math.min(contentWidth/image.width,70/image.height):0;
        const height=image?image.height*scale:0;
        checkPage(height+caption.length*5+8);
        doc.text(caption,margin,y);y+=caption.length*5;
        if(image)doc.addImage(attachment.data,image.fileType,margin,y,image.width*scale,height);
        y+=height+5;
      }
    } else if (field.type === 'photo' && val) {
      checkPage(40);
      try {
        doc.addImage(val, 'JPEG', margin, y - 3, 60, 35);
        y += 37;
      } catch {
        doc.text('[Evidencia fotográfica registrada]', margin, y);
        y += 5;
      }
    } else if (field.type === 'checkbox') {
      doc.splitTextToSize(Array.isArray(val) && val.length ? val.join(', ') : 'Sin alternativas marcadas', contentWidth).forEach(line => { checkPage(5); doc.text(line, margin, y); y += 5; });
    } else if (field.type === 'data_lookup' && val && typeof val === 'object') {
      Object.entries(val).filter(([key]) => !key.startsWith('_')).forEach(([key, itemValue]) => {
        const label = field.sourceColumns?.find(column => column.key === key)?.label || key;
        const lines = doc.splitTextToSize(`${label}: ${itemValue ?? 'Sin información'}`, contentWidth - 5);
        lines.forEach(line => { checkPage(5); doc.text(line, margin + 5, y); y += 5; });
      });
    } else {
      const textVal = field.type === 'signature' ? '[Espacio para firma]' : field.type === 'photo' ? '[Espacio para evidencia fotográfica]' : String(val ?? 'Sin respuesta');
      // Ajustar texto largo en múltiples líneas
      const splitText = doc.splitTextToSize(textVal, contentWidth);
      splitText.forEach((line) => {
        checkPage(5);
        doc.text(line, margin, y);
        y += 5;
      });
    }

    y += 3; // Margen entre preguntas
  });

  // 4. Firma del Inspector al Pie
  if (mainSignature && !signatureField) {
    checkPage(35);
    y += 5;
    doc.setDrawColor(15, 23, 42);
    doc.line(margin, y, margin + contentWidth, y);
    y += 8;
    
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('FIRMA CONFORMIDAD INSPECTOR', margin, y);
    y += 4;
    
    try {
      doc.addImage(mainSignature, 'PNG', margin, y, 50, 20);
      y += 22;
    } catch {
      doc.setFont('helvetica', 'italic');
      doc.text('[Firma digital cargada]', margin, y);
      y += 8;
    }
  }

  // Generar string Base64 del PDF sin prefijos (data:application/pdf;base64,)
  const pages=doc.getNumberOfPages();
  for(let p=1;p<=pages;p++){doc.setPage(p);doc.setDrawColor(0);doc.line(margin,283,margin+contentWidth,283);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text(form.empresa||'',margin,288);doc.text('Página '+p+' de '+pages,margin+contentWidth,288,{align:'right'});}
  const pdfOutput = doc.output('datauristring');
  const base64Prefix = 'data:application/pdf;filename=generated.pdf;base64,';
  return pdfOutput.substring(base64Prefix.length);
}
