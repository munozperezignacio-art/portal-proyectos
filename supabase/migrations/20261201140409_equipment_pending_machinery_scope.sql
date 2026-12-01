-- The existing EMINSG Maquinarias role can have a different base role. Preserve its
-- previously authorized company-wide summary, only while the seeded value is unchanged.
update public.role_notifications n
set settings=jsonb_set(n.settings,'{maquinaria_reporte_pendiente,works}','"all"'),updated_at=now()
from public.roles r where n.empresa='EMINSG' and r.empresa=n.empresa and r.id=n.role_id
and lower(btrim(r.nombre)) in ('maquinaria','maquinarias')
and n.settings->'maquinaria_reporte_pendiente'='{"email":true,"web":false,"mobile":false,"works":"assigned","forms":"all","form_ids":[],"equipment":"all","equipment_ids":[]}'::jsonb;
