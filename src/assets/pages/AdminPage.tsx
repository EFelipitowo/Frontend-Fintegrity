import { useEffect, useState, useCallback } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../../components/NavBar';
import { useAuth } from '../../context/useAuth';
import { apiService } from '../../services/api';
import type { Convocation, ReportItem } from '../../services/api';

// Componentes internos del Admin
import { AdminDashboard } from '../../components/Admin/AdminDashboard';
import { AdminCompanies } from '../../components/Admin/AdminCompanies';
import { AdminUsers } from '../../components/Admin/AdminUser';
import { AdminForms } from '../../components/Admin/AdminForms';
import { AdminConvocations } from '../../components/Admin/AdminConvocations';
import { AdminReports } from '../../components/Admin/AdminReports';
import { AdminPostulaciones } from '../../components/Admin/AdminPostulaciones.tsx';

type AdminTab = 'dashboard' | 'empresas' | 'usuarios' | 'formularios' | 'convocatorias' | 'reportes' | 'postulaciones' | 'prompts';

// --- INTERFACES COMPARTIDAS ---
export interface SharedApiCompany {
    company_id: string;
    company_name: string;
    description: string | null;
    company_type: string;
    business_phase: string;
    company_market?: string; 
    companyMarket?: string;
    public_profile?: Record<string, unknown>;
    publicProfile?: Record<string, unknown>;
    created_at: string;
    female_leadership: string;
    logo_url: string | null;
    one_pager_url: string | null;
    rut?: string;
    owner_email?: string;
    linkedAccounts?: string[];
    account_id?: string;
    is_active?: boolean;
}

export interface Membership {
    role: string;
    company_id: string;
    company_name: string;
}

export interface SharedApiAccount {
    account_id: string;
    email: string;
    first_name?: string;
    last_name?: string;
    rut?: string;
    account_type_id?: string;
    account_type?: string;
    is_active?: boolean;
    email_verified_at?: string | null;
    platformRole?: string;
    memberships?: Membership[];
}

// Nueva interfaz compartida para Formularios
export interface SharedApiFormTemplate {
    id: string | number;
    name: string;
    description: string;
    created_at: string;
    mod_at?: string;
    questions?: unknown[];
}

