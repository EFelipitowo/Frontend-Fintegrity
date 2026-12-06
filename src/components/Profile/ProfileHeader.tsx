import React from 'react';

// --- OPCIONES DE MERCADO / RUBRO ---
const MARKET_OPTIONS = [
  "Tecnología & Software",
  "Ciencia & Biotecnología",
  "Fintech & Servicios Financieros",
  "Industria, Energía & Proveedores",
  "AgTech & Alimentación",
  "Comercio, Retail & Logística",
  "Impacto & Sostenibilidad",
  "Servicios Profesionales"
];

interface ProfileHeaderProps {
  profile: {
    company_name: string;
    company_type?: string;
    company_market?: string;
    business_phase?: string;
    femaleLeadership?: boolean;
    briefDescription?: string;
    logo_url?: string;
  };
  logoPreview: string | null;
  isOwner: boolean;
  viewMode: 'public' | 'private';
  isEditing: boolean;
  isSaving: boolean;
  editedBriefDescription: string;
  editedCompanyMarket: string;
  onEditToggle: () => void;
  onSave: () => void;
  onCancel: () => void;
  onLogoChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBriefDescriptionChange: (value: string) => void;
  onCompanyMarketChange: (value: string) => void; 
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  profile,
  logoPreview,
  isOwner,
  viewMode,
  isEditing,
  isSaving,
  editedBriefDescription,
  editedCompanyMarket,
  onEditToggle,
  onSave,
  onCancel,
  onLogoChange,
  onBriefDescriptionChange,
  onCompanyMarketChange
}) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-8 md:p-10 shadow-sm mb-10 relative overflow-hidden">
      <div className="absolute top-0 right-0 w-64 h-64 bg-linear-to-br from-[#72efdd]/10 to-transparent rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

      <div className="flex flex-col md:flex-row items-center md:items-start gap-8 relative z-10">
        {/* Logo */}
        <div className="relative group shrink-0 flex flex-col items-center gap-3">
          <div className="relative">
            <div className="w-32 h-32 rounded-2xl bg-linear-to-br from-[#7400b8]/5 to-[#5390d9]/5 border border-slate-200 flex items-center justify-center overflow-hidden shadow-sm">
              {logoPreview ? (
                <img src={logoPreview} alt={profile.company_name} className="w-full h-auto object-contain" />
              ) : (
                <svg className="w-12 h-12 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </div>

            {isOwner && viewMode === 'private' && isEditing && (
              <label className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-2xl cursor-pointer opacity-100 transition-opacity">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <input id="company-logo-upload" type="file" accept="image/*" onChange={onLogoChange} className="hidden" />
              </label>
            )}
          </div>

          {isOwner && viewMode === 'private' && isEditing && (
            <label
              htmlFor="company-logo-upload"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-white shadow-sm transition-all hover:bg-emerald-600 cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Subir Imagen
            </label>
          )}
        </div>

        <div className="flex-1 text-center md:text-left w-full">
          <div className="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
            <div>
              <h1 className="text-3xl md:text-4xl font-bold text-slate-900 mb-2">
                {profile.company_name}
              </h1>
              
              <div className="flex flex-wrap items-center gap-2 mt-3">
                {/* Rubro / Mercado (NUEVO: AHORA ES UN SELECT EN MODO EDICIÓN) */}
                {isEditing ? (
                  <select
                    value={editedCompanyMarket}
                    onChange={(e) => onCompanyMarketChange(e.target.value)}
                    className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md border border-indigo-300 focus:ring-2 focus:ring-indigo-500 outline-none text-indigo-700 bg-indigo-50 cursor-pointer max-w-50 truncate"
                  >
                    <option value="" disabled>Seleccionar rubro...</option>
                    {MARKET_OPTIONS.map(market => (
                      <option key={market} value={market}>
                        {market}
                      </option>
                    ))}
                  </select>
                ) : profile.company_market ? (
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-600 border border-indigo-200">
                    {profile.company_market}
                  </span>
                ) : null}

                {/* Etapa de Negocio */}
                {profile.business_phase && (
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#5390d9]/10 text-[#5390d9] border border-[#5390d9]/20">
                    {profile.business_phase}
                  </span>
                )}

                {/* Liderazgo Femenino */}
                {profile.femaleLeadership && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-pink-50 text-pink-600 border border-pink-200">
                    Liderazgo Femenino
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              {isOwner && viewMode === 'private' && (
                <div className="flex gap-2">
                  {!isEditing ? (
                    <button
                      onClick={onEditToggle}
                      className="px-4 py-2 bg-slate-800 text-white rounded-lg font-semibold hover:bg-slate-700 transition-all flex items-center gap-2 shadow-sm"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                      Editar Perfil
                    </button>
                  ) : (
                    <>
                      <button onClick={onSave} disabled={isSaving} className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500 text-white rounded-lg font-bold hover:bg-emerald-600 transition-all shadow-sm disabled:opacity-70 disabled:cursor-not-allowed">
                        {isSaving && (
                          <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                        )}
                        {isSaving ? 'Guardando...' : 'Guardar'}
                      </button>
                      <button onClick={onCancel} className="px-4 py-2 border border-slate-300 text-slate-600 rounded-lg font-semibold hover:bg-slate-50 transition-all">
                        Cancelar
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 max-w-4xl">
            {isEditing ? (
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase">Descripción Corta</label>
                <textarea
                  value={editedBriefDescription}
                  onChange={(e) => onBriefDescriptionChange(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all resize-y min-h-25 text-slate-700 text-sm"
                  placeholder="Breve descripción que aparece en el encabezado..."
                />
              </div>
            ) : (
              <p className="text-slate-600 leading-relaxed text-[15px]">
                {profile.briefDescription || <span className="italic text-slate-400">Sin descripción disponible.</span>}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};