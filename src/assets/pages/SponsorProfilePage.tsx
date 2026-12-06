import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Navbar from '../../components/NavBar';
//import { SponsorDashboard } from '../../components/Sponsor/SponsorDashboard';
import { SponsorCallsManager } from '../../components/Sponsor/SponsorCallsManager';
import { useAuth } from '../../context/useAuth';
import { apiService, API_URL } from '../../services/api';

// --- INTERFACES ---
interface SponsorData {
    company_id: string;
    company_name: string;
    description: string;
    logo: string | null;
    website?: string;
    accepts_international_startups?: boolean;
    source?: string;
    company_type: string;
    account_id?: string;
    public_profile?: Record<string, unknown>;
    publicProfile?: Record<string, unknown>;
}

interface SponsorConvocation {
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

// --- MOCKS DE RESPALDO ---
const fallbackSponsor: SponsorData = {
    company_id: 'mock-corfo-id',
    company_name: 'CORFO',
    company_type: 'Sponsor',
    logo: 'https://cdnassestscorfo.azureedge.net/corfocommons/img/logoCorfo/logo_corfo_azul.png',
    description: 'Agencia del Gobierno de Chile a cargo de apoyar el emprendimiento, la innovación y la competitividad en el país. Nuestra misión es mejorar la productividad y potenciar la diversificación productiva.',
    website: 'https://www.corfo.cl',
    accepts_international_startups: true,
    source: 'Registro Institucional',
    account_id: 'mock-account-id'
};

export const SponsorProfilePage = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [isLoading, setIsLoading] = useState(true);
    const [sponsor, setSponsor] = useState<SponsorData | null>(null);

    // Control de Vistas y Permisos
    const [isOwner, setIsOwner] = useState(false);
    const [viewMode, setViewMode] = useState<'public' | 'private'>('public');

    // Tabs exclusivos de la vista privada
    const [ownerTab, setOwnerTab] = useState<'dashboard' | 'convocatorias'>('convocatorias');

