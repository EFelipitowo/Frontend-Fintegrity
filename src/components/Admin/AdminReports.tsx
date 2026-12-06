import { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService, API_URL } from '../../services/api';
import type { SharedApiAccount, SharedApiCompany } from '../../assets/pages/AdminPage';
import type { ReportItem as ApiReportItem } from '../../services/api';
import { CreateReportModal, type ReportCompanyOption } from '../Report/CreateReportModal';
import { useAuth } from '../../context/useAuth';

interface Props {
    companies: SharedApiCompany[];
    accounts: SharedApiAccount[];
    reports: ApiReportItem[];
    isLoading: boolean;
    refreshReports: () => Promise<void>;
}

// Estructura plana para la tabla de reportes
interface ReportTableItem {
    id: string;
    companyId: string;
    companyName: string;
    companyLogo: string | null;
    title: string;
    date: string;
    url: string | null;
    formId: string | null;
    contactEmail: string | null;
    formStatusCode: string | null;
    formStatusName: string | null;
    rawDate: Date; // Para facilitar el ordenamiento
}

interface ReportCompanyFilter {
    companyId: string;
    companyName: string;
    companyLogo: string | null;
}

type SortOption = 'newest' | 'oldest' | 'az' | 'za';

// Función auxiliar para formatear la fecha
const formatDisplayDate = (dateString: string) => {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString; // Si no es una fecha válida, retornar el string original
    return d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
};

const resolveMediaUrl = (url: string | null) => {
    if (!url) return null;
    return url.startsWith('/') ? `${API_URL}${url}` : url;
};

