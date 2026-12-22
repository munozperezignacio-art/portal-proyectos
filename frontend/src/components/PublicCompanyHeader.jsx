import React from 'react';
import { companyLogoSrc } from '../utils/companyLogo';

// Cabecera de los minisitios que una empresa comparte con externos
// (acreditación de subcontratistas y proveedores): muestra el logo de la empresa
// que solicita la información, no el de Obraxis. Mientras carga, o si la
// empresa no tiene logo, queda su nombre en texto.
export default function PublicCompanyHeader({ brand, loading = false }) {
  const logo = companyLogoSrc(brand);
  const name = brand?.nombre || '';
  return (
    <header className="mb-5 flex min-h-[78px] w-full items-center overflow-hidden rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 shadow-md sm:min-h-[92px] sm:px-6 sm:py-4" aria-busy={loading || undefined}>
      {logo ? (
        <img
          src={logo}
          alt={name ? `Logo de ${name}` : 'Logo de la empresa'}
          className="block h-[54px] w-auto max-w-[240px] object-contain object-left sm:h-[64px] sm:max-w-[300px]"
        />
      ) : name ? (
        <span className="text-base font-black uppercase tracking-wide text-slate-800 sm:text-lg">{name}</span>
      ) : loading ? (
        <span className="block h-10 w-44 animate-pulse rounded-xl bg-slate-100" aria-hidden="true" />
      ) : null}
    </header>
  );
}
