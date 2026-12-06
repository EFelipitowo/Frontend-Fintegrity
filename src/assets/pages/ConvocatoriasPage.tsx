import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../../components/NavBar';
import { ConvocatoriaSidebar } from '../../components/Convocatoria/ConvocatoriaSidebar';
import { ConvocatoriaDetail } from '../../components/Convocatoria/ConvocatoriaDetail';
import { CompanyModal } from '../../components/Company/CompanyModal';
import type { Convocatoria } from '../../types/convocatoria';
import type { Company } from '../../types/company';
import { apiService } from '../../services/api';
import { useAuth } from '../../context/useAuth';

interface ApiConvocation {
    convocationId?: string;
    convocation_id?: string;
    id?: string;
    convocationName?: string;
    convocation_name?: string;
    name?: string;
    ownerCompanyId?: string;
    sponsor?: string;
    startDate?: string;
    start_date?: string;
    endDate?: string;
    end_date?: string;
    participantsLimit?: number;
    participants_limit?: number;
    convocationStatus?: string;
    status?: string;
    description?: string;
    participantsList?: Company[];
    participants?: unknown[];
    sponsors?: unknown[];
    sponsorCompanies?: unknown[];
    pendingApplications?: number;
    applicantsCount?: number;
    basisUrl?: string;
    [key: string]: unknown;
}

interface ConvocatoriaListItem extends Convocatoria {
    ownerCompanyId?: string;
    basisUrl?: string;
    sponsorNames?: string[];
    applicantsCount: number;
    pendingApplications: number;
    sampleApplicantEmails: string[];
}

const getArrayFromResponse = (payload: unknown): unknown[] => {
    if (Array.isArray(payload)) return payload;
    if (payload && typeof payload === 'object') {
        const wrapper = payload as Record<string, unknown>;
        if (Array.isArray(wrapper.data)) return wrapper.data;
        if (wrapper.data && typeof wrapper.data === 'object') {
            const nested = wrapper.data as Record<string, unknown>;
            if (Array.isArray(nested.data)) return nested.data;
            if (Array.isArray(nested.items)) return nested.items;
        }
        if (Array.isArray(wrapper.items)) return wrapper.items;
    }
    return [];
};

const extractCompanyName = (entry: unknown): string => {
    if (typeof entry === 'string') return entry.trim();
    const item = typeof entry === 'object' && entry !== null ? entry as Record<string, unknown> : {};
    return String(item.companyName ?? item.company_name ?? item.name ?? '').trim();
};

const normalizeParticipants = (payload: unknown): Company[] => {
    const entries = Array.isArray(payload) ? payload : [];
    return entries.map((entry, index) => {
        const item = typeof entry === 'object' && entry !== null ? entry as Record<string, unknown> : {};
        return {
            id: String(item.companyId ?? item.company_id ?? item.id ?? `participant-${index + 1}`),
            name: String(item.companyName ?? item.company_name ?? item.name ?? `Empresa ${index + 1}`),
            sector: String(item.sector ?? item.company_market ?? 'Startup'),
            rating: Number(item.rating ?? 0),
            stage: (item.businessPhase as 'Idea' | 'Crecimiento' | 'Ventas Iniciales' | undefined),
            logoUrl: typeof item.logoUrl === 'string' ? item.logoUrl : null
        };
    });
};

const extractEmailFromEntry = (entry: unknown): string => {
    const item = typeof entry === 'object' && entry !== null ? entry as Record<string, unknown> : {};
    const email = item.email ?? item.contactEmail;
    return typeof email === 'string' ? email : '';
};

const extractSponsorNamesFromConvocation = (convocation: ApiConvocation): string[] => {
    const candidates = [convocation.sponsors, convocation.sponsorCompanies]
        .filter((value): value is unknown[] => Array.isArray(value))
        .flat();

    const namesFromArrays = candidates
        .map(extractCompanyName)
        .filter(Boolean);

    if (namesFromArrays.length > 0) return namesFromArrays;
    if (convocation.sponsor && String(convocation.sponsor).trim()) return [String(convocation.sponsor).trim()];
    return [];
};

