import { useState, useMemo, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import Navbar from '../../components/NavBar';
import type { Convocatoria } from '../../types/convocatoria';
import { API_URL, apiService, type ConvocationSubmissionStatus, type UpdateConvocationDTO } from '../../services/api';
import { useAuth } from '../../context/useAuth';

type ApplicationStatus = 'pending' | 'approved' | 'denied';

interface FormAnswerItem {
    question: string;
    answer: string;
}

interface ConvocatoriaApplicant {
    id: string;
    formId: string;
    companyName: string;
    email: string;
    contactName?: string;
    contactPhone?: string;
    submittedAt: string;
    status: ApplicationStatus;
    answers: FormAnswerItem[];
    formDetailsLoaded?: boolean;
}

interface ConvocatoriaProfileData extends Convocatoria {
    ownerCompanyId?: string;
    applicationTemplateCategory?: string;
    applicationFormTemplateId?: string;
    basisUrl?: string;
    applicants: ConvocatoriaApplicant[];
}

interface FormTemplateOption {
    id: string;
    name: string;
    templateCategory: string;
    companyId: string;
}

type BasesInputType = 'url' | 'pdf';

const mockConvocatorias: ConvocatoriaProfileData[] = [
    {
        id: '1',
        name: 'Fondo de Innovación Tecnológica',
        sponsor: 'CORFO',
        ownerCompanyId: '1',
        startDate: '2026-03-01',
        endDate: '2026-06-30',
        participantCount: 45,
        tags: ['Innovación', 'Sustentabilidad', 'Tecnología'],
        info: 'Este fondo busca apoyar a empresas que desarrollen soluciones tecnológicas con un alto impacto ambiental y social.',
        participatingCompanies: [
            {
                id: '31',
                name: 'Kuyen Tech',
                sector: 'Fintech',
                rating: 4.5,
                stage: 'Crecimiento',
                logoUrl: null
            },
            {
                id: '32',
                name: 'Andes Biomat',
                sector: 'Biotech',
                rating: 4.1,
                stage: 'Ventas Iniciales',
                logoUrl: null
            }
        ],
        basisUrl: 'https://example.com/bases-fondo-innovacion.pdf',
        applicants: [
            {
                id: 'app-1',
                formId: 'app-1',
                companyName: 'Kuyen Tech',
                email: 'postulaciones@kuyentech.cl',
                submittedAt: '2026-03-18',
                status: 'pending',
                answers: [
                    { question: 'Problema que resuelve', answer: 'Automatización de riesgo crediticio para pymes.' },
                    { question: 'Monto solicitado', answer: '$28.000.000 CLP' },
                    { question: 'Tracción actual', answer: '1.200 usuarios activos y 17 clientes B2B.' }
                ],
                formDetailsLoaded: true
            },
            {
                id: 'app-2',
                formId: 'app-2',
                companyName: 'Andes Biomat',
                email: 'contacto@andesbiomat.com',
                submittedAt: '2026-03-21',
                status: 'approved',
                answers: [
                    { question: 'Problema que resuelve', answer: 'Sensores para optimización de riego en cultivos intensivos.' },
                    { question: 'Monto solicitado', answer: '$22.500.000 CLP' },
                    { question: 'Tracción actual', answer: 'Pilotos pagados en 3 regiones.' }
                ],
                formDetailsLoaded: true
            }
        ],
        bases: {
            objetivo: "Validación técnica y comercial de soluciones innovadoras.",
            beneficiarios: ["Personas jurídicas en Chile."],
            monto: { maximo: "$30.000.000", cofinanciamiento: "20%", descripcion: "Subsidio no reembolsable." },
            criterios: [{ nombre: "Innovación", porcentaje: 40 }]
        }
    },
];

const getStatusPillStyle = (status: ApplicationStatus) => {
    if (status === 'approved') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'denied') return 'bg-rose-50 text-rose-700 border-rose-200';
    return 'bg-amber-50 text-amber-700 border-amber-200';
};

const getStatusLabel = (status: ApplicationStatus) => {
    if (status === 'approved') return 'Aprobada';
    if (status === 'denied') return 'Denegada';
    return 'Pendiente';
};

const normalizeStatus = (value: unknown): ApplicationStatus => {
    const raw = String(value || '').toUpperCase();
    if (raw.includes('APPLICATION DENIED') || raw.includes('APPLICATION_DENIED')) return 'denied';
    if (raw.includes('APPLICATION ACCEPTED') || raw.includes('APPLICATION_ACCEPTED')) return 'approved';
    if (raw.includes('APPLICATION RECEIVED') || raw.includes('APPLICATION_RECEIVED')) return 'pending';
    if (raw.includes('DENIED') || raw.includes('DENY') || raw.includes('REJECTED')) return 'denied';
    if (raw.includes('ACCEPTED') || raw.includes('APPROVED') || raw.includes('ACCEPT')) return 'approved';
    if (raw.includes('RECEIVED') || raw.includes('SENT') || raw.includes('SUBMITTED') || raw.includes('PENDING')) return 'pending';
    return 'pending';
};

const collectStatusSignals = (value: unknown, depth = 0): string[] => {
    if (value === null || value === undefined || depth > 2) return [];

    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        const text = String(value).trim();
        return text ? [text] : [];
    }

    if (Array.isArray(value)) {
        return value.flatMap((item) => collectStatusSignals(item, depth + 1));
    }

    if (typeof value === 'object') {
        const record = value as Record<string, unknown>;
        const priorityKeys = [
            'status', 'status_code', 'statusCode', 'statusName', 'status_name',
            'decision', 'reviewStatus', 'review_status',
            'applicationStatus', 'application_status',
            'name', 'label', 'value', 'code'
        ];

        const collected: string[] = [];
        for (const key of priorityKeys) {
            if (key in record) {
                collected.push(...collectStatusSignals(record[key], depth + 1));
            }
        }

        for (const nested of Object.values(record)) {
            collected.push(...collectStatusSignals(nested, depth + 1));
        }

        if (collected.length === 0) {
            const fallback = JSON.stringify(record);
            if (fallback) collected.push(fallback);
        }

        return collected;
    }

    return [];
};

const resolveSubmissionStatus = (candidates: unknown[]): ApplicationStatus => {
    const signals = candidates.flatMap((candidate) => collectStatusSignals(candidate));

    for (const signal of signals) {
        const normalized = normalizeStatus(signal);
        if (normalized === 'approved' || normalized === 'denied') return normalized;
    }

    for (const signal of signals) {
        const normalized = normalizeStatus(signal);
        if (normalized === 'pending') return normalized;
    }

    return 'pending';
};

const getArrayFromResponse = (payload: unknown): unknown[] => {
    if (Array.isArray(payload)) return payload;
    if (payload && typeof payload === 'object') {
        const wrapper = payload as Record<string, unknown>;
        if (Array.isArray(wrapper.data)) return wrapper.data;
        if (wrapper.data && typeof wrapper.data === 'object') {
            const nestedData = wrapper.data as Record<string, unknown>;
            if (Array.isArray(nestedData.data)) return nestedData.data;
            if (Array.isArray(nestedData.items)) return nestedData.items;
            if (Array.isArray(nestedData.templates)) return nestedData.templates;
        }
        if (Array.isArray(wrapper.items)) return wrapper.items;
        if (Array.isArray(wrapper.templates)) return wrapper.templates;
        if (wrapper.body && typeof wrapper.body === 'object') {
            const nestedBody = wrapper.body as Record<string, unknown>;
            if (Array.isArray(nestedBody.data)) return nestedBody.data;
            if (Array.isArray(nestedBody.items)) return nestedBody.items;
            if (Array.isArray(nestedBody.templates)) return nestedBody.templates;
        }
    }
    return [];
};

const answerToString = (value: unknown): string => {
    if (Array.isArray(value)) return value.map(answerToString).join(', ');
    if (value === null || value === undefined) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
};

const normalizeAnswersFromUnknown = (value: unknown): FormAnswerItem[] => {
    if (!Array.isArray(value)) return [];

    return value.map((rawItem, index) => {
        const item = typeof rawItem === 'object' && rawItem !== null ? rawItem as Record<string, unknown> : {};
        const question = String(
            item.question
            ?? item.questionLabel
            ?? item.label
            ?? item.title
            ?? item.questionText
            ?? `Pregunta ${index + 1}`
        );
        const answer = answerToString(item.answer ?? item.value ?? item.response ?? item.selectedValue ?? '');
        return { question, answer };
    });
};

