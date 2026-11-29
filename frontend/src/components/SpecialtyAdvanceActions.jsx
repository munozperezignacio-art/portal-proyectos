import React from 'react';
import {Plus} from 'lucide-react';
import {specialtyOptions} from '../../../mobile/src/lib/specialtyOptions.mjs';
export default function SpecialtyAdvanceActions({workId,parts,history,mode,onChange}){
 if(String(history?.workId)!==String(workId)||!specialtyOptions(parts,history?.settings,history?.registrationTypes,history).length)return null;
 return <button type="button" aria-expanded={mode==='especialidad'} onClick={()=>onChange(mode==='especialidad'?'registro':'especialidad')} className="bg-blue-900 hover:bg-blue-800 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition shadow-xs"><Plus className="w-4 h-4"/>Avance por especialidad</button>;
}
