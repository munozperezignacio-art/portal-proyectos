import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { FILE_BUCKET, collectFileRefs, isFileRef, keepKnownRefs, parseFileRef, removeUploaded, signedFileUrl, storeDataUrlsDeep } from "../_shared/storedFiles.mjs";
import { loadCompanyBranding } from "../_shared/companyBranding.mjs";
import { mergePortalSubmission, portalBrand } from "../_shared/accreditationPortal.mjs";

const cors = {
  "Access-Control-Allow-Origin": "https://www.obraxis.cl",
  "Access-Control-Allow-Headers": "authorization,content-type,x-client-info,apikey",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
};
const out = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const clean = (value: unknown, max = 160) => String(value ?? "").trim().slice(0, max);
const docsOf = (entity: Record<string, unknown>) => [entity.companyDocs, entity.personalList, entity.equiposList];
const digest = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))).map(byte => byte.toString(16).padStart(2, "0")).join("");

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return out({ error: "Método no permitido" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return out({ error: "Servicio no configurado" }, 500);
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).length > 12 * 1024 * 1024) return out({ error: "La carga supera el tamaño permitido" }, 413);
    const body = JSON.parse(rawBody);
    const tipo = clean(body?.tipo, 20);
    const action = clean(body?.action, 20);
    const token = clean(body?.token, 180);
    const clave = clean(body?.clave, 40).toUpperCase();
    // 'marca' sólo necesita el enlace: entrega el nombre y logo de la empresa
    // que solicita la acreditación, para mostrarlos antes de ingresar la clave.
    if (!['subcontrato', 'proveedor'].includes(tipo) || token.length < 8 || (!clave && action !== 'marca')) return out({ error: "Credenciales requeridas" }, 401);
    if (!['marca', 'ingresar', 'guardar', 'ver'].includes(action)) return out({ error: "Acción inválida" }, 400);

    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const ip = clean(request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown', 80);
    const tokenHash = await digest(`${tipo}:${token}:${ip}`);
    const since = new Date(Date.now() - 60_000).toISOString();
    const { count } = await db.from('subcontrato_portal_intentos').select('id', { count: 'exact', head: true }).eq('token_hash', tokenHash).gte('created_at', since);
    if ((count || 0) >= 20) return out({ error: "Demasiadas solicitudes. Intenta nuevamente en un minuto." }, 429);
    await db.from('subcontrato_portal_intentos').insert({ token_hash: tokenHash });

    const table = tipo === 'subcontrato' ? 'acreditaciones_subcontratos' : 'acreditaciones_proveedores';
    const { data: entity } = await db.from(table).select('id,empresa,empresa_nombre,rut_empresa,obra_asociada,correo_contacto,estado,estado_cumplimiento,"companyDocs","personalList","equiposList",secciones,credencial_pass').eq('token_acceso', token).maybeSingle();
    if (!entity || entity.estado === 'Archivado') return out({ error: action === 'marca' ? "Enlace no disponible" : "Credenciales inválidas" }, action === 'marca' ? 404 : 403);
    const marca = portalBrand(entity, await loadCompanyBranding(db, entity.empresa, 'razon_social,logo_url,color_primario').catch(() => null));
    if (action === 'marca') return out({ marca });
    if (clean(entity.credencial_pass, 40).toUpperCase() !== clave) return out({ error: "Credenciales inválidas" }, 403);

    const knownRefs = collectFileRefs(docsOf(entity)) as Set<string>;

    // Abrir un documento ya cargado: URL firmada de 5 minutos, sólo para
    // archivos de esta misma acreditación.
    if (action === 'ver') {
      const ref = clean(body?.ref, 1024);
      if (!isFileRef(ref) || !knownRefs.has(ref)) return out({ error: "Documento no disponible" }, 404);
      return out({ url: await signedFileUrl(db, ref, { expiresIn: 300 }) });
    }

    if (action === 'guardar') {
      // El estado de revisión lo decide la empresa: se conserva el de la base y
      // todo archivo nuevo queda "Pendiente de Revisión" (ver accreditationPortal.mjs).
      // Sólo se aceptan cambios en las pestañas que la empresa pidió.
      const secciones = Array.isArray(entity.secciones) && entity.secciones.length ? entity.secciones : ['empresa', 'personal', 'equipos'];
      const merged = mergePortalSubmission(entity, {
        companyDocs: secciones.includes('empresa') ? keepKnownRefs(body?.companyDocs && typeof body.companyDocs === 'object' && !Array.isArray(body.companyDocs) ? body.companyDocs : {}, knownRefs) : {},
        personalList: secciones.includes('personal') ? keepKnownRefs(Array.isArray(body?.personalList) ? body.personalList.slice(0, 1000) : [], knownRefs) : [],
        equiposList: secciones.includes('equipos') ? keepKnownRefs(Array.isArray(body?.equiposList) ? body.equiposList.slice(0, 1000) : [], knownRefs) : [],
      });
      // Los PDF e imágenes nuevos (data URL) se suben a Storage y en la fila
      // queda sólo la referencia storage://archivos-empresa/<empresa>/acreditaciones/...
      const uploaded: string[] = [];
      const options = { empresa: entity.empresa, modulo: 'acreditaciones', cache: new Map() };
      let companyDocs, personalList, equiposList;
      try {
        companyDocs = await storeDataUrlsDeep(db, options, merged.companyDocs, uploaded);
        personalList = await storeDataUrlsDeep(db, options, merged.personalList, uploaded);
        equiposList = await storeDataUrlsDeep(db, options, merged.equiposList, uploaded);
        // estado_cumplimiento no cambia aquí: sólo sube cuando la empresa aprueba.
        const { error } = await db.from(table).update({ "companyDocs": companyDocs, "personalList": personalList, "equiposList": equiposList, updated_at: new Date().toISOString() }).eq('id', entity.id).eq('empresa', entity.empresa);
        if (error) throw error;
      } catch (error) {
        await removeUploaded(db, uploaded);
        throw error;
      }
      // Documentos reemplazados o quitados: se borra su archivo anterior.
      const stillUsed = collectFileRefs([companyDocs, personalList, equiposList]) as Set<string>;
      const replaced = [...knownRefs].filter(ref => !stillUsed.has(ref)).map(ref => parseFileRef(ref))
        .filter(parsed => parsed?.bucket === FILE_BUCKET && parsed.path.startsWith(`${entity.empresa}/acreditaciones/`)).map(parsed => parsed!.path);
      await removeUploaded(db, replaced);
      entity.companyDocs = companyDocs;
      entity.personalList = personalList;
      entity.equiposList = equiposList;
    }

    const { data: config } = await db.from('acreditaciones_config_docs').select('company_docs,worker_docs,equipo_docs,supplier_docs,supplier_worker_docs,supplier_equipo_docs').eq('empresa', entity.empresa).maybeSingle();
    const publicEntity = { ...entity } as Record<string, unknown>;
    delete publicEntity.credencial_pass;
    return out({ entidad: publicEntity, configuracion: config || null, marca });
  } catch (error) {
    console.error(error);
    return out({ error: error instanceof Error ? error.message : "Error interno" }, 500);
  }
});
