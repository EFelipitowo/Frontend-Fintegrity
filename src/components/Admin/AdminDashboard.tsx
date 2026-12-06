import React, { useEffect } from 'react';
import { animate, stagger } from 'animejs';
import type { SharedApiAccount, SharedApiCompany } from '../../assets/pages/AdminPage';

interface Props {
    onNavigate: (section: 'dashboard' | 'empresas' | 'usuarios' | 'formularios') => void;
    companies: SharedApiCompany[];
    accounts: SharedApiAccount[];
    totalConvocations: number; // NUEVO PROP RECIBIDO
    isLoading: boolean;
}

export const AdminDashboard: React.FC<Props> = ({ companies, accounts, totalConvocations, isLoading }) => {
    
    const totalCompanies = companies.filter(c => c.company_type === 'Company' || c.company_type === 'Empresa').length;
    const totalSponsors = companies.filter(c => c.company_type === 'Sponsor' || c.company_type === 'Patrocinador').length;
    const activeUsers = accounts.length;

    useEffect(() => {
        if (!isLoading) {
            animate('.stat-card', {
                opacity: [0, 1],
                translateY: [20, 0],
                delay: stagger(100),
                duration: 600,
                easing: 'easeOutExpo'
            });
        }
    }, [isLoading]);

    return (
        <div className="space-y-8">
            <div className="mb-8">
                <h1 className="text-3xl md:text-4xl font-bold text-slate-900 mb-2">Vista General</h1>
                <p className="text-slate-500">Métricas principales de la plataforma Cooper Integrator.</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="stat-card opacity-0 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                    <div className="w-12 h-12 bg-[#7400b8]/10 text-[#7400b8] rounded-xl flex items-center justify-center mb-4 relative z-10 group-hover:scale-110 transition-transform">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                    </div>
                    <p className="text-4xl font-black text-slate-800 relative z-10">
                        {isLoading ? '-' : totalCompanies}
                    </p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Empresas Totales</p>
                    <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-[#7400b8]/5 rounded-full blur-2xl"></div>
                </div>

                <div className="stat-card opacity-0 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                    <div className="w-12 h-12 bg-[#5390d9]/10 text-[#5390d9] rounded-xl flex items-center justify-center mb-4 relative z-10 group-hover:scale-110 transition-transform">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                    </div>
                    <p className="text-4xl font-black text-slate-800 relative z-10">
                        {isLoading ? '-' : totalSponsors}
                    </p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Patrocinadores</p>
                    <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-[#5390d9]/5 rounded-full blur-2xl"></div>
                </div>

                <div className="stat-card opacity-0 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                    <div className="w-12 h-12 bg-emerald-500/10 text-emerald-500 rounded-xl flex items-center justify-center mb-4 relative z-10 group-hover:scale-110 transition-transform">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                    </div>
                    <p className="text-4xl font-black text-slate-800 relative z-10">
                        {isLoading ? '-' : activeUsers}
                    </p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Usuarios Registrados</p>
                    <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-emerald-500/5 rounded-full blur-2xl"></div>
                </div>

                <div className="stat-card opacity-0 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                    <div className="w-12 h-12 bg-pink-500/10 text-pink-500 rounded-xl flex items-center justify-center mb-4 relative z-10 group-hover:scale-110 transition-transform">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" /></svg>
                    </div>
                    {/* DATO REAL INYECTADO AQUÍ */}
                    <p className="text-4xl font-black text-slate-800 relative z-10">
                        {isLoading ? '-' : totalConvocations}
                    </p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Convocatorias</p>
                    <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-pink-500/5 rounded-full blur-2xl"></div>
                </div>
            </div>
        </div>
    );
};