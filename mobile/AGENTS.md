# Publicación de Obraxis Terreno

## Pendiente para la próxima APK (25-11-2026)

- Por solicitud del usuario, no generar una APK solo por la confirmación de fecha
  de reportes de maquinaria. Esperar otro cambio móvil y agrupar ambas mejoras
  en la próxima publicación autorizada.
- Incluir el cambio de `src/components/MachineryUsageForm.tsx` del commit
  `31f5b9e`: confirmar equipo y fecha antes de enviar, avisar si falta el reporte
  del día anterior y permitir volver a revisar o confirmar el envío.
- La web y el QR ya recibieron esta mejora; su distribución en Android queda
  pendiente de compilar, probar y publicar mediante el proceso indicado abajo.
- Incluir también el "Reporte del día" (20-12-2026): actividades por hora unificadas
  por fecha, selector de hora rápido, mensaje de WhatsApp nuevo con avance por
  estructura y botón de acceso en la pestaña Avance (`ProgressActivities.tsx`,
  `ShareDailyProgress.tsx`, `WorkPartReports.tsx`, `lib/progressShare.mjs`). La web
  ya usa el mensaje nuevo; las APK anteriores siguen enviando el formato antiguo.
- Incluir las mejoras visuales para terreno (20-12-2026, versión 1.0.21): letra mínima
  de 12-13 px, texto secundario más oscuro, botones de al menos 44 px e Inicio con
  resumen de conexión, registros por enviar y avisos (`TodayStatus.tsx`,
  `lib/todayStatus.mjs`).

- Incluir la descarga resistente de formularios sin conexión (20-12-2026): avance
  guardado, solicitudes en paralelo, reintento a los 10 minutos y progreso visible
  (`lib/offlineForms.mjs`, `lib/formService.ts`, `OfflineWorkForms.tsx`). La 1.0.21
  pierde toda la descarga si se interrumpe y no reintenta en 24 horas.

- Incluir el rediseño para terreno (21-12-2026, versión 1.0.22): Inicio con la obra
  activa (recordada por usuario, con selector si hay más de una), accesos rápidos y
  lista de atención (`lib/homeSummary.mjs`, `lib/workData.ts`); barra inferior con
  pastilla; obra, estadísticas, ingreso y notificaciones agrupadas con el estilo
  nuevo. `lib/workData.ts` guarda la obra completa en el teléfono para verla sin
  conexión, y `cachedLoad` hace lo mismo con Prevención.
- "Registrar avance" siempre acepta una cantidad (informe rápido después de la
  jornada). En las partidas con pilas ofrece además, como opción, el registro pila
  por pila para usar durante el día (`WorkEntryActions.tsx`,
  `SpecialtyAdvanceNavigator.tsx`). Decisión de Ignacio (21-12-2026): no obligar el
  registro por pilas, porque un listado largo hace que no se informe. Vale el que
  ocurra primero: si la jornada de pilas de ese día ya se cerró, la app no deja
  informar otra cantidad en esa partida (`closedDays`); si la cantidad se informó
  primero, el servidor rechaza la jornada de esa fecha. Una jornada abierta no
  bloquea el informe de cantidad.

- Incluir "Mis cumplimientos de prevención" en Inicio (21-12-2026): todo usuario con
  formularios preventivos asignados los ve y los completa desde Inicio, tenga o no el
  módulo de Prevención (`MyCompliance.tsx`, `lib/compliance.mjs`). La web ya lo
  muestra en su Inicio; en Android queda pendiente de compilar y publicar.

- Incluir la corrección de firmas (22-12-2026): el trazo ya no se corta al desplazarse
  la pantalla, "Limpiar" queda visible y la firma se guarda al levantar el dedo
  (`SignatureField.tsx`, `lib/signaturePad.mjs`). Probar en un teléfono Android.

- Incluir "Registrar paralización" (29-12-2026): botón en la pestaña Avance de la obra para
  informar desde y hasta (fecha y hora), responsable, cobro por hora y derecho a plazo; las
  horas se calculan con la jornada de la obra
  (`WorkStoppageEntry.tsx`, `lib/workStoppage.mjs`). Queda como "Registrada" en la Bitácora
  de Obra de la web. Requiere la tabla `obra_paralizaciones` aplicada en producción.

## Proceso de publicación

Para generar APK usa únicamente `npm run mobile:apk` desde la raíz del repositorio.
`npm run mobile:apk:check` comprueba los requisitos sin iniciar una compilación.

- Revisa todos los cambios pendientes del móvil; no selecciones solo los del chat
  actual si el usuario solicita una versión con todas las mejoras.
- Incluye y verifica las mejoras autorizadas, guarda los archivos del móvil en Git
  y publícalos en `main` antes de compilar. Si no está claro si un cambio pendiente
  debe incluirse, acláralo; no lo omitas silenciosamente.
- No ejecutes `eas build` directamente ni prepares archivos o copias parciales a
  mano. No evites los bloqueos del proceso ni alteres las comprobaciones para sacar
  una compilación. La copia temporal que prepara el comando oficial es íntegra y
  se genera después de las comprobaciones.
- Conserva la comprobación `eas-build-pre-install` y el inventario de archivos.
  Agrega una prueba de regresión si cambias las reglas de publicación.
- Antes de entregar un APK, confirma que el build terminó, comprueba su versión y
  origen contra el registro en `entregables/apk/registros/` y usa el enlace de ese
  build. Un build enviado o pendiente no es un instalador final.
- Las próximas APK muestran versión y revisión en Inicio. No hace falta generar
  un nuevo instalador solo para modificar el proceso, salvo que el usuario lo pida.

- Después de verificar un APK terminado, prepara el catálogo con `npm run mobile:apk:publish -- <registro.json> <archivo.apk> "Novedad"`. Solo acepta el APK cuya huella coincide con un registro FINISHED y verificado.
- Publica `releases/android.json` en main solo después de esa verificación. Nunca anuncies builds pendientes ni retrocedas el contador: las apps consultan ese archivo para recomendar la actualización.
