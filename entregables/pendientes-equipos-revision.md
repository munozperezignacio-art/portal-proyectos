# Pendientes de equipos — revisión local, sin publicar

Implementación preparada el 30/11/2026. No se aplicó migración remota ni se desplegaron funciones/web. No se enviaron correos.

## Reglas

- Dos obligaciones independientes por equipo, ambas desmarcadas por defecto. No inferir obligaciones por tipo, categoría o asociación.
- Fecha «Exigir desde» explícita y checklist requerido seleccionado de la empresa.
- Reportes hasta ayer inclusive; checklists hasta hoy inclusive, cada día de asignación a una obra, desde la fecha configurada. Se conserva el historial de asignaciones (fin exclusivo).
- Un reporte registrado con cero horas cumple. Formularios de otro equipo, empresa, obra o tipo no resuelven pendientes.
- Solo obras activas y sin término real vencido. Maquinaria/Maquinarias: resumen de la empresa separado por obra y equipo. Supervisores: rol Supervisor (o rol base Supervisor) y obras asignadas en Usuarios; se respeta «Todas» dentro de su empresa. No se seleccionan otra vez en la ficha ni se conceden permisos. Un supervisor con dos obras recibe ambas en un correo; dos supervisores de una obra reciben cada uno sus pendientes.
- Un único correo por empresa/día/dirección, únicamente con pendientes; hora America/Santiago 11:00, con recuperación dentro de esa hora por el despachador existente. Se registra resultado incierto sin reenvíos automáticos.
- Horómetro heredado de un equipo principal de la misma empresa en la consulta web, sin copiar reportes ni cargos; sin cadenas ni ciclos. Se conserva la lectura propia almacenada.

## Publicación pendiente de aprobación

1. Revisar/aplicar `20261201014345_equipment_obligations_supervisor.sql` (solo después de aprobar).
2. Desplegar detectar-reportes-pendientes con equipment.ts y los módulos compartidos de correo. Reutiliza cron ya existente (cada 15 minutos); el envío nuevo se restringe a las 11 de Chile. El recordatorio antiguo de maquinaria por obra se sustituye por obligaciones explícitas.
3. Publicar frontend y verificar guardar ficha/equipo en producción, sin marcar obligaciones ni cambiar asignaciones de usuarios arbitrariamente.
4. Revisar los roles y obras asignadas existentes en Usuarios y qué equipos son obligatorios. Sin obligaciones seleccionadas no se envía nada.

## Verificación local

- 75 pruebas de datos, SQL, permisos, despacho simulado y regresión de cargos.
- 12 pruebas de navegador escritorio + 4 pruebas de las nuevas pantallas en tamaño móvil.
- Compilación de producción local completada. Capturas con datos de ejemplo tomadas de componentes reales.
- No se verificó entrega real de correo ni se cambió la APK en esta etapa.
- Revisión posterior: 12 pruebas de datos/despacho y 8 pruebas de navegador (4 escritorio + 4 móvil), incluyendo equipos sin obra, múltiples supervisores/obras y exclusión de obras inactivas. Compilación local aprobada. Sin publicación ni correo real.
