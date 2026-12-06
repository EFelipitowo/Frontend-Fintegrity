import React from 'react';
import { useNavigate } from 'react-router-dom';

interface Sponsor {
    id: string;
    name: string;
    type: string;
    description: string;
    activeCalls: number;
    logoUrl?: string;
}

interface SponsorCardProps {
    sponsor: Sponsor;
}

export const SponsorCard: React.FC<SponsorCardProps> = ({ sponsor }) => {
    const navigate = useNavigate();
    
    return (
        <div className="animate-sponsors-card opacity-0 group bg-white border border-slate-200 rounded-2xl p-6 transition-all hover:-translate-y-1 hover:shadow-xl flex flex-col h-full relative overflow-hidden">
            
            {/* Efecto Glow Superior sutil */}
            <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-[#7400b8] via-[#5390d9] to-[#72efdd] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

            {/* Header: Logo y Nombre */}
            <div className="flex items-start gap-4 mb-5 relative z-10">
                <div className="w-14 h-14 object-contain rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-2xl overflow-hidden shrink-0 shadow-sm group-hover:border-[#7400b8]/30 transition-colors">
                    {sponsor.logoUrl ? (
                        <img src={sponsor.logoUrl} alt={sponsor.name} className="w-full h-auto object-cover" />
                    ) : (
                        <span className="text-[#0f172a]">🏛️</span>
                    )}
                </div>

                <div className="min-w-0 flex-1">
                    <h3 className="text-slate-900 font-bold text-lg truncate group-hover:text-[#7400b8] transition-colors">
                        {sponsor.name}
                    </h3>
                    <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#7400b8]/10 text-[#7400b8] border border-[#7400b8]/20">
                        {sponsor.type}
                    </span>
                </div>
            </div>

            {/* Descripción */}
            <div className="relative z-10 flex-1 mb-6">
                <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">
                    {sponsor.description}
                </p>
            </div>

            {/* Footer: Métricas y Botón */}
            <div className="relative z-10 border-t border-slate-100 pt-5 flex items-center justify-between mt-auto">
                <div className="flex flex-col">
                    <span className="text-2xl font-bold text-[#0f172a] leading-none mb-1">{sponsor.activeCalls}</span>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Convocatorias</span>
                </div>

                <button 
                    onClick={() => navigate(`/patrocinador/${sponsor.id}`)}
                    className="bg-linear-to-r from-[#7400b8] to-[#6930c3] text-white px-5 py-2.5 rounded-xl text-xs font-bold hover:shadow-lg hover:shadow-[#7400b8]/30 transition-all flex items-center gap-2"
                >
                    Ver Perfil
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                </button>
            </div>
        </div>
    );
};