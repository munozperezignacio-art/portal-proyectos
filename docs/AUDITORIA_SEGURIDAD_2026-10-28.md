# Auditoría de seguridad de Obraxis web y móvil

Fecha local: 28 de octubre de 2026, America/Santiago. Las comprobaciones finales corresponden al 29 de octubre UTC.

La revisión confirma controles útiles de aislamiento, autenticación y archivos, junto con fallas de autorización, HTML de informes y protección del dispositivo. Las medidas inmediatas están implementadas en el repositorio y verificadas en una base local aislada y navegadores de escritorio y pantalla móvil. **La migración y la web modificada no se han publicado en producción.**

## Alcance y evidencia

- Código web React, móvil Expo, funciones Edge, migraciones, permisos SQL, almacenamiento y workflows de GitHub.
- Consultas de solo lectura al proyecto Supabase enlazado: catálogos, funciones desplegadas, RLS, grants, restricciones, factores MFA y agregados de operación. Sin extracción de documentos ni contraseñas.
- Solicitudes HTTP pequeñas y sin credenciales de usuario: configuración pública Auth y rechazo de solicitudes incompletas a siete funciones. No se hicieron ataques de volumen ni envíos de correo.
- APK del catálogo publicado: `obraxis-1.0.11-build17.apk`. SHA-256 coincide con `releases/android.json`: `e1374b8e8243c95db6c6f687faba26f00535e0265ff47e465255ed42d426041c`.
- Manifest binario del APK, permisos y componentes exportados. La revisión estática no equivale a instalar la app ni a verificar criptográficamente su certificado de firma.
- PostgreSQL local mediante PGlite, con snapshot de diez tablas relevantes y las funciones desplegadas, sin datos de clientes. Conserva tipos, checks, claves primarias/únicas y los triggers de documentos y fechas de costos necesarios para estos flujos. No reproduce toda la infraestructura Supabase ni todos los triggers y claves foráneas externos a ese alcance.
- Pruebas Playwright con los componentes reales. Los informes escriben mediante un adaptador de prueba a PostgreSQL y las aprobaciones llaman las funciones SQL reales como `authenticated`. Los servicios de correo/IA están bloqueados. Las lecturas auxiliares de subcontratos son fixtures; no son pruebas de sus políticas de lectura productivas.

## Correcciones al diagnóstico inicial

`public.usuarios` no tiene una columna `activo`. La afirmación anterior sobre cuentas desactivadas en esa columna era demasiado amplia. La implementación usa el estado real de Supabase Auth (`banned_until` y `deleted_at`) en las rutas corregidas. No agrega una columna ficticia ni un botón de suspensión incompleto.

Las alertas automáticas de funciones SECURITY DEFINER no prueban por sí solas un fallo. Se revisó su código. Las tablas de intentos con RLS sin políticas pueden estar correctamente cerradas a clientes.

Las 22 dependencias móviles señaladas por npm incluyen herramientas de compilación. No se ha demostrado que cada aviso sea explotable dentro del APK.

## Fallas y mejoras

