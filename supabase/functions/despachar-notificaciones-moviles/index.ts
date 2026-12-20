import {dispatchRoleEmails} from '../_shared/roleNotificationEmails.ts';
import {enrichNotification} from '../_shared/notificationContext.mjs';
import {notificationText} from '../_shared/notificationText.mjs';
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { createdAfterRegistration, notificationRecipient, pushEnabled } from "../_shared/notificationRecipients.mjs";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
Deno.serve(async req => {
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data: valid, error: authorizationError } = await db.rpc("verify_internal_cron_secret", { p_secret: req.headers.get("x-cron-secret") || "" });
    if (authorizationError || valid !== true) return json({ error: "No autorizado" }, 401);
    await dispatchRoleEmails(db);
    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    let sent = 0, errors = 0, cursor = 0;
    const contextCache=new Map();
    const deactivated = new Set<unknown>();
    const audienceCache = new Map<string, { devices: any[]; profileMap: Map<string, any> }>();
    // Keyset pagination prevents processed events from starving newer ones.
    for (;;) {
      const { data: deliveries, error } = await db.from("notificaciones_entregas")
        .select("id,empresa,evento_codigo,obra_nombre,destinatario,asunto,payload,created_at,notificaciones_reglas(*)")
        .eq("canal", "Plataforma").in("estado", ["Enviada", "Leída"])
        .gte("created_at", since).gt("id", cursor).order("id").limit(300);
      if (error) throw error;
      if (!deliveries?.length) break;
      // Pairs (delivery, device) already reserved: skip them without touching the unique key,
      // so the per-minute rescan of the last 7 days does not raise a duplicate-key error each time.
      const claimed = new Set<string>();
      const { data: existing, error: existingError } = await db.from("notificaciones_push_entregas")
        .select("entrega_id,dispositivo_id").in("entrega_id", deliveries.map((d: any) => d.id));
      if (existingError) throw existingError;
      for (const row of existing || []) claimed.add(row.entrega_id + ":" + row.dispositivo_id);
      for (const delivery of deliveries) {
        cursor = delivery.id;
        if (!pushEnabled(delivery)) continue;
        // Devices, profiles and role preferences are loaded once per company and run.
        let audience = audienceCache.get(delivery.empresa);
        if (!audience) {
          const [deviceResult, profileResult, preferenceResult] = await Promise.all([
            db.from("notificaciones_dispositivos").select("*").eq("empresa", delivery.empresa).eq("activo", true),
            db.from("usuarios").select("id,auth_user_id,usuario,correo,empresa,rol,rol_base,obras").eq("empresa", delivery.empresa),
            db.from("role_notifications").select("settings,roles(nombre)").eq("empresa", delivery.empresa)
          ]);
          if (deviceResult.error || profileResult.error || preferenceResult.error) throw deviceResult.error || profileResult.error || preferenceResult.error;
          for (const profile of (profileResult.data || []) as any[]) profile.notification_settings = preferenceResult.data?.find((p: any) => p.roles?.nombre === profile.rol)?.settings || {};
          audience = { devices: deviceResult.data || [], profileMap: new Map((profileResult.data || []).map((p: any) => [String(p.id), p])) };
          audienceCache.set(delivery.empresa, audience);
        }
        const { devices, profileMap } = audience;
        for (const device of devices) {
          if (deactivated.has(device.id) || claimed.has(delivery.id + ":" + device.id)) continue;
          // History from before this phone was registered stays in the in-app inbox only.
          if (!createdAfterRegistration(delivery, device)) continue;
          const profile: any = profileMap.get(String(device.perfil_id));
          if (!profile || profile.auth_user_id !== device.auth_user_id || !notificationRecipient(delivery, profile)) continue;
          // The unique key reserves the send BEFORE contacting Expo, including concurrent workers.
          const { data: claim, error: claimError } = await db.from("notificaciones_push_entregas")
            .insert({ entrega_id: delivery.id, dispositivo_id: device.id, estado: "Pendiente" }).select("id").single();
          if (claimError?.code === "23505") continue;
          if (claimError || !claim) throw claimError || new Error("No se pudo reservar el envío");
          try {
            const message = {
              to: device.expo_push_token, sound: "default", channelId: "operacion", priority: "high",
              ...notificationText(await enrichNotification(db,delivery,delivery.empresa,contextCache)),
              // Context names requested by the company; no amounts, RUTs or free-text report contents.
              data: { entregaId: delivery.id, route: "/notificacion/" + delivery.id }
            };
            const response = await fetch("https://exp.host/--/api/v2/push/send", {
              method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify(message), signal: AbortSignal.timeout(15000)
            });
            const result = await response.json(), ticket = result?.data;
            const ok = response.ok && ticket?.status === "ok";
            const { error: saveError } = await db.from("notificaciones_push_entregas").update({
              estado: ok ? "Enviada" : "Error", expo_ticket_id: ticket?.id || null,
              error_detalle: ok ? null : String(ticket?.message || "Respuesta no aceptada; revisar antes de reintentar").slice(0, 500),
              enviada_at: ok ? new Date().toISOString() : null
            }).eq("id", claim.id);
            if (saveError) throw saveError;
            if (ok) sent++; else errors++;
            if (ticket?.details?.error === "DeviceNotRegistered") {
              deactivated.add(device.id);
              await db.from("notificaciones_dispositivos").update({ activo: false, updated_at: new Date().toISOString() }).eq("id", device.id);
            }
          } catch {
            errors++;
            await db.from("notificaciones_push_entregas").update({ estado: "Error", error_detalle: "Resultado incierto. No reenviar automáticamente; revisar el proveedor." }).eq("id", claim.id);
          }
        }
      }
      if (deliveries.length < 300) break;
    }
    return json({ ok: true, accepted: sent, errors });
  } catch (error) { return json({ error: error instanceof Error ? error.message : String(error) }, 400); }
});
