# Acceso directo a la base de datos

La aplicación web y la app móvil leen y escriben en Supabase con la sesión del
usuario. Cualquier usuario puede usar esa misma sesión para consultar la base
directamente, sin pasar por las pantallas. Por eso lo que cada rol puede ver o
hacer tiene que estar en las reglas de la base (RLS), no sólo en la interfaz.

Estado tras las migraciones `20261220000527_cerrar_acceso_directo_reglas` y
`20261220002227_cerrar_acceso_directo_permisos_rol`:

| Capa | Qué garantiza |
|---|---|
| Empresa | Nadie lee ni escribe filas de otra empresa. Sólo el superusuario de Obraxis ve todas. |
| Módulo | Un permiso sólo cuenta si la empresa tiene contratado el módulo y, para usuarios con accesos propios, si lo tienen asignado. |
| Rol | Leer datos sensibles exige el permiso `ver` de un menú que los muestra. Crear, modificar o eliminar exige algún permiso de escritura de un menú que trabaja con esa tabla. |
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
- La restricción por obra (`usuarios.obras`) sólo se aplica en las tablas que ya
  la tenían. En el resto, un usuario ve las obras de toda su empresa.
- Las reglas son por fila, no por columna: quien puede leer `maestro_personal`
  ve también sueldo y datos bancarios aunque no tenga `obras.sueldos.ver`.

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
