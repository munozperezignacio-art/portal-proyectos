# Acceso directo a la base de datos

La aplicación web y la app móvil leen y escriben en Supabase con la sesión del
usuario. Cualquier usuario puede usar esa misma sesión para consultar la base
directamente, sin pasar por las pantallas. Por eso lo que cada rol puede ver o
hacer tiene que estar en las reglas de la base (RLS), no sólo en la interfaz.

Estado tras las migraciones `20261220000527_cerrar_acceso_directo_reglas`,
`20261220002227_cerrar_acceso_directo_permisos_rol` y
`20261220021832_alcance_por_obra`:

| Capa | Qué garantiza |
|---|---|
| Empresa | Nadie lee ni escribe filas de otra empresa. Sólo el superusuario de Obraxis ve todas. |
| Módulo | Un permiso sólo cuenta si la empresa tiene contratado el módulo y, para usuarios con accesos propios, si lo tienen asignado. |
| Rol | Leer datos sensibles exige el permiso `ver` de un menú que los muestra. Crear, modificar o eliminar exige algún permiso de escritura de un menú que trabaja con esa tabla. |
| Obra | Una fila ligada a una obra que el usuario no tiene asignada (`usuarios.obras`) no se lee ni se modifica, salvo desde un módulo de empresa que trabaja con todas las obras. |
| Visitante sin sesión | El rol `anon` no tiene permisos sobre tablas ni funciones. Lo público pasa por Edge Functions. |

La función `private.obraxis_tiene_permiso(text[])` evalúa los permisos igual que
`can()` en `frontend/src/utils/permissionsCatalog.js`. La prueba
`frontend/scripts/direct-access-permissions.test.mjs` compara ambas para todo el
catálogo: si se cambia una, hay que cambiar la otra.

## Al agregar una tabla o una pantalla

1. Toda tabla nueva lleva RLS con regla de empresa
   (`private.obraxis_actor_can_access_company(empresa)`).
2. Si la tabla pertenece a un menú con permisos, agregar reglas `restrictive`
   con `private.obraxis_tiene_permiso(array[...])` para escribir, y para leer si
   el dato es sensible.
3. Si una pantalla nueva lee o escribe una tabla de la lista de abajo desde otro
   menú, agregar el permiso de ese menú a la regla. Una lectura sin permiso no
   da error: devuelve cero filas.

## Límites conocidos

- Dentro de un mismo menú la base no distingue crear de editar o eliminar,
  salvo en las tablas que ya tenían reglas específicas (avances, reportes de
  maquinaria, Enex, haberes, imputaciones).
- El alcance por obra no cubre el historial de equipos (reportes de uso, fallas,
  mantenciones, reservas, períodos y decisiones de costo de maquinaria) ni los
  registros de prevención: la pantalla de la obra muestra el historial completo
  del equipo, también el de obras anteriores. Tampoco cubre los maestros de
  empresa (`maestro_personal`, `inventario_maquinaria`), que las pantallas de
  obra usan para elegir personal y equipos.
- Las tablas hijas sin columna de obra (`calidad_recepcion_controles`,
  `subcontrato_contrato_items`, `subcontrato_ep_documentos`,
  `subcontrato_ep_historial`) siguen sólo las reglas de empresa y de rol.
- Quien tiene permiso `ver` en un menú de otro módulo lee la ficha completa de
  todas las obras de su empresa, porque esos módulos listan las obras en sus
  selectores. Para cerrarlo hay que darles una lista sólo con nombres.
- Las reglas son por fila, no por columna: quien puede leer `maestro_personal`
  ve también sueldo y datos bancarios aunque no tenga `obras.sueldos.ver`.

## Alcance por obra

`usuarios.obras` guarda las obras asignadas a cada usuario: `todas` o una lista
de nombres. La pantalla de Obras ya filtraba con esa lista; desde
`20261220021832_alcance_por_obra` también lo hace la base.

