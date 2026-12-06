import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import type { SharedApiFormTemplate } from '../../assets/pages/AdminPage';

interface Props {
    templates: SharedApiFormTemplate[];
    onboardingTemplateId: string | null;
    isLoading: boolean;
    refreshTemplates: () => Promise<void>; 
}

type SortOption = 'newest' | 'oldest' | 'az' | 'za';

export const AdminForms = ({ templates, onboardingTemplateId, isLoading }: Props) => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState('');
    const [sortOrder, setSortOrder] = useState<SortOption>('newest');

    // Procesamiento de plantillas: Filtrado, Separación y Ordenamiento
    const processedTemplates = useMemo(() => {
        // 1. Filtrar por búsqueda
        const filtered = templates.filter(template => {
            const searchLower = searchTerm.toLowerCase();
            const nameMatch = template.name?.toLowerCase().includes(searchLower);
            const descMatch = template.description?.toLowerCase().includes(searchLower);
            return nameMatch || descMatch;
        });

        // 2. Separar el Onboarding del resto
        const onboardingTemplate = filtered.find(t => String(t.id) === onboardingTemplateId);
        const otherTemplates = filtered.filter(t => String(t.id) !== onboardingTemplateId);

        // 3. Ordenar el resto de plantillas
        otherTemplates.sort((a, b) => {
            if (sortOrder === 'az') {
                return (a.name || '').localeCompare(b.name || '');
            }
            if (sortOrder === 'za') {
                return (b.name || '').localeCompare(a.name || '');
            }
            
            const dateA = new Date(a.created_at || 0).getTime();
            const dateB = new Date(b.created_at || 0).getTime();
            
            if (sortOrder === 'newest') return dateB - dateA;
            if (sortOrder === 'oldest') return dateA - dateB;
            
            return 0;
        });

        // 4. Combinar (Onboarding siempre primero si existe en el filtro)
        return onboardingTemplate ? [onboardingTemplate, ...otherTemplates] : otherTemplates;
    }, [templates, searchTerm, sortOrder, onboardingTemplateId]);

    return (
        <div className="space-y-6 relative">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 mb-1">Formularios Dinámicos</h1>
                    <p className="text-slate-500">Crea y administra plantillas de formularios para convocatorias y procesos del sistema.</p>
                </div>
                <button 
                    onClick={() => navigate('/admin/forms/builder/new')}
                    className="bg-emerald-500 text-white px-6 py-3 rounded-xl font-bold hover:bg-emerald-600 shadow-lg shadow-emerald-500/30 transition-all flex items-center gap-2 shrink-0"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                    Crear Plantilla
                </button>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden animate-fade-in">
                {/* Cabecera de la tabla con buscador y ordenamiento */}
                <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                    <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2 shrink-0">
                        <span className="w-2 h-2 rounded-full bg-[#5390d9]"></span>
                        Listado de Plantillas
                    </h3>
                    
                    <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
                        {/* Dropdown de Ordenamiento */}
                        <div className="relative w-full sm:w-auto shrink-0">
                            <select
                                value={sortOrder}
                                onChange={(e) => setSortOrder(e.target.value as SortOption)}
                                className="block w-full pl-4 pr-10 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 bg-white focus:outline-none focus:ring-2 focus:ring-[#5390d9]/20 focus:border-[#5390d9] transition-all shadow-sm appearance-none cursor-pointer"
                            >
                                <option value="newest">Más recientes primero</option>
                                <option value="oldest">Más antiguos primero</option>
                                <option value="az">Alfabético (A - Z)</option>
                                <option value="za">Alfabético (Z - A)</option>
                            </select>
                            <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none text-slate-400">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                            </div>
                        </div>

                        {/* Buscador */}
                        <div className="relative w-full sm:w-80">
                            <svg className="absolute left-4 top-3 w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                            <input
                                type="text"
                                placeholder="Buscar por nombre o descripción..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#5390d9]/20 focus:border-[#5390d9] bg-white transition-all shadow-sm"
                            />
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto min-h-75">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center p-12">
                            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#5390d9] mb-4"></div>
                            <p className="text-slate-500 font-medium">Cargando plantillas desde el sistema...</p>
                        </div>
                    ) : (
                        <table className="w-full text-left text-sm">
                            <thead className="bg-white text-slate-400 font-bold uppercase text-[10px] tracking-widest border-b border-slate-100">
                                <tr>
                                    <th className="px-6 py-5">Nombre y Descripción</th>
                                    <th className="px-6 py-5">Tipo de Uso</th>
                                    <th className="px-6 py-5">Fecha Creación</th>
                                    <th className="px-6 py-5 text-right">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                                {processedTemplates.map(template => {
                                    const isOnboarding = String(template.id) === onboardingTemplateId;
                                    
                                    // Formateo de fecha seguro
                                    const rawDate = new Date(template.created_at);
                                    const formattedDate = !isNaN(rawDate.getTime()) ? rawDate.toLocaleDateString('es-CL') : 'Sin fecha';

                                    return (
                                        <tr key={template.id} className={`hover:bg-slate-50/80 transition-colors group ${isOnboarding ? 'bg-slate-50/40' : ''}`}>
                                            <td className="px-6 py-4">
                                                <div className="flex items-start gap-4">
                                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isOnboarding ? 'bg-[#5390d9]/10 text-[#5390d9] shadow-sm shadow-[#5390d9]/10' : 'bg-[#7400b8]/10 text-[#7400b8]'}`}>
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            {isOnboarding ? (
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                                                            ) : (
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                            )}
                                                        </svg>
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <p className="text-slate-900 font-bold text-base hover:text-[#5390d9] cursor-pointer transition-colors" onClick={() => navigate(`/admin/forms/builder/${template.id}`)}>
                                                                {template.name}
                                                            </p>
                                                            {isOnboarding && (
                                                                <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-label="Fijado al inicio">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                                                                </svg>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-slate-500 mt-1 line-clamp-1 max-w-md" title={template.description}>
                                                            {template.description || <span className="italic">Sin descripción detallada.</span>}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                {isOnboarding ? (
                                                    <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 text-[10px] font-bold px-3 py-1.5 rounded-lg border border-emerald-200 uppercase tracking-widest">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                                                        Onboarding Global
                                                    </span>
                                                ) : (
                                                    <span className="inline-block bg-slate-50 text-slate-500 text-[10px] font-bold px-3 py-1.5 rounded-lg border border-slate-200 uppercase tracking-widest">
                                                        Plantilla Base
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="text-xs font-medium text-slate-600 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
                                                    {formattedDate}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 flex justify-end gap-2 transition-opacity">
                                                <button 
                                                    onClick={() => navigate(`/admin/forms/builder/${template.id}`)}
                                                    className="p-2 text-slate-400 hover:text-[#5390d9] hover:bg-[#5390d9]/10 rounded-lg transition-colors border border-transparent hover:border-[#5390d9]/20" 
                                                    title="Editar Plantilla"
                                                >
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}

                                {processedTemplates.length === 0 && (
                                    <tr>
                                        <td colSpan={4} className="px-6 py-16 text-center">
                                            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                                <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>
                                            </div>
                                            <p className="text-slate-500 font-medium">No se encontraron plantillas {searchTerm ? `para "${searchTerm}"` : ''}.</p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            <style>{`
                @keyframes fade-in {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in { animation: fade-in 0.3s ease-out forwards; }
            `}</style>
        </div>
    );
};