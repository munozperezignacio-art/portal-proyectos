// Logo corporativo para Edge Functions.
// La fuente principal es `config_empresa.logo_url` (bucket público
// `logos-empresa`). `logo_base64` se lee sólo para empresas cuyo logo todavía
// no se trasladó a Storage, así la base no vuelve a leer varios MB por correo.

const isHttpsUrl = value => typeof value === 'string' && /^https:\/\//i.test(value);

export async function loadCompanyBranding(db, company, columns = 'logo_url', cache = null) {
  if (!company) return null;
  if (cache?.has(company)) return cache.get(company);
  const select = columns.split(',').map(c => c.trim()).includes('logo_url') ? columns : `${columns},logo_url`;
  const { data, error } = await db.from('config_empresa').select(select).eq('empresa', company).maybeSingle();
  if (error) throw error;
  let branding = data || null;
  if (branding && !isHttpsUrl(branding.logo_url)) {
    const legacy = await db.from('config_empresa').select('logo_base64').eq('empresa', company).maybeSingle();
    if (legacy.error) throw legacy.error;
    branding = { ...branding, logo_base64: legacy.data?.logo_base64 || null };
  }
  cache?.set(company, branding);
  return branding;
}

// Fuente pública del logo para respuestas a navegadores (formularios y portales).
export function publicBranding(branding) {
  if (!branding) return null;
  const { logo_base64, ...rest } = branding;
  return isHttpsUrl(rest.logo_url) ? rest : { ...rest, logo_base64: logo_base64 || null };
}
