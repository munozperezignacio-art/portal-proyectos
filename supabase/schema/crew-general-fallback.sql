-- Reparto general: un trabajador con costo cargado a la obra que no integra ninguna
-- cuadrilla con avance ese día se distribuye entre todas las partidas con avance del
-- día, ponderadas por presupuesto. Antes quedaba pendiente como "No incluido en la
-- cuadrilla del reporte". No cambia montos, reportes ni decisiones manuales: solo la
-- vista que calcula la distribución automática (mismas columnas).
create or replace view public.rrhh_costos_personal_automaticos with(security_invoker=true) as
 WITH finales AS (
         SELECT c.nomina_id,
            c.nomina_item_id,
            c.empresa,
            c.centro_gestion_id,
            c.dias,
            c.monto,
            c.distribuido_por,
            c.distribuido_en,
            c.dias_detalle,
            i.trabajador_id,
            i.trabajador_nombre,
            n.periodo,
            COALESCE(c.dias_detalle, ( SELECT jsonb_agg(jsonb_build_object('fecha', t.fecha, 'id', t.id) ORDER BY t.fecha, t.id) AS jsonb_agg
                   FROM rrhh_imputaciones_diarias t
                  WHERE t.empresa = c.empresa AND t.trabajador_id = i.trabajador_id AND to_char(t.fecha::timestamp with time zone, 'YYYY-MM'::text) = n.periodo AND t.centro_aprobado_id = c.centro_gestion_id AND t.estado = 'Aprobada'::text)) AS dias_json
           FROM rrhh_costos_centros_aprobados c
             JOIN rrhh_nomina_items i ON i.id = c.nomina_item_id
             JOIN rrhh_nominas_mensuales n ON n.id = c.nomina_id AND (n.estado = ANY (ARRAY['Cerrada'::text, 'Pagada'::text]))
        ), dias_finales AS (
         SELECT f.nomina_id,
            f.nomina_item_id,
            f.empresa,
            f.centro_gestion_id,
            f.dias,
            f.monto,
            f.distribuido_por,
            f.distribuido_en,
            f.dias_detalle,
            f.trabajador_id,
            f.trabajador_nombre,
            f.periodo,
            f.dias_json,
            d.value ->> 'fecha'::text AS fecha,
            row_number() OVER (PARTITION BY f.nomina_item_id, f.centro_gestion_id ORDER BY (d.value ->> 'fecha'::text)) AS orden,
            jsonb_array_length(f.dias_json) AS cantidad_dias
           FROM finales f
             CROSS JOIN LATERAL jsonb_array_elements(f.dias_json) d(value)
        ), efectivos AS (
         SELECT 'D-'::text || t.id AS id,
            t.empresa,
            t.trabajador_id,
            p.nombre AS trabajador,
            t.fecha,
            t.centro_aprobado_id AS centro_gestion_id,
            t.costo_total AS monto_real,
            NULL::bigint AS nomina_id,
            NULL::bigint AS nomina_item_id,
            'Provisión aprobada'::text AS fuente,
            t.costo_detalle AS desglose
           FROM rrhh_imputaciones_diarias t
             JOIN maestro_personal p ON p.id = t.trabajador_id AND p.empresa = t.empresa
          WHERE t.estado = 'Aprobada'::text AND t.costo_total IS NOT NULL AND NOT (EXISTS ( SELECT 1
                   FROM finales f
                  WHERE f.empresa = t.empresa AND f.trabajador_id = t.trabajador_id AND f.periodo = to_char(t.fecha::timestamp with time zone, 'YYYY-MM'::text))) AND NOT (EXISTS ( SELECT 1
                   FROM obra_liquidaciones l
                  WHERE l.empresa = t.empresa AND l.trabajador_id = t.trabajador_id AND l.periodo = to_char(t.fecha::timestamp with time zone, 'YYYY-MM'::text) AND l.nomina_item_id IS NOT NULL))
        UNION ALL
         SELECT (((('N-'::text || dias_finales.nomina_item_id) || '-'::text) || dias_finales.centro_gestion_id) || '-'::text) || dias_finales.orden,
            dias_finales.empresa,
            dias_finales.trabajador_id,
            dias_finales.trabajador_nombre,
            dias_finales.fecha::date AS fecha,
            dias_finales.centro_gestion_id,
            COALESCE(((dias_finales.dias_json -> (dias_finales.orden::integer - 1)) ->> 'monto'::text)::numeric, floor(dias_finales.monto / dias_finales.cantidad_dias::numeric) +
                CASE
                    WHEN dias_finales.orden::numeric <= mod(dias_finales.monto, dias_finales.cantidad_dias::numeric) THEN 1
                    ELSE 0
                END::numeric) AS "coalesce",
            dias_finales.nomina_id,
            dias_finales.nomina_item_id,
            'Nómina conciliada'::text,
            '{}'::jsonb AS jsonb
           FROM dias_finales
        )
 SELECT e.id,
    e.empresa,
    e.trabajador_id,
    e.trabajador,
    e.fecha,
    e.centro_gestion_id,
    e.monto_real,
    e.nomina_id,
    e.nomina_item_id,
    e.fuente,
    e.desglose,
    o.id AS obra_id,
    o.nombre AS obra_nombre,
    to_char(e.fecha::timestamp with time zone, 'YYYY-MM'::text) AS periodo,
    COALESCE(distribucion.detalle, '[]'::jsonb) AS obra_liquidaciones_partidas,
        CASE
            WHEN distribucion.detalle IS NOT NULL THEN 'Distribuida'::text
            WHEN NOT (EXISTS ( SELECT 1
               FROM avances_produccion_partidas a
              WHERE a.empresa = e.empresa AND a.obra_id = o.id AND a.cantidad > 0::numeric AND (a.created_at AT TIME ZONE 'America/Santiago'::text)::date = e.fecha)) THEN 'Pendiente de aprobación: sin reporte de avance'::text
            ELSE COALESCE(distribucion.motivo, 'Revisar vinculación de cuadrilla y partida'::text)
        END AS estado_imputacion_partidas
   FROM efectivos e
     LEFT JOIN obras o ON o.empresa = e.empresa AND o.centro_gestion_id = e.centro_gestion_id
     LEFT JOIN LATERAL ( WITH reportes_dia AS (
                 SELECT a.id,
                    a.partida,
                    a.partida_id,
                    a.cuadrilla_id,
                    -- Propio: reporte sin cuadrilla, o de una cuadrilla que integra el trabajador ese día.
                    (a.cuadrilla_id IS NULL OR (EXISTS ( SELECT 1
                           FROM jsonb_array_elements_text(
                                CASE
                                    WHEN jsonb_typeof(public.cuadrilla_integrantes_vigentes(a.empresa,a.obra_id,a.cuadrilla_id,(a.created_at AT TIME ZONE 'America/Santiago')::date,a.cuadrilla_miembros)) = 'array'::text THEN public.cuadrilla_integrantes_vigentes(a.empresa,a.obra_id,a.cuadrilla_id,(a.created_at AT TIME ZONE 'America/Santiago')::date,a.cuadrilla_miembros)
                                    ELSE '[]'::jsonb
                                END) m(value)
                          WHERE lower(btrim(m.value)) = lower(btrim(e.trabajador))))) AS propio
                   FROM avances_produccion_partidas a
                  WHERE a.empresa = e.empresa AND a.obra_id = o.id AND (a.created_at AT TIME ZONE 'America/Santiago'::text)::date = e.fecha AND a.cantidad > 0::numeric
                ), reportes AS (
                 -- Quien no integra ninguna cuadrilla que reportó ese día se reparte entre
                 -- todas las partidas con avance del día, en vez de quedar pendiente.
                 SELECT r.id, r.partida, r.partida_id, r.cuadrilla_id, r.propio
                   FROM reportes_dia r
                  WHERE r.propio OR NOT (EXISTS ( SELECT 1 FROM reportes_dia x WHERE x.propio))
                ), resueltos AS (
                 SELECT a.id AS reporte_id,
                    p.id AS partida_id,
                    p.partida,
                    p.cantidad_presupuestada * p.costo_por_dia AS presupuesto,
                    a.cuadrilla_id IS NULL AS sin_cuadrilla
                   FROM reportes a
                     LEFT JOIN LATERAL ( SELECT b.id,
                            b.obra_nombre,
                            b.partida,
                            b.unidad,
                            b.rendimiento_meta,
                            b.cantidad_presupuestada,
                            b.costo_por_dia,
                            b.created_at,
                            b.codigo,
                            b.fecha_inicio,
                            b.fecha_termino,
                            b.obra_id,
                            b.empresa,
                            b.orden,
                            b.es_titulo,
                            b.predecesora,
                            b.tipo_relacion,
                            b.desfase_dias,
                            b.presupuesto_item_id,
                            b.tipo_item,
                            b.nivel,
                            b.parent_codigo,
                            b.moneda_pu,
                            b.pu_original,
                            b.cambio_pu_clp
                           FROM partidas_obra b
                          WHERE b.empresa = e.empresa AND b.obra_id = o.id AND NOT COALESCE(b.es_titulo, false) AND (COALESCE(b.unidad, ''::text) <> ALL (ARRAY['TITULO'::text, 'GRUPO'::text])) AND (b.id = a.partida_id OR a.partida_id IS NULL AND lower(btrim(b.partida)) = lower(btrim(a.partida)) AND (( SELECT count(*) AS count
                                   FROM partidas_obra x
                                  WHERE x.empresa = e.empresa AND x.obra_id = o.id AND NOT COALESCE(x.es_titulo, false) AND (COALESCE(x.unidad, ''::text) <> ALL (ARRAY['TITULO'::text, 'GRUPO'::text])) AND lower(btrim(x.partida)) = lower(btrim(a.partida)))) = 1)) p ON true
                ), partidas AS (
                 SELECT resueltos.partida_id,
                    resueltos.partida,
                    max(resueltos.presupuesto) AS presupuesto,
                    bool_or(resueltos.sin_cuadrilla) AS sin_cuadrilla
                   FROM resueltos
                  WHERE resueltos.partida_id IS NOT NULL
                  GROUP BY resueltos.partida_id, resueltos.partida
                ), pesos AS (
                 SELECT partidas.partida_id,
                    partidas.partida,
                    partidas.presupuesto,
                    partidas.sin_cuadrilla,
                    count(*) OVER () AS cantidad_partidas,
                        CASE
                            WHEN count(*) OVER () = 1 THEN 1::numeric
                            ELSE partidas.presupuesto / NULLIF(sum(partidas.presupuesto) OVER (), 0::numeric)
                        END AS factor,
                    bool_and(COALESCE(partidas.presupuesto > 0::numeric, false)) OVER () AS presupuestos_validos
                   FROM partidas
                ), acumulados AS (
                 SELECT pesos.partida_id,
                    pesos.partida,
                    pesos.presupuesto,
                    pesos.sin_cuadrilla,
                    pesos.cantidad_partidas,
                    pesos.factor,
                    pesos.presupuestos_validos,
                    sum(pesos.factor) OVER (ORDER BY pesos.partida_id) AS acumulado,
                    row_number() OVER (ORDER BY pesos.partida_id) AS orden
                   FROM pesos
                  WHERE (pesos.cantidad_partidas = 1 OR pesos.presupuestos_validos) AND NOT (EXISTS ( SELECT 1
                           FROM resueltos
                          WHERE resueltos.partida_id IS NULL))
                ), montos AS (
                 SELECT acumulados.partida_id,
                    acumulados.partida,
                    acumulados.presupuesto,
                    acumulados.sin_cuadrilla,
                    acumulados.cantidad_partidas,
                    acumulados.factor,
                    acumulados.presupuestos_validos,
                    acumulados.acumulado,
                    acumulados.orden,
                        CASE
                            WHEN acumulados.orden = acumulados.cantidad_partidas THEN e.monto_real
                            ELSE round(e.monto_real * acumulados.acumulado, 2)
                        END - COALESCE(lag(round(e.monto_real * acumulados.acumulado, 2)) OVER (ORDER BY acumulados.partida_id), 0::numeric) AS monto
                   FROM acumulados
                )
         SELECT jsonb_agg(jsonb_build_object('partida_id', montos.partida_id, 'partida', montos.partida, 'monto_imputado', montos.monto, 'factor', montos.factor, 'presupuesto_partida', montos.presupuesto, 'criterio',
                CASE
                    WHEN EXISTS (SELECT 1 FROM reportes WHERE NOT propio) THEN 'Dotación de obra: no integra la cuadrilla del reporte'::text
                    WHEN montos.sin_cuadrilla THEN 'Dotación de obra: reporte sin cuadrilla'::text
                    ELSE 'Integrante de cuadrilla reportada'::text
                END) ORDER BY montos.partida_id) AS detalle, CASE
 WHEN EXISTS (SELECT 1 FROM resueltos WHERE partida_id IS NULL) THEN 'Partida del reporte sin vínculo único con las partidas de la obra'
 WHEN EXISTS (SELECT 1 FROM pesos WHERE cantidad_partidas>1 AND NOT presupuestos_validos) THEN 'Falta cantidad o precio positivo para distribuir entre partidas'
 ELSE NULL END AS motivo
           FROM montos) distribucion ON true;
