const companyAdminRoles = new Set(['administrador de empresa', 'administrador empresa']);

export function canDeleteMachineryReport(user, report) {
  return Boolean(!user?._rolePreview && user?.empresa && report?.id && user.empresa === report.empresa
    && [user.rol, user.rol_base].some(role => companyAdminRoles.has(String(role || '').trim().toLowerCase())));
}

export async function deleteMachineryReport(client, user, report) {
  if (!canDeleteMachineryReport(user, report)) {
    throw new Error('Solo el Administrador de Empresa puede eliminar reportes de su empresa.');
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
