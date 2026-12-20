import React,{useState} from 'react';
import './SpecialtyProtocols.css';
const fields=[['cota_inicial','Cota inicial (m)'],['cota_final','Cota final (m)'],['norte_real','Norte medido (m)'],['este_real','Este medido (m)'],['cota_real','Cota medida (NPT)']];
const historicKeys=[...fields.map(([k])=>k),'cota_diseno','deformacion','cst','bst','profundidad_control'];
const present=v=>v!=null&&String(v).trim()!=='';
export default function SpecialtyPileTopography({element,disabled,onSave,historical={},mode='topography',badge,startOpen=false,focus}){
 const controlsOnly=mode==='controls';
 // Each row action edits one thing: the BST/CST control or the comment. Without a focus both are shown.
 const showControl=controlsOnly&&focus!=='comment',showComment=controlsOnly&&focus!=='control';
 const editableKeys=controlsOnly?['tipo_control','deformacion','cst','bst','profundidad_control','observaciones']:[...fields.map(([k])=>k),'cota_diseno'];
 const [data,setData]=useState(element.topografia||{});
 const [control,setControl]=useState(focus==='control'||['deformacion','cst','bst','profundidad_control','tipo_control'].some(k=>present(element.topografia?.[k])));
 const [error,setError]=useState(''),[saving,setSaving]=useState(false),[open,setOpen]=useState(startOpen);
 const input=(key,label)=><label key={key}>{label}<input aria-label={label} inputMode="decimal" disabled={disabled||saving} value={data[key]??''} onChange={e=>setData({...data,[key]:e.target.value.replace(',','.')})}/></label>;
 const save=async()=>{
  const numeric=historicKeys.filter(k=>editableKeys.includes(k)&&present(data[k]));
  if(numeric.some(k=>!Number.isFinite(Number(data[k])))){setError('Revisa los valores numéricos antes de guardar.');return;}
  if(showControl&&control&&(!['BST','CST'].includes(data.tipo_control)&&!present(data.cst)&&!present(data.bst))){setError('Selecciona BST o CST para el control.');return;}
  if(showControl&&control&&(!present(data.deformacion)&&!present(data.cst)&&!present(data.bst)||!present(data.profundidad_control))){setError('Completa la deformación y profundidad del control.');return;}
  const saved={...element.topografia,...Object.fromEntries(editableKeys.filter(k=>Object.hasOwn(data,k)).map(k=>[k,data[k]]))};
  setSaving(true);setError('');try{await onSave(saved);}catch(e){setError(e.message);}finally{setSaving(false);}
 };
 // The controls editor is opened for one pile from its row, so it has no collapsible header of its own.
 const Box=controlsOnly?'div':'details',boxProps=controlsOnly?{className:'specialty-protocols protocol-pile protocol-pile-flat'}:{className:'specialty-protocols protocol-pile',open,onToggle:e=>setOpen(e.currentTarget.open)};
 return <Box {...boxProps}>{!controlsOnly&&<summary><span className="inline-flex items-center gap-2">Pila {element.numero} · {element.frente||'Sin frente'}{badge}</span></summary>}
  {!controlsOnly&&historicKeys.some(k=>editableKeys.includes(k)&&present(historical[k]))&&<div className="protocol-history"><p>Hay mediciones del Excel histórico disponibles para esta pila.</p><button disabled={disabled||saving} onClick={()=>setData(prev=>({...prev,...Object.fromEntries(historicKeys.filter(k=>editableKeys.includes(k)&&!present(prev[k])&&present(historical[k])).map(k=>[k,String(historical[k]).replace(',','.')]))}))}>Copiar datos históricos faltantes</button></div>}
  {!controlsOnly&&<><h4>Mediciones topográficas de la pila</h4><div className="protocol-fields">{fields.map(([k,label])=>input(k,label))}</div>
  {present(data.cota_diseno)&&<p>Cota de diseño histórica: {data.cota_diseno} m. Se conserva; los nuevos protocolos usan la plataforma configurada como cota de proyecto.</p>}</>}
  {showControl&&(!control?<button disabled={disabled||saving} onClick={()=>setControl(true)}>Agregar BST / CST</button>:<div role="group" aria-label="Control BST / CST de esta pila" className="protocol-control"><p className="protocol-control-title">Ítem 3.0 · Control BST / CST</p>
   <div className="protocol-fields"><label>Tipo de ensayo<select aria-label="Tipo de ensayo" disabled={disabled||saving} value={data.tipo_control||''} onChange={e=>setData({...data,tipo_control:e.target.value})}><option value="">Selecciona…</option><option>BST</option><option>CST</option></select></label>{input('deformacion','Deformación (cm)')}{input('profundidad_control','Profundidad de control (m)')}</div>
   {(present(data.cst)||present(data.bst))&&<div className="protocol-fields">{present(data.cst)&&input('cst','CST histórico (cm)')}{present(data.bst)&&input('bst','BST histórico (cm)')}</div>}
  </div>)}
  {showComment&&<label>Comentarios de esta pila (opcional)<textarea aria-label="Comentarios de esta pila" autoFocus={focus==='comment'} disabled={disabled||saving} rows={3} value={data.observaciones??''} onChange={e=>setData({...data,observaciones:e.target.value})}/></label>}
  {!controlsOnly&&present(data.referencia)&&<p className="protocol-history">Referencia histórica de esta pila: {data.referencia}. Se conserva sin modificar.</p>}
  {error&&<p role="alert">{error}</p>}<button disabled={disabled||saving} onClick={save}>{saving?'Guardando…':!controlsOnly?'Guardar topografía':focus==='control'?'Guardar BST / CST':focus==='comment'?'Guardar comentario':'Guardar BST / CST y comentario'}</button>
 </Box>;
}
