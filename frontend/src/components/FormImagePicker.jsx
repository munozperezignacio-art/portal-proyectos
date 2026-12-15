import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus } from 'lucide-react';

const action = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold disabled:opacity-50';
const cameraError = 'No se pudo abrir la cámara. Revisa los permisos del navegador o elige una imagen.';

function jpeg(source, width, height) {
  const scale = Math.min(1, 1920 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

async function readImage(file, attachments) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const compatible = ['image/jpeg', 'image/png'].includes(file.type) || (!attachments && file.type === 'image/webp');
    if (!compatible || file.size > 1024 * 1024) {
      const data = jpeg(image, image.naturalWidth, image.naturalHeight);
      if (!compatible || data.length < file.size * 4 / 3) {
        return { name: file.name.replace(/\.[^.]+$/, '') + '.jpg', data };
      }
    }
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => resolve({ name: file.name, data: reader.result });
      reader.readAsDataURL(file);
    });
  } finally { URL.revokeObjectURL(url); }
}

function LiveCamera({ onClose, onCapture, onError }) {
  const dialog = useRef(null);
  const video = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let closed = false;
    const modal = dialog.current;
    const preview = video.current;
    modal.showModal();
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then(stream => {
        if (closed) stream.getTracks().forEach(track => track.stop());
        else preview.srcObject = stream;
      }).catch(() => { if (!closed) onError(); });
    return () => {
      closed = true;
      preview.srcObject?.getTracks().forEach(track => track.stop());
      preview.srcObject = null;
      modal.close();
    };
  }, [onError]);
  return <dialog ref={dialog} onCancel={onClose} aria-label="Cámara" className="m-auto w-full max-w-lg rounded-2xl bg-white p-4 backdrop:bg-slate-950/70">
    <video autoPlay muted playsInline ref={video} onCanPlay={() => setReady(true)} className="max-h-[65vh] w-full rounded-xl bg-slate-900" />
    <div className="mt-3 flex justify-end gap-2">
      <button type="button" className={action} onClick={onClose}>Cancelar</button>
      <button type="button" className={action+' bg-primary text-white'} disabled={!ready} onClick={() => {
        const v = video.current;
        if (!v.videoWidth || !v.videoHeight) return onError();
        onCapture({ name: 'foto-'+Date.now()+'.jpg', data: jpeg(v, v.videoWidth, v.videoHeight) });
      }}>Capturar foto</button>
    </div>
  </dialog>;
}

export default function FormImagePicker({ field, value, onChange, onPending, disabled }) {
  const camera = useRef(null);
  const gallery = useRef(null);
  const [showCamera, setShowCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const attachments = field.type === 'attachments';
  const multiple = attachments && field.multiple !== false;
  const items = attachments ? (Array.isArray(value) ? value : []) : value ? [{ data: value, name: field.label }] : [];
  const limit = multiple ? Number(field.maxFiles) || Infinity : 1;
  const failed = React.useCallback(() => { setShowCamera(false); setError(cameraError); }, []);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  function add(images) {
    const next = multiple ? [...items, ...images] : images;
    if (next.length > limit) return setError('Puedes adjuntar hasta '+limit+' imágenes.');
    if (attachments && next.reduce((sum,item) => sum + item.data.length * 0.75, 0) > 7*1024*1024)
      return setError('Las imágenes superan 7 MB. Quita alguna o selecciona archivos más pequeños.');
    setError('');
    onChange(attachments ? next : next[0].data);
  }
  async function select(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    if (multiple && items.length + files.length > limit) return setError('Puedes adjuntar hasta '+limit+' imágenes.');
    setBusy(true);
    onPending(n => n + 1);
    try {
      const images = [];
      for (const file of files) images.push(await readImage(file, attachments));
      if (mounted.current) add(images);
    } catch {
      if (mounted.current) setError('No se pudo leer la imagen. Prueba con otra foto JPG o PNG.');
    } finally {
      if (mounted.current) setBusy(false);
      onPending(n => n - 1);
    }
  }
  return <div className="space-y-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
    <input hidden type="file" ref={camera} accept="image/*" capture="environment" onChange={select} />
    <input hidden type="file" ref={gallery} aria-label={field.label} multiple={multiple} accept={attachments?'image/jpeg,image/png':'image/*'} onChange={select} />
    {(!multiple || items.length < limit) && <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy || disabled} className={action+' bg-primary text-white'} onClick={() => {
        setError('');
        if (window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && 'capture' in camera.current) camera.current.click();
        else if (navigator.mediaDevices?.getUserMedia) setShowCamera(true);
        else failed();
      }}><Camera size={17}/>Tomar foto</button>
      <button type="button" disabled={busy || disabled} className={action+' border border-slate-300 bg-white text-primary'} onClick={() => gallery.current.click()}>
        <ImagePlus size={17}/>{multiple ? 'Elegir imágenes' : 'Elegir imagen'}
      </button>
    </div>}
    {showCamera && <LiveCamera onError={failed} onClose={() => setShowCamera(false)} onCapture={photo => { setShowCamera(false); add([photo]); }}/>}
    {busy && <p role="status" className="text-sm">Preparando imágenes…</p>}
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {items.map((item,i) => <div key={i} className="flex flex-wrap items-center gap-3">
      <img src={item.data} alt={item.name || 'Evidencia'} className="max-h-40 max-w-full rounded-lg border border-slate-200 object-contain"/>
      <button type="button" disabled={busy || disabled} className="p-2 text-xs font-bold text-rose-700" aria-label={'Quitar '+(item.name || 'foto')} onClick={() => {
        setError('');
        onChange(attachments ? items.filter((_,index) => index !== i) : '');
      }}>Quitar</button>
    </div>)}
  </div>;
}
