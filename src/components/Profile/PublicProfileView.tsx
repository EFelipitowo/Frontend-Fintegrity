import React from 'react';
import { API_URL } from '../../services/api';
import { DescriptionHero } from './DescriptHero';
import { ExpandableCard } from './ExpandableCard';

interface Convocatoria {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}

interface ProfilePublicViewProps {
  profile: {
    company_name: string;
    company_id: string;
    description?: string;
    servicioOfrecido?: string;
    motivoInversion?: string;
    regionOperaciones?: string;
    contactEmail?: string;
    contactPhone?: string;
    activeConvocatorias?: Convocatoria[];
  };
  publicTab: 'info' | 'onepager' | 'convocatorias';
  onTabChange: (tab: 'info' | 'onepager' | 'convocatorias') => void;
  onePagerStatus: 'checking' | 'available' | 'unavailable';
  pdfKey: number;
  companyId: string;
  companyName: string;
  onNavigate: (path: string) => void;
}

const getConvocatoriaStatus = (startDate: string, endDate: string): 'En curso' | 'Próxima' | 'Cerrada' => {
  const today = new Date().toISOString().split('T')[0];
  if (today < startDate) return 'Próxima';
  if (today > endDate) return 'Cerrada';
  return 'En curso';
};

export const ProfilePublicView: React.FC<ProfilePublicViewProps> = ({
  profile,
  publicTab,
  onTabChange,
  onePagerStatus,
  pdfKey,
  companyId,
  companyName,
  onNavigate
}) => {
  return (
    <div className="animate-fade-in">
      {/* Selector de Pestañas Públicas */}
      <div className="flex gap-2 bg-white p-1.5 rounded-xl w-fit mb-8 border border-slate-200 shadow-sm overflow-x-auto max-w-full">
        <button
          onClick={() => onTabChange('info')}
          className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
            publicTab === 'info' ? 'bg-[#5390d9] text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Información General
        </button>
        <button
          onClick={() => onTabChange('onepager')}
          className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
            publicTab === 'onepager' ? 'bg-[#5390d9] text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a2 2 0 012-2h12a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V5z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 18a4 4 0 018 0" />
          </svg>
          OnePager
        </button>
        <button
          onClick={() => onTabChange('convocatorias')}
          className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
            publicTab === 'convocatorias' ? 'bg-[#5390d9] text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          Convocatorias Activas
        </button>
      </div>

      {/* Contenido de Pestañas Públicas */}
      <div className="tab-content-public">
        {publicTab === 'info' && (
          <div className="space-y-6">
            {/* DESCRIPCIÓN HERO */}
            {profile.description && (
              <DescriptionHero text={profile.description} />
            )}

            {/* GRID CARDS */}
            <div className="grid md:grid-cols-2 gap-5">
              <ExpandableCard
                title="Servicio Ofrecido"
                color="#5390d9"
                content={profile.servicioOfrecido}
                icon={
                  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                    />
                  </svg>
                }
              />

              <ExpandableCard
                title="Motivo de Inversión"
                color="#7400b8"
                content={profile.motivoInversion}
                icon={
                  <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                    />
                  </svg>
                }
              />
            </div>

            {/* UBICACIÓN MODERNA */}
            {profile.regionOperaciones && (
              <div className="bg-white rounded-2xl border border-slate-200 px-6 py-4 shadow-sm flex flex-wrap items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Ubicación:</span>
                {profile.regionOperaciones && (
                  <span className="text-sm font-semibold text-slate-700 bg-slate-50 px-3 py-1 rounded-full border border-slate-200">
                    {profile.regionOperaciones}
                  </span>
                )}
              </div>
            )}

            {/* CONTACTO PÚBLICO */}
            {(profile.contactEmail || profile.contactPhone) && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow duration-300">
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-[#5390d9]/10 flex items-center justify-center text-[#5390d9]">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <h4 className="text-sm font-bold text-slate-700 uppercase tracking-wider">Contacto Directo</h4>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  {profile.contactEmail && (
                    <a
                      href={`mailto:${profile.contactEmail}`}
                      className="group flex items-center gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100 hover:bg-white hover:border-[#5390d9]/30 hover:shadow-sm transition-all duration-200"
                    >
                      <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center text-slate-400 group-hover:text-[#5390d9] group-hover:scale-110 transition-all duration-200">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-0.5">Correo Electrónico</p>
                        <p className="text-sm font-semibold text-slate-700 truncate group-hover:text-[#5390d9] transition-colors">
                          {profile.contactEmail}
                        </p>
                      </div>
                      <svg className="w-4 h-4 text-slate-300 group-hover:text-[#5390d9] group-hover:translate-x-1 transition-all duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </a>
                  )}

                  {profile.contactPhone && (
                    <a
                      href={`https://wa.me/${profile.contactPhone.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center gap-3 p-4 rounded-xl bg-slate-50 border border-slate-100 hover:bg-white hover:border-[#5390d9]/30 hover:shadow-sm transition-all duration-200"
                    >
                      <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center text-slate-400 group-hover:text-[#5390d9] group-hover:scale-110 transition-all duration-200">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-0.5">Teléfono / WhatsApp</p>
                        <p className="text-sm font-semibold text-slate-700 truncate group-hover:text-[#5390d9] transition-colors">
                          {profile.contactPhone}
                        </p>
                      </div>
                      <svg className="w-4 h-4 text-slate-300 group-hover:text-[#5390d9] group-hover:translate-x-1 transition-all duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {publicTab === 'onepager' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm min-h-150 flex flex-col">
            <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2 shrink-0">
              <span className="w-1.5 h-6 bg-[#5390d9] rounded-full" />
              Resumen Ejecutivo (OnePager)
            </h3>

            <div className="flex-1 w-full bg-slate-100 rounded-xl overflow-hidden border border-slate-200 relative min-h-150 flex flex-col justify-center items-center">
              {onePagerStatus === 'checking' && (
                <div className="flex flex-col items-center">
                  <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#5390d9] mb-4" />
                  <p className="text-slate-500 font-medium">Buscando documento...</p>
                </div>
              )}

              {onePagerStatus === 'available' && (
                <object
                  data={`${API_URL}/companies/${companyId}/one-pager?t=${pdfKey}`}
                  type="application/pdf"
                  className="w-full h-full border-none absolute inset-0"
                >
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50 p-10 text-center">
                    <div className="text-6xl mb-4 opacity-40">📄</div>
                    <h3 className="text-xl font-bold text-slate-800 mb-2">Error de visualización</h3>
                    <p className="text-slate-500 max-w-md">Tu navegador no pudo cargar el PDF integrado.</p>
                  </div>
                </object>
              )}

              {onePagerStatus === 'unavailable' && (
                <div className="text-center p-10 bg-white rounded-2xl border border-slate-200 shadow-sm max-w-lg z-10 m-4">
                  <div className="text-6xl mb-4 opacity-40">📄</div>
                  <h3 className="text-xl font-bold text-slate-800 mb-2">No hay OnePager disponible</h3>
                  <p className="text-slate-500">
                    {companyName} aún no ha subido un resumen ejecutivo a su perfil público.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {publicTab === 'convocatorias' && (
          <div>
            <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
              <span className="w-1.5 h-6 bg-[#5390d9] rounded-full" />
              Convocatorias Activas
            </h3>

            {profile.activeConvocatorias && profile.activeConvocatorias.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {profile.activeConvocatorias.map((conv) => {
                  const status = getConvocatoriaStatus(conv.startDate, conv.endDate);
                  let statusColor = 'bg-slate-100 text-slate-500 border-slate-200';
                  let barColor = 'bg-slate-400';

                  if (status === 'En curso') {
                    statusColor = 'bg-emerald-50 text-emerald-600 border-emerald-200';
                    barColor = 'bg-emerald-400';
                  } else if (status === 'Próxima') {
                    statusColor = 'bg-blue-50 text-blue-600 border-blue-200';
                    barColor = 'bg-blue-400';
                  }

                  return (
                    <div key={conv.id} className="group bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col h-full relative overflow-hidden">
                      <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${barColor}`} />

                      <div className="flex justify-between items-start mb-4 pl-3">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusColor}`}>
                          {status}
                        </span>
                        <span className="text-xs text-slate-400 font-medium">
                          Cierre: {conv.endDate}
                        </span>
                      </div>

                      <div className="flex-1 mb-6 pl-3">
                        <h4 className="text-lg font-bold text-slate-900 mb-2 leading-snug group-hover:text-[#7400b8] transition-colors">
                          {conv.name}
                        </h4>
                      </div>

                      <div className="pl-3 mt-auto">
                        <button
                          onClick={() => onNavigate(`/convocatoria/${conv.id}`)}
                          className="w-full py-2.5 rounded-lg text-sm font-bold bg-slate-50 text-slate-700 border border-slate-200 hover:bg-[#7400b8] hover:border-[#7400b8] hover:text-white transition-all flex items-center justify-center gap-2"
                        >
                          Ver Detalles
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-12 bg-white border border-slate-200 rounded-2xl text-center shadow-sm">
                <div className="text-4xl mb-4 opacity-50">📭</div>
                <p className="text-slate-500 font-medium">
                  Esta empresa no tiene convocatorias activas publicadas.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};