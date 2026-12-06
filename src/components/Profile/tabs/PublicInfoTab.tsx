import React from 'react';
import { DescriptionHero } from '../DescriptHero';
import { ExpandableCard } from '../ExpandableCard';

interface PublicInfoTabProps {
    profile: {
        description?: string;
        servicioOfrecido?: string;
        motivoInversion?: string;
        regionOperaciones?: string;
        contactEmail?: string;
        contactPhone?: string;
    };
}

export const PublicInfoTab: React.FC<PublicInfoTabProps> = ({ profile }) => {
    return (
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
                        <svg className="w-5 h-5 text-[#5390d9]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745" />
                        </svg>
                    }
                />

                <ExpandableCard
                    title="Motivo de Inversión"
                    color="#7400b8"
                    content={profile.motivoInversion}
                    icon={
                        <svg className="w-5 h-5 text-[#7400b8]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8" />
                        </svg>
                    }
                />
            </div>

            {/* UBICACIÓN MODERNA */}
            {profile.regionOperaciones && (
                <div className="flex items-center gap-3 bg-white border border-slate-200 px-5 py-3 rounded-xl shadow-sm w-fit">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                        <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeWidth={2} d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        </svg>
                    </div>
                    <span className="text-sm font-medium text-slate-700">
                        {profile.regionOperaciones}
                    </span>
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
    );
};