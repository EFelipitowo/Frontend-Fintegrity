import type { Company } from "../../types/company";
import { API_URL } from '../../services/api';
import { useNavigate } from 'react-router-dom';
import React from 'react';

interface CompanyCardProps {
    company: Company;
    onOpen: (company: Company) => void;
}

export const CompanyCard: React.FC<CompanyCardProps> = ({
    company,
    onOpen
}) => {
    const market = company.sector || company.company_market;
    const navigate = useNavigate();
    const BACKEND_URL = API_URL;
    const fullLogoUrl = company.logoUrl && company.logoUrl.startsWith('/') 
        ? `${BACKEND_URL}${company.logoUrl}` 
        : company.logoUrl;

    return (
        <div className="animate-companies-card opacity-0 group relative bg-white rounded-2xl p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl border border-slate-100 overflow-hidden">
            
            {/* Glow effect */}
            <div className="absolute inset-0 rounded-2xl bg-linear-to-br from-[#7400b8]/5 to-[#72efdd]/5 opacity-0 group-hover:opacity-100 transition-opacity" />
            
            {/* Decorative linear border on hover */}
            <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity bg-linear-to-br from-[#7400b8]/10 via-[#5390d9]/10 to-[#72efdd]/10 -z-10" />

            {/* Header */}
            <div className="relative z-10 flex items-center gap-4 mb-4">
                <div className="w-14 h-14 object-contain rounded-xl bg-linear-to-br from-[#7400b8]/10 to-[#72efdd]/10 flex items-center justify-center text-2xl overflow-hidden border border-[#7400b8]/20 shadow-sm">
                    {fullLogoUrl ? (
                        <img
                            src={fullLogoUrl}
                            alt={company.name}
                            className="w-full h-auto object-contain"
                        />
                    ) : (
                        <span>🏢</span>
                    )}
                </div>

                <div className="flex-1">
                    <h3 className="text-slate-900 font-bold leading-tight text-lg">
                        {company.name}
                    </h3>
                    <p className="text-sm text-slate-500 font-medium">
                        {company.sector}
                    </p>
                </div>
            </div>

            {/* Badges */}
            {(company.stage || company.femaleLeadership) && (
                <div className="relative z-10 mb-4 flex flex-wrap gap-2">

                    {market && (
                        <span className="inline-block px-3 py-1 bg-indigo-50 text-indigo-600 rounded-full text-xs font-bold uppercase tracking-wider border border-indigo-200">
                            {market}
                        </span>
                    )}
                    {company.stage && (
                        <span className="inline-block px-3 py-1 bg-linear-to-r from-[#7400b8]/10 to-[#5390d9]/10 text-[#7400b8] rounded-full text-xs font-bold uppercase tracking-wider border border-[#7400b8]/20">
                            {company.stage}
                        </span>
                    )}
                    {company.femaleLeadership && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-pink-50 text-pink-600 rounded-full text-xs font-bold uppercase tracking-wider border border-pink-200">
                            Liderazgo Femenino
                        </span>
                    )}
                </div>
            )}

            {/* Rating */}
            <div className="relative z-10 flex items-center gap-2 mb-6 pb-6 border-b border-slate-100">
                {/* 
                <div className="flex">
                    {[...Array(5)].map((_, i) => (
                        <span key={i} className={`text-lg ${i < Math.round(company.rating) ? 'text-[#72efdd]' : 'text-slate-200'}`}>
                            ★
                        </span>
                    ))}
                </div>
                <span className="text-sm font-bold text-slate-700">
                    {company.rating.toFixed(1)}
                </span>
                */}
            </div>

            {/* Actions */}
            <div className="relative z-10 flex gap-3">
                <button
                    onClick={() => onOpen(company)}
                    className="flex-1 bg-linear-to-r from-[#7400b8] to-[#5e60ce] text-white py-2.5 rounded-lg font-semibold text-sm hover:shadow-lg hover:shadow-[#7400b8]/30 transition-all"
                >
                    One Pager
                </button>

                <button 
                    onClick={() => navigate(`/profile/${company.id}`)}
                    className="flex-1 border-2 border-[#72efdd] text-[#7400b8] py-2.5 rounded-lg text-sm font-semibold hover:bg-[#72efdd]/10 transition-all"
                >
                    Perfil
                </button>
            </div>
        </div>
    );
};