    // Estados de edición
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editForm, setEditForm] = useState({
        description: '',
        website: '',
        accepts_international_startups: false
    });

    const [editedLogo, setEditedLogo] = useState<File | null>(null);
    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const [sponsorConvocations, setSponsorConvocations] = useState<SponsorConvocation[]>([]);

    // Notificaciones
    const [showToast, setShowToast] = useState(false);
    const [toastMessage, setToastMessage] = useState('');

    const verifyOwnership = useCallback((data: SponsorData) => {
        const ownerCheck = user?.platformRole === 'SuperAdmin' ||
            user?.role === 'admin' ||
            (data.account_id && user?.accountId === data.account_id);

        setIsOwner(Boolean(ownerCheck));
        if (ownerCheck) {
            setViewMode('private');
        } else {
            setViewMode('public');
        }
    }, [user]);

    const loadSponsorConvocations = useCallback(async (ownerCompanyId: string) => {
        if (!ownerCompanyId) {
            setSponsorConvocations([]);
            return;
        }

        try {
            const result = await apiService.getConvocationsByOwnerCompany(ownerCompanyId, 1, 50, true);
            const responseWrapper = result as Record<string, unknown>;

            const responseBody = responseWrapper.body && typeof responseWrapper.body === 'object'
                ? responseWrapper.body as Record<string, unknown>
                : null;

            const rawConvocations = Array.isArray(responseBody?.data)
                ? responseBody.data
                : Array.isArray((result as { data?: { data?: unknown[] } })?.data?.data)
                    ? (result as { data?: { data?: unknown[] } }).data!.data!
                    : Array.isArray((result as { data?: unknown[] })?.data)
                        ? (result as { data?: unknown[] }).data!
                        : [];

            const normalizedConvocations = rawConvocations.map((item) => {
                const convocation = item as Record<string, unknown>;
                return {
                    id: String(convocation.id || convocation.convocationId || convocation.convocation_id || ''),
                    convocationId: String(convocation.convocationId || convocation.convocation_id || convocation.id || ''),
                    convocationName: String(convocation.convocationName || convocation.convocation_name || convocation.name || 'Sin nombre'),
                    name: String(convocation.name || convocation.convocationName || convocation.convocation_name || 'Sin nombre'),
                    description: String(convocation.description || ''),
                    startDate: String(convocation.startDate || convocation.start_date || ''),
                    endDate: String(convocation.endDate || convocation.end_date || ''),
                    participantsLimit: Number(convocation.participantsLimit || convocation.participants_limit || 0) || undefined,
                    basisUrl: typeof convocation.basisUrl === 'string' ? convocation.basisUrl : undefined
                } satisfies SponsorConvocation;
            });

            setSponsorConvocations(normalizedConvocations);
        } catch (error) {
            console.error('Error al cargar convocatorias del patrocinador:', error);
            setSponsorConvocations([]);
        }
    }, []);

    const loadSponsorData = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await apiService.getCompanyById(id!);
            console.log("Respuesta del API para el patrocinador:", res);
            const data = res.data || res;
            
            // Extracción profunda para sortear el anidamiento de public_profile
            const pubProfile = data.public_profile || data.publicProfile || {};
            const extractedDesc = data.description ?? pubProfile.description ?? '';
            const extractedWeb = data.website ?? pubProfile.website ?? '';
            
            let extractedAccepts = true;
            const rawAccepts = data.accepts_international_startups ?? pubProfile.accepts_international_startups ?? pubProfile.acceptsChileanStartups;
            if (rawAccepts !== undefined) {
                extractedAccepts = rawAccepts === true || rawAccepts === 'true' || rawAccepts === '1' || rawAccepts === 1;
            }

            const rawLogoUrl = data.logo_url ?? data.logo ?? pubProfile.logoUrl ?? pubProfile.logo_url ?? null;

            const parsedSponsor: SponsorData = {
                company_id: data.company_id || id,
                company_name: data.company_name || 'Sin Nombre',
                company_type: data.company_type || 'Sponsor',
                account_id: data.account_id,
                description: extractedDesc,
                website: extractedWeb,
                accepts_international_startups: extractedAccepts,
                logo: rawLogoUrl,
            };

            setSponsor(parsedSponsor);
            setEditForm({
                description: extractedDesc,
                website: extractedWeb,
                accepts_international_startups: extractedAccepts
            });
            setLogoPreview(rawLogoUrl);
            verifyOwnership(parsedSponsor);
            await loadSponsorConvocations(parsedSponsor.company_id);
        } catch (error) {
            console.error("Error al cargar el perfil del patrocinador, usando Mock:", error);
            setSponsor(fallbackSponsor);
            setEditForm({
                description: fallbackSponsor.description,
                website: fallbackSponsor.website || '',
                accepts_international_startups: fallbackSponsor.accepts_international_startups ?? true
            });
            setLogoPreview(fallbackSponsor.logo);
            verifyOwnership(fallbackSponsor);
            setSponsorConvocations([]);
            showNotification('⚠️ Usando datos de prueba (Mock)');
        } finally {
            setIsLoading(false);
        }
    }, [id, verifyOwnership, loadSponsorConvocations]);

    useEffect(() => {
        document.title = "Perfil Patrocinador | Cooper Integrator";
        if (id) {
            loadSponsorData();
        }
    }, [id, loadSponsorData]);

    const showNotification = (message: string) => {
        setToastMessage(message);
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
    };

    const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setEditedLogo(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                // Actualiza visualmente de inmediato
                setLogoPreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSaveChanges = async () => {
        if (!id || !sponsor) return;
        setIsSaving(true);

        try {
            let finalLogoUrl = sponsor.logo;

            // 1. Subir logo si hay uno nuevo
            if (editedLogo) {
                const uploadRes = await apiService.uploadCompanyLogo(sponsor.company_id, editedLogo);
                if (uploadRes) {
                    finalLogoUrl = uploadRes.data?.logo_url || uploadRes.logo_url || uploadRes.url || uploadRes.data?.url || sponsor.logo;
                }
            }

            // 2. Actualizar datos (Forzando la inyección en publicProfile y description)
            if (sponsor.company_id !== fallbackSponsor.company_id) {
                const updatePayload = {
                    description: editForm.description,
                    publicProfile: {
                        website: editForm.website,
                        accepts_international_startups: editForm.accepts_international_startups
                    }
                };
                await apiService.updateCompany(id, updatePayload);
            }

            // 3. Reflejar en estado local
            setSponsor({
                ...sponsor,
                description: editForm.description,
                website: editForm.website,
                accepts_international_startups: editForm.accepts_international_startups,
                logo: editedLogo && logoPreview ? logoPreview : finalLogoUrl
            });
            
            // Consolidamos el preview con la url real enviada por el server
            if (!editedLogo) setLogoPreview(finalLogoUrl);

            setIsEditing(false);
            showNotification('✅ Información actualizada correctamente');
        } catch (error) {
            console.error("Error actualizando perfil:", error);
            showNotification('❌ Hubo un error al guardar');
        } finally {
            setIsSaving(false);
        }
    };

    const handleCancelEdit = () => {
        if (sponsor) {
            setEditForm({
                description: sponsor.description || '',
                website: sponsor.website || '',
                accepts_international_startups: sponsor.accepts_international_startups ?? true
            });
            setLogoPreview(sponsor.logo);
            setEditedLogo(null);
        }
        setIsEditing(false);
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7400b8]"></div>
            </div>
        );
    }

    if (!sponsor) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center flex-col gap-4">
                <h2 className="text-2xl font-bold text-slate-800">Patrocinador no encontrado</h2>
                <button onClick={() => navigate(-1)} className="text-[#5390d9] hover:underline font-bold">Volver atrás</button>
            </div>
        );
    }

    // Resolviendo la URL final para renderizar el Logo (igual que en ProfilePage)
    const fullLogoUrl = (logoPreview && logoPreview.startsWith('/'))
        ? `${API_URL}${logoPreview}`
        : logoPreview;

    // Asegurar formato de enlace externo correcto
    const formattedWebsite = sponsor.website 
        ? (sponsor.website.startsWith('http') ? sponsor.website : `https://${sponsor.website}`) 
        : '#';

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-20 relative overflow-hidden">
            {/* Fondos decorativos */}
            <div className="absolute top-0 right-0 w-150 h-150 bg-[#72efdd] opacity-10 rounded-full blur-3xl pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 w-125 h-125 bg-[#5390d9] opacity-10 rounded-full blur-3xl pointer-events-none"></div>

            <Navbar />

            {/* Toast Notification */}
            {showToast && (
                <div className="fixed top-24 right-6 z-50 animate-slide-in-right">
                    <div className="bg-[#0f172a] text-white px-6 py-3 rounded-xl shadow-lg shadow-[#0f172a]/30 flex items-center gap-3 border border-white/10">
                        <span className="text-lg">{toastMessage.split(' ')[0]}</span>
                        <span className="font-medium text-sm">{toastMessage.slice(2)}</span>
                    </div>
                </div>
            )}

            <div className="max-w-7xl mx-auto px-6 pt-28 relative z-10">

                {/* --- CONTROLES SUPERIORES (TOGGLE DUEÑO/PÚBLICO) --- */}
                <div className="mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <button
                        onClick={() => navigate(-1)}
                        className="inline-flex items-center text-slate-500 hover:text-[#7400b8] transition-colors font-semibold bg-transparent border-none cursor-pointer"
                    >
                        <svg className="w-5 h-5 mr-2 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        Volver
                    </button>

                    {isOwner && (
                        <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-xl border border-slate-200 shadow-sm">
                            <span className="text-sm font-semibold text-slate-600 hidden sm:block">Estás viendo como:</span>
                            <div className="flex bg-slate-100 p-1 rounded-lg">
                                <button
                                    onClick={() => {
                                        setViewMode('private');
                                        showNotification('🔒 Cambiaste a Vista Privada');
                                    }}
                                    className={`px-4 py-1.5 text-sm font-bold rounded-md transition-all flex items-center gap-2 ${viewMode === 'private' ? 'bg-white text-[#7400b8] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                    Dueño
                                </button>
                                <button
                                    onClick={() => {
                                        setViewMode('public');
                                        showNotification('👁️ Cambiaste a Vista Pública');
                                    }}
                                    className={`px-4 py-1.5 text-sm font-bold rounded-md transition-all flex items-center gap-2 ${viewMode === 'public' ? 'bg-white text-[#5390d9] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                    </svg>
                                    Público
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* --- HEADER PATROCINADOR --- */}
                <div className="bg-white rounded-3xl p-8 md:p-10 shadow-sm mb-10 border border-slate-200 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-[#7400b8]/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

                    <div className="flex flex-col md:flex-row justify-between items-start gap-8 relative z-10">
                        <div className="flex flex-col md:flex-row items-start md:items-center gap-6 w-full">

                            {/* LOGO */}
                            <div className="relative group shrink-0">
                                <div className="w-32 h-32 rounded-2xl bg-linear-to-br from-[#7400b8]/5 to-[#5390d9]/5 border border-slate-200 flex items-center justify-center overflow-hidden shadow-sm">
                                    {fullLogoUrl ? (
                                        <img src={fullLogoUrl} alt="Logo" className="w-full h-full object-contain" />
                                    ) : (
                                        <span className="text-4xl text-slate-300 font-bold">{sponsor.company_name.substring(0, 2).toUpperCase()}</span>
                                    )}
                                </div>
                                {isEditing && (
                                    <label className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center text-white cursor-pointer opacity-100 transition-opacity rounded-2xl">
                                        <svg className="w-6 h-6 mb-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                        <span className="text-xs font-bold">Subir Logo</span>
                                        <input type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
                                    </label>
                                )}
                            </div>

                            {/* INFO PRINCIPAL */}
                            <div className="flex-1">
                                <div className="flex flex-wrap items-center gap-3 mb-2">
                                    <span className="px-3 py-1 bg-[#5390d9]/10 text-[#5390d9] rounded-lg text-xs font-bold tracking-wider uppercase border border-[#5390d9]/20">
                                        Patrocinador Oficial
                                    </span>
                                    {sponsor.accepts_international_startups && !isEditing && (
                                        <span className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
                                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                                            Acepta Startups Internacionales
                                        </span>
                                    )}
                                </div>
                                <h1 className="text-3xl md:text-4xl font-bold text-[#0f172a] mb-2">{sponsor.company_name}</h1>
                                {!isEditing && sponsor.website && (
                                    <a href={formattedWebsite} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-[#5390d9] hover:text-[#7400b8] hover:underline transition-colors">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                                        Visitar Sitio Web
                                    </a>
                                )}
                            </div>
                        </div>

                        {/* BOTÓN DE EDITAR (Solo Dueño en modo Privado) */}
                        {viewMode === 'private' && !isEditing && (
                            <button
                                onClick={() => setIsEditing(true)}
                                className="bg-white border border-slate-200 text-[#7400b8] hover:bg-[#7400b8]/5 px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 transition-colors shadow-sm shrink-0"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                Editar Perfil
                            </button>
                        )}
                    </div>
                </div>

                {/* --- VISTA PRIVADA (DUEÑO) --- */}
                {viewMode === 'private' ? (
                    <div className="animate-fade-in">
                        {/* FORMULARIO DE EDICIÓN */}
                        {isEditing && (
                            <div className="bg-white rounded-3xl p-8 border border-[#7400b8]/20 shadow-lg shadow-[#7400b8]/5 mb-10 relative">
                                <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-[#7400b8] to-[#5390d9] rounded-t-3xl" />
                                <h3 className="text-lg font-bold text-[#0f172a] mb-6 flex items-center gap-2">
                                    <svg className="w-5 h-5 text-[#7400b8]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                    Editando Información Pública
                                </h3>

                                <div className="space-y-6">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Acerca de la Organización</label>
                                        <textarea
                                            value={editForm.description}
                                            onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                            className="w-full min-h-30 bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm font-medium text-slate-700 focus:outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/10 resize-y"
                                            placeholder="Describe el objetivo y visión de la organización..."
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div>
                                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Sitio Web Oficial</label>
                                            <input
                                                type="url"
                                                value={editForm.website}
                                                onChange={(e) => setEditForm({ ...editForm, website: e.target.value })}
                                                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-sm font-medium text-slate-700 focus:outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/10"
                                                placeholder="https://"
                                            />
                                        </div>
                                        <div className="flex items-center pt-6">
                                            <label className="flex items-center gap-3 cursor-pointer group bg-slate-50 border border-slate-200 px-4 py-3 rounded-xl w-full hover:bg-slate-100 transition-colors">
                                                <div className={`w-11 h-6 rounded-full transition-all relative shrink-0 ${editForm.accepts_international_startups ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                                                    <div className={`absolute top-0.5 left-0.5 bg-white w-5 h-5 rounded-full transition-transform shadow-sm ${editForm.accepts_international_startups ? 'translate-x-5' : ''}`}></div>
                                                </div>
                                                <input
                                                    type="checkbox"
                                                    checked={editForm.accepts_international_startups}
                                                    onChange={(e) => setEditForm({ ...editForm, accepts_international_startups: e.target.checked })}
                                                    className="hidden"
                                                />
                                                <div>
                                                    <span className="block text-sm font-bold text-slate-700">Acepta Startups Internacionales</span>
                                                    <span className="block text-[10px] text-slate-500 mt-0.5">Actívalo si abres convocatorias a nivel internacional.</span>
                                                </div>
                                            </label>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex justify-end gap-3 pt-6 mt-6 border-t border-slate-100">
                                    <button onClick={handleCancelEdit} disabled={isSaving} className="px-5 py-2.5 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50">
                                        Cancelar
                                    </button>
                                    <button onClick={handleSaveChanges} disabled={isSaving} className="bg-linear-to-r from-[#7400b8] to-[#5390d9] text-white px-6 py-2.5 rounded-xl text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-70">
                                        {isSaving ? (
                                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                        ) : (
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                        )}
                                        Guardar Cambios
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* TABS DUEÑO */}
                        <div className="flex gap-2 bg-white p-1.5 rounded-2xl w-fit mb-8 border border-slate-200 shadow-sm overflow-x-auto">
                            
                            <button
                                onClick={() => setOwnerTab('convocatorias')}
                                className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${ownerTab === 'convocatorias' ? 'bg-[#0f172a] text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
                                    }`}
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                                Gestionar Convocatorias
                            </button>
                            {/*
                            <button
                                onClick={() => setOwnerTab('dashboard')}
                                className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${ownerTab === 'dashboard' ? 'bg-[#0f172a] text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
                                    }`}
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
                                </svg>
                                Panel de Control
                            </button>
                            */}
                        </div>

                        {/* CONTENIDO DUEÑO */}
                        <div className="min-h-125">
                            {ownerTab === 'convocatorias' && (
                                <SponsorCallsManager 
                                    isOwner={isOwner}
                                    companyId={sponsor.company_id}
                                    convocations={sponsorConvocations}
                                    onRefresh={loadSponsorData}
                                />
                            )}
                            {/*{ownerTab === 'dashboard' && (
                                <SponsorDashboard
                                    yearlyCallsData={[]}
                                    statusDistributionData={[]}
                                    accountRoleDistributionData={[]}
                                    linkedAccountsPreview={[]}
                                    metrics={{}}
                                /> 
                            )}*/}
                        </div>
                    </div>
                ) : (
                    /* --- VISTA PÚBLICA (APILADA) --- */
                    <div className="animate-fade-in space-y-8 pb-10">
                        {/* SECCIÓN 1: PERFIL INSTITUCIONAL */}
                        <div className="bg-white border border-slate-200 rounded-3xl p-8 md:p-10 shadow-sm">
                            <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2 border-b border-slate-100 pb-4">
                                <svg className="w-6 h-6 text-[#5390d9]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                                Acerca de nosotros
                            </h3>
                            <p className="text-slate-600 leading-relaxed whitespace-pre-wrap text-lg">
                                {sponsor.description || 'Esta organización aún no ha publicado información sobre sus objetivos institucionales.'}
                            </p>
                        </div>

                        {/* SECCIÓN 2: CONVOCATORIAS PÚBLICAS */}
                        <div className="bg-white border border-slate-200 rounded-3xl p-8 md:p-10 shadow-sm text-center py-20">
                            <div className="text-6xl mb-6 opacity-50">📢</div>
                            <h2 className="text-2xl font-bold text-slate-800 mb-2">Convocatorias de {sponsor.company_name}</h2>
                            <p className="text-slate-500 max-w-lg mx-auto">
                                Próximamente podrás ver, filtrar y postular a todas las convocatorias y fondos disponibles publicados por esta institución directamente desde este portal.
                            </p>
                        </div>
                    </div>
                )}

            </div>

            <style>{`
                @keyframes slide-in-right {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
                .animate-slide-in-right { animation: slide-in-right 0.3s ease-out forwards; }
                
                @keyframes fade-in {
                    from { opacity: 0; transform: translateY(15px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in { animation: fade-in 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
            `}</style>
        </div>
    );
};