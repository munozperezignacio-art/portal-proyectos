import { can, MACHINERY_REPORT_DELETE_PERMISSION } from './permissionsCatalog.js';

export function canDeleteMachineryReport(user, report, permissions = user?.permisos || {}) {
  return Boolean(!user?._rolePreview && user?.empresa && report?.id && user.empresa === report.empresa
    && can(user, permissions, MACHINERY_REPORT_DELETE_PERMISSION));
}

export async function deleteMachineryReport(client, user, report, permissions = user?.permisos || {}) {
  if (!canDeleteMachineryReport(user, report, permissions)) {
    throw new Error('No tienes permiso para eliminar reportes de maquinaria de esta empresa.');
  }
  const { data, error } = await client.from('maquinaria_uso_diario').delete()
    .eq('id', report.id).eq('empresa', user.empresa).select('id');
  if (error?.code === '23503') {
    throw new Error('Este reporte tiene una falla vinculada. Debes resolver ese vínculo antes de eliminarlo.');
  }
  if (error) throw error;
  if (data?.length !== 1 || String(data[0].id) !== String(report.id)) {
    throw new Error('No se eliminó el reporte. Revisa tus permisos o actualiza la lista.');
  }
  return data[0].id;
}
