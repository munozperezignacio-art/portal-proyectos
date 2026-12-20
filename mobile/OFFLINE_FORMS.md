# Formularios por obra sin conexión — pendiente de publicación

Implementación local, noviembre 2026. No generar ni publicar APK sin nueva autorización.

## Uso

- Obra → Registros operacionales reúne todos los formularios de la obra,
  incluidos los de Prevención. Prevención solo consulta respuestas de su categoría.
- Descargar con sesión y conexión: catálogo publicado, preguntas, versión firmada,
  centros y opciones vinculadas. El catálogo se descarga automáticamente al iniciar,
  volver a primer plano, entrar al listado o recuperar conexión, solo si pasaron
  24 horas desde el último intento. La marca persiste por empresa/usuario.
  La descarga usa hasta cuatro solicitudes a la vez, guarda el avance cada ocho
  formularios y conserva la copia anterior de los que fallen. Una descarga cortada
  o incompleta se reintenta a los 10 minutos; solo una completa espera 24 horas.
  «Actualizar ahora» permite adelantar la descarga. Un fallo conserva el catálogo
  anterior y permite reintento manual; no genera consultas repetitivas.
- Completar, fotografiar, firmar y recuperar borradores sin conexión.
- Finalizar congela el registro. Solo los finalizados pasan a la cola.
- La app abierta envía finalizados al recuperar conexión, volver a primer plano
  o finalizar el registro. No hay temporizador periódico para formularios.
  El envío de pendientes no espera la actualización diaria del catálogo.
  Android con la app cerrada no se promete como servicio de fondo.
- Borradores, Pendientes y Enviados son los registros de ese usuario/teléfono.
  Los registros históricos de Prevención siguen disponibles en su consulta actual.
- No borrar datos de la app/desinstalar mientras haya pendientes. Guardado local
  no es respaldo remoto. Se conservan fotos y firmas dentro de almacenamiento
  privado fragmentado para no superar el límite por fila de Android.

## Compatibilidad y seguridad

- Reutiliza controles nativos, tema de la plataforma y reglas del navegador.
- La copia local `src/lib/formRules.mjs` debe coincidir con
  `supabase/functions/_shared/formFields.mjs`; una prueba comprueba la paridad.
  La copia es necesaria porque el proceso oficial de APK empaqueta solo mobile.
- Aislamiento de caché por empresa y usuario. Envío autenticado y nueva validación
  de permisos/obra en servidor; sin clave privilegiada en el móvil.
- Versión firmada por servidor, vinculada a usuario/formulario/empresa. Una
  actualización del formulario no cambia los borradores ni las respuestas previas.
- Identificador estable por registro e índice único: una respuesta perdida se
  reintenta sin duplicar. El servidor confirma el ID antes de mostrar Enviado.
- Checklists exclusivos de QR, registros `maquinaria_uso` y el flujo de
  cumplimiento de formularios asignados mantienen sus rutas existentes. No se
  anuncian como formularios operacionales genéricos sin conexión.

## Orden de publicación futura

1. Revisar/aplicar `20261129012819_mobile_form_idempotency.sql` (índice solamente).
2. Publicar `formulario-publico`, incluido `_shared/mobileForms.mjs`.
3. Publicar el lector web que usa la versión guardada en respuestas móviles.
4. Incluir también los cambios pendientes de especialidades sin conexión y
   apertura inmediata de Ejecución/Topografía en la próxima APK oficial.
5. Probar físicamente modo avión, cierre/reapertura, cámara, firma y reconexión.

La app no habilita Finalizar nuevos formularios sin la versión firmada del
servicio actualizado. No aplicar el servicio antes del índice de idempotencia.

## Verificaciones locales

- `npm run typecheck --prefix mobile`
- `npm test --prefix mobile`
- Desde frontend: `node tests/mobileOfflineFormsBrowser.mjs`
- Desde frontend: `node tests/mobileFormServer.test.mjs`
- Desde frontend: `node tests/mobileFormEndpoint.test.mjs`
- Desde frontend: `node tests/mobileSpecialtyBrowser.mjs`
- Exportación local Android con Expo, sin generar APK ni distribuirla.

Pruebas de navegador usan los componentes reales sobre React Native Web;
la cámara/firma y transporte se simulan. Pruebas del endpoint usan su código real
con base simulada; el índice se verifica con PostgreSQL embebido. No son pruebas
contra producción ni sustituyen una prueba física en Android.
