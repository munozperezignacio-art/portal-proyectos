# Avance por especialidad

Web y app: Avance por especialidad → partida configurada → tipo de registro.
Solo aparecen partidas con alguna acción permitida. Pilas de grava requiere su
catálogo de pilas y conserva Ejecución (suma avance al cierre) y Topografía
(mediciones vinculadas a la misma pila, sin sumar avance). No se configura desde
Avances. El resumen se oculta al pulsar el acceso, sin esperar una consulta.

En Calidad, otras especialidades pueden configurar tipos de registro en Configurar
→ Tipos de registro en Avances. Cada tipo vincula un formulario publicado de la
empresa y uno de los permisos existentes: Avances/Crear, Topografía/Editar o
Calidad/Crear. Además se requieren permisos de formularios y acceso a la obra.
Estos registros son controles, no reportes de producción: no suman cantidades ni
cambian costos. El reporte normal de avance sigue disponible para producción.

Los tipos y catálogos se descargan al abrir la obra con conexión. Los formularios
deben haberse descargado también para completarlos sin conexión. Se conserva la
partida y el tipo en el borrador; al sincronizar se comprueban nuevamente los
permisos y la vinculación. La respuesta guarda esos nombres como historial.
Desactivar o modificar un tipo no cambia respuestas ni protocolos anteriores.

Pruebas: specialtyRegistration.test.mjs, specialtyRegistrationBrowser.mjs,
specialtyAdvanceBrowser.mjs (Mercado, MTV y Asturias; todas las 290 pilas),
mobileSpecialtyBrowser.mjs, mobileOfflineFormsBrowser.mjs y mobileFormEndpoint.test.mjs.
Las pruebas visuales usan componentes reales con transporte aislado: no envían
reportes de prueba a producción. No equivalen a una prueba física en Android.
