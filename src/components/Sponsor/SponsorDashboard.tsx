import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

interface YearlyCallsData {
    year: string;
    convocatorias: number;
}

interface StatusDistributionData {
    name: string;
    value: number;
    color: string;
}

interface AccountRoleDistributionData {
    name: string;
    value: number;
    color: string;
}

interface LinkedAccountPreview {
    id: string;
    fullName: string;
    email: string;
    role: string;
}

interface DashboardProps {
    metrics: {
        totalConvocations: number;
        activeCalls: number;
        upcomingCalls: number;
        closedCalls: number;
        indefiniteCalls: number;
        totalCapacity: number;
        withBasesRate: number;
        totalLinkedAccounts: number;
        adminAccounts: number;
        memberAccounts: number;
        activeAccountsRate: number;
    };
    yearlyCallsData: YearlyCallsData[];
    statusDistributionData: StatusDistributionData[];
    accountRoleDistributionData: AccountRoleDistributionData[];
    linkedAccountsPreview: LinkedAccountPreview[];
}

export const SponsorDashboard: React.FC<DashboardProps> = ({
    metrics,
    yearlyCallsData,
    statusDistributionData,
    accountRoleDistributionData,
    linkedAccountsPreview
}) => {
    return (
        <div className="space-y-6">
            
            {/* WIDGETS: CICLO DE VIDA DE CONVOCATORIAS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                
                {/* Histórico / Cerradas */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-slate-100 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110"></div>
                    <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mb-4 relative z-10">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" /></svg>
                    </div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 relative z-10">Total</p>
                    <h3 className="text-3xl font-bold text-[#0f172a] relative z-10">{metrics.totalConvocations} <span className="text-sm font-medium text-slate-400">Convocatorias</span></h3>
                </div>

                {/* Activas (Current) */}
                <div className="bg-white p-6 rounded-2xl border-2 border-[#7400b8]/20 shadow-md relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-[#7400b8]/5 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110"></div>
                    <div className="w-10 h-10 rounded-lg bg-linear-to-br from-[#7400b8] to-[#5390d9] text-white flex items-center justify-center mb-4 relative z-10 shadow-md">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                    </div>
                    <p className="text-xs font-bold text-[#7400b8] uppercase tracking-wider mb-1 relative z-10">En Curso</p>
                    <h3 className="text-3xl font-bold text-[#0f172a] relative z-10">{metrics.activeCalls} <span className="text-sm font-medium text-slate-500">Activas</span></h3>
                </div>

                {/* Próximas (Future) */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-[#56cfe1]/10 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110"></div>
                    <div className="w-10 h-10 rounded-lg bg-[#56cfe1]/20 text-[#5390d9] flex items-center justify-center mb-4 relative z-10">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                    </div>
                    <p className="text-xs font-bold text-[#5390d9] uppercase tracking-wider mb-1 relative z-10">Próximas</p>
                    <h3 className="text-3xl font-bold text-[#0f172a] relative z-10">{metrics.upcomingCalls} <span className="text-sm font-medium text-slate-400">Futuras</span></h3>
                </div>

                {/* Cupos Totales Declarados */}
                <div className="bg-[#0f172a] p-6 rounded-2xl shadow-lg relative overflow-hidden">
                    <div className="absolute -right-4 -bottom-4 w-32 h-32 bg-linear-to-br from-[#72efdd] to-[#5390d9] opacity-20 blur-xl rounded-full" />
                    <div className="w-10 h-10 rounded-lg bg-white/10 text-[#72efdd] flex items-center justify-center mb-4 relative z-10">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                    </div>
                    <p className="text-xs font-bold text-[#72efdd] uppercase tracking-wider mb-1 relative z-10">Cupos Declarados</p>
                    <h3 className="text-4xl font-bold text-white mb-1 relative z-10">{metrics.totalCapacity}</h3>
                    <p className="text-xs text-slate-400 relative z-10">Suma de limites por convocatoria</p>
                </div>
            </div>

            {/* WIDGETS: GESTION DE CUENTAS DEL PATROCINADOR */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Cuentas Vinculadas</p>
                    <h3 className="text-3xl font-bold text-[#0f172a]">{metrics.totalLinkedAccounts}</h3>
                    <p className="text-xs text-slate-400 mt-1">Miembros del patrocinador</p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Administradores</p>
                    <h3 className="text-3xl font-bold text-[#7400b8]">{metrics.adminAccounts}</h3>
                    <p className="text-xs text-slate-400 mt-1">Con permisos de gestion</p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Colaboradores</p>
                    <h3 className="text-3xl font-bold text-[#5390d9]">{metrics.memberAccounts}</h3>
                    <p className="text-xs text-slate-400 mt-1">Cuentas operativas</p>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Cuentas Activas</p>
                    <h3 className="text-3xl font-bold text-emerald-600">{metrics.activeAccountsRate}%</h3>
                    <p className="text-xs text-slate-400 mt-1">Sobre cuentas vinculadas</p>
                </div>
            </div>

            {/* GRÁFICOS */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Gráfico de Barras: Histórico de postulaciones */}
                <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <h3 className="font-bold text-[#0f172a] mb-1">Evolución de Convocatorias</h3>
                    <p className="text-xs text-slate-500 mb-6">Cantidad de convocatorias creadas por año.</p>
                    
                    <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={yearlyCallsData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12, fontWeight: 500 }} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                                <Tooltip 
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', fontWeight: 'bold' }} 
                                    cursor={{ fill: 'rgba(116, 0, 184, 0.05)' }}
                                />
                                <Bar dataKey="convocatorias" fill="#7400b8" radius={[4, 4, 0, 0]} barSize={40} name="Convocatorias" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Gráfico Circular: Distribución por estado */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-[#72efdd]/10 rounded-full blur-2xl pointer-events-none" />
                    
                    <h3 className="font-bold text-[#0f172a] mb-1 relative z-10">Distribución de Estados</h3>
                    <p className="text-xs text-slate-500 mb-6 relative z-10">Porcentaje de convocatorias por estado real.</p>
                    
                    <div className="flex-1 flex flex-col justify-center relative z-10">
                        <div className="h-48 w-full mb-4">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={statusDistributionData} innerRadius={55} outerRadius={75} paddingAngle={5} dataKey="value" stroke="none">
                                        {statusDistributionData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.color} />
                                        ))}
                                    </Pie>
                                    <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                                </PieChart>
                            </ResponsiveContainer>
                            {/* Texto centrado en el anillo */}
                            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none mb-35">
                                <span className="text-2xl font-bold text-[#0f172a]">{metrics.withBasesRate}%</span>
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Con Bases</span>
                            </div>
                        </div>
                        
                        <div className="space-y-2">
                            {statusDistributionData.map((item, i) => (
                                <div key={i} className="flex justify-between items-center text-sm bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                                    <div className="flex items-center gap-2">
                                        <div className="w-2.5 h-2.5 rounded-full shadow-sm" style={{ backgroundColor: item.color }} />
                                        <span className="font-semibold text-slate-700">{item.name}</span>
                                    </div>
                                    <span className="font-bold text-[#0f172a]">{item.value}%</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Panel de cuentas vinculadas */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col">
                    <h3 className="font-bold text-[#0f172a] mb-1">Gestion de Cuentas</h3>
                    <p className="text-xs text-slate-500 mb-4">Distribucion de roles y cuentas vinculadas al patrocinador.</p>

                    <div className="h-44 w-full mb-4">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie data={accountRoleDistributionData} innerRadius={45} outerRadius={65} paddingAngle={5} dataKey="value" stroke="none">
                                    {accountRoleDistributionData.map((entry, index) => (
                                        <Cell key={`account-cell-${index}`} fill={entry.color} />
                                    ))}
                                </Pie>
                                <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>

                    <div className="space-y-2 mb-4">
                        {accountRoleDistributionData.map((item, i) => (
                            <div key={i} className="flex justify-between items-center text-sm bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                                <div className="flex items-center gap-2">
                                    <div className="w-2.5 h-2.5 rounded-full shadow-sm" style={{ backgroundColor: item.color }} />
                                    <span className="font-semibold text-slate-700">{item.name}</span>
                                </div>
                                <span className="font-bold text-[#0f172a]">{item.value}%</span>
                            </div>
                        ))}
                    </div>

                    <div className="border-t border-slate-100 pt-3 space-y-2">
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Cuentas Recientes</p>
                        {linkedAccountsPreview.length === 0 ? (
                            <p className="text-sm text-slate-500">No hay cuentas vinculadas para este patrocinador.</p>
                        ) : (
                            linkedAccountsPreview.map((account) => (
                                <div key={account.id} className="bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                                    <p className="text-sm font-bold text-slate-800 truncate">{account.fullName}</p>
                                    <p className="text-xs text-slate-500 truncate">{account.email || 'Sin email disponible'}</p>
                                    <p className="text-[10px] font-bold text-[#7400b8] mt-1 uppercase tracking-wider">{account.role}</p>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};