export const AdminPage = () => {
    const { user, isLoading: isAuthLoading } = useAuth();
    const navigate = useNavigate();
    
    const [searchParams, setSearchParams] = useSearchParams();
    const activeTab = (searchParams.get('tab') as AdminTab) || 'dashboard';

    // --- ESTADOS GLOBALES DEL ADMIN ---
    const [companies, setCompanies] = useState<SharedApiCompany[]>([]);
    const [isLoadingCompanies, setIsLoadingCompanies] = useState(true);

    const [accounts, setAccounts] = useState<SharedApiAccount[]>([]);
    const [isLoadingAccounts, setIsLoadingAccounts] = useState(true);

    const [convocations, setConvocations] = useState<Convocation[]>([]);
    const [isLoadingConvocations, setIsLoadingConvocations] = useState(true);

    const [reports, setReports] = useState<ReportItem[]>([]);
    const [isLoadingReports, setIsLoadingReports] = useState(true);

    const [templates, setTemplates] = useState<SharedApiFormTemplate[]>([]);
    const [onboardingTemplateId, setOnboardingTemplateId] = useState<string | null>(null);
    const [isLoadingTemplates, setIsLoadingTemplates] = useState(true);

    const [marketResearchPromptText, setMarketResearchPromptText] = useState('');
    const [isLoadingMarketResearchPrompt, setIsLoadingMarketResearchPrompt] = useState(false);
    const [isSavingMarketResearchPrompt, setIsSavingMarketResearchPrompt] = useState(false);
    const [marketResearchPromptError, setMarketResearchPromptError] = useState<string | null>(null);
    const [marketResearchPromptSuccess, setMarketResearchPromptSuccess] = useState<string | null>(null);

    const extractPromptText = (payload: unknown): string => {
        if (typeof payload === 'string') return payload;
        if (!payload || typeof payload !== 'object') return '';

        const root = payload as Record<string, unknown>;
        const data = root.data && typeof root.data === 'object'
            ? root.data as Record<string, unknown>
            : root;

        const candidate = data.prompt
            ?? data.text
            ?? data.content
            ?? data.value
            ?? data.prompt_text
            ?? data.promptText;

        return typeof candidate === 'string' ? candidate : '';
    };

    // --- FUNCIONES DE CARGA ---
    const loadCompanies = useCallback(async () => {
        setIsLoadingCompanies(true);
        try {
            const res = await apiService.getCompanies(1, 1000, '&ownershipScope=all'); 
            if (res && res.data) setCompanies(res.data);
            else if (Array.isArray(res)) setCompanies(res);
        } catch (error) {
            console.error("Error cargando empresas globales:", error);
        } finally {
            setIsLoadingCompanies(false);
        }
    }, []);

    const loadAccounts = useCallback(async () => {
        setIsLoadingAccounts(true);
        try {
            const res = await apiService.getAccounts(1, 1000);
            
            let fetchedData = [];
            if (res?.data?.data && Array.isArray(res.data.data)) {
                fetchedData = res.data.data;
            } else if (res?.data && Array.isArray(res.data)) {
                fetchedData = res.data;
            } else if (res?.items && Array.isArray(res.items)) {
                fetchedData = res.items;
            }

            setAccounts(fetchedData as SharedApiAccount[]);
        } catch (error) {
            console.error("Error cargando cuentas globales:", error);
        } finally {
            setIsLoadingAccounts(false);
        }
    }, []);

    const loadConvocations = useCallback(async () => {
        setIsLoadingConvocations(true);
        try {
            const res = await apiService.getConvocations(1, 1000, '&includeInactive=true', true);
            setConvocations(res.data || res.items || []);
        } catch (error) {
            console.error("Error al cargar convocatorias:", error);
        } finally {
            setIsLoadingConvocations(false);
        }
    }, []);

    const loadTemplates = useCallback(async () => {
        setIsLoadingTemplates(true);
        try {
            const loadedTemplates: SharedApiFormTemplate[] = [];
            try {
                const resFeature = await apiService.getFormTemplateFeatureKey('company_onboarding');
                const templateId = resFeature?.formTemplateId;

                if (templateId) {
                    setOnboardingTemplateId(String(templateId));
                    const templateData = await apiService.getFormTemplate(templateId);
                    
                    if (templateData) {
                        loadedTemplates.push({
                            id: templateData.form_template_id,
                            name: templateData.title || 'Formulario de Onboarding',
                            description: templateData.description || '',
                            created_at: templateData.created_at,
                            mod_at: templateData.modified_at,
                            questions: templateData.questions
                        });
                    }
                }
            } catch (err) {
                console.warn("Aún no hay una plantilla de onboarding asignada en la plataforma.", err);
            }
            setTemplates(loadedTemplates);
        } catch (error) {
            console.error("Error crítico al cargar las plantillas:", error);
        } finally {
            setIsLoadingTemplates(false);
        }
    }, []);

    const loadReports = useCallback(async () => {
        setIsLoadingReports(true);
        try {
            const res = await apiService.getReports(1, 1000, { scope: 'all' });
            console.log("Reportes globales cargados:", res);
            setReports(Array.isArray(res?.data) ? res.data : []);
        } catch (error) {
            console.error('Error cargando reportes globales:', error);
        } finally {
            setIsLoadingReports(false);
        }
    }, []);

    const loadMarketResearchPrompt = useCallback(async () => {
        setIsLoadingMarketResearchPrompt(true);
        setMarketResearchPromptError(null);
        setMarketResearchPromptSuccess(null);
        try {
            const response = await apiService.getPromptByKey('market_research_prompt');
            setMarketResearchPromptText(extractPromptText(response));
        } catch (error) {
            console.error('Error cargando market_research_prompt:', error);
            setMarketResearchPromptError('No se pudo cargar el prompt de Market Research.');
        } finally {
            setIsLoadingMarketResearchPrompt(false);
        }
    }, []);

    const updateMarketResearchPrompt = useCallback(async () => {
        setIsSavingMarketResearchPrompt(true);
        setMarketResearchPromptError(null);
        setMarketResearchPromptSuccess(null);
        try {
            await apiService.updatePromptByKey('market_research_prompt', marketResearchPromptText);
            setMarketResearchPromptSuccess('Prompt actualizado correctamente.');
        } catch (error) {
            console.error('Error actualizando market_research_prompt:', error);
            setMarketResearchPromptError('No se pudo actualizar el prompt de Market Research.');
        } finally {
            setIsSavingMarketResearchPrompt(false);
        }
    }, [marketResearchPromptText]);

    // Cargar todo al montar la página
    useEffect(() => {
        document.title = "Panel de Administración | Cooper Integrator";
        if (user && user.platformRole === 'SuperAdmin') {
            loadCompanies();
            loadAccounts();
            loadConvocations();
            loadTemplates();
            loadReports();
        }
    }, [user, loadCompanies, loadAccounts, loadConvocations, loadTemplates, loadReports]);

    useEffect(() => {
        if (!user || user.platformRole !== 'SuperAdmin') return;
        if (activeTab !== 'prompts') return;
        void loadMarketResearchPrompt();
    }, [activeTab, user, loadMarketResearchPrompt]);

    const handleTabChange = (tab: AdminTab) => {
        setSearchParams({ tab });
    };

    if (isAuthLoading) {
        return (
            <div className="flex flex-col items-center justify-center p-12 min-h-screen bg-slate-50">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#7400b8] mb-4"></div>
                <p className="text-slate-500 font-medium">Cargando plataforma...</p>
            </div>
        );
    }

    if (!user || user.platformRole !== 'SuperAdmin') {
        return <Navigate to="/" replace />;
    }

    // Evaluamos si el sistema está cargando globalmente
    const isGlobalLoading = isLoadingCompanies || isLoadingAccounts || isLoadingConvocations || isLoadingTemplates || isLoadingReports;

    const renderContent = () => {
        switch (activeTab) {
            case 'dashboard': 
                return <AdminDashboard onNavigate={handleTabChange} companies={companies} accounts={accounts} totalConvocations={convocations.length} isLoading={isGlobalLoading} />;
            case 'empresas': 
                return <AdminCompanies companies={companies} accounts={accounts} isLoading={isLoadingCompanies} refreshCompanies={loadCompanies} refreshAccounts={loadAccounts} />;
            case 'usuarios': 
                return <AdminUsers accounts={accounts} companies={companies} isLoading={isLoadingAccounts} refreshAccounts={loadAccounts} />;
            case 'formularios': 
                return <AdminForms templates={templates} onboardingTemplateId={onboardingTemplateId} isLoading={isLoadingTemplates} refreshTemplates={loadTemplates} />;
            case 'convocatorias': 
                return <AdminConvocations companies={companies} convocations={convocations} isLoading={isLoadingCompanies || isLoadingConvocations} refreshConvocations={loadConvocations} />;
            case 'reportes': 
                return <AdminReports companies={companies} accounts={accounts} reports={reports} isLoading={isLoadingCompanies || isLoadingReports} refreshReports={loadReports} />;
            case 'postulaciones':
                return <AdminPostulaciones companies={companies} accounts={accounts} convocations={convocations} isLoading={isLoadingCompanies || isLoadingAccounts || isLoadingConvocations} />;
            case 'prompts':
                return (
                    <section className="space-y-4">
                        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <h1 className="text-2xl font-black text-slate-900">Prompts</h1>
                            <p className="mt-2 text-sm text-slate-500">Aquí podrás gestionar prompts del panel de administración.</p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                            <div className="mb-4 flex items-center justify-between gap-3">
                                <h2 className="text-lg font-bold text-slate-800">Market Research Prompt</h2>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => { void loadMarketResearchPrompt(); }}
                                        disabled={isLoadingMarketResearchPrompt || isSavingMarketResearchPrompt}
                                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        Recargar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => { void updateMarketResearchPrompt(); }}
                                        disabled={isLoadingMarketResearchPrompt || isSavingMarketResearchPrompt}
                                        className="rounded-lg bg-[#5390d9] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#3f7fc9] disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {isSavingMarketResearchPrompt ? 'Actualizando...' : 'Actualizar'}
                                    </button>
                                </div>
                            </div>

                            {marketResearchPromptError && (
                                <p className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
                                    {marketResearchPromptError}
                                </p>
                            )}

                            {marketResearchPromptSuccess && (
                                <p className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
                                    {marketResearchPromptSuccess}
                                </p>
                            )}

                            <textarea
                                value={marketResearchPromptText}
                                onChange={(event) => setMarketResearchPromptText(event.target.value)}
                                placeholder={isLoadingMarketResearchPrompt ? 'Cargando prompt...' : 'No hay texto para este prompt.'}
                                disabled={isLoadingMarketResearchPrompt || isSavingMarketResearchPrompt}
                                className="min-h-80 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-700 outline-none transition-all focus:border-[#5390d9] focus:ring-2 focus:ring-[#5390d9]/20 disabled:cursor-not-allowed disabled:bg-slate-50"
                            />
                        </div>
                    </section>
                );
            default: 
                return <AdminDashboard onNavigate={handleTabChange} companies={companies} accounts={accounts} totalConvocations={convocations.length} isLoading={isGlobalLoading} />;
        }
    };

    return (
        <div className="h-screen bg-slate-50 font-sans text-slate-900 flex flex-col overflow-hidden">
            <Navbar />
            <div className="flex-1 flex overflow-hidden pt-20">
                {/* SIDEBAR */}
                <aside className="w-72 bg-white border-r border-slate-200 flex flex-col z-20 shadow-xl relative shrink-0">
                    <div className="p-6 border-b border-slate-100">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-linear-to-br from-[#7400b8] to-[#5390d9] text-white flex items-center justify-center shadow-lg shadow-[#7400b8]/30 shrink-0">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                </svg>
                            </div>
                            <div>
                                <h2 className="text-lg font-black text-slate-800 leading-tight">SuperAdmin</h2>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Control Center</p>
                            </div>
                        </div>
                    </div>

                    <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
                        <button onClick={() => handleTabChange('dashboard')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'dashboard' ? 'bg-[#7400b8]/10 text-[#7400b8] shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>
                            Dashboard
                        </button>
                        <button onClick={() => handleTabChange('empresas')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'empresas' ? 'bg-[#7400b8]/10 text-[#7400b8] shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                            Directorio de Entidades
                        </button>
                        <button onClick={() => handleTabChange('usuarios')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'usuarios' ? 'bg-[#7400b8]/10 text-[#7400b8] shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                            Cuentas y Usuarios
                        </button>
                        <button onClick={() => handleTabChange('formularios')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'formularios' ? 'bg-[#7400b8]/10 text-[#7400b8] shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>
                            Plantillas de Formularios
                        </button>
                        <button onClick={() => handleTabChange('convocatorias')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'convocatorias' ? 'bg-[#5390d9]/10 text-[#5390d9] shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                            Convocatorias
                        </button>
                        <button onClick={() => handleTabChange('reportes')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'reportes' ? 'bg-[#5390d9]/10 text-[#5390d9] shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                            Reportes
                        </button>
                        <button onClick={() => handleTabChange('postulaciones')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'postulaciones' ? 'bg-[#5390d9]/10 text-[#5390d9] shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                            Postulaciones
                        </button>
                        <button onClick={() => handleTabChange('prompts')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'prompts' ? 'bg-[#5390d9]/10 text-[#5390d9] shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h8M8 14h5M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H9l-4 4v10a2 2 0 002 2z" /></svg>
                            Prompts
                        </button>
                    </nav>

                    <div className="p-6 border-t border-slate-100 bg-slate-50/50">
                        <button onClick={() => navigate('/companies')} className="w-full py-2.5 bg-white border border-slate-200 text-slate-600 font-bold rounded-xl hover:bg-slate-50 transition-colors shadow-sm flex items-center justify-center gap-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                            Volver a Plataforma
                        </button>
                    </div>
                </aside>

                {/* CONTENIDO PRINCIPAL */}
                <main className="flex-1 overflow-y-auto relative p-6 md:p-10 bg-slate-50/50">
                    <div className="max-w-6xl mx-auto relative z-10 animate-fade-in">
                        {renderContent()}
                    </div>
                </main>
            </div>
        </div>
    );
};