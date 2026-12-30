export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      acreditaciones_config_docs: {
        Row: {
          company_docs: NonNullable<Json>
          empresa: string
          equipo_docs: NonNullable<Json>
          id: number
          supplier_docs: NonNullable<Json>
          supplier_equipo_docs: NonNullable<Json>
          supplier_worker_docs: NonNullable<Json>
          updated_at: string
          worker_docs: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          company_docs?: NonNullable<Json>
          empresa: string
          equipo_docs?: NonNullable<Json>
          id?: number
          supplier_docs?: NonNullable<Json>
          supplier_equipo_docs?: NonNullable<Json>
          supplier_worker_docs?: NonNullable<Json>
          updated_at?: string
          worker_docs?: NonNullable<Json>
        }
        Update: {
          company_docs?: NonNullable<Json>
          empresa?: string
          equipo_docs?: NonNullable<Json>
          id?: number
          supplier_docs?: NonNullable<Json>
          supplier_equipo_docs?: NonNullable<Json>
          supplier_worker_docs?: NonNullable<Json>
          updated_at?: string
          worker_docs?: NonNullable<Json>
        }
        Relationships: []
      }
      acreditaciones_internas: {
        Row: {
          asunto: string
          creado_por: string | null
          created_at: string
          destinatario_email: string
          empresa: string
          estado: string
          id: number
          obra_id: number | null
          obra_nombre: string
          observaciones: string | null
          trabajadores_json: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asunto: string
          creado_por?: string | null
          created_at?: string
          destinatario_email: string
          empresa: string
          estado?: string
          id?: number
          obra_id?: number | null
          obra_nombre: string
          observaciones?: string | null
          trabajadores_json?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          asunto?: string
          creado_por?: string | null
          created_at?: string
          destinatario_email?: string
          empresa?: string
          estado?: string
          id?: number
          obra_id?: number | null
          obra_nombre?: string
          observaciones?: string | null
          trabajadores_json?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "acreditaciones_internas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acreditaciones_internas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "acreditaciones_internas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      acreditaciones_proveedores: {
        Row: {
          aprobadores: number[]
          companyDocs: NonNullable<Json>
          correo_contacto: string | null
          created_at: string
          credencial_pass: string
          empresa: string
          empresa_nombre: string
          equiposList: NonNullable<Json>
          estado: string
          estado_cumplimiento: number
          id: number
          obra_asociada: string | null
          personalList: NonNullable<Json>
          rut_empresa: string
          secciones: string[]
          token_acceso: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aprobadores?: number[]
          companyDocs?: NonNullable<Json>
          correo_contacto?: string | null
          created_at?: string
          credencial_pass: string
          empresa: string
          empresa_nombre: string
          equiposList?: NonNullable<Json>
          estado?: string
          estado_cumplimiento?: number
          id?: number
          obra_asociada?: string | null
          personalList?: NonNullable<Json>
          rut_empresa: string
          secciones?: string[]
          token_acceso: string
          updated_at?: string
        }
        Update: {
          aprobadores?: number[]
          companyDocs?: NonNullable<Json>
          correo_contacto?: string | null
          created_at?: string
          credencial_pass?: string
          empresa?: string
          empresa_nombre?: string
          equiposList?: NonNullable<Json>
          estado?: string
          estado_cumplimiento?: number
          id?: number
          obra_asociada?: string | null
          personalList?: NonNullable<Json>
          rut_empresa?: string
          secciones?: string[]
          token_acceso?: string
          updated_at?: string
        }
        Relationships: []
      }
      acreditaciones_resumen_obra: {
        Row: {
          categoria: string
          empresa: string
          estado: string
          id: string
          obra_id: number | null
          obra_nombre: string
          observacion: string | null
          proximo_vencimiento: string | null
          total_aprobados: number
          total_recibidos: number
          total_requeridos: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          categoria: string
          empresa: string
          estado?: string
          id?: string
          obra_id?: number | null
          obra_nombre: string
          observacion?: string | null
          proximo_vencimiento?: string | null
          total_aprobados?: number
          total_recibidos?: number
          total_requeridos?: number
          updated_at?: string
        }
        Update: {
          categoria?: string
          empresa?: string
          estado?: string
          id?: string
          obra_id?: number | null
          obra_nombre?: string
          observacion?: string | null
          proximo_vencimiento?: string | null
          total_aprobados?: number
          total_recibidos?: number
          total_requeridos?: number
          updated_at?: string
        }
        Relationships: []
      }
      acreditaciones_revisiones_ia: {
        Row: {
          advertencia_legal: string
          archivo_hash: string | null
          archivo_nombre: string | null
          auth_user_id: string | null
          campos_faltantes: NonNullable<Json>
          categoria: string
          confianza: number | null
          costo_usd: number
          created_at: string
          datos_extraidos: NonNullable<Json>
          decision_comentario: string | null
          decision_en: string | null
          decision_humana: string | null
          decision_por: string | null
          documento_clave: string
          documento_nombre: string
          empresa: string
          entidad_nombre: string | null
          hallazgos: NonNullable<Json>
          ia_consumo_id: string | null
          id: string
          modelo: string
          obra_nombre: string | null
          recomendacion: string | null
          resultado: string
          resumen: string | null
          revisado_por: string | null
          subcontratista_nombre: string | null
          subcontratista_rut: string | null
          tokens_total: number
        }
        ComputedFields: never
        Insert: {
          advertencia_legal?: string
          archivo_hash?: string | null
          archivo_nombre?: string | null
          auth_user_id?: string | null
          campos_faltantes?: NonNullable<Json>
          categoria: string
          confianza?: number | null
          costo_usd?: number
          created_at?: string
          datos_extraidos?: NonNullable<Json>
          decision_comentario?: string | null
          decision_en?: string | null
          decision_humana?: string | null
          decision_por?: string | null
          documento_clave: string
          documento_nombre: string
          empresa: string
          entidad_nombre?: string | null
          hallazgos?: NonNullable<Json>
          ia_consumo_id?: string | null
          id?: string
          modelo: string
          obra_nombre?: string | null
          recomendacion?: string | null
          resultado: string
          resumen?: string | null
          revisado_por?: string | null
          subcontratista_nombre?: string | null
          subcontratista_rut?: string | null
          tokens_total?: number
        }
        Update: {
          advertencia_legal?: string
          archivo_hash?: string | null
          archivo_nombre?: string | null
          auth_user_id?: string | null
          campos_faltantes?: NonNullable<Json>
          categoria?: string
          confianza?: number | null
          costo_usd?: number
          created_at?: string
          datos_extraidos?: NonNullable<Json>
          decision_comentario?: string | null
          decision_en?: string | null
          decision_humana?: string | null
          decision_por?: string | null
          documento_clave?: string
          documento_nombre?: string
          empresa?: string
          entidad_nombre?: string | null
          hallazgos?: NonNullable<Json>
          ia_consumo_id?: string | null
          id?: string
          modelo?: string
          obra_nombre?: string | null
          recomendacion?: string | null
          resultado?: string
          resumen?: string | null
          revisado_por?: string | null
          subcontratista_nombre?: string | null
          subcontratista_rut?: string | null
          tokens_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "acreditaciones_revisiones_ia_ia_consumo_id_fkey"
            columns: ["ia_consumo_id"]
            isOneToOne: false
            referencedRelation: "ia_consumos"
            referencedColumns: ["id"]
          },
        ]
      }
      acreditaciones_subcontratos: {
        Row: {
          aprobadores: number[]
          companyDocs: NonNullable<Json>
          correo_contacto: string | null
          created_at: string
          credencial_pass: string
          empresa: string
          empresa_nombre: string
          equiposList: NonNullable<Json>
          estado: string
          estado_cumplimiento: number
          id: number
          obra_asociada: string | null
          personalList: NonNullable<Json>
          rut_empresa: string
          secciones: string[]
          token_acceso: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aprobadores?: number[]
          companyDocs?: NonNullable<Json>
          correo_contacto?: string | null
          created_at?: string
          credencial_pass: string
          empresa: string
          empresa_nombre: string
          equiposList?: NonNullable<Json>
          estado?: string
          estado_cumplimiento?: number
          id?: number
          obra_asociada?: string | null
          personalList?: NonNullable<Json>
          rut_empresa: string
          secciones?: string[]
          token_acceso: string
          updated_at?: string
        }
        Update: {
          aprobadores?: number[]
          companyDocs?: NonNullable<Json>
          correo_contacto?: string | null
          created_at?: string
          credencial_pass?: string
          empresa?: string
          empresa_nombre?: string
          equiposList?: NonNullable<Json>
          estado?: string
          estado_cumplimiento?: number
          id?: number
          obra_asociada?: string | null
          personalList?: NonNullable<Json>
          rut_empresa?: string
          secciones?: string[]
          token_acceso?: string
          updated_at?: string
        }
        Relationships: []
      }
      arriendos_maquinaria: {
        Row: {
          cambio_costo_clp: number | null
          cantidad_minima: number
          costo: number
          costo_original: number | null
          created_at: string
          empresa: string
          equipo: string
          fecha_inicio: string | null
          fecha_termino: string | null
          id: number
          modalidad_dias: string
          moneda_costo: string
          obra_id: number | null
          obra_nombre: string
          observaciones: string | null
          patente: string | null
          proveedor: string
          tipo_condicion_minima: string
          unidad_costo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cambio_costo_clp?: number | null
          cantidad_minima?: number
          costo?: number
          costo_original?: number | null
          created_at?: string
          empresa: string
          equipo: string
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: number
          modalidad_dias?: string
          moneda_costo?: string
          obra_id?: number | null
          obra_nombre: string
          observaciones?: string | null
          patente?: string | null
          proveedor: string
          tipo_condicion_minima?: string
          unidad_costo?: string
          updated_at?: string
        }
        Update: {
          cambio_costo_clp?: number | null
          cantidad_minima?: number
          costo?: number
          costo_original?: number | null
          created_at?: string
          empresa?: string
          equipo?: string
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: number
          modalidad_dias?: string
          moneda_costo?: string
          obra_id?: number | null
          obra_nombre?: string
          observaciones?: string | null
          patente?: string | null
          proveedor?: string
          tipo_condicion_minima?: string
          unidad_costo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "arriendos_maquinaria_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arriendos_maquinaria_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "arriendos_maquinaria_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      asistencia_personal: {
        Row: {
          asistencia: string | null
          colacion: string | null
          created_at: string | null
          distancia_obra_m: number | null
          distancia_salida_obra_m: number | null
          empresa: string
          fecha_marcacion: string
          firma_base64: string | null
          firma_salida_base64: string | null
          horas_extras_auto: number | null
          horas_extras_manual: number | null
          horas_ordinarias: number | null
          id: number
          ingreso: string | null
          jornada_aplicada: Json | null
          jornada_ordinaria_horas: number | null
          jornada_version_id: number | null
          latitud: number | null
          latitud_salida: number | null
          longitud: number | null
          longitud_salida: number | null
          obra_id: number
          obra_nombre: string | null
          otras_horas: number
          precision_gps_ingreso_m: number | null
          precision_gps_salida_m: number | null
          rut: string | null
          rut_normalizado: string | null
          salida: string | null
          supervisor: string | null
          trabajador: string | null
          verificado_qr: boolean | null
        }
        ComputedFields: never
        Insert: {
          asistencia?: string | null
          colacion?: string | null
          created_at?: string | null
          distancia_obra_m?: number | null
          distancia_salida_obra_m?: number | null
          empresa: string
          fecha_marcacion?: string
          firma_base64?: string | null
          firma_salida_base64?: string | null
          horas_extras_auto?: number | null
          horas_extras_manual?: number | null
          horas_ordinarias?: number | null
          id?: number
          ingreso?: string | null
          jornada_aplicada?: Json | null
          jornada_ordinaria_horas?: number | null
          jornada_version_id?: number | null
          latitud?: number | null
          latitud_salida?: number | null
          longitud?: number | null
          longitud_salida?: number | null
          obra_id: number
          obra_nombre?: string | null
          otras_horas?: number
          precision_gps_ingreso_m?: number | null
          precision_gps_salida_m?: number | null
          rut?: string | null
          rut_normalizado?: string | null
          salida?: string | null
          supervisor?: string | null
          trabajador?: string | null
          verificado_qr?: boolean | null
        }
        Update: {
          asistencia?: string | null
          colacion?: string | null
          created_at?: string | null
          distancia_obra_m?: number | null
          distancia_salida_obra_m?: number | null
          empresa?: string
          fecha_marcacion?: string
          firma_base64?: string | null
          firma_salida_base64?: string | null
          horas_extras_auto?: number | null
          horas_extras_manual?: number | null
          horas_ordinarias?: number | null
          id?: number
          ingreso?: string | null
          jornada_aplicada?: Json | null
          jornada_ordinaria_horas?: number | null
          jornada_version_id?: number | null
          latitud?: number | null
          latitud_salida?: number | null
          longitud?: number | null
          longitud_salida?: number | null
          obra_id?: number
          obra_nombre?: string | null
          otras_horas?: number
          precision_gps_ingreso_m?: number | null
          precision_gps_salida_m?: number | null
          rut?: string | null
          rut_normalizado?: string | null
          salida?: string | null
          supervisor?: string | null
          trabajador?: string | null
          verificado_qr?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "asistencia_personal_empresa_obra_nombre_fkey"
            columns: ["empresa", "obra_nombre"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["empresa", "nombre"]
          },
          {
            foreignKeyName: "asistencia_personal_jornada_version_id_fkey"
            columns: ["jornada_version_id"]
            isOneToOne: false
            referencedRelation: "obra_jornadas_historial"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asistencia_personal_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asistencia_personal_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "asistencia_personal_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      auditoria_plataforma: {
        Row: {
          accion: string
          actor_auth_user_id: string | null
          actor_empresa: string | null
          actor_nombre: string | null
          actor_rol: string | null
          actor_usuario: string | null
          categoria: string
          created_at: string
          descripcion: string | null
          empresa: string
          entidad_id: string | null
          entidad_tipo: string | null
          id: number
          metadatos: NonNullable<Json>
          modulo: string
          nivel: string
          obra_nombre: string | null
          origen: string
          resultado: string
          source_id: string | null
          source_table: string | null
        }
        ComputedFields: never
        Insert: {
          accion: string
          actor_auth_user_id?: string | null
          actor_empresa?: string | null
          actor_nombre?: string | null
          actor_rol?: string | null
          actor_usuario?: string | null
          categoria?: string
          created_at?: string
          descripcion?: string | null
          empresa: string
          entidad_id?: string | null
          entidad_tipo?: string | null
          id?: number
          metadatos?: NonNullable<Json>
          modulo: string
          nivel?: string
          obra_nombre?: string | null
          origen?: string
          resultado?: string
          source_id?: string | null
          source_table?: string | null
        }
        Update: {
          accion?: string
          actor_auth_user_id?: string | null
          actor_empresa?: string | null
          actor_nombre?: string | null
          actor_rol?: string | null
          actor_usuario?: string | null
          categoria?: string
          created_at?: string
          descripcion?: string | null
          empresa?: string
          entidad_id?: string | null
          entidad_tipo?: string | null
          id?: number
          metadatos?: NonNullable<Json>
          modulo?: string
          nivel?: string
          obra_nombre?: string | null
          origen?: string
          resultado?: string
          source_id?: string | null
          source_table?: string | null
        }
        Relationships: []
      }
      auth_login_intentos: {
        Row: {
          clave_hash: string
          created_at: string
          exitoso: boolean
          id: number
        }
        ComputedFields: never
        Insert: {
          clave_hash: string
          created_at?: string
          exitoso?: boolean
          id?: number
        }
        Update: {
          clave_hash?: string
          created_at?: string
          exitoso?: boolean
          id?: number
        }
        Relationships: []
      }
      avances_produccion_partidas: {
        Row: {
          cantidad: number | null
          created_at: string | null
          cuadrilla_id: number | null
          cuadrilla_miembros: NonNullable<Json>
          cuadrilla_nombre: string | null
          empresa: string
          frente: string | null
          horas_cuadrilla: number | null
          id: number
          obra_id: number
          obra_nombre: string | null
          observaciones: string | null
          partida: string | null
          partida_id: number | null
          specialty_session_id: string | null
          supervisor: string | null
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad?: number | null
          created_at?: string | null
          cuadrilla_id?: number | null
          cuadrilla_miembros?: NonNullable<Json>
          cuadrilla_nombre?: string | null
          empresa: string
          frente?: string | null
          horas_cuadrilla?: number | null
          id?: number
          obra_id: number
          obra_nombre?: string | null
          observaciones?: string | null
          partida?: string | null
          partida_id?: number | null
          specialty_session_id?: string | null
          supervisor?: string | null
          unidad?: string | null
        }
        Update: {
          cantidad?: number | null
          created_at?: string | null
          cuadrilla_id?: number | null
          cuadrilla_miembros?: NonNullable<Json>
          cuadrilla_nombre?: string | null
          empresa?: string
          frente?: string | null
          horas_cuadrilla?: number | null
          id?: number
          obra_id?: number
          obra_nombre?: string | null
          observaciones?: string | null
          partida?: string | null
          partida_id?: number | null
          specialty_session_id?: string | null
          supervisor?: string | null
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "avances_produccion_partidas_cuadrilla_id_fkey"
            columns: ["cuadrilla_id"]
            isOneToOne: false
            referencedRelation: "obra_cuadrillas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avances_produccion_partidas_empresa_obra_nombre_fkey"
            columns: ["empresa", "obra_nombre"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["empresa", "nombre"]
          },
          {
            foreignKeyName: "avances_produccion_partidas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avances_produccion_partidas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "avances_produccion_partidas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "avances_produccion_partidas_partida_id_fkey"
            columns: ["partida_id"]
            isOneToOne: false
            referencedRelation: "partidas_obra"
            referencedColumns: ["id"]
          },
        ]
      }
      bitacora_eventos_obra: {
        Row: {
          accion: string
          actor: string
          categoria: string
          created_at: string
          detalle: string | null
          empresa: string
          fecha: string
          id: number
          obra_nombre: string
        }
        ComputedFields: never
        Insert: {
          accion: string
          actor?: string
          categoria: string
          created_at?: string
          detalle?: string | null
          empresa: string
          fecha?: string
          id?: number
          obra_nombre: string
        }
        Update: {
          accion?: string
          actor?: string
          categoria?: string
          created_at?: string
          detalle?: string | null
          empresa?: string
          fecha?: string
          id?: number
          obra_nombre?: string
        }
        Relationships: []
      }
      bodega_bodegas: {
        Row: {
          activo: boolean
          centro_gestion_id: number
          codigo: string
          created_at: string
          empresa: string
          id: number
          nombre: string
          obra_nombre: string | null
          responsable: string | null
          tipo: string
          ubicacion: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          centro_gestion_id: number
          codigo: string
          created_at?: string
          empresa: string
          id?: number
          nombre: string
          obra_nombre?: string | null
          responsable?: string | null
          tipo?: string
          ubicacion?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          centro_gestion_id?: number
          codigo?: string
          created_at?: string
          empresa?: string
          id?: number
          nombre?: string
          obra_nombre?: string | null
          responsable?: string | null
          tipo?: string
          ubicacion?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bodega_bodegas_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
        ]
      }
      bodega_movimientos: {
        Row: {
          bodega_id: number
          cantidad: number
          centro_gestion_id: number | null
          contraparte: string | null
          costo_unitario: number
          created_at: string
          documento: string | null
          dte_documento_id: string | null
          empresa: string
          estado_validacion: string
          fecha: string
          id: number
          obra_nombre: string | null
          observaciones: string | null
          producto_id: number
          responsable: string | null
          tipo: string
          tipo_documento: string | null
          transferencia_id: string | null
          validado_at: string | null
          validado_por: string | null
        }
        ComputedFields: never
        Insert: {
          bodega_id: number
          cantidad: number
          centro_gestion_id?: number | null
          contraparte?: string | null
          costo_unitario?: number
          created_at?: string
          documento?: string | null
          dte_documento_id?: string | null
          empresa: string
          estado_validacion?: string
          fecha?: string
          id?: number
          obra_nombre?: string | null
          observaciones?: string | null
          producto_id: number
          responsable?: string | null
          tipo: string
          tipo_documento?: string | null
          transferencia_id?: string | null
          validado_at?: string | null
          validado_por?: string | null
        }
        Update: {
          bodega_id?: number
          cantidad?: number
          centro_gestion_id?: number | null
          contraparte?: string | null
          costo_unitario?: number
          created_at?: string
          documento?: string | null
          dte_documento_id?: string | null
          empresa?: string
          estado_validacion?: string
          fecha?: string
          id?: number
          obra_nombre?: string | null
          observaciones?: string | null
          producto_id?: number
          responsable?: string | null
          tipo?: string
          tipo_documento?: string | null
          transferencia_id?: string | null
          validado_at?: string | null
          validado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bodega_movimientos_bodega_id_fkey"
            columns: ["bodega_id"]
            isOneToOne: false
            referencedRelation: "bodega_bodegas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bodega_movimientos_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bodega_movimientos_dte_documento_id_fkey"
            columns: ["dte_documento_id"]
            isOneToOne: false
            referencedRelation: "dte_documentos_operacion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bodega_movimientos_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "bodega_productos"
            referencedColumns: ["id"]
          },
        ]
      }
      bodega_productos: {
        Row: {
          activo: boolean
          categoria: string
          codigo: string
          costo_referencia: number
          created_at: string
          empresa: string
          id: number
          nombre: string
          stock_minimo: number
          unidad: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          categoria?: string
          codigo: string
          costo_referencia?: number
          created_at?: string
          empresa: string
          id?: number
          nombre: string
          stock_minimo?: number
          unidad?: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          categoria?: string
          codigo?: string
          costo_referencia?: number
          created_at?: string
          empresa?: string
          id?: number
          nombre?: string
          stock_minimo?: number
          unidad?: string
          updated_at?: string
        }
        Relationships: []
      }
      calidad_especialidades_config: {
        Row: {
          datos: NonNullable<Json>
          empresa: string
          especialidad: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          datos?: NonNullable<Json>
          empresa: string
          especialidad: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          datos?: NonNullable<Json>
          empresa?: string
          especialidad?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      calidad_no_conformidades: {
        Row: {
          accion_correctiva: string | null
          causa_categoria: string
          causa_raiz: string | null
          clasificacion: string
          codigo: string
          correccion_inmediata: string | null
          created_at: string | null
          descripcion: string
          eficacia_verificada: boolean
          empresa: string | null
          estado: string
          fecha_cierre: string | null
          fecha_compromiso: string | null
          fecha_verificacion: string | null
          fecha_verificacion_eficacia: string | null
          id: number
          impacto: string
          metodo_causa_raiz: string
          obra_nombre: string
          observacion_verificacion: string | null
          origen: string
          partida: string
          rdi_id: number | null
          responsable: string
          trazabilidad: NonNullable<Json>
          updated_at: string | null
          verificado_por: string | null
        }
        ComputedFields: never
        Insert: {
          accion_correctiva?: string | null
          causa_categoria?: string
          causa_raiz?: string | null
          clasificacion?: string
          codigo: string
          correccion_inmediata?: string | null
          created_at?: string | null
          descripcion: string
          eficacia_verificada?: boolean
          empresa?: string | null
          estado?: string
          fecha_cierre?: string | null
          fecha_compromiso?: string | null
          fecha_verificacion?: string | null
          fecha_verificacion_eficacia?: string | null
          id?: number
          impacto?: string
          metodo_causa_raiz?: string
          obra_nombre: string
          observacion_verificacion?: string | null
          origen?: string
          partida: string
          rdi_id?: number | null
          responsable: string
          trazabilidad?: NonNullable<Json>
          updated_at?: string | null
          verificado_por?: string | null
        }
        Update: {
          accion_correctiva?: string | null
          causa_categoria?: string
          causa_raiz?: string | null
          clasificacion?: string
          codigo?: string
          correccion_inmediata?: string | null
          created_at?: string | null
          descripcion?: string
          eficacia_verificada?: boolean
          empresa?: string | null
          estado?: string
          fecha_cierre?: string | null
          fecha_compromiso?: string | null
          fecha_verificacion?: string | null
          fecha_verificacion_eficacia?: string | null
          id?: number
          impacto?: string
          metodo_causa_raiz?: string
          obra_nombre?: string
          observacion_verificacion?: string | null
          origen?: string
          partida?: string
          rdi_id?: number | null
          responsable?: string
          trazabilidad?: NonNullable<Json>
          updated_at?: string | null
          verificado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calidad_no_conformidades_rdi_id_fkey"
            columns: ["rdi_id"]
            isOneToOne: false
            referencedRelation: "calidad_rdi"
            referencedColumns: ["id"]
          },
        ]
      }
      calidad_pac: {
        Row: {
          created_at: string | null
          criterios: string
          empresa: string
          estado: string
          id: number
          obra_nombre: string
          partida: string
          procedimiento: string
          puntos_espera: string | null
          puntos_inspeccion: string | null
          responsable: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          criterios: string
          empresa: string
          estado?: string
          id?: number
          obra_nombre: string
          partida: string
          procedimiento: string
          puntos_espera?: string | null
          puntos_inspeccion?: string | null
          responsable?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          criterios?: string
          empresa?: string
          estado?: string
          id?: number
          obra_nombre?: string
          partida?: string
          procedimiento?: string
          puntos_espera?: string | null
          puntos_inspeccion?: string | null
          responsable?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      calidad_rdi: {
        Row: {
          adjuntos: NonNullable<Json>
          cantidad: number | null
          codigo: string
          created_at: string | null
          empresa: string
          estado: string
          evidencia_urls: Json | null
          fecha_inspeccion: string | null
          fecha_solicitud: string
          id: number
          inspector: string | null
          obra_nombre: string
          observaciones: string | null
          pac_id: number | null
          partida: string
          sector: string
          solicitado_por: string
          trazabilidad: NonNullable<Json>
          unidad: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          adjuntos?: NonNullable<Json>
          cantidad?: number | null
          codigo: string
          created_at?: string | null
          empresa: string
          estado?: string
          evidencia_urls?: Json | null
          fecha_inspeccion?: string | null
          fecha_solicitud?: string
          id?: number
          inspector?: string | null
          obra_nombre: string
          observaciones?: string | null
          pac_id?: number | null
          partida: string
          sector: string
          solicitado_por: string
          trazabilidad?: NonNullable<Json>
          unidad?: string | null
          updated_at?: string | null
        }
        Update: {
          adjuntos?: NonNullable<Json>
          cantidad?: number | null
          codigo?: string
          created_at?: string | null
          empresa?: string
          estado?: string
          evidencia_urls?: Json | null
          fecha_inspeccion?: string | null
          fecha_solicitud?: string
          id?: number
          inspector?: string | null
          obra_nombre?: string
          observaciones?: string | null
          pac_id?: number | null
          partida?: string
          sector?: string
          solicitado_por?: string
          trazabilidad?: NonNullable<Json>
          unidad?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calidad_rdi_pac_id_fkey"
            columns: ["pac_id"]
            isOneToOne: false
            referencedRelation: "calidad_pac"
            referencedColumns: ["id"]
          },
        ]
      }
      calidad_recepcion_controles: {
        Row: {
          created_at: string | null
          evidencia_urls: NonNullable<Json>
          fecha_revision: string | null
          id: number
          observacion: string | null
          pac_id: number | null
          punto: string
          recepcion_id: number
          resultado: string
          revisado_por: string | null
          tipo: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          evidencia_urls?: NonNullable<Json>
          fecha_revision?: string | null
          id?: number
          observacion?: string | null
          pac_id?: number | null
          punto: string
          recepcion_id: number
          resultado?: string
          revisado_por?: string | null
          tipo?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          evidencia_urls?: NonNullable<Json>
          fecha_revision?: string | null
          id?: number
          observacion?: string | null
          pac_id?: number | null
          punto?: string
          recepcion_id?: number
          resultado?: string
          revisado_por?: string | null
          tipo?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calidad_recepcion_controles_pac_id_fkey"
            columns: ["pac_id"]
            isOneToOne: false
            referencedRelation: "calidad_pac"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calidad_recepcion_controles_recepcion_id_fkey"
            columns: ["recepcion_id"]
            isOneToOne: false
            referencedRelation: "calidad_recepciones_partidas"
            referencedColumns: ["id"]
          },
        ]
      }
      calidad_recepciones_partidas: {
        Row: {
          adjuntos: NonNullable<Json>
          cantidad: number | null
          codigo: string
          created_at: string | null
          empresa: string
          entrega_por: string
          estado: string
          fecha_entrega: string
          id: number
          obra_nombre: string
          observaciones: string | null
          pac_id: number | null
          partida: string
          rdi_id: number | null
          recibe_por: string | null
          sector: string | null
          trazabilidad: NonNullable<Json>
          unidad: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          adjuntos?: NonNullable<Json>
          cantidad?: number | null
          codigo: string
          created_at?: string | null
          empresa: string
          entrega_por: string
          estado?: string
          fecha_entrega?: string
          id?: number
          obra_nombre: string
          observaciones?: string | null
          pac_id?: number | null
          partida: string
          rdi_id?: number | null
          recibe_por?: string | null
          sector?: string | null
          trazabilidad?: NonNullable<Json>
          unidad?: string | null
          updated_at?: string | null
        }
        Update: {
          adjuntos?: NonNullable<Json>
          cantidad?: number | null
          codigo?: string
          created_at?: string | null
          empresa?: string
          entrega_por?: string
          estado?: string
          fecha_entrega?: string
          id?: number
          obra_nombre?: string
          observaciones?: string | null
          pac_id?: number | null
          partida?: string
          rdi_id?: number | null
          recibe_por?: string | null
          sector?: string | null
          trazabilidad?: NonNullable<Json>
          unidad?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calidad_recepciones_partidas_pac_id_fkey"
            columns: ["pac_id"]
            isOneToOne: false
            referencedRelation: "calidad_pac"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calidad_recepciones_partidas_rdi_id_fkey"
            columns: ["rdi_id"]
            isOneToOne: false
            referencedRelation: "calidad_rdi"
            referencedColumns: ["id"]
          },
        ]
      }
      clientes_portal_eventos: {
        Row: {
          accion: string
          actor: string | null
          created_at: string
          detalle: string | null
          empresa: string
          id: number
          metadata: NonNullable<Json>
          obra_nombre: string | null
          portal_id: string | null
        }
        ComputedFields: never
        Insert: {
          accion: string
          actor?: string | null
          created_at?: string
          detalle?: string | null
          empresa: string
          id?: number
          metadata?: NonNullable<Json>
          obra_nombre?: string | null
          portal_id?: string | null
        }
        Update: {
          accion?: string
          actor?: string | null
          created_at?: string
          detalle?: string | null
          empresa?: string
          id?: number
          metadata?: NonNullable<Json>
          obra_nombre?: string | null
          portal_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clientes_portal_eventos_portal_id_fkey"
            columns: ["portal_id"]
            isOneToOne: false
            referencedRelation: "clientes_portales"
            referencedColumns: ["id"]
          },
        ]
      }
      clientes_portal_obras: {
        Row: {
          created_at: string
          empresa: string
          id: number
          obra_nombre: string
          permisos: NonNullable<Json>
          permite_comentar: boolean
          portal_id: string
          publicada: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          empresa: string
          id?: number
          obra_nombre: string
          permisos?: NonNullable<Json>
          permite_comentar?: boolean
          portal_id: string
          publicada?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          empresa?: string
          id?: number
          obra_nombre?: string
          permisos?: NonNullable<Json>
          permite_comentar?: boolean
          portal_id?: string
          publicada?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clientes_portal_obras_portal_id_fkey"
            columns: ["portal_id"]
            isOneToOne: false
            referencedRelation: "clientes_portales"
            referencedColumns: ["id"]
          },
        ]
      }
      clientes_portales: {
        Row: {
          activo: boolean
          clave_hash: string
          cliente_nombre: string
          cliente_rut: string
          contacto_cargo: string | null
          contacto_email: string
          contacto_nombre: string
          creado_por: string | null
          created_at: string
          empresa: string
          id: string
          token: string
          ultimo_acceso: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          clave_hash: string
          cliente_nombre: string
          cliente_rut: string
          contacto_cargo?: string | null
          contacto_email: string
          contacto_nombre: string
          creado_por?: string | null
          created_at?: string
          empresa: string
          id?: string
          token?: string
          ultimo_acceso?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          clave_hash?: string
          cliente_nombre?: string
          cliente_rut?: string
          contacto_cargo?: string | null
          contacto_email?: string
          contacto_nombre?: string
          creado_por?: string | null
          created_at?: string
          empresa?: string
          id?: string
          token?: string
          ultimo_acceso?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      colaboraciones_obra: {
        Row: {
          correo_contacto: string | null
          created_at: string
          empresa_colaboradora: string
          empresa_contratista: string
          estado: string
          id: number
          invitado_en: string
          invitado_por: string | null
          obra_nombre: string
          observacion: string | null
          permisos: NonNullable<Json>
          respondido_en: string | null
          respondido_por: string | null
          rut_colaboradora: string
          rut_contratista: string
        }
        ComputedFields: never
        Insert: {
          correo_contacto?: string | null
          created_at?: string
          empresa_colaboradora: string
          empresa_contratista: string
          estado?: string
          id?: number
          invitado_en?: string
          invitado_por?: string | null
          obra_nombre: string
          observacion?: string | null
          permisos?: NonNullable<Json>
          respondido_en?: string | null
          respondido_por?: string | null
          rut_colaboradora: string
          rut_contratista: string
        }
        Update: {
          correo_contacto?: string | null
          created_at?: string
          empresa_colaboradora?: string
          empresa_contratista?: string
          estado?: string
          id?: number
          invitado_en?: string
          invitado_por?: string | null
          obra_nombre?: string
          observacion?: string | null
          permisos?: NonNullable<Json>
          respondido_en?: string | null
          respondido_por?: string | null
          rut_colaboradora?: string
          rut_contratista?: string
        }
        Relationships: []
      }
      compras_conciliaciones: {
        Row: {
          alertas: NonNullable<Json>
          centro_gestion_id: number | null
          created_at: string
          diferencia_cantidad: number
          diferencia_monto: number
          empresa: string
          estado: string
          factura_id: string | null
          guia_id: string | null
          id: string
          monto_factura: number
          monto_nota_credito: number
          monto_oc: number
          monto_recepcion: number
          nota_credito_id: string | null
          numero_oc: string | null
          obra_nombre: string | null
          observaciones: string | null
          proveedor_nombre: string | null
          proveedor_rut: string | null
          revisado_at: string | null
          revisado_por: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alertas?: NonNullable<Json>
          centro_gestion_id?: number | null
          created_at?: string
          diferencia_cantidad?: number
          diferencia_monto?: number
          empresa: string
          estado?: string
          factura_id?: string | null
          guia_id?: string | null
          id?: string
          monto_factura?: number
          monto_nota_credito?: number
          monto_oc?: number
          monto_recepcion?: number
          nota_credito_id?: string | null
          numero_oc?: string | null
          obra_nombre?: string | null
          observaciones?: string | null
          proveedor_nombre?: string | null
          proveedor_rut?: string | null
          revisado_at?: string | null
          revisado_por?: string | null
          updated_at?: string
        }
        Update: {
          alertas?: NonNullable<Json>
          centro_gestion_id?: number | null
          created_at?: string
          diferencia_cantidad?: number
          diferencia_monto?: number
          empresa?: string
          estado?: string
          factura_id?: string | null
          guia_id?: string | null
          id?: string
          monto_factura?: number
          monto_nota_credito?: number
          monto_oc?: number
          monto_recepcion?: number
          nota_credito_id?: string | null
          numero_oc?: string | null
          obra_nombre?: string | null
          observaciones?: string | null
          proveedor_nombre?: string | null
          proveedor_rut?: string | null
          revisado_at?: string | null
          revisado_por?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compras_conciliaciones_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compras_conciliaciones_factura_id_fkey"
            columns: ["factura_id"]
            isOneToOne: false
            referencedRelation: "dte_documentos_operacion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compras_conciliaciones_guia_id_fkey"
            columns: ["guia_id"]
            isOneToOne: false
            referencedRelation: "dte_documentos_operacion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compras_conciliaciones_nota_credito_id_fkey"
            columns: ["nota_credito_id"]
            isOneToOne: false
            referencedRelation: "dte_documentos_operacion"
            referencedColumns: ["id"]
          },
        ]
      }
      condiciones_pago_obra: {
        Row: {
          anticipo_pct: number
          aprobador_email: string | null
          aprobador_nombre: string | null
          created_at: string
          empresa: string
          id: number
          obra_nombre: string
          revisor_email: string | null
          revisor_nombre: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anticipo_pct?: number
          aprobador_email?: string | null
          aprobador_nombre?: string | null
          created_at?: string
          empresa: string
          id?: number
          obra_nombre: string
          revisor_email?: string | null
          revisor_nombre?: string | null
          updated_at?: string
        }
        Update: {
          anticipo_pct?: number
          aprobador_email?: string | null
          aprobador_nombre?: string | null
          created_at?: string
          empresa?: string
          id?: number
          obra_nombre?: string
          revisor_email?: string | null
          revisor_nombre?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      config_correos: {
        Row: {
          correos: string
          created_at: string | null
          empresa: string
          filtro: string | null
          id: number
          tipo: string
        }
        ComputedFields: never
        Insert: {
          correos: string
          created_at?: string | null
          empresa: string
          filtro?: string | null
          id?: number
          tipo: string
        }
        Update: {
          correos?: string
          created_at?: string | null
          empresa?: string
          filtro?: string | null
          id?: number
          tipo?: string
        }
        Relationships: []
      }
      config_empresa: {
        Row: {
          administrador: string | null
          color_primario: string | null
          color_secundario: string | null
          comuna: string | null
          configuracion_completa: boolean
          correo_administrador: string | null
          correos_contextuales: NonNullable<Json>
          created_at: string | null
          direccion: string | null
          email_notificaciones: string | null
          email_notificaciones_cc: string | null
          email_sender: string | null
          empresa: string
          giro: string | null
          id: number
          logo_base64: string | null
          logo_url: string | null
          modulos_activos: string | null
          moneda: string
          notificaciones_automaticas: boolean
          pais: string
          razon_social: string | null
          rut: string | null
          submenus_activos: string | null
          telefono: string | null
          updated_at: string
          zona_horaria: string
        }
        ComputedFields: never
        Insert: {
          administrador?: string | null
          color_primario?: string | null
          color_secundario?: string | null
          comuna?: string | null
          configuracion_completa?: boolean
          correo_administrador?: string | null
          correos_contextuales?: NonNullable<Json>
          created_at?: string | null
          direccion?: string | null
          email_notificaciones?: string | null
          email_notificaciones_cc?: string | null
          email_sender?: string | null
          empresa: string
          giro?: string | null
          id?: number
          logo_base64?: string | null
          logo_url?: string | null
          modulos_activos?: string | null
          moneda?: string
          notificaciones_automaticas?: boolean
          pais?: string
          razon_social?: string | null
          rut?: string | null
          submenus_activos?: string | null
          telefono?: string | null
          updated_at?: string
          zona_horaria?: string
        }
        Update: {
          administrador?: string | null
          color_primario?: string | null
          color_secundario?: string | null
          comuna?: string | null
          configuracion_completa?: boolean
          correo_administrador?: string | null
          correos_contextuales?: NonNullable<Json>
          created_at?: string | null
          direccion?: string | null
          email_notificaciones?: string | null
          email_notificaciones_cc?: string | null
          email_sender?: string | null
          empresa?: string
          giro?: string | null
          id?: number
          logo_base64?: string | null
          logo_url?: string | null
          modulos_activos?: string | null
          moneda?: string
          notificaciones_automaticas?: boolean
          pais?: string
          razon_social?: string | null
          rut?: string | null
          submenus_activos?: string | null
          telefono?: string | null
          updated_at?: string
          zona_horaria?: string
        }
        Relationships: []
      }
      config_global_obraxis: {
        Row: {
          actualizado_por: string | null
          archivo_max_mb: number
          correo_habilitado: boolean
          correo_remitente: string
          correo_respuesta: string
          correo_soporte: string
          hora_resumen_diario: string
          ia_archivo_max_mb: number
          ia_confianza_minima: number
          ia_habilitada: boolean
          ia_modelo: string
          ia_proveedor: string
          id: number
          idioma: string
          mantenimiento_activo: boolean
          mensaje_mantenimiento: string
          modulos_empresa_nueva: string
          moneda: string
          nombre_plataforma: string
          pais: string
          retencion_auditoria_anos: number
          retencion_documentos_anos: number
          submenus_empresa_nueva: string
          updated_at: string
          url_publica: string
          zona_horaria: string
        }
        ComputedFields: never
        Insert: {
          actualizado_por?: string | null
          archivo_max_mb?: number
          correo_habilitado?: boolean
          correo_remitente?: string
          correo_respuesta?: string
          correo_soporte?: string
          hora_resumen_diario?: string
          ia_archivo_max_mb?: number
          ia_confianza_minima?: number
          ia_habilitada?: boolean
          ia_modelo?: string
          ia_proveedor?: string
          id?: number
          idioma?: string
          mantenimiento_activo?: boolean
          mensaje_mantenimiento?: string
          modulos_empresa_nueva?: string
          moneda?: string
          nombre_plataforma?: string
          pais?: string
          retencion_auditoria_anos?: number
          retencion_documentos_anos?: number
          submenus_empresa_nueva?: string
          updated_at?: string
          url_publica?: string
          zona_horaria?: string
        }
        Update: {
          actualizado_por?: string | null
          archivo_max_mb?: number
          correo_habilitado?: boolean
          correo_remitente?: string
          correo_respuesta?: string
          correo_soporte?: string
          hora_resumen_diario?: string
          ia_archivo_max_mb?: number
          ia_confianza_minima?: number
          ia_habilitada?: boolean
          ia_modelo?: string
          ia_proveedor?: string
          id?: number
          idioma?: string
          mantenimiento_activo?: boolean
          mensaje_mantenimiento?: string
          modulos_empresa_nueva?: string
          moneda?: string
          nombre_plataforma?: string
          pais?: string
          retencion_auditoria_anos?: number
          retencion_documentos_anos?: number
          submenus_empresa_nueva?: string
          updated_at?: string
          url_publica?: string
          zona_horaria?: string
        }
        Relationships: []
      }
      contactos_publicos: {
        Row: {
          cerrado_at: string | null
          contactado_at: string | null
          correo: string
          created_at: string
          empresa: string
          empresa_interesada: string | null
          estado: string
          id: number
          ip_hash: string | null
          mensaje: string
          nombre: string
          notas_internas: string | null
          origen: string
          resend_id: string | null
          responsable_auth_user_id: string | null
          responsable_nombre: string | null
          telefono: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cerrado_at?: string | null
          contactado_at?: string | null
          correo: string
          created_at?: string
          empresa?: string
          empresa_interesada?: string | null
          estado?: string
          id?: number
          ip_hash?: string | null
          mensaje: string
          nombre: string
          notas_internas?: string | null
          origen?: string
          resend_id?: string | null
          responsable_auth_user_id?: string | null
          responsable_nombre?: string | null
          telefono?: string | null
          updated_at?: string
        }
        Update: {
          cerrado_at?: string | null
          contactado_at?: string | null
          correo?: string
          created_at?: string
          empresa?: string
          empresa_interesada?: string | null
          estado?: string
          id?: number
          ip_hash?: string | null
          mensaje?: string
          nombre?: string
          notas_internas?: string | null
          origen?: string
          resend_id?: string | null
          responsable_auth_user_id?: string | null
          responsable_nombre?: string | null
          telefono?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      contratos_colaborativos: {
        Row: {
          aceptado_at: string | null
          aceptado_por: string | null
          codigo: string
          colaboracion_id: number
          creado_por: string | null
          created_at: string
          empresa_colaboradora: string
          empresa_contratista: string
          especialidad: string | null
          estado: string
          fecha_inicio: string | null
          fecha_termino: string | null
          id: string
          monto_contrato: number
          nombre: string
          obra_colaboradora_id: number | null
          obra_colaboradora_nombre: string | null
          obra_contratista_id: number
          obra_contratista_nombre: string
          permisos_compartidos: NonNullable<Json>
          rut_colaboradora: string | null
          rut_contratista: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aceptado_at?: string | null
          aceptado_por?: string | null
          codigo: string
          colaboracion_id: number
          creado_por?: string | null
          created_at?: string
          empresa_colaboradora: string
          empresa_contratista: string
          especialidad?: string | null
          estado?: string
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: string
          monto_contrato?: number
          nombre: string
          obra_colaboradora_id?: number | null
          obra_colaboradora_nombre?: string | null
          obra_contratista_id: number
          obra_contratista_nombre: string
          permisos_compartidos?: NonNullable<Json>
          rut_colaboradora?: string | null
          rut_contratista?: string | null
          updated_at?: string
        }
        Update: {
          aceptado_at?: string | null
          aceptado_por?: string | null
          codigo?: string
          colaboracion_id?: number
          creado_por?: string | null
          created_at?: string
          empresa_colaboradora?: string
          empresa_contratista?: string
          especialidad?: string | null
          estado?: string
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: string
          monto_contrato?: number
          nombre?: string
          obra_colaboradora_id?: number | null
          obra_colaboradora_nombre?: string | null
          obra_contratista_id?: number
          obra_contratista_nombre?: string
          permisos_compartidos?: NonNullable<Json>
          rut_colaboradora?: string | null
          rut_contratista?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contratos_colaborativos_colaboracion_id_fkey"
            columns: ["colaboracion_id"]
            isOneToOne: false
            referencedRelation: "colaboraciones_obra"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_colaborativos_obra_colaboradora_id_fkey"
            columns: ["obra_colaboradora_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_colaborativos_obra_colaboradora_id_fkey"
            columns: ["obra_colaboradora_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "contratos_colaborativos_obra_colaboradora_id_fkey"
            columns: ["obra_colaboradora_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "contratos_colaborativos_obra_contratista_id_fkey"
            columns: ["obra_contratista_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_colaborativos_obra_contratista_id_fkey"
            columns: ["obra_contratista_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "contratos_colaborativos_obra_contratista_id_fkey"
            columns: ["obra_contratista_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      contratos_colaborativos_eventos: {
        Row: {
          accion: string
          actor_auth_id: string | null
          actor_nombre: string | null
          contrato_id: string
          created_at: string
          detalle: string | null
          empresa: string
          estado_resultante: string | null
          id: number
        }
        ComputedFields: never
        Insert: {
          accion: string
          actor_auth_id?: string | null
          actor_nombre?: string | null
          contrato_id: string
          created_at?: string
          detalle?: string | null
          empresa: string
          estado_resultante?: string | null
          id?: number
        }
        Update: {
          accion?: string
          actor_auth_id?: string | null
          actor_nombre?: string | null
          contrato_id?: string
          created_at?: string
          detalle?: string | null
          empresa?: string
          estado_resultante?: string | null
          id?: number
        }
        Relationships: [
          {
            foreignKeyName: "contratos_colaborativos_eventos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos_colaborativos"
            referencedColumns: ["id"]
          },
        ]
      }
      contratos_colaborativos_partidas: {
        Row: {
          aceptado_at: string | null
          aceptado_por: string | null
          cantidad_contratada: number
          codigo_colaboradora: string | null
          codigo_contratista: string | null
          contrato_id: string
          creado_por: string | null
          created_at: string
          estado: string
          factor_conversion: number
          id: string
          nombre_colaboradora: string | null
          nombre_contratista: string
          observacion: string | null
          partida_colaboradora_id: number | null
          partida_contratista_id: number
          ponderacion: number
          unidad_colaboradora: string | null
          unidad_contratista: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aceptado_at?: string | null
          aceptado_por?: string | null
          cantidad_contratada?: number
          codigo_colaboradora?: string | null
          codigo_contratista?: string | null
          contrato_id: string
          creado_por?: string | null
          created_at?: string
          estado?: string
          factor_conversion?: number
          id?: string
          nombre_colaboradora?: string | null
          nombre_contratista: string
          observacion?: string | null
          partida_colaboradora_id?: number | null
          partida_contratista_id: number
          ponderacion?: number
          unidad_colaboradora?: string | null
          unidad_contratista?: string | null
          updated_at?: string
        }
        Update: {
          aceptado_at?: string | null
          aceptado_por?: string | null
          cantidad_contratada?: number
          codigo_colaboradora?: string | null
          codigo_contratista?: string | null
          contrato_id?: string
          creado_por?: string | null
          created_at?: string
          estado?: string
          factor_conversion?: number
          id?: string
          nombre_colaboradora?: string | null
          nombre_contratista?: string
          observacion?: string | null
          partida_colaboradora_id?: number | null
          partida_contratista_id?: number
          ponderacion?: number
          unidad_colaboradora?: string | null
          unidad_contratista?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contratos_colaborativos_partidas_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos_colaborativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_colaborativos_partidas_partida_colaboradora_id_fkey"
            columns: ["partida_colaboradora_id"]
            isOneToOne: false
            referencedRelation: "partidas_obra"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_colaborativos_partidas_partida_contratista_id_fkey"
            columns: ["partida_contratista_id"]
            isOneToOne: false
            referencedRelation: "partidas_obra"
            referencedColumns: ["id"]
          },
        ]
      }
      copiloto_obra_consultas: {
        Row: {
          auth_user_id: string
          created_at: string
          empresa: string
          ia_consumo_id: string | null
          id: string
          obra_nombre: string
          pregunta: string
          respuesta: NonNullable<Json>
          usuario: string | null
        }
        ComputedFields: never
        Insert: {
          auth_user_id: string
          created_at?: string
          empresa: string
          ia_consumo_id?: string | null
          id?: string
          obra_nombre: string
          pregunta: string
          respuesta?: NonNullable<Json>
          usuario?: string | null
        }
        Update: {
          auth_user_id?: string
          created_at?: string
          empresa?: string
          ia_consumo_id?: string | null
          id?: string
          obra_nombre?: string
          pregunta?: string
          respuesta?: NonNullable<Json>
          usuario?: string | null
        }
        Relationships: []
      }
      correo_conversaciones: {
        Row: {
          asunto: string
          buzon: string
          contacto_id: number | null
          created_at: string
          empresa: string
          estado: string
          id: string
          no_leidos: number
          notas_internas: string | null
          participante_correo: string
          participante_nombre: string | null
          responsable_auth_user_id: string | null
          responsable_nombre: string | null
          ultimo_mensaje_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asunto?: string
          buzon?: string
          contacto_id?: number | null
          created_at?: string
          empresa?: string
          estado?: string
          id?: string
          no_leidos?: number
          notas_internas?: string | null
          participante_correo: string
          participante_nombre?: string | null
          responsable_auth_user_id?: string | null
          responsable_nombre?: string | null
          ultimo_mensaje_at?: string
          updated_at?: string
        }
        Update: {
          asunto?: string
          buzon?: string
          contacto_id?: number | null
          created_at?: string
          empresa?: string
          estado?: string
          id?: string
          no_leidos?: number
          notas_internas?: string | null
          participante_correo?: string
          participante_nombre?: string | null
          responsable_auth_user_id?: string | null
          responsable_nombre?: string | null
          ultimo_mensaje_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "correo_conversaciones_contacto_id_fkey"
            columns: ["contacto_id"]
            isOneToOne: false
            referencedRelation: "contactos_publicos"
            referencedColumns: ["id"]
          },
        ]
      }
      correo_mensajes: {
        Row: {
          actor_auth_user_id: string | null
          actor_nombre: string | null
          adjuntos: NonNullable<Json>
          asunto: string
          cc: NonNullable<Json>
          conversacion_id: string
          created_at: string
          cuerpo_html: string | null
          cuerpo_texto: string | null
          destinatarios: NonNullable<Json>
          direccion: string
          enviado_at: string | null
          error_detalle: string | null
          estado: string
          id: string
          in_reply_to: string | null
          message_id: string | null
          recibido_at: string | null
          remitente_correo: string
          remitente_nombre: string | null
          resend_email_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_auth_user_id?: string | null
          actor_nombre?: string | null
          adjuntos?: NonNullable<Json>
          asunto?: string
          cc?: NonNullable<Json>
          conversacion_id: string
          created_at?: string
          cuerpo_html?: string | null
          cuerpo_texto?: string | null
          destinatarios?: NonNullable<Json>
          direccion: string
          enviado_at?: string | null
          error_detalle?: string | null
          estado?: string
          id?: string
          in_reply_to?: string | null
          message_id?: string | null
          recibido_at?: string | null
          remitente_correo: string
          remitente_nombre?: string | null
          resend_email_id?: string | null
        }
        Update: {
          actor_auth_user_id?: string | null
          actor_nombre?: string | null
          adjuntos?: NonNullable<Json>
          asunto?: string
          cc?: NonNullable<Json>
          conversacion_id?: string
          created_at?: string
          cuerpo_html?: string | null
          cuerpo_texto?: string | null
          destinatarios?: NonNullable<Json>
          direccion?: string
          enviado_at?: string | null
          error_detalle?: string | null
          estado?: string
          id?: string
          in_reply_to?: string | null
          message_id?: string | null
          recibido_at?: string | null
          remitente_correo?: string
          remitente_nombre?: string | null
          resend_email_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "correo_mensajes_conversacion_id_fkey"
            columns: ["conversacion_id"]
            isOneToOne: false
            referencedRelation: "correo_conversaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      correo_sistema_intentos: {
        Row: {
          actor_id: string | null
          canal: string
          created_at: string
          exitoso: boolean
          id: number
          ip_hash: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          canal: string
          created_at?: string
          exitoso?: boolean
          id?: never
          ip_hash: string
        }
        Update: {
          actor_id?: string | null
          canal?: string
          created_at?: string
          exitoso?: boolean
          id?: never
          ip_hash?: string
        }
        Relationships: []
      }
      costos_control_historial: {
        Row: {
          anterior: Json | null
          empresa: string
          fecha: string
          id: number
          nuevo: Json | null
          tabla: string
          usuario: string | null
        }
        ComputedFields: never
        Insert: {
          anterior?: Json | null
          empresa: string
          fecha?: string
          id?: never
          nuevo?: Json | null
          tabla: string
          usuario?: string | null
        }
        Update: {
          anterior?: Json | null
          empresa?: string
          fecha?: string
          id?: never
          nuevo?: Json | null
          tabla?: string
          usuario?: string | null
        }
        Relationships: []
      }
      costos_reales_obra: {
        Row: {
          asociar_factura: boolean | null
          created_at: string | null
          empresa: string | null
          estado_costo: string
          fecha_costo: string | null
          id: number
          importacion_clave: string | null
          importacion_datos: Json | null
          imputaciones: Json | null
          monto: number
          monto_iva: number | null
          monto_total: number | null
          nombre: string
          num_factura: string | null
          num_oc: string | null
          obra_nombre: string
          origen: string | null
          origen_id: number | null
          proveedor_nombre: string | null
          proveedor_rut: string | null
          tipo_costo: string | null
        }
        ComputedFields: never
        Insert: {
          asociar_factura?: boolean | null
          created_at?: string | null
          empresa?: string | null
          estado_costo?: string
          fecha_costo?: string | null
          id?: number
          importacion_clave?: string | null
          importacion_datos?: Json | null
          imputaciones?: Json | null
          monto?: number
          monto_iva?: number | null
          monto_total?: number | null
          nombre: string
          num_factura?: string | null
          num_oc?: string | null
          obra_nombre: string
          origen?: string | null
          origen_id?: number | null
          proveedor_nombre?: string | null
          proveedor_rut?: string | null
          tipo_costo?: string | null
        }
        Update: {
          asociar_factura?: boolean | null
          created_at?: string | null
          empresa?: string | null
          estado_costo?: string
          fecha_costo?: string | null
          id?: number
          importacion_clave?: string | null
          importacion_datos?: Json | null
          imputaciones?: Json | null
          monto?: number
          monto_iva?: number | null
          monto_total?: number | null
          nombre?: string
          num_factura?: string | null
          num_oc?: string | null
          obra_nombre?: string
          origen?: string | null
          origen_id?: number | null
          proveedor_nombre?: string | null
          proveedor_rut?: string | null
          tipo_costo?: string | null
        }
        Relationships: []
      }
      dte_configuracion: {
        Row: {
          ambiente: string
          certificado_estado: string
          codigo_actividad: string | null
          comuna: string | null
          creado_por: string | null
          created_at: string
          direccion: string | null
          email_intercambio: string | null
          empresa: string
          giro: string | null
          habilitado: boolean
          modalidad: string
          proveedor_dte: string | null
          razon_social: string | null
          resolucion_fecha: string | null
          resolucion_numero: string | null
          rut_emisor: string | null
          ultima_sincronizacion: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ambiente?: string
          certificado_estado?: string
          codigo_actividad?: string | null
          comuna?: string | null
          creado_por?: string | null
          created_at?: string
          direccion?: string | null
          email_intercambio?: string | null
          empresa: string
          giro?: string | null
          habilitado?: boolean
          modalidad?: string
          proveedor_dte?: string | null
          razon_social?: string | null
          resolucion_fecha?: string | null
          resolucion_numero?: string | null
          rut_emisor?: string | null
          ultima_sincronizacion?: string | null
          updated_at?: string
        }
        Update: {
          ambiente?: string
          certificado_estado?: string
          codigo_actividad?: string | null
          comuna?: string | null
          creado_por?: string | null
          created_at?: string
          direccion?: string | null
          email_intercambio?: string | null
          empresa?: string
          giro?: string | null
          habilitado?: boolean
          modalidad?: string
          proveedor_dte?: string | null
          razon_social?: string | null
          resolucion_fecha?: string | null
          resolucion_numero?: string | null
          rut_emisor?: string | null
          ultima_sincronizacion?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      dte_documento_items: {
        Row: {
          cantidad: number
          codigo: string | null
          descripcion: string
          descuento: number
          documento_id: string
          exento: boolean
          id: number
          linea: number
          precio_unitario: number
          total_linea: number
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad?: number
          codigo?: string | null
          descripcion: string
          descuento?: number
          documento_id: string
          exento?: boolean
          id?: number
          linea: number
          precio_unitario?: number
          total_linea?: number
          unidad?: string | null
        }
        Update: {
          cantidad?: number
          codigo?: string | null
          descripcion?: string
          descuento?: number
          documento_id?: string
          exento?: boolean
          id?: number
          linea?: number
          precio_unitario?: number
          total_linea?: number
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dte_documento_items_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "dte_documentos_operacion"
            referencedColumns: ["id"]
          },
        ]
      }
      dte_documento_referencias: {
        Row: {
          codigo_referencia: string | null
          documento_id: string
          fecha: string | null
          folio: string
          id: number
          razon: string | null
          tipo_documento: number
        }
        ComputedFields: never
        Insert: {
          codigo_referencia?: string | null
          documento_id: string
          fecha?: string | null
          folio: string
          id?: number
          razon?: string | null
          tipo_documento: number
        }
        Update: {
          codigo_referencia?: string | null
          documento_id?: string
          fecha?: string | null
          folio?: string
          id?: number
          razon?: string | null
          tipo_documento?: number
        }
        Relationships: [
          {
            foreignKeyName: "dte_documento_referencias_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "dte_documentos_operacion"
            referencedColumns: ["id"]
          },
        ]
      }
      dte_documentos_operacion: {
        Row: {
          aprobado_por: string | null
          centro_gestion_id: number | null
          comuna_contraparte: string | null
          creado_por: string | null
          created_at: string
          direccion: string
          direccion_contraparte: string | null
          documento_origen: string | null
          email_contraparte: string | null
          empresa: string
          estado: string
          estado_comercial: string
          estado_pago: string
          estado_pago_id: number | null
          estado_sii: string
          fecha_emision: string
          fecha_recepcion: string | null
          fecha_vencimiento: string | null
          folio: number | null
          giro_contraparte: string | null
          id: string
          monto_exento: number
          monto_iva: number
          monto_neto: number
          monto_total: number
          obra_nombre: string | null
          observaciones: string | null
          pdf_url: string | null
          razon_social_contraparte: string
          revisado_por: string | null
          rut_contraparte: string
          tasa_iva: number
          tipo_dte: number
          tipo_nombre: string
          track_id: string | null
          updated_at: string
          xml_url: string | null
        }
        ComputedFields: never
        Insert: {
          aprobado_por?: string | null
          centro_gestion_id?: number | null
          comuna_contraparte?: string | null
          creado_por?: string | null
          created_at?: string
          direccion: string
          direccion_contraparte?: string | null
          documento_origen?: string | null
          email_contraparte?: string | null
          empresa: string
          estado?: string
          estado_comercial?: string
          estado_pago?: string
          estado_pago_id?: number | null
          estado_sii?: string
          fecha_emision?: string
          fecha_recepcion?: string | null
          fecha_vencimiento?: string | null
          folio?: number | null
          giro_contraparte?: string | null
          id?: string
          monto_exento?: number
          monto_iva?: number
          monto_neto?: number
          monto_total?: number
          obra_nombre?: string | null
          observaciones?: string | null
          pdf_url?: string | null
          razon_social_contraparte: string
          revisado_por?: string | null
          rut_contraparte: string
          tasa_iva?: number
          tipo_dte: number
          tipo_nombre: string
          track_id?: string | null
          updated_at?: string
          xml_url?: string | null
        }
        Update: {
          aprobado_por?: string | null
          centro_gestion_id?: number | null
          comuna_contraparte?: string | null
          creado_por?: string | null
          created_at?: string
          direccion?: string
          direccion_contraparte?: string | null
          documento_origen?: string | null
          email_contraparte?: string | null
          empresa?: string
          estado?: string
          estado_comercial?: string
          estado_pago?: string
          estado_pago_id?: number | null
          estado_sii?: string
          fecha_emision?: string
          fecha_recepcion?: string | null
          fecha_vencimiento?: string | null
          folio?: number | null
          giro_contraparte?: string | null
          id?: string
          monto_exento?: number
          monto_iva?: number
          monto_neto?: number
          monto_total?: number
          obra_nombre?: string | null
          observaciones?: string | null
          pdf_url?: string | null
          razon_social_contraparte?: string
          revisado_por?: string | null
          rut_contraparte?: string
          tasa_iva?: number
          tipo_dte?: number
          tipo_nombre?: string
          track_id?: string | null
          updated_at?: string
          xml_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dte_documentos_operacion_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dte_documentos_operacion_estado_pago_id_fkey"
            columns: ["estado_pago_id"]
            isOneToOne: false
            referencedRelation: "estados_pago_obra"
            referencedColumns: ["id"]
          },
        ]
      }
      dte_eventos: {
        Row: {
          accion: string
          actor: string | null
          created_at: string
          detalle: string | null
          documento_id: string
          empresa: string
          estado_destino: string | null
          estado_origen: string | null
          id: number
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          accion: string
          actor?: string | null
          created_at?: string
          detalle?: string | null
          documento_id: string
          empresa: string
          estado_destino?: string | null
          estado_origen?: string | null
          id?: number
          metadata?: NonNullable<Json>
        }
        Update: {
          accion?: string
          actor?: string | null
          created_at?: string
          detalle?: string | null
          documento_id?: string
          empresa?: string
          estado_destino?: string | null
          estado_origen?: string | null
          id?: number
          metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "dte_eventos_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "dte_documentos_operacion"
            referencedColumns: ["id"]
          },
        ]
      }
      dte_folios: {
        Row: {
          ambiente: string
          archivo_nombre: string | null
          created_at: string
          desde: number
          empresa: string
          estado: string
          fecha_autorizacion: string | null
          hasta: number
          id: number
          siguiente: number
          tipo_dte: number
        }
        ComputedFields: never
        Insert: {
          ambiente?: string
          archivo_nombre?: string | null
          created_at?: string
          desde: number
          empresa: string
          estado?: string
          fecha_autorizacion?: string | null
          hasta: number
          id?: number
          siguiente: number
          tipo_dte: number
        }
        Update: {
          ambiente?: string
          archivo_nombre?: string | null
          created_at?: string
          desde?: number
          empresa?: string
          estado?: string
          fecha_autorizacion?: string | null
          hasta?: number
          id?: number
          siguiente?: number
          tipo_dte?: number
        }
        Relationships: []
      }
      enex_assignment_audit: {
        Row: {
          actor: string
          empresa: string
          happened_at: string
          id: string
          movement_id: string
          new_assignment: NonNullable<Json>
          previous_assignment: Json | null
        }
        ComputedFields: never
        Insert: {
          actor?: string
          empresa: string
          happened_at?: string
          id?: string
          movement_id: string
          new_assignment: NonNullable<Json>
          previous_assignment?: Json | null
        }
        Update: {
          actor?: string
          empresa?: string
          happened_at?: string
          id?: string
          movement_id?: string
          new_assignment?: NonNullable<Json>
          previous_assignment?: Json | null
        }
        Relationships: []
      }
      enex_assignments: {
        Row: {
          actor: string
          centro_gestion_id: number | null
          empresa: string
          movement_id: string
          note: string
          obra_id: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor?: string
          centro_gestion_id?: number | null
          empresa: string
          movement_id: string
          note?: string
          obra_id?: number | null
          updated_at?: string
        }
        Update: {
          actor?: string
          centro_gestion_id?: number | null
          empresa?: string
          movement_id?: string
          note?: string
          obra_id?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enex_assignments_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enex_assignments_empresa_movement_id_fkey"
            columns: ["empresa", "movement_id"]
            isOneToOne: false
            referencedRelation: "enex_movements"
            referencedColumns: ["empresa", "id"]
          },
          {
            foreignKeyName: "enex_assignments_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enex_assignments_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "enex_assignments_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      enex_automation_runs: {
        Row: {
          completed_at: string | null
          empresa: string
          error: string | null
          evidence: NonNullable<Json>
          id: string
          new_ids: string[]
          payload: NonNullable<Json>
          provider_id: string | null
          repeated: number
          requested_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          empresa?: string
          error?: string | null
          evidence: NonNullable<Json>
          id: string
          new_ids?: string[]
          payload: NonNullable<Json>
          provider_id?: string | null
          repeated?: number
          requested_at?: string
          status: string
        }
        Update: {
          completed_at?: string | null
          empresa?: string
          error?: string | null
          evidence?: NonNullable<Json>
          id?: string
          new_ids?: string[]
          payload?: NonNullable<Json>
          provider_id?: string | null
          repeated?: number
          requested_at?: string
          status?: string
        }
        Relationships: []
      }
      enex_email_alerts: {
        Row: {
          confirmed_at: string | null
          empresa: string
          id: string
          movement_id: string | null
          parsed: Json | null
          reason: string | null
          received_at: string
          resend_email_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          confirmed_at?: string | null
          empresa?: string
          id?: string
          movement_id?: string | null
          parsed?: Json | null
          reason?: string | null
          received_at?: string
          resend_email_id: string
          status: string
        }
        Update: {
          confirmed_at?: string | null
          empresa?: string
          id?: string
          movement_id?: string | null
          parsed?: Json | null
          reason?: string | null
          received_at?: string
          resend_email_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "enex_email_alerts_empresa_movement_id_fkey"
            columns: ["empresa", "movement_id"]
            isOneToOne: false
            referencedRelation: "enex_movements"
            referencedColumns: ["empresa", "id"]
          },
        ]
      }
      enex_import_receipts: {
        Row: {
          actor: string
          created_at: string
          empresa: string
          id: string
          import_source: string
          inserted: number
          received: number
          repeated: number
        }
        ComputedFields: never
        Insert: {
          actor?: string
          created_at?: string
          empresa: string
          id?: string
          import_source?: string
          inserted: number
          received: number
          repeated: number
        }
        Update: {
          actor?: string
          created_at?: string
          empresa?: string
          id?: string
          import_source?: string
          inserted?: number
          received?: number
          repeated?: number
        }
        Relationships: []
      }
      enex_invoice_drafts: {
        Row: {
          created_at: string
          created_by: string
          document: string
          emitted_at: string | null
          empresa: string
          id: string
          invoice: NonNullable<Json>
          issuer_rut: string
          portal: string
          revision: number
          source_path: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          document: string
          emitted_at?: string | null
          empresa: string
          id: string
          invoice: NonNullable<Json>
          issuer_rut: string
          portal: string
          revision?: number
          source_path: string
          updated_at?: string
          updated_by?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          document?: string
          emitted_at?: string | null
          empresa?: string
          id?: string
          invoice?: NonNullable<Json>
          issuer_rut?: string
          portal?: string
          revision?: number
          source_path?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      enex_invoice_guides: {
        Row: {
          document: string
          empresa: string
          invoice_id: string
          portal: string
        }
        ComputedFields: never
        Insert: {
          document: string
          empresa: string
          invoice_id: string
          portal: string
        }
        Update: {
          document?: string
          empresa?: string
          invoice_id?: string
          portal?: string
        }
        Relationships: [
          {
            foreignKeyName: "enex_invoice_guides_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "enex_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      enex_invoice_rules: {
        Row: {
          actor: string
          empresa: string
          machinery_threshold_milli: number
          revision: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor?: string
          empresa: string
          machinery_threshold_milli?: number
          revision?: number
          updated_at?: string
        }
        Update: {
          actor?: string
          empresa?: string
          machinery_threshold_milli?: number
          revision?: number
          updated_at?: string
        }
        Relationships: []
      }
      enex_invoice_rules_audit: {
        Row: {
          actor: string
          empresa: string
          happened_at: string
          id: string
          machinery_threshold_milli: number
          previous_threshold_milli: number | null
          revision: number
        }
        ComputedFields: never
        Insert: {
          actor?: string
          empresa: string
          happened_at?: string
          id?: string
          machinery_threshold_milli: number
          previous_threshold_milli?: number | null
          revision: number
        }
        Update: {
          actor?: string
          empresa?: string
          happened_at?: string
          id?: string
          machinery_threshold_milli?: number
          previous_threshold_milli?: number | null
          revision?: number
        }
        Relationships: [
          {
            foreignKeyName: "enex_invoice_rules_audit_empresa_fkey"
            columns: ["empresa"]
            isOneToOne: false
            referencedRelation: "enex_invoice_rules"
            referencedColumns: ["empresa"]
          },
        ]
      }
      enex_invoices: {
        Row: {
          actor: string
          document: string
          empresa: string
          id: string
          invoice: NonNullable<Json>
          issued_at: string
          issuer_rut: string
          portal: string
          reconciliation: NonNullable<Json>
          source_path: string
        }
        ComputedFields: never
        Insert: {
          actor?: string
          document: string
          empresa: string
          id: string
          invoice: NonNullable<Json>
          issued_at?: string
          issuer_rut: string
          portal: string
          reconciliation: NonNullable<Json>
          source_path: string
        }
        Update: {
          actor?: string
          document?: string
          empresa?: string
          id?: string
          invoice?: NonNullable<Json>
          issued_at?: string
          issuer_rut?: string
          portal?: string
          reconciliation?: NonNullable<Json>
          source_path?: string
        }
        Relationships: []
      }
      enex_movements: {
        Row: {
          actor: string
          amount_signed: number
          currency: string | null
          document: string | null
          empresa: string
          id: string
          import_source: string
          ingested_at: string
          kind: string
          liters_milli: number
          occurred_local: string
          portal: string
          source_timezone: string | null
          station: string | null
          station_commune: string | null
          tax_breakdown: Json | null
          vehicle: string
        }
        ComputedFields: never
        Insert: {
          actor?: string
          amount_signed: number
          currency?: string | null
          document?: string | null
          empresa: string
          id?: string
          import_source?: string
          ingested_at?: string
          kind: string
          liters_milli: number
          occurred_local: string
          portal: string
          source_timezone?: string | null
          station?: string | null
          station_commune?: string | null
          tax_breakdown?: Json | null
          vehicle: string
        }
        Update: {
          actor?: string
          amount_signed?: number
          currency?: string | null
          document?: string | null
          empresa?: string
          id?: string
          import_source?: string
          ingested_at?: string
          kind?: string
          liters_milli?: number
          occurred_local?: string
          portal?: string
          source_timezone?: string | null
          station?: string | null
          station_commune?: string | null
          tax_breakdown?: Json | null
          vehicle?: string
        }
        Relationships: [
          {
            foreignKeyName: "enex_movements_empresa_fkey"
            columns: ["empresa"]
            isOneToOne: false
            referencedRelation: "config_empresa"
            referencedColumns: ["empresa"]
          },
        ]
      }
      enex_owners: {
        Row: {
          empresa: string
          owner_id: string
          portal: string
          vehicle: string
        }
        ComputedFields: never
        Insert: {
          empresa: string
          owner_id: string
          portal: string
          vehicle: string
        }
        Update: {
          empresa?: string
          owner_id?: string
          portal?: string
          vehicle?: string
        }
        Relationships: []
      }
      equipo_documentos_qr: {
        Row: {
          created_at: string
          created_by: string
          deleted_at: string | null
          equipo_id: number
          fecha_vencimiento: string | null
          id: string
          nombre: string
          publico_qr: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          equipo_id: number
          fecha_vencimiento?: string | null
          id?: string
          nombre: string
          publico_qr?: boolean
        }
        Update: {
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          equipo_id?: number
          fecha_vencimiento?: string | null
          id?: string
          nombre?: string
          publico_qr?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "equipo_documentos_qr_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "inventario_maquinaria"
            referencedColumns: ["id"]
          },
        ]
      }
      estados_pago_obra: {
        Row: {
          anticipo_descontado: number
          aprobador_email: string | null
          aprobador_nombre: string | null
          clave_aprobacion_hash: string | null
          clave_revision_hash: string | null
          created_at: string
          empresa: string
          estado: string
          factura_actualizada_en: string | null
          factura_archivo_base64: string | null
          factura_archivo_nombre: string | null
          factura_documento_id: number | null
          factura_estado: string
          factura_fecha: string | null
          factura_fecha_envio: string | null
          factura_fecha_pago: string | null
          factura_monto: number | null
          factura_numero: string | null
          factura_observaciones: string | null
          fecha_corte: string
          fecha_tipo_cambio: string | null
          fuente_tipo_cambio: string | null
          id: number
          items: NonNullable<Json>
          iva_monto: number
          iva_pct: number
          moneda_contrato: string
          monto_bruto: number
          monto_bruto_moneda_origen: number | null
          monto_neto: number
          monto_neto_moneda_origen: number | null
          monto_total: number
          numero: number
          obra_nombre: string
          observacion_aprobacion: string | null
          observacion_revision: string | null
          observaciones: string | null
          preparado_por: string | null
          retencion_monto: number
          retencion_pct: number
          revisor_email: string | null
          revisor_nombre: string | null
          tipo_cambio_clp: number
          token_aprobacion: string | null
          token_revision: string | null
          trazabilidad: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          anticipo_descontado?: number
          aprobador_email?: string | null
          aprobador_nombre?: string | null
          clave_aprobacion_hash?: string | null
          clave_revision_hash?: string | null
          created_at?: string
          empresa: string
          estado?: string
          factura_actualizada_en?: string | null
          factura_archivo_base64?: string | null
          factura_archivo_nombre?: string | null
          factura_documento_id?: number | null
          factura_estado?: string
          factura_fecha?: string | null
          factura_fecha_envio?: string | null
          factura_fecha_pago?: string | null
          factura_monto?: number | null
          factura_numero?: string | null
          factura_observaciones?: string | null
          fecha_corte: string
          fecha_tipo_cambio?: string | null
          fuente_tipo_cambio?: string | null
          id?: number
          items?: NonNullable<Json>
          iva_monto?: number
          iva_pct?: number
          moneda_contrato?: string
          monto_bruto?: number
          monto_bruto_moneda_origen?: number | null
          monto_neto?: number
          monto_neto_moneda_origen?: number | null
          monto_total?: number
          numero: number
          obra_nombre: string
          observacion_aprobacion?: string | null
          observacion_revision?: string | null
          observaciones?: string | null
          preparado_por?: string | null
          retencion_monto?: number
          retencion_pct?: number
          revisor_email?: string | null
          revisor_nombre?: string | null
          tipo_cambio_clp?: number
          token_aprobacion?: string | null
          token_revision?: string | null
          trazabilidad?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          anticipo_descontado?: number
          aprobador_email?: string | null
          aprobador_nombre?: string | null
          clave_aprobacion_hash?: string | null
          clave_revision_hash?: string | null
          created_at?: string
          empresa?: string
          estado?: string
          factura_actualizada_en?: string | null
          factura_archivo_base64?: string | null
          factura_archivo_nombre?: string | null
          factura_documento_id?: number | null
          factura_estado?: string
          factura_fecha?: string | null
          factura_fecha_envio?: string | null
          factura_fecha_pago?: string | null
          factura_monto?: number | null
          factura_numero?: string | null
          factura_observaciones?: string | null
          fecha_corte?: string
          fecha_tipo_cambio?: string | null
          fuente_tipo_cambio?: string | null
          id?: number
          items?: NonNullable<Json>
          iva_monto?: number
          iva_pct?: number
          moneda_contrato?: string
          monto_bruto?: number
          monto_bruto_moneda_origen?: number | null
          monto_neto?: number
          monto_neto_moneda_origen?: number | null
          monto_total?: number
          numero?: number
          obra_nombre?: string
          observacion_aprobacion?: string | null
          observacion_revision?: string | null
          observaciones?: string | null
          preparado_por?: string | null
          retencion_monto?: number
          retencion_pct?: number
          revisor_email?: string | null
          revisor_nombre?: string | null
          tipo_cambio_clp?: number
          token_aprobacion?: string | null
          token_revision?: string | null
          trazabilidad?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "estados_pago_obra_factura_documento_id_fkey"
            columns: ["factura_documento_id"]
            isOneToOne: false
            referencedRelation: "facturacion_documentos"
            referencedColumns: ["id"]
          },
        ]
      }
      facturacion_centros_gestion: {
        Row: {
          activo: boolean
          codigo: string
          created_at: string | null
          descripcion: string | null
          empresa: string
          id: number
          nombre: string
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          created_at?: string | null
          descripcion?: string | null
          empresa: string
          id?: number
          nombre: string
          tipo?: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          codigo?: string
          created_at?: string | null
          descripcion?: string | null
          empresa?: string
          id?: number
          nombre?: string
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      facturacion_config: {
        Row: {
          actividades_economicas: Json | null
          certificado_digital_base64: string | null
          certificado_nombre: string | null
          comuna: string | null
          created_at: string | null
          direccion: string | null
          empresa: string
          facturacion_habilitada: boolean
          giro: string | null
          id: number
          modo_sii: string | null
          proveedor_integracion: string | null
          razon_social: string | null
          rechazo_sin_oc: boolean | null
          rut_empresa: string | null
          ultima_sincronizacion: string | null
        }
        ComputedFields: never
        Insert: {
          actividades_economicas?: Json | null
          certificado_digital_base64?: string | null
          certificado_nombre?: string | null
          comuna?: string | null
          created_at?: string | null
          direccion?: string | null
          empresa: string
          facturacion_habilitada?: boolean
          giro?: string | null
          id?: number
          modo_sii?: string | null
          proveedor_integracion?: string | null
          razon_social?: string | null
          rechazo_sin_oc?: boolean | null
          rut_empresa?: string | null
          ultima_sincronizacion?: string | null
        }
        Update: {
          actividades_economicas?: Json | null
          certificado_digital_base64?: string | null
          certificado_nombre?: string | null
          comuna?: string | null
          created_at?: string | null
          direccion?: string | null
          empresa?: string
          facturacion_habilitada?: boolean
          giro?: string | null
          id?: number
          modo_sii?: string | null
          proveedor_integracion?: string | null
          razon_social?: string | null
          rechazo_sin_oc?: boolean | null
          rut_empresa?: string | null
          ultima_sincronizacion?: string | null
        }
        Relationships: []
      }
      facturacion_documentos: {
        Row: {
          centro_gestion_id: number | null
          created_at: string | null
          detalles: Json | null
          direccion_flujo: string | null
          empresa: string
          estado_acuse: string | null
          estado_pago: string
          estado_pago_id: number | null
          estado_sii: string | null
          fecha_emision: string | null
          fecha_recepcion: string | null
          fecha_vencimiento: string | null
          folio: number
          id: number
          monto_iva: number | null
          monto_neto: number | null
          monto_total: number | null
          motivo_reclamo: string | null
          nombre_emisor: string | null
          nombre_receptor: string
          obra_nombre: string | null
          origen: string
          referencia_folio: number | null
          referencia_oc_id: number | null
          referencia_tipo: number | null
          rut_emisor: string | null
          rut_receptor: string
          seccion_id: number | null
          tipo_dte: number
          track_id: string | null
          updated_at: string
          xml_content: string | null
        }
        ComputedFields: never
        Insert: {
          centro_gestion_id?: number | null
          created_at?: string | null
          detalles?: Json | null
          direccion_flujo?: string | null
          empresa: string
          estado_acuse?: string | null
          estado_pago?: string
          estado_pago_id?: number | null
          estado_sii?: string | null
          fecha_emision?: string | null
          fecha_recepcion?: string | null
          fecha_vencimiento?: string | null
          folio: number
          id?: number
          monto_iva?: number | null
          monto_neto?: number | null
          monto_total?: number | null
          motivo_reclamo?: string | null
          nombre_emisor?: string | null
          nombre_receptor: string
          obra_nombre?: string | null
          origen?: string
          referencia_folio?: number | null
          referencia_oc_id?: number | null
          referencia_tipo?: number | null
          rut_emisor?: string | null
          rut_receptor: string
          seccion_id?: number | null
          tipo_dte: number
          track_id?: string | null
          updated_at?: string
          xml_content?: string | null
        }
        Update: {
          centro_gestion_id?: number | null
          created_at?: string | null
          detalles?: Json | null
          direccion_flujo?: string | null
          empresa?: string
          estado_acuse?: string | null
          estado_pago?: string
          estado_pago_id?: number | null
          estado_sii?: string | null
          fecha_emision?: string | null
          fecha_recepcion?: string | null
          fecha_vencimiento?: string | null
          folio?: number
          id?: number
          monto_iva?: number | null
          monto_neto?: number | null
          monto_total?: number | null
          motivo_reclamo?: string | null
          nombre_emisor?: string | null
          nombre_receptor?: string
          obra_nombre?: string | null
          origen?: string
          referencia_folio?: number | null
          referencia_oc_id?: number | null
          referencia_tipo?: number | null
          rut_emisor?: string | null
          rut_receptor?: string
          seccion_id?: number | null
          tipo_dte?: number
          track_id?: string | null
          updated_at?: string
          xml_content?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "facturacion_documentos_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturacion_documentos_estado_pago_id_fkey"
            columns: ["estado_pago_id"]
            isOneToOne: false
            referencedRelation: "estados_pago_obra"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturacion_documentos_referencia_oc_id_fkey"
            columns: ["referencia_oc_id"]
            isOneToOne: false
            referencedRelation: "facturacion_ordenes_compra"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturacion_documentos_seccion_id_fkey"
            columns: ["seccion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_secciones"
            referencedColumns: ["id"]
          },
        ]
      }
      facturacion_folios: {
        Row: {
          actual: number
          caf_xml: string | null
          created_at: string | null
          desde: number
          empresa: string
          fecha_autorizacion: string | null
          hasta: number
          id: number
          tipo_dte: number
        }
        ComputedFields: never
        Insert: {
          actual: number
          caf_xml?: string | null
          created_at?: string | null
          desde: number
          empresa: string
          fecha_autorizacion?: string | null
          hasta: number
          id?: number
          tipo_dte: number
        }
        Update: {
          actual?: number
          caf_xml?: string | null
          created_at?: string | null
          desde?: number
          empresa?: string
          fecha_autorizacion?: string | null
          hasta?: number
          id?: number
          tipo_dte?: number
        }
        Relationships: []
      }
      facturacion_ordenes_compra: {
        Row: {
          centro_gestion_id: number | null
          created_at: string | null
          detalles: Json | null
          empresa: string
          estado: string | null
          fecha: string | null
          id: number
          monto_iva: number | null
          monto_neto: number | null
          monto_total: number | null
          numero: number
          proveedor_nombre: string
          proveedor_rut: string
          seccion_id: number | null
        }
        ComputedFields: never
        Insert: {
          centro_gestion_id?: number | null
          created_at?: string | null
          detalles?: Json | null
          empresa: string
          estado?: string | null
          fecha?: string | null
          id?: number
          monto_iva?: number | null
          monto_neto?: number | null
          monto_total?: number | null
          numero: number
          proveedor_nombre: string
          proveedor_rut: string
          seccion_id?: number | null
        }
        Update: {
          centro_gestion_id?: number | null
          created_at?: string | null
          detalles?: Json | null
          empresa?: string
          estado?: string | null
          fecha?: string | null
          id?: number
          monto_iva?: number | null
          monto_neto?: number | null
          monto_total?: number | null
          numero?: number
          proveedor_nombre?: string
          proveedor_rut?: string
          seccion_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "facturacion_ordenes_compra_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facturacion_ordenes_compra_seccion_id_fkey"
            columns: ["seccion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_secciones"
            referencedColumns: ["id"]
          },
        ]
      }
      facturacion_proveedores: {
        Row: {
          comuna: string | null
          created_at: string | null
          direccion: string | null
          email_dte: string | null
          empresa: string
          giro: string | null
          id: number
          plazo_pago: number | null
          razon_social: string
          rut: string
        }
        ComputedFields: never
        Insert: {
          comuna?: string | null
          created_at?: string | null
          direccion?: string | null
          email_dte?: string | null
          empresa: string
          giro?: string | null
          id?: number
          plazo_pago?: number | null
          razon_social: string
          rut: string
        }
        Update: {
          comuna?: string | null
          created_at?: string | null
          direccion?: string | null
          email_dte?: string | null
          empresa?: string
          giro?: string | null
          id?: number
          plazo_pago?: number | null
          razon_social?: string
          rut?: string
        }
        Relationships: []
      }
      facturacion_recepciones: {
        Row: {
          created_at: string | null
          detalles: Json | null
          empresa: string
          fecha_recepcion: string | null
          id: number
          oc_id: number | null
          recibido_por: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          detalles?: Json | null
          empresa: string
          fecha_recepcion?: string | null
          id?: number
          oc_id?: number | null
          recibido_por: string
        }
        Update: {
          created_at?: string | null
          detalles?: Json | null
          empresa?: string
          fecha_recepcion?: string | null
          id?: number
          oc_id?: number | null
          recibido_por?: string
        }
        Relationships: [
          {
            foreignKeyName: "facturacion_recepciones_oc_id_fkey"
            columns: ["oc_id"]
            isOneToOne: false
            referencedRelation: "facturacion_ordenes_compra"
            referencedColumns: ["id"]
          },
        ]
      }
      facturacion_secciones: {
        Row: {
          created_at: string | null
          descripcion: string | null
          empresa: string
          id: number
          nombre: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          descripcion?: string | null
          empresa: string
          id?: number
          nombre: string
        }
        Update: {
          created_at?: string | null
          descripcion?: string | null
          empresa?: string
          id?: number
          nombre?: string
        }
        Relationships: []
      }
      formulario_publico_intentos: {
        Row: {
          accion: string
          created_at: string
          exitoso: boolean
          id: number
          ip_hash: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          accion: string
          created_at?: string
          exitoso?: boolean
          id?: never
          ip_hash: string
          token_hash: string
        }
        Update: {
          accion?: string
          created_at?: string
          exitoso?: boolean
          id?: never
          ip_hash?: string
          token_hash?: string
        }
        Relationships: []
      }
      gastos_rendicion_acciones: {
        Row: {
          accion: string
          actor_email: string | null
          actor_nombre: string
          comentario: string | null
          created_at: string
          empresa: string
          estado_resultante: string
          id: number
          rendicion_id: number
        }
        ComputedFields: never
        Insert: {
          accion: string
          actor_email?: string | null
          actor_nombre: string
          comentario?: string | null
          created_at?: string
          empresa: string
          estado_resultante: string
          id?: number
          rendicion_id: number
        }
        Update: {
          accion?: string
          actor_email?: string | null
          actor_nombre?: string
          comentario?: string | null
          created_at?: string
          empresa?: string
          estado_resultante?: string
          id?: number
          rendicion_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "gastos_rendicion_acciones_rendicion_id_fkey"
            columns: ["rendicion_id"]
            isOneToOne: false
            referencedRelation: "gastos_rendiciones"
            referencedColumns: ["id"]
          },
        ]
      }
      gastos_rendicion_items: {
        Row: {
          categoria: string
          centro_gestion_id: number
          confianza_ia: number | null
          confirmado: boolean
          created_at: string
          descripcion: string | null
          empresa: string
          fecha_documento: string
          folio: string | null
          id: number
          imagen_path: string | null
          lectura_ia: Json | null
          monto_iva: number
          monto_neto: number
          monto_total: number
          obra_nombre: string | null
          proveedor: string
          rendicion_id: number
          rut_proveedor: string | null
          tipo_documento: string
        }
        ComputedFields: never
        Insert: {
          categoria?: string
          centro_gestion_id: number
          confianza_ia?: number | null
          confirmado?: boolean
          created_at?: string
          descripcion?: string | null
          empresa: string
          fecha_documento: string
          folio?: string | null
          id?: number
          imagen_path?: string | null
          lectura_ia?: Json | null
          monto_iva?: number
          monto_neto?: number
          monto_total: number
          obra_nombre?: string | null
          proveedor: string
          rendicion_id: number
          rut_proveedor?: string | null
          tipo_documento?: string
        }
        Update: {
          categoria?: string
          centro_gestion_id?: number
          confianza_ia?: number | null
          confirmado?: boolean
          created_at?: string
          descripcion?: string | null
          empresa?: string
          fecha_documento?: string
          folio?: string | null
          id?: number
          imagen_path?: string | null
          lectura_ia?: Json | null
          monto_iva?: number
          monto_neto?: number
          monto_total?: number
          obra_nombre?: string | null
          proveedor?: string
          rendicion_id?: number
          rut_proveedor?: string | null
          tipo_documento?: string
        }
        Relationships: [
          {
            foreignKeyName: "gastos_rendicion_items_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_rendicion_items_rendicion_id_fkey"
            columns: ["rendicion_id"]
            isOneToOne: false
            referencedRelation: "gastos_rendiciones"
            referencedColumns: ["id"]
          },
        ]
      }
      gastos_rendiciones: {
        Row: {
          centro_gestion_id: number | null
          codigo: string | null
          created_at: string
          empresa: string
          estado: string
          fecha_desde: string | null
          fecha_hasta: string | null
          id: number
          observaciones: string | null
          rendidor_email: string | null
          rendidor_nombre: string
          rendidor_rut: string | null
          revisado_en: string | null
          revisor_email: string | null
          revisor_nombre: string | null
          tipo: string
          titulo: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          centro_gestion_id?: number | null
          codigo?: string | null
          created_at?: string
          empresa: string
          estado?: string
          fecha_desde?: string | null
          fecha_hasta?: string | null
          id?: number
          observaciones?: string | null
          rendidor_email?: string | null
          rendidor_nombre: string
          rendidor_rut?: string | null
          revisado_en?: string | null
          revisor_email?: string | null
          revisor_nombre?: string | null
          tipo?: string
          titulo: string
          total?: number
          updated_at?: string
        }
        Update: {
          centro_gestion_id?: number | null
          codigo?: string | null
          created_at?: string
          empresa?: string
          estado?: string
          fecha_desde?: string | null
          fecha_hasta?: string | null
          id?: number
          observaciones?: string | null
          rendidor_email?: string | null
          rendidor_nombre?: string
          rendidor_rut?: string | null
          revisado_en?: string | null
          revisor_email?: string | null
          revisor_nombre?: string | null
          tipo?: string
          titulo?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gastos_rendiciones_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
        ]
      }
      ia_config_empresas: {
        Row: {
          actualizado_por: string | null
          alerta_porcentaje: number
          bloquear_al_limite: boolean
          created_at: string
          empresa: string
          funciones: NonNullable<Json>
          habilitada: boolean
          limites_funcion: NonNullable<Json>
          limites_usuario: NonNullable<Json>
          modelo: string
          presupuesto_mensual_usd: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actualizado_por?: string | null
          alerta_porcentaje?: number
          bloquear_al_limite?: boolean
          created_at?: string
          empresa: string
          funciones?: NonNullable<Json>
          habilitada?: boolean
          limites_funcion?: NonNullable<Json>
          limites_usuario?: NonNullable<Json>
          modelo?: string
          presupuesto_mensual_usd?: number
          updated_at?: string
        }
        Update: {
          actualizado_por?: string | null
          alerta_porcentaje?: number
          bloquear_al_limite?: boolean
          created_at?: string
          empresa?: string
          funciones?: NonNullable<Json>
          habilitada?: boolean
          limites_funcion?: NonNullable<Json>
          limites_usuario?: NonNullable<Json>
          modelo?: string
          presupuesto_mensual_usd?: number
          updated_at?: string
        }
        Relationships: []
      }
      ia_consumos: {
        Row: {
          auth_user_id: string | null
          completed_at: string | null
          confianza: number | null
          costo_usd: number
          created_at: string
          duracion_ms: number | null
          empresa: string
          error_detalle: string | null
          estado: string
          funcion: string
          id: string
          metadatos: NonNullable<Json>
          modelo: string
          obra_nombre: string | null
          tokens_entrada: number
          tokens_salida: number
          tokens_total: number
          usuario: string | null
        }
        ComputedFields: never
        Insert: {
          auth_user_id?: string | null
          completed_at?: string | null
          confianza?: number | null
          costo_usd?: number
          created_at?: string
          duracion_ms?: number | null
          empresa: string
          error_detalle?: string | null
          estado?: string
          funcion: string
          id?: string
          metadatos?: NonNullable<Json>
          modelo: string
          obra_nombre?: string | null
          tokens_entrada?: number
          tokens_salida?: number
          tokens_total?: number
          usuario?: string | null
        }
        Update: {
          auth_user_id?: string | null
          completed_at?: string | null
          confianza?: number | null
          costo_usd?: number
          created_at?: string
          duracion_ms?: number | null
          empresa?: string
          error_detalle?: string | null
          estado?: string
          funcion?: string
          id?: string
          metadatos?: NonNullable<Json>
          modelo?: string
          obra_nombre?: string | null
          tokens_entrada?: number
          tokens_salida?: number
          tokens_total?: number
          usuario?: string | null
        }
        Relationships: []
      }
      iconstruye_homologacion_gastos: {
        Row: {
          clave: string
          empresa: string
          tipo_costo: string
        }
        ComputedFields: never
        Insert: {
          clave: string
          empresa: string
          tipo_costo: string
        }
        Update: {
          clave?: string
          empresa?: string
          tipo_costo?: string
        }
        Relationships: []
      }
      indicadores_economicos_cache: {
        Row: {
          consultado_en: string
          fecha: string
          fuente: string
          moneda: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          consultado_en?: string
          fecha: string
          fuente: string
          moneda: string
          valor: number
        }
        Update: {
          consultado_en?: string
          fecha?: string
          fuente?: string
          moneda?: string
          valor?: number
        }
        Relationships: []
      }
      informes_ejecuciones: {
        Row: {
          aprobado_at: string | null
          aprobado_por: string | null
          contenido_html: string | null
          created_at: string
          destinatarios: NonNullable<Json>
          ejecutado_por: string | null
          empresa: string
          enviada_at: string | null
          error_detalle: string | null
          estado: string
          ia_consumo_id: string | null
          id: number
          indicadores: NonNullable<Json>
          interpretacion_ia: Json | null
          nombre: string
          obras: NonNullable<Json>
          periodo_desde: string | null
          periodo_hasta: string | null
          plantilla_codigo: string
          programacion_id: string | null
        }
        ComputedFields: never
        Insert: {
          aprobado_at?: string | null
          aprobado_por?: string | null
          contenido_html?: string | null
          created_at?: string
          destinatarios?: NonNullable<Json>
          ejecutado_por?: string | null
          empresa: string
          enviada_at?: string | null
          error_detalle?: string | null
          estado?: string
          ia_consumo_id?: string | null
          id?: number
          indicadores?: NonNullable<Json>
          interpretacion_ia?: Json | null
          nombre: string
          obras?: NonNullable<Json>
          periodo_desde?: string | null
          periodo_hasta?: string | null
          plantilla_codigo: string
          programacion_id?: string | null
        }
        Update: {
          aprobado_at?: string | null
          aprobado_por?: string | null
          contenido_html?: string | null
          created_at?: string
          destinatarios?: NonNullable<Json>
          ejecutado_por?: string | null
          empresa?: string
          enviada_at?: string | null
          error_detalle?: string | null
          estado?: string
          ia_consumo_id?: string | null
          id?: number
          indicadores?: NonNullable<Json>
          interpretacion_ia?: Json | null
          nombre?: string
          obras?: NonNullable<Json>
          periodo_desde?: string | null
          periodo_hasta?: string | null
          plantilla_codigo?: string
          programacion_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "informes_ejecuciones_programacion_id_fkey"
            columns: ["programacion_id"]
            isOneToOne: false
            referencedRelation: "informes_programaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      informes_programaciones: {
        Row: {
          activa: boolean
          alcance_tipo: string
          correos_adicionales: NonNullable<Json>
          creado_por: string | null
          created_at: string
          destinatarios_roles: NonNullable<Json>
          destinatarios_usuarios: NonNullable<Json>
          dia_mes: number | null
          dia_semana: number | null
          empresa: string
          frecuencia: string
          hora_envio: string
          id: string
          incluir_correo: boolean
          incluir_pdf: boolean
          nombre: string
          obras: NonNullable<Json>
          plantilla_codigo: string
          proxima_ejecucion: string | null
          secciones: NonNullable<Json>
          ultima_ejecucion: string | null
          updated_at: string
          usar_ia: boolean
          zona_horaria: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          alcance_tipo?: string
          correos_adicionales?: NonNullable<Json>
          creado_por?: string | null
          created_at?: string
          destinatarios_roles?: NonNullable<Json>
          destinatarios_usuarios?: NonNullable<Json>
          dia_mes?: number | null
          dia_semana?: number | null
          empresa: string
          frecuencia: string
          hora_envio?: string
          id?: string
          incluir_correo?: boolean
          incluir_pdf?: boolean
          nombre: string
          obras?: NonNullable<Json>
          plantilla_codigo: string
          proxima_ejecucion?: string | null
          secciones?: NonNullable<Json>
          ultima_ejecucion?: string | null
          updated_at?: string
          usar_ia?: boolean
          zona_horaria?: string
        }
        Update: {
          activa?: boolean
          alcance_tipo?: string
          correos_adicionales?: NonNullable<Json>
          creado_por?: string | null
          created_at?: string
          destinatarios_roles?: NonNullable<Json>
          destinatarios_usuarios?: NonNullable<Json>
          dia_mes?: number | null
          dia_semana?: number | null
          empresa?: string
          frecuencia?: string
          hora_envio?: string
          id?: string
          incluir_correo?: boolean
          incluir_pdf?: boolean
          nombre?: string
          obras?: NonNullable<Json>
          plantilla_codigo?: string
          proxima_ejecucion?: string | null
          secciones?: NonNullable<Json>
          ultima_ejecucion?: string | null
          updated_at?: string
          usar_ia?: boolean
          zona_horaria?: string
        }
        Relationships: []
      }
      inventario_maquinaria: {
        Row: {
          cantidad_minima: number
          categoria_id: number | null
          checklist_formulario_id: number | null
          checklist_obligatorio: boolean
          color_calendario: string
          costo_interno: number
          created_at: string | null
          empresa: string
          equipo_principal_id: number | null
          estado_equipo: string | null
          fecha_asig: string | null
          fecha_cambio_asignacion: string | null
          fecha_hasta_estimada: string | null
          foto_derecha: string | null
          foto_frontal: string | null
          foto_izquierda: string | null
          foto_posterior: string | null
          horometro_inicial: number | null
          id: number
          mantenimiento_descripcion: string | null
          mantenimiento_intervalo: number | null
          mantenimiento_ultima_fecha: string | null
          mantenimiento_ultima_lectura: number | null
          mantenimiento_unidad: string | null
          marca: string | null
          modalidad_dias: string
          obligaciones_desde: string | null
          obra_nombre: string | null
          patente: string | null
          planes_mantencion: NonNullable<Json>
          proveedor_nombre: string | null
          publico_token: string
          reporte_obligatorio: boolean
          tipo: string
          tipo_activo: string | null
          tipo_condicion_minima: string
          unidad_costo_interno: string
        }
        ComputedFields: never
        Insert: {
          cantidad_minima?: number
          categoria_id?: number | null
          checklist_formulario_id?: number | null
          checklist_obligatorio?: boolean
          color_calendario?: string
          costo_interno?: number
          created_at?: string | null
          empresa?: string
          equipo_principal_id?: number | null
          estado_equipo?: string | null
          fecha_asig?: string | null
          fecha_cambio_asignacion?: string | null
          fecha_hasta_estimada?: string | null
          foto_derecha?: string | null
          foto_frontal?: string | null
          foto_izquierda?: string | null
          foto_posterior?: string | null
          horometro_inicial?: number | null
          id?: number
          mantenimiento_descripcion?: string | null
          mantenimiento_intervalo?: number | null
          mantenimiento_ultima_fecha?: string | null
          mantenimiento_ultima_lectura?: number | null
          mantenimiento_unidad?: string | null
          marca?: string | null
          modalidad_dias?: string
          obligaciones_desde?: string | null
          obra_nombre?: string | null
          patente?: string | null
          planes_mantencion?: NonNullable<Json>
          proveedor_nombre?: string | null
          publico_token?: string
          reporte_obligatorio?: boolean
          tipo: string
          tipo_activo?: string | null
          tipo_condicion_minima?: string
          unidad_costo_interno?: string
        }
        Update: {
          cantidad_minima?: number
          categoria_id?: number | null
          checklist_formulario_id?: number | null
          checklist_obligatorio?: boolean
          color_calendario?: string
          costo_interno?: number
          created_at?: string | null
          empresa?: string
          equipo_principal_id?: number | null
          estado_equipo?: string | null
          fecha_asig?: string | null
          fecha_cambio_asignacion?: string | null
          fecha_hasta_estimada?: string | null
          foto_derecha?: string | null
          foto_frontal?: string | null
          foto_izquierda?: string | null
          foto_posterior?: string | null
          horometro_inicial?: number | null
          id?: number
          mantenimiento_descripcion?: string | null
          mantenimiento_intervalo?: number | null
          mantenimiento_ultima_fecha?: string | null
          mantenimiento_ultima_lectura?: number | null
          mantenimiento_unidad?: string | null
          marca?: string | null
          modalidad_dias?: string
          obligaciones_desde?: string | null
          obra_nombre?: string | null
          patente?: string | null
          planes_mantencion?: NonNullable<Json>
          proveedor_nombre?: string | null
          publico_token?: string
          reporte_obligatorio?: boolean
          tipo?: string
          tipo_activo?: string | null
          tipo_condicion_minima?: string
          unidad_costo_interno?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventario_categoria_empresa_fk"
            columns: ["categoria_id", "empresa"]
            isOneToOne: false
            referencedRelation: "maquinaria_categorias"
            referencedColumns: ["id", "empresa"]
          },
          {
            foreignKeyName: "inventario_maquinaria_checklist_formulario_id_fkey"
            columns: ["checklist_formulario_id"]
            isOneToOne: false
            referencedRelation: "prevencion_formularios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventario_maquinaria_empresa_obra_nombre_fkey"
            columns: ["empresa", "obra_nombre"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["empresa", "nombre"]
          },
          {
            foreignKeyName: "inventario_maquinaria_equipo_principal_id_fkey"
            columns: ["equipo_principal_id"]
            isOneToOne: false
            referencedRelation: "inventario_maquinaria"
            referencedColumns: ["id"]
          },
        ]
      }
      inventario_materiales: {
        Row: {
          cantidad: number | null
          created_at: string | null
          empresa: string
          fecha_movimiento: string | null
          guia: string | null
          id: number
          insumo: string | null
          material: string | null
          obra_nombre: string | null
          proveedor_nombre: string | null
          proveedor_rut: string | null
          revision: number
          tipo_movimiento: string | null
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad?: number | null
          created_at?: string | null
          empresa: string
          fecha_movimiento?: string | null
          guia?: string | null
          id?: number
          insumo?: string | null
          material?: string | null
          obra_nombre?: string | null
          proveedor_nombre?: string | null
          proveedor_rut?: string | null
          revision?: number
          tipo_movimiento?: string | null
          unidad?: string | null
        }
        Update: {
          cantidad?: number | null
          created_at?: string | null
          empresa?: string
          fecha_movimiento?: string | null
          guia?: string | null
          id?: number
          insumo?: string | null
          material?: string | null
          obra_nombre?: string | null
          proveedor_nombre?: string | null
          proveedor_rut?: string | null
          revision?: number
          tipo_movimiento?: string | null
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventario_materiales_empresa_obra_nombre_fkey"
            columns: ["empresa", "obra_nombre"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["empresa", "nombre"]
          },
        ]
      }
      last_planner_compromisos: {
        Row: {
          cantidad_comprometida: number | null
          causa_no_cumplimiento: string | null
          creado_por: string | null
          created_at: string
          descripcion: string | null
          detalle_causa: string | null
          empresa: string
          estado: string
          id: number
          obra_id: number
          partida: string
          partida_id: number | null
          responsable: string | null
          semana: string
          unidad: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cantidad_comprometida?: number | null
          causa_no_cumplimiento?: string | null
          creado_por?: string | null
          created_at?: string
          descripcion?: string | null
          detalle_causa?: string | null
          empresa: string
          estado?: string
          id?: number
          obra_id: number
          partida: string
          partida_id?: number | null
          responsable?: string | null
          semana: string
          unidad?: string | null
          updated_at?: string
        }
        Update: {
          cantidad_comprometida?: number | null
          causa_no_cumplimiento?: string | null
          creado_por?: string | null
          created_at?: string
          descripcion?: string | null
          detalle_causa?: string | null
          empresa?: string
          estado?: string
          id?: number
          obra_id?: number
          partida?: string
          partida_id?: number | null
          responsable?: string | null
          semana?: string
          unidad?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "last_planner_compromisos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "last_planner_compromisos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "last_planner_compromisos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "last_planner_compromisos_partida_id_fkey"
            columns: ["partida_id"]
            isOneToOne: false
            referencedRelation: "partidas_obra"
            referencedColumns: ["id"]
          },
        ]
      }
      last_planner_recursos: {
        Row: {
          actualizado_por: string | null
          cantidad_requerida: number | null
          created_at: string | null
          criticidad: string
          empresa: string | null
          estado: string
          fecha_compromiso: string | null
          id: number
          liberado_at: string | null
          liberado_por: string | null
          obra_nombre: string
          observacion: string | null
          origen: string
          partida: string
          recurso: string
          recurso_clave: string
          responsable: string | null
          tipo: string | null
          unidad: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          actualizado_por?: string | null
          cantidad_requerida?: number | null
          created_at?: string | null
          criticidad?: string
          empresa?: string | null
          estado?: string
          fecha_compromiso?: string | null
          id?: number
          liberado_at?: string | null
          liberado_por?: string | null
          obra_nombre: string
          observacion?: string | null
          origen?: string
          partida: string
          recurso: string
          recurso_clave: string
          responsable?: string | null
          tipo?: string | null
          unidad?: string | null
          updated_at?: string | null
        }
        Update: {
          actualizado_por?: string | null
          cantidad_requerida?: number | null
          created_at?: string | null
          criticidad?: string
          empresa?: string | null
          estado?: string
          fecha_compromiso?: string | null
          id?: number
          liberado_at?: string | null
          liberado_por?: string | null
          obra_nombre?: string
          observacion?: string | null
          origen?: string
          partida?: string
          recurso?: string
          recurso_clave?: string
          responsable?: string | null
          tipo?: string | null
          unidad?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      libro_obra_digital: {
        Row: {
          asunto: string
          autorizador_nombre: string | null
          clave_cliente_hash: string | null
          created_at: string
          destinatario: string | null
          detalle: string
          emisor: string
          empresa: string
          estado: string
          fecha: string
          fecha_cierre: string | null
          fecha_respuesta: string | null
          flujo_estado: string
          folio: string
          id: number
          obra_nombre: string
          partida: string | null
          respuesta: string | null
          tipo: string
          token_cliente: string | null
          trazabilidad: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asunto: string
          autorizador_nombre?: string | null
          clave_cliente_hash?: string | null
          created_at?: string
          destinatario?: string | null
          detalle: string
          emisor: string
          empresa: string
          estado?: string
          fecha?: string
          fecha_cierre?: string | null
          fecha_respuesta?: string | null
          flujo_estado?: string
          folio: string
          id?: number
          obra_nombre: string
          partida?: string | null
          respuesta?: string | null
          tipo: string
          token_cliente?: string | null
          trazabilidad?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          asunto?: string
          autorizador_nombre?: string | null
          clave_cliente_hash?: string | null
          created_at?: string
          destinatario?: string | null
          detalle?: string
          emisor?: string
          empresa?: string
          estado?: string
          fecha?: string
          fecha_cierre?: string | null
          fecha_respuesta?: string | null
          flujo_estado?: string
          folio?: string
          id?: number
          obra_nombre?: string
          partida?: string | null
          respuesta?: string | null
          tipo?: string
          token_cliente?: string | null
          trazabilidad?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      maestro_personal: {
        Row: {
          afp: string | null
          area: string | null
          banco: string | null
          cargo: string | null
          causal_termino_contrato: string | null
          centro_gestion_defecto_id: number | null
          centro_gestion_id: number | null
          centro_trabajo: string | null
          centro_trabajo_id: number | null
          colacion: number | null
          created_at: string | null
          email: string | null
          empresa: string | null
          estado: string | null
          fecha_asig: string | null
          fecha_inicio_contrato: string | null
          fecha_vencimiento_contrato: string | null
          fono: string | null
          gratificacion: string | null
          horas_semanales: number | null
          id: number
          inicio: string | null
          movilizacion: number | null
          nombre: string
          numero_cuenta: string | null
          obra_nombre: string | null
          otras_asignaciones: NonNullable<Json>
          prevision_salud: string | null
          rut: string | null
          sueldo_base: number | null
          termino: string | null
          tipo_contrato: string | null
          tipo_cuenta: string | null
        }
        ComputedFields: never
        Insert: {
          afp?: string | null
          area?: string | null
          banco?: string | null
          cargo?: string | null
          causal_termino_contrato?: string | null
          centro_gestion_defecto_id?: number | null
          centro_gestion_id?: number | null
          centro_trabajo?: string | null
          centro_trabajo_id?: number | null
          colacion?: number | null
          created_at?: string | null
          email?: string | null
          empresa?: string | null
          estado?: string | null
          fecha_asig?: string | null
          fecha_inicio_contrato?: string | null
          fecha_vencimiento_contrato?: string | null
          fono?: string | null
          gratificacion?: string | null
          horas_semanales?: number | null
          id?: number
          inicio?: string | null
          movilizacion?: number | null
          nombre: string
          numero_cuenta?: string | null
          obra_nombre?: string | null
          otras_asignaciones?: NonNullable<Json>
          prevision_salud?: string | null
          rut?: string | null
          sueldo_base?: number | null
          termino?: string | null
          tipo_contrato?: string | null
          tipo_cuenta?: string | null
        }
        Update: {
          afp?: string | null
          area?: string | null
          banco?: string | null
          cargo?: string | null
          causal_termino_contrato?: string | null
          centro_gestion_defecto_id?: number | null
          centro_gestion_id?: number | null
          centro_trabajo?: string | null
          centro_trabajo_id?: number | null
          colacion?: number | null
          created_at?: string | null
          email?: string | null
          empresa?: string | null
          estado?: string | null
          fecha_asig?: string | null
          fecha_inicio_contrato?: string | null
          fecha_vencimiento_contrato?: string | null
          fono?: string | null
          gratificacion?: string | null
          horas_semanales?: number | null
          id?: number
          inicio?: string | null
          movilizacion?: number | null
          nombre?: string
          numero_cuenta?: string | null
          obra_nombre?: string | null
          otras_asignaciones?: NonNullable<Json>
          prevision_salud?: string | null
          rut?: string | null
          sueldo_base?: number | null
          termino?: string | null
          tipo_contrato?: string | null
          tipo_cuenta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "maestro_personal_centro_gestion_defecto_id_fkey"
            columns: ["centro_gestion_defecto_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maestro_personal_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maestro_personal_centro_trabajo_id_fkey"
            columns: ["centro_trabajo_id"]
            isOneToOne: false
            referencedRelation: "rrhh_centros_trabajo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maestro_personal_empresa_obra_nombre_fkey"
            columns: ["empresa", "obra_nombre"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["empresa", "nombre"]
          },
        ]
      }
      mandante_acreditaciones: {
        Row: {
          categoria: string
          contrato_id: string
          empresa_mandante: string
          estado: string
          id: string
          observacion: string | null
          proximo_vencimiento: string | null
          total_aprobados: number
          total_recibidos: number
          total_requeridos: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          categoria: string
          contrato_id: string
          empresa_mandante: string
          estado?: string
          id?: string
          observacion?: string | null
          proximo_vencimiento?: string | null
          total_aprobados?: number
          total_recibidos?: number
          total_requeridos?: number
          updated_at?: string
        }
        Update: {
          categoria?: string
          contrato_id?: string
          empresa_mandante?: string
          estado?: string
          id?: string
          observacion?: string | null
          proximo_vencimiento?: string | null
          total_aprobados?: number
          total_recibidos?: number
          total_requeridos?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mandante_acreditaciones_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "mandante_contratos"
            referencedColumns: ["id"]
          },
        ]
      }
      mandante_adjuntos: {
        Row: {
          contrato_id: string
          created_at: string
          empresa_mandante: string
          entrega_id: string | null
          estado: string
          id: string
          mime_type: string | null
          nombre_archivo: string
          storage_path: string
          subido_por: string | null
          tamano_bytes: number
        }
        ComputedFields: never
        Insert: {
          contrato_id: string
          created_at?: string
          empresa_mandante: string
          entrega_id?: string | null
          estado?: string
          id?: string
          mime_type?: string | null
          nombre_archivo: string
          storage_path: string
          subido_por?: string | null
          tamano_bytes?: number
        }
        Update: {
          contrato_id?: string
          created_at?: string
          empresa_mandante?: string
          entrega_id?: string | null
          estado?: string
          id?: string
          mime_type?: string | null
          nombre_archivo?: string
          storage_path?: string
          subido_por?: string | null
          tamano_bytes?: number
        }
        Relationships: [
          {
            foreignKeyName: "mandante_adjuntos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "mandante_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mandante_adjuntos_entrega_id_fkey"
            columns: ["entrega_id"]
            isOneToOne: false
            referencedRelation: "mandante_entregas"
            referencedColumns: ["id"]
          },
        ]
      }
      mandante_contratos: {
        Row: {
          administrador_contrato: string | null
          alcance_acreditacion: NonNullable<Json>
          clave_externa_hash: string | null
          codigo: string
          contacto_email: string | null
          contacto_nombre: string | null
          creado_por: string | null
          created_at: string
          empresa_contratista: string
          empresa_mandante: string
          empresa_obraxis_vinculada: string | null
          estado: string
          exige_acreditacion: boolean
          fecha_inicio: string | null
          fecha_termino: string | null
          id: string
          ito_responsable: string | null
          modalidad: string
          nombre: string
          obra_contratista_id: number | null
          obra_contratista_nombre: string | null
          paquetes: NonNullable<Json>
          periodicidad: NonNullable<Json>
          presupuesto_contractual: number
          proxima_sincronizacion_at: string | null
          proyecto_id: string
          rut_contratista: string
          sincronizacion_automatica: boolean
          sincronizacion_error: string | null
          sincronizacion_estado: string | null
          sincronizacion_frecuencia: string
          token_externo: string
          ultima_sincronizacion_at: string | null
          ultimo_acceso_externo: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          administrador_contrato?: string | null
          alcance_acreditacion?: NonNullable<Json>
          clave_externa_hash?: string | null
          codigo: string
          contacto_email?: string | null
          contacto_nombre?: string | null
          creado_por?: string | null
          created_at?: string
          empresa_contratista: string
          empresa_mandante: string
          empresa_obraxis_vinculada?: string | null
          estado?: string
          exige_acreditacion?: boolean
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: string
          ito_responsable?: string | null
          modalidad?: string
          nombre: string
          obra_contratista_id?: number | null
          obra_contratista_nombre?: string | null
          paquetes?: NonNullable<Json>
          periodicidad?: NonNullable<Json>
          presupuesto_contractual?: number
          proxima_sincronizacion_at?: string | null
          proyecto_id: string
          rut_contratista: string
          sincronizacion_automatica?: boolean
          sincronizacion_error?: string | null
          sincronizacion_estado?: string | null
          sincronizacion_frecuencia?: string
          token_externo?: string
          ultima_sincronizacion_at?: string | null
          ultimo_acceso_externo?: string | null
          updated_at?: string
        }
        Update: {
          administrador_contrato?: string | null
          alcance_acreditacion?: NonNullable<Json>
          clave_externa_hash?: string | null
          codigo?: string
          contacto_email?: string | null
          contacto_nombre?: string | null
          creado_por?: string | null
          created_at?: string
          empresa_contratista?: string
          empresa_mandante?: string
          empresa_obraxis_vinculada?: string | null
          estado?: string
          exige_acreditacion?: boolean
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: string
          ito_responsable?: string | null
          modalidad?: string
          nombre?: string
          obra_contratista_id?: number | null
          obra_contratista_nombre?: string | null
          paquetes?: NonNullable<Json>
          periodicidad?: NonNullable<Json>
          presupuesto_contractual?: number
          proxima_sincronizacion_at?: string | null
          proyecto_id?: string
          rut_contratista?: string
          sincronizacion_automatica?: boolean
          sincronizacion_error?: string | null
          sincronizacion_estado?: string | null
          sincronizacion_frecuencia?: string
          token_externo?: string
          ultima_sincronizacion_at?: string | null
          ultimo_acceso_externo?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mandante_contratos_obra_contratista_id_fkey"
            columns: ["obra_contratista_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mandante_contratos_obra_contratista_id_fkey"
            columns: ["obra_contratista_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "mandante_contratos_obra_contratista_id_fkey"
            columns: ["obra_contratista_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "mandante_contratos_proyecto_id_fkey"
            columns: ["proyecto_id"]
            isOneToOne: false
            referencedRelation: "mandante_proyectos"
            referencedColumns: ["id"]
          },
        ]
      }
      mandante_control_partidas: {
        Row: {
          activa: boolean
          cantidad_contratada: number
          codigo: string | null
          contrato_id: string
          created_at: string
          empresa_mandante: string
          fecha_inicio: string | null
          fecha_termino: string | null
          id: string
          moneda: string
          orden: number
          partida: string
          ponderacion_pct: number
          precio_unitario: number
          unidad: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          cantidad_contratada?: number
          codigo?: string | null
          contrato_id: string
          created_at?: string
          empresa_mandante: string
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: string
          moneda?: string
          orden?: number
          partida: string
          ponderacion_pct?: number
          precio_unitario?: number
          unidad?: string
          updated_at?: string
        }
        Update: {
          activa?: boolean
          cantidad_contratada?: number
          codigo?: string | null
          contrato_id?: string
          created_at?: string
          empresa_mandante?: string
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: string
          moneda?: string
          orden?: number
          partida?: string
          ponderacion_pct?: number
          precio_unitario?: number
          unidad?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mandante_control_partidas_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "mandante_contratos"
            referencedColumns: ["id"]
          },
        ]
      }
      mandante_entrega_acciones: {
        Row: {
          accion: string
          actor_cargo: string | null
          actor_empresa: string | null
          actor_nombre: string | null
          actor_rut: string | null
          actor_tipo: string
          comentario: string | null
          contrato_id: string
          created_at: string
          empresa_mandante: string
          entrega_id: string
          estado_resultante: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          accion: string
          actor_cargo?: string | null
          actor_empresa?: string | null
          actor_nombre?: string | null
          actor_rut?: string | null
          actor_tipo?: string
          comentario?: string | null
          contrato_id: string
          created_at?: string
          empresa_mandante: string
          entrega_id: string
          estado_resultante?: string | null
          id?: string
        }
        Update: {
          accion?: string
          actor_cargo?: string | null
          actor_empresa?: string | null
          actor_nombre?: string | null
          actor_rut?: string | null
          actor_tipo?: string
          comentario?: string | null
          contrato_id?: string
          created_at?: string
          empresa_mandante?: string
          entrega_id?: string
          estado_resultante?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mandante_entrega_acciones_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "mandante_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mandante_entrega_acciones_entrega_id_fkey"
            columns: ["entrega_id"]
            isOneToOne: false
            referencedRelation: "mandante_entregas"
            referencedColumns: ["id"]
          },
        ]
      }
      mandante_entregas: {
        Row: {
          archivo_nombre: string | null
          archivo_url: string | null
          contrato_id: string
          datos: NonNullable<Json>
          empresa_mandante: string
          empresa_origen: string
          entrega_anterior_id: string | null
          entrega_raiz_id: string
          enviado_at: string
          enviado_por: string | null
          estado: string
          fecha_compromiso: string | null
          id: string
          monto: number
          observacion_mandante: string | null
          partida_control_id: string | null
          periodo_desde: string | null
          periodo_hasta: string | null
          plantilla_id: string | null
          respondido_at: string | null
          respondido_por: string | null
          respuesta_contratista: string | null
          revisado_at: string | null
          revisado_por: string | null
          tipo: string
          titulo: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          archivo_nombre?: string | null
          archivo_url?: string | null
          contrato_id: string
          datos?: NonNullable<Json>
          empresa_mandante: string
          empresa_origen: string
          entrega_anterior_id?: string | null
          entrega_raiz_id: string
          enviado_at?: string
          enviado_por?: string | null
          estado?: string
          fecha_compromiso?: string | null
          id?: string
          monto?: number
          observacion_mandante?: string | null
          partida_control_id?: string | null
          periodo_desde?: string | null
          periodo_hasta?: string | null
          plantilla_id?: string | null
          respondido_at?: string | null
          respondido_por?: string | null
          respuesta_contratista?: string | null
          revisado_at?: string | null
          revisado_por?: string | null
          tipo: string
          titulo: string
          updated_at?: string
          version?: number
        }
        Update: {
          archivo_nombre?: string | null
          archivo_url?: string | null
          contrato_id?: string
          datos?: NonNullable<Json>
          empresa_mandante?: string
          empresa_origen?: string
          entrega_anterior_id?: string | null
          entrega_raiz_id?: string
          enviado_at?: string
          enviado_por?: string | null
          estado?: string
          fecha_compromiso?: string | null
          id?: string
          monto?: number
          observacion_mandante?: string | null
          partida_control_id?: string | null
          periodo_desde?: string | null
          periodo_hasta?: string | null
          plantilla_id?: string | null
          respondido_at?: string | null
          respondido_por?: string | null
          respuesta_contratista?: string | null
          revisado_at?: string | null
          revisado_por?: string | null
          tipo?: string
          titulo?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "mandante_entregas_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "mandante_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mandante_entregas_entrega_anterior_id_fkey"
            columns: ["entrega_anterior_id"]
            isOneToOne: false
            referencedRelation: "mandante_entregas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mandante_entregas_entrega_raiz_id_fkey"
            columns: ["entrega_raiz_id"]
            isOneToOne: false
            referencedRelation: "mandante_entregas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mandante_entregas_partida_control_id_fkey"
            columns: ["partida_control_id"]
            isOneToOne: false
            referencedRelation: "mandante_control_partidas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mandante_entregas_plantilla_id_fkey"
            columns: ["plantilla_id"]
            isOneToOne: false
            referencedRelation: "mandante_plantillas_entrega"
            referencedColumns: ["id"]
          },
        ]
      }
      mandante_eventos: {
        Row: {
          accion: string
          actor_cargo: string | null
          actor_empresa: string | null
          actor_nombre: string | null
          actor_rut: string | null
          contrato_id: string | null
          created_at: string
          detalle: string | null
          empresa_mandante: string
          estado_resultante: string | null
          id: number
          proyecto_id: string | null
        }
        ComputedFields: never
        Insert: {
          accion: string
          actor_cargo?: string | null
          actor_empresa?: string | null
          actor_nombre?: string | null
          actor_rut?: string | null
          contrato_id?: string | null
          created_at?: string
          detalle?: string | null
          empresa_mandante: string
          estado_resultante?: string | null
          id?: number
          proyecto_id?: string | null
        }
        Update: {
          accion?: string
          actor_cargo?: string | null
          actor_empresa?: string | null
          actor_nombre?: string | null
          actor_rut?: string | null
          contrato_id?: string | null
          created_at?: string
          detalle?: string | null
          empresa_mandante?: string
          estado_resultante?: string | null
          id?: number
          proyecto_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mandante_eventos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "mandante_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mandante_eventos_proyecto_id_fkey"
            columns: ["proyecto_id"]
            isOneToOne: false
            referencedRelation: "mandante_proyectos"
            referencedColumns: ["id"]
          },
        ]
      }
      mandante_informes_config: {
        Row: {
          activo: boolean
          contrato_id: string
          creado_por: string | null
          created_at: string
          destinatarios: string[]
          dia_mes: number
          dia_semana: number
          empresa_mandante: string
          frecuencia: string
          hora: string
          id: string
          proxima_ejecucion_at: string | null
          ultima_ejecucion_at: string | null
          ultimo_error: string | null
          ultimo_estado: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          contrato_id: string
          creado_por?: string | null
          created_at?: string
          destinatarios?: string[]
          dia_mes?: number
          dia_semana?: number
          empresa_mandante: string
          frecuencia?: string
          hora?: string
          id?: string
          proxima_ejecucion_at?: string | null
          ultima_ejecucion_at?: string | null
          ultimo_error?: string | null
          ultimo_estado?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          contrato_id?: string
          creado_por?: string | null
          created_at?: string
          destinatarios?: string[]
          dia_mes?: number
          dia_semana?: number
          empresa_mandante?: string
          frecuencia?: string
          hora?: string
          id?: string
          proxima_ejecucion_at?: string | null
          ultima_ejecucion_at?: string | null
          ultimo_error?: string | null
          ultimo_estado?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mandante_informes_config_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: true
            referencedRelation: "mandante_contratos"
            referencedColumns: ["id"]
          },
        ]
      }
      mandante_informes_historial: {
        Row: {
          config_id: string | null
          contrato_id: string
          destinatarios: string[]
          empresa_mandante: string
          enviado_at: string | null
          error: string | null
          estado: string
          generado_at: string
          generado_por: string | null
          html: string
          id: string
          periodo: string
          resumen: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          config_id?: string | null
          contrato_id: string
          destinatarios?: string[]
          empresa_mandante: string
          enviado_at?: string | null
          error?: string | null
          estado?: string
          generado_at?: string
          generado_por?: string | null
          html: string
          id?: string
          periodo: string
          resumen?: NonNullable<Json>
        }
        Update: {
          config_id?: string | null
          contrato_id?: string
          destinatarios?: string[]
          empresa_mandante?: string
          enviado_at?: string | null
          error?: string | null
          estado?: string
          generado_at?: string
          generado_por?: string | null
          html?: string
          id?: string
          periodo?: string
          resumen?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "mandante_informes_historial_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: false
            referencedRelation: "mandante_informes_config"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mandante_informes_historial_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "mandante_contratos"
            referencedColumns: ["id"]
          },
        ]
      }
      mandante_integraciones: {
        Row: {
          contrato_id: string
          created_at: string
          empresa_mandante: string
          empresa_origen: string
          entrega_id: string
          fuente_actualizada_at: string | null
          fuente_id: string
          fuente_tabla: string
          huella: string
          id: string
          modulo: string
          resumen: NonNullable<Json>
          sincronizado_por: string | null
        }
        ComputedFields: never
        Insert: {
          contrato_id: string
          created_at?: string
          empresa_mandante: string
          empresa_origen: string
          entrega_id: string
          fuente_actualizada_at?: string | null
          fuente_id: string
          fuente_tabla: string
          huella: string
          id?: string
          modulo: string
          resumen?: NonNullable<Json>
          sincronizado_por?: string | null
        }
        Update: {
          contrato_id?: string
          created_at?: string
          empresa_mandante?: string
          empresa_origen?: string
          entrega_id?: string
          fuente_actualizada_at?: string | null
          fuente_id?: string
          fuente_tabla?: string
          huella?: string
          id?: string
          modulo?: string
          resumen?: NonNullable<Json>
          sincronizado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mandante_integraciones_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "mandante_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mandante_integraciones_entrega_id_fkey"
            columns: ["entrega_id"]
            isOneToOne: false
            referencedRelation: "mandante_entregas"
            referencedColumns: ["id"]
          },
        ]
      }
      mandante_obligaciones: {
        Row: {
          activa: boolean
          contrato_id: string
          correo_responsable: string | null
          created_at: string
          empresa_mandante: string
          id: string
          nombre: string
          notificar_dias_antes: number
          periodicidad: string
          proxima_fecha: string | null
          responsable: string | null
          tipo: string
          ultima_entrega_at: string | null
          ultima_entrega_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          contrato_id: string
          correo_responsable?: string | null
          created_at?: string
          empresa_mandante: string
          id?: string
          nombre: string
          notificar_dias_antes?: number
          periodicidad?: string
          proxima_fecha?: string | null
          responsable?: string | null
          tipo: string
          ultima_entrega_at?: string | null
          ultima_entrega_id?: string | null
          updated_at?: string
        }
        Update: {
          activa?: boolean
          contrato_id?: string
          correo_responsable?: string | null
          created_at?: string
          empresa_mandante?: string
          id?: string
          nombre?: string
          notificar_dias_antes?: number
          periodicidad?: string
          proxima_fecha?: string | null
          responsable?: string | null
          tipo?: string
          ultima_entrega_at?: string | null
          ultima_entrega_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mandante_obligaciones_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "mandante_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mandante_obligaciones_ultima_entrega_id_fkey"
            columns: ["ultima_entrega_id"]
            isOneToOne: false
            referencedRelation: "mandante_entregas"
            referencedColumns: ["id"]
          },
        ]
      }
      mandante_plantillas_entrega: {
        Row: {
          activa: boolean
          apartado: string
          campos: NonNullable<Json>
          contrato_id: string
          created_at: string
          documento_obligatorio: boolean
          empresa_mandante: string
          formatos_permitidos: string[]
          id: string
          instrucciones: string | null
          max_archivos: number
          nombre: string
          orden: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          apartado: string
          campos?: NonNullable<Json>
          contrato_id: string
          created_at?: string
          documento_obligatorio?: boolean
          empresa_mandante: string
          formatos_permitidos?: string[]
          id?: string
          instrucciones?: string | null
          max_archivos?: number
          nombre: string
          orden?: number
          updated_at?: string
        }
        Update: {
          activa?: boolean
          apartado?: string
          campos?: NonNullable<Json>
          contrato_id?: string
          created_at?: string
          documento_obligatorio?: boolean
          empresa_mandante?: string
          formatos_permitidos?: string[]
          id?: string
          instrucciones?: string | null
          max_archivos?: number
          nombre?: string
          orden?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mandante_plantillas_entrega_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "mandante_contratos"
            referencedColumns: ["id"]
          },
        ]
      }
      mandante_proyectos: {
        Row: {
          administrador_contrato: string | null
          codigo: string
          creado_por: string | null
          created_at: string
          descripcion: string | null
          empresa_mandante: string
          estado: string
          fecha_inicio: string | null
          fecha_termino: string | null
          id: string
          ito_responsable: string | null
          nombre: string
          presupuesto_contractual: number
          ubicacion: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          administrador_contrato?: string | null
          codigo: string
          creado_por?: string | null
          created_at?: string
          descripcion?: string | null
          empresa_mandante: string
          estado?: string
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: string
          ito_responsable?: string | null
          nombre: string
          presupuesto_contractual?: number
          ubicacion?: string | null
          updated_at?: string
        }
        Update: {
          administrador_contrato?: string | null
          codigo?: string
          creado_por?: string | null
          created_at?: string
          descripcion?: string | null
          empresa_mandante?: string
          estado?: string
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: string
          ito_responsable?: string | null
          nombre?: string
          presupuesto_contractual?: number
          ubicacion?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      maquinaria_arriendos: {
        Row: {
          aplica_tarifa_minima: boolean
          contacto_email: string | null
          contacto_nombre: string | null
          contacto_telefono: string | null
          created_at: string
          direccion_obra: string | null
          empresa: string
          empresa_arrendataria: string
          equipo_id: number
          equipo_patente: string | null
          equipo_tipo: string
          estado: string
          fecha_fin: string
          fecha_inicio: string
          id: number
          monto_tarifa_minima: number
          obra_cliente: string | null
          observaciones: string | null
          rut_empresa: string | null
          tarifa_diaria: number
          tarifa_monto: number
          unidad_tarifa: string
          unidad_tarifa_minima: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aplica_tarifa_minima?: boolean
          contacto_email?: string | null
          contacto_nombre?: string | null
          contacto_telefono?: string | null
          created_at?: string
          direccion_obra?: string | null
          empresa: string
          empresa_arrendataria: string
          equipo_id: number
          equipo_patente?: string | null
          equipo_tipo: string
          estado?: string
          fecha_fin: string
          fecha_inicio: string
          id?: number
          monto_tarifa_minima?: number
          obra_cliente?: string | null
          observaciones?: string | null
          rut_empresa?: string | null
          tarifa_diaria?: number
          tarifa_monto?: number
          unidad_tarifa?: string
          unidad_tarifa_minima?: string
          updated_at?: string
        }
        Update: {
          aplica_tarifa_minima?: boolean
          contacto_email?: string | null
          contacto_nombre?: string | null
          contacto_telefono?: string | null
          created_at?: string
          direccion_obra?: string | null
          empresa?: string
          empresa_arrendataria?: string
          equipo_id?: number
          equipo_patente?: string | null
          equipo_tipo?: string
          estado?: string
          fecha_fin?: string
          fecha_inicio?: string
          id?: number
          monto_tarifa_minima?: number
          obra_cliente?: string | null
          observaciones?: string | null
          rut_empresa?: string | null
          tarifa_diaria?: number
          tarifa_monto?: number
          unidad_tarifa?: string
          unidad_tarifa_minima?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "maquinaria_arriendos_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "inventario_maquinaria"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinaria_categorias: {
        Row: {
          creado_en: string
          empresa: string
          id: number
          nombre: string
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          empresa: string
          id?: never
          nombre: string
        }
        Update: {
          creado_en?: string
          empresa?: string
          id?: never
          nombre?: string
        }
        Relationships: []
      }
      maquinaria_cierre_obra_respuestas: {
        Row: {
          accion: string
          empresa: string
          equipos: number[]
          fecha_termino: string
          obra_id: number
          respondido_at: string
          usuario: string
        }
        ComputedFields: never
        Insert: {
          accion: string
          empresa: string
          equipos: number[]
          fecha_termino: string
          obra_id: number
          respondido_at?: string
          usuario: string
        }
        Update: {
          accion?: string
          empresa?: string
          equipos?: number[]
          fecha_termino?: string
          obra_id?: number
          respondido_at?: string
          usuario?: string
        }
        Relationships: [
          {
            foreignKeyName: "maquinaria_cierre_obra_respuestas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maquinaria_cierre_obra_respuestas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "maquinaria_cierre_obra_respuestas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      maquinaria_decisiones_costo: {
        Row: {
          actualizado_at: string
          actualizado_por: string | null
          empresa: string
          equipo_id: number
          fecha: string
          monto: number | null
          motivo: string
          obra_id: number
          periodo_id: number | null
          tarifa_uf: Json | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          actualizado_at?: string
          actualizado_por?: string | null
          empresa: string
          equipo_id: number
          fecha: string
          monto?: number | null
          motivo: string
          obra_id: number
          periodo_id?: number | null
          tarifa_uf?: Json | null
          tipo: string
        }
        Update: {
          actualizado_at?: string
          actualizado_por?: string | null
          empresa?: string
          equipo_id?: number
          fecha?: string
          monto?: number | null
          motivo?: string
          obra_id?: number
          periodo_id?: number | null
          tarifa_uf?: Json | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "maquinaria_decisiones_costo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maquinaria_decisiones_costo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "maquinaria_decisiones_costo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "maquinaria_decisiones_costo_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "maquinaria_periodos_costo"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinaria_estados_historial: {
        Row: {
          cobro_reanudado_desde: string | null
          cobro_suspendido: boolean
          creado_at: string
          desde: string
          empresa: string
          equipo_id: number
          estado: string
          estado_anterior: string | null
          id: number
          motivo: string
          obra_id: number | null
          periodo_id: number | null
          usuario: string | null
        }
        ComputedFields: never
        Insert: {
          cobro_reanudado_desde?: string | null
          cobro_suspendido?: boolean
          creado_at?: string
          desde: string
          empresa: string
          equipo_id: number
          estado: string
          estado_anterior?: string | null
          id?: never
          motivo: string
          obra_id?: number | null
          periodo_id?: number | null
          usuario?: string | null
        }
        Update: {
          cobro_reanudado_desde?: string | null
          cobro_suspendido?: boolean
          creado_at?: string
          desde?: string
          empresa?: string
          equipo_id?: number
          estado?: string
          estado_anterior?: string | null
          id?: never
          motivo?: string
          obra_id?: number | null
          periodo_id?: number | null
          usuario?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "maquinaria_estados_historial_equipo_id_empresa_fkey"
            columns: ["equipo_id", "empresa"]
            isOneToOne: false
            referencedRelation: "inventario_maquinaria"
            referencedColumns: ["id", "empresa"]
          },
          {
            foreignKeyName: "maquinaria_estados_historial_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maquinaria_estados_historial_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "maquinaria_estados_historial_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "maquinaria_estados_historial_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "maquinaria_periodos_costo"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinaria_fallas: {
        Row: {
          causa: string | null
          created_at: string
          descripcion: string
          detuvo_equipo: boolean
          empresa: string
          equipo_id: number
          equipo_patente: string | null
          equipo_tipo: string | null
          fecha: string
          horas_fuera_servicio: number
          id: number
          obra_nombre: string | null
          registrado_por: string | null
          responsable: string | null
          severidad: string
          solucion: string | null
          uso_diario_id: number | null
        }
        ComputedFields: never
        Insert: {
          causa?: string | null
          created_at?: string
          descripcion: string
          detuvo_equipo?: boolean
          empresa: string
          equipo_id: number
          equipo_patente?: string | null
          equipo_tipo?: string | null
          fecha: string
          horas_fuera_servicio?: number
          id?: number
          obra_nombre?: string | null
          registrado_por?: string | null
          responsable?: string | null
          severidad?: string
          solucion?: string | null
          uso_diario_id?: number | null
        }
        Update: {
          causa?: string | null
          created_at?: string
          descripcion?: string
          detuvo_equipo?: boolean
          empresa?: string
          equipo_id?: number
          equipo_patente?: string | null
          equipo_tipo?: string | null
          fecha?: string
          horas_fuera_servicio?: number
          id?: number
          obra_nombre?: string | null
          registrado_por?: string | null
          responsable?: string | null
          severidad?: string
          solucion?: string | null
          uso_diario_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "maquinaria_fallas_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "inventario_maquinaria"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maquinaria_fallas_uso_diario_id_fkey"
            columns: ["uso_diario_id"]
            isOneToOne: false
            referencedRelation: "maquinaria_cargos_diarios"
            referencedColumns: ["reporte_id"]
          },
          {
            foreignKeyName: "maquinaria_fallas_uso_diario_id_fkey"
            columns: ["uso_diario_id"]
            isOneToOne: false
            referencedRelation: "maquinaria_uso_diario"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinaria_grupos: {
        Row: {
          actualizado_en: string
          actualizado_por: string
          descripcion: string
          empresa: string
          historial: NonNullable<Json>
          id: number
          nombre: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          actualizado_por: string
          descripcion?: string
          empresa: string
          historial?: NonNullable<Json>
          id?: never
          nombre: string
        }
        Update: {
          actualizado_en?: string
          actualizado_por?: string
          descripcion?: string
          empresa?: string
          historial?: NonNullable<Json>
          id?: never
          nombre?: string
        }
        Relationships: []
      }
      maquinaria_grupos_equipos: {
        Row: {
          empresa: string
          equipo_id: number
          grupo_id: number
        }
        ComputedFields: never
        Insert: {
          empresa: string
          equipo_id: number
          grupo_id: number
        }
        Update: {
          empresa?: string
          equipo_id?: number
          grupo_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "maquinaria_grupos_equipos_equipo_id_empresa_fkey"
            columns: ["equipo_id", "empresa"]
            isOneToOne: false
            referencedRelation: "inventario_maquinaria"
            referencedColumns: ["id", "empresa"]
          },
          {
            foreignKeyName: "maquinaria_grupos_equipos_grupo_id_empresa_fkey"
            columns: ["grupo_id", "empresa"]
            isOneToOne: false
            referencedRelation: "maquinaria_grupos"
            referencedColumns: ["id", "empresa"]
          },
        ]
      }
      maquinaria_mantenciones: {
        Row: {
          costo: number
          created_at: string
          descripcion: string
          empresa: string
          equipo_id: number
          equipo_patente: string | null
          equipo_tipo: string | null
          fecha: string
          horometro: number | null
          id: number
          obra_nombre: string | null
          proveedor: string | null
          qr_datos: Json | null
          qr_solicitud: string | null
          registrado_por: string | null
          responsable: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          costo?: number
          created_at?: string
          descripcion: string
          empresa: string
          equipo_id: number
          equipo_patente?: string | null
          equipo_tipo?: string | null
          fecha: string
          horometro?: number | null
          id?: number
          obra_nombre?: string | null
          proveedor?: string | null
          qr_datos?: Json | null
          qr_solicitud?: string | null
          registrado_por?: string | null
          responsable?: string | null
          tipo?: string
        }
        Update: {
          costo?: number
          created_at?: string
          descripcion?: string
          empresa?: string
          equipo_id?: number
          equipo_patente?: string | null
          equipo_tipo?: string | null
          fecha?: string
          horometro?: number | null
          id?: number
          obra_nombre?: string | null
          proveedor?: string | null
          qr_datos?: Json | null
          qr_solicitud?: string | null
          registrado_por?: string | null
          responsable?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "maquinaria_mantenciones_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: false
            referencedRelation: "inventario_maquinaria"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinaria_operadores: {
        Row: {
          activo: boolean
          cargo_externo: string | null
          created_at: string
          empresa: string
          equipos_autorizados: number[]
          externo: boolean
          id: string
          nombre: string
          proveedor: string | null
          rut_externo: string | null
          trabajador_id: number | null
          vigente_desde: string | null
          vigente_hasta: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          cargo_externo?: string | null
          created_at?: string
          empresa: string
          equipos_autorizados?: number[]
          externo?: boolean
          id?: string
          nombre: string
          proveedor?: string | null
          rut_externo?: string | null
          trabajador_id?: number | null
          vigente_desde?: string | null
          vigente_hasta?: string | null
        }
        Update: {
          activo?: boolean
          cargo_externo?: string | null
          created_at?: string
          empresa?: string
          equipos_autorizados?: number[]
          externo?: boolean
          id?: string
          nombre?: string
          proveedor?: string | null
          rut_externo?: string | null
          trabajador_id?: number | null
          vigente_desde?: string | null
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "maquinaria_operadores_trabajador_id_fkey"
            columns: ["trabajador_id"]
            isOneToOne: false
            referencedRelation: "maestro_personal"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinaria_partidas_decisiones: {
        Row: {
          actualizado_en: string
          actualizado_por: string
          distribucion: NonNullable<Json>
          empresa: string
          equipo_id: number
          fecha: string
          historial: NonNullable<Json>
          motivo: string
          obra_id: number
          version: number
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          actualizado_por: string
          distribucion: NonNullable<Json>
          empresa: string
          equipo_id: number
          fecha: string
          historial?: NonNullable<Json>
          motivo: string
          obra_id: number
          version?: number
        }
        Update: {
          actualizado_en?: string
          actualizado_por?: string
          distribucion?: NonNullable<Json>
          empresa?: string
          equipo_id?: number
          fecha?: string
          historial?: NonNullable<Json>
          motivo?: string
          obra_id?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "maquinaria_partidas_decisiones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maquinaria_partidas_decisiones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "maquinaria_partidas_decisiones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      maquinaria_periodos_costo: {
        Row: {
          asignacion_id: number | null
          created_at: string
          desde: string
          empresa: string
          equipo_id: number
          equipo_patente: string | null
          equipo_tipo: string | null
          hasta: string | null
          id: number
          obra_id: number
          tarifa: number | null
          tarifa_uf: Json | null
        }
        ComputedFields: never
        Insert: {
          asignacion_id?: number | null
          created_at?: string
          desde: string
          empresa: string
          equipo_id: number
          equipo_patente?: string | null
          equipo_tipo?: string | null
          hasta?: string | null
          id?: never
          obra_id: number
          tarifa?: number | null
          tarifa_uf?: Json | null
        }
        Update: {
          asignacion_id?: number | null
          created_at?: string
          desde?: string
          empresa?: string
          equipo_id?: number
          equipo_patente?: string | null
          equipo_tipo?: string | null
          hasta?: string | null
          id?: never
          obra_id?: number
          tarifa?: number | null
          tarifa_uf?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "maquinaria_periodos_costo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maquinaria_periodos_costo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "maquinaria_periodos_costo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      maquinaria_reporte_config: {
        Row: {
          actualizado_en: string
          codigo: string
          empresa: string
          responsable_id: number | null
          revision: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          codigo?: string
          empresa: string
          responsable_id?: number | null
          revision?: string
        }
        Update: {
          actualizado_en?: string
          codigo?: string
          empresa?: string
          responsable_id?: number | null
          revision?: string
        }
        Relationships: [
          {
            foreignKeyName: "maquinaria_reporte_config_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinaria_reporte_equipo: {
        Row: {
          actualizado_en: string
          empresa: string
          equipo_id: number
          qr_activo: boolean
          unidad: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          empresa: string
          equipo_id: number
          qr_activo?: boolean
          unidad?: string
        }
        Update: {
          actualizado_en?: string
          empresa?: string
          equipo_id?: number
          qr_activo?: boolean
          unidad?: string
        }
        Relationships: [
          {
            foreignKeyName: "maquinaria_reporte_equipo_equipo_id_fkey"
            columns: ["equipo_id"]
            isOneToOne: true
            referencedRelation: "inventario_maquinaria"
            referencedColumns: ["id"]
          },
        ]
      }
      maquinaria_reservas: {
        Row: {
          created_at: string | null
          empresa: string
          equipo_id: string | null
          equipo_patente: string | null
          equipo_tipo: string | null
          estado: string | null
          fecha_fin: string | null
          fecha_inicio: string | null
          id: number
          obra_destino: string | null
          proposito: string | null
          solicitante: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          empresa: string
          equipo_id?: string | null
          equipo_patente?: string | null
          equipo_tipo?: string | null
          estado?: string | null
          fecha_fin?: string | null
          fecha_inicio?: string | null
          id?: number
          obra_destino?: string | null
          proposito?: string | null
          solicitante?: string | null
        }
        Update: {
          created_at?: string | null
          empresa?: string
          equipo_id?: string | null
          equipo_patente?: string | null
          equipo_tipo?: string | null
          estado?: string | null
          fecha_fin?: string | null
          fecha_inicio?: string | null
          id?: number
          obra_destino?: string | null
          proposito?: string | null
          solicitante?: string | null
        }
        Relationships: []
      }
      maquinaria_uf_valores: {
        Row: {
          fecha: string
          fuente: string
          registrado_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          fecha: string
          fuente: string
          registrado_at?: string
          valor: number
        }
        Update: {
          fecha?: string
          fuente?: string
          registrado_at?: string
          valor?: number
        }
        Relationships: []
      }
      maquinaria_uso_diario: {
        Row: {
          cargo_decidido_at: string | null
          cargo_obra_id: number | null
          combustible_cargado: number | null
          created_at: string | null
          empresa: string
          equipo_id: string | null
          equipo_patente: string | null
          equipo_tipo: string | null
          fecha: string | null
          horas_trabajadas: number | null
          horometro_final: number | null
          horometro_inicial: number | null
          id: number
          obra_cargo_diario: string | null
          obra_nombre: string | null
          observaciones: string | null
          operador: string | null
          operador_id: string | null
          registrado_por: string | null
          reporte_datos: Json | null
          solicitud_id: string | null
          tarifa_diaria_aplicada: number | null
          tarifa_uf: Json | null
        }
        ComputedFields: never
        Insert: {
          cargo_decidido_at?: string | null
          cargo_obra_id?: number | null
          combustible_cargado?: number | null
          created_at?: string | null
          empresa: string
          equipo_id?: string | null
          equipo_patente?: string | null
          equipo_tipo?: string | null
          fecha?: string | null
          horas_trabajadas?: number | null
          horometro_final?: number | null
          horometro_inicial?: number | null
          id?: number
          obra_cargo_diario?: string | null
          obra_nombre?: string | null
          observaciones?: string | null
          operador?: string | null
          operador_id?: string | null
          registrado_por?: string | null
          reporte_datos?: Json | null
          solicitud_id?: string | null
          tarifa_diaria_aplicada?: number | null
          tarifa_uf?: Json | null
        }
        Update: {
          cargo_decidido_at?: string | null
          cargo_obra_id?: number | null
          combustible_cargado?: number | null
          created_at?: string | null
          empresa?: string
          equipo_id?: string | null
          equipo_patente?: string | null
          equipo_tipo?: string | null
          fecha?: string | null
          horas_trabajadas?: number | null
          horometro_final?: number | null
          horometro_inicial?: number | null
          id?: number
          obra_cargo_diario?: string | null
          obra_nombre?: string | null
          observaciones?: string | null
          operador?: string | null
          operador_id?: string | null
          registrado_por?: string | null
          reporte_datos?: Json | null
          solicitud_id?: string | null
          tarifa_diaria_aplicada?: number | null
          tarifa_uf?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "maquinaria_uso_diario_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "maquinaria_operadores"
            referencedColumns: ["id"]
          },
        ]
      }
      notificaciones_dispositivos: {
        Row: {
          activo: boolean
          app_version: string | null
          auth_user_id: string
          created_at: string
          dispositivo_id: string
          empresa: string
          expo_push_token: string
          id: string
          perfil_id: string
          plataforma: string
          ultimo_acceso_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          app_version?: string | null
          auth_user_id: string
          created_at?: string
          dispositivo_id: string
          empresa: string
          expo_push_token: string
          id?: string
          perfil_id: string
          plataforma: string
          ultimo_acceso_at?: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          app_version?: string | null
          auth_user_id?: string
          created_at?: string
          dispositivo_id?: string
          empresa?: string
          expo_push_token?: string
          id?: string
          perfil_id?: string
          plataforma?: string
          ultimo_acceso_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      notificaciones_entregas: {
        Row: {
          allocation_notice_key: string | null
          asunto: string | null
          canal: string
          created_at: string
          destinatario: string | null
          empresa: string
          enviada_at: string | null
          error_detalle: string | null
          estado: string
          evento_codigo: string
          id: number
          leida_at: string | null
          obra_nombre: string | null
          payload: NonNullable<Json>
          programada_para: string | null
          regla_id: string | null
          role_route_key: string | null
        }
        ComputedFields: never
        Insert: {
          allocation_notice_key?: string | null
          asunto?: string | null
          canal: string
          created_at?: string
          destinatario?: string | null
          empresa: string
          enviada_at?: string | null
          error_detalle?: string | null
          estado?: string
          evento_codigo: string
          id?: number
          leida_at?: string | null
          obra_nombre?: string | null
          payload?: NonNullable<Json>
          programada_para?: string | null
          regla_id?: string | null
          role_route_key?: string | null
        }
        Update: {
          allocation_notice_key?: string | null
          asunto?: string | null
          canal?: string
          created_at?: string
          destinatario?: string | null
          empresa?: string
          enviada_at?: string | null
          error_detalle?: string | null
          estado?: string
          evento_codigo?: string
          id?: number
          leida_at?: string | null
          obra_nombre?: string | null
          payload?: NonNullable<Json>
          programada_para?: string | null
          regla_id?: string | null
          role_route_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notificaciones_entregas_regla_id_fkey"
            columns: ["regla_id"]
            isOneToOne: false
            referencedRelation: "notificaciones_reglas"
            referencedColumns: ["id"]
          },
        ]
      }
      notificaciones_lecturas: {
        Row: {
          auth_user_id: string
          entrega_id: number
          leida_at: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id: string
          entrega_id: number
          leida_at?: string
        }
        Update: {
          auth_user_id?: string
          entrega_id?: number
          leida_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificaciones_lecturas_entrega_id_fkey"
            columns: ["entrega_id"]
            isOneToOne: false
            referencedRelation: "notificaciones_entregas"
            referencedColumns: ["id"]
          },
        ]
      }
      notificaciones_push_entregas: {
        Row: {
          created_at: string
          dispositivo_id: string
          entrega_id: number
          enviada_at: string | null
          error_detalle: string | null
          estado: string
          expo_ticket_id: string | null
          id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dispositivo_id: string
          entrega_id: number
          enviada_at?: string | null
          error_detalle?: string | null
          estado?: string
          expo_ticket_id?: string | null
          id?: number
        }
        Update: {
          created_at?: string
          dispositivo_id?: string
          entrega_id?: number
          enviada_at?: string | null
          error_detalle?: string | null
          estado?: string
          expo_ticket_id?: string | null
          id?: number
        }
        Relationships: [
          {
            foreignKeyName: "notificaciones_push_entregas_dispositivo_id_fkey"
            columns: ["dispositivo_id"]
            isOneToOne: false
            referencedRelation: "notificaciones_dispositivos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificaciones_push_entregas_entrega_id_fkey"
            columns: ["entrega_id"]
            isOneToOne: false
            referencedRelation: "notificaciones_entregas"
            referencedColumns: ["id"]
          },
        ]
      }
      notificaciones_reglas: {
        Row: {
          activa: boolean
          canal_email: boolean
          canal_plataforma: boolean
          canal_push: boolean
          condiciones: NonNullable<Json>
          correos_adicionales: NonNullable<Json>
          creado_por: string | null
          created_at: string
          descripcion: string | null
          destinatarios_roles: NonNullable<Json>
          destinatarios_usuarios: NonNullable<Json>
          dias_anticipacion: number | null
          empresa: string
          evento_codigo: string
          frecuencia: string
          hora_envio: string | null
          id: string
          modulo: string
          nombre: string
          obra_nombre: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          canal_email?: boolean
          canal_plataforma?: boolean
          canal_push?: boolean
          condiciones?: NonNullable<Json>
          correos_adicionales?: NonNullable<Json>
          creado_por?: string | null
          created_at?: string
          descripcion?: string | null
          destinatarios_roles?: NonNullable<Json>
          destinatarios_usuarios?: NonNullable<Json>
          dias_anticipacion?: number | null
          empresa: string
          evento_codigo: string
          frecuencia?: string
          hora_envio?: string | null
          id?: string
          modulo: string
          nombre: string
          obra_nombre?: string | null
          updated_at?: string
        }
        Update: {
          activa?: boolean
          canal_email?: boolean
          canal_plataforma?: boolean
          canal_push?: boolean
          condiciones?: NonNullable<Json>
          correos_adicionales?: NonNullable<Json>
          creado_por?: string | null
          created_at?: string
          descripcion?: string | null
          destinatarios_roles?: NonNullable<Json>
          destinatarios_usuarios?: NonNullable<Json>
          dias_anticipacion?: number | null
          empresa?: string
          evento_codigo?: string
          frecuencia?: string
          hora_envio?: string | null
          id?: string
          modulo?: string
          nombre?: string
          obra_nombre?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      obra_costos_proyectados: {
        Row: {
          created_at: string
          empresa: string
          id: string
          nombre_item: string
          obra_id: number
          partida: string
          partida_id: number | null
          periodicidad: string
          precio_unitario_insumo: number
          tarifa_tiempo_dia: number
          tasa_rendimiento_insumo: number
          tipo_proyeccion: string
          unidad_insumo: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          empresa: string
          id?: string
          nombre_item: string
          obra_id: number
          partida: string
          partida_id?: number | null
          periodicidad?: string
          precio_unitario_insumo?: number
          tarifa_tiempo_dia?: number
          tasa_rendimiento_insumo?: number
          tipo_proyeccion: string
          unidad_insumo?: string | null
        }
        Update: {
          created_at?: string
          empresa?: string
          id?: string
          nombre_item?: string
          obra_id?: number
          partida?: string
          partida_id?: number | null
          periodicidad?: string
          precio_unitario_insumo?: number
          tarifa_tiempo_dia?: number
          tasa_rendimiento_insumo?: number
          tipo_proyeccion?: string
          unidad_insumo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_costos_proyectados_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_costos_proyectados_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_costos_proyectados_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      obra_cuadrilla_vigencias: {
        Row: {
          anterior: NonNullable<Json>
          cuadrilla_id: number
          desde: string
          empresa: string
          miembros: NonNullable<Json>
          motivo: string
          obra_id: number
          registrado_en: string
          registrado_por: string
          version: number
        }
        ComputedFields: never
        Insert: {
          anterior: NonNullable<Json>
          cuadrilla_id: number
          desde: string
          empresa: string
          miembros: NonNullable<Json>
          motivo: string
          obra_id: number
          registrado_en?: string
          registrado_por: string
          version: number
        }
        Update: {
          anterior?: NonNullable<Json>
          cuadrilla_id?: number
          desde?: string
          empresa?: string
          miembros?: NonNullable<Json>
          motivo?: string
          obra_id?: number
          registrado_en?: string
          registrado_por?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "obra_cuadrilla_vigencias_cuadrilla_id_fkey"
            columns: ["cuadrilla_id"]
            isOneToOne: false
            referencedRelation: "obra_cuadrillas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_cuadrilla_vigencias_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_cuadrilla_vigencias_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_cuadrilla_vigencias_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      obra_cuadrillas: {
        Row: {
          created_at: string
          empresa: string
          especialidad: string | null
          id: number
          lider: string | null
          miembros: NonNullable<Json>
          nombre: string
          obra_id: number | null
          obra_nombre: string
          updated_at: string
          usuarios: string[]
          version_integrantes: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          empresa: string
          especialidad?: string | null
          id?: number
          lider?: string | null
          miembros?: NonNullable<Json>
          nombre: string
          obra_id?: number | null
          obra_nombre: string
          updated_at?: string
          usuarios?: string[]
          version_integrantes?: number
        }
        Update: {
          created_at?: string
          empresa?: string
          especialidad?: string | null
          id?: number
          lider?: string | null
          miembros?: NonNullable<Json>
          nombre?: string
          obra_id?: number | null
          obra_nombre?: string
          updated_at?: string
          usuarios?: string[]
          version_integrantes?: number
        }
        Relationships: [
          {
            foreignKeyName: "obra_cuadrillas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_cuadrillas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_cuadrillas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      obra_dias_sin_trabajo: {
        Row: {
          creado_por: string | null
          created_at: string
          detalle: string | null
          empresa: string
          fecha: string
          id: number
          motivo: string
          obra_id: number
          partida_id: number | null
        }
        ComputedFields: never
        Insert: {
          creado_por?: string | null
          created_at?: string
          detalle?: string | null
          empresa: string
          fecha: string
          id?: number
          motivo: string
          obra_id: number
          partida_id?: number | null
        }
        Update: {
          creado_por?: string | null
          created_at?: string
          detalle?: string | null
          empresa?: string
          fecha?: string
          id?: number
          motivo?: string
          obra_id?: number
          partida_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_dias_sin_trabajo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_dias_sin_trabajo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_dias_sin_trabajo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_dias_sin_trabajo_partida_id_fkey"
            columns: ["partida_id"]
            isOneToOne: false
            referencedRelation: "partidas_obra"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_equipos_cuadrilla: {
        Row: {
          cuadrilla_id: number | null
          desde: string
          empresa: string
          equipo_id: number
          id: number
          motivo: string
          obra_id: number
          registrado_en: string
          registrado_por: string
        }
        ComputedFields: never
        Insert: {
          cuadrilla_id?: number | null
          desde: string
          empresa: string
          equipo_id: number
          id?: never
          motivo: string
          obra_id: number
          registrado_en?: string
          registrado_por: string
        }
        Update: {
          cuadrilla_id?: number | null
          desde?: string
          empresa?: string
          equipo_id?: number
          id?: never
          motivo?: string
          obra_id?: number
          registrado_en?: string
          registrado_por?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_equipos_cuadrilla_cuadrilla_id_fkey"
            columns: ["cuadrilla_id"]
            isOneToOne: false
            referencedRelation: "obra_cuadrillas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_equipos_cuadrilla_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_equipos_cuadrilla_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_equipos_cuadrilla_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      obra_formularios_qr: {
        Row: {
          activo: boolean
          created_at: string
          obra_id: number
          token: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          obra_id: number
          token?: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          obra_id?: number
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_formularios_qr_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: true
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_formularios_qr_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: true
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_formularios_qr_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: true
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      obra_jornada_recalculos: {
        Row: {
          anterior: NonNullable<Json>
          marcaje_id: number
          posterior: NonNullable<Json>
          version_id: number
        }
        ComputedFields: never
        Insert: {
          anterior: NonNullable<Json>
          marcaje_id: number
          posterior: NonNullable<Json>
          version_id: number
        }
        Update: {
          anterior?: NonNullable<Json>
          marcaje_id?: number
          posterior?: NonNullable<Json>
          version_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "obra_jornada_recalculos_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "obra_jornadas_historial"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_jornadas_historial: {
        Row: {
          actor: string | null
          autor: string
          desde: string
          empresa: string
          id: number
          jornada: NonNullable<Json>
          motivo: string
          obra_id: number
          recalculados: number
          registrado_at: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          autor: string
          desde: string
          empresa: string
          id?: never
          jornada: NonNullable<Json>
          motivo: string
          obra_id: number
          recalculados?: number
          registrado_at?: string
        }
        Update: {
          actor?: string | null
          autor?: string
          desde?: string
          empresa?: string
          id?: never
          jornada?: NonNullable<Json>
          motivo?: string
          obra_id?: number
          recalculados?: number
          registrado_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_jornadas_historial_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_jornadas_historial_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_jornadas_historial_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      obra_liquidaciones: {
        Row: {
          created_at: string
          criterio_imputacion: string | null
          dias_imputados: number
          empresa: string
          id: number
          monto_liquidacion_total: number
          monto_real: number
          nomina_id: number | null
          nomina_item_id: number | null
          num_folio: string | null
          obra_id: number | null
          obra_nombre: string
          partida: string | null
          periodo: string
          porcentaje_imputacion: number
          trabajador: string
          trabajador_id: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criterio_imputacion?: string | null
          dias_imputados?: number
          empresa: string
          id?: number
          monto_liquidacion_total?: number
          monto_real?: number
          nomina_id?: number | null
          nomina_item_id?: number | null
          num_folio?: string | null
          obra_id?: number | null
          obra_nombre: string
          partida?: string | null
          periodo: string
          porcentaje_imputacion?: number
          trabajador: string
          trabajador_id?: number | null
        }
        Update: {
          created_at?: string
          criterio_imputacion?: string | null
          dias_imputados?: number
          empresa?: string
          id?: number
          monto_liquidacion_total?: number
          monto_real?: number
          nomina_id?: number | null
          nomina_item_id?: number | null
          num_folio?: string | null
          obra_id?: number | null
          obra_nombre?: string
          partida?: string | null
          periodo?: string
          porcentaje_imputacion?: number
          trabajador?: string
          trabajador_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_liquidaciones_nomina_id_fkey"
            columns: ["nomina_id"]
            isOneToOne: false
            referencedRelation: "rrhh_nominas_mensuales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_liquidaciones_nomina_item_id_fkey"
            columns: ["nomina_item_id"]
            isOneToOne: false
            referencedRelation: "rrhh_nomina_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_liquidaciones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_liquidaciones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_liquidaciones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_liquidaciones_trabajador_id_fkey"
            columns: ["trabajador_id"]
            isOneToOne: false
            referencedRelation: "maestro_personal"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_liquidaciones_partidas: {
        Row: {
          created_at: string
          criterio: string
          cuadrilla_id: number | null
          cuadrilla_nombre: string | null
          empresa: string
          id: number
          liquidacion_id: number
          monto_imputado: number
          nomina_id: number
          nomina_item_id: number
          obra_id: number
          partida: string
          partida_id: number | null
          ponderador: number
          porcentaje_imputacion: number
          trabajador_id: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criterio: string
          cuadrilla_id?: number | null
          cuadrilla_nombre?: string | null
          empresa: string
          id?: number
          liquidacion_id: number
          monto_imputado?: number
          nomina_id: number
          nomina_item_id: number
          obra_id: number
          partida: string
          partida_id?: number | null
          ponderador?: number
          porcentaje_imputacion?: number
          trabajador_id?: number | null
        }
        Update: {
          created_at?: string
          criterio?: string
          cuadrilla_id?: number | null
          cuadrilla_nombre?: string | null
          empresa?: string
          id?: number
          liquidacion_id?: number
          monto_imputado?: number
          nomina_id?: number
          nomina_item_id?: number
          obra_id?: number
          partida?: string
          partida_id?: number | null
          ponderador?: number
          porcentaje_imputacion?: number
          trabajador_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_liquidaciones_partidas_cuadrilla_id_fkey"
            columns: ["cuadrilla_id"]
            isOneToOne: false
            referencedRelation: "obra_cuadrillas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_liquidaciones_partidas_liquidacion_id_fkey"
            columns: ["liquidacion_id"]
            isOneToOne: false
            referencedRelation: "obra_liquidaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_liquidaciones_partidas_nomina_id_fkey"
            columns: ["nomina_id"]
            isOneToOne: false
            referencedRelation: "rrhh_nominas_mensuales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_liquidaciones_partidas_nomina_item_id_fkey"
            columns: ["nomina_item_id"]
            isOneToOne: false
            referencedRelation: "rrhh_nomina_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_liquidaciones_partidas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_liquidaciones_partidas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_liquidaciones_partidas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_liquidaciones_partidas_partida_id_fkey"
            columns: ["partida_id"]
            isOneToOne: false
            referencedRelation: "partidas_obra"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_liquidaciones_partidas_trabajador_id_fkey"
            columns: ["trabajador_id"]
            isOneToOne: false
            referencedRelation: "maestro_personal"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_paralizaciones: {
        Row: {
          alcance: string
          alcance_detalle: string | null
          creado_por: string | null
          creado_por_nombre: string | null
          created_at: string
          da_plazo: boolean
          detalle: string | null
          dias_equivalentes: number | null
          empresa: string
          estado: string
          fecha: string
          fecha_hasta: string
          folio_libro: string | null
          hora_desde: string | null
          hora_hasta: string | null
          horas: number
          horas_jornada: number
          id: number
          modalidad: string
          moneda: string
          monto: number | null
          monto_hora: number
          motivo: string
          obra_id: number
          origen: string
          partida_id: number | null
          resolucion_detalle: string | null
          responsable: string
          resuelto_el: string | null
          resuelto_por: string | null
          resuelto_por_nombre: string | null
          se_cobra: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alcance?: string
          alcance_detalle?: string | null
          creado_por?: string | null
          creado_por_nombre?: string | null
          created_at?: string
          da_plazo?: boolean
          detalle?: string | null
          dias_equivalentes?: never
          empresa: string
          estado?: string
          fecha: string
          fecha_hasta: string
          folio_libro?: string | null
          hora_desde?: string | null
          hora_hasta?: string | null
          horas: number
          horas_jornada: number
          id?: number
          modalidad: string
          moneda?: string
          monto?: never
          monto_hora?: number
          motivo: string
          obra_id: number
          origen?: string
          partida_id?: number | null
          resolucion_detalle?: string | null
          responsable: string
          resuelto_el?: string | null
          resuelto_por?: string | null
          resuelto_por_nombre?: string | null
          se_cobra?: boolean
          updated_at?: string
        }
        Update: {
          alcance?: string
          alcance_detalle?: string | null
          creado_por?: string | null
          creado_por_nombre?: string | null
          created_at?: string
          da_plazo?: boolean
          detalle?: string | null
          dias_equivalentes?: never
          empresa?: string
          estado?: string
          fecha?: string
          fecha_hasta?: string
          folio_libro?: string | null
          hora_desde?: string | null
          hora_hasta?: string | null
          horas?: number
          horas_jornada?: number
          id?: number
          modalidad?: string
          moneda?: string
          monto?: never
          monto_hora?: number
          motivo?: string
          obra_id?: number
          origen?: string
          partida_id?: number | null
          resolucion_detalle?: string | null
          responsable?: string
          resuelto_el?: string | null
          resuelto_por?: string | null
          resuelto_por_nombre?: string | null
          se_cobra?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_paralizaciones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_paralizaciones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_paralizaciones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_paralizaciones_partida_id_fkey"
            columns: ["partida_id"]
            isOneToOne: false
            referencedRelation: "partidas_obra"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_periodo_cargos: {
        Row: {
          actualizado_en: string
          actualizado_por: string
          desde: string | null
          empresa: string
          hasta: string | null
          historial: NonNullable<Json>
          obra_id: number
          version: number
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          actualizado_por: string
          desde?: string | null
          empresa: string
          hasta?: string | null
          historial?: NonNullable<Json>
          obra_id: number
          version?: number
        }
        Update: {
          actualizado_en?: string
          actualizado_por?: string
          desde?: string | null
          empresa?: string
          hasta?: string | null
          historial?: NonNullable<Json>
          obra_id?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "obra_periodo_cargos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_periodo_cargos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_periodo_cargos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      obra_presupuestos: {
        Row: {
          created_at: string | null
          empresa: string | null
          flujo_caja_ajustes: NonNullable<Json>
          id: number
          obra_nombre: string
          presupuesto_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          empresa?: string | null
          flujo_caja_ajustes?: NonNullable<Json>
          id?: number
          obra_nombre: string
          presupuesto_id: number
        }
        Update: {
          created_at?: string | null
          empresa?: string | null
          flujo_caja_ajustes?: NonNullable<Json>
          id?: number
          obra_nombre?: string
          presupuesto_id?: number
        }
        Relationships: []
      }
      obra_termino_trabajos: {
        Row: {
          actualizado_en: string
          alcance: NonNullable<Json>
          empresa: string
          estado: string
          fecha_calculada: string | null
          fecha_termino: string | null
          obra_id: number
          partidas_completas: number
          partidas_total: number
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          alcance?: NonNullable<Json>
          empresa: string
          estado: string
          fecha_calculada?: string | null
          fecha_termino?: string | null
          obra_id: number
          partidas_completas?: number
          partidas_total?: number
        }
        Update: {
          actualizado_en?: string
          alcance?: NonNullable<Json>
          empresa?: string
          estado?: string
          fecha_calculada?: string | null
          fecha_termino?: string | null
          obra_id?: number
          partidas_completas?: number
          partidas_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "obra_termino_trabajos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_termino_trabajos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_termino_trabajos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      obra_trello_vinculos: {
        Row: {
          activa: boolean
          empresa: string
          estado: string
          obra_id: number
          tablero_id: string
          tarjeta_id: string
          tarjeta_url: string
          ultima_sincronizacion: string | null
          ultimo_error: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          empresa: string
          estado?: string
          obra_id: number
          tablero_id: string
          tarjeta_id: string
          tarjeta_url: string
          ultima_sincronizacion?: string | null
          ultimo_error?: string | null
          updated_at?: string
        }
        Update: {
          activa?: boolean
          empresa?: string
          estado?: string
          obra_id?: number
          tablero_id?: string
          tarjeta_id?: string
          tarjeta_url?: string
          ultima_sincronizacion?: string | null
          ultimo_error?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_trello_vinculos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: true
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_trello_vinculos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: true
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_trello_vinculos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: true
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      obras: {
        Row: {
          admin_contrato: string | null
          administrador: string | null
          area: string | null
          asistencia_token: string
          centro_gestion_id: number | null
          centro_trabajo_id: number | null
          cliente: string | null
          cliente_email: string | null
          cliente_telefono: string | null
          created_at: string | null
          empresa: string | null
          estado: string | null
          fecha_inicio_real: string | null
          fecha_termino_estimada: string | null
          fecha_termino_real: string | null
          id: number
          imagen_base64: string | null
          jornada_ordinaria_horas: number
          jornada_semanal: Json | null
          jornadas_historial: NonNullable<Json>
          latitud: number | null
          link: string | null
          longitud: number | null
          margen_presupuestado_pct: number | null
          motivo_cierre: string | null
          nombre: string
          oficina_tecnica: string | null
          presupuesto_costo_control: number | null
          prevencionista: string | null
          radio_cobertura_m: number | null
          tarifa_paralizacion_hora: number | null
          tarifa_paralizacion_moneda: string
          tipo: string | null
          ubicacion: string | null
        }
        ComputedFields: never
        Insert: {
          admin_contrato?: string | null
          administrador?: string | null
          area?: string | null
          asistencia_token?: string
          centro_gestion_id?: number | null
          centro_trabajo_id?: number | null
          cliente?: string | null
          cliente_email?: string | null
          cliente_telefono?: string | null
          created_at?: string | null
          empresa?: string | null
          estado?: string | null
          fecha_inicio_real?: string | null
          fecha_termino_estimada?: string | null
          fecha_termino_real?: string | null
          id?: number
          imagen_base64?: string | null
          jornada_ordinaria_horas?: number
          jornada_semanal?: Json | null
          jornadas_historial?: NonNullable<Json>
          latitud?: number | null
          link?: string | null
          longitud?: number | null
          margen_presupuestado_pct?: number | null
          motivo_cierre?: string | null
          nombre: string
          oficina_tecnica?: string | null
          presupuesto_costo_control?: number | null
          prevencionista?: string | null
          radio_cobertura_m?: number | null
          tarifa_paralizacion_hora?: number | null
          tarifa_paralizacion_moneda?: string
          tipo?: string | null
          ubicacion?: string | null
        }
        Update: {
          admin_contrato?: string | null
          administrador?: string | null
          area?: string | null
          asistencia_token?: string
          centro_gestion_id?: number | null
          centro_trabajo_id?: number | null
          cliente?: string | null
          cliente_email?: string | null
          cliente_telefono?: string | null
          created_at?: string | null
          empresa?: string | null
          estado?: string | null
          fecha_inicio_real?: string | null
          fecha_termino_estimada?: string | null
          fecha_termino_real?: string | null
          id?: number
          imagen_base64?: string | null
          jornada_ordinaria_horas?: number
          jornada_semanal?: Json | null
          jornadas_historial?: NonNullable<Json>
          latitud?: number | null
          link?: string | null
          longitud?: number | null
          margen_presupuestado_pct?: number | null
          motivo_cierre?: string | null
          nombre?: string
          oficina_tecnica?: string | null
          presupuesto_costo_control?: number | null
          prevencionista?: string | null
          radio_cobertura_m?: number | null
          tarifa_paralizacion_hora?: number | null
          tarifa_paralizacion_moneda?: string
          tipo?: string | null
          ubicacion?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "obras_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obras_centro_trabajo_id_fkey"
            columns: ["centro_trabajo_id"]
            isOneToOne: false
            referencedRelation: "rrhh_centros_trabajo"
            referencedColumns: ["id"]
          },
        ]
      }
      ox_consultas_modulo: {
        Row: {
          auth_user_id: string
          created_at: string
          empresa: string
          ia_consumo_id: string | null
          id: string
          modulo: string
          pregunta: string
          respuesta: NonNullable<Json>
          usuario: string | null
        }
        ComputedFields: never
        Insert: {
          auth_user_id: string
          created_at?: string
          empresa: string
          ia_consumo_id?: string | null
          id?: string
          modulo: string
          pregunta: string
          respuesta?: NonNullable<Json>
          usuario?: string | null
        }
        Update: {
          auth_user_id?: string
          created_at?: string
          empresa?: string
          ia_consumo_id?: string | null
          id?: string
          modulo?: string
          pregunta?: string
          respuesta?: NonNullable<Json>
          usuario?: string | null
        }
        Relationships: []
      }
      partidas_obra: {
        Row: {
          avance_depende_de: number | null
          avance_referencia_propia: boolean
          cambio_pu_clp: number | null
          cantidad_presupuestada: number | null
          codigo: string | null
          costo_por_dia: number | null
          created_at: string | null
          desfase_dias: number
          empresa: string
          es_titulo: boolean
          fecha_inicio: string | null
          fecha_termino: string | null
          id: number
          moneda_pu: string
          nivel: number
          obra_id: number
          obra_nombre: string | null
          orden: number
          parent_codigo: string | null
          partida: string
          predecesora: string | null
          presupuesto_item_id: number | null
          pu_original: number | null
          rendimiento_meta: number | null
          tipo_item: string
          tipo_relacion: string
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          avance_depende_de?: number | null
          avance_referencia_propia?: boolean
          cambio_pu_clp?: number | null
          cantidad_presupuestada?: number | null
          codigo?: string | null
          costo_por_dia?: number | null
          created_at?: string | null
          desfase_dias?: number
          empresa: string
          es_titulo?: boolean
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: number
          moneda_pu?: string
          nivel?: number
          obra_id: number
          obra_nombre?: string | null
          orden?: number
          parent_codigo?: string | null
          partida: string
          predecesora?: string | null
          presupuesto_item_id?: number | null
          pu_original?: number | null
          rendimiento_meta?: number | null
          tipo_item?: string
          tipo_relacion?: string
          unidad?: string | null
        }
        Update: {
          avance_depende_de?: number | null
          avance_referencia_propia?: boolean
          cambio_pu_clp?: number | null
          cantidad_presupuestada?: number | null
          codigo?: string | null
          costo_por_dia?: number | null
          created_at?: string | null
          desfase_dias?: number
          empresa?: string
          es_titulo?: boolean
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: number
          moneda_pu?: string
          nivel?: number
          obra_id?: number
          obra_nombre?: string | null
          orden?: number
          parent_codigo?: string | null
          partida?: string
          predecesora?: string | null
          presupuesto_item_id?: number | null
          pu_original?: number | null
          rendimiento_meta?: number | null
          tipo_item?: string
          tipo_relacion?: string
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partidas_obra_avance_depende_de_fkey"
            columns: ["avance_depende_de"]
            isOneToOne: false
            referencedRelation: "partidas_obra"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partidas_obra_empresa_obra_nombre_fkey"
            columns: ["empresa", "obra_nombre"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["empresa", "nombre"]
          },
          {
            foreignKeyName: "partidas_obra_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partidas_obra_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "partidas_obra_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "partidas_obra_presupuesto_item_id_fkey"
            columns: ["presupuesto_item_id"]
            isOneToOne: false
            referencedRelation: "presupuestos_items"
            referencedColumns: ["id"]
          },
        ]
      }
      planificacion_cronogramas: {
        Row: {
          codigo: string | null
          created_at: string | null
          duracion: number | null
          estado: string | null
          fecha_fin: string
          fecha_inicio: string
          id: number
          porcentaje_avance: number | null
          predecesora: string | null
          presupuesto_id: number | null
          presupuesto_item_id: number | null
          responsable: string | null
          tarea: string
        }
        ComputedFields: never
        Insert: {
          codigo?: string | null
          created_at?: string | null
          duracion?: number | null
          estado?: string | null
          fecha_fin: string
          fecha_inicio: string
          id?: number
          porcentaje_avance?: number | null
          predecesora?: string | null
          presupuesto_id?: number | null
          presupuesto_item_id?: number | null
          responsable?: string | null
          tarea: string
        }
        Update: {
          codigo?: string | null
          created_at?: string | null
          duracion?: number | null
          estado?: string | null
          fecha_fin?: string
          fecha_inicio?: string
          id?: number
          porcentaje_avance?: number | null
          predecesora?: string | null
          presupuesto_id?: number | null
          presupuesto_item_id?: number | null
          responsable?: string | null
          tarea?: string
        }
        Relationships: [
          {
            foreignKeyName: "planificacion_cronogramas_presupuesto_id_fkey"
            columns: ["presupuesto_id"]
            isOneToOne: false
            referencedRelation: "presupuestos_proyectos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planificacion_cronogramas_presupuesto_item_id_fkey"
            columns: ["presupuesto_item_id"]
            isOneToOne: false
            referencedRelation: "presupuestos_items"
            referencedColumns: ["id"]
          },
        ]
      }
      planificacion_tareas: {
        Row: {
          codigo: string | null
          created_at: string | null
          duracion: number | null
          empresa: string
          estado: string | null
          fecha_fin: string
          fecha_inicio: string
          id: number
          obra_nombre: string | null
          porcentaje_avance: number | null
          predecesora: string | null
          responsable: string | null
          tarea: string
        }
        ComputedFields: never
        Insert: {
          codigo?: string | null
          created_at?: string | null
          duracion?: number | null
          empresa: string
          estado?: string | null
          fecha_fin: string
          fecha_inicio: string
          id?: number
          obra_nombre?: string | null
          porcentaje_avance?: number | null
          predecesora?: string | null
          responsable?: string | null
          tarea: string
        }
        Update: {
          codigo?: string | null
          created_at?: string | null
          duracion?: number | null
          empresa?: string
          estado?: string | null
          fecha_fin?: string
          fecha_inicio?: string
          id?: number
          obra_nombre?: string | null
          porcentaje_avance?: number | null
          predecesora?: string | null
          responsable?: string | null
          tarea?: string
        }
        Relationships: [
          {
            foreignKeyName: "planificacion_tareas_empresa_obra_nombre_fkey"
            columns: ["empresa", "obra_nombre"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["empresa", "nombre"]
          },
        ]
      }
      predicciones_obra_historial: {
        Row: {
          confianza: string | null
          confianza_datos: number
          costo_final_predicho: number | null
          costo_final_real: number | null
          cpi: number | null
          creado_por: string | null
          created_at: string
          empresa: string
          error_costo_pct: number | null
          error_plazo_dias: number | null
          estado_validacion: string
          fecha_corte: string
          fecha_termino_optimista: string | null
          fecha_termino_pesimista: string | null
          fecha_termino_predicha: string
          fecha_termino_real: string | null
          id: number
          modo: string
          obra_id: number
          obra_nombre: string
          origen: string
          spi: number | null
          validada_at: string | null
          validado_por: string | null
        }
        ComputedFields: never
        Insert: {
          confianza?: string | null
          confianza_datos?: number
          costo_final_predicho?: number | null
          costo_final_real?: number | null
          cpi?: number | null
          creado_por?: string | null
          created_at?: string
          empresa: string
          error_costo_pct?: number | null
          error_plazo_dias?: number | null
          estado_validacion?: string
          fecha_corte: string
          fecha_termino_optimista?: string | null
          fecha_termino_pesimista?: string | null
          fecha_termino_predicha: string
          fecha_termino_real?: string | null
          id?: number
          modo?: string
          obra_id: number
          obra_nombre: string
          origen?: string
          spi?: number | null
          validada_at?: string | null
          validado_por?: string | null
        }
        Update: {
          confianza?: string | null
          confianza_datos?: number
          costo_final_predicho?: number | null
          costo_final_real?: number | null
          cpi?: number | null
          creado_por?: string | null
          created_at?: string
          empresa?: string
          error_costo_pct?: number | null
          error_plazo_dias?: number | null
          estado_validacion?: string
          fecha_corte?: string
          fecha_termino_optimista?: string | null
          fecha_termino_pesimista?: string | null
          fecha_termino_predicha?: string
          fecha_termino_real?: string | null
          id?: number
          modo?: string
          obra_id?: number
          obra_nombre?: string
          origen?: string
          spi?: number | null
          validada_at?: string | null
          validado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "predicciones_obra_historial_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "predicciones_obra_historial_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "predicciones_obra_historial_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      presupuestos_costos_indirectos: {
        Row: {
          codigo_origen: string | null
          concepto: string
          created_at: string | null
          id: number
          origen_importacion: string
          presupuesto_id: number | null
          tipo: string | null
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          codigo_origen?: string | null
          concepto: string
          created_at?: string | null
          id?: number
          origen_importacion?: string
          presupuesto_id?: number | null
          tipo?: string | null
          valor?: number | null
        }
        Update: {
          codigo_origen?: string | null
          concepto?: string
          created_at?: string | null
          id?: number
          origen_importacion?: string
          presupuesto_id?: number | null
          tipo?: string | null
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "presupuestos_costos_indirectos_presupuesto_id_fkey"
            columns: ["presupuesto_id"]
            isOneToOne: false
            referencedRelation: "presupuestos_proyectos"
            referencedColumns: ["id"]
          },
        ]
      }
      presupuestos_items: {
        Row: {
          avance_depende_de: number | null
          cantidad: number | null
          codigo: string | null
          codigo_origen: string | null
          costo_herramientas: number | null
          costo_mano_obra: number | null
          costo_maquinaria: number | null
          costo_materiales: number | null
          costo_otros: number | null
          costo_unitario: number | null
          created_at: string | null
          dias_habiles_mes: number | null
          divisor_cantidad: number | null
          divisor_unidad: string | null
          es_titulo: boolean
          herramientas_menores_pct: number | null
          horas_jornada: number | null
          id: number
          imponderables_pct: number | null
          leyes_sociales_pct: number | null
          nivel: number
          orden: number | null
          origen_importacion: string
          parent_id: number | null
          partida: string
          precio_combustible: number | null
          presupuesto_id: number | null
          rendimiento_meta: number | null
          tiempo_estimado: number | null
          tipo_item: string
          tipo_metodologia: string | null
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          avance_depende_de?: number | null
          cantidad?: number | null
          codigo?: string | null
          codigo_origen?: string | null
          costo_herramientas?: number | null
          costo_mano_obra?: number | null
          costo_maquinaria?: number | null
          costo_materiales?: number | null
          costo_otros?: number | null
          costo_unitario?: number | null
          created_at?: string | null
          dias_habiles_mes?: number | null
          divisor_cantidad?: number | null
          divisor_unidad?: string | null
          es_titulo?: boolean
          herramientas_menores_pct?: number | null
          horas_jornada?: number | null
          id?: number
          imponderables_pct?: number | null
          leyes_sociales_pct?: number | null
          nivel?: number
          orden?: number | null
          origen_importacion?: string
          parent_id?: number | null
          partida: string
          precio_combustible?: number | null
          presupuesto_id?: number | null
          rendimiento_meta?: number | null
          tiempo_estimado?: number | null
          tipo_item?: string
          tipo_metodologia?: string | null
          unidad?: string | null
        }
        Update: {
          avance_depende_de?: number | null
          cantidad?: number | null
          codigo?: string | null
          codigo_origen?: string | null
          costo_herramientas?: number | null
          costo_mano_obra?: number | null
          costo_maquinaria?: number | null
          costo_materiales?: number | null
          costo_otros?: number | null
          costo_unitario?: number | null
          created_at?: string | null
          dias_habiles_mes?: number | null
          divisor_cantidad?: number | null
          divisor_unidad?: string | null
          es_titulo?: boolean
          herramientas_menores_pct?: number | null
          horas_jornada?: number | null
          id?: number
          imponderables_pct?: number | null
          leyes_sociales_pct?: number | null
          nivel?: number
          orden?: number | null
          origen_importacion?: string
          parent_id?: number | null
          partida?: string
          precio_combustible?: number | null
          presupuesto_id?: number | null
          rendimiento_meta?: number | null
          tiempo_estimado?: number | null
          tipo_item?: string
          tipo_metodologia?: string | null
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "presupuestos_items_avance_depende_de_fkey"
            columns: ["avance_depende_de"]
            isOneToOne: false
            referencedRelation: "presupuestos_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presupuestos_items_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "presupuestos_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presupuestos_items_presupuesto_id_fkey"
            columns: ["presupuesto_id"]
            isOneToOne: false
            referencedRelation: "presupuestos_proyectos"
            referencedColumns: ["id"]
          },
        ]
      }
      presupuestos_items_recursos: {
        Row: {
          cantidad_descomposicion: number | null
          cantidad_unidad: number | null
          consumo_combustible_lh: number | null
          created_at: string | null
          factor_descomposicion: number | null
          id: number
          item_id: number | null
          recurso_id: number | null
          rendimiento: number | null
        }
        ComputedFields: never
        Insert: {
          cantidad_descomposicion?: number | null
          cantidad_unidad?: number | null
          consumo_combustible_lh?: number | null
          created_at?: string | null
          factor_descomposicion?: number | null
          id?: number
          item_id?: number | null
          recurso_id?: number | null
          rendimiento?: number | null
        }
        Update: {
          cantidad_descomposicion?: number | null
          cantidad_unidad?: number | null
          consumo_combustible_lh?: number | null
          created_at?: string | null
          factor_descomposicion?: number | null
          id?: number
          item_id?: number | null
          recurso_id?: number | null
          rendimiento?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "presupuestos_items_recursos_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "presupuestos_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presupuestos_items_recursos_recurso_id_fkey"
            columns: ["recurso_id"]
            isOneToOne: false
            referencedRelation: "recursos_presupuesto"
            referencedColumns: ["id"]
          },
        ]
      }
      presupuestos_proyectos: {
        Row: {
          cliente: string | null
          comuna: string | null
          created_at: string | null
          descripcion: string | null
          empresa: string
          id: number
          metodologia: string | null
          moneda_base: string
          nombre: string
          plazo_estimado: number | null
          presupuesto_estimado: number | null
          tipo_proyecto: string | null
          ubicacion: string | null
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          comuna?: string | null
          created_at?: string | null
          descripcion?: string | null
          empresa?: string
          id?: number
          metodologia?: string | null
          moneda_base?: string
          nombre: string
          plazo_estimado?: number | null
          presupuesto_estimado?: number | null
          tipo_proyecto?: string | null
          ubicacion?: string | null
        }
        Update: {
          cliente?: string | null
          comuna?: string | null
          created_at?: string | null
          descripcion?: string | null
          empresa?: string
          id?: number
          metodologia?: string | null
          moneda_base?: string
          nombre?: string
          plazo_estimado?: number | null
          presupuesto_estimado?: number | null
          tipo_proyecto?: string | null
          ubicacion?: string | null
        }
        Relationships: []
      }
      prevencion_capacitaciones: {
        Row: {
          contenido_texto: string | null
          creado_por: string | null
          created_at: string | null
          descripcion: string | null
          empresa: string
          id: number
          preguntas: NonNullable<Json>
          publico_token: string | null
          titulo: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          contenido_texto?: string | null
          creado_por?: string | null
          created_at?: string | null
          descripcion?: string | null
          empresa: string
          id?: number
          preguntas?: NonNullable<Json>
          publico_token?: string | null
          titulo: string
          video_url?: string | null
        }
        Update: {
          contenido_texto?: string | null
          creado_por?: string | null
          created_at?: string | null
          descripcion?: string | null
          empresa?: string
          id?: number
          preguntas?: NonNullable<Json>
          publico_token?: string | null
          titulo?: string
          video_url?: string | null
        }
        Relationships: []
      }
      prevencion_capacitaciones_intentos: {
        Row: {
          aprobado: boolean | null
          capacitacion_id: number | null
          created_at: string | null
          empresa: string
          id: number
          nombre_trabajador: string
          nota: number | null
          puntaje_maximo: number | null
          puntaje_obtenido: number | null
          respuestas: NonNullable<Json>
          rut_trabajador: string
        }
        ComputedFields: never
        Insert: {
          aprobado?: boolean | null
          capacitacion_id?: number | null
          created_at?: string | null
          empresa: string
          id?: number
          nombre_trabajador: string
          nota?: number | null
          puntaje_maximo?: number | null
          puntaje_obtenido?: number | null
          respuestas?: NonNullable<Json>
          rut_trabajador: string
        }
        Update: {
          aprobado?: boolean | null
          capacitacion_id?: number | null
          created_at?: string | null
          empresa?: string
          id?: number
          nombre_trabajador?: string
          nota?: number | null
          puntaje_maximo?: number | null
          puntaje_obtenido?: number | null
          respuestas?: NonNullable<Json>
          rut_trabajador?: string
        }
        Relationships: [
          {
            foreignKeyName: "prevencion_capacitaciones_intentos_capacitacion_id_fkey"
            columns: ["capacitacion_id"]
            isOneToOne: false
            referencedRelation: "prevencion_capacitaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      prevencion_cumplimiento_asignaciones: {
        Row: {
          activo: boolean
          created_at: string | null
          dia_mes: number | null
          dia_semana: number | null
          empresa: string | null
          formulario_id: number | null
          frecuencia: string
          hora_limite: string
          id: number
          notificar_pendiente: boolean
          pausa_desde: string | null
          pausa_hasta: string | null
          pausa_motivo: string | null
          registro_nombre: string
          trabajador_nombre: string
          trabajador_rut: string
          usuario_id: number | null
          vigente_desde: string | null
          vigente_hasta: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string | null
          dia_mes?: number | null
          dia_semana?: number | null
          empresa?: string | null
          formulario_id?: number | null
          frecuencia: string
          hora_limite?: string
          id?: number
          notificar_pendiente?: boolean
          pausa_desde?: string | null
          pausa_hasta?: string | null
          pausa_motivo?: string | null
          registro_nombre: string
          trabajador_nombre: string
          trabajador_rut: string
          usuario_id?: number | null
          vigente_desde?: string | null
          vigente_hasta?: string | null
        }
        Update: {
          activo?: boolean
          created_at?: string | null
          dia_mes?: number | null
          dia_semana?: number | null
          empresa?: string | null
          formulario_id?: number | null
          frecuencia?: string
          hora_limite?: string
          id?: number
          notificar_pendiente?: boolean
          pausa_desde?: string | null
          pausa_hasta?: string | null
          pausa_motivo?: string | null
          registro_nombre?: string
          trabajador_nombre?: string
          trabajador_rut?: string
          usuario_id?: number | null
          vigente_desde?: string | null
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prevencion_cumplimiento_asignaciones_formulario_id_fkey"
            columns: ["formulario_id"]
            isOneToOne: false
            referencedRelation: "prevencion_formularios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prevencion_cumplimiento_asignaciones_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      prevencion_cumplimiento_registros: {
        Row: {
          asignacion_id: number | null
          created_at: string | null
          empresa: string | null
          estado: string | null
          fecha_cumplimiento: string
          id: number
          observaciones: string | null
          verificado_por: string | null
        }
        ComputedFields: never
        Insert: {
          asignacion_id?: number | null
          created_at?: string | null
          empresa?: string | null
          estado?: string | null
          fecha_cumplimiento: string
          id?: number
          observaciones?: string | null
          verificado_por?: string | null
        }
        Update: {
          asignacion_id?: number | null
          created_at?: string | null
          empresa?: string | null
          estado?: string | null
          fecha_cumplimiento?: string
          id?: number
          observaciones?: string | null
          verificado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prevencion_cumplimiento_registros_asignacion_id_fkey"
            columns: ["asignacion_id"]
            isOneToOne: false
            referencedRelation: "prevencion_cumplimiento_asignaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      prevencion_departamentos: {
        Row: {
          areas: string[]
          created_at: string
          empresa: string
          id: number
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          areas?: string[]
          created_at?: string
          empresa: string
          id?: never
          nombre: string
          updated_at?: string
        }
        Update: {
          areas?: string[]
          created_at?: string
          empresa?: string
          id?: never
          nombre?: string
          updated_at?: string
        }
        Relationships: []
      }
      prevencion_formularios: {
        Row: {
          campos: NonNullable<Json>
          cargos_obligados: string | null
          categoria: string | null
          codigo: string | null
          correos_notificacion: string | null
          creado_por: string | null
          created_at: string | null
          descripcion: string | null
          empresa: string
          fecha_revision: string | null
          id: number
          publico_token: string | null
          revision: string | null
          titulo: string
        }
        ComputedFields: never
        Insert: {
          campos?: NonNullable<Json>
          cargos_obligados?: string | null
          categoria?: string | null
          codigo?: string | null
          correos_notificacion?: string | null
          creado_por?: string | null
          created_at?: string | null
          descripcion?: string | null
          empresa: string
          fecha_revision?: string | null
          id?: number
          publico_token?: string | null
          revision?: string | null
          titulo: string
        }
        Update: {
          campos?: NonNullable<Json>
          cargos_obligados?: string | null
          categoria?: string | null
          codigo?: string | null
          correos_notificacion?: string | null
          creado_por?: string | null
          created_at?: string | null
          descripcion?: string | null
          empresa?: string
          fecha_revision?: string | null
          id?: number
          publico_token?: string | null
          revision?: string | null
          titulo?: string
        }
        Relationships: []
      }
      prevencion_matrices_riesgo: {
        Row: {
          archivo_nombre: string | null
          archivo_path: string | null
          archivo_tipo: string | null
          codigo: string
          columnas: NonNullable<Json>
          creado_por: string | null
          created_at: string
          empresa: string
          estado: string
          fecha_revision: string
          id: string
          metodologia: string
          nombre: string
          obra_id: number | null
          updated_at: string
          version: string
        }
        ComputedFields: never
        Insert: {
          archivo_nombre?: string | null
          archivo_path?: string | null
          archivo_tipo?: string | null
          codigo: string
          columnas?: NonNullable<Json>
          creado_por?: string | null
          created_at?: string
          empresa: string
          estado?: string
          fecha_revision?: string
          id?: string
          metodologia?: string
          nombre: string
          obra_id?: number | null
          updated_at?: string
          version?: string
        }
        Update: {
          archivo_nombre?: string | null
          archivo_path?: string | null
          archivo_tipo?: string | null
          codigo?: string
          columnas?: NonNullable<Json>
          creado_por?: string | null
          created_at?: string
          empresa?: string
          estado?: string
          fecha_revision?: string
          id?: string
          metodologia?: string
          nombre?: string
          obra_id?: number | null
          updated_at?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "prevencion_matrices_riesgo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prevencion_matrices_riesgo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "prevencion_matrices_riesgo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      prevencion_matriz_riesgo_filas: {
        Row: {
          created_at: string
          datos: NonNullable<Json>
          empresa: string
          id: number
          matriz_id: string
          nivel_riesgo: string | null
          orden: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          datos?: NonNullable<Json>
          empresa: string
          id?: number
          matriz_id: string
          nivel_riesgo?: string | null
          orden: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          datos?: NonNullable<Json>
          empresa?: string
          id?: number
          matriz_id?: string
          nivel_riesgo?: string | null
          orden?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prevencion_matriz_riesgo_filas_matriz_empresa_fk"
            columns: ["matriz_id", "empresa"]
            isOneToOne: false
            referencedRelation: "prevencion_matrices_riesgo"
            referencedColumns: ["id", "empresa"]
          },
        ]
      }
      prevencion_procedimientos: {
        Row: {
          archivo_base64: string | null
          archivo_nombre: string | null
          archivo_tamano: string | null
          area: string | null
          areas: string[]
          codigo: string
          created_at: string
          departamento_id: number | null
          empresa: string
          fecha: string
          id: number
          nombre: string
          obra_nombre: string | null
          todas_areas: boolean
          updated_at: string
          version: string
        }
        ComputedFields: never
        Insert: {
          archivo_base64?: string | null
          archivo_nombre?: string | null
          archivo_tamano?: string | null
          area?: string | null
          areas?: string[]
          codigo: string
          created_at?: string
          departamento_id?: number | null
          empresa: string
          fecha?: string
          id?: number
          nombre: string
          obra_nombre?: string | null
          todas_areas?: boolean
          updated_at?: string
          version?: string
        }
        Update: {
          archivo_base64?: string | null
          archivo_nombre?: string | null
          archivo_tamano?: string | null
          area?: string | null
          areas?: string[]
          codigo?: string
          created_at?: string
          departamento_id?: number | null
          empresa?: string
          fecha?: string
          id?: number
          nombre?: string
          obra_nombre?: string | null
          todas_areas?: boolean
          updated_at?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "prevencion_procedimientos_departamento_fkey"
            columns: ["departamento_id", "empresa"]
            isOneToOne: false
            referencedRelation: "prevencion_departamentos"
            referencedColumns: ["id", "empresa"]
          },
        ]
      }
      prevencion_pts_alertas: {
        Row: {
          correo: string
          created_at: string
          departamento_ids: number[]
          empresa: string
          id: number
          todos: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          correo: string
          created_at?: string
          departamento_ids?: number[]
          empresa: string
          id?: never
          todos?: boolean
          updated_at?: string
        }
        Update: {
          correo?: string
          created_at?: string
          departamento_ids?: number[]
          empresa?: string
          id?: never
          todos?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      prevencion_respuestas: {
        Row: {
          centro_gestion_id: number | null
          checklist_equipo_id: string | null
          created_at: string | null
          firma_url: string | null
          formulario_id: number | null
          id: number
          inspector: string | null
          obra_id: number | null
          proyecto_nombre: string | null
          respuestas: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          centro_gestion_id?: number | null
          checklist_equipo_id?: never
          created_at?: string | null
          firma_url?: string | null
          formulario_id?: number | null
          id?: number
          inspector?: string | null
          obra_id?: number | null
          proyecto_nombre?: string | null
          respuestas?: NonNullable<Json>
        }
        Update: {
          centro_gestion_id?: number | null
          checklist_equipo_id?: never
          created_at?: string | null
          firma_url?: string | null
          formulario_id?: number | null
          id?: number
          inspector?: string | null
          obra_id?: number | null
          proyecto_nombre?: string | null
          respuestas?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "prevencion_respuestas_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prevencion_respuestas_formulario_id_fkey"
            columns: ["formulario_id"]
            isOneToOne: false
            referencedRelation: "prevencion_formularios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prevencion_respuestas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prevencion_respuestas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "prevencion_respuestas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      pts_versiones: {
        Row: {
          archivado_at: string
          archivo_base64: string | null
          archivo_nombre: string | null
          datos: NonNullable<Json>
          empresa: string
          id: number
          procedimiento_id: number
          version: string
        }
        ComputedFields: never
        Insert: {
          archivado_at?: string
          archivo_base64?: string | null
          archivo_nombre?: string | null
          datos: NonNullable<Json>
          empresa: string
          id?: never
          procedimiento_id: number
          version: string
        }
        Update: {
          archivado_at?: string
          archivo_base64?: string | null
          archivo_nombre?: string | null
          datos?: NonNullable<Json>
          empresa?: string
          id?: never
          procedimiento_id?: number
          version?: string
        }
        Relationships: []
      }
      recursos_presupuesto: {
        Row: {
          cantidad_estimada: number | null
          categoria: string
          ciudad: string | null
          codigo_origen: string | null
          costo_unitario: number | null
          created_at: string | null
          fecha_precio: string | null
          id: number
          indicadores_ambientales: NonNullable<Json>
          presupuesto_id: number | null
          proveedor: string | null
          recurso: string
          tipo: string | null
          tipo_bc3: string | null
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad_estimada?: number | null
          categoria?: string
          ciudad?: string | null
          codigo_origen?: string | null
          costo_unitario?: number | null
          created_at?: string | null
          fecha_precio?: string | null
          id?: number
          indicadores_ambientales?: NonNullable<Json>
          presupuesto_id?: number | null
          proveedor?: string | null
          recurso: string
          tipo?: string | null
          tipo_bc3?: string | null
          unidad?: string | null
        }
        Update: {
          cantidad_estimada?: number | null
          categoria?: string
          ciudad?: string | null
          codigo_origen?: string | null
          costo_unitario?: number | null
          created_at?: string | null
          fecha_precio?: string | null
          id?: number
          indicadores_ambientales?: NonNullable<Json>
          presupuesto_id?: number | null
          proveedor?: string | null
          recurso?: string
          tipo?: string | null
          tipo_bc3?: string | null
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recursos_presupuesto_presupuesto_id_fkey"
            columns: ["presupuesto_id"]
            isOneToOne: false
            referencedRelation: "presupuestos_proyectos"
            referencedColumns: ["id"]
          },
        ]
      }
      reporte_maquinaria: {
        Row: {
          created_at: string | null
          empresa: string
          horometro_combustible: number | null
          horometro_entrada: number | null
          horometro_salida: number | null
          id: number
          litros_combustible: number | null
          maquinaria: string | null
          obra_nombre: string | null
          observaciones: string | null
          operador: string | null
          paralizacion: string | null
          supervisor: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          empresa: string
          horometro_combustible?: number | null
          horometro_entrada?: number | null
          horometro_salida?: number | null
          id?: number
          litros_combustible?: number | null
          maquinaria?: string | null
          obra_nombre?: string | null
          observaciones?: string | null
          operador?: string | null
          paralizacion?: string | null
          supervisor?: string | null
        }
        Update: {
          created_at?: string | null
          empresa?: string
          horometro_combustible?: number | null
          horometro_entrada?: number | null
          horometro_salida?: number | null
          id?: number
          litros_combustible?: number | null
          maquinaria?: string | null
          obra_nombre?: string | null
          observaciones?: string | null
          operador?: string | null
          paralizacion?: string | null
          supervisor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reporte_maquinaria_empresa_obra_nombre_fkey"
            columns: ["empresa", "obra_nombre"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["empresa", "nombre"]
          },
        ]
      }
      role_notifications: {
        Row: {
          empresa: string
          role_id: number
          settings: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          empresa: string
          role_id: number
          settings?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          empresa?: string
          role_id?: number
          settings?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_notifications_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          archivado: boolean
          created_at: string | null
          descripcion: string | null
          empresa: string
          id: number
          modulos: string | null
          nombre: string
          permisos: NonNullable<Json>
          permisos_actualizados_en: string | null
          permisos_actualizados_por: string | null
          rol_base: string
          submenus: string | null
        }
        ComputedFields: never
        Insert: {
          archivado?: boolean
          created_at?: string | null
          descripcion?: string | null
          empresa: string
          id?: number
          modulos?: string | null
          nombre: string
          permisos?: NonNullable<Json>
          permisos_actualizados_en?: string | null
          permisos_actualizados_por?: string | null
          rol_base?: string
          submenus?: string | null
        }
        Update: {
          archivado?: boolean
          created_at?: string | null
          descripcion?: string | null
          empresa?: string
          id?: number
          modulos?: string | null
          nombre?: string
          permisos?: NonNullable<Json>
          permisos_actualizados_en?: string | null
          permisos_actualizados_por?: string | null
          rol_base?: string
          submenus?: string | null
        }
        Relationships: []
      }
      rrhh_asignaciones_personal: {
        Row: {
          cargo: string | null
          centro_gestion_id: number | null
          creado_por: string | null
          created_at: string
          destino_nombre: string
          empresa: string
          fecha_inicio: string
          fecha_termino: string | null
          id: number
          obra_nombre: string | null
          trabajador_id: number
          trabajador_nombre: string
          trabajador_rut: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cargo?: string | null
          centro_gestion_id?: number | null
          creado_por?: string | null
          created_at?: string
          destino_nombre?: string
          empresa: string
          fecha_inicio: string
          fecha_termino?: string | null
          id?: number
          obra_nombre?: string | null
          trabajador_id: number
          trabajador_nombre: string
          trabajador_rut?: string | null
          updated_at?: string
        }
        Update: {
          cargo?: string | null
          centro_gestion_id?: number | null
          creado_por?: string | null
          created_at?: string
          destino_nombre?: string
          empresa?: string
          fecha_inicio?: string
          fecha_termino?: string | null
          id?: number
          obra_nombre?: string | null
          trabajador_id?: number
          trabajador_nombre?: string
          trabajador_rut?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rrhh_asignaciones_personal_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rrhh_asignaciones_personal_trabajador_id_fkey"
            columns: ["trabajador_id"]
            isOneToOne: false
            referencedRelation: "maestro_personal"
            referencedColumns: ["id"]
          },
        ]
      }
      rrhh_centros_trabajo: {
        Row: {
          activo: boolean
          created_at: string
          direccion: string | null
          empresa: string
          id: number
          nombre: string
          numero: number
          obra_id: number | null
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          direccion?: string | null
          empresa: string
          id?: number
          nombre: string
          numero: number
          obra_id?: number | null
          tipo?: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          direccion?: string | null
          empresa?: string
          id?: number
          nombre?: string
          numero?: number
          obra_id?: number | null
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rrhh_centros_trabajo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: true
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rrhh_centros_trabajo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: true
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "rrhh_centros_trabajo_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: true
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      rrhh_costeo_automatico_empresas: {
        Row: {
          activado_en: string
          empresa: string
        }
        ComputedFields: never
        Insert: {
          activado_en?: string
          empresa: string
        }
        Update: {
          activado_en?: string
          empresa?: string
        }
        Relationships: []
      }
      rrhh_costeo_parametros: {
        Row: {
          actualizado_en: string
          actualizado_por: string
          cargas_empleador_pct: number
          empresa: string
          factor_hora_extra: number
          heredado_de: string | null
          horas_semanales: number
          origen: string
          periodo: string
          reglas: NonNullable<Json>
          tope_gratificacion_mensual: number
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          actualizado_por?: string
          cargas_empleador_pct: number
          empresa: string
          factor_hora_extra?: number
          heredado_de?: string | null
          horas_semanales: number
          origen?: string
          periodo: string
          reglas?: NonNullable<Json>
          tope_gratificacion_mensual: number
        }
        Update: {
          actualizado_en?: string
          actualizado_por?: string
          cargas_empleador_pct?: number
          empresa?: string
          factor_hora_extra?: number
          heredado_de?: string | null
          horas_semanales?: number
          origen?: string
          periodo?: string
          reglas?: NonNullable<Json>
          tope_gratificacion_mensual?: number
        }
        Relationships: []
      }
      rrhh_costos_centros_aprobados: {
        Row: {
          centro_gestion_id: number
          dias: number
          dias_detalle: Json | null
          distribuido_en: string
          distribuido_por: string
          empresa: string
          monto: number
          nomina_id: number
          nomina_item_id: number
        }
        ComputedFields: never
        Insert: {
          centro_gestion_id: number
          dias: number
          dias_detalle?: Json | null
          distribuido_en?: string
          distribuido_por: string
          empresa: string
          monto: number
          nomina_id: number
          nomina_item_id: number
        }
        Update: {
          centro_gestion_id?: number
          dias?: number
          dias_detalle?: Json | null
          distribuido_en?: string
          distribuido_por?: string
          empresa?: string
          monto?: number
          nomina_id?: number
          nomina_item_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "rrhh_costos_centros_aprobados_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rrhh_costos_centros_aprobados_nomina_id_fkey"
            columns: ["nomina_id"]
            isOneToOne: false
            referencedRelation: "rrhh_nominas_mensuales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rrhh_costos_centros_aprobados_nomina_item_id_fkey"
            columns: ["nomina_item_id"]
            isOneToOne: false
            referencedRelation: "rrhh_nomina_items"
            referencedColumns: ["id"]
          },
        ]
      }
      rrhh_documentos_trabajadores: {
        Row: {
          archivo_nombre: string
          archivo_path: string
          confianza_ia: number | null
          confirmado: boolean
          creado_por: string | null
          created_at: string
          empresa: string
          estado_vigencia: string
          fecha_emision: string | null
          fecha_vencimiento: string | null
          id: number
          mime_type: string | null
          resultado_ia: Json | null
          tipo_documento: string
          trabajador_id: number
          trabajador_nombre: string
          trabajador_rut: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archivo_nombre: string
          archivo_path: string
          confianza_ia?: number | null
          confirmado?: boolean
          creado_por?: string | null
          created_at?: string
          empresa: string
          estado_vigencia?: string
          fecha_emision?: string | null
          fecha_vencimiento?: string | null
          id?: number
          mime_type?: string | null
          resultado_ia?: Json | null
          tipo_documento: string
          trabajador_id: number
          trabajador_nombre: string
          trabajador_rut?: string | null
          updated_at?: string
        }
        Update: {
          archivo_nombre?: string
          archivo_path?: string
          confianza_ia?: number | null
          confirmado?: boolean
          creado_por?: string | null
          created_at?: string
          empresa?: string
          estado_vigencia?: string
          fecha_emision?: string | null
          fecha_vencimiento?: string | null
          id?: number
          mime_type?: string | null
          resultado_ia?: Json | null
          tipo_documento?: string
          trabajador_id?: number
          trabajador_nombre?: string
          trabajador_rut?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      rrhh_formatos_documentos: {
        Row: {
          actualizado_por: string | null
          advertencias: NonNullable<Json>
          archivo_nombre: string | null
          contenido: string
          created_at: string
          empresa: string
          estado: string
          id: number
          tipo: string
          titulo: string
          updated_at: string
          variables: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          actualizado_por?: string | null
          advertencias?: NonNullable<Json>
          archivo_nombre?: string | null
          contenido: string
          created_at?: string
          empresa: string
          estado?: string
          id?: number
          tipo?: string
          titulo: string
          updated_at?: string
          variables?: NonNullable<Json>
          version?: number
        }
        Update: {
          actualizado_por?: string | null
          advertencias?: NonNullable<Json>
          archivo_nombre?: string | null
          contenido?: string
          created_at?: string
          empresa?: string
          estado?: string
          id?: number
          tipo?: string
          titulo?: string
          updated_at?: string
          variables?: NonNullable<Json>
          version?: number
        }
        Relationships: []
      }
      rrhh_haberes_obra: {
        Row: {
          clave: string
          concepto: string
          empresa: string
          monto: number
          obra_id: number
          periodo: string
          proporcional: boolean
          referencia: string
          tipo: string
          trabajador_id: number
        }
        ComputedFields: never
        Insert: {
          clave?: never
          concepto: string
          empresa: string
          monto: number
          obra_id: number
          periodo: string
          proporcional?: boolean
          referencia: string
          tipo: string
          trabajador_id: number
        }
        Update: {
          clave?: never
          concepto?: string
          empresa?: string
          monto?: number
          obra_id?: number
          periodo?: string
          proporcional?: boolean
          referencia?: string
          tipo?: string
          trabajador_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "rrhh_haberes_obra_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rrhh_haberes_obra_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "rrhh_haberes_obra_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "rrhh_haberes_obra_trabajador_id_fkey"
            columns: ["trabajador_id"]
            isOneToOne: false
            referencedRelation: "maestro_personal"
            referencedColumns: ["id"]
          },
        ]
      }
      rrhh_imputaciones_diarias: {
        Row: {
          aprobado_en: string | null
          aprobado_por: string | null
          asignacion_automatica: boolean
          centro_aprobado_id: number | null
          centro_propuesto_id: number | null
          comentario: string | null
          costo_detalle: Json | null
          costo_evidencia: Json | null
          costo_total: number | null
          empresa: string
          estado: string
          evidencia: NonNullable<Json>
          fecha: string
          haber_imponible: number
          haber_no_imponible: number
          historial: NonNullable<Json>
          horas_extra_aprobadas: number | null
          id: number
          origen: string
          trabajador_id: number
        }
        ComputedFields: never
        Insert: {
          aprobado_en?: string | null
          aprobado_por?: string | null
          asignacion_automatica?: boolean
          centro_aprobado_id?: number | null
          centro_propuesto_id?: number | null
          comentario?: string | null
          costo_detalle?: Json | null
          costo_evidencia?: Json | null
          costo_total?: number | null
          empresa: string
          estado?: string
          evidencia: NonNullable<Json>
          fecha: string
          haber_imponible?: number
          haber_no_imponible?: number
          historial?: NonNullable<Json>
          horas_extra_aprobadas?: number | null
          id?: never
          origen: string
          trabajador_id: number
        }
        Update: {
          aprobado_en?: string | null
          aprobado_por?: string | null
          asignacion_automatica?: boolean
          centro_aprobado_id?: number | null
          centro_propuesto_id?: number | null
          comentario?: string | null
          costo_detalle?: Json | null
          costo_evidencia?: Json | null
          costo_total?: number | null
          empresa?: string
          estado?: string
          evidencia?: NonNullable<Json>
          fecha?: string
          haber_imponible?: number
          haber_no_imponible?: number
          historial?: NonNullable<Json>
          horas_extra_aprobadas?: number | null
          id?: never
          origen?: string
          trabajador_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "rrhh_imputaciones_diarias_centro_aprobado_id_fkey"
            columns: ["centro_aprobado_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rrhh_imputaciones_diarias_centro_propuesto_id_fkey"
            columns: ["centro_propuesto_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rrhh_imputaciones_diarias_trabajador_id_fkey"
            columns: ["trabajador_id"]
            isOneToOne: false
            referencedRelation: "maestro_personal"
            referencedColumns: ["id"]
          },
        ]
      }
      rrhh_nomina_items: {
        Row: {
          calculo: NonNullable<Json>
          cargo: string | null
          centro_gestion_id: number | null
          created_at: string
          id: number
          nomina_id: number
          novedades: NonNullable<Json>
          obra_nombre: string | null
          sueldo_liquido: number
          trabajador_id: number | null
          trabajador_nombre: string
          trabajador_rut: string | null
        }
        ComputedFields: never
        Insert: {
          calculo?: NonNullable<Json>
          cargo?: string | null
          centro_gestion_id?: number | null
          created_at?: string
          id?: number
          nomina_id: number
          novedades?: NonNullable<Json>
          obra_nombre?: string | null
          sueldo_liquido?: number
          trabajador_id?: number | null
          trabajador_nombre: string
          trabajador_rut?: string | null
        }
        Update: {
          calculo?: NonNullable<Json>
          cargo?: string | null
          centro_gestion_id?: number | null
          created_at?: string
          id?: number
          nomina_id?: number
          novedades?: NonNullable<Json>
          obra_nombre?: string | null
          sueldo_liquido?: number
          trabajador_id?: number | null
          trabajador_nombre?: string
          trabajador_rut?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rrhh_nomina_items_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rrhh_nomina_items_nomina_id_fkey"
            columns: ["nomina_id"]
            isOneToOne: false
            referencedRelation: "rrhh_nominas_mensuales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rrhh_nomina_items_trabajador_id_fkey"
            columns: ["trabajador_id"]
            isOneToOne: false
            referencedRelation: "maestro_personal"
            referencedColumns: ["id"]
          },
        ]
      }
      rrhh_nominas_mensuales: {
        Row: {
          created_at: string
          empresa: string
          estado: string
          generado_por: string | null
          id: number
          parametros: NonNullable<Json>
          periodo: string
          total_descuentos: number
          total_haberes: number
          total_liquido: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          empresa: string
          estado?: string
          generado_por?: string | null
          id?: number
          parametros?: NonNullable<Json>
          periodo: string
          total_descuentos?: number
          total_haberes?: number
          total_liquido?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          empresa?: string
          estado?: string
          generado_por?: string | null
          id?: number
          parametros?: NonNullable<Json>
          periodo?: string
          total_descuentos?: number
          total_haberes?: number
          total_liquido?: number
          updated_at?: string
        }
        Relationships: []
      }
      rrhh_partidas_decisiones: {
        Row: {
          actualizado_en: string
          actualizado_por: string
          distribucion: NonNullable<Json>
          empresa: string
          fecha: string
          historial: NonNullable<Json>
          motivo: string
          obra_id: number
          trabajador_id: number
          version: number
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          actualizado_por: string
          distribucion: NonNullable<Json>
          empresa: string
          fecha: string
          historial?: NonNullable<Json>
          motivo: string
          obra_id: number
          trabajador_id: number
          version?: number
        }
        Update: {
          actualizado_en?: string
          actualizado_por?: string
          distribucion?: NonNullable<Json>
          empresa?: string
          fecha?: string
          historial?: NonNullable<Json>
          motivo?: string
          obra_id?: number
          trabajador_id?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "rrhh_partidas_decisiones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rrhh_partidas_decisiones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "rrhh_partidas_decisiones_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "rrhh_partidas_decisiones_trabajador_id_fkey"
            columns: ["trabajador_id"]
            isOneToOne: false
            referencedRelation: "maestro_personal"
            referencedColumns: ["id"]
          },
        ]
      }
      rrhh_personal_centros: {
        Row: {
          actualizado_en: string | null
          actualizado_por: string | null
          centro_gestion_id: number
          creado_en: string
          creado_por: string
          empresa: string
          fecha_inicio: string
          fecha_termino: string | null
          id: number
          trabajador_id: number
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string | null
          actualizado_por?: string | null
          centro_gestion_id: number
          creado_en?: string
          creado_por: string
          empresa: string
          fecha_inicio: string
          fecha_termino?: string | null
          id?: never
          trabajador_id: number
        }
        Update: {
          actualizado_en?: string | null
          actualizado_por?: string | null
          centro_gestion_id?: number
          creado_en?: string
          creado_por?: string
          empresa?: string
          fecha_inicio?: string
          fecha_termino?: string | null
          id?: never
          trabajador_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "rrhh_personal_centros_empresa_centro_gestion_id_fkey"
            columns: ["empresa", "centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["empresa", "id"]
          },
          {
            foreignKeyName: "rrhh_personal_centros_empresa_trabajador_id_fkey"
            columns: ["empresa", "trabajador_id"]
            isOneToOne: false
            referencedRelation: "maestro_personal"
            referencedColumns: ["empresa", "id"]
          },
        ]
      }
      rrhh_proyecciones_dotacion: {
        Row: {
          cantidad_requerida: number
          cargo: string
          costo_mensual_unitario: number
          creado_por: string | null
          created_at: string
          empresa: string
          estado: string
          fecha_inicio: string
          fecha_termino: string
          id: number
          obra_nombre: string
          observaciones: string | null
          turno: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cantidad_requerida?: number
          cargo: string
          costo_mensual_unitario?: number
          creado_por?: string | null
          created_at?: string
          empresa: string
          estado?: string
          fecha_inicio: string
          fecha_termino: string
          id?: number
          obra_nombre: string
          observaciones?: string | null
          turno?: string | null
          updated_at?: string
        }
        Update: {
          cantidad_requerida?: number
          cargo?: string
          costo_mensual_unitario?: number
          creado_por?: string | null
          created_at?: string
          empresa?: string
          estado?: string
          fecha_inicio?: string
          fecha_termino?: string
          id?: number
          obra_nombre?: string
          observaciones?: string | null
          turno?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      rrhh_reglas_sin_asistencia: {
        Row: {
          activa: boolean
          actualizado_en: string
          autorizado_por: string
          centro_gestion_id: number
          dias_semana: number[]
          empresa: string
          fecha_desde: string
          fecha_hasta: string | null
          historial: NonNullable<Json>
          hora_cierre: string
          horas_extra_diarias: number
          id: number
          trabajador_id: number
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          actualizado_en?: string
          autorizado_por: string
          centro_gestion_id: number
          dias_semana?: number[]
          empresa: string
          fecha_desde: string
          fecha_hasta?: string | null
          historial?: NonNullable<Json>
          hora_cierre?: string
          horas_extra_diarias?: number
          id?: never
          trabajador_id: number
        }
        Update: {
          activa?: boolean
          actualizado_en?: string
          autorizado_por?: string
          centro_gestion_id?: number
          dias_semana?: number[]
          empresa?: string
          fecha_desde?: string
          fecha_hasta?: string | null
          historial?: NonNullable<Json>
          hora_cierre?: string
          horas_extra_diarias?: number
          id?: never
          trabajador_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "rrhh_reglas_sin_asistencia_centro_gestion_id_fkey"
            columns: ["centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rrhh_reglas_sin_asistencia_trabajador_id_fkey"
            columns: ["trabajador_id"]
            isOneToOne: false
            referencedRelation: "maestro_personal"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitudes: {
        Row: {
          categoria: string
          created_at: string
          departamento_id: string | null
          departamento_nombre: string | null
          descripcion: string
          destinatario_id: number
          empresa: string
          estado: string
          fecha_requerida: string | null
          id: string
          obra_id: number | null
          obra_nombre: string | null
          referencia: string | null
          solicitante_id: number
          titulo: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          categoria: string
          created_at?: string
          departamento_id?: string | null
          departamento_nombre?: string | null
          descripcion: string
          destinatario_id: number
          empresa: string
          estado?: string
          fecha_requerida?: string | null
          id?: string
          obra_id?: number | null
          obra_nombre?: string | null
          referencia?: string | null
          solicitante_id: number
          titulo: string
          updated_at?: string
          version?: number
        }
        Update: {
          categoria?: string
          created_at?: string
          departamento_id?: string | null
          departamento_nombre?: string | null
          descripcion?: string
          destinatario_id?: number
          empresa?: string
          estado?: string
          fecha_requerida?: string | null
          id?: string
          obra_id?: number | null
          obra_nombre?: string | null
          referencia?: string | null
          solicitante_id?: number
          titulo?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "solicitudes_departamento_id_fkey"
            columns: ["departamento_id"]
            isOneToOne: false
            referencedRelation: "solicitudes_departamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_destinatario_id_fkey"
            columns: ["destinatario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "solicitudes_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "solicitudes_solicitante_id_fkey"
            columns: ["solicitante_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitudes_departamentos: {
        Row: {
          activo: boolean
          empresa: string
          id: string
          nombre: string
          responsable_id: number
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          empresa: string
          id?: string
          nombre: string
          responsable_id: number
        }
        Update: {
          activo?: boolean
          empresa?: string
          id?: string
          nombre?: string
          responsable_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "solicitudes_departamentos_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitudes_eventos: {
        Row: {
          actor_id: number
          actor_nombre: string
          created_at: string
          estado: string
          id: string
          mensaje: string
          solicitud_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: number
          actor_nombre: string
          created_at?: string
          estado: string
          id?: string
          mensaje: string
          solicitud_id: string
        }
        Update: {
          actor_id?: number
          actor_nombre?: string
          created_at?: string
          estado?: string
          id?: string
          mensaje?: string
          solicitud_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitudes_eventos_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_eventos_solicitud_id_fkey"
            columns: ["solicitud_id"]
            isOneToOne: false
            referencedRelation: "solicitudes"
            referencedColumns: ["id"]
          },
        ]
      }
      subcontrato_asistencia: {
        Row: {
          ausentes: number | null
          contrato_colaborativo_id: string | null
          contrato_operativo_id: number | null
          created_at: string | null
          empresa: string
          empresa_origen: string | null
          enviado_por_auth_id: string | null
          estado: string
          fecha: string
          horas_hombre: number | null
          id: number
          obra_nombre: string
          obra_origen_id: number | null
          presentes: number
          subcontrato_id: number
          subcontrato_nombre: string
        }
        ComputedFields: never
        Insert: {
          ausentes?: number | null
          contrato_colaborativo_id?: string | null
          contrato_operativo_id?: number | null
          created_at?: string | null
          empresa: string
          empresa_origen?: string | null
          enviado_por_auth_id?: string | null
          estado?: string
          fecha: string
          horas_hombre?: number | null
          id?: number
          obra_nombre: string
          obra_origen_id?: number | null
          presentes: number
          subcontrato_id: number
          subcontrato_nombre: string
        }
        Update: {
          ausentes?: number | null
          contrato_colaborativo_id?: string | null
          contrato_operativo_id?: number | null
          created_at?: string | null
          empresa?: string
          empresa_origen?: string | null
          enviado_por_auth_id?: string | null
          estado?: string
          fecha?: string
          horas_hombre?: number | null
          id?: number
          obra_nombre?: string
          obra_origen_id?: number | null
          presentes?: number
          subcontrato_id?: number
          subcontrato_nombre?: string
        }
        Relationships: [
          {
            foreignKeyName: "subcontrato_asistencia_contrato_colaborativo_id_fkey"
            columns: ["contrato_colaborativo_id"]
            isOneToOne: false
            referencedRelation: "contratos_colaborativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_asistencia_contrato_operativo_id_fkey"
            columns: ["contrato_operativo_id"]
            isOneToOne: false
            referencedRelation: "subcontrato_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_asistencia_obra_origen_id_fkey"
            columns: ["obra_origen_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_asistencia_obra_origen_id_fkey"
            columns: ["obra_origen_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "subcontrato_asistencia_obra_origen_id_fkey"
            columns: ["obra_origen_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      subcontrato_avances: {
        Row: {
          cantidad: number
          comentario: string | null
          contrato_colaborativo_id: string | null
          contrato_item_id: number | null
          contrato_operativo_id: number | null
          created_at: string | null
          empresa: string
          empresa_origen: string | null
          enlace_partida_id: string | null
          enviado_por_auth_id: string | null
          estado: string
          fecha: string
          id: number
          obra_nombre: string
          obra_origen_id: number | null
          partida_nombre: string
          revisado_at: string | null
          revisado_por: string | null
          subcontrato_id: number
          subcontrato_nombre: string
          unidad: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          comentario?: string | null
          contrato_colaborativo_id?: string | null
          contrato_item_id?: number | null
          contrato_operativo_id?: number | null
          created_at?: string | null
          empresa: string
          empresa_origen?: string | null
          enlace_partida_id?: string | null
          enviado_por_auth_id?: string | null
          estado?: string
          fecha: string
          id?: number
          obra_nombre: string
          obra_origen_id?: number | null
          partida_nombre: string
          revisado_at?: string | null
          revisado_por?: string | null
          subcontrato_id: number
          subcontrato_nombre: string
          unidad?: string | null
        }
        Update: {
          cantidad?: number
          comentario?: string | null
          contrato_colaborativo_id?: string | null
          contrato_item_id?: number | null
          contrato_operativo_id?: number | null
          created_at?: string | null
          empresa?: string
          empresa_origen?: string | null
          enlace_partida_id?: string | null
          enviado_por_auth_id?: string | null
          estado?: string
          fecha?: string
          id?: number
          obra_nombre?: string
          obra_origen_id?: number | null
          partida_nombre?: string
          revisado_at?: string | null
          revisado_por?: string | null
          subcontrato_id?: number
          subcontrato_nombre?: string
          unidad?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subcontrato_avances_contrato_colaborativo_id_fkey"
            columns: ["contrato_colaborativo_id"]
            isOneToOne: false
            referencedRelation: "contratos_colaborativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_avances_contrato_item_id_fkey"
            columns: ["contrato_item_id"]
            isOneToOne: false
            referencedRelation: "subcontrato_contrato_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_avances_contrato_operativo_id_fkey"
            columns: ["contrato_operativo_id"]
            isOneToOne: false
            referencedRelation: "subcontrato_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_avances_enlace_partida_id_fkey"
            columns: ["enlace_partida_id"]
            isOneToOne: false
            referencedRelation: "contratos_colaborativos_partidas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_avances_obra_origen_id_fkey"
            columns: ["obra_origen_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_avances_obra_origen_id_fkey"
            columns: ["obra_origen_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "subcontrato_avances_obra_origen_id_fkey"
            columns: ["obra_origen_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      subcontrato_contrato_items: {
        Row: {
          cantidad: number
          codigo: string | null
          contrato_id: number
          created_at: string
          descripcion: string
          empresa: string
          id: number
          orden: number
          partida_id: number | null
          precio_unitario: number
          reporta_avance: boolean
          tipo_item: string
          unidad: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cantidad?: number
          codigo?: string | null
          contrato_id: number
          created_at?: string
          descripcion: string
          empresa: string
          id?: number
          orden?: number
          partida_id?: number | null
          precio_unitario?: number
          reporta_avance?: boolean
          tipo_item?: string
          unidad?: string | null
          updated_at?: string
        }
        Update: {
          cantidad?: number
          codigo?: string | null
          contrato_id?: number
          created_at?: string
          descripcion?: string
          empresa?: string
          id?: number
          orden?: number
          partida_id?: number | null
          precio_unitario?: number
          reporta_avance?: boolean
          tipo_item?: string
          unidad?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subcontrato_contrato_items_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "subcontrato_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_contrato_items_partida_id_fkey"
            columns: ["partida_id"]
            isOneToOne: false
            referencedRelation: "partidas_obra"
            referencedColumns: ["id"]
          },
        ]
      }
      subcontrato_contratos: {
        Row: {
          codigo: string
          creado_por: string | null
          created_at: string
          descripcion: string | null
          empresa: string
          estado: string
          fecha_inicio: string | null
          fecha_termino: string | null
          id: number
          moneda: string
          monto_contrato: number
          nombre: string
          obra_id: number
          obra_nombre: string
          observaciones: string | null
          reporta_asistencia: boolean
          reporta_avances: boolean
          reporta_estados_pago: boolean
          responsable_operacion_email: string | null
          responsable_operacion_nombre: string | null
          subcontratista_id: number
          tipo_vinculo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          creado_por?: string | null
          created_at?: string
          descripcion?: string | null
          empresa: string
          estado?: string
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: number
          moneda?: string
          monto_contrato?: number
          nombre: string
          obra_id: number
          obra_nombre: string
          observaciones?: string | null
          reporta_asistencia?: boolean
          reporta_avances?: boolean
          reporta_estados_pago?: boolean
          responsable_operacion_email?: string | null
          responsable_operacion_nombre?: string | null
          subcontratista_id: number
          tipo_vinculo?: string
          updated_at?: string
        }
        Update: {
          codigo?: string
          creado_por?: string | null
          created_at?: string
          descripcion?: string | null
          empresa?: string
          estado?: string
          fecha_inicio?: string | null
          fecha_termino?: string | null
          id?: number
          moneda?: string
          monto_contrato?: number
          nombre?: string
          obra_id?: number
          obra_nombre?: string
          observaciones?: string | null
          reporta_asistencia?: boolean
          reporta_avances?: boolean
          reporta_estados_pago?: boolean
          responsable_operacion_email?: string | null
          responsable_operacion_nombre?: string | null
          subcontratista_id?: number
          tipo_vinculo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subcontrato_contratos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_contratos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "subcontrato_contratos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "subcontrato_contratos_subcontratista_id_fkey"
            columns: ["subcontratista_id"]
            isOneToOne: false
            referencedRelation: "acreditaciones_subcontratos"
            referencedColumns: ["id"]
          },
        ]
      }
      subcontrato_ep_documentos: {
        Row: {
          archivo_nombre: string
          archivo_path: string
          cargado_por: string | null
          created_at: string
          estado: string
          estado_pago_id: number
          id: number
          mime_type: string | null
          observacion_revision: string | null
          periodo_desde: string | null
          periodo_hasta: string | null
          requisito_id: number
          revisado_at: string | null
          revisado_por: string | null
          tamano_bytes: number | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          archivo_nombre: string
          archivo_path: string
          cargado_por?: string | null
          created_at?: string
          estado?: string
          estado_pago_id: number
          id?: number
          mime_type?: string | null
          observacion_revision?: string | null
          periodo_desde?: string | null
          periodo_hasta?: string | null
          requisito_id: number
          revisado_at?: string | null
          revisado_por?: string | null
          tamano_bytes?: number | null
          updated_at?: string
          version?: number
        }
        Update: {
          archivo_nombre?: string
          archivo_path?: string
          cargado_por?: string | null
          created_at?: string
          estado?: string
          estado_pago_id?: number
          id?: number
          mime_type?: string | null
          observacion_revision?: string | null
          periodo_desde?: string | null
          periodo_hasta?: string | null
          requisito_id?: number
          revisado_at?: string | null
          revisado_por?: string | null
          tamano_bytes?: number | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "subcontrato_ep_documentos_estado_pago_id_fkey"
            columns: ["estado_pago_id"]
            isOneToOne: false
            referencedRelation: "subcontrato_estados_pago"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_ep_documentos_requisito_id_fkey"
            columns: ["requisito_id"]
            isOneToOne: false
            referencedRelation: "subcontrato_ep_requisitos"
            referencedColumns: ["id"]
          },
        ]
      }
      subcontrato_ep_historial: {
        Row: {
          accion: string
          actor_cargo: string | null
          actor_empresa: string | null
          actor_nombre: string | null
          actor_rut: string | null
          created_at: string
          detalle: string | null
          documento_id: number | null
          estado_destino: string | null
          estado_origen: string | null
          estado_pago_id: number
          id: number
        }
        ComputedFields: never
        Insert: {
          accion: string
          actor_cargo?: string | null
          actor_empresa?: string | null
          actor_nombre?: string | null
          actor_rut?: string | null
          created_at?: string
          detalle?: string | null
          documento_id?: number | null
          estado_destino?: string | null
          estado_origen?: string | null
          estado_pago_id: number
          id?: number
        }
        Update: {
          accion?: string
          actor_cargo?: string | null
          actor_empresa?: string | null
          actor_nombre?: string | null
          actor_rut?: string | null
          created_at?: string
          detalle?: string | null
          documento_id?: number | null
          estado_destino?: string | null
          estado_origen?: string | null
          estado_pago_id?: number
          id?: number
        }
        Relationships: [
          {
            foreignKeyName: "subcontrato_ep_historial_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "subcontrato_ep_documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_ep_historial_estado_pago_id_fkey"
            columns: ["estado_pago_id"]
            isOneToOne: false
            referencedRelation: "subcontrato_estados_pago"
            referencedColumns: ["id"]
          },
        ]
      }
      subcontrato_ep_requisitos: {
        Row: {
          activo: boolean
          categoria: string
          codigo: string
          created_at: string
          descripcion: string | null
          empresa: string
          fundamento: string | null
          id: number
          nombre: string
          obligatorio: boolean
          obra_nombre: string | null
          orden: number
          requiere_vigencia: boolean
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          categoria?: string
          codigo: string
          created_at?: string
          descripcion?: string | null
          empresa: string
          fundamento?: string | null
          id?: number
          nombre: string
          obligatorio?: boolean
          obra_nombre?: string | null
          orden?: number
          requiere_vigencia?: boolean
        }
        Update: {
          activo?: boolean
          categoria?: string
          codigo?: string
          created_at?: string
          descripcion?: string | null
          empresa?: string
          fundamento?: string | null
          id?: number
          nombre?: string
          obligatorio?: boolean
          obra_nombre?: string | null
          orden?: number
          requiere_vigencia?: boolean
        }
        Relationships: []
      }
      subcontrato_estados_pago: {
        Row: {
          aprobado_at: string | null
          aprobado_por: string | null
          contrato_colaborativo_id: string | null
          contrato_operativo_id: number | null
          costo_real_id: number | null
          created_at: string | null
          empresa: string
          empresa_origen: string | null
          enviado_por_auth_id: string | null
          estado: string
          factura_folio: string | null
          factura_url: string | null
          id: number
          monto_aprobado: number | null
          monto_presentado: number
          numero: number
          obra_nombre: string
          obra_origen_id: number | null
          observaciones: string | null
          periodo_desde: string
          periodo_hasta: string
          subcontrato_id: number
          subcontrato_nombre: string
        }
        ComputedFields: never
        Insert: {
          aprobado_at?: string | null
          aprobado_por?: string | null
          contrato_colaborativo_id?: string | null
          contrato_operativo_id?: number | null
          costo_real_id?: number | null
          created_at?: string | null
          empresa: string
          empresa_origen?: string | null
          enviado_por_auth_id?: string | null
          estado?: string
          factura_folio?: string | null
          factura_url?: string | null
          id?: number
          monto_aprobado?: number | null
          monto_presentado: number
          numero: number
          obra_nombre: string
          obra_origen_id?: number | null
          observaciones?: string | null
          periodo_desde: string
          periodo_hasta: string
          subcontrato_id: number
          subcontrato_nombre: string
        }
        Update: {
          aprobado_at?: string | null
          aprobado_por?: string | null
          contrato_colaborativo_id?: string | null
          contrato_operativo_id?: number | null
          costo_real_id?: number | null
          created_at?: string | null
          empresa?: string
          empresa_origen?: string | null
          enviado_por_auth_id?: string | null
          estado?: string
          factura_folio?: string | null
          factura_url?: string | null
          id?: number
          monto_aprobado?: number | null
          monto_presentado?: number
          numero?: number
          obra_nombre?: string
          obra_origen_id?: number | null
          observaciones?: string | null
          periodo_desde?: string
          periodo_hasta?: string
          subcontrato_id?: number
          subcontrato_nombre?: string
        }
        Relationships: [
          {
            foreignKeyName: "subcontrato_estados_pago_contrato_colaborativo_id_fkey"
            columns: ["contrato_colaborativo_id"]
            isOneToOne: false
            referencedRelation: "contratos_colaborativos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_estados_pago_contrato_operativo_id_fkey"
            columns: ["contrato_operativo_id"]
            isOneToOne: false
            referencedRelation: "subcontrato_contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_estados_pago_obra_origen_id_fkey"
            columns: ["obra_origen_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_estados_pago_obra_origen_id_fkey"
            columns: ["obra_origen_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "subcontrato_estados_pago_obra_origen_id_fkey"
            columns: ["obra_origen_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
        ]
      }
      subcontrato_operacion_perfiles: {
        Row: {
          activo: boolean
          clave_hash: string
          contacto_email: string | null
          contacto_nombre: string
          creado_por: string | null
          created_at: string
          empresa: string
          id: number
          obra_id: number
          subcontratista_id: number
          token_acceso: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          clave_hash: string
          contacto_email?: string | null
          contacto_nombre: string
          creado_por?: string | null
          created_at?: string
          empresa: string
          id?: number
          obra_id: number
          subcontratista_id: number
          token_acceso: string
          updated_at?: string
        }
        Update: {
          activo?: boolean
          clave_hash?: string
          contacto_email?: string | null
          contacto_nombre?: string
          creado_por?: string | null
          created_at?: string
          empresa?: string
          id?: number
          obra_id?: number
          subcontratista_id?: number
          token_acceso?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subcontrato_operacion_perfiles_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcontrato_operacion_perfiles_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_automaticos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "subcontrato_operacion_perfiles_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "rrhh_costos_personal_vigentes"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "subcontrato_operacion_perfiles_subcontratista_id_fkey"
            columns: ["subcontratista_id"]
            isOneToOne: false
            referencedRelation: "acreditaciones_subcontratos"
            referencedColumns: ["id"]
          },
        ]
      }
      subcontrato_portal_intentos: {
        Row: {
          created_at: string
          id: number
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          token_hash: string
        }
        Update: {
          created_at?: string
          id?: number
          token_hash?: string
        }
        Relationships: []
      }
      trello_registros_config: {
        Row: {
          activo: boolean
          actualizado_at: string | null
          desde: string
          empresa: string
          lock_owner: string | null
          lock_until: string | null
          tablero_id: string
          ultimo_error: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          actualizado_at?: string | null
          desde?: string
          empresa: string
          lock_owner?: string | null
          lock_until?: string | null
          tablero_id: string
          ultimo_error?: string | null
        }
        Update: {
          activo?: boolean
          actualizado_at?: string | null
          desde?: string
          empresa?: string
          lock_owner?: string | null
          lock_until?: string | null
          tablero_id?: string
          ultimo_error?: string | null
        }
        Relationships: []
      }
      trello_registros_envios: {
        Row: {
          adjunto_id: string | null
          creado_at: string
          estado: string
          formulario: NonNullable<Json>
          formulario_id: number
          fuente: string
          intentos: number
          reemplazar_pdf: boolean
          respuesta_id: number
          siguiente_intento: string
          sincronizado_at: string | null
          tarjeta_id: string | null
          tarjeta_url: string | null
          ultimo_error: string | null
        }
        ComputedFields: never
        Insert: {
          adjunto_id?: string | null
          creado_at?: string
          estado?: string
          formulario: NonNullable<Json>
          formulario_id: number
          fuente?: string
          intentos?: number
          reemplazar_pdf?: boolean
          respuesta_id: number
          siguiente_intento?: string
          sincronizado_at?: string | null
          tarjeta_id?: string | null
          tarjeta_url?: string | null
          ultimo_error?: string | null
        }
        Update: {
          adjunto_id?: string | null
          creado_at?: string
          estado?: string
          formulario?: NonNullable<Json>
          formulario_id?: number
          fuente?: string
          intentos?: number
          reemplazar_pdf?: boolean
          respuesta_id?: number
          siguiente_intento?: string
          sincronizado_at?: string | null
          tarjeta_id?: string | null
          tarjeta_url?: string | null
          ultimo_error?: string | null
        }
        Relationships: []
      }
      trello_registros_listas: {
        Row: {
          formulario_id: number
          lista_id: string
          nombre: string
        }
        ComputedFields: never
        Insert: {
          formulario_id: number
          lista_id: string
          nombre: string
        }
        Update: {
          formulario_id?: number
          lista_id?: string
          nombre?: string
        }
        Relationships: []
      }
      usuarios: {
        Row: {
          auth_user_id: string | null
          cargo: string | null
          contrasena: string | null
          correo: string | null
          created_at: string | null
          empresa: string | null
          id: number
          modulos: string | null
          nombre: string | null
          obras: string | null
          permisos: NonNullable<Json>
          permisos_actualizados_en: string | null
          permisos_actualizados_por: string | null
          rol: string | null
          rol_base: string | null
          submenus: string | null
          trabajador_rut: string | null
          usuario: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id?: string | null
          cargo?: string | null
          contrasena?: string | null
          correo?: string | null
          created_at?: string | null
          empresa?: string | null
          id?: number
          modulos?: string | null
          nombre?: string | null
          obras?: string | null
          permisos?: NonNullable<Json>
          permisos_actualizados_en?: string | null
          permisos_actualizados_por?: string | null
          rol?: string | null
          rol_base?: string | null
          submenus?: string | null
          trabajador_rut?: string | null
          usuario: string
        }
        Update: {
          auth_user_id?: string | null
          cargo?: string | null
          contrasena?: string | null
          correo?: string | null
          created_at?: string | null
          empresa?: string | null
          id?: number
          modulos?: string | null
          nombre?: string | null
          obras?: string | null
          permisos?: NonNullable<Json>
          permisos_actualizados_en?: string | null
          permisos_actualizados_por?: string | null
          rol?: string | null
          rol_base?: string | null
          submenus?: string | null
          trabajador_rut?: string | null
          usuario?: string
        }
        Relationships: []
      }
    }
    Views: {
      maestro_personal_asignaciones: {
        Row: {
          empresa: string | null
          id: number | null
          otras_asignaciones: Json | null
        }
        ComputedFields: never
        Relationships: []
      }
      maestro_personal_completo: {
        Row: {
          afp: string | null
          area: string | null
          banco: string | null
          cargo: string | null
          causal_termino_contrato: string | null
          centro_gestion_defecto_id: number | null
          centro_gestion_id: number | null
          centro_trabajo: string | null
          centro_trabajo_id: number | null
          colacion: number | null
          created_at: string | null
          email: string | null
          empresa: string | null
          estado: string | null
          fecha_asig: string | null
          fecha_inicio_contrato: string | null
          fecha_vencimiento_contrato: string | null
          fono: string | null
          gratificacion: string | null
          horas_semanales: number | null
          id: number | null
          inicio: string | null
          movilizacion: number | null
          nombre: string | null
          numero_cuenta: string | null
          obra_nombre: string | null
          otras_asignaciones: Json | null
          prevision_salud: string | null
          rut: string | null
          sueldo_base: number | null
          termino: string | null
          tipo_contrato: string | null
          tipo_cuenta: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      maquinaria_cargos_diarios: {
        Row: {
          empresa: string | null
          equipo_id: string | null
          equipo_patente: string | null
          equipo_tipo: string | null
          fecha: string | null
          monto: number | null
          obra_nombre: string | null
          reporte_id: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      rrhh_costos_personal_automaticos: {
        Row: {
          centro_gestion_id: number | null
          desglose: Json | null
          empresa: string | null
          estado_imputacion_partidas: string | null
          fecha: string | null
          fuente: string | null
          id: string | null
          monto_real: number | null
          nomina_id: number | null
          nomina_item_id: number | null
          obra_id: number | null
          obra_liquidaciones_partidas: Json | null
          obra_nombre: string | null
          periodo: string | null
          trabajador: string | null
          trabajador_id: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      rrhh_costos_personal_vigentes: {
        Row: {
          centro_gestion_id: number | null
          desglose: Json | null
          empresa: string | null
          estado_imputacion_partidas: string | null
          fecha: string | null
          fuente: string | null
          historial_imputacion: Json | null
          id: string | null
          monto_real: number | null
          nomina_id: number | null
          nomina_item_id: number | null
          obra_id: number | null
          obra_liquidaciones_partidas: Json | null
          obra_nombre: string | null
          periodo: string | null
          trabajador: string | null
          trabajador_id: number | null
          version_imputacion: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      rrhh_personal_centros_detalle: {
        Row: {
          actualizado_en: string | null
          actualizado_por: string | null
          centro_activo: boolean | null
          centro_codigo: string | null
          centro_gestion_id: number | null
          centro_nombre: string | null
          creado_en: string | null
          creado_por: string | null
          empresa: string | null
          fecha_inicio: string | null
          fecha_termino: string | null
          id: number | null
          trabajador_id: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "rrhh_personal_centros_empresa_centro_gestion_id_fkey"
            columns: ["empresa", "centro_gestion_id"]
            isOneToOne: false
            referencedRelation: "facturacion_centros_gestion"
            referencedColumns: ["empresa", "id"]
          },
          {
            foreignKeyName: "rrhh_personal_centros_empresa_trabajador_id_fkey"
            columns: ["empresa", "trabajador_id"]
            isOneToOne: false
            referencedRelation: "maestro_personal"
            referencedColumns: ["empresa", "id"]
          },
        ]
      }
    }
    Functions: {
      actualizar_ficha_obra: {
        Args: {
          p_datos: Json
          p_empresa: string
          p_nombre_anterior: string
          p_obra: number
        }
        Returns: Json
      }
      aprobar_ep_subcontrato_y_cargar_costo: {
        Args: { p_aprobado_por: string; p_estado_pago_id: number }
        Returns: number
      }
      aprobar_imputaciones_personal: {
        Args: { p_decisiones: Json; p_empresa: string }
        Returns: number
      }
      asignar_equipos_cuadrilla: {
        Args: {
          p_cuadrilla: number
          p_desde: string
          p_empresa: string
          p_equipos: number[]
          p_motivo: string
          p_obra: number
        }
        Returns: number
      }
      asignar_equipos_historicos: {
        Args: {
          p_empresa: string
          p_equipos: number[]
          p_inicio: string
          p_obra: number
          p_termino: string
        }
        Returns: number
      }
      asignar_folio_dte: { Args: { p_documento: string }; Returns: number }
      asignar_grupo_equipos: {
        Args: {
          p_confirmar_traslado?: boolean
          p_desde: string
          p_destino: string
          p_empresa: string
          p_equipo_ids: number[]
          p_grupo_id: number
          p_hasta?: string
          p_version: string
        }
        Returns: Json
      }
      asignar_personal_obra_lote: {
        Args: {
          p_empresa: string
          p_fecha: string
          p_obra: number
          p_trabajadores: number[]
        }
        Returns: Json
      }
      asignar_usuarios_cuadrilla: {
        Args: {
          p_empresa: string
          p_id: number
          p_obra: number
          p_usuarios: string[]
        }
        Returns: Json
      }
      baja_equipo_obra: {
        Args: {
          p_empresa: string
          p_fecha: string
          p_obra: number
          p_periodo: number
        }
        Returns: undefined
      }
      cambiar_estado_equipo: {
        Args: {
          p_empresa: string
          p_equipo: number
          p_estado: string
          p_fecha: string
          p_motivo: string
          p_obra: number
          p_suspender: boolean
        }
        Returns: Json
      }
      collect_equipment_pending_mail: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      collect_form_alert_mail: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      configurar_reporte_maquinaria: {
        Args: { p_accion: string; p_datos?: Json; p_empresa: string }
        Returns: Json
      }
      corregir_reporte_maquinaria: {
        Args: { p_datos: Json; p_id: number }
        Returns: Json
      }
      costos_laborales_obra_agrupados: {
        Args: { p_empresa: string; p_obra: number }
        Returns: {
          fecha: string
          monto_real: number
          obra_liquidaciones_partidas: Json
        }[]
      }
      cuadrilla_integrantes_vigentes: {
        Args: {
          p_cuadrilla: number
          p_empresa: string
          p_fecha: string
          p_obra: number
          p_original: Json
        }
        Returns: Json
      }
      distribuir_nomina_a_obras: {
        Args: { p_nomina_id: number }
        Returns: Json
      }
      distribuir_nomina_a_obras_base: {
        Args: { p_nomina_id: number }
        Returns: Json
      }
      distribuir_nomina_partidas_por_asistencia: {
        Args: { p_nomina_id: number }
        Returns: Json
      }
      eliminar_avance_conciliado: {
        Args: {
          p_part: number
          p_report: number
          p_revision: number
          p_session: string
          p_work: number
        }
        Returns: number
      }
      eliminar_partida_presupuesto_obra: {
        Args: { p_incluir_descendientes?: boolean; p_partida_obra_id: number }
        Returns: Json
      }
      enex_assignments_export: {
        Args: { p_company: string; p_ids: string[] }
        Returns: Json
      }
      enex_charge_center: {
        Args: { p_center: number; p_company: string; p_id: string }
        Returns: undefined
      }
      enex_claim_pending_email: { Args: { p_delivery: number }; Returns: Json }
      enex_import_email_alert: {
        Args: { p_email_id: string; p_extra: Json; p_movement: Json }
        Returns: Json
      }
      enex_import_server: {
        Args: { p_evidence: Json; p_rows: Json; p_run: string }
        Returns: Json
      }
      enex_my_history: {
        Args: {
          p_company: string
          p_from?: string
          p_page?: number
          p_through?: string
        }
        Returns: Json
      }
      enex_my_pending: { Args: { p_company: string }; Returns: Json }
      equipment_pending_mail_result: {
        Args: {
          p_detail?: string
          p_id: number
          p_provider?: string
          p_state: string
        }
        Returns: undefined
      }
      equipment_start_meter: {
        Args: { p_anterior?: number; p_equipo: number; p_lectura?: number }
        Returns: Json
      }
      equipo_copiar_checklist: {
        Args: { p_equipo: number; p_formulario: number }
        Returns: Json
      }
      equipo_lectura_fecha: {
        Args: { p_equipo: number; p_fecha: string }
        Returns: Json
      }
      equipo_obra_registro: {
        Args: { p_equipo: number; p_fecha: string; p_obra: number }
        Returns: Json
      }
      equipo_obras_fecha: {
        Args: { p_equipo: number; p_fecha: string }
        Returns: Json
      }
      equipo_qr_actor: {
        Args: {
          p_empresa: string
          p_equipo: number
          p_fecha: string
          p_rut: string
        }
        Returns: Json
      }
      equipo_qr_mantencion: {
        Args: { p_datos: Json; p_equipo: number; p_solicitud: string }
        Returns: Json
      }
      equipo_qr_persona: {
        Args: { p_empresa: string; p_rut: string }
        Returns: Json
      }
      especialidad_responsabilidades_rol: {
        Args: {
          p_codigos?: string[]
          p_empresa: string
          p_esperados?: string[]
          p_rol: number
        }
        Returns: string[]
      }
      estadisticas_jornadas_flota: {
        Args: { p_corte: string; p_feriados?: string[]; p_obra: number }
        Returns: Json
      }
      excluir_cargo_maquinaria_obra: {
        Args: {
          p_cargo: string
          p_empresa: string
          p_monto: number
          p_motivo: string
          p_obra: number
          p_version: number
        }
        Returns: Json
      }
      filter_legacy_notification_emails: {
        Args: { p_code: string; p_company: string; p_emails: string[] }
        Returns: string[]
      }
      form_alert_mail_result: {
        Args: {
          p_detail?: string
          p_id: number
          p_provider?: string
          p_state: string
        }
        Returns: undefined
      }
      formulario_catalogo_vinculado: {
        Args: { p_campo_id: string; p_token: string }
        Returns: Json
      }
      formulario_centros_gestion: { Args: { p_token: string }; Returns: Json }
      formulario_persona_empresa: {
        Args: { p_empresa: string; p_rut: string }
        Returns: {
          cargo: string
          id: number
          nombre: string
          rut: string
        }[]
      }
      gestionar_categoria_equipo: {
        Args: {
          p_accion: string
          p_empresa: string
          p_id?: number
          p_nombre?: string
          p_reemplazo?: number
        }
        Returns: number
      }
      gestionar_grupo_equipos: {
        Args: {
          p_accion: string
          p_descripcion?: string
          p_empresa: string
          p_equipo_ids?: number[]
          p_id?: number
          p_nombre?: string
          p_version?: string
        }
        Returns: Json
      }
      gestionar_operadores_maquinaria: {
        Args: { p_accion: string; p_datos?: Json; p_empresa: string }
        Returns: Json
      }
      gestionar_personal_centros: {
        Args: {
          p_accion?: string
          p_centros: number[]
          p_empresa: string
          p_inicio: string
          p_termino?: string
          p_trabajadores: number[]
        }
        Returns: Json
      }
      guardar_correos_obra: {
        Args: {
          p_contextos: Json
          p_empresa: string
          p_obra: number
          p_version: string
        }
        Returns: string
      }
      guardar_cuadrilla_vigencia: {
        Args: {
          p_desde: string
          p_empresa: string
          p_especialidad: string
          p_id: number
          p_lider: string
          p_miembros: Json
          p_motivo: string
          p_nombre: string
          p_obra: number
          p_version: number
        }
        Returns: Json
      }
      guardar_imputacion_maquinaria_partidas: {
        Args: {
          p_cargo: string
          p_distribucion: Json
          p_empresa: string
          p_monto: number
          p_motivo: string
          p_obra: number
          p_version: number
        }
        Returns: Json
      }
      guardar_imputacion_personal_partidas: {
        Args: {
          p_cargo: string
          p_distribucion: Json
          p_empresa: string
          p_monto: number
          p_motivo: string
          p_obra: number
          p_version: number
        }
        Returns: Json
      }
      guardar_jornada_obra: {
        Args: {
          p_desde: string
          p_jornada: Json
          p_motivo: string
          p_obra: number
          p_revision?: number
        }
        Returns: Json
      }
      guardar_operador_externo: {
        Args: { p_datos: Json; p_empresa: string }
        Returns: Json
      }
      guardar_periodo_cargos_obra: {
        Args: {
          p_desde: string
          p_empresa: string
          p_hasta: string
          p_motivo: string
          p_obra: number
          p_version: number
        }
        Returns: Json
      }
      guardar_regla_sin_asistencia: {
        Args: {
          p_activa: boolean
          p_centro: number
          p_desde: string
          p_dias: number[]
          p_empresa: string
          p_hasta: string
          p_hora: string
          p_trabajador: number
        }
        Returns: number
      }
      guardar_reglas_sin_asistencia_lote: {
        Args: {
          p_activa?: boolean
          p_centro: number
          p_desde: string
          p_dias: number[]
          p_empresa: string
          p_hasta: string
          p_horas_extra?: number
          p_reemplazar?: boolean
          p_trabajadores: number[]
        }
        Returns: Json
      }
      guardar_responsabilidades_rol: {
        Args: {
          p_codigos: string[]
          p_empresa: string
          p_esperados: string[]
          p_rol: number
        }
        Returns: undefined
      }
      ia_finalizar_consumo: {
        Args: {
          p_confianza: number
          p_costo_usd: number
          p_duracion_ms: number
          p_error_detalle: string
          p_estado: string
          p_id: string
          p_metadatos?: Json
          p_tokens_entrada: number
          p_tokens_salida: number
        }
        Returns: undefined
      }
      ia_reservar_consumo: {
        Args: {
          p_auth_user_id: string
          p_empresa: string
          p_funcion: string
          p_modelo: string
          p_obra_nombre: string
          p_reserva_usd?: number
          p_usuario: string
        }
        Returns: string
      }
      import_enex_movements: {
        Args: { p_company: string; p_rows: Json }
        Returns: Json
      }
      importar_personal_solo_nuevos: {
        Args: { p_empresa: string; p_filas: Json }
        Returns: Json
      }
      importar_presupuesto_bc3_completo: {
        Args: {
          p_globales?: Json
          p_items: Json
          p_moneda_base?: string
          p_origen?: string
          p_presupuesto_id: number
          p_recursos: Json
        }
        Returns: Json
      }
      importar_presupuesto_bc3_detallado: {
        Args: {
          p_items: Json
          p_moneda_base?: string
          p_origen?: string
          p_presupuesto_id: number
          p_recursos: Json
        }
        Returns: Json
      }
      importar_presupuesto_excel: {
        Args: {
          p_moneda_base?: string
          p_partidas: Json
          p_presupuesto_id: number
          p_recursos: Json
        }
        Returns: Json
      }
      importar_presupuesto_excel_v2: {
        Args: {
          p_moneda_base?: string
          p_partidas: Json
          p_presupuesto_id: number
          p_recursos: Json
        }
        Returns: Json
      }
      importar_presupuesto_jerarquico: {
        Args: {
          p_items: Json
          p_moneda_base?: string
          p_origen?: string
          p_presupuesto_id: number
          p_recursos: Json
        }
        Returns: Json
      }
      imputar_gastos_importados: {
        Args: {
          p_costos: Json
          p_empresa: string
          p_obra: number
          p_partidas: Json
        }
        Returns: Json
      }
      issue_enex_invoice: {
        Args: { p_expected: Json; p_id: string; p_invoice: Json }
        Returns: {
          actor: string
          document: string
          empresa: string
          id: string
          invoice: NonNullable<Json>
          issued_at: string
          issuer_rut: string
          portal: string
          reconciliation: NonNullable<Json>
          source_path: string
        }
        SetofOptions: {
          from: "*"
          to: "enex_invoices"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      obra_formulario_actor: {
        Args: { p_obra: number; p_rut: string }
        Returns: {
          cargo: string
          id: number
          nombre: string
          rut: string
        }[]
      }
      obra_supervisores_disponibles: {
        Args: { p_empresa: string }
        Returns: Json
      }
      permisos_imputaciones_personal_obra: {
        Args: { p_empresa: string; p_obra: number }
        Returns: Json
      }
      preparar_imputaciones_personal: {
        Args: { p_empresa: string; p_periodo: string }
        Returns: number
      }
      preview_enex_invoice: { Args: { p_invoice: Json }; Returns: Json }
      progress_activities: {
        Args: {
          p_date: string
          p_entries?: Json
          p_revision?: number
          p_work: number
        }
        Returns: Json
      }
      protocol_review_api: {
        Args: {
          p_id: string
          p_kind: string
          p_revision: number
          p_work: number
        }
        Returns: Json
      }
      puede_configurar_trello: { Args: { p_obra: number }; Returns: boolean }
      quality_specialties_api: {
        Args: { p_action: string; p_data?: Json; p_work: number }
        Returns: Json
      }
      reasignar_equipos_con_registros: {
        Args: {
          p_empresa: string
          p_equipos: number[]
          p_fecha: string
          p_hasta: string
          p_obra: number
        }
        Returns: Json
      }
      reemplazar_presupuesto_bc3_completo: {
        Args: {
          p_globales?: Json
          p_items: Json
          p_moneda_base?: string
          p_origen?: string
          p_presupuesto_id: number
          p_recursos: Json
        }
        Returns: Json
      }
      registrar_error_cliente: {
        Args: { p_contexto?: Json; p_mensaje: string; p_stack?: string }
        Returns: number
      }
      registrar_reporte_maquinaria: {
        Args: { p_datos: Json; p_equipo_id: number; p_solicitud: string }
        Returns: Json
      }
      report_progress_activities: {
        Args: { p_entries?: Json; p_report: number; p_revision?: number }
        Returns: Json
      }
      resolver_dia_sin_cargo: {
        Args: { p_empresa: string; p_id: number; p_motivo: string }
        Returns: undefined
      }
      resolver_dias_sin_cargo: {
        Args: { p_empresa: string; p_ids: number[]; p_motivo: string }
        Returns: number
      }
      resolver_pendientes_sin_cargo: {
        Args: { p_empresa: string; p_motivo: string; p_trabajador: number }
        Returns: number
      }
      responder_cierre_maquinaria: {
        Args: {
          p_accion: string
          p_empresa: string
          p_equipos: number[]
          p_fecha: string
          p_obra: number
        }
        Returns: undefined
      }
      revisar_documento_ep_subcontrato: {
        Args: {
          p_documento_id: number
          p_estado: string
          p_observacion?: string
        }
        Returns: string
      }
      save_enex_invoice_draft: {
        Args: { p_id: string; p_invoice: Json; p_revision: number }
        Returns: {
          created_at: string
          created_by: string
          document: string
          emitted_at: string | null
          empresa: string
          id: string
          invoice: NonNullable<Json>
          issuer_rut: string
          portal: string
          revision: number
          source_path: string
          updated_at: string
          updated_by: string
        }
        SetofOptions: {
          from: "*"
          to: "enex_invoice_drafts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_role_notifications: {
        Args: {
          p_company: string
          p_expected: Json
          p_role: number
          p_settings: Json
        }
        Returns: undefined
      }
      solicitudes_api: {
        Args: { p_accion: string; p_datos?: Json; p_perfil: number }
        Returns: Json
      }
      specialty_api: {
        Args: { p_action: string; p_data?: Json; p_work: number }
        Returns: Json
      }
      specialty_catalog_api: {
        Args: { p_action: string; p_data?: Json; p_work: number }
        Returns: Json
      }
      specialty_collect_notifications: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      specialty_email_result: {
        Args: {
          p_error?: string
          p_id: string
          p_provider?: string
          p_status: string
        }
        Returns: undefined
      }
      specialty_progress_state: { Args: { p_work: number }; Returns: Json }
      specialty_registration_api: {
        Args: { p_action: string; p_data?: Json; p_work: number }
        Returns: Json
      }
      sync_work_alerts: {
        Args: {
          p_alerts: Json
          p_company: string
          p_cutoff: string
          p_work: number
        }
        Returns: undefined
      }
      trello_registros_lock: {
        Args: { p_owner: string; p_release?: boolean }
        Returns: boolean
      }
      validar_cron_mandante: { Args: { p_secret: string }; Returns: boolean }
      verify_internal_cron_secret: {
        Args: { p_secret: string }
        Returns: boolean
      }
      work_fronts_api: {
        Args: { p_action: string; p_data?: Json; p_work: number }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