const getFormStatusBadgeClasses = (statusCode: string | null) => {
    const normalized = (statusCode || '').toLowerCase();
    if (normalized.includes('accept')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (normalized.includes('deny') || normalized.includes('reject')) return 'bg-rose-50 text-rose-700 border-rose-200';
    if (normalized.includes('complete')) return 'bg-sky-50 text-sky-700 border-sky-200';
    if (normalized.includes('wait') || normalized.includes('pending')) return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-slate-100 text-slate-600 border-slate-200';
};

const isProtectedApiUrl = (url: string) => {
    if (!url) return false;
    if (url.startsWith('/api/')) return true;
    if (url.startsWith(`${API_URL}/`)) return true;

    try {
        const resolved = new URL(url, window.location.origin);
        const apiBase = new URL(API_URL, window.location.origin);
        return resolved.origin === apiBase.origin && resolved.pathname.startsWith(apiBase.pathname);
    } catch {
        return false;
    }
};

export const AdminReports = ({ companies, accounts, reports, isLoading, refreshReports }: Props) => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [isCreateReportModalOpen, setIsCreateReportModalOpen] = useState(false);
    const [isCreatingReport, setIsCreatingReport] = useState(false);
    const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
    const [isGeneratingLatestReport, setIsGeneratingLatestReport] = useState(false);
    const [deletingReportId, setDeletingReportId] = useState('');
    const [generateCompanySearch, setGenerateCompanySearch] = useState('');
    const [selectedGenerateCompanyId, setSelectedGenerateCompanyId] = useState('');

    const isSuperAdminUser = String(user?.platformRole || '').toLowerCase() === 'superadmin';

    const ownerEmailByCompanyId = useMemo(() => {
        const map = new Map<string, string>();

        companies.forEach((company) => {
            if (!company.account_id) return;
            const ownerAccount = accounts.find((account) => account.account_id === company.account_id);
            if (ownerAccount?.email) {
                map.set(company.company_id, ownerAccount.email);
            }
        });

        accounts.forEach((account) => {
            (account.memberships || []).forEach((membership) => {
                const normalizedRole = String(membership.role || '').toUpperCase();
                if (!map.has(membership.company_id) && (normalizedRole.includes('ADMIN') || normalizedRole.includes('OWNER'))) {
                    map.set(membership.company_id, account.email);
                }
            });
        });

        return map;
    }, [accounts, companies]);

    const createReportCompanies = useMemo<ReportCompanyOption[]>(() => {
        return companies
            .map((company) => ({
                companyId: company.company_id,
                companyName: company.company_name,
                ownerEmail: ownerEmailByCompanyId.get(company.company_id) || null
            }))
            .sort((a, b) => a.companyName.localeCompare(b.companyName));
    }, [companies, ownerEmailByCompanyId]);

    const companiesById = useMemo(() => {
        const map = new Map<string, SharedApiCompany>();
        companies.forEach((company) => {
            map.set(company.company_id, company);
        });
        return map;
    }, [companies]);

    // Normalizamos la respuesta de /reports para la tabla
    const allReports = useMemo(() => {
        return reports.map((report) => {
            const safeCompanyId = String(report.company_id || '').trim();
            const relatedCompany = safeCompanyId ? companiesById.get(safeCompanyId) : undefined;
            const dateObj = new Date(report.created_at);
            const fallbackCompanyName = safeCompanyId
                ? `Empresa ${safeCompanyId.slice(0, 8)}`
                : 'Empresa no asignada';

            return {
                id: report.report_id,
                companyId: safeCompanyId,
                companyName: relatedCompany?.company_name || fallbackCompanyName,
                companyLogo: resolveMediaUrl(relatedCompany?.logo_url || null),
                title: report.report_name || 'Reporte sin nombre',
                date: report.created_at,
                rawDate: isNaN(dateObj.getTime()) ? new Date(0) : dateObj,
                url: resolveMediaUrl(report.report_url),
                formId: report.form_id,
                contactEmail: report.contact_email,
                formStatusCode: report.form_status_code,
                formStatusName: report.form_status_name
            } as ReportTableItem;
        });
    }, [reports, companiesById]);

    const openProtectedUrlInNewTab = async (url: string) => {
        const token = localStorage.getItem('accessToken');
        const headers = new Headers();

        if (token && token !== 'undefined' && token !== 'null') {
            headers.set('Authorization', `Bearer ${token}`);
        }

        const response = await fetch(url, { method: 'GET', headers });

        if (response.status === 401) {
            window.dispatchEvent(new Event('unauthorized'));
            throw new Error('Tu sesión ha expirado.');
        }

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(errorText || 'No se pudo abrir el reporte.');
        }

        const blob = await response.blob();
        const blobUrl = window.URL.createObjectURL(blob);
        window.open(blobUrl, '_blank', 'noopener,noreferrer');
        window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60_000);
    };

    const openReport = async (report: ReportTableItem) => {
        if (report.formId) {
            navigate(`/reports/${report.id}/review`, {
                state: {
                    report: {
                        report_id: report.id,
                        form_id: report.formId,
                        report_name: report.title,
                        report_url: report.url,
                        company_id: report.companyId,
                        company_name: report.companyName,
                        created_at: report.date,
                        contact_email: report.contactEmail
                    }
                }
            });
            return;
        }

        if (report.url) {
            try {
                if (isProtectedApiUrl(report.url)) {
                    await openProtectedUrlInNewTab(report.url);
                    return;
                }

                window.open(report.url, '_blank', 'noopener,noreferrer');
            } catch (error) {
                console.error('Error abriendo reporte:', error);
                alert(error instanceof Error ? error.message : 'No se pudo abrir el reporte.');
            }
        }
    };

    const companiesWithReports = useMemo(() => {
        const uniqueCompanies = new Map<string, ReportCompanyFilter>();
        allReports.forEach((report) => {
            if (!uniqueCompanies.has(report.companyId)) {
                uniqueCompanies.set(report.companyId, {
                    companyId: report.companyId,
                    companyName: report.companyName,
                    companyLogo: report.companyLogo
                });
            }
        });
        return Array.from(uniqueCompanies.values()).sort((a, b) => a.companyName.localeCompare(b.companyName));
    }, [allReports]);

    // --- ESTADOS DE UI Y FILTROS ---
    const filterPanelRef = useRef<HTMLDivElement>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [sortOrder, setSortOrder] = useState<SortOption>('newest');
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [selectedCompanies, setSelectedCompanies] = useState<string[]>([]);

    // Cierra el panel de filtros si se hace clic fuera
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (filterPanelRef.current && !filterPanelRef.current.contains(event.target as Node)) {
                setIsFilterOpen(false);
            }
        }
        if (isFilterOpen) document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isFilterOpen]);

    // --- LÓGICA DE FILTRADO Y ORDENAMIENTO ---
    const processedReports = useMemo(() => {
        let filtered = [...allReports];

        // 1. Filtrar por búsqueda (Título del reporte o Nombre de la empresa)
        if (searchTerm.trim() !== '') {
            const lowerSearch = searchTerm.toLowerCase();
            filtered = filtered.filter(r => 
                r.title.toLowerCase().includes(lowerSearch) || 
                r.companyName.toLowerCase().includes(lowerSearch) ||
                (r.contactEmail || '').toLowerCase().includes(lowerSearch) ||
                (r.formStatusCode || '').toLowerCase().includes(lowerSearch) ||
                (r.formStatusName || '').toLowerCase().includes(lowerSearch)
            );
        }

        // 2. Filtrar por Empresas seleccionadas (Filtro múltiple)
        if (selectedCompanies.length > 0) {
            filtered = filtered.filter(r => selectedCompanies.includes(r.companyId));
        }

        // 3. Ordenamiento
        filtered.sort((a, b) => {
            if (sortOrder === 'az') return a.title.localeCompare(b.title);
            if (sortOrder === 'za') return b.title.localeCompare(a.title);
            
            const timeA = a.rawDate.getTime();
            const timeB = b.rawDate.getTime();
            
            if (sortOrder === 'newest') return timeB - timeA;
            if (sortOrder === 'oldest') return timeA - timeB;
            
            return 0;
        });

        return filtered;
    }, [allReports, searchTerm, selectedCompanies, sortOrder]);

    const toggleCompanyFilter = (companyId: string) => {
        setSelectedCompanies(prev => 
            prev.includes(companyId) 
                ? prev.filter(id => id !== companyId) 
                : [...prev, companyId]
        );
    };

    const clearFilters = () => {
        setSelectedCompanies([]);
        setSearchTerm('');
        setIsFilterOpen(false);
    };

    const handleCreateReport = async (payload: { reportName: string; companyId: string; file: File; ownerEmail?: string | null }) => {
        try {
            setIsCreatingReport(true);
            await apiService.createReport({
                companyId: payload.companyId,
                reportName: payload.reportName,
                file: payload.file
            });
            await refreshReports();
            setIsCreateReportModalOpen(false);
            alert('Reporte creado exitosamente.');
        } catch (error) {
            console.error('Error creando reporte:', error);
            alert(error instanceof Error ? error.message : 'No se pudo crear el reporte.');
        } finally {
            setIsCreatingReport(false);
        }
    };

    const filteredGenerateCompanies = useMemo(() => {
        const normalizedSearch = generateCompanySearch.trim().toLowerCase();
        if (!normalizedSearch) return createReportCompanies;

        return createReportCompanies.filter((company) => {
            const normalizedName = company.companyName.toLowerCase();
            const normalizedEmail = (company.ownerEmail || '').toLowerCase();
            return normalizedName.includes(normalizedSearch) || normalizedEmail.includes(normalizedSearch);
        });
    }, [createReportCompanies, generateCompanySearch]);

    const openGenerateLatestReportModal = () => {
        setGenerateCompanySearch('');
        setSelectedGenerateCompanyId('');
        setIsGenerateModalOpen(true);
    };

    const handleGenerateLatestOnboardingReport = () => {
        if (!selectedGenerateCompanyId) {
            alert('Debes seleccionar una compañía.');
            return;
        }

        const selectedCompany = createReportCompanies.find(
            (company) => company.companyId === selectedGenerateCompanyId
        );
        const confirmed = window.confirm(
            `¿Deseas generar un nuevo reporte desde el último onboarding para ${selectedCompany?.companyName || 'esta compañía'}?`
        );
        if (!confirmed) return;

        setIsGeneratingLatestReport(true);
        setIsGenerateModalOpen(false);
        alert('Generación de reporte encolada correctamente.');

        void apiService.generateLatestOnboardingReport(selectedGenerateCompanyId)
            .then(() => {
                void refreshReports();
            })
            .catch((error) => {
                console.error('Error generando reporte desde onboarding:', error);
                alert(error instanceof Error ? error.message : 'No se pudo encolar la generación del reporte.');
            })
            .finally(() => {
                setIsGeneratingLatestReport(false);
            });
    };

    const handleEraseReport = async (report: ReportTableItem) => {
        const confirmed = window.confirm(
            `¿Deseas eliminar el reporte "${report.title}"?`
        );
        if (!confirmed) return;

        try {
            setDeletingReportId(report.id);
            await apiService.deleteReport(report.id);
            await refreshReports();
            alert('Reporte eliminado correctamente.');
        } catch (error) {
            console.error('Error eliminando reporte:', error);
            alert(error instanceof Error ? error.message : 'No se pudo eliminar el reporte.');
        } finally {
            setDeletingReportId('');
        }
    };

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-100 bg-white rounded-3xl border border-slate-200 shadow-sm">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#7400b8] mb-4"></div>
                <p className="text-slate-500 font-medium">Cargando base de datos de reportes...</p>
            </div>
        );
    }

    return (
        <div className="space-y-8 pb-10 transition-all duration-300 ease-in-out">
            {/* ENCABEZADO */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 mb-1">Reportes y Analíticas</h1>
                    <p className="text-slate-500">Visualiza y gestiona las asesorías y reportes vinculados a las startups del portafolio.</p>
                </div>
                <button
                    type="button"
                    onClick={() => setIsCreateReportModalOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#7400b8] px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-[#7400b8]/20 transition-all hover:bg-[#6400a0] hover:shadow-lg"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Crear Reporte
                </button>
                {isSuperAdminUser && (
                    <button
                        type="button"
                        onClick={openGenerateLatestReportModal}
                        className="inline-flex items-center gap-2 rounded-xl border border-[#5390d9]/30 bg-[#5390d9]/10 px-4 py-2.5 text-sm font-bold text-[#1d4ed8] shadow-sm transition-all hover:bg-[#5390d9]/20"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m14.836 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0A8.003 8.003 0 015.164 15m14.255 0H15" />
                        </svg>
                        Generar desde Onboarding
                    </button>
                )}
                {/* Métricas rápidas en la cabecera */}
                <div className="flex items-center gap-4 bg-white px-5 py-2.5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Reportes</span>
                        <span className="text-lg font-black text-[#7400b8] leading-none">{allReports.length}</span>
                    </div>
                    <div className="w-px h-8 bg-slate-200"></div>
                    <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Startups</span>
                        <span className="text-lg font-black text-[#5390d9] leading-none">{companiesWithReports.length}</span>
                    </div>
                </div>
            </div>

            {/* TABLA Y CONTROLES */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm transition-all duration-300 ease-in-out relative animate-fade-in">
                
                {/* Cabecera de la Tabla: Filtros y Búsqueda */}
                <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4 rounded-t-3xl">
                    <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2 shrink-0">
                        <span className="w-2 h-2 rounded-full bg-[#7400b8]"></span>
                        Listado de Documentos
                    </h3>

                    <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto relative">
                        
                        {/* Botón y Panel de Filtros por Empresa */}
                        <div className="w-full sm:w-auto flex-1 sm:flex-none relative" ref={filterPanelRef}>
                            <button
                                onClick={() => setIsFilterOpen(!isFilterOpen)}
                                className={`w-full flex justify-between items-center gap-2 px-4 py-2.5 border rounded-xl text-sm font-semibold transition-all shadow-sm ${
                                    selectedCompanies.length > 0
                                        ? 'bg-[#7400b8]/10 border-[#7400b8]/30 text-[#7400b8]'
                                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                } hover:shadow-md`}
                                aria-expanded={isFilterOpen}
                            >
                                <div className="flex items-center gap-2">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>
                                    Filtro por Entidad
                                </div>
                                {selectedCompanies.length > 0 && (
                                    <span className="bg-[#7400b8] text-white px-2 py-0.5 rounded-md text-[10px] ml-2">
                                        {selectedCompanies.length}
                                    </span>
                                )}
                            </button>

                            {/* Panel Desplegable de Filtros */}
                            <div 
                                className={`absolute right-0 sm:left-0 top-[calc(100%+0.5rem)] w-80 bg-white border border-slate-200 shadow-2xl rounded-2xl z-25 overflow-hidden flex flex-col transition-all duration-300 origin-top ${
                                    isFilterOpen ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'
                                }`}
                                style={{ maxHeight: '60vh' }}
                            >
                                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
                                    <h4 className="font-bold text-slate-800">Filtrar por Entidad</h4>
                                    {selectedCompanies.length > 0 && (
                                        <button onClick={() => setSelectedCompanies([])} className="text-xs font-bold text-red-500 hover:text-red-700 transition-colors">Limpiar</button>
                                    )}
                                </div>

                                <div className="overflow-y-auto p-3 space-y-1 flex-1 custom-scrollbar">
                                    {companiesWithReports.length > 0 ? (
                                        companiesWithReports.map(company => {
                                            const isSelected = selectedCompanies.includes(company.companyId);
                                            
                                            return (
                                                <label 
                                                    key={company.companyId} 
                                                    className={`flex items-center gap-3 cursor-pointer p-2 rounded-xl transition-all ${
                                                        isSelected ? 'bg-[#7400b8]/5 border border-[#7400b8]/20' : 'hover:bg-slate-50 border border-transparent'
                                                    }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={isSelected}
                                                        onChange={() => toggleCompanyFilter(company.companyId)}
                                                        className="w-4 h-4 rounded border-slate-300 text-[#7400b8] focus:ring-[#7400b8] transition-colors ml-1"
                                                    />
                                                    <div className="flex items-center gap-2.5 overflow-hidden flex-1">
                                                        <div className="w-6 h-6 rounded-md bg-white border border-slate-200 flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
                                                            {company.companyLogo ? (
                                                                <img src={company.companyLogo} alt="L" className="w-full h-full object-contain p-0.5" />
                                                            ) : (
                                                                <span className="text-[10px] font-bold text-[#7400b8]">{company.companyName[0]}</span>
                                                            )}
                                                        </div>
                                                        <span className={`text-sm font-medium truncate transition-colors ${isSelected ? 'text-[#7400b8]' : 'text-slate-700'}`}>
                                                            {company.companyName}
                                                        </span>
                                                    </div>
                                                </label>
                                            )
                                        })
                                    ) : (
                                        <p className="text-xs text-slate-500 italic p-2">No hay entidades con reportes.</p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Dropdown de Ordenamiento */}
                        <div className="relative w-full sm:w-auto flex-1 sm:flex-none">
                            <select
                                value={sortOrder}
                                onChange={(e) => setSortOrder(e.target.value as SortOption)}
                                className="block w-full pl-4 pr-10 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 bg-white focus:outline-none focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] transition-all shadow-sm appearance-none cursor-pointer hover:shadow-md"
                            >
                                <option value="newest">Fecha: Más Recientes</option>
                                <option value="oldest">Fecha: Más Antiguos</option>
                                <option value="az">Título (A - Z)</option>
                                <option value="za">Título (Z - A)</option>
                            </select>
                            <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none text-slate-400">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                            </div>
                        </div>

                        {/* Buscador de Texto */}
                        <div className="relative w-full sm:w-64">
                            <svg className="absolute left-4 top-3 w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                            <input
                                type="text"
                                placeholder="Buscar reporte o empresa..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] bg-white transition-all shadow-sm hover:shadow-md"
                            />
                        </div>
                        
                        {(searchTerm || selectedCompanies.length > 0) && (
                            <button onClick={clearFilters} className="text-xs font-bold text-red-500 hover:text-red-700 transition-colors px-2">Limpiar filtros</button>
                        )}
                    </div>
                </div>

                {/* Contenedor de la Tabla */}
                <div className="overflow-x-auto rounded-b-3xl relative z-0 min-h-100">
                    <table className="w-full text-left text-sm relative">
                        <thead className="bg-white text-slate-400 font-bold uppercase text-[10px] tracking-widest border-b border-slate-100 sticky top-0 z-10">
                            <tr>
                                <th className="px-6 py-5 w-[45%]">Detalles del Reporte / Asesoría</th>
                                <th className="px-6 py-5 w-[35%]">Entidad Asociada</th>
                                <th className="px-6 py-5 text-right">Acción</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                            {processedReports.map((report, index) => (
                                <tr 
                                    key={report.id} 
                                    className="hover:bg-slate-50/80 transition-colors group opacity-0 animate-[fade-in_0.4s_ease-out_forwards]"
                                    style={{ animationDelay: `${(index % 10) * 50}ms` }} // Resetea el delay para evitar esperas muy largas si hay muchos datos
                                >
                                    {/* Columna: Detalles del Reporte */}
                                    <td className="px-6 py-4">
                                        <div className="flex items-start gap-4">
                                            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-500 flex items-center justify-center shrink-0 shadow-sm border border-indigo-100/50 group-hover:scale-105 transition-transform">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                                            </div>
                                            <div className="flex flex-col justify-center min-h-10">
                                                {report.url || report.formId ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => openReport(report)}
                                                        className="text-left text-slate-900 font-bold text-base hover:text-[#7400b8] transition-colors line-clamp-2 leading-tight"
                                                        title={report.title}
                                                    >
                                                        {report.title}
                                                    </button>
                                                ) : (
                                                    <span className="text-slate-700 font-bold text-base line-clamp-2 leading-tight" title={report.title}>
                                                        {report.title}
                                                    </span>
                                                )}
                                                <div className="flex items-center gap-2 mt-1.5">
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 w-fit">
                                                        <svg className="w-3 h-3 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                                        Generado el {formatDisplayDate(report.date)}
                                                    </span>
                                                    <span className={`inline-flex items-center text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border ${getFormStatusBadgeClasses(report.formStatusCode)}`}>
                                                        {report.formStatusName || report.formStatusCode || 'Sin estado'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    
                                    {/* Columna: Entidad Asociada */}
                                    <td className="px-6 py-4">
                                        <button
                                            type="button"
                                            onClick={() => navigate(`/profile/${report.companyId}`)}
                                            className="inline-flex items-center gap-3 bg-white border border-slate-200 px-3 py-2 rounded-xl shadow-xs hover:border-[#7400b8]/30 hover:bg-[#7400b8]/5 transition-colors"
                                            title={`Ir al perfil de ${report.companyName}`}
                                        >
                                            <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center overflow-hidden shrink-0">
                                                {report.companyLogo ? (
                                                    <img src={report.companyLogo} alt={report.companyName} className="w-full h-full object-contain p-0.5 bg-white" />
                                                ) : (
                                                    <span className="text-xs font-bold text-[#7400b8]">{report.companyName[0]}</span>
                                                )}
                                            </div>
                                            <div className="flex flex-col text-left">
                                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none mb-0.5">Empresa / Startup</span>
                                                <span className="text-sm font-bold text-slate-700 truncate max-w-37.5 lg:max-w-50" title={report.companyName}>
                                                    {report.companyName}
                                                </span>
                                            </div>
                                        </button>
                                    </td>

                                    {/* Columna: Acciones */}
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex flex-col items-end gap-2">
                                            {report.url || report.formId ? (
                                                <button
                                                    type="button"
                                                    onClick={() => openReport(report)}
                                                    className="inline-flex items-center justify-center gap-2 bg-[#7400b8]/5 hover:bg-[#7400b8] text-[#7400b8] hover:text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-all border border-[#7400b8]/20 hover:border-[#7400b8] hover:shadow-lg hover:shadow-[#7400b8]/20 group/btn"
                                                    title={report.formId ? 'Revisar formulario y asesoría' : 'Abrir documento en nueva pestaña'}
                                                >
                                                    {report.formId ? 'Revisar Asesoría' : 'Abrir Reporte'}
                                                    <svg className="w-4 h-4 transform group-hover/btn:-translate-y-0.5 group-hover/btn:translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                                                </button>
                                            ) : (
                                                <span className="inline-flex items-center justify-center gap-2 bg-slate-100 text-slate-400 px-4 py-2.5 rounded-xl text-sm font-bold border border-slate-200 cursor-not-allowed">
                                                    Sin archivo
                                                </span>
                                            )}

                                            <button
                                                type="button"
                                                onClick={() => void handleEraseReport(report)}
                                                disabled={deletingReportId === report.id}
                                                className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 transition-all hover:bg-rose-100 hover:border-rose-300 disabled:cursor-not-allowed disabled:opacity-60"
                                                title="Eliminar reporte"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                </svg>
                                                {deletingReportId === report.id ? 'Borrando...' : 'Borrar'}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            
                            {processedReports.length === 0 && (
                                <tr>
                                    <td colSpan={3} className="px-6 py-20 text-center">
                                        <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner">
                                            <svg className="w-10 h-10 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                                        </div>
                                        <h4 className="text-lg font-bold text-slate-700 mb-1">No hay reportes disponibles</h4>
                                        <p className="text-slate-500 font-medium">No se encontraron documentos que coincidan con los filtros actuales.</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <style>{`
                @keyframes fade-in {
                    from { opacity: 0; transform: translateY(15px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                
                .custom-scrollbar::-webkit-scrollbar {
                    width: 6px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background-color: #cbd5e1;
                    border-radius: 20px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background-color: #94a3b8;
                }
            `}</style>

            <CreateReportModal
                isOpen={isCreateReportModalOpen}
                onClose={() => {
                    if (!isCreatingReport) setIsCreateReportModalOpen(false);
                }}
                onSubmit={handleCreateReport}
                companies={createReportCompanies}
                isSubmitting={isCreatingReport}
                title="Crear Reporte"
            />

            {isGenerateModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <button
                        type="button"
                        aria-label="Cerrar modal"
                        className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
                        onClick={() => {
                            if (!isGeneratingLatestReport) setIsGenerateModalOpen(false);
                        }}
                    />

                    <div className="relative z-10 w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="text-lg font-bold text-slate-800">Generar Reporte desde Último Onboarding</h3>
                            <button
                                type="button"
                                onClick={() => {
                                    if (!isGeneratingLatestReport) setIsGenerateModalOpen(false);
                                }}
                                className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
                                aria-label="Cerrar"
                            >
                                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        <div className="space-y-5 px-6 py-5">
                            <p className="text-sm text-slate-600">
                                Selecciona una compañía para encolar la generación del reporte a partir de su último onboarding.
                            </p>

                            <div>
                                <label htmlFor="generate-company-search" className="mb-1 block text-sm font-bold text-slate-700">
                                    Compañía
                                </label>
                                <input
                                    id="generate-company-search"
                                    type="text"
                                    value={generateCompanySearch}
                                    onChange={(event) => {
                                        setSelectedGenerateCompanyId('');
                                        setGenerateCompanySearch(event.target.value);
                                    }}
                                    placeholder="Buscar por nombre o email del owner"
                                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-700 outline-none transition-all focus:border-[#5390d9] focus:ring-2 focus:ring-[#5390d9]/20"
                                />

                                <div className="mt-2 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                                    {filteredGenerateCompanies.length > 0 ? (
                                        filteredGenerateCompanies.map((company) => {
                                            const isSelected = company.companyId === selectedGenerateCompanyId;
                                            return (
                                                <button
                                                    key={company.companyId}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedGenerateCompanyId(company.companyId);
                                                        setGenerateCompanySearch(company.companyName);
                                                    }}
                                                    className={`flex w-full flex-col items-start gap-0.5 border-b border-slate-100 px-4 py-2.5 text-left transition-colors last:border-b-0 ${
                                                        isSelected ? 'bg-[#5390d9]/10' : 'hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <span className="text-sm font-bold text-slate-800">{company.companyName}</span>
                                                    <span className="text-xs text-slate-500">
                                                        Owner: {company.ownerEmail || 'Sin email disponible'}
                                                    </span>
                                                </button>
                                            );
                                        })
                                    ) : (
                                        <div className="px-4 py-3 text-sm text-slate-500">No hay resultados para la búsqueda.</div>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!isGeneratingLatestReport) setIsGenerateModalOpen(false);
                                    }}
                                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 transition-colors hover:bg-slate-50"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        void handleGenerateLatestOnboardingReport();
                                    }}
                                    disabled={isGeneratingLatestReport}
                                    className="inline-flex items-center gap-2 rounded-xl bg-[#5390d9] px-4 py-2 text-sm font-bold text-white transition-all hover:bg-[#3f7fc9] disabled:cursor-not-allowed disabled:opacity-70"
                                >
                                    {isGeneratingLatestReport ? 'Encolando...' : 'Generar Reporte'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};