- `private.obraxis_obras_ajenas()` y `private.obraxis_obras_ajenas_ids()`
  devuelven las obras de la empresa que el usuario **no** tiene asignadas. Vacío
  para `todas` y para el superusuario.
- Cada tabla de la lista tiene cuatro reglas restrictivas (`*_obra_select`,
  `_insert`, `_update`, `_delete`). La fila pasa si su obra no está entre las
  ajenas, o si el usuario tiene permiso en un menú de empresa que trabaja esa
  tabla con todas las obras. `admin.usuarios` y `admin.permisos` cuentan siempre.
- Una fila sin obra, o con un texto que no es una obra de la empresa, no se
  filtra por obra.
- Las funciones que reciben la obra por parámetro y sólo comprobaban empresa y
  rol llaman antes a `private.obraxis_exigir_obra`.
- Los disparadores que se ejecutan con la sesión del usuario y necesitan
  resolver una obra cualquiera usan `private.obraxis_obra_id` y
  `private.obraxis_obra_nombre`, no la tabla `obras`.

Al agregar una tabla con `obra_nombre` u `obra_id`, sumarla a la lista de la
migración (en una migración nueva) con los menús de empresa que la leen y la
escriben. `frontend/scripts/work-scope.test.mjs` recorre esa lista.

| Tabla | Columna | Menús de empresa que leen todas las obras | Menús de empresa que escriben en todas |
|---|---|---|---|
| `obras` | `nombre` | `presupuestos.presupuestos`, `rrhh.imputaciones`, `rrhh.personal`, `rrhh.proyeccion`, `rrhh.estadisticas`, `maquinaria.inventario`, `maquinaria.arriendos`, `maquinaria.uso`, `maquinaria.fallas`, `maquinaria.mantenimiento`, `maquinaria.reservas`, `maquinaria.asignaciones`, `maquinaria.estadisticas`, `bodega.inventario`, `bodega.estadisticas`, `prevencion.registros`, `prevencion.procedimientos`, `prevencion.estadisticas`, `acreditaciones.subcontratos`, `formularios.formularios`, `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario`, `gastos.rendiciones`, `clientes.portales`, `mandante.proyectos`, `mandante.contratos`, `mandante.acreditaciones` y los permisos `maquinaria.enex.importar`, `maquinaria.enex.editar`, `maquinaria.enex.enviar` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` |
| `acreditaciones_internas` | `obra_nombre` | `acreditaciones.subcontratos`, `rrhh.personal` | `acreditaciones.subcontratos` |
| `acreditaciones_proveedores` | `obra_asociada` | `acreditaciones.subcontratos` | `acreditaciones.subcontratos` |
| `acreditaciones_subcontratos` | `obra_asociada` | `acreditaciones.subcontratos` | `acreditaciones.subcontratos` |
| `acreditaciones_resumen_obra` | `obra_nombre` | `acreditaciones.subcontratos` | `acreditaciones.subcontratos` |
| `asistencia_personal` | `obra_nombre` | `rrhh.personal`, `rrhh.imputaciones`, `rrhh.proyeccion`, `rrhh.estadisticas` | `rrhh.personal` |
| `avances_produccion_partidas` | `obra_nombre` |  |  |
| `bitacora_eventos_obra` | `obra_nombre` |  |  |
| `calidad_no_conformidades` | `obra_nombre` |  |  |
| `calidad_pac` | `obra_nombre` |  |  |
| `calidad_rdi` | `obra_nombre` |  |  |
| `calidad_recepciones_partidas` | `obra_nombre` |  |  |
| `condiciones_pago_obra` | `obra_nombre` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` |
| `copiloto_obra_consultas` | `obra_nombre` |  |  |
| `costos_reales_obra` | `obra_nombre` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario`, `gastos.rendiciones`, `presupuestos.presupuestos` | `facturacion.compras`, `gastos.rendiciones` |
| `estados_pago_obra` | `obra_nombre` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` |
| `facturacion_documentos` | `obra_nombre` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` |
| `inventario_materiales` | `obra_nombre` | `bodega.inventario` | `bodega.inventario` |
| `last_planner_recursos` | `obra_nombre` |  |  |
| `last_planner_compromisos` | `obra_id` |  |  |
| `libro_obra_digital` | `obra_nombre` |  |  |
| `obra_cuadrillas` | `obra_nombre` |  |  |
| `obra_presupuestos` | `obra_nombre` | `presupuestos.presupuestos` | `presupuestos.presupuestos` |
| `partidas_obra` | `obra_nombre` | `presupuestos.presupuestos` | `presupuestos.presupuestos` |
| `predicciones_obra_historial` | `obra_nombre` |  |  |
| `rrhh_asignaciones_personal` | `obra_nombre` | `rrhh.personal`, `rrhh.imputaciones`, `rrhh.proyeccion`, `rrhh.estadisticas` | `rrhh.personal` |
| `rrhh_nomina_items` | `obra_nombre` | `rrhh.personal`, `rrhh.imputaciones`, `rrhh.proyeccion`, `rrhh.estadisticas` | `rrhh.imputaciones`, `rrhh.personal` |
| `rrhh_proyecciones_dotacion` | `obra_nombre` | `rrhh.personal`, `rrhh.imputaciones`, `rrhh.proyeccion`, `rrhh.estadisticas` | `rrhh.proyeccion` |
| `subcontrato_contratos` | `obra_nombre` | `acreditaciones.subcontratos` |  |
| `subcontrato_asistencia` | `obra_nombre` | `acreditaciones.subcontratos` |  |
| `subcontrato_avances` | `obra_nombre` | `acreditaciones.subcontratos` |  |
| `subcontrato_estados_pago` | `obra_nombre` | `acreditaciones.subcontratos` |  |
| `subcontrato_ep_requisitos` | `obra_nombre` | `acreditaciones.subcontratos` |  |
| `subcontrato_operacion_perfiles` | `obra_id` |  |  |
| `obra_costos_proyectados` | `obra_id` |  |  |
| `obra_dias_sin_trabajo` | `obra_id` |  |  |
| `obra_paralizaciones` | `obra_id` |  |  |
| `obra_jornadas_historial` | `obra_id` | `rrhh.personal`, `rrhh.imputaciones` |  |
| `obra_liquidaciones` | `obra_id` |  |  |
| `obra_liquidaciones_partidas` | `obra_id` |  |  |
| `obra_trello_vinculos` | `obra_id` |  |  |

Funciones con verificación de obra: `guardar_correos_obra`,
`guardar_jornada_obra`, `asignar_personal_obra_lote` (libre para
`rrhh.personal`), `imputar_gastos_importados` (libre para `gastos.rendiciones` y
`facturacion.compras`), `asignar_equipos_historicos`, `baja_equipo_obra`,
`reasignar_equipos_con_registros` y `cambiar_estado_equipo` (libres para los
menús de Maquinaria que asignan equipos).

Para quitar sólo esta capa sin tocar datos:

```sql
do $$
declare p record;
begin
  for p in select tablename, policyname from pg_policies
            where schemaname = 'public' and policyname ~ '_obra_(select|insert|update|delete)$'
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;
```

## Remuneraciones del personal

Las columnas reservadas de `maestro_personal` son `sueldo_base`, `colacion`,
`movilizacion`, `gratificacion`, `otras_asignaciones`, `banco`, `tipo_cuenta` y
`numero_cuenta`. `afp` y `prevision_salud` quedan legibles porque Acreditaciones
las imprime.

El cierre va en dos pasos, porque las reglas por fila no pueden ocultar columnas
y la tabla la leen la web y la aplicación móvil ya instaladas.

**Paso 1 (migración `20261220021914_remuneraciones_lectura_autorizada`).** No
quita nada. Crea dos vistas `security_invoker` y deja de pedir `select('*')` a
la tabla desde las pantallas que no muestran sueldos:

| Vista | Entrega | A quién |
| --- | --- | --- |
| `maestro_personal_completo` | la fila completa | `rrhh.personal`, `rrhh.imputaciones`, `rrhh.proyeccion` o `rrhh.estadisticas` con `ver`; o `obras.sueldos.ver` sólo en las obras asignadas |
| `maestro_personal_asignaciones` | `id`, `empresa`, `otras_asignaciones` | los anteriores, y `obras.haberes` con `crear`, `editar` o `descargar` en las obras asignadas |

Personal y la ficha de obra leen los sueldos desde las vistas. Acreditaciones,
la ficha de obra sin permiso de sueldos y la ficha de trabajador de la
aplicación móvil piden a la tabla una lista explícita de columnas.

**Paso 2 (migración `20261224131632_ocultar_remuneraciones_columna`, aplicada
el 24-12-2026).** Retira a `authenticated` la lectura de la tabla y la devuelve
columna por columna sin las reservadas. Desde ahí un `select('*')` directo a
`maestro_personal` falla, igual que pedir cualquier columna reservada. Las
versiones de la aplicación móvil anteriores a la 1.0.24 piden `*` y no cargan
la ficha del trabajador hasta actualizar.

Al agregar una columna a `maestro_personal`: recrear las dos funciones
`private.maestro_personal_*` y sus vistas (devuelven el tipo de la tabla), y
agregar la columna al `grant select (...)` del paso 2 si no es reservada.

Límite conocido: la escritura de estas columnas sigue dependiendo de las reglas
por fila de la tabla (empresa y rol). Quien puede editar la ficha de un
trabajador puede cambiar su sueldo aunque no lo vea.

## Gestión del Mandante y configuración de correos

La migración `20261220022200_rol_mandante_y_correos` agrega la capa de rol a las
tablas que habían quedado sólo con la regla de empresa:

| Tablas | Lectura | Escritura |
| --- | --- | --- |
| `mandante_*` (13 tablas) | `ver` en `mandante.proyectos`, `mandante.contratos` o `mandante.acreditaciones` | permiso de escritura en esos menús |
| `config_correos` | cualquier usuario de la empresa | permiso de escritura en `admin.usuarios`, `admin.permisos`, `prevencion.registros` o `prevencion.procedimientos` |

Las funciones `informes-mandante`, `sincronizar-mandante` y
`recordatorios-mandante` operan con la llave de servicio y antes sólo comparaban
la empresa. Ahora leen el contrato (o las obligaciones) con la sesión del
usuario, así que valen las mismas reglas de la base. El camino automático con
credencial de cron no cambia. Hay que desplegarlas después de aplicar la
migración.

Revisión de las demás funciones (38 en total): las que reciben una sesión
verifican empresa y permiso antes de usar la llave de servicio; `copiloto-obra`
verifica además la obra asignada; las públicas exigen un token del enlace o una
credencial de cron. `ox-modulos` responde por módulo con conteos de toda la
empresa, sin alcance por obra.

Quedan sólo con la regla de empresa, a propósito:

- Las tablas compartidas con empresas colaboradoras (`contratos_colaborativos*`,
  `colaboraciones_obra`, `subcontrato_asistencia`, `subcontrato_avances`,
  `subcontrato_estados_pago`): la colaboradora escribe sin tener el módulo de
  Obras y una regla de rol la dejaría fuera.
- `prevencion_cumplimiento_registros` y `prevencion_capacitaciones_intentos`:
  las llena cualquier trabajador desde la aplicación móvil.

## Cómo revertir sólo la capa de rol

Las reglas de rol son adicionales. Quitarlas devuelve la base al control por
empresa sin tocar datos:

```sql
do $$
declare p record;
begin
  for p in select schemaname, tablename, policyname from pg_policies
            where schemaname in ('public', 'storage')
              and policyname ~ '_rol_(select|insert|update|delete)$'
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;
```

## Mapa tabla → menús

Generado junto con la migración. "Lectura" vacía significa que cualquier usuario
de la empresa puede leer la tabla (datos operativos que usan varias pantallas).

| Tabla | Lectura: `ver` en | Escritura: permiso de escritura en |
|---|---|---|
| `acreditaciones_config_docs` | `acreditaciones.subcontratos`, `obras.subcontratos`, `obras.prevencion` | `acreditaciones.subcontratos` |
| `acreditaciones_internas` | `acreditaciones.subcontratos`, `obras.personal`, `obras.prevencion`, `rrhh.personal` | `acreditaciones.subcontratos` |
| `acreditaciones_proveedores` | `acreditaciones.subcontratos`, `obras.subcontratos`, `obras.prevencion` | `acreditaciones.subcontratos` |
| `acreditaciones_resumen_obra` | `acreditaciones.subcontratos`, `obras.subcontratos`, `obras.prevencion` | `acreditaciones.subcontratos` |
| `acreditaciones_subcontratos` | `acreditaciones.subcontratos`, `obras.subcontratos`, `obras.prevencion`, `obras.personal` | `acreditaciones.subcontratos` |
| `arriendos_maquinaria` | `obras.maquinaria`, `maquinaria.arriendos`, `maquinaria.enex`, `maquinaria.inventario`, `maquinaria.reportes`, `maquinaria.uso`, `maquinaria.fallas`, `maquinaria.mantenimiento`, `maquinaria.reservas`, `maquinaria.asignaciones`, `maquinaria.estadisticas`, `obras.gestion` | `obras.maquinaria`, `maquinaria.arriendos` |
| `asistencia_personal` |  | `obras.personal`, `rrhh.personal` |
| `bodega_bodegas` | `bodega.inventario`, `bodega.estadisticas`, `facturacion.compras`, `facturacion.documentos` | `bodega.inventario` |
| `bodega_movimientos` | `bodega.inventario`, `bodega.estadisticas`, `facturacion.compras`, `facturacion.documentos` | `bodega.inventario` |
| `bodega_productos` | `bodega.inventario`, `bodega.estadisticas`, `facturacion.compras`, `facturacion.documentos` | `bodega.inventario` |
| `calidad_no_conformidades` | `obras.calidad`, `obras.estados_pago`, `obras.gestion`, `obras.avances`, `obras.libro_obra`, `admin.usuarios`, `admin.permisos` | `obras.calidad` |
| `calidad_pac` | `obras.calidad`, `obras.estados_pago`, `obras.gestion`, `obras.avances`, `obras.libro_obra`, `admin.usuarios`, `admin.permisos` | `obras.calidad` |
| `calidad_rdi` | `obras.calidad`, `obras.estados_pago`, `obras.gestion`, `obras.avances`, `obras.libro_obra`, `admin.usuarios`, `admin.permisos` | `obras.calidad` |
| `calidad_recepcion_controles` | `obras.calidad`, `obras.estados_pago`, `obras.gestion`, `obras.avances`, `obras.libro_obra`, `admin.usuarios`, `admin.permisos` | `obras.calidad` |
| `calidad_recepciones_partidas` | `obras.calidad`, `obras.estados_pago`, `obras.gestion`, `obras.avances`, `obras.libro_obra`, `admin.usuarios`, `admin.permisos` | `obras.calidad` |
| `clientes_portal_eventos` | `clientes.portales` |  |
| `clientes_portal_obras` | `clientes.portales` | `clientes.portales` |
| `clientes_portales` | `clientes.portales` | `clientes.portales` |
| `compras_conciliaciones` | `facturacion.compras`, `facturacion.documentos`, `bodega.inventario`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` | `facturacion.compras`, `facturacion.documentos`, `bodega.inventario` |
| `costos_control_historial` | `obras.gestion`, `presupuestos.presupuestos`, `admin.usuarios`, `admin.permisos` |  |
| `costos_reales_obra` | `obras.gestion`, `obras.estados_pago`, `obras.subcontratos`, `facturacion.compras`, `gastos.rendiciones`, `obras.avances`, `facturacion.documentos`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario`, `presupuestos.presupuestos`, `admin.usuarios`, `admin.permisos` | `obras.gestion`, `obras.estados_pago`, `obras.subcontratos`, `facturacion.compras`, `gastos.rendiciones` |
| `dte_configuracion` | `facturacion.tributario`, `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros` | `facturacion.tributario`, `facturacion.documentos` |
| `dte_documento_items` | `facturacion.documentos`, `facturacion.ventas`, `facturacion.compras`, `facturacion.tributario`, `bodega.inventario`, `facturacion.maestros`, `bodega.estadisticas` | `facturacion.documentos`, `facturacion.ventas`, `facturacion.compras`, `facturacion.tributario`, `bodega.inventario` |
| `dte_documento_referencias` | `facturacion.documentos`, `facturacion.ventas`, `facturacion.compras`, `facturacion.tributario`, `bodega.inventario`, `facturacion.maestros`, `bodega.estadisticas` | `facturacion.documentos`, `facturacion.ventas`, `facturacion.compras`, `facturacion.tributario`, `bodega.inventario` |
| `dte_documentos_operacion` | `facturacion.documentos`, `facturacion.ventas`, `facturacion.compras`, `facturacion.tributario`, `bodega.inventario`, `facturacion.maestros`, `bodega.estadisticas` | `facturacion.documentos`, `facturacion.ventas`, `facturacion.compras`, `facturacion.tributario`, `bodega.inventario` |
| `dte_eventos` | `facturacion.documentos`, `facturacion.ventas`, `facturacion.compras`, `facturacion.tributario`, `bodega.inventario`, `facturacion.maestros`, `bodega.estadisticas` | `facturacion.documentos`, `facturacion.ventas`, `facturacion.compras`, `facturacion.tributario`, `bodega.inventario` |
| `dte_folios` | `facturacion.tributario`, `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros` | `facturacion.tributario`, `facturacion.documentos` |
| `estados_pago_obra` | `obras.estados_pago`, `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario`, `obras.gestion`, `admin.usuarios`, `admin.permisos` | `obras.estados_pago`, `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` |
| `facturacion_centros_gestion` |  | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario`, `obras.ficha`, `rrhh.personal`, `admin.usuarios`, `admin.permisos` |
| `facturacion_config` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario`, `obras.estados_pago`, `obras.gestion` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` |
| `facturacion_documentos` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario`, `obras.estados_pago`, `obras.gestion` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` |
| `facturacion_folios` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario`, `obras.estados_pago`, `obras.gestion` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` |
| `facturacion_ordenes_compra` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario`, `obras.estados_pago`, `obras.gestion` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` |
| `facturacion_proveedores` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario`, `obras.estados_pago`, `obras.gestion` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` |
| `facturacion_recepciones` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario`, `obras.estados_pago`, `obras.gestion` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` |
| `facturacion_secciones` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario`, `obras.estados_pago`, `obras.gestion` | `facturacion.documentos`, `facturacion.compras`, `facturacion.ventas`, `facturacion.maestros`, `facturacion.tributario` |
| `gastos_rendicion_acciones` | `gastos.rendiciones` | `gastos.rendiciones` |
| `gastos_rendicion_items` | `gastos.rendiciones` | `gastos.rendiciones` |
| `gastos_rendiciones` | `gastos.rendiciones` | `gastos.rendiciones` |
| `inventario_maquinaria` |  | `maquinaria.inventario`, `maquinaria.uso`, `maquinaria.asignaciones`, `maquinaria.mantenimiento`, `maquinaria.fallas`, `maquinaria.reservas`, `maquinaria.arriendos`, `obras.maquinaria` |
| `inventario_materiales` |  | `obras.materiales`, `obras.gestion`, `obras.avances`, `bodega.inventario` |
| `last_planner_compromisos` |  | `obras.gestion`, `obras.avances` |
| `last_planner_recursos` |  | `obras.gestion`, `obras.avances` |
| `libro_obra_digital` |  | `obras.libro_obra` |
| `maestro_personal` |  | `obras.personal`, `rrhh.personal`, `rrhh.imputaciones` |
| `maquinaria_arriendos` | `maquinaria.arriendos`, `maquinaria.enex`, `maquinaria.inventario`, `maquinaria.reportes`, `maquinaria.uso`, `maquinaria.fallas`, `maquinaria.mantenimiento`, `maquinaria.reservas`, `maquinaria.asignaciones`, `maquinaria.estadisticas`, `obras.maquinaria`, `obras.gestion` | `maquinaria.arriendos` |
| `maquinaria_fallas` |  | `maquinaria.fallas`, `maquinaria.uso`, `maquinaria.mantenimiento`, `maquinaria.inventario`, `obras.maquinaria` |
| `maquinaria_mantenciones` |  | `maquinaria.mantenimiento`, `maquinaria.fallas`, `maquinaria.inventario`, `obras.maquinaria` |
| `maquinaria_reservas` |  | `maquinaria.reservas`, `maquinaria.asignaciones`, `maquinaria.inventario`, `obras.maquinaria` |
| `maquinaria_uso_diario` |  | `maquinaria.uso`, `maquinaria.inventario`, `obras.maquinaria` |
| `obra_costos_proyectados` | `obras.gestion`, `obras.estados_pago` | `obras.gestion` |
| `obra_cuadrillas` |  | `obras.personal`, `obras.avances` |
| `obra_dias_sin_trabajo` |  | `obras.gestion`, `obras.avances` |
| `obra_paralizaciones` | `obras.ficha`, `obras.gestion`, `obras.avances`, `obras.estados_pago` | `obras.ficha`, `obras.gestion`, `obras.avances` (aprobar o rechazar: solo `obras.ficha` u `obras.gestion` con editar o configurar) |
| `obra_liquidaciones` | `obras.gestion`, `obras.estados_pago`, `obras.personal`, `obras.subcontratos` | `obras.gestion`, `obras.estados_pago`, `obras.personal`, `obras.subcontratos` |
| `obra_liquidaciones_partidas` | `obras.gestion`, `obras.estados_pago`, `obras.personal`, `obras.subcontratos` | `obras.gestion`, `obras.estados_pago`, `obras.personal`, `obras.subcontratos` |
| `obra_presupuestos` |  | `obras.gestion`, `presupuestos.presupuestos` |
| `obras` |  | `obras.materiales`, `obras.sueldos`, `obras.haberes`, `obras.ficha`, `obras.avances`, `obras.especialidad`, `obras.topografia`, `obras.gestion`, `obras.estados_pago`, `obras.libro_obra`, `obras.calidad`, `obras.prevencion`, `obras.personal`, `obras.maquinaria`, `obras.subcontratos`, `facturacion.maestros`, `facturacion.documentos`, `admin.usuarios`, `admin.permisos` |
| `partidas_obra` |  | `obras.gestion`, `obras.avances`, `obras.especialidad`, `obras.topografia`, `obras.materiales`, `obras.ficha`, `presupuestos.presupuestos` |
| `planificacion_cronogramas` |  | `presupuestos.presupuestos`, `obras.gestion`, `obras.avances` |
| `planificacion_tareas` |  | `presupuestos.presupuestos`, `obras.gestion`, `obras.avances` |
| `predicciones_obra_historial` | `obras.gestion`, `obras.avances`, `admin.usuarios`, `admin.permisos` | `obras.gestion`, `obras.avances` |
| `presupuestos_costos_indirectos` |  | `presupuestos.presupuestos`, `obras.gestion`, `obras.avances` |
| `presupuestos_items` |  | `presupuestos.presupuestos`, `obras.gestion`, `obras.avances` |
| `presupuestos_items_recursos` |  | `presupuestos.presupuestos`, `obras.gestion`, `obras.avances` |
| `presupuestos_proyectos` |  | `presupuestos.presupuestos`, `obras.gestion`, `obras.avances` |
| `prevencion_capacitaciones` |  | `formularios.formularios`, `prevencion.registros`, `prevencion.procedimientos`, `obras.prevencion` |
| `prevencion_cumplimiento_asignaciones` |  | `formularios.formularios`, `prevencion.registros`, `prevencion.procedimientos`, `obras.prevencion` |
| `prevencion_formularios` |  | `formularios.formularios`, `prevencion.registros`, `prevencion.procedimientos`, `obras.prevencion` |
| `prevencion_matrices_riesgo` |  | `prevencion.registros`, `prevencion.procedimientos`, `obras.prevencion`, `formularios.formularios` |
| `prevencion_matriz_riesgo_filas` |  | `prevencion.registros`, `prevencion.procedimientos`, `obras.prevencion`, `formularios.formularios` |
| `prevencion_procedimientos` |  | `prevencion.procedimientos`, `prevencion.registros`, `obras.prevencion` |
| `prevencion_respuestas` |  | `formularios.formularios`, `prevencion.registros`, `obras.prevencion`, `obras.maquinaria`, `maquinaria.uso`, `maquinaria.inventario`, `maquinaria.mantenimiento` |
| `recursos_presupuesto` |  | `presupuestos.presupuestos`, `obras.gestion`, `obras.avances` |
| `reporte_maquinaria` |  | `maquinaria.uso`, `maquinaria.inventario`, `obras.maquinaria` |
| `rrhh_asignaciones_personal` | `rrhh.personal`, `obras.personal`, `rrhh.imputaciones`, `rrhh.proyeccion`, `rrhh.estadisticas`, `obras.gestion` | `rrhh.personal`, `obras.personal` |
| `rrhh_centros_trabajo` |  | `rrhh.personal`, `obras.ficha`, `facturacion.maestros`, `admin.usuarios`, `admin.permisos` |
| `rrhh_documentos_trabajadores` | `rrhh.personal`, `obras.personal`, `acreditaciones.subcontratos`, `obras.prevencion` | `rrhh.personal`, `obras.personal` |
| `rrhh_formatos_documentos` | `rrhh.personal`, `rrhh.estadisticas` | `rrhh.personal` |
| `rrhh_nomina_items` | `rrhh.imputaciones`, `rrhh.personal`, `rrhh.proyeccion`, `rrhh.estadisticas`, `obras.sueldos` | `rrhh.imputaciones`, `rrhh.personal` |
| `rrhh_nominas_mensuales` | `rrhh.imputaciones`, `rrhh.personal`, `rrhh.proyeccion`, `rrhh.estadisticas`, `obras.sueldos` | `rrhh.imputaciones`, `rrhh.personal` |
| `rrhh_proyecciones_dotacion` | `rrhh.proyeccion`, `rrhh.imputaciones`, `rrhh.personal`, `rrhh.estadisticas`, `obras.personal`, `obras.gestion`, `admin.usuarios`, `admin.permisos` | `rrhh.proyeccion` |
| `subcontrato_contrato_items` | `obras.subcontratos`, `acreditaciones.subcontratos`, `obras.estados_pago`, `obras.gestion` | `obras.subcontratos` |
| `subcontrato_contratos` | `obras.subcontratos`, `acreditaciones.subcontratos`, `obras.estados_pago`, `obras.gestion` | `obras.subcontratos` |
| `subcontrato_operacion_perfiles` | `obras.subcontratos`, `acreditaciones.subcontratos`, `obras.estados_pago`, `obras.gestion` | `obras.subcontratos` |
| `bitacora_eventos_obra` | | modificar o eliminar: sólo administradores |

Archivos: `rrhh-documentos`, `rendiciones` y `calidad-adjuntos` siguen los
permisos de sus tablas. `subcontratos-estados-pago` sólo acepta archivos en la
carpeta del propio usuario y con permiso de subcontratos.
