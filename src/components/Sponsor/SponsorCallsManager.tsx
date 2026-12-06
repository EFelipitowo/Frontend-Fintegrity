import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';

type BasesInputType = 'url' | 'pdf';

interface FormTemplateOption {
    id: string;
    name: string;
}

interface Convocation {
    id?: string;
    convocationId?: string;
    convocationName?: string;
    name?: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    participantsLimit?: number;
    basisUrl?: string;
}

interface SponsorCallsManagerProps {
    isOwner: boolean;
    companyId: string;
    convocations: Convocation[];
    onRefresh: () => void;
}

const getConvocationStatus = (startDate?: string, endDate?: string) => {
    if (!startDate || !endDate) return 'Indefinida';
    const today = new Date().toISOString().split('T')[0];
    const start = startDate.split('T')[0];
    const end = endDate.split('T')[0];
    if (today < start) return 'Próxima';
    if (today > end) return 'Cerrada';
    return 'En curso';
};

export const SponsorCallsManager: React.FC<SponsorCallsManagerProps> = ({ isOwner, companyId, convocations, onRefresh }) => {
    const navigate = useNavigate();
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('Todos');

    // Estados del Modal de Creación
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isClosingModal, setIsClosingModal] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [basesInputType, setBasesInputType] = useState<BasesInputType>('url');
    const [basisFile, setBasisFile] = useState<File | null>(null);
    const [selectedFormTemplateId, setSelectedFormTemplateId] = useState('');
    const [formTemplates, setFormTemplates] = useState<FormTemplateOption[]>([]);
    const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);
    const [formData, setFormData] = useState({
        convocationName: '', description: '', basisUrl: '', startDate: '', endDate: '', participantsLimit: ''
    });

    const normalizeTemplates = useCallback((response: unknown): FormTemplateOption[] => {
        const raw = response as {
            data?: { data?: unknown[] } | unknown[];
            items?: unknown[];
        };

        const templateList = Array.isArray(raw?.data)
            ? raw.data
            : Array.isArray(raw?.data?.data)
                ? raw.data.data
                : Array.isArray(raw?.items)
                    ? raw.items
                    : [];

        return templateList
            .map((item) => {
                const template = item as Record<string, unknown>;
                const id = String(template.id ?? template.form_template_id ?? '');
                const name = String(template.name ?? template.title ?? `Plantilla ${id}`);
                return { id, name };
            })
            .filter((item) => item.id !== '');
    }, []);

    const getConvocationIdFromResponse = (response: unknown): string => {
        const visited = new Set<object>();

        const search = (value: unknown): string => {
            if (!value || typeof value !== 'object') {
                return '';
            }

            if (visited.has(value as object)) {
                return '';
            }

            visited.add(value as object);

            const record = value as Record<string, unknown>;

            for (const key of ['convocationId', 'convocation_id', 'id']) {
                const candidate = record[key];
                if (typeof candidate === 'string' || typeof candidate === 'number') {
                    const normalized = String(candidate).trim();
                    if (normalized) return normalized;
                }
            }

            for (const nestedValue of Object.values(record)) {
                if (Array.isArray(nestedValue)) {
                    for (const item of nestedValue) {
                        const found = search(item);
                        if (found) return found;
                    }
                    continue;
                }

                if (nestedValue && typeof nestedValue === 'object') {
                    const found = search(nestedValue);
                    if (found) return found;
                }
            }

            return '';
        };

        return search(response);
    };

    const loadFormTemplates = useCallback(async () => {
        setIsLoadingTemplates(true);
        try {
            const response = await apiService.getFormTemplates(1, 1000);
            setFormTemplates(normalizeTemplates(response));
        } catch (error) {
            console.error('No se pudieron cargar las plantillas de formulario:', error);
        } finally {
            setIsLoadingTemplates(false);
        }
    }, [normalizeTemplates]);

    useEffect(() => {
        if (isCreateModalOpen) {
            void loadFormTemplates();
        }
    }, [isCreateModalOpen, loadFormTemplates]);

    const filteredConvocations = useMemo(() => {
        return convocations.filter(c => {
            const status = getConvocationStatus(c.startDate, c.endDate);
            if (statusFilter !== 'Todos' && status !== statusFilter) return false;
            
            const searchLower = searchTerm.toLowerCase();
            const nameMatch = (c.convocationName || c.name || '').toLowerCase().includes(searchLower);
            return nameMatch;
        });
    }, [convocations, statusFilter, searchTerm]);

    const openCreateModal = () => {
        setFormData({ convocationName: '', description: '', basisUrl: '', startDate: '', endDate: '', participantsLimit: '' });
        setBasesInputType('url');
        setBasisFile(null);
        setSelectedFormTemplateId('');
        setIsClosingModal(false);
        setIsCreateModalOpen(true);
    };

    const closeCreateModal = () => {
        setIsClosingModal(true);
        setTimeout(() => { setIsCreateModalOpen(false); setIsClosingModal(false); }, 300);
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            const payload = {
                convocationName: formData.convocationName.trim(),
                description: formData.description.trim(),
                startDate: formData.startDate || undefined,
                endDate: formData.endDate || undefined,
                participantsLimit: formData.participantsLimit ? parseInt(formData.participantsLimit, 10) : undefined,
                basisUrl: basesInputType === 'url' ? formData.basisUrl.trim() : ''
            };

            const created = await apiService.createConvocation(payload, companyId);
            const targetConvocationId = getConvocationIdFromResponse(created);

            if (basesInputType === 'pdf' && basisFile && targetConvocationId) {
                await apiService.uploadFile(basisFile, {
                    convocationId: targetConvocationId,
                    ownerCompanyId: companyId,
                    companyFolder: 'convocation-bases'
                });
            }

            if (selectedFormTemplateId && targetConvocationId) {
                await apiService.setConvocationApplicationForm(targetConvocationId, {
                    formTemplateId: selectedFormTemplateId
                });
            }

            if ((selectedFormTemplateId || basisFile) && !targetConvocationId) {
                alert('La convocatoria se guardo, pero no se pudo obtener su ID para completar la vinculacion de formulario/archivo.');
            } else {
                alert('Convocatoria creada y configurada exitosamente.');
            }

            closeCreateModal();
            onRefresh();
        } catch (err) {
            console.error(err);
            alert(`Hubo un error al crear la convocatoria: ${err instanceof Error ? err.message : 'Error desconocido'}`);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Controles y Búsqueda */}
            <div className="flex flex-col md:flex-row justify-between gap-4 items-start md:items-center bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                    <div className="relative w-full sm:w-64">
                        <svg className="absolute left-3 top-3 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                        <input
                            type="text"
                            placeholder="Buscar convocatoria..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8]"
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full sm:w-auto px-4 py-2 border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8]"
                    >
                        <option value="Todos">Todos los estados</option>
                        <option value="En curso">🟢 En curso</option>
                        <option value="Próxima">🔵 Próximas</option>
                        <option value="Cerrada">🔴 Cerradas</option>
                    </select>
                </div>
                
                {isOwner && (
                    <button onClick={openCreateModal} className="w-full sm:w-auto bg-[#7400b8] text-white px-5 py-2.5 rounded-xl font-bold shadow-md hover:bg-[#5e0099] transition-all flex items-center justify-center gap-2">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                        Nueva Convocatoria
                    </button>
                )}
            </div>

            {/* Listado de Convocatorias Reales */}
            <div className="grid grid-cols-1 gap-4">
                {filteredConvocations.length > 0 ? (
                    filteredConvocations.map(call => {
                        const status = getConvocationStatus(call.startDate, call.endDate);
                        const isEnCurso = status === 'En curso';
                        const id = call.id || call.convocationId;

                        return (
                            <div key={id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition-shadow group flex flex-col md:flex-row gap-6 items-start md:items-center">
                                <div className="flex-1 w-full">
                                    <div className="flex items-center gap-3 mb-2">
                                        <h3 className="text-xl font-bold text-slate-800">{call.convocationName || call.name}</h3>
                                        <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border ${isEnCurso ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : status === 'Próxima' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
                                            {status}
                                        </span>
                                    </div>
                                    <p className="text-sm text-slate-500 line-clamp-2 max-w-3xl mb-4">
                                        {call.description || 'Sin descripción detallada.'}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
                                        <span className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
                                            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                            {call.startDate ? new Date(call.startDate).toLocaleDateString('es-CL') : '--'} al {call.endDate ? new Date(call.endDate).toLocaleDateString('es-CL') : '--'}
                                        </span>
                                        <span className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100">
                                            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                                            {call.participantsLimit ? `${call.participantsLimit} cupos` : 'Cupos Ilimitados'}
                                        </span>
                                    </div>
                                </div>

                                <div className="shrink-0 w-full md:w-auto flex flex-col gap-2">
                                    {isOwner ? (
                                        <button 
                                            onClick={() => navigate(`/convocatoria/${id}?view=private`)}
                                            className="w-full text-center px-6 py-2.5 bg-linear-to-r from-emerald-500 to-teal-400 text-white rounded-xl font-bold shadow-md shadow-emerald-500/20 hover:scale-105 transition-all"
                                        >
                                            ⚙️ Administrar 
                                        </button>
                                    ) : (
                                        <button 
                                            onClick={() => navigate(`/convocatoria/${id}`)}
                                            className="w-full text-center px-6 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-bold hover:bg-slate-200 transition-colors"
                                        >
                                            Ver Detalles
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <div className="text-center py-16 bg-white border border-slate-200 rounded-2xl shadow-sm">
                        <div className="text-4xl mb-3 opacity-50">🔍</div>
                        <p className="text-slate-600 font-bold">No se encontraron convocatorias</p>
                        <p className="text-sm text-slate-400">Las convocatorias de esta entidad aparecerán aquí.</p>
                    </div>
                )}
            </div>

            {/* MODAL DE CREACIÓN EXCLUSIVO PARA SPONSOR */}
            {isCreateModalOpen && createPortal(
                <div className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto ${isClosingModal ? 'animate-fade-out' : 'animate-fade-in'}`} onMouseDown={closeCreateModal}>
                    <div className="bg-white rounded-3xl p-8 w-full max-w-2xl shadow-2xl relative my-auto max-h-[90vh] overflow-y-auto" onMouseDown={(e) => e.stopPropagation()}>
                        <button onClick={closeCreateModal} className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 transition-colors bg-slate-100 p-2 rounded-full hover:bg-slate-200">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                        
                        <div className="mb-6 flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-[#7400b8]/10 text-[#7400b8] flex items-center justify-center">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                            </div>
                            <div>
                                <h3 className="text-2xl font-bold text-slate-800 leading-tight">Lanzar Nueva Convocatoria</h3>
                                <p className="text-sm text-slate-500">Configura las fechas y bases iniciales de tu llamado.</p>
                            </div>
                        </div>

                        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div className="md:col-span-2">
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Nombre de la Convocatoria</label>
                                <input type="text" required value={formData.convocationName} onChange={(e) => setFormData({ ...formData, convocationName: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 font-bold text-slate-800 transition-all" placeholder="Ej. Startup Semilla 2026" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Fecha de Inicio</label>
                                <input type="date" required value={formData.startDate} onChange={(e) => setFormData({ ...formData, startDate: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 text-slate-700 transition-all" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Fecha de Fin</label>
                                <input type="date" required value={formData.endDate} onChange={(e) => setFormData({ ...formData, endDate: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 text-slate-700 transition-all" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Límite de Participantes</label>
                                <input type="number" min="1" value={formData.participantsLimit} onChange={(e) => setFormData({ ...formData, participantsLimit: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 transition-all" placeholder="Opcional" />
                            </div>
                            <div className="md:col-span-2 space-y-3">
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Bases (Opcional)</label>

                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setBasesInputType('url')}
                                        className={`px-3 py-2 rounded-lg text-xs font-bold border transition-all ${basesInputType === 'url' ? 'bg-[#7400b8]/10 text-[#7400b8] border-[#7400b8]/30 shadow-sm' : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'}`}
                                    >
                                        Entregar por URL
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBasesInputType('pdf')}
                                        className={`px-3 py-2 rounded-lg text-xs font-bold border transition-all ${basesInputType === 'pdf' ? 'bg-[#7400b8]/10 text-[#7400b8] border-[#7400b8]/30 shadow-sm' : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'}`}
                                    >
                                        Subir PDF
                                    </button>
                                </div>

                                {basesInputType === 'url' ? (
                                    <input type="url" value={formData.basisUrl} onChange={(e) => setFormData({ ...formData, basisUrl: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 transition-all" placeholder="https://bases.com/pdf" />
                                ) : (
                                    <div className="space-y-2 animate-[fade-in_0.3s_ease-out]">
                                        <input
                                            type="file"
                                            accept="application/pdf"
                                            onChange={(e) => setBasisFile(e.target.files?.[0] || null)}
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 transition-all text-sm file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[#7400b8]/10 file:text-[#7400b8] hover:file:bg-[#7400b8]/20 cursor-pointer"
                                        />
                                        <p className="text-[11px] text-slate-500">Si subes PDF, se adjuntara al guardar la convocatoria.</p>
                                    </div>
                                )}
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Formulario de Postulación (Opcional)</label>
                                <div className="space-y-3">
                                    <select
                                        value={selectedFormTemplateId}
                                        onChange={(e) => setSelectedFormTemplateId(e.target.value)}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 text-slate-700 transition-all cursor-pointer"
                                    >
                                        <option value="">Sin formulario vinculado</option>
                                        {formTemplates.map((template) => (
                                            <option key={template.id} value={template.id}>{template.name}</option>
                                        ))}
                                    </select>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => navigate('/admin?tab=formularios')}
                                            className="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold hover:bg-slate-200 transition-colors"
                                        >
                                            Ir a crear plantilla
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => void loadFormTemplates()}
                                            className="px-3 py-2 rounded-lg bg-slate-50 text-slate-600 border border-slate-200 text-xs font-bold hover:bg-slate-100 transition-colors"
                                            disabled={isLoadingTemplates}
                                        >
                                            {isLoadingTemplates ? 'Actualizando...' : 'Actualizar lista'}
                                        </button>
                                    </div>
                                    <p className="text-[11px] text-slate-500">Flujo recomendado: crea convocatoria, construye la plantilla en el Form Builder y luego vuelve a vincularla aqui.</p>
                                </div>
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Descripción</label>
                                <textarea required value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 min-h-20 resize-y transition-all" placeholder="Objetivos del llamado..." />
                            </div>
                            <div className="md:col-span-2 flex justify-end mt-2 pt-4 border-t border-slate-100">
                                <button type="submit" disabled={isSaving} className="bg-[#7400b8] text-white px-8 py-3 rounded-xl font-bold hover:bg-[#5e0099] transition-colors shadow-lg shadow-[#7400b8]/30 disabled:opacity-70">
                                    {isSaving ? "Guardando..." : "Lanzar Convocatoria"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            <style>{`
                @keyframes fade-in {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in { animation: fade-in 0.3s ease-out forwards; }
                
                @keyframes fade-out {
                    from { opacity: 1; transform: translateY(0); }
                    to { opacity: 0; transform: translateY(10px); }
                }
                .animate-fade-out { animation: fade-out 0.3s ease-in forwards; }
            `}</style>
        </div>
    );
};