const normalizeSubmissions = (payload: unknown): ConvocatoriaApplicant[] => {
    return getArrayFromResponse(payload).map((entry, index) => {
        const item = typeof entry === 'object' && entry !== null ? entry as Record<string, unknown> : {};
        const formId = String(item.form_id ?? item.formId ?? item.id ?? `form-${index + 1}`);
        const company = item.company && typeof item.company === 'object' ? item.company as Record<string, unknown> : {};
        const form = item.form && typeof item.form === 'object' ? item.form as Record<string, unknown> : {};
        const review = item.review && typeof item.review === 'object' ? item.review as Record<string, unknown> : {};
        const resolvedStatus = resolveSubmissionStatus([
            item.form_status_code,
            item.company_convocation_status_code,
            item.reviewStatus,
            item.review_status,
            item.decision,
            item.formDecision,
            item.form_decision,
            item.applicationStatus,
            item.application_status,
            item.statusCode,
            item.status_code,
            review.status,
            review.decision,
            item.status,
            item.formStatus,
            item.companyConvocationStatus,
            item.submissionStatus,
            item.submission_status,
            form.status,
            form.formStatus,
            form.decision
        ]);

        return {
            id: formId,
            formId,
            companyName: String(item.company_name ?? item.companyName ?? company.company_name ?? company.name ?? `Empresa ${index + 1}`),
            email: String(item.contact_email ?? item.contactEmail ?? item.email ?? company.email ?? 'sin-correo@empresa.cl'),
            contactName: String(item.contactName ?? item.contact_name ?? item.contactPerson ?? item.contact_person ?? ''),
            contactPhone: String(item.contactPhone ?? item.contact_phone ?? item.phone ?? item.contactNumber ?? ''),
            submittedAt: String(item.created_at ?? item.submittedAt ?? item.createdAt ?? new Date().toISOString().split('T')[0]),
            status: resolvedStatus,
            answers: normalizeAnswersFromUnknown(item.answers ?? item.answers_review ?? item.answers_ai),
            formDetailsLoaded: Array.isArray(item.answers) || Array.isArray(item.answers_review) || Array.isArray(item.answers_ai)
        };
    });
};

const extractCompanyName = (item: unknown): string => {
    if (typeof item === 'string') return item.trim();
    const company = typeof item === 'object' && item !== null ? item as Record<string, unknown> : {};
    const nestedCompany = company.company && typeof company.company === 'object'
        ? company.company as Record<string, unknown>
        : {};

    return String(
        company.companyName
        ?? company.company_name
        ?? company.name
        ?? company.displayName
        ?? nestedCompany.companyName
        ?? nestedCompany.company_name
        ?? nestedCompany.name
        ?? nestedCompany.displayName
        ?? ''
    ).trim();
};

const extractSponsorNamesFromRawConvocation = (raw: Record<string, unknown>): string[] => {
    const candidates = [
        raw.sponsors,
        raw.sponsorCompanies,
        raw.ownerCompanies,
        raw.owners,
        raw.sponsor
    ]
        .filter((value): value is unknown[] | unknown => value !== undefined && value !== null)
        .flatMap((value) => Array.isArray(value) ? value : [value]);

    const names = candidates
        .map(extractCompanyName)
        .filter(Boolean);

    return Array.from(new Set(names));
};

const mapApiConvocationToProfile = (raw: Record<string, unknown>): ConvocatoriaProfileData => {
    const participantEntries = Array.isArray(raw.participantsList)
        ? raw.participantsList
        : (Array.isArray(raw.participants) ? raw.participants : []);

    const sponsorNames = extractSponsorNamesFromRawConvocation(raw);

    const participatingCompanies = participantEntries.map((entry, index) => {
        const companyLike = typeof entry === 'object' && entry !== null ? entry as Record<string, unknown> : {};
        return {
            id: String(companyLike.companyId || companyLike.company_id || companyLike.id || `company-${index + 1}`),
            name: String(companyLike.companyName || companyLike.company_name || companyLike.name || `Empresa ${index + 1}`),
            sector: String(companyLike.sector || companyLike.company_market || 'Startup'),
            rating: Number(companyLike.rating || 0),
            stage: (companyLike.businessPhase as 'Idea' | 'Crecimiento' | 'Ventas Iniciales' | undefined),
            logoUrl: typeof companyLike.logoUrl === 'string' ? companyLike.logoUrl : null
        };
    });

    const applicants = participantEntries.map((entry, index): ConvocatoriaApplicant => {
        const applicantLike = typeof entry === 'object' && entry !== null ? entry as Record<string, unknown> : {};
        const rawStatus = String(applicantLike.status || 'pending').toLowerCase();
        const status: ApplicationStatus = rawStatus === 'approved' || rawStatus === 'denied' ? rawStatus : 'pending';
        return {
            id: String(applicantLike.applicationId || applicantLike.id || `app-${index + 1}`),
            formId: String(applicantLike.formId || applicantLike.form_id || applicantLike.applicationId || applicantLike.id || `app-${index + 1}`),
            companyName: String(applicantLike.companyName || applicantLike.company_name || `Empresa ${index + 1}`),
            email: String(applicantLike.contactEmail || applicantLike.email || 'sin-correo@empresa.cl'),
            submittedAt: String(applicantLike.submittedAt || applicantLike.createdAt || new Date().toISOString().split('T')[0]),
            status,
            answers: [
                { question: 'Descripción del proyecto', answer: String(applicantLike.projectDescription || 'Sin detalle entregado') },
                { question: 'Tracción actual', answer: String(applicantLike.traction || 'Sin información') }
            ],
            formDetailsLoaded: true
        };
    });

    return {
        id: String(raw.convocationId || raw.convocation_id || raw.id || ''),
        name: String(raw.convocationName || raw.convocation_name || 'Convocatoria sin nombre'),
        sponsor: sponsorNames.length > 0
            ? sponsorNames.join(' • ')
            : String(raw.sponsor || raw.ownerCompanyName || 'Patrocinador'),
        ownerCompanyId: raw.ownerCompanyId ? String(raw.ownerCompanyId) : undefined,
        applicationTemplateCategory: String(raw.applicationTemplateCategory || raw.templateCategory || raw.template_category || 'convocation_application'),
        applicationFormTemplateId: String(raw.applicationFormTemplateId || raw.application_form_template_id || raw.formTemplateId || ''),
        startDate: String(raw.startDate || raw.start_date || '').split('T')[0],
        endDate: String(raw.endDate || raw.end_date || '').split('T')[0],
        participantCount: Number(raw.participantsLimit || raw.participants_limit || participatingCompanies.length || 0),
        tags: Array.isArray(raw.tags) ? (raw.tags as string[]) : [String(raw.status || 'Activa')],
        info: String(raw.description || 'Sin descripción disponible.'),
        participatingCompanies,
        applicants,
        basisUrl: typeof raw.basisUrl === 'string' ? raw.basisUrl : undefined,
        bases: {
            objetivo: 'Evaluación técnica y comercial de soluciones con foco de impacto.',
            beneficiarios: ['Startups con operación en Chile'],
            monto: { maximo: 'Revisar bases', cofinanciamiento: '-', descripcion: 'Condiciones en documento de bases' },
            criterios: [{ nombre: 'Alineación con foco de la convocatoria', porcentaje: 100 }]
        }
    };
};