| Hallazgo | Evidencia e impacto | Estado y acción |
|---|---|---|
| Alta: permiso booleano denegado aceptado | Dos RPC de subcontratos usan existencia de clave JSON. La reproducción local aprueba con `false`. | Corregido en migración: booleanos estrictos, herencia de rol, excepciones de usuario y precedencia de la clave canónica sobre la antigua. |
| Alta: autorización demasiado amplia en aprobaciones | Pertenecer a Obraxis podía satisfacer el cruce de empresa; no se comprobaba la obra asignada. | Corregido en las dos RPC: frontera de empresa, excepción explícita de superusuario y obra asignada. |
| Alta: identidad de aprobación controlada por cliente | La RPC guardaba libremente `p_aprobado_por`. La reproducción local guardó un nombre falsificado. | Corregido: nombre derivado de `auth.uid()`. Se conserva la firma de la RPC para clientes existentes. |
| Alta: XSS almacenado en informes | HTML persistido se insertaba con `dangerouslySetInnerHTML` y `document.write`; usuarios de la empresa podían modificarlo. | Corregido en web: DOMPurify fijado a versión, iframe restringido, CSP interna y título tratado como texto. Pruebas con script, eventos, iframe, URL javascript, base y meta refresh. |
| Alta: escritura de informes sin permiso específico | Políticas basadas solo en empresa para programaciones y ejecuciones. | Políticas restrictivas para INSERT/UPDATE/DELETE requieren `admin.permisos.configurar`; lectura conserva su frontera anterior. El bypass legítimo de `service_role` permite las escrituras del cron. |
| Alta: suspensión de Auth no comprobada en los helpers revisados | Los helpers de acceso/administración por empresa solo buscaban perfil y rol. | Se agrega comprobación de `banned_until`/`deleted_at` a esos helpers y a las RPC corregidas. Pendiente extender la garantía a políticas heredadas y funciones Edge que usan `service_role`; no se certifica revocación global. |
| Alta: tokens móviles en AsyncStorage | La sesión persistida usa almacenamiento sin cifrado de aplicación. | Pendiente: Keychain/Keystore, migración de sesión y exclusión de respaldos. |
| Alta: cola offline sin identidad propietaria | Una clave global conserva operaciones al cambiar de cuenta. | Pendiente: partición por usuario/empresa, verificación antes de sincronizar, caducidad e idempotencia. |
| Alta según registro de dependencias: móvil | npm informó 1 crítico, 10 altos, 6 moderados y 5 bajos; incluye shell-quote y dependencias Expo de herramientas. | Pendiente: actualización compatible y análisis de alcanzabilidad. No ejecutar fix --force ni degradar Expo automáticamente. |
| Media alta: grants excesivos | TRUNCATE, TRIGGER y REFERENCES para anon en 43 tablas y authenticated en 109. | Pendiente: revocar privilegios no requeridos y corregir defaults. No se demostró exposición de TRUNCATE por HTTP. |
| Media alta: alcance de archivos | La política `ep_archivos_select` contempla cualquier perfil de empresa Obraxis; otras políticas limitan empresa, no necesariamente rol/obra. | Pendiente: pruebas cruzadas por rol y obra y autorización explícita del soporte transversal. |
| Media alta: protección de infraestructura | GitHub respondió que main no tiene protección; la lista de rulesets resultó vacía. | Pendiente: protección y checks requeridos según la transición comercial documentada en el repositorio. |
| Media: biometría solo al inicio | No hay rebloqueo en AuthProvider al volver de segundo plano. | Pendiente: inactividad, segundo plano y protección de la vista de aplicaciones recientes. |
| Media: respaldos y permisos Android | APK publicado con allowBackup=true y sin recursos de exclusión de backup identificados. Incluye RECORD_AUDIO y SYSTEM_ALERT_WINDOW. | Pendiente: justificar o retirar permisos y excluir material sensible de respaldo. No se probó extracción de un dispositivo. |
| Media: encabezados web | HTTPS entrega HSTS; faltan CSP, X-Frame-Options, nosniff, Referrer-Policy y Permissions-Policy en la respuesta examinada. | Pendiente: política global compatible con impresión y documentos. La CSP de informes ya está implementada localmente. |
| Media: límites de intentos desiguales | Login usa contador no atómico y no trata errores de lectura; documento-publico no implementa límites/caducidad explícitos en su código. | Pendiente: limitación atómica y caducidad/revocación. No se intentó evadir controles con tráfico de fuerza bruta. |
| Media: MFA y altas públicas | Cero factores MFA verificados; configuración pública Auth devuelve disable_signup=false y anonymous_users=false. | Pendiente: MFA para acciones sensibles y decidir si se permiten altas públicas. Alta pública no implica acceso a datos empresariales. |
| Media: CI y observabilidad | CI móvil no audita dependencias; pruebas SQL no estaban integradas. `registrar_error_cliente` referencia `activo`, columna inexistente en usuarios. | Las nuevas pruebas SQL locales se ejecutan con npm test web. Pendiente auditoría móvil en CI y reparación/verificación del recolector de errores. |
| Operación: errores de informes automáticos | 6.011 errores entre 6.017 ejecuciones; 674 errores en siete días al consultar. | Pendiente análisis de causas y prueba real de envío en entorno controlado. Este conteo no demuestra un incidente de seguridad ni se atribuye a una causa única. |

## Fortalezas confirmadas

- RLS habilitado en las 157 tablas públicas examinadas.
- Seis buckets privados con límites de tamaño y tipos MIME.
- Las tres vistas públicas examinadas usan `security_invoker=true`.
- Cero contraseñas no vacías en la columna heredada `usuarios.contrasena`.
- Cero vulnerabilidades conocidas en la auditoría npm de dependencias de producción web después del cambio.
- HTTPS/HSTS; contraseñas iniciales criptográficamente aleatorias.
- Webhook de correo rechaza firma ausente; cron y funciones de usuario seleccionadas rechazan solicitudes sin autorización.
- El catálogo de actualización limita URLs, rechaza retrocesos y exige SHA-256; el módulo nativo comprueba la huella al instalar.
- Existen pruebas de aislamiento y trazabilidad; el escaneo acotado no encontró claves `sb_secret_` ni bloques de claves privadas en código cliente o su historial revisado. No equivale a un escaneo universal de secretos.

## Medida inmediata y compatibilidad

Migración: `supabase/migrations/20261211120000_seguridad_inmediata_aprobaciones_informes.sql`.

Web: `ExecutiveReportScheduler.jsx`, `SubcontratosObra.jsx`, `permissionsCatalog.js` y `safeReportHtml.js`.

La autorización reconoce permisos de rol y excepciones individuales. Una denegación explícita vence al valor heredado, incluso para acciones sensibles de administradores. El alias `obras.subcontratos.aprobar_pago` sigue siendo aceptado cuando no existe la clave canónica. No se cambian parámetros ni respuestas de las RPC móviles/web.

Una simulación de solo lectura sobre los diez perfiles actuales comparó únicamente el predicado de permiso de aprobación: 3 perfiles lo superaban antes y 8 lo superan con herencia y defaults coherentes con la interfaz; ninguno pierde ese permiso por el cambio del predicado. Esto no significa acceso a todas las obras: el nuevo control de ámbito y el estado Auth se evalúan separadamente. Los diez perfiles tienen un ámbito de obra no vacío.

Los usuarios sin permiso para configurar informes mantienen lectura/vista previa, pero no guardan, modifican ni eliminan informes. Los botones correspondientes se deshabilitan. El envío también exige su permiso propio en la interfaz y conserva la validación del servicio de correo.

La sanitización mantiene tablas, colores y gráficos SVG en las muestras probadas. La impresión usa un iframe aislado en vez de abrir una ventana y escribir HTML ejecutable. Se comprobó la invocación del diálogo, no la salida física de una impresora.

Se corrigieron dos incompatibilidades funcionales preexistentes detectadas durante la prueba: las restricciones de base no aceptaban `Pendiente de aprobación` ni las plantillas `maquinaria_general` y `rrhh_general` que ofrece la interfaz. La migración amplía los valores admitidos sin retirar los anteriores.

## Verificaciones reproducibles

Desde frontend:

```powershell
npm test
node --test scripts/security-db.test.mjs
npx playwright test e2e/security-reports.spec.js --workers=1
npm run lint
npm run build
npm audit --omit=dev
```

Desde mobile:

```powershell
npm test
npm run typecheck
```

Resultados verificados: 330 pruebas de la suite web completa, que incluyen las 11 pruebas SQL y la reproducción del fallo anterior; 10 pruebas de navegador entre escritorio y pantalla móvil; 16 pruebas móviles y comprobación TypeScript correcta. Lint y compilación pasan con advertencias preexistentes de hooks/importaciones y tamaño de bundles.

Casos cubiertos: permiso false, cadenas en vez de booleanos, rol heredado, override de usuario, alias antiguo, administrador, rol archivado, usuario de otra empresa, Obraxis sin privilegio global, obra no asignada, Auth suspendido, documentos obligatorios, costo no duplicado, nombre real del aprobador, bloqueo de escritura de informes, lectura autorizada, escritura service_role, tablas/gráficos en HTML y bloqueo de cargas XSS. Las solicitudes de prueba a PostgreSQL están serializadas en transacciones con SET LOCAL ROLE para no mezclar privilegios entre llamadas concurrentes.

El fixture `supabase/tests/fixtures/security_baseline.sql` contiene intencionalmente las funciones vulnerables originales para reproducir el defecto. **Solo debe cargarse en la base aislada de pruebas.**

## Pendientes que impiden certificar una auditoría completa

1. Firewall Vercel: el conector puede listar el proyecto, pero la lectura del firewall devuelve 403 y exige autorizar acceso al equipo. No se ha podido confirmar su configuración efectiva ni MFA de administradores de infraestructura.
2. Backups, PITR y configuración completa Auth: CLI devuelve 401 por token inválido. El conector SQL funciona, pero no sustituye la API de respaldos. No se realizó restauración ni se verificó RPO/RTO, retención, CAPTCHA, política de contraseñas o duración de sesiones en consola.
3. Dispositivo real e iOS: no se contó con teléfono/emulador utilizable mediante las herramientas disponibles, SDK Android en las rutas examinadas ni IPA local. Pendientes pruebas de extracción de almacenamiento, biometría, intents/deep links, red en dispositivo, notificaciones, reinstalación y firma criptográfica del APK/IPA. Pantalla móvil en Chromium es una prueba web responsive.
4. Envíos reales: correo e IA se bloquearon en las pruebas; no se enviaron mensajes a terceros. La inserción SQL como service_role pasó, pero no certifica la ejecución del cron ni la entrega del correo.
5. Regresión global: la base local replica el alcance sensible seleccionado, no cada tabla, trigger, extensión o función del sistema. Las políticas de lectura y escritura del resto de módulos requieren ampliar la matriz de pruebas por empresa/obra/rol.

## Publicación y siguiente etapa

Los archivos están preparados y probados localmente. No se modificaron datos productivos, no se ejecutó la migración remota, no se hizo push y no se generó un APK nuevo.

Para publicar: confirmar respaldo utilizable y acceso de infraestructura; revisar el diff; aplicar la migración versionada junto con la web; ejecutar pruebas de humo con cuentas de prueba; observar errores de permisos, informes y aprobaciones. La actualización no necesita un APK nuevo por cambio de firma de RPC, porque conserva sus contratos.

Las medidas siguientes son proteger almacenamiento y cola offline, revisar lecturas de Storage, limitar grants SQL, aplicar MFA y límites de intentos, corregir observabilidad y resolver los errores recurrentes del cron. El control de suspensión implementado no sustituye una revisión completa de todas las funciones con service_role.

Referencias de diseño: [RLS y grants de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security), [MFA de Supabase](https://supabase.com/docs/guides/auth/auth-mfa), [DOMPurify](https://github.com/cure53/DOMPurify), [PostgreSQL local con PGlite](https://pglite.dev/docs/).
