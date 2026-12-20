-- PENDIENTE: no aplicar hasta que estén en uso la web y la app móvil que leen
-- remuneraciones desde maestro_personal_completo (ver
-- docs/seguridad/acceso-directo.md, "Remuneraciones del personal").
--
-- Quita a los usuarios con sesión la lectura directa de sueldo, asignaciones y
-- datos bancarios en maestro_personal. Las versiones anteriores de la web y de la
-- app móvil piden todas las columnas de la tabla y dejarían de cargar personal.
--
-- Al agregar una columna a maestro_personal después de aplicar esto, hay que
-- concederla aquí (si no es reservada) y recrear maestro_personal_completo.
revoke select on public.maestro_personal from authenticated;
grant select (id, obra_nombre, nombre, rut, cargo, inicio, termino, created_at, empresa, fono, email,
              centro_trabajo, area, tipo_contrato, fecha_inicio_contrato, fecha_vencimiento_contrato,
              afp, prevision_salud, centro_trabajo_id, centro_gestion_id, fecha_asig,
              centro_gestion_defecto_id, horas_semanales, causal_termino_contrato, estado)
  on public.maestro_personal to authenticated;