export const ConvocatoriasPage = () => {
    useEffect(() => {
        document.title = 'Convocatorias | Cooper Integrator';
    }, []);

    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const requestedSelectedId = searchParams.get('selected') || '';
    const { token, user } = useAuth();

    const [convocatorias, setConvocatorias] = useState<ConvocatoriaListItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedId, setSelectedId] = useState<string>('');
    const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
    const [viewMode, setViewMode] = useState<'public' | 'private'>('public');
    const lastFetchedTokenRef = useRef<string | null>(null);
    const lastFetchedParticipantsIdRef = useRef<string | null>(null);

    useEffect(() => {
        const fetchConvocatorias = async () => {
            if (!token) {
                setIsLoading(false);
                lastFetchedTokenRef.current = null;
                return;
            }

            if (lastFetchedTokenRef.current === token) {
                return;
            }
            lastFetchedTokenRef.current = token;

            try {
                setIsLoading(true);
                setError(null);

                const result = await apiService.getConvocations(1, 50, '', true);
                const responseWrapper = result as Record<string, unknown>;
                const responseBody = responseWrapper.body && typeof responseWrapper.body === 'object'
                    ? responseWrapper.body as Record<string, unknown>
                    : null;

                const backendData = Array.isArray(responseBody?.data)
                    ? responseBody.data
                    : (result.data?.data || result.data || []);

                if (!Array.isArray(backendData)) {
                    throw new Error('Formato de datos invalido');
                }

                const mappedConvocatorias: ConvocatoriaListItem[] = backendData.map((c: ApiConvocation) => {
                    const participantsRaw = Array.isArray(c.participantsList)
                        ? c.participantsList
                        : (Array.isArray(c.participants) ? c.participants : []);
                    const participants = normalizeParticipants(participantsRaw);
                    const statusTag = String(c.convocationStatus ?? c.status ?? '').trim();
                    const sponsorNames = extractSponsorNamesFromConvocation(c);
                    const sampleEmails = participantsRaw
                        .map(extractEmailFromEntry)
                        .filter(Boolean)
                        .slice(0, 2);

                    const resolvedApplicantsCount = Number(c.applicantsCount ?? participants.length ?? 0);
                    const resolvedPendingApplications = Number(c.pendingApplications ?? resolvedApplicantsCount);

                    return {
                        id: String(c.convocationId || c.convocation_id || c.id),
                        name: String(c.convocationName || c.convocation_name || c.name || 'Sin nombre'),
                        sponsor: sponsorNames.length > 0 ? sponsorNames.join(' • ') : String(c.sponsor || 'Patrocinador'),
                        sponsorNames,
                        ownerCompanyId: c.ownerCompanyId ? String(c.ownerCompanyId) : undefined,
                        startDate: String(c.startDate || c.start_date || '').split('T')[0],
                        endDate: String(c.endDate || c.end_date || '').split('T')[0],
                        participantCount: Number(c.participantsLimit || c.participants_limit || 0),
                        tags: statusTag ? [statusTag] : [],
                        info: String(c.description || 'Sin descripcion disponible.'),
                        participatingCompanies: participants,
                        basisUrl: c.basisUrl,
                        applicantsCount: resolvedApplicantsCount,
                        pendingApplications: resolvedPendingApplications,
                        sampleApplicantEmails: sampleEmails
                    };
                });

                const needsSponsorFallback = mappedConvocatorias.some(
                    (item) => !item.sponsorNames || item.sponsorNames.length === 0
                );

                const sourceWithSponsorFallback = needsSponsorFallback
                    ? await Promise.all(
                        mappedConvocatorias.map(async (item) => {
                            if (item.sponsorNames && item.sponsorNames.length > 0) {
                                return item;
                            }

                            try {
                                const [sponsorsResponse, ownersResponse] = await Promise.all([
                                    apiService.getConvocationCompanies(item.id, 'SPONSOR'),
                                    apiService.getConvocationCompanies(item.id, 'OWNER')
                                ]);

                                const sponsorNames = getArrayFromResponse(sponsorsResponse)
                                    .map(extractCompanyName)
                                    .filter(Boolean);

                                const ownerFallback = extractCompanyName(getArrayFromResponse(ownersResponse)[0]);
                                const resolvedNames = sponsorNames.length > 0
                                    ? sponsorNames
                                    : (ownerFallback ? [ownerFallback] : []);

                                return {
                                    ...item,
                                    sponsorNames: resolvedNames,
                                    sponsor: resolvedNames.length > 0 ? resolvedNames.join(' • ') : item.sponsor
                                };
                            } catch {
                                return item;
                            }
                        })
                    )
                    : mappedConvocatorias;

                setConvocatorias(sourceWithSponsorFallback);
                if (sourceWithSponsorFallback.length > 0) {
                    const preferredSelection = requestedSelectedId && sourceWithSponsorFallback.some((item) => item.id === requestedSelectedId)
                        ? requestedSelectedId
                        : sourceWithSponsorFallback[0].id;
                    setSelectedId(preferredSelection);
                } else {
                    setSelectedId('');
                }
            } catch {
                setError('No fue posible cargar convocatorias por ahora. Revisa nuevamente mas tarde.');
                setConvocatorias([]);
                setSelectedId('');
            } finally {
                setIsLoading(false);
            }
        };

        fetchConvocatorias();
    }, [requestedSelectedId, token]);

    useEffect(() => {
        if (!selectedId || !token) return;
        if (lastFetchedParticipantsIdRef.current === selectedId) return;
        lastFetchedParticipantsIdRef.current = selectedId;

        const fetchParticipants = async () => {
            try {
                const result = await apiService.getConvocationParticipants(selectedId);
                const entries = getArrayFromResponse(result?.data ?? result);
                const participants = normalizeParticipants(entries);
                if (participants.length === 0) return;

                setConvocatorias(prev =>
                    prev.map(c =>
                        c.id === selectedId
                            ? { ...c, participatingCompanies: participants }
                            : c
                    )
                );
            } catch {
                // Si falla la carga de participantes, simplemente se muestra vacío
            }
        };

        fetchParticipants();
    }, [selectedId, token]);

    const visibleConvocatorias = useMemo(() => convocatorias, [convocatorias]);

    const selectedConvocatoria = useMemo(
        () => visibleConvocatorias.find((c) => c.id === selectedId),
        [selectedId, visibleConvocatorias]
    );

    const canSeePrivate = useMemo(() => {
        if (!user || !selectedConvocatoria) return false;
        if (user.platformRole === 'SuperAdmin') return true;
        if (selectedConvocatoria.ownerCompanyId && user.accountId === selectedConvocatoria.ownerCompanyId) return true;
        return false;
    }, [selectedConvocatoria, user]);

    useEffect(() => {
        if (viewMode === 'private' && !canSeePrivate) {
            setViewMode('public');
        }
    }, [canSeePrivate, viewMode]);

    return (
        <div className="h-screen bg-slate-50 font-sans text-slate-900 flex flex-col overflow-hidden">
            <Navbar />

            <div className="flex-1 flex overflow-hidden pt-16">
                {isLoading ? (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7400b8] mb-4"></div>
                        <p className="text-slate-500 font-medium">Cargando convocatorias...</p>
                    </div>
                ) : error ? (
                    <div className="w-full h-full flex items-center justify-center bg-slate-50 p-6">
                        <div className="relative w-full max-w-xl rounded-3xl border border-rose-100 bg-white px-8 py-10 text-center shadow-xl shadow-rose-100/40 overflow-hidden">
                            <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-rose-200/30 blur-2xl"></div>
                            <div className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-amber-200/30 blur-2xl"></div>

                            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-2xl">⚠️</div>
                            <h2 className="text-2xl font-extrabold tracking-tight text-slate-800">No pudimos cargar las convocatorias</h2>
                            <p className="mt-3 text-slate-600">{error}</p>

                            <div className="mt-7 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
                                <button
                                    onClick={() => window.location.reload()}
                                    className="w-full sm:w-auto rounded-xl bg-linear-to-r from-[#7400b8] to-[#5390d9] px-6 py-2.5 font-semibold text-white shadow-md hover:shadow-lg hover:scale-[1.02] transition-all"
                                >
                                    Reintentar
                                </button>
                                <button
                                    onClick={() => setError(null)}
                                    className="w-full sm:w-auto rounded-xl border border-slate-200 bg-white px-6 py-2.5 font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                                >
                                    Cerrar mensaje
                                </button>
                            </div>
                        </div>
                    </div>
                ) : visibleConvocatorias.length === 0 ? (
                    <div className="w-full h-full flex items-center justify-center bg-slate-50 p-6">
                        <div className="relative w-full max-w-2xl rounded-3xl border border-slate-200 bg-white px-8 py-12 text-center shadow-xl shadow-slate-200/60 overflow-hidden">
                            <div className="pointer-events-none absolute -top-14 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-cyan-200/25 blur-3xl"></div>
                            <div className="pointer-events-none absolute -bottom-10 right-8 h-28 w-28 rounded-full bg-violet-200/20 blur-2xl"></div>

                            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-3xl">📭</div>
                            <h2 className="text-3xl font-extrabold tracking-tight text-slate-800">Aun no hay convocatorias</h2>
                            <p className="mx-auto mt-3 max-w-lg text-slate-500">Vuelve a revisar mas tarde para ver nuevas convocatorias publicadas por los patrocinadores.</p>

                        </div>
                    </div>
                ) : (
                    <>
                        <ConvocatoriaSidebar
                            convocatorias={visibleConvocatorias}
                            selectedId={selectedId}
                            onSelect={setSelectedId}
                        />

                        <main className="flex-1 bg-slate-50 overflow-y-auto p-8 md:p-10 relative">
                            <div className="absolute top-0 right-0 w-125 h-125 bg-cyan-400 opacity-5 rounded-full blur-3xl pointer-events-none -translate-y-1/2 translate-x-1/3"></div>

                            {selectedConvocatoria ? (
                                <>
                                    <ConvocatoriaDetail
                                        convocatoria={selectedConvocatoria}
                                        onOpenCompany={setSelectedCompany}
                                        onViewDetails={() =>
                                            navigate(`/convocatoria/${selectedConvocatoria.id}?view=${viewMode === 'private' && canSeePrivate ? 'private' : 'public'}`)
                                        }
                                    />
                                </>
                            ) : (
                                <div className="flex h-full items-center justify-center">
                                    <p className="text-slate-400 font-medium">Selecciona una convocatoria del menu para ver sus detalles.</p>
                                </div>
                            )}
                        </main>
                    </>
                )}
            </div>

            <CompanyModal
                company={selectedCompany}
                onClose={() => setSelectedCompany(null)}
            />
        </div>
    );
};
