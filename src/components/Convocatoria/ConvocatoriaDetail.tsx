import React, { useCallback, useEffect, useState } from 'react';
import { animate, stagger } from 'animejs';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Convocatoria } from '../../types/convocatoria';
import { CompanyCard } from '../Company/CompanyCard';
import type { Company } from '../../types/company';
import { apiService } from '../../services/api';
import { useAuth } from '../../context/useAuth';

interface ConvocatoriaApplyData extends Convocatoria {
    applicationFormTemplateId?: string;
    basisUrl?: string;
    ownerCompanyId?: string;
}

interface LinkedApplicationFormResponse {
    formTemplateId?: string;
    data?: {
        formTemplateId?: string;
        formTemplate?: { id?: string; form_template_id?: string };
    };
    formTemplate?: { id?: string; form_template_id?: string };
}

interface Props {
    convocatoria: ConvocatoriaApplyData | undefined;
    onOpenCompany: (company: Company) => void;
    onViewDetails?: () => void;
}

const formatDateToLocal = (dateString: string) => {
    if (!dateString) return '';
    const [year, month, day] = dateString.split('-');
    return `${day}-${month}-${year}`;
};

export const ConvocatoriaDetail: React.FC<Props> = ({ convocatoria, onOpenCompany, onViewDetails }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, token } = useAuth();
    const [isOpeningApplicationForm, setIsOpeningApplicationForm] = useState(false);
    const [applicationFormTemplateId, setApplicationFormTemplateId] = useState('');
    const [isCheckingApplicationForm, setIsCheckingApplicationForm] = useState(false);
    const [isOpeningBases, setIsOpeningBases] = useState(false);
    const [hasBasesAvailable, setHasBasesAvailable] = useState(false);
    const [isCheckingBasesAvailability, setIsCheckingBasesAvailability] = useState(false);
    const [basesError, setBasesError] = useState<string | null>(null);
    const [canSeeDetails, setCanSeeDetails] = useState(false);

    const resolveBestBasesFile = useCallback((files: Array<{ convocationId: string | null; fileType: string; fileName: string; fileId: string }>, convocationId: string) => {
        const convocationFiles = files.filter((file) => String(file.convocationId || '') === convocationId);

        return convocationFiles.find((file) => file.fileType.toLowerCase().includes('pdf'))
            || convocationFiles.find((file) => file.fileName.toLowerCase().endsWith('.pdf'))
            || convocationFiles[0]
            || files.find((file) => file.fileType.toLowerCase().includes('pdf'))
            || files.find((file) => file.fileName.toLowerCase().endsWith('.pdf'))
            || files[0];
    }, []);

    const getArrayFromResponse = useCallback((payload: unknown): unknown[] => {
        if (Array.isArray(payload)) return payload;
        if (payload && typeof payload === 'object') {
            const wrapper = payload as Record<string, unknown>;
            if (Array.isArray(wrapper.data)) return wrapper.data;
            if (wrapper.data && typeof wrapper.data === 'object') {
                const nestedData = wrapper.data as Record<string, unknown>;
                if (Array.isArray(nestedData.data)) return nestedData.data;
                if (Array.isArray(nestedData.items)) return nestedData.items;
            }
            if (Array.isArray(wrapper.items)) return wrapper.items;
            if (wrapper.body && typeof wrapper.body === 'object') {
                const nestedBody = wrapper.body as Record<string, unknown>;
                if (Array.isArray(nestedBody.data)) return nestedBody.data;
                if (Array.isArray(nestedBody.items)) return nestedBody.items;
            }
        }
        return [];
    }, []);

    const getFormTemplateIdFromResponse = useCallback((response: unknown): string => {
        const parsed = response as LinkedApplicationFormResponse;

        return String(
            parsed?.formTemplateId
            ?? parsed?.data?.formTemplateId
            ?? parsed?.formTemplate?.id
            ?? parsed?.formTemplate?.form_template_id
            ?? parsed?.data?.formTemplate?.id
            ?? parsed?.data?.formTemplate?.form_template_id
            ?? ''
        );
    }, []);

    useEffect(() => {
        if (!convocatoria?.id) {
            setApplicationFormTemplateId('');
            setIsCheckingApplicationForm(false);
            return;
        }

        const directTemplateId = String(convocatoria.applicationFormTemplateId || '').trim();
        if (directTemplateId) {
            setApplicationFormTemplateId(directTemplateId);
            setIsCheckingApplicationForm(false);
            return;
        }

        let cancelled = false;

        const fetchLinkedForm = async () => {
            try {
                setIsCheckingApplicationForm(true);
                const linkedResponse = await apiService.getConvocationApplicationForm(convocatoria.id);
                const templateId = getFormTemplateIdFromResponse(linkedResponse).trim();
                if (!cancelled) {
                    setApplicationFormTemplateId(templateId);
                }
            } catch {
                if (!cancelled) {
                    setApplicationFormTemplateId('');
                }
            } finally {
                if (!cancelled) {
                    setIsCheckingApplicationForm(false);
                }
            }
        };

        void fetchLinkedForm();

        return () => {
            cancelled = true;
        };
    }, [convocatoria?.applicationFormTemplateId, convocatoria?.id, getFormTemplateIdFromResponse]);

    useEffect(() => {
        if (!convocatoria?.id) {
            setHasBasesAvailable(false);
            setIsCheckingBasesAvailability(false);
            return;
        }

        const basisUrl = (convocatoria.basisUrl || '').trim();
        if (basisUrl) {
            setHasBasesAvailable(true);
            setIsCheckingBasesAvailability(false);
            return;
        }

        if (!convocatoria.ownerCompanyId) {
            setHasBasesAvailable(false);
            setIsCheckingBasesAvailability(false);
            return;
        }

        let cancelled = false;

        const checkBasesAvailability = async () => {
            try {
                setIsCheckingBasesAvailability(true);
                const metadata = await apiService.getFilesMetadata(convocatoria.ownerCompanyId || '', 'convocation-bases');
                const allFiles = metadata?.files || [];
                const bestFile = resolveBestBasesFile(allFiles, convocatoria.id);
                if (!cancelled) {
                    setHasBasesAvailable(Boolean(bestFile));
                }
            } catch {
                if (!cancelled) {
                    setHasBasesAvailable(false);
                }
            } finally {
                if (!cancelled) {
                    setIsCheckingBasesAvailability(false);
                }
            }
        };

        void checkBasesAvailability();

        return () => {
            cancelled = true;
        };
    }, [convocatoria?.basisUrl, convocatoria?.id, convocatoria?.ownerCompanyId, resolveBestBasesFile]);

    const handleOpenApplicationForm = useCallback(async () => {
        if (!convocatoria?.id) return;

        try {
            setIsOpeningApplicationForm(true);

            let templateId = applicationFormTemplateId || convocatoria.applicationFormTemplateId || '';
            if (!templateId) {
                try {
                    const linkedResponse = await apiService.getConvocationApplicationForm(convocatoria.id);
                    templateId = getFormTemplateIdFromResponse(linkedResponse);
                    setApplicationFormTemplateId(templateId);
                } catch {
                    templateId = '';
                }
            }

            if (!templateId) return;

            const returnTo = `${location.pathname}${location.search}`;
            const params = new URLSearchParams({
                convocationId: convocatoria.id,
                formTemplateId: templateId,
                returnTo
            });

            navigate(`/form/${templateId}?${params.toString()}`);
        } finally {
            setIsOpeningApplicationForm(false);
        }
    }, [applicationFormTemplateId, convocatoria, getFormTemplateIdFromResponse, location.pathname, location.search, navigate]);

    const downloadBasesFile = useCallback(async (fileId: string, preferredFileName?: string) => {
        const fallbackFileName = preferredFileName && preferredFileName.trim() !== ''
            ? preferredFileName.trim()
            : 'bases-convocatoria.pdf';

        await apiService.downloadFileById(fileId, fallbackFileName);
    }, []);

    const handleOpenBases = useCallback(async () => {
        if (!convocatoria) return;

        try {
            setIsOpeningBases(true);
            setBasesError(null);

            const basisUrl = (convocatoria.basisUrl || '').trim();
            const preferredName = `bases-${(convocatoria.name || convocatoria.id || 'convocatoria').trim()}.pdf`;
            if (basisUrl) {
                const fileDownloadMatch = basisUrl.match(/\/files\/([^/]+)\/download/i);
                if (fileDownloadMatch?.[1]) {
                    const fileIdFromBasisUrl = decodeURIComponent(fileDownloadMatch[1]);
                    await downloadBasesFile(fileIdFromBasisUrl, preferredName);
                    return;
                }

                window.open(basisUrl, '_blank', 'noopener,noreferrer');
                return;
            }

            if (!convocatoria.ownerCompanyId) {
                setBasesError('Esta convocatoria no tiene bases públicas disponibles por ahora.');
                return;
            }

            const metadata = await apiService.getFilesMetadata(convocatoria.ownerCompanyId, 'convocation-bases');
            const allFiles = metadata?.files || [];
            const bestFile = resolveBestBasesFile(allFiles, convocatoria.id);

            if (!bestFile) {
                setBasesError('No hay bases cargadas todavía para esta convocatoria.');
                return;
            }

            await downloadBasesFile(bestFile.fileId, preferredName || bestFile.fileName);
        } catch {
            setBasesError('No se pudieron abrir las bases de la convocatoria.');
        } finally {
            setIsOpeningBases(false);
        }
    }, [convocatoria, downloadBasesFile, resolveBestBasesFile]);

    useEffect(() => {
        if (!convocatoria?.id || !user || !token) {
            setCanSeeDetails(false);
            return;
        }

        if (user.platformRole === 'SuperAdmin') {
            setCanSeeDetails(true);
            return;
        }

        let cancelled = false;

        const checkPermission = async () => {
            try {
                const [accountCompaniesResponse, sponsorCompaniesResponse] = await Promise.all([
                    apiService.getAccountCompanies(),
                    apiService.getConvocationCompanies(convocatoria.id, 'SPONSOR')
                ]);

                const accountCompanyIds = new Set(
                    getArrayFromResponse(accountCompaniesResponse)
                        .map((entry) => {
                            const item = typeof entry === 'object' && entry !== null ? entry as Record<string, unknown> : {};
                            return String(item.company_id ?? item.companyId ?? item.id ?? '').trim();
                        })
                        .filter(Boolean)
                );

                const sponsorCompanyIds = new Set(
                    getArrayFromResponse(sponsorCompaniesResponse)
                        .map((entry) => {
                            const item = typeof entry === 'object' && entry !== null ? entry as Record<string, unknown> : {};
                            return String(item.company_id ?? item.companyId ?? item.id ?? '').trim();
                        })
                        .filter(Boolean)
                );

                const hasSponsorMembership = Array.from(accountCompanyIds).some((companyId) => sponsorCompanyIds.has(companyId));
                if (!cancelled) setCanSeeDetails(hasSponsorMembership);
            } catch {
                if (!cancelled) setCanSeeDetails(false);
            }
        };

        void checkPermission();

        return () => {
            cancelled = true;
        };
    }, [convocatoria?.id, getArrayFromResponse, token, user]);

    useEffect(() => {
        if (convocatoria) {
            // Guardamos las instancias de la animación
            const headerAnim = animate('.animate-detail-header', {
                opacity: [0, 1],
                translateY: [30, 0],
                easing: 'easeOutExpo',
                duration: 800
            });

            const sectionAnim = animate('.animate-detail-section', {
                opacity: [0, 1],
                translateY: [30, 0],
                delay: stagger(150),
                easing: 'easeOutExpo',
                duration: 800
            });

            const cardAnim = animate('.animate-companies-card', {
                opacity: [0, 1],
                scale: [0.95, 1],
                delay: stagger(100, { start: 400 }),
                easing: 'easeOutExpo',
                duration: 600
            });

            // Función de limpieza: Se ejecuta al desmontar para evitar que la animación parpadee o corra doble en React 18
            return () => {
                if (headerAnim && typeof headerAnim.pause === 'function') headerAnim.pause();
                if (sectionAnim && typeof sectionAnim.pause === 'function') sectionAnim.pause();
                if (cardAnim && typeof cardAnim.pause === 'function') cardAnim.pause();
            };
        }
    }, [convocatoria]);

    if (!convocatoria) {
        return (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 animate-detail-header opacity-0">
                <div className="relative">
                    <div className="absolute inset-0 bg-linear-to-br from-[#7400b8]/10 to-[#72efdd]/10 blur-3xl rounded-full" />
                    <svg className="w-24 h-24 mb-6 text-slate-300 relative z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                </div>
                <p className="text-2xl font-bold text-slate-600 mb-2">Selecciona una convocatoria</p>
                <p className="text-sm text-slate-400">Los detalles y empresas aparecerán aquí.</p>
            </div>
        );
    }

    return (
        // El atributo KEY obliga a React a destruir y crear el DOM desde cero cuando cambias de convocatoria
        <div className="max-w-5xl mx-auto">
            
            {/* HEADER */}
            <div className="animate-detail-header opacity-0 mb-10">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 mb-6">
                    <div className="flex-1 min-w-0">
                        <h1 className="text-4xl md:text-5xl font-bold bg-linear-to-r from-[#7400b8] via-[#5390d9] to-[#72efdd] bg-clip-text text-transparent tracking-tight mb-3 wrap-break-word hyphens-auto pb-2 leading-snug">
                            {convocatoria.name}
                        </h1>
                        <div className="flex items-center gap-3 mb-4">
                            <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-full border border-[#7400b8]/20 shadow-sm">
                                <div className="w-2 h-2 rounded-full bg-[#72efdd] animate-pulse" />
                                <span className="text-sm font-bold text-[#7400b8]">{convocatoria.sponsor}</span>
                            </div>
                            <span className="text-sm text-slate-500 font-medium">
                                {convocatoria.participantCount} participantes
                            </span>
                        </div>
                        {convocatoria.tags && (
                            <div className="flex flex-wrap gap-2">
                                {convocatoria.tags.map((tag, i) => (
                                    <span key={i} className="px-3 py-1 bg-linear-to-r from-[#7400b8]/10 to-[#5390d9]/10 text-[#7400b8] rounded-full text-xs font-bold uppercase tracking-wider border border-[#7400b8]/20">
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Botones de Acción */}
                    <div className="shrink-0">
                        <div className="flex flex-col sm:flex-row gap-3">
                            {canSeeDetails && onViewDetails && (
                                <button
                                    onClick={onViewDetails}
                                    className=" bg-emerald-500 shadow-emerald-500/30 shadow-lg hover:bg-emerald-600  transition-all  text-[#ffffff] px-6 py-3 rounded-xl font-bold"
                                >
                                    Ver Detalles
                                </button>
                            )}
                            {!isCheckingBasesAvailability && hasBasesAvailable && (
                                <button
                                    onClick={() => void handleOpenBases()}
                                    disabled={isOpeningBases}
                                    className="border-2 border-[#7400b8]/30 text-[#7400b8] px-6 py-3 rounded-xl font-bold hover:bg-[#7400b8]/5 hover:border-[#7400b8] transition-all"
                                >
                                    {isOpeningBases ? 'Abriendo bases...' : 'Ver Bases'}
                                </button>
                            )}
                            {!isCheckingBasesAvailability && !hasBasesAvailable && (
                                <span className="inline-flex items-center px-4 py-3 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 font-semibold text-sm">
                                    Bases no disponibles
                                </span>
                            )}
                            {!isCheckingApplicationForm && applicationFormTemplateId && (
                                <button
                                    onClick={() => void handleOpenApplicationForm()}
                                    disabled={isOpeningApplicationForm}
                                    className="bg-linear-to-r from-[#2289ff] to-[#540383] text-white px-8 py-3 rounded-xl font-bold hover:shadow-lg hover:shadow-[#72efdd]/40 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                                >
                                    {isOpeningApplicationForm ? 'Abriendo...' : 'Postular ahora'}
                                </button>
                            )}
                            {!isCheckingApplicationForm && !applicationFormTemplateId && (
                                <span className="inline-flex items-center px-4 py-3 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 font-semibold text-sm">
                                    Postulación no disponible
                                </span>
                            )}
                        </div>
                        {basesError && (
                            <p className="mt-3 max-w-sm text-sm text-rose-600">{basesError}</p>
                        )}
                    </div>
                </div>
            </div>

            {/* CONTENEDORES */}
            <div className="grid md:grid-cols-3 gap-6 mb-12">
                <div className="animate-detail-section opacity-0 col-span-2 bg-white p-8 rounded-2xl border border-slate-100 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-linear-to-br from-[#72efdd]/10 to-transparent rounded-full blur-2xl" />
                    <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
                        <span className="w-1 h-6 bg-linear-to-b from-[#7400b8] to-[#5390d9] rounded-full" />
                        Acerca de la convocatoria
                    </h2>
                    <p className="text-slate-600 leading-relaxed text-base relative z-10">
                        {convocatoria.info}
                    </p>
                </div>

                <div className="animate-detail-section opacity-0 bg-linear-to-br from-white to-[#72efdd]/5 p-8 rounded-2xl border border-[#72efdd]/20 shadow-sm flex flex-col justify-center">
                    <h3 className="text-sm font-bold text-[#7400b8]/70 uppercase tracking-wider mb-6">Fechas Clave</h3>
                    <div className="space-y-6">
                        <div>
                            <span className="block text-slate-500 text-sm mb-1 font-semibold">Apertura</span>
                            <span className="text-3xl text-[#7400b8] font-bold">{formatDateToLocal(convocatoria.startDate)}</span>
                        </div>
                        <div className="h-px bg-linear-to-r from-transparent via-[#7400b8]/20 to-transparent w-full" />
                        <div>
                            <span className="block text-slate-500 text-sm mb-1 font-semibold">Cierre</span>
                            <span className="text-3xl text-[#7400b8] font-bold">{formatDateToLocal(convocatoria.endDate)}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* EMPRESAS PARTICIPANTES */}
            <div className="animate-detail-section opacity-0">
                <div className="flex items-center justify-between mb-8">
                    <h2 className="text-3xl font-bold text-slate-800">
                        Empresas Postulantes
                    </h2>
                    <span className="bg-linear-to-r from-[#7400b8] to-[#5390d9] text-white px-4 py-2 rounded-full text-sm font-bold shadow-lg shadow-[#7400b8]/30">
                        {convocatoria.participatingCompanies.length} empresas
                    </span>
                </div>

                {convocatoria.participatingCompanies.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {convocatoria.participatingCompanies.map(company => (
                            <CompanyCard
                                key={company.id}
                                company={company}
                                onOpen={onOpenCompany}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-16 bg-white rounded-2xl border border-slate-100">
                        <div className="text-5xl mb-4">🏢</div>
                        <p className="text-slate-600 font-medium">Aún no hay empresas participantes</p>
                        <p className="text-sm text-slate-400 mt-2">Las empresas aparecerán aquí una vez se registren</p>
                    </div>
                )}
            </div>

        </div>
    );
};