export const ConvocatoriaDetailPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();

    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [convocatoria, setConvocatoria] = useState<ConvocatoriaProfileData | null>(null);

    const [activeView, setActiveView] = useState<'public' | 'private'>('public');
    const [activePrivateTab, setActivePrivateTab] = useState<'forms' | 'applicants' | 'edit'>('forms');
    const [activePublicTab, setActivePublicTab] = useState<'info' | 'applicants' | 'apply'>('info');
    const [apiApplicants, setApiApplicants] = useState<ConvocatoriaApplicant[]>([]);
    const [allApplicantsForStats, setAllApplicantsForStats] = useState<ConvocatoriaApplicant[]>([]);
    const [didLoadApplicantsFromApi, setDidLoadApplicantsFromApi] = useState(false);
    const [isLoadingApplicants, setIsLoadingApplicants] = useState(false);
    const [applicantsError, setApplicantsError] = useState<string | null>(null);
    const [applicantsStatusFilter, setApplicantsStatusFilter] = useState<ConvocationSubmissionStatus>('all');
    const [isOpeningApplicationForm, setIsOpeningApplicationForm] = useState(false);
    const [publicApplyError, setPublicApplyError] = useState<string | null>(null);
    const [isOpeningBases, setIsOpeningBases] = useState(false);
    const [publicBasesError, setPublicBasesError] = useState<string | null>(null);

    const [templateOptions, setTemplateOptions] = useState<FormTemplateOption[]>([]);
    const [selectedApplicationTemplateId, setSelectedApplicationTemplateId] = useState('');
    const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);
    const [isSavingTemplateLink, setIsSavingTemplateLink] = useState(false);
    const [isCreatingTemplate, setIsCreatingTemplate] = useState(false);
    const [templateMessage, setTemplateMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
    const [isTemplatePanelExpanded, setIsTemplatePanelExpanded] = useState(true);

    const [editDraft, setEditDraft] = useState({
        name: '',
        info: '',
        startDate: '',
        endDate: '',
        participantCount: 0,
        basisUrl: ''
    });
    const [basesInputType, setBasesInputType] = useState<BasesInputType>('pdf');
    const [basisFile, setBasisFile] = useState<File | null>(null);
    const [isSavingEdits, setIsSavingEdits] = useState(false);
    const [editSaveMessage, setEditSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const [applyDraft, setApplyDraft] = useState({
        companyName: '',
        email: '',
        projectSummary: ''
    });
    const [isContactModalOpen, setIsContactModalOpen] = useState(false);
    const [contactDraft, setContactDraft] = useState({
        name: '',
        email: '',
        phone: ''
    });

    const normalizeTemplateOptions = useCallback((response: unknown): FormTemplateOption[] => {
        const templateList = getArrayFromResponse(response);

        return templateList
            .map((entry) => {
                const item = entry as Record<string, unknown>;
                const id = String(item.id ?? item.form_template_id ?? item.formTemplateId ?? item.templateId ?? '');
                const name = String(item.name ?? item.title ?? `Plantilla ${id}`);
                const templateCategory = String(item.templateCategory ?? item.template_category ?? item.category ?? '');
                const companyId = String(item.companyId ?? item.company_id ?? item.ownerCompanyId ?? item.owner_company_id ?? '');
                return {
                    id,
                    name,
                    templateCategory,
                    companyId
                };
            })
            .filter((item) => item.id !== '');
    }, []);

    const getFormTemplateIdFromResponse = useCallback((response: unknown): string => {
        const parsed = response as {
            formTemplateId?: string;
            data?: {
                formTemplateId?: string;
                formTemplate?: { id?: string; form_template_id?: string };
            };
            formTemplate?: { id?: string; form_template_id?: string };
        };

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

    const desiredTemplateCategory = useMemo(
        () => (convocatoria?.applicationTemplateCategory || 'convocation_application').trim().toLowerCase(),
        [convocatoria?.applicationTemplateCategory]
    );

    const availableTemplateOptions = useMemo(() => {
        return templateOptions;
    }, [templateOptions]);

    const loadConvocatoria = useCallback(async () => {
        if (!id) {
            setError('ID de convocatoria inválido');
            setIsLoading(false);
            return;
        }

        try {
            setIsLoading(true);
            setError(null);

            const queryView = new URLSearchParams(location.search).get('view');
            const isPrivateRequested = queryView === 'private';

            const fetchers = isPrivateRequested
                ? [
                    () => apiService.getConvocationByIdPrivate(id),
                    () => apiService.getConvocationById(id),
                    () => apiService.getConvocationByIdPublic(id)
                ]
                : [
                    () => apiService.getConvocationByIdPublic(id),
                    () => apiService.getConvocationById(id),
                    () => apiService.getConvocationByIdPrivate(id)
                ];

            let response: unknown = null;
            let lastError: unknown = null;

            for (const fetchConvocation of fetchers) {
                try {
                    response = await fetchConvocation();
                    break;
                } catch (error) {
                    lastError = error;
                }
            }

            if (!response) {
                throw lastError || new Error('No fue posible obtener la convocatoria');
            }

            const wrapper = response as Record<string, unknown>;
            const payload = (wrapper.body || wrapper.data || wrapper) as Record<string, unknown>;
            const mapped = mapApiConvocationToProfile(payload);

            const shouldFallbackSponsor = !mapped.sponsor || mapped.sponsor.trim() === '' || mapped.sponsor === 'Patrocinador';

            if (shouldFallbackSponsor) {
                try {
                    const [sponsorsResponse, ownersResponse] = await Promise.all([
                        apiService.getConvocationCompanies(id, 'SPONSOR'),
                        apiService.getConvocationCompanies(id, 'OWNER')
                    ]);

                    const sponsorNames = getArrayFromResponse(sponsorsResponse)
                        .map(extractCompanyName)
                        .filter(Boolean);

                    const ownerFallback = extractCompanyName(getArrayFromResponse(ownersResponse)[0]);
                    const resolvedNames = sponsorNames.length > 0
                        ? sponsorNames
                        : (ownerFallback ? [ownerFallback] : []);

                    setConvocatoria({
                        ...mapped,
                        sponsor: resolvedNames.length > 0 ? resolvedNames.join(' • ') : mapped.sponsor
                    });
                } catch {
                    setConvocatoria(mapped);
                }
            } else {
                setConvocatoria(mapped);
            }
        } catch {
            const localFallback = mockConvocatorias.find(c => c.id === id);
            if (!localFallback) {
                setError('Convocatoria no encontrada');
                setConvocatoria(null);
            } else {
                setConvocatoria(localFallback);
            }
        } finally {
            setIsLoading(false);
        }
    }, [id, location.search]);

    useEffect(() => {
        loadConvocatoria();
    }, [loadConvocatoria]);

    const canViewPrivate = useMemo(() => {
        if (!user || !convocatoria) return false;
        if (user.platformRole === 'SuperAdmin') return true;
        if (convocatoria.ownerCompanyId && user.accountId === convocatoria.ownerCompanyId) return true;
        return false;
    }, [convocatoria, user]);

    const requestedView = useMemo(() => {
        const query = new URLSearchParams(location.search);
        const value = query.get('view');
        return value === 'public' || value === 'private' ? value : null;
    }, [location.search]);

    useEffect(() => {
        if (requestedView === 'public') {
            setActiveView('public');
            return;
        }

        if (requestedView === 'private' && canViewPrivate) {
            setActiveView('private');
            return;
        }

        if (canViewPrivate) {
            setActiveView('private');
        } else {
            setActiveView('public');
        }
    }, [canViewPrivate, requestedView]);

    useEffect(() => {
        if (!convocatoria) return;
        setEditDraft({
            name: convocatoria.name,
            info: convocatoria.info,
            startDate: convocatoria.startDate,
            endDate: convocatoria.endDate,
            participantCount: convocatoria.participantCount,
            basisUrl: convocatoria.basisUrl || ''
        });
        setBasesInputType('pdf');
        setBasisFile(null);
    }, [convocatoria]);

    useEffect(() => {
        if (convocatoria?.name) {
            document.title = `Perfil ${convocatoria.name}`;
        } else {
            document.title = "Perfil Convocatoria";
        }
    }, [convocatoria]);

    const applicants = useMemo(
        () => (didLoadApplicantsFromApi ? apiApplicants : (convocatoria?.applicants || [])),
        [apiApplicants, convocatoria, didLoadApplicantsFromApi]
    );

    const applicantsSummary = useMemo(() => {
        const source = didLoadApplicantsFromApi ? allApplicantsForStats : (convocatoria?.applicants || []);

        return {
            total: source.length,
            sent: source.filter((applicant) => applicant.status === 'pending').length,
            accepted: source.filter((applicant) => applicant.status === 'approved').length,
            denied: source.filter((applicant) => applicant.status === 'denied').length
        };
    }, [allApplicantsForStats, convocatoria?.applicants, didLoadApplicantsFromApi]);

    useEffect(() => {
        if (!canViewPrivate || !convocatoria?.id) return;

        const loadSubmissions = async () => {
            try {
                setIsLoadingApplicants(true);
                setApplicantsError(null);
                const [submissionsResponse, allSubmissionsResponse] = await Promise.all([
                    apiService.getConvocationFormSubmissions(convocatoria.id, applicantsStatusFilter),
                    applicantsStatusFilter === 'all'
                        ? Promise.resolve(null)
                        : apiService.getConvocationFormSubmissions(convocatoria.id, 'all')
                ]);

                const normalized = normalizeSubmissions(submissionsResponse);
                const normalizedAll = applicantsStatusFilter === 'all'
                    ? normalized
                    : normalizeSubmissions(allSubmissionsResponse);

                setApiApplicants(normalized);
                setAllApplicantsForStats(normalizedAll);
                setDidLoadApplicantsFromApi(true);
            } catch {
                setApplicantsError('No se pudieron cargar las postulaciones desde el endpoint de formularios.');
                setDidLoadApplicantsFromApi(false);
                setAllApplicantsForStats([]);
            } finally {
                setIsLoadingApplicants(false);
            }
        };

        loadSubmissions();
    }, [applicantsStatusFilter, canViewPrivate, convocatoria?.id]);

    const loadTemplateData = useCallback(async () => {
        if (!canViewPrivate || !convocatoria?.id) return;

        setIsLoadingTemplates(true);
        setTemplateMessage(null);

        try {
            if (!convocatoria.ownerCompanyId) {
                setTemplateOptions([]);
                setSelectedApplicationTemplateId(convocatoria.applicationFormTemplateId || '');
                setTemplateMessage({
                    type: 'error',
                    text: 'La convocatoria no tiene ownerCompanyId, no se pueden listar plantillas por empresa.'
                });
                setIsLoadingTemplates(false);
                return;
            }

            const templatesResponse = await apiService.getCompanyFormTemplates(
                convocatoria.ownerCompanyId,
                desiredTemplateCategory
            );
            setTemplateOptions(normalizeTemplateOptions(templatesResponse));

            let linkedTemplateId = '';
            let linkedFormLookupFailed = false;

            try {
                const linkedResponse = await apiService.getConvocationApplicationForm(convocatoria.id);
                linkedTemplateId = getFormTemplateIdFromResponse(linkedResponse);
            } catch (error) {
                const message = error instanceof Error ? error.message.toLowerCase() : '';
                const isNotFound =
                    message.includes('404')
                    || message.includes('not found')
                    || message.includes('no existe')
                    || message.includes('no encontrado')
                    || message.includes('sin formulario')
                    || message.includes('no linked')
                    || message.includes('not linked')
                    || message.includes('not assigned')
                    || message.includes('no asignado')
                    || message.includes('application-form');

                if (!isNotFound) {
                    linkedFormLookupFailed = true;
                }
            }

            setSelectedApplicationTemplateId(linkedTemplateId || convocatoria.applicationFormTemplateId || '');
            if (linkedFormLookupFailed) {
                setTemplateMessage({
                    type: 'error',
                    text: 'No fue posible obtener el formulario actualmente vinculado. Puedes volver a intentar.'
                });
            } else if (!linkedTemplateId) {
                setTemplateMessage({
                    type: 'info',
                    text: 'Esta convocatoria no tiene formulario de postulación vinculado todavía.'
                });
            }
        } catch {
            setTemplateOptions([]);
            setSelectedApplicationTemplateId(convocatoria.applicationFormTemplateId || '');
            setTemplateMessage({
                type: 'error',
                text: 'No fue posible cargar las plantillas disponibles. Intenta nuevamente.'
            });
        } finally {
            setIsLoadingTemplates(false);
        }
    }, [
        canViewPrivate,
        convocatoria?.applicationFormTemplateId,
        convocatoria?.id,
        convocatoria?.ownerCompanyId,
        desiredTemplateCategory,
        getFormTemplateIdFromResponse,
        normalizeTemplateOptions
    ]);

    useEffect(() => {
        void loadTemplateData();
    }, [loadTemplateData]);

    const handleSaveApplicationTemplate = async () => {
        if (!convocatoria?.id) return;

        if (!selectedApplicationTemplateId) {
            setTemplateMessage({
                type: 'error',
                text: 'Selecciona una plantilla para vincularla a la convocatoria.'
            });
            return;
        }

        try {
            setIsSavingTemplateLink(true);
            setTemplateMessage(null);

            await apiService.setConvocationApplicationForm(convocatoria.id, {
                formTemplateId: selectedApplicationTemplateId
            });

            setTemplateMessage({
                type: 'success',
                text: 'Plantilla de postulación vinculada correctamente.'
            });
            await loadConvocatoria();
        } catch {
            setTemplateMessage({
                type: 'error',
                text: 'No se pudo vincular la plantilla. Intenta nuevamente.'
            });
        } finally {
            setIsSavingTemplateLink(false);
        }
    };

    const handleCreateTemplateFromBuilder = async () => {
        if (!convocatoria?.id || !convocatoria.ownerCompanyId) {
            setTemplateMessage({
                type: 'error',
                text: 'No se encontró la empresa dueña de la convocatoria para crear la plantilla.'
            });
            return;
        }

        setIsCreatingTemplate(true);
        setTemplateMessage(null);

        const params = new URLSearchParams({
            companyId: convocatoria.ownerCompanyId,
            templateCategory: desiredTemplateCategory,
            convocationId: convocatoria.id,
            title: `Postulación ${convocatoria.name}`,
            returnTo: `/convocatoria/${convocatoria.id}?view=private`
        });

        navigate(`/forms/builder/new?${params.toString()}`);
    };

    const handleViewSelectedTemplate = () => {
        if (!selectedApplicationTemplateId || !convocatoria?.id) return;

        const params = new URLSearchParams({
            returnTo: `/convocatoria/${convocatoria.id}?view=private`
        });

        navigate(`/forms/builder/${selectedApplicationTemplateId}?${params.toString()}`);
    };

    const selectedTemplateName = useMemo(
        () => availableTemplateOptions.find((item) => item.id === selectedApplicationTemplateId)?.name || '',
        [availableTemplateOptions, selectedApplicationTemplateId]
    );

    const publicApplicantNames = useMemo(
        () => {
            const fromParticipants = (convocatoria?.participatingCompanies || [])
                .map((company) => company.name)
                .filter(Boolean);

            if (fromParticipants.length > 0) {
                return Array.from(new Set(fromParticipants));
            }

            return Array.from(new Set(applicants.map(app => app.companyName)));
        },
        [applicants, convocatoria?.participatingCompanies]
    );

    const handleSavePrivateFields = async () => {
        if (!convocatoria?.id) return;

        try {
            setIsSavingEdits(true);
            setEditSaveMessage(null);

            const payload: UpdateConvocationDTO = {
                convocationName: editDraft.name.trim(),
                description: editDraft.info.trim(),
                startDate: editDraft.startDate,
                endDate: editDraft.endDate,
                participantsLimit: Number(editDraft.participantCount) || 0
            };

            if (basesInputType === 'url') {
                payload.basisUrl = editDraft.basisUrl.trim() || undefined;
            }

            if (basesInputType === 'pdf' && !basisFile) {
                setEditSaveMessage({ type: 'error', text: 'Selecciona un archivo PDF para las bases.' });
                setIsSavingEdits(false);
                return;
            }

            if (basesInputType === 'pdf' && basisFile) {
                const uploadResponse = await apiService.uploadFile(basisFile, {
                    convocationId: convocatoria.id,
                    ownerCompanyId: convocatoria.ownerCompanyId,
                    convocationFolder: 'basis'
                });

                const uploadData = uploadResponse && typeof uploadResponse === 'object'
                    ? (uploadResponse as Record<string, unknown>)
                    : {};
                const nestedData = uploadData.data && typeof uploadData.data === 'object'
                    ? uploadData.data as Record<string, unknown>
                    : {};
                const nestedFile = nestedData.file && typeof nestedData.file === 'object'
                    ? nestedData.file as Record<string, unknown>
                    : {};
                const rootFile = uploadData.file && typeof uploadData.file === 'object'
                    ? uploadData.file as Record<string, unknown>
                    : {};

                const fileId = String(
                    nestedData.file_id
                    ?? nestedData.fileId
                    ?? nestedFile.file_id
                    ?? nestedFile.fileId
                    ?? rootFile.file_id
                    ?? rootFile.fileId
                    ?? uploadData.file_id
                    ?? uploadData.fileId
                    ?? ''
                ).trim();

                if (!fileId) {
                    setEditSaveMessage({ type: 'error', text: 'Se subió el PDF, pero no se pudo obtener file_id para construir basis_url.' });
                    setIsSavingEdits(false);
                    return;
                }

                payload.basisUrl = `${API_URL}/files/${fileId}/download`;
            }

            await apiService.updateConvocation(convocatoria.id, payload);

            await loadConvocatoria();
            setEditSaveMessage({ type: 'success', text: 'Cambios guardados correctamente.' });
        } catch {
            setEditSaveMessage({ type: 'error', text: 'No se pudieron guardar los cambios. Intenta nuevamente.' });
        } finally {
            setIsSavingEdits(false);
        }
    };

    const handleSubmitApplication = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const companyName = applyDraft.companyName.trim();
        const summary = applyDraft.projectSummary.trim();

        if (!companyName || !summary) return;

        setPublicApplyError(null);
        setContactDraft((prev) => ({
            name: prev.name,
            email: prev.email || applyDraft.email.trim(),
            phone: prev.phone
        }));
        setIsContactModalOpen(true);
    };

    const handleConfirmContactAndSubmit = () => {
        const companyName = applyDraft.companyName.trim();
        const summary = applyDraft.projectSummary.trim();
        const contactName = contactDraft.name.trim();
        const contactEmail = contactDraft.email.trim();
        const contactPhone = contactDraft.phone.trim();

        if (!companyName || !summary) {
            setPublicApplyError('Completa el nombre de la empresa y el resumen del proyecto.');
            return;
        }

        if (!contactName || !contactEmail || !contactPhone) {
            setPublicApplyError('Completa nombre, email y teléfono de contacto para enviar la postulación.');
            return;
        }

        const createdAt = new Date().toISOString().split('T')[0];
        const generatedId = `app-${Date.now()}`;
        const newApplicant: ConvocatoriaApplicant = {
            id: generatedId,
            formId: generatedId,
            companyName,
            email: contactEmail,
            contactName,
            contactPhone,
            submittedAt: createdAt,
            status: 'pending',
            answers: [
                { question: 'Resumen del proyecto', answer: summary },
                { question: 'Nombre de contacto', answer: contactName },
                { question: 'Correo de contacto', answer: contactEmail },
                { question: 'Teléfono de contacto', answer: contactPhone }
            ],
            formDetailsLoaded: true
        };

        setApiApplicants((prev) => [newApplicant, ...prev]);

        setConvocatoria(prev => {
            if (!prev) return prev;
            return {
                ...prev,
                applicants: [newApplicant, ...prev.applicants],
                participatingCompanies: [
                    ...prev.participatingCompanies,
                    {
                        id: `company-${Date.now()}`,
                        name: companyName,
                        sector: 'Startup',
                        rating: 0,
                        logoUrl: null
                    }
                ]
            };
        });

        setApplyDraft({ companyName: '', email: '', projectSummary: '' });
        setContactDraft({ name: '', email: '', phone: '' });
        setIsContactModalOpen(false);
        setActivePublicTab('applicants');
    };

    const handleOpenApplicationForm = async () => {
        if (!convocatoria?.id) return;

        try {
            setIsOpeningApplicationForm(true);
            setPublicApplyError(null);

            let templateId = convocatoria.applicationFormTemplateId || '';
            if (!templateId) {
                try {
                    const linkedResponse = await apiService.getConvocationApplicationForm(convocatoria.id);
                    templateId = getFormTemplateIdFromResponse(linkedResponse);
                } catch {
                    templateId = '';
                }
            }

            if (!templateId) {
                setPublicApplyError('Esta convocatoria aún no tiene un formulario de postulación disponible.');
                return;
            }

            const params = new URLSearchParams({
                convocationId: convocatoria.id,
                formTemplateId: templateId,
                returnTo: `/convocatoria/${convocatoria.id}?view=public`
            });

            navigate(`/form/${templateId}?${params.toString()}`);
        } finally {
            setIsOpeningApplicationForm(false);
        }
    };

    const handleOpenBases = async () => {
        if (!convocatoria) return;

        try {
            setIsOpeningBases(true);
            setPublicBasesError(null);

            const basisUrl = (convocatoria.basisUrl || '').trim();
            if (basisUrl) {
                const fileDownloadMatch = basisUrl.match(/\/files\/([^/]+)\/download/i);
                if (fileDownloadMatch?.[1]) {
                    const fileIdFromBasisUrl = decodeURIComponent(fileDownloadMatch[1]);
                    await apiService.downloadFileById(fileIdFromBasisUrl, `bases-${convocatoria.id}.pdf`);
                    return;
                }

                const resolvedUrl = basisUrl.startsWith('/') ? basisUrl : basisUrl;
                window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
                return;
            }

            if (!convocatoria.ownerCompanyId) {
                setPublicBasesError('Esta convocatoria no tiene bases públicas disponibles por ahora.');
                return;
            }

            const metadata = await apiService.getFilesMetadata(convocatoria.ownerCompanyId, 'convocation-bases');
            const allFiles = metadata?.files || [];
            const convocationFiles = allFiles.filter((file) => String(file.convocationId || '') === convocatoria.id);

            const bestFile = convocationFiles.find((file) => file.fileType.toLowerCase().includes('pdf'))
                || convocationFiles.find((file) => file.fileName.toLowerCase().endsWith('.pdf'))
                || convocationFiles[0]
                || allFiles.find((file) => file.fileType.toLowerCase().includes('pdf'))
                || allFiles.find((file) => file.fileName.toLowerCase().endsWith('.pdf'))
                || allFiles[0];

            if (!bestFile) {
                setPublicBasesError('No hay bases cargadas todavía para esta convocatoria.');
                return;
            }

            await apiService.downloadFileById(bestFile.fileId, bestFile.fileName);
        } catch {
            setPublicBasesError('No se pudieron abrir las bases de la convocatoria.');
        } finally {
            setIsOpeningBases(false);
        }
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7400b8]"></div>
            </div>
        );
    }

    if (error || !convocatoria) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
                <h2 className="text-2xl font-bold text-slate-800 mb-2">Convocatoria no encontrada</h2>
                <p className="text-slate-500 mb-6">{error || 'No fue posible cargar la convocatoria solicitada.'}</p>
                <button onClick={() => navigate(-1)} className="text-[#7400b8] hover:underline font-semibold">
                    Volver atrás
                </button>
            </div>
        );
    }

    return (
        <>
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 relative overflow-hidden">
            <div className="absolute -top-[10%] -right-[10%] w-150 h-150 bg-[#72efdd] opacity-10 rounded-full blur-3xl pointer-events-none"></div>

            <Navbar />

            <div className="pt-28 pb-20 px-6 relative z-10">
                <div className="max-w-6xl mx-auto">
                    <div className="mb-8">
                        <button
                            onClick={() => navigate(-1)}
                            className="inline-flex items-center text-slate-500 hover:text-[#7400b8] transition-colors font-semibold bg-transparent border-none cursor-pointer"
                        >
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                            </svg>
                            Volver
                        </button>
                    </div>

                    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 mb-6">
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                            <div>
                                <h1 className="text-4xl font-bold bg-linear-to-r from-[#7400b8] via-[#5390d9] to-[#72efdd] bg-clip-text text-transparent mb-3">
                                    {convocatoria.name}
                                </h1>
                                <div className="flex flex-wrap items-center gap-3 mb-3">
                                    <span className="px-4 py-1.5 rounded-full border border-[#7400b8]/20 text-[#7400b8] text-sm font-bold bg-[#7400b8]/5">
                                        {convocatoria.sponsor}
                                    </span>
                                    <span className="text-sm text-slate-500">
                                        Apertura: <strong>{convocatoria.startDate}</strong>
                                    </span>
                                    <span className="text-sm text-slate-500">
                                        Cierre: <strong>{convocatoria.endDate}</strong>
                                    </span>
                                </div>
                                <p className="text-slate-600 max-w-3xl leading-relaxed">
                                    {convocatoria.info}
                                </p>
                            </div>

                            {canViewPrivate && (
                                <div className="w-full lg:w-auto bg-slate-50 border border-slate-200 rounded-2xl p-4">
                                    <p className="text-xs uppercase font-bold text-slate-500 tracking-wider mb-3">Vista de perfil</p>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => setActiveView('public')}
                                            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                                                activeView === 'public' ? 'bg-[#5390d9] text-white shadow' : 'text-slate-600 hover:bg-slate-100'
                                            }`}
                                        >
                                            Pública
                                        </button>
                                        <button
                                            onClick={() => setActiveView('private')}
                                            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                                                activeView === 'private' ? 'bg-[#7400b8] text-white shadow' : 'text-slate-600 hover:bg-slate-100'
                                            }`}
                                        >
                                            Privada
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {activeView === 'private' && canViewPrivate ? (
                        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8">
                            <div className="flex flex-wrap gap-2 mb-8 bg-slate-50 p-2 rounded-xl border border-slate-200 w-fit">
                                <button
                                    onClick={() => setActivePrivateTab('forms')}
                                    className={`px-5 py-2.5 rounded-lg text-sm font-semibold ${
                                        activePrivateTab === 'forms' ? 'bg-[#7400b8] text-white' : 'text-slate-600 hover:bg-white'
                                    }`}
                                >
                                    Formularios de postulación
                                </button>
                                <button
                                    onClick={() => setActivePrivateTab('applicants')}
                                    className={`px-5 py-2.5 rounded-lg text-sm font-semibold ${
                                        activePrivateTab === 'applicants' ? 'bg-[#7400b8] text-white' : 'text-slate-600 hover:bg-white'
                                    }`}
                                >
                                    Postulantes y contacto
                                </button>
                                <button
                                    onClick={() => setActivePrivateTab('edit')}
                                    className={`px-5 py-2.5 rounded-lg text-sm font-semibold ${
                                        activePrivateTab === 'edit' ? 'bg-[#7400b8] text-white' : 'text-slate-600 hover:bg-white'
                                    }`}
                                >
                                    Campos editables
                                </button>
                            </div>

                            {activePrivateTab === 'forms' && (
                                <div className="space-y-6">
                                    <div className="border border-slate-200 rounded-2xl p-5">
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                <h2 className="font-bold text-slate-800">Plantilla de postulación</h2>
                                                <p className="text-sm text-slate-500 mt-1">
                                                    Elige una plantilla con categoría <strong>{desiredTemplateCategory}</strong> y de la empresa dueña de esta convocatoria.
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setIsTemplatePanelExpanded((prev) => !prev)}
                                                aria-label={isTemplatePanelExpanded ? 'Ocultar plantilla de postulación' : 'Mostrar plantilla de postulación'}
                                                className="h-8 w-8 shrink-0 rounded-lg border border-slate-200 text-slate-600 bg-white hover:bg-slate-50 transition-colors flex items-center justify-center"
                                            >
                                                <svg
                                                    viewBox="0 0 20 20"
                                                    fill="none"
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    className={`h-4 w-4 transition-transform duration-200 ${isTemplatePanelExpanded ? 'rotate-180' : 'rotate-0'}`}
                                                >
                                                    <path d="M5 8L10 13L15 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                                </svg>
                                            </button>
                                        </div>

                                        {isTemplatePanelExpanded && (
                                            <>
                                                {!convocatoria.ownerCompanyId && (
                                                    <div className="mt-4 rounded-xl px-4 py-3 text-sm border bg-amber-50 text-amber-700 border-amber-200">
                                                        Esta convocatoria no tiene ownerCompanyId, por lo que no se puede filtrar ni crear plantilla asociada a sponsor.
                                                    </div>
                                                )}

                                                {templateMessage && (
                                                    <div className={`mt-4 rounded-xl px-4 py-3 text-sm border ${
                                                        templateMessage.type === 'success'
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                            : templateMessage.type === 'info'
                                                                ? 'bg-slate-50 text-slate-700 border-slate-200'
                                                            : 'bg-rose-50 text-rose-700 border-rose-200'
                                                    }`}>
                                                        {templateMessage.text}
                                                    </div>
                                                )}

                                                <div className="mt-4 grid lg:grid-cols-[1fr_auto] gap-3 items-end">
                                                    <div>
                                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Plantillas disponibles</label>
                                                        <select
                                                            value={selectedApplicationTemplateId}
                                                            onChange={(event) => setSelectedApplicationTemplateId(event.target.value)}
                                                            disabled={isLoadingTemplates || !convocatoria.ownerCompanyId}
                                                            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/15 disabled:opacity-60"
                                                        >
                                                            <option value="">Selecciona una plantilla</option>
                                                            {availableTemplateOptions.map((template) => (
                                                                <option key={template.id} value={template.id}>{template.name}</option>
                                                            ))}
                                                        </select>
                                                        <p className="text-[11px] text-slate-500 mt-2">
                                                            {isLoadingTemplates
                                                                ? 'Cargando plantillas...'
                                                                : `${availableTemplateOptions.length} plantillas cumplen company_id + template_category.`}
                                                        </p>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() => void handleSaveApplicationTemplate()}
                                                        disabled={isSavingTemplateLink || isLoadingTemplates || !selectedApplicationTemplateId}
                                                        className="px-5 py-3 rounded-xl bg-[#7400b8] text-white font-semibold hover:bg-[#5e0099] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                                    >
                                                        {isSavingTemplateLink ? 'Vinculando...' : 'Vincular plantilla'}
                                                    </button>
                                                </div>

                                                <div className="mt-4 flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => void loadTemplateData()}
                                                        className="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold hover:bg-slate-200 transition-colors"
                                                        disabled={isLoadingTemplates}
                                                    >
                                                        {isLoadingTemplates ? 'Actualizando...' : 'Actualizar plantillas'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={handleViewSelectedTemplate}
                                                        disabled={!selectedApplicationTemplateId}
                                                        className="px-3 py-2 rounded-lg bg-[#5390d9] text-white border border-[#4d84c7] text-xs font-bold hover:bg-[#4d84c7] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                                    >
                                                        Ver plantilla seleccionada
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => void handleCreateTemplateFromBuilder()}
                                                        disabled={isCreatingTemplate || !convocatoria.ownerCompanyId}
                                                        className="px-3 py-2 rounded-lg bg-emerald-600 text-white border border-emerald-700 text-xs font-bold hover:bg-emerald-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                                    >
                                                        {isCreatingTemplate ? 'Creando...' : 'GO crear en Form Builder'}
                                                    </button>
                                                </div>
                                                {selectedTemplateName && (
                                                    <p className="mt-3 text-xs text-slate-500">
                                                        Plantilla seleccionada: <span className="font-semibold text-slate-700">{selectedTemplateName}</span>
                                                    </p>
                                                )}
                                            </>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                                            <div className="w-10 h-10 bg-[#5390d9]/10 text-[#5390d9] rounded-xl flex items-center justify-center mb-3 relative z-10 group-hover:scale-110 transition-transform">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                                </svg>
                                            </div>
                                            <p className="text-3xl font-black text-slate-800 relative z-10">{applicantsSummary.total}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Total postulaciones</p>
                                            <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-[#5390d9]/5 rounded-full blur-2xl"></div>
                                        </div>

                                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                                            <div className="w-10 h-10 bg-amber-500/10 text-amber-500 rounded-xl flex items-center justify-center mb-3 relative z-10 group-hover:scale-110 transition-transform">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                </svg>
                                            </div>
                                            <p className="text-3xl font-black text-slate-800 relative z-10">{applicantsSummary.sent}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Enviadas</p>
                                            <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-amber-500/5 rounded-full blur-2xl"></div>
                                        </div>

                                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                                            <div className="w-10 h-10 bg-emerald-500/10 text-emerald-500 rounded-xl flex items-center justify-center mb-3 relative z-10 group-hover:scale-110 transition-transform">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                </svg>
                                            </div>
                                            <p className="text-3xl font-black text-slate-800 relative z-10">{applicantsSummary.accepted}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Aprobadas</p>
                                            <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-emerald-500/5 rounded-full blur-2xl"></div>
                                        </div>

                                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                                            <div className="w-10 h-10 bg-rose-500/10 text-rose-500 rounded-xl flex items-center justify-center mb-3 relative z-10 group-hover:scale-110 transition-transform">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                </svg>
                                            </div>
                                            <p className="text-3xl font-black text-slate-800 relative z-10">{applicantsSummary.denied}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Denegadas</p>
                                            <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-rose-500/5 rounded-full blur-2xl"></div>
                                        </div>
                                    </div>

                                    <div className="border border-slate-200 rounded-2xl overflow-hidden">
                                        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200">
                                            <div className="flex flex-wrap items-end justify-between gap-3">
                                                <div>
                                                    <h2 className="font-bold text-slate-800">Formularios recibidos</h2>
                                                    <p className="text-sm text-slate-500">Abre una postulación para revisar respuestas en una página dedicada.</p>
                                                </div>
                                                <div>
                                                    <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Filtro estado</label>
                                                    <select
                                                        value={applicantsStatusFilter}
                                                        onChange={(event) => setApplicantsStatusFilter(event.target.value as ConvocationSubmissionStatus)}
                                                        className="px-3 py-2 rounded-lg text-sm border border-slate-200 bg-white text-slate-700 outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/15"
                                                    >
                                                        <option value="all">Todas</option>
                                                        <option value="sent">Enviadas</option>
                                                        <option value="accepted">Aceptadas</option>
                                                        <option value="denied">Denegadas</option>
                                                    </select>
                                                </div>
                                            </div>
                                        </div>

                                        {applicantsError && (
                                            <div className="px-5 py-3 bg-amber-50 text-amber-700 text-xs border-b border-amber-200">
                                                {applicantsError}
                                            </div>
                                        )}

                                        <div className="divide-y divide-slate-100">
                                            {isLoadingApplicants ? (
                                                <div className="px-5 py-8 text-sm text-slate-500">Cargando formularios...</div>
                                            ) : applicants.length === 0 ? (
                                                <div className="px-5 py-8 text-sm text-slate-500">No hay formularios enviados a esta convocatoria.</div>
                                            ) : applicants.map(applicant => (
                                                <button
                                                    key={applicant.id}
                                                    type="button"
                                                    onClick={() => {
                                                        if (!convocatoria?.id) return;
                                                        navigate(`/convocatoria/${convocatoria.id}/formulario/${applicant.formId}`, {
                                                            state: { applicant }
                                                        });
                                                    }}
                                                    className="w-full text-left px-5 py-4 transition-colors hover:bg-slate-50"
                                                >
                                                    <div className="flex items-center justify-between gap-3 mb-1">
                                                        <span className="font-semibold text-slate-800">{applicant.companyName}</span>
                                                        <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${getStatusPillStyle(applicant.status)}`}>
                                                            {getStatusLabel(applicant.status)}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-3">
                                                        <p className="text-xs text-slate-500">Enviado: {applicant.submittedAt}</p>
                                                        <span className="text-xs font-semibold text-[#7400b8]">Ver formulario</span>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activePrivateTab === 'applicants' && (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                                            <div className="w-10 h-10 bg-[#5390d9]/10 text-[#5390d9] rounded-xl flex items-center justify-center mb-3 relative z-10 group-hover:scale-110 transition-transform">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                                </svg>
                                            </div>
                                            <p className="text-3xl font-black text-slate-800 relative z-10">{applicantsSummary.total}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Total postulaciones</p>
                                            <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-[#5390d9]/5 rounded-full blur-2xl"></div>
                                        </div>

                                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                                            <div className="w-10 h-10 bg-amber-500/10 text-amber-500 rounded-xl flex items-center justify-center mb-3 relative z-10 group-hover:scale-110 transition-transform">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                </svg>
                                            </div>
                                            <p className="text-3xl font-black text-slate-800 relative z-10">{applicantsSummary.sent}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Enviadas</p>
                                            <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-amber-500/5 rounded-full blur-2xl"></div>
                                        </div>

                                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                                            <div className="w-10 h-10 bg-emerald-500/10 text-emerald-500 rounded-xl flex items-center justify-center mb-3 relative z-10 group-hover:scale-110 transition-transform">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                </svg>
                                            </div>
                                            <p className="text-3xl font-black text-slate-800 relative z-10">{applicantsSummary.accepted}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Aprobadas</p>
                                            <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-emerald-500/5 rounded-full blur-2xl"></div>
                                        </div>

                                        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                                            <div className="w-10 h-10 bg-rose-500/10 text-rose-500 rounded-xl flex items-center justify-center mb-3 relative z-10 group-hover:scale-110 transition-transform">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                </svg>
                                            </div>
                                            <p className="text-3xl font-black text-slate-800 relative z-10">{applicantsSummary.denied}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Denegadas</p>
                                            <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-rose-500/5 rounded-full blur-2xl"></div>
                                        </div>
                                    </div>

                                    <div className="border border-slate-200 rounded-2xl overflow-hidden">
                                        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-end justify-between gap-3">
                                            <h2 className="font-bold text-slate-800">Postulantes y contacto</h2>
                                            <div>
                                                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Filtro estado</label>
                                                <select
                                                    value={applicantsStatusFilter}
                                                    onChange={(event) => setApplicantsStatusFilter(event.target.value as ConvocationSubmissionStatus)}
                                                    className="px-3 py-2 rounded-lg text-sm border border-slate-200 bg-white text-slate-700 outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/15"
                                                >
                                                    <option value="all">Todas</option>
                                                    <option value="sent">Enviadas</option>
                                                    <option value="accepted">Aceptadas</option>
                                                    <option value="denied">Denegadas</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-6 bg-slate-50 px-5 py-3 text-xs uppercase tracking-wider text-slate-500 font-bold">
                                            <span>Empresa</span>
                                            <span>Contacto</span>
                                            <span>Email de contacto</span>
                                            <span>Teléfono</span>
                                            <span>Estado</span>
                                            <span>Fecha</span>
                                        </div>
                                        <div className="divide-y divide-slate-100">
                                            {isLoadingApplicants ? (
                                                <div className="px-5 py-6 text-sm text-slate-500">Cargando postulantes...</div>
                                            ) : applicants.length === 0 ? (
                                                <div className="px-5 py-6 text-sm text-slate-500">No hay postulantes para el filtro seleccionado.</div>
                                            ) : applicants.map(applicant => (
                                                <div key={applicant.id} className="grid grid-cols-6 px-5 py-4 items-center gap-3 text-sm">
                                                    <span className="font-semibold text-slate-800">{applicant.companyName}</span>
                                                    <span className="text-slate-600">{applicant.contactName || '-'}</span>
                                                    <span className="text-slate-600">{applicant.email}</span>
                                                    <span className="text-slate-600">{applicant.contactPhone || '-'}</span>
                                                    <span>
                                                        <span className={`text-xs px-2.5 py-1 rounded-full border font-semibold ${getStatusPillStyle(applicant.status)}`}>
                                                            {getStatusLabel(applicant.status)}
                                                        </span>
                                                    </span>
                                                    <span className="text-slate-500">{applicant.submittedAt}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activePrivateTab === 'edit' && (
                                <form
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        void handleSavePrivateFields();
                                    }}
                                    className="grid md:grid-cols-2 gap-5"
                                >
                                    {editSaveMessage && (
                                        <div className={`md:col-span-2 rounded-xl px-4 py-3 text-sm border ${
                                            editSaveMessage.type === 'success'
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                : 'bg-rose-50 text-rose-700 border-rose-200'
                                        }`}>
                                            {editSaveMessage.text}
                                        </div>
                                    )}

                                    <div className="md:col-span-2">
                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Nombre convocatoria</label>
                                        <input
                                            value={editDraft.name}
                                            onChange={(event) => setEditDraft(prev => ({ ...prev, name: event.target.value }))}
                                            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/15"
                                        />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Descripción pública</label>
                                        <textarea
                                            value={editDraft.info}
                                            onChange={(event) => setEditDraft(prev => ({ ...prev, info: event.target.value }))}
                                            rows={4}
                                            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/15"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Fecha de apertura</label>
                                        <input
                                            type="date"
                                            value={editDraft.startDate}
                                            onChange={(event) => setEditDraft(prev => ({ ...prev, startDate: event.target.value }))}
                                            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/15"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Fecha de cierre</label>
                                        <input
                                            type="date"
                                            value={editDraft.endDate}
                                            onChange={(event) => setEditDraft(prev => ({ ...prev, endDate: event.target.value }))}
                                            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/15"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Límite Beneficiarios</label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={editDraft.participantCount}
                                            onChange={(event) => setEditDraft(prev => ({ ...prev, participantCount: Number(event.target.value) || 0 }))}
                                            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/15"
                                        />
                                    </div>
                                    <div className="md:col-span-2 space-y-3">
                                        <label className="block text-xs font-bold uppercase text-slate-500">Bases (Opcional)</label>

                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setBasesInputType('pdf')}
                                                className={`px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${basesInputType === 'pdf' ? 'bg-[#7400b8]/10 text-[#7400b8] border-[#7400b8]/30' : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'}`}
                                            >
                                                Subir PDF
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setBasesInputType('url')}
                                                className={`px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${basesInputType === 'url' ? 'bg-[#7400b8]/10 text-[#7400b8] border-[#7400b8]/30' : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'}`}
                                            >
                                                Entregar por URL
                                            </button>
                                        </div>

                                        {basesInputType === 'url' ? (
                                            <input
                                                value={editDraft.basisUrl}
                                                onChange={(event) => setEditDraft(prev => ({ ...prev, basisUrl: event.target.value }))}
                                                placeholder="https://..."
                                                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/15"
                                            />
                                        ) : (
                                            <div className="space-y-2">
                                                <input
                                                    type="file"
                                                    accept="application/pdf"
                                                    onChange={(event) => setBasisFile(event.target.files?.[0] || null)}
                                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/15 text-sm"
                                                />
                                                <p className="text-[11px] text-slate-500">El archivo se subirá al guardar los cambios.</p>
                                            </div>
                                        )}
                                    </div>

                                    <div className="md:col-span-2 flex justify-end">
                                        <button
                                            type="submit"
                                            disabled={isSavingEdits}
                                            className="px-7 py-3 rounded-xl bg-linear-to-r from-[#7400b8] to-[#5e60ce] text-white font-bold hover:shadow-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                                        >
                                            {isSavingEdits ? 'Guardando...' : 'Guardar cambios'}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    ) : (
                        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8">
                            <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
                                <div className="flex flex-wrap gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200 w-fit">
                                    <button
                                        onClick={() => setActivePublicTab('info')}
                                        className={`px-5 py-2.5 rounded-lg text-sm font-semibold ${
                                            activePublicTab === 'info' ? 'bg-[#5390d9] text-white' : 'text-slate-600 hover:bg-white'
                                        }`}
                                    >
                                        Información pública
                                    </button>
                                    <button
                                        onClick={() => setActivePublicTab('applicants')}
                                        className={`px-5 py-2.5 rounded-lg text-sm font-semibold ${
                                            activePublicTab === 'applicants' ? 'bg-[#5390d9] text-white' : 'text-slate-600 hover:bg-white'
                                        }`}
                                    >
                                        Empresas postulantes
                                    </button>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        onClick={() => void handleOpenBases()}
                                        disabled={isOpeningBases}
                                        className="px-5 py-3 rounded-xl text-sm font-bold transition-all border border-[#7400b8]/25 text-[#7400b8] bg-white hover:bg-[#7400b8]/10 disabled:opacity-60 disabled:cursor-not-allowed"
                                    >
                                        {isOpeningBases ? 'Abriendo...' : 'Ver Bases'}
                                    </button>
                                    <button
                                        onClick={() => void handleOpenApplicationForm()}
                                        className="px-6 py-3 rounded-xl text-sm font-bold transition-all border border-transparent bg-linear-to-r from-[#7400b8] to-[#5390d9] text-white shadow-lg shadow-[#7400b8]/25 hover:brightness-105"
                                    >
                                        {isOpeningApplicationForm ? 'Abriendo...' : 'Postular'}
                                    </button>
                                </div>
                            </div>

                            {publicBasesError && (
                                <div className="mb-6 rounded-xl px-4 py-3 text-sm border bg-amber-50 text-amber-700 border-amber-200">
                                    {publicBasesError}
                                </div>
                            )}

                            {publicApplyError && (
                                <div className="mb-6 rounded-xl px-4 py-3 text-sm border bg-amber-50 text-amber-700 border-amber-200">
                                    {publicApplyError}
                                </div>
                            )}

                            {activePublicTab === 'info' && (
                                <div className="grid lg:grid-cols-3 gap-6">
                                    <div className="lg:col-span-2 bg-slate-50 border border-slate-200 rounded-2xl p-6">
                                        <h2 className="text-lg font-bold text-slate-800 mb-3">Descripción</h2>
                                        <p className="text-slate-600 leading-relaxed">{convocatoria.info}</p>
                                    </div>
                                    <div className="space-y-6">
                                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6">
                                            <h3 className="text-sm font-bold uppercase text-slate-500 tracking-wider mb-4">Fechas de postulación</h3>
                                            <div className="space-y-3 text-sm text-slate-700">
                                                <p>
                                                    <span className="text-slate-500">Apertura:</span> <strong>{convocatoria.startDate}</strong>
                                                </p>
                                                <p>
                                                    <span className="text-slate-500">Cierre:</span> <strong>{convocatoria.endDate}</strong>
                                                </p>
                                            </div>
                                        </div>

                                        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6">
                                            <h3 className="text-sm font-bold uppercase text-slate-500 tracking-wider mb-2">Límite beneficiarios</h3>
                                            <p className="text-2xl font-bold text-slate-800">{convocatoria.participantCount} empresas</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activePublicTab === 'applicants' && (
                                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {publicApplicantNames.length > 0 ? publicApplicantNames.map(name => (
                                        <div key={name} className="bg-slate-50 border border-slate-200 rounded-xl p-5">
                                            <p className="text-sm text-slate-500 mb-1">Empresa postulante</p>
                                            <p className="font-bold text-slate-800">{name}</p>
                                        </div>
                                    )) : (
                                        <div className="text-slate-500">Aún no hay empresas postulantes.</div>
                                    )}
                                </div>
                            )}

                            {activePublicTab === 'apply' && (
                                <form onSubmit={handleSubmitApplication} className="grid md:grid-cols-2 gap-5">
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Nombre de empresa</label>
                                        <input
                                            required
                                            value={applyDraft.companyName}
                                            onChange={(event) => setApplyDraft(prev => ({ ...prev, companyName: event.target.value }))}
                                            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#5390d9] focus:ring-2 focus:ring-[#5390d9]/15"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Email de contacto</label>
                                        <input
                                            type="email"
                                            required
                                            value={applyDraft.email}
                                            onChange={(event) => setApplyDraft(prev => ({ ...prev, email: event.target.value }))}
                                            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#5390d9] focus:ring-2 focus:ring-[#5390d9]/15"
                                        />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Resumen del proyecto</label>
                                        <textarea
                                            required
                                            rows={4}
                                            value={applyDraft.projectSummary}
                                            onChange={(event) => setApplyDraft(prev => ({ ...prev, projectSummary: event.target.value }))}
                                            className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#5390d9] focus:ring-2 focus:ring-[#5390d9]/15"
                                        />
                                    </div>
                                    <div className="md:col-span-2 flex justify-end">
                                        <button type="submit" className="px-7 py-3 rounded-xl bg-linear-to-r from-[#5390d9] to-[#4ea8de] text-white font-bold hover:shadow-lg transition-all">
                                            Enviar postulación
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>

        {isContactModalOpen && (
            <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
                <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl p-6">
                    <div className="flex items-start justify-between gap-3 mb-4">
                        <div>
                            <h3 className="text-lg font-bold text-slate-800">Información de contacto</h3>
                            <p className="text-sm text-slate-500 mt-1">Agrega los datos del contacto principal para enviar la postulación.</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsContactModalOpen(false)}
                            className="h-8 w-8 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
                            aria-label="Cerrar"
                        >
                            ×
                        </button>
                    </div>

                    <div className="space-y-4">
                        <div>
                            <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Nombre de contacto</label>
                            <input
                                value={contactDraft.name}
                                onChange={(event) => setContactDraft((prev) => ({ ...prev, name: event.target.value }))}
                                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#5390d9] focus:ring-2 focus:ring-[#5390d9]/15"
                                placeholder="Nombre completo"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Email de contacto</label>
                            <input
                                type="email"
                                value={contactDraft.email}
                                onChange={(event) => setContactDraft((prev) => ({ ...prev, email: event.target.value }))}
                                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#5390d9] focus:ring-2 focus:ring-[#5390d9]/15"
                                placeholder="contacto@empresa.com"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Teléfono de contacto</label>
                            <input
                                value={contactDraft.phone}
                                onChange={(event) => setContactDraft((prev) => ({ ...prev, phone: event.target.value }))}
                                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#5390d9] focus:ring-2 focus:ring-[#5390d9]/15"
                                placeholder="+56 9 1234 5678"
                            />
                        </div>
                    </div>

                    <div className="mt-6 flex flex-wrap justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setIsContactModalOpen(false)}
                            className="px-4 py-2.5 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50"
                        >
                            Cancelar
                        </button>
                        <button
                            type="button"
                            onClick={handleConfirmContactAndSubmit}
                            className="px-5 py-2.5 rounded-lg bg-linear-to-r from-[#5390d9] to-[#4ea8de] text-white font-semibold hover:shadow-lg"
                        >
                            Confirmar y enviar
                        </button>
                    </div>
                </div>
            </div>
        )}
        </>
    );
};