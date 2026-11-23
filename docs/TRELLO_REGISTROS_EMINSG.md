# Registros operacionales EMINSG

Destino exclusivo: https://trello.com/b/SaIVjivw/registros-operacionales

Una columna por ID de formulario y una columna adicional Reporte de maquinaria. Una tarjeta por respuesta o reporte, con folio, obra, fecha y equipo en el título. Campos: Quién realiza, Obra, Fecha, Equipo, Marca, Modelo. El PDF se sube como archivo privado del tablero, sin enlaces públicos a firmas o respuestas.

Fuentes: `prevencion_respuestas` (empresa comprobada a través del formulario) y `maquinaria_uso_diario` de EMINSG. Incluye importación histórica autorizada. Las inserciones nuevas se encolan en la misma transacción. Los borradores no insertados en estas tablas no se envían.

La función `trello-registros` acepta únicamente `x-cron-secret`, validado con `verify_internal_cron_secret`. El tablero y empresa son constantes; no se aceptan destinos del cliente. Las tres tablas de integración tienen RLS y ningún permiso para anon/authenticated. La función de bloqueo solo es ejecutable por service_role.

Cron cada minuto procesa hasta cinco registros por ejecución con presupuesto de tiempo. Un bloqueo de diez minutos evita creaciones concurrentes; se libera al finalizar. Si el proceso muere, el siguiente trabajador puede recuperar el bloqueo al vencer. La tarjeta se identifica por fuente y folio en su descripción, y se guarda su ID antes de completar campos/adjunto. Un POST incierto se recupera buscando primero la tarjeta/archivo existentes. Los errores reintentan con espera creciente hasta una hora. Nunca se eliminan tarjetas ni adjuntos del usuario.

Consultas de seguimiento: `trello_registros_envios` (estado, tarjeta_url, ultimo_error, siguiente_intento), `trello_registros_config` (errores globales), `trello_registros_listas` (vínculos formulario/columna). Los datos auxiliares son exclusivamente del servidor. Tarjetas/columnas archivadas o movidas requieren revisión; no se recrean silenciosamente.

Tarjetas: se conserva la definición al encolar y se prioriza la definición histórica `_qr_formulario` cuando corresponde al ID y empresa. La tarjeta usa fecha del registro en Santiago. Marca/modelo combinados se separan solo para prefijos explícitos reconocidos; lo desconocido se muestra como No informado.

PDFs: fuente autorizada es la web publicada, commit `ec5a2f5cc8bac0218ba51264c8aca3c41ad3eb84`. `scripts/build-trello-web-pdfs.mjs` extrae los renderizadores y dependencias de ese commit, cambiando únicamente rutas e inyección de jsPDF. No mantener variantes manuales del diseño. El PDF de formulario usa la definición actual y los metadatos originales de la respuesta, igual que FormulariosCapacitaciones; la fecha de emisión se calcula en Santiago como en el navegador. Maquinaria usa consultas, generador y diseño exactos de esa misma versión web. Al actualizar la web, actualizar WEB_REF, regenerar, ejecutar las pruebas de paridad y desplegar la función. Los adjuntos corregidos llevan `web-ec5a2f5`; se verifica el nuevo archivo antes de retirar el adjunto anterior identificado por el ID guardado, sin tocar otros archivos.

Limitaciones: no propaga cambios o eliminaciones posteriores de registros ya sincronizados. PDF máximo 10 MB. La recuperación de tarjetas usa páginas de 1000 y se detiene ante páginas repetidas o más de 100 páginas para evitar duplicados. Las copias de utilidades PDF deben revisarse cuando cambien sus originales. La importación histórica se ejecuta una vez; futuras inserciones quedan cubiertas por los triggers.

Validación: `node --test scripts/trello-registros.test.mjs scripts/trello-web-pdf.test.mjs` y `node scripts/build-trello-web-pdfs.mjs --check`. Revisión visual con PDFs ficticios en scratch/trello-registros, sin exportar respuestas personales para depuración.
