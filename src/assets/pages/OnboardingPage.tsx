import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { apiService } from '../../services/api';
import { useAuth } from '../../context/useAuth';

// --- CLAVES PARA EL LOCALSTORAGE ---
const DRAFT_RESPONSES_KEY = 'onboarding_draft_responses';
const DRAFT_STEP_KEY = 'onboarding_draft_step';

const buildDraftStorageKey = (baseKey: string, scopeKey?: string | null) => {
    if (!scopeKey) return baseKey;
    return `${baseKey}__${encodeURIComponent(scopeKey)}`;
};

const buildDraftScope = (accountScope?: string | null, companyScope?: string | null) => {
    const accountPart = accountScope?.trim() || '';
    const companyPart = companyScope?.trim() || '';

    if (accountPart && companyPart) return `${accountPart}::${companyPart}`;
    return accountPart || companyPart || null;
};

const getCompanyPrefillSource = (payload: unknown): AccountCompany | null => {
    if (!payload || typeof payload !== 'object') return null;

    if (Array.isArray(payload)) {
        return (payload[0] as AccountCompany | undefined) ?? null;
    }

    const data = payload as Record<string, unknown>;
    if (Array.isArray(data.data)) {
        return (data.data[0] as AccountCompany | undefined) ?? null;
    }

    if (Array.isArray(data.items)) {
        return (data.items[0] as AccountCompany | undefined) ?? null;
    }

    return data as AccountCompany;
};

// --- MAPEOS DE MERCADO / RUBRO ---
const MARKET_MAPPING: Record<string, string> = {
    "Tecnología & Software — Herramientas y plataformas digitales para pymes y empresas (apps, SaaS, soluciones a medida).": "Tecnología & Software",
    "Ciencia & Biotecnología — Investigación aplicada y bioinnovación con aplicación comercial.": "Ciencia & Biotecnología",
    "Fintech & Servicios Financieros — Pagos, gestión financiera y productos digitales para negocios de cualquier tamaño.": "Fintech & Servicios Financieros",
    "Industria, Energía & Proveedores — Minería, manufactura, energía y servicios industriales que soportan cadenas productivas.": "Industria, Energía & Proveedores",
    "AgTech & Alimentación — Tecnología y procesos para producción agrícola y alimentaria, desde pequeños productores a agroindustrias.": "AgTech & Alimentación",
    "Comercio, Retail & Logística — Comercio físico o digital y operaciones logísticas pensadas para pymes y cadenas.": "Comercio, Retail & Logística",
    "Impacto & Sostenibilidad — Proyectos sociales, ambientales y empresas con propósito.": "Impacto & Sostenibilidad",
    "Servicios Profesionales & Consultoría — Asesoría, diseño, desarrollo y exportación de servicios profesionales.": "Servicios Profesionales"
};

// Diccionario inverso para pre-rellenar el formulario si viene de la BD
const REVERSE_MARKET_MAPPING: Record<string, string> = {
    "Tecnología & Software": "Tecnología & Software — Herramientas y plataformas digitales para pymes y empresas (apps, SaaS, soluciones a medida).",
    "Ciencia & Biotecnología": "Ciencia & Biotecnología — Investigación aplicada y bioinnovación con aplicación comercial.",
    "Fintech & Servicios Financieros": "Fintech & Servicios Financieros — Pagos, gestión financiera y productos digitales para negocios de cualquier tamaño.",
    "Industria, Energía & Proveedores": "Industria, Energía & Proveedores — Minería, manufactura, energía y servicios industriales que soportan cadenas productivas.",
    "AgTech & Alimentación": "AgTech & Alimentación — Tecnología y procesos para producción agrícola y alimentaria, desde pequeños productores a agroindustrias.",
    "Comercio, Retail & Logística": "Comercio, Retail & Logística — Comercio físico o digital y operaciones logísticas pensadas para pymes y cadenas.",
    "Impacto & Sostenibilidad": "Impacto & Sostenibilidad — Proyectos sociales, ambientales y empresas con propósito.",
    "Servicios Profesionales": "Servicios Profesionales & Consultoría — Asesoría, diseño, desarrollo y exportación de servicios profesionales."
};

// --- DICCIONARIO DE REGIONES Y COMUNAS DE CHILE ---
const REGION_COMUNAS_MAP: Record<string, string[]> = {
    "Región XV - Arica y Parinacota": ["Arica", "Camarones", "General Lagos", "Putre"],
    "Región I - Tarapacá": ["Alto Hospicio", "Camiña", "Colchane", "Huara", "Iquique", "Pica", "Pozo Almonte"],
    "Región II - Antofagasta": ["Antofagasta", "Calama", "María Elena", "Mejillones", "Ollagüe", "San Pedro de Atacama", "Sierra Gorda", "Taltal", "Tocopilla"],
    "Región III - Atacama": ["Alto del Carmen", "Caldera", "Chañaral", "Copiapó", "Diego de Almagro", "Freirina", "Huasco", "Tierra Amarilla", "Vallenar"],
    "Región IV - Coquimbo": ["Andacollo", "Canela", "Combarbalá", "Coquimbo", "Illapel", "La Higuera", "La Serena", "Los Vilos", "Monte Patria", "Ovalle", "Paihuano", "Punitaqui", "Río Hurtado", "Salamanca", "Vicuña"],
    "Región V - Valparaíso": [
        "Algarrobo", "Cabildo", "Calle Larga", "Calera", "Cartagena", "Casablanca", "Catemu", "Concón", "El Quisco",
        "El Tabo", "Hijuelas", "Isla de Pascua", "Juan Fernández", "La Cruz", "La Ligua", "Limache", "Llaillay",
        "Los Andes", "Nogales", "Olmué", "Panquehue", "Papudo", "Petorca", "Puchuncaví", "Putaendo", "Quillota",
        "Quilpué", "Quintero", "Rinconada", "San Antonio", "San Esteban", "San Felipe", "Santa María",
        "Santo Domingo", "Valparaíso", "Villa Alemana", "Viña del Mar", "Zapallar"
    ],
    "Región RM - Metropolitana de Santiago": [
        "Alhué", "Buin", "Calera de Tango", "Cerrillos", "Cerro Navia", "Colina", "Conchalí", "Curacaví",
        "El Bosque", "El Monte", "Estación Central", "Huechuraba", "Independencia", "Isla de Maipo",
        "La Cisterna", "La Florida", "La Granja", "La Pintana", "La Reina", "Lampa", "Las Condes",
        "Lo Barnechea", "Lo Espejo", "Lo Prado", "Macul", "Maipú", "María Pinto", "Melipilla", "Ñuñoa",
        "Padre Hurtado", "Paine", "Pedro Aguirre Cerda", "Peñaflor", "Peñalolén", "Pirque", "Providencia",
        "Pudahuel", "Puente Alto", "Quilicura", "Quinta Normal", "Recoleta", "Renca", "San Bernardo",
        "San Joaquín", "San José de Maipo", "San Miguel", "San Pedro", "San Ramón", "Santiago",
        "Talagante", "Tiltil", "Vitacura"
    ],
    "Región VI - Libertador General Bernardo O'Higgins": [
        "Chépica", "Chimbarongo", "Codegua", "Coinco", "Coltauco", "Doñihue", "Graneros", "La Estrella",
        "Las Cabras", "Litueche", "Lolol", "Machalí", "Malloa", "Marchihue", "Mostazal", "Nancagua",
        "Navidad", "Olivar", "Palmilla", "Paredones", "Peralillo", "Peumo", "Pichidegua", "Pichilemu",
        "Placilla", "Pumanque", "Quinta de Tilcoco", "Rancagua", "Rengo", "Requínoa", "San Fernando",
        "San Vicente", "Santa Cruz"
    ],
    "Región VII - Maule": [
        "Cauquenes", "Chanco", "Colbún", "Constitución", "Curepto", "Curicó", "Empedrado", "Hualañé",
        "Licantén", "Linares", "Longaví", "Maule", "Molina", "Pelarco", "Pelluhue", "Pencahue",
        "Parral", "Rauco", "Retiro", "Río Claro", "Romeral", "Sagrada Familia", "San Clemente",
        "San Javier", "San Rafael", "Talca", "Teno", "Vichuquén", "Villa Alegre", "Yerbas Buenas"
    ],
    "Región XVI - Ñuble": [
        "Bulnes", "Chillán", "Chillán Viejo", "Cobquecura", "Coelemu", "Coihueco", "El Carmen",
        "Ninhue", "Ñiquén", "Pemuco", "Pinto", "Portezuelo", "Quillón", "Quirihue", "Ránquil",
        "San Carlos", "San Fabián", "San Ignacio", "San Nicolás", "Treguaco", "Yungay"
    ],
    "Región VIII - Biobío": [
        "Alto Biobío", "Antuco", "Arauco", "Cabrero", "Cañete", "Chiguayante", "Concepción",
        "Contulmo", "Coronel", "Curanilahue", "Florida", "Hualpén", "Hualqui", "Laja", "Lebu",
        "Lota", "Los Álamos", "Los Ángeles", "Mulchén", "Nacimiento", "Negrete", "Penco",
        "Quilaco", "Quilleco", "San Pedro de la Paz", "San Rosendo", "Santa Bárbara",
        "Santa Juana", "Talcahuano", "Tirúa", "Tomé", "Tucapel", "Yumbel"
    ],
    "Región IX - La Araucanía": [
        "Angol", "Carahue", "Cholchol", "Collipulli", "Cunco", "Curacautín", "Curarrehue",
        "Ercilla", "Freire", "Galvarino", "Gorbea", "Lautaro", "Loncoche", "Lonquimay",
        "Los Sauces", "Lumaco", "Melipeuco", "Nueva Imperial", "Padre las Casas", "Perquenco",
        "Pitrufquén", "Pucón", "Purén", "Renaico", "Saavedra", "Teodoro Schmidt", "Temuco",
        "Toltén", "Traiguén", "Victoria", "Vilcún", "Villarrica"
    ],
    "Región XIV - Los Ríos": [
        "Corral", "Futrono", "Lago Ranco", "Lanco", "La Unión", "Los Lagos",
        "Máfil", "Mariquina", "Paillaco", "Panguipulli", "Río Bueno", "Valdivia"
    ],
    "Región X - Los Lagos": [
        "Ancud", "Calbuco", "Castro", "Chaitén", "Chonchi", "Cochamó", "Curaco de Vélez",
        "Dalcahue", "Fresia", "Frutillar", "Futaleufú", "Hualaihué", "Llanquihue",
        "Los Muermos", "Maullín", "Osorno", "Palena", "Puerto Montt", "Puerto Octay",
        "Puerto Varas", "Puqueldón", "Purranque", "Puyehue", "Queilén", "Quellón",
        "Quemchi", "Quinchao", "Río Negro", "San Juan de la Costa", "San Pablo"
    ],
    "Región XI - Aysén": [
        "Aysén", "Chile Chico", "Cisnes", "Cochrane", "Coyhaique",
        "Guaitecas", "Lago Verde", "O'Higgins", "Río Ibáñez", "Tortel"
    ],
    "Región XII - Magallanes": [
        "Antártica", "Cabo de Hornos", "Laguna Blanca", "Natales",
        "Porvenir", "Primavera", "Punta Arenas", "Río Verde",
        "San Gregorio", "Timaukel", "Torres del Paine"
    ]
};

// --- INTERFACES NORMALIZADAS ---
interface Section {
    section_id: number;
    name: string;
    description: string;
    order: number;
}

interface ShowIf {
    question_id: number;
    value: string;
}

interface Question {
    question_id: number;
    section_id: number;
    text: string;
    type: 'text' | 'multiple-choice' | 'checkbox' | 'number' | 'comuna-select' | 'file' | 'date';
    options: string[];
    order: number;
    etapas_aplicables: string[];
    placeholder?: string;
    max_characters?: number;
    show_if?: ShowIf;
    required: boolean;
}

interface FormTemplate {
    form_template_id: string;
    title: string;
    description: string | null;
    sections: Section[];
    questions: Question[];
}

interface DecodedToken {
    accountId?: string;
    id?: string;
    sub?: string;
    platformRole?: string;
    [key: string]: unknown;
}

interface RawSection {
    section_id?: number;
    sectionId?: number;
    section_title?: string;
    title?: string;
    description?: string;
    order?: number;
}

interface RawQuestion {
    question_id?: number;
    questionId?: number;
    section_id?: number;
    sectionId?: number;
    text?: string;
    type?: string;
    options?: unknown;
    order?: number;
    etapas_aplicables?: unknown;
    etapasAplicables?: unknown;
    placeholder?: string;
    max_characters?: number;
    maxCharacters?: number;
    show_if?: { question_id?: number; questionId?: number; value?: string };
    showIf?: { question_id?: number; questionId?: number; value?: string };
    required?: boolean;
}

interface PublicInfo {
    femaleLeadership?: string;
    serviceOffered?: string;
    operatingRegion?: string;
    operatingCommune?: string;
    investmentReason?: string;
    liderazgoFemenino?: string;
    servicioOfrecido?: string;
    regionOperaciones?: string;
    comunaOperaciones?: string;
    motivoInversion?: string;
    business_phase?: string;
    businessPhase?: string;
    company_market?: string; 
    companyMarket?: string;  
    [key: string]: string | undefined;
}

interface AccountCompany {
    company_id?: string;
    id?: string;
    company_name?: string;
    name?: string;
    business_phase?: string;
    businessPhase?: string;
    company_rut?: string;
    rut?: string;
    public_info?: PublicInfo;
    public_profile?: PublicInfo;
    publicProfile?: PublicInfo;
}

interface CreateCompanyPayload {
    name: string;
    rut?: string;
    company_rut?: string;
}

interface LatestOnboardingAnswer {
    questionId?: number;
    question_id?: number;
    question?: string;
    text?: string;
    answer?: unknown;
    value?: unknown;
}

interface LatestOnboardingSubmission {
    id?: string;
    formId?: string;
    form_id?: string;
    formTemplateId?: string;
    form_template_id?: string;
    submittedAt?: string;
    createdAt?: string;
    updatedAt?: string;
    answers?: LatestOnboardingAnswer[];
}

interface LatestOnboardingPayload {
    latestOnboarding?: LatestOnboardingSubmission | null;
    currentOnboardingTemplate?: unknown;
    current_onboarding_template?: unknown;
    requiresNewOnboarding?: boolean;
    requires_new_onboarding?: boolean;
}

const parseArrayData = (val: unknown): string[] => {
    if (!val) return [];
    if (Array.isArray(val)) return val;
    if (typeof val === 'string') {
        const cleanStr = val.replace(/^\{/, '[').replace(/\}$/, ']').replace(/"/g, '"');
        try {
            const parsed = JSON.parse(cleanStr);
            if (Array.isArray(parsed)) return parsed;
        } catch {
            return val.replace(/[{}]/g, '').split(',').map(s => s.trim()).filter(Boolean);
        }
    }
    return [];
};

const parseBooleanLike = (value: unknown): boolean => {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value === 1;
    if (typeof value === 'string') {
        const normalized = value.trim().toLowerCase();
        if (['true', '1', 'yes', 'y', 'si', 's'].includes(normalized)) return true;
        if (['false', '0', 'no', 'n', 'null', 'undefined', ''].includes(normalized)) return false;
    }
    return Boolean(value);
};

const formatISODateToDDMMYY = (rawValue: string): string => {
    const match = rawValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return rawValue;

    const [, year, month, day] = match;
    return `${day}/${month}/${year.slice(-2)}`;
};

const formatDDMMYYToISODate = (rawValue: string): string => {
    const match = rawValue.match(/^(\d{2})\/(\d{2})\/(\d{2})$/);
    if (!match) return rawValue;

    const [, day, month, year2d] = match;
    const yy = Number(year2d);
    const currentYY = new Date().getFullYear() % 100;
    const fullYear = yy <= currentYY + 1 ? 2000 + yy : 1900 + yy;

    return `${fullYear}-${month}-${day}`;
};

const normalizeDateResponses = (
    inputResponses: Record<string, string | string[] | File>,
    questions: Question[]
): Record<string, string | string[] | File> => {
    const dateQuestionIds = new Set(
        questions
            .filter((q) => q.type === 'date')
            .map((q) => String(q.question_id))
    );

    if (dateQuestionIds.size === 0) return inputResponses;

    const normalized: Record<string, string | string[] | File> = { ...inputResponses };
    Object.entries(normalized).forEach(([questionId, value]) => {
        if (!dateQuestionIds.has(questionId)) return;
        if (typeof value !== 'string') return;
        normalized[questionId] = formatDDMMYYToISODate(value);
    });

    return normalized;
};

const normalizeLatestOnboardingPayload = (payload: unknown): LatestOnboardingPayload => {
    if (!payload || typeof payload !== 'object') return {};

    const root = payload as Record<string, unknown>;
    const data = (root.data && typeof root.data === 'object' ? root.data : root) as Record<string, unknown>;

    return {
        latestOnboarding: (data.latestOnboarding || data.latest_onboarding || null) as LatestOnboardingSubmission | null,
        currentOnboardingTemplate: data.currentOnboardingTemplate || data.current_onboarding_template || null,
        current_onboarding_template: data.current_onboarding_template || data.currentOnboardingTemplate || null,
        requiresNewOnboarding: parseBooleanLike(data.requiresNewOnboarding ?? data.requires_new_onboarding),
        requires_new_onboarding: parseBooleanLike(data.requires_new_onboarding ?? data.requiresNewOnboarding)
    };
};

const normalizeOnboardingAnswerValue = (value: unknown): string | string[] => {
    if (Array.isArray(value)) return value.map((item) => String(item));
    return String(value ?? '');
};

const unwrapTemplateObject = (payload: unknown): Record<string, unknown> | null => {
    if (!payload || typeof payload !== 'object') return null;

    const root = payload as Record<string, unknown>;
    const data = root.data && typeof root.data === 'object' ? (root.data as Record<string, unknown>) : root;
    const nestedTemplate = data.currentOnboardingTemplate || data.current_onboarding_template;

    if (nestedTemplate && typeof nestedTemplate === 'object') {
        const templateObject = nestedTemplate as Record<string, unknown>;
        return (templateObject.data && typeof templateObject.data === 'object')
            ? (templateObject.data as Record<string, unknown>)
            : templateObject;
    }

    return data;
};

const toArray = <T,>(value: unknown): T[] => Array.isArray(value) ? value as T[] : [];

const hasTemplateStructure = (value: unknown): value is Record<string, unknown> => {
    if (!value || typeof value !== 'object') return false;
    const obj = value as Record<string, unknown>;
    return Array.isArray(obj.sections) || Array.isArray(obj.questions);
};

export const OnboardingPage = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { token } = useAuth();
    const companyIdQuery = useMemo(() => new URLSearchParams(location.search).get('companyId')?.trim() || '', [location.search]);
    const accountIdQuery = useMemo(() => new URLSearchParams(location.search).get('accountId')?.trim() || '', [location.search]);

    const currentAccountId = useMemo(() => {
        if (!token) return '';

        try {
            const decodedToken = jwtDecode<DecodedToken>(token);
            return String(decodedToken.accountId || decodedToken.id || decodedToken.sub || '').trim();
        } catch {
            return '';
        }
    }, [token]);

    const [templateId, setTemplateId] = useState<string | null>(null);
    const [template, setTemplate] = useState<FormTemplate | null>(null);
    const [responses, setResponses] = useState<Record<string, string | string[] | File>>({});
    const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
    const [existingCompanyId, setExistingCompanyId] = useState<string | null>(null);
    const [createdCompanyId, setCreatedCompanyId] = useState<string | null>(null);
    const [existingOnboardingFormId, setExistingOnboardingFormId] = useState<string | null>(null);
    const [requiresNewOnboarding, setRequiresNewOnboarding] = useState(false);

    const draftStorageScope = useMemo(() => buildDraftScope(currentAccountId || accountIdQuery, companyIdQuery || existingCompanyId), [currentAccountId, accountIdQuery, companyIdQuery, existingCompanyId]);

    useEffect(() => {
        document.title = "Onboarding";
    }, [companyIdQuery, accountIdQuery, currentAccountId]);

    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [isCompleted, setIsCompleted] = useState(false);
    const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, [currentSectionIndex]);

    const isSuccessPreview = useMemo(() => {
        if (!import.meta.env.DEV) return false;
        const params = new URLSearchParams(location.search);
        return params.get('successPreview') === '1';
    }, [location.search]);

    const isEditMode = useMemo(() => {
        const params = new URLSearchParams(location.search);
        return params.get('edit') === '1';
    }, [location.search]);

    // GUARDIA: Si el onboarding ya fue completado y no requiere uno nuevo, redirigir al perfil
    useEffect(() => {
        if (!isLoading && !isCompleted && !isSuccessPreview && !isEditMode && !requiresNewOnboarding && !!existingOnboardingFormId && !!existingCompanyId) {
            navigate(`/profile/${existingCompanyId}`);
        }
    }, [isLoading, isCompleted, isSuccessPreview, isEditMode, requiresNewOnboarding, existingOnboardingFormId, existingCompanyId, navigate]);

    // 1. CARGAR Y NORMALIZAR EL TEMPLATE DESDE LA API
    useEffect(() => {
        const fetchTemplateAndCompany = async () => {
            try {
                setError(null);

                let TEMPLATE_ID = '';
                let data: unknown = null;
                const latestPrefilled: Record<string, string | string[] | File> = {};
                let resolvedDraftScope: string | null = buildDraftScope(currentAccountId || accountIdQuery, companyIdQuery);

                try {
                    const latestResponse = await apiService.getLatestOnboarding({
                        companyId: companyIdQuery || undefined,
                        accountId: accountIdQuery || undefined
                    });
                    console.log('Respuesta del onboarding más reciente:', latestResponse);
                    const latestPayload = normalizeLatestOnboardingPayload(latestResponse);

                    setRequiresNewOnboarding(
                        latestPayload.requiresNewOnboarding
                        ?? latestPayload.requires_new_onboarding
                        ?? false
                    );

                    const latestForm = latestPayload.latestOnboarding;
                    const latestFormId = String(latestForm?.id ?? latestForm?.formId ?? latestForm?.form_id ?? '').trim();
                    setExistingOnboardingFormId(latestFormId || null);

                    const currentTemplate = unwrapTemplateObject(latestPayload.currentOnboardingTemplate || latestPayload.current_onboarding_template);
                    const latestFormTemplate = latestForm && typeof latestForm === 'object'
                        ? latestForm as Record<string, unknown>
                        : null;

                    if (!latestPayload.requiresNewOnboarding && hasTemplateStructure(latestFormTemplate)) {
                        data = latestFormTemplate;
                    } else if (hasTemplateStructure(currentTemplate)) {
                        data = currentTemplate;
                    } else if (hasTemplateStructure(latestFormTemplate)) {
                        data = latestFormTemplate;
                    }

                    if (Array.isArray(latestForm?.answers) && latestForm.answers.length > 0) {
                        latestForm.answers.forEach((answer) => {
                            const questionId = String(answer.questionId ?? answer.question_id ?? '').trim();
                            if (!questionId) return;
                            latestPrefilled[questionId] = normalizeOnboardingAnswerValue(answer.answer ?? answer.value);
                        });
                    }
                } catch (latestError) {
                    console.warn('No se pudo cargar el onboarding más reciente:', latestError);
                }

                if (!data) {
                    const res_id = await apiService.getFormTemplateFeatureKey('company_onboarding');
                    TEMPLATE_ID = res_id.formTemplateId;
                    const res = await apiService.getFormTemplate(TEMPLATE_ID);
                    data = res.data || res;
                } else {
                    const templateObject = data as Record<string, unknown>;
                    TEMPLATE_ID = String(
                        templateObject.form_template_id
                        || templateObject.formTemplateId
                        || templateObject.id
                        || templateObject.templateId
                        || ''
                    );
                }

                setTemplateId(TEMPLATE_ID);

                let rawSections: RawSection[] = [];
                let rawQuestions: RawQuestion[] = [];

                if (Array.isArray(data)) {
                    if (Array.isArray(data[0])) rawQuestions = data[0];
                    if (Array.isArray(data[1])) {
                        rawSections = Array.isArray(data[1][0]) ? data[1][0] : data[1];
                    }
                } else {
                    const dataObject = data as Record<string, unknown>;
                    rawQuestions = toArray<RawQuestion>(dataObject.questions);
                    rawSections = toArray<RawSection>(dataObject.sections);
                }

                if (rawSections.length === 0 && rawQuestions.length > 0) {
                    rawSections = [{
                        section_id: 1,
                        section_title: 'Formulario',
                        description: '',
                        order: 1
                    }];
                    rawQuestions = rawQuestions.map((question) => ({
                        ...question,
                        section_id: question.section_id ?? 1
                    }));
                }

                const normalizedSections: Section[] = rawSections.map((s: RawSection) => ({
                    section_id: Number(s.section_id ?? s.sectionId ?? 0),
                    name: s.section_title ?? s.title ?? `Sección ${s.order}`,
                    description: s.description ?? '',
                    order: Number(s.order ?? 0)
                })).sort((a: Section, b: Section) => a.order - b.order);

                const normalizedQuestions: Question[] = rawQuestions.map((q: RawQuestion) => {
                    const rawShowIf = q.show_if || q.showIf;
                    const parsedShowIf = rawShowIf
                        ? {
                            question_id: rawShowIf.question_id ?? rawShowIf.questionId ?? 0,
                            value: rawShowIf.value ?? ''
                        }
                        : undefined;

                    return {
                        question_id: Number(q.questionId ?? q.question_id ?? 0),
                        section_id: Number(q.section_id ?? q.sectionId ?? 0),
                        text: q.text ?? 'Pregunta sin texto',
                        type: (q.type as Question['type']) ?? 'text',
                        options: parseArrayData(q.options),
                        order: Number(q.order ?? 0),
                        etapas_aplicables: parseArrayData(q.etapas_aplicables ?? q.etapasAplicables),
                        placeholder: q.placeholder || undefined,
                        max_characters: q.max_characters ? Number(q.max_characters) : undefined,
                        show_if: parsedShowIf,
                        required: q.required !== false
                    };
                }).sort((a: Question, b: Question) => {
                    if (a.section_id !== b.section_id) return a.section_id - b.section_id;
                    return a.order - b.order;
                });

                setTemplate({
                    form_template_id: String((data as Record<string, unknown>).form_template_id ?? (data as Record<string, unknown>).formTemplateId ?? TEMPLATE_ID),
                    title: String((data as Record<string, unknown>).title ?? 'Formulario de Onboarding'),
                    description: (data as Record<string, unknown>).description !== undefined ? String((data as Record<string, unknown>).description ?? '') : null,
                    sections: normalizedSections,
                    questions: normalizedQuestions
                });

                // Variable para almacenar datos pre-cargados
                let prefilled: Record<string, string | string[] | File> = { ...latestPrefilled };

                // BÚSQUEDA DE EMPRESA EXISTENTE (Auto-rellenado)
                try {
                    const companyRes = companyIdQuery
                        ? await apiService.getCompanyById(companyIdQuery)
                        : await apiService.getAccountCompanies();
                    const responseData = companyRes.data || companyRes;
                    const prefillCompany = getCompanyPrefillSource(responseData);

                    if (prefillCompany) {
                        setExistingCompanyId(prefillCompany.company_id || prefillCompany.id || null);

                        if ((prefillCompany.company_name || prefillCompany.name) && !prefilled["1"]) {
                            prefilled["1"] = String(prefillCompany.company_name || prefillCompany.name);
                        }

                        const companyRut = prefillCompany.company_rut || prefillCompany.rut;
                        if (companyRut) {
                            if (!prefilled["19"]) prefilled["19"] = String(companyRut);
                            if (!prefilled["18"]) prefilled["18"] = "Sí, como empresa (SpA, EIRL, Sociedad, etc.)";
                        }

                        const publicInfo = prefillCompany.public_profile || prefillCompany.public_info || prefillCompany.publicProfile;

                        const phase = prefillCompany.business_phase || prefillCompany.businessPhase || (publicInfo && (publicInfo.business_phase || publicInfo.businessPhase));
                        if (phase && !prefilled["2"]) {
                            prefilled["2"] = String(phase);
                        }

                        if (publicInfo) {
                            const femaleLeadership = publicInfo.femaleLeadership || publicInfo.liderazgoFemenino;
                            const companyMarketShort = publicInfo.companyMarket || publicInfo.company_market; // DB returns short
                            const serviceOffered = publicInfo.serviceOffered || publicInfo.servicioOfrecido;
                            const operatingRegion = publicInfo.operatingRegion || publicInfo.regionOperaciones;
                            const operatingCommune = publicInfo.operatingCommune || publicInfo.comunaOperaciones;
                            const investmentReason = publicInfo.investmentReason || publicInfo.motivoInversion;

                            // MAPEO INVERSO PARA LA PREGUNTA 31 (De BD corta a Opción larga del Select)
                            if (companyMarketShort && !prefilled["31"]) {
                                prefilled["31"] = REVERSE_MARKET_MAPPING[companyMarketShort] || String(companyMarketShort);
                            }
                            
                            if (femaleLeadership && !prefilled["4"]) prefilled["4"] = String(femaleLeadership);
                            if (serviceOffered && !prefilled["7"]) prefilled["7"] = String(serviceOffered);
                            if (operatingRegion && !prefilled["13"]) prefilled["13"] = String(operatingRegion);
                            if (operatingCommune && !prefilled["14"]) prefilled["14"] = String(operatingCommune);
                            if (investmentReason && !prefilled["29"]) prefilled["29"] = String(investmentReason);
                        }

                        resolvedDraftScope = buildDraftScope(currentAccountId || accountIdQuery, prefillCompany.company_id || prefillCompany.id || null);
                    }
                } catch (e) {
                    console.warn("No se encontraron empresas previas:", e);
                }

                // RECUPERAR BORRADOR LOCAL (Sobrescribe los pre-rellenados si existe)
                const scopedDraftKey = buildDraftStorageKey(DRAFT_RESPONSES_KEY, resolvedDraftScope);
                const scopedStepKey = buildDraftStorageKey(DRAFT_STEP_KEY, resolvedDraftScope);
                const savedDraft = localStorage.getItem(scopedDraftKey);
                if (savedDraft) {
                    try {
                        const parsedDraft = JSON.parse(savedDraft);
                        prefilled = { ...prefilled, ...parsedDraft }; // Fusionamos el borrador
                    } catch (e) {
                        console.error("Error leyendo borrador:", e);
                    }
                }

                // Normalizar fechas DD/MM/AA para los campos de tipo date (input date requiere YYYY-MM-DD)
                prefilled = normalizeDateResponses(prefilled, normalizedQuestions);

                // Asignar todas las respuestas recuperadas
                setResponses(prev => ({ ...prev, ...prefilled }));

                // RECUPERAR EL PASO ACTUAL
                const savedStep = localStorage.getItem(scopedStepKey);
                if (savedStep) {
                    const parsedStep = parseInt(savedStep, 10);
                    if (!isNaN(parsedStep) && parsedStep >= 0 && parsedStep < normalizedSections.length) {
                        setCurrentSectionIndex(parsedStep);
                    }
                }

                // Normalizar fechas DD/MM/AA para los campos de tipo date (input date requiere YYYY-MM-DD)
                prefilled = normalizeDateResponses(prefilled, normalizedQuestions);

                // Asignar todas las respuestas recuperadas
                setResponses(prev => ({ ...prev, ...prefilled }));

            } catch (err: unknown) {
                setError('Ocurrió un error al cargar la plantilla desde el servidor.');
                if (err instanceof Error) console.error(err.message);
            } finally {
                setIsLoading(false);
            }
        };

        fetchTemplateAndCompany();
    }, [companyIdQuery, accountIdQuery, currentAccountId]);

    // --- GUARDADO AUTOMÁTICO EN LOCALSTORAGE ---
    useEffect(() => {
        if (isLoading) return; // No guardamos hasta que la data inicial esté cargada

        const scopedResponsesKey = buildDraftStorageKey(DRAFT_RESPONSES_KEY, draftStorageScope);
        const scopedStepKey = buildDraftStorageKey(DRAFT_STEP_KEY, draftStorageScope);
        
        if (Object.keys(responses).length > 0) {
            // Filtrar archivos (File) porque no se pueden serializar en JSON
            const serializableResponses: Record<string, string | string[]> = {};
            Object.entries(responses).forEach(([key, value]) => {
                if (!(value instanceof File)) {
                    serializableResponses[key] = value as string | string[];
                }
            });
            localStorage.setItem(scopedResponsesKey, JSON.stringify(serializableResponses));
        }
        localStorage.setItem(scopedStepKey, currentSectionIndex.toString());
    }, [responses, currentSectionIndex, isLoading, draftStorageScope]);

    // 2. IDENTIFICAR PREGUNTAS CLAVE
    const COMPANY_TYPE_QUESTION_ID: string | null = null;
    const COMPANY_AGE_QUESTION_ID: string | null = null;

    const { companyNameQuestionIdStr, stageQuestionIdStr, marketQuestionIdStr, rutQuestionIdStr } = useMemo(() => {
        if (!template || template.questions.length === 0) {
            return { companyNameQuestionIdStr: null, stageQuestionIdStr: null, marketQuestionIdStr: null, rutQuestionIdStr: null };
        }
        return {
            companyNameQuestionIdStr: "1",
            stageQuestionIdStr: "2",
            marketQuestionIdStr: "31", // Pregunta del Rubro
            rutQuestionIdStr: "19"
        };
    }, [template]);

    // 3. MAPEO DE ETAPAS
    const selectedStage = useMemo(() => {
        if (!stageQuestionIdStr) return null;
        const rawValue = responses[stageQuestionIdStr] as string;

        if (!rawValue) return null;

        const lowerVal = rawValue.toLowerCase();
        if (lowerVal.includes('idea')) return 'Idea';
        if (lowerVal.includes('venta') || lowerVal.includes('inicial')) return 'Ventas Iniciales';
        if (lowerVal.includes('crecimiento') || lowerVal.includes('escala')) return 'Crecimiento';

        return rawValue.trim().substring(0, 50);
    }, [responses, stageQuestionIdStr]);

    // 4. FILTRAR PREGUNTAS DE LA SECCIÓN
    const currentSectionQuestions = useMemo(() => {
        if (!template || !template.sections[currentSectionIndex]) return [];
        const currentSectionId = template.sections[currentSectionIndex].section_id;

        const sectionQuestions = template.questions.filter((q) => q.section_id === currentSectionId);

        const filteredQuestions = sectionQuestions.filter(q => {
            const qIdStr = String(q.question_id);
            if (qIdStr === companyNameQuestionIdStr || qIdStr === stageQuestionIdStr || qIdStr === marketQuestionIdStr) return true;

            const etapas = q.etapas_aplicables;
            if (etapas.length > 0 && selectedStage && !etapas.includes(selectedStage)) {
                return false;
            }

            if (q.show_if) {
                let depId = q.show_if.question_id;
                if (depId === 1 && q.show_if.value.includes("empresa")) {
                    depId = 18;
                }

                const dependencyValue = responses[String(depId)];
                if (dependencyValue !== q.show_if.value) {
                    return false;
                }
            }

            return true;
        });

        return filteredQuestions.length > 0 ? filteredQuestions : sectionQuestions;
    }, [template, currentSectionIndex, selectedStage, companyNameQuestionIdStr, stageQuestionIdStr, marketQuestionIdStr, responses]);

    const handleInputChange = (questionIdStr: string, value: string | string[] | File) => {
        setResponses(prev => ({
            ...prev,
            [questionIdStr]: value
        }));
    };

    // 6. SUBMIT DEL FORMULARIO
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (currentSectionIndex < (template?.sections.length || 1) - 1) {
            setCurrentSectionIndex(prev => prev + 1);
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            if (!token) throw new Error("No hay sesión activa");
            const decodedToken = jwtDecode<DecodedToken>(token);
            const realAccountId = decodedToken.accountId || decodedToken.id || decodedToken.sub;
            const isSuperAdmin = decodedToken.platformRole === 'SuperAdmin';

            if (!realAccountId) throw new Error("El token no contiene el ID de la cuenta");

            if (accountIdQuery && !isSuperAdmin && accountIdQuery !== realAccountId) {
                throw new Error("No tienes permisos para actualizar onboarding de otra cuenta");
            }

            const targetAccountId = isSuperAdmin
                ? (accountIdQuery || realAccountId)
                : realAccountId;

            if (!targetAccountId) throw new Error("No se pudo determinar el ID de la cuenta");

            const companyNameRaw = companyNameQuestionIdStr ? responses[companyNameQuestionIdStr] : null;
            const companyName = typeof companyNameRaw === 'string' ? companyNameRaw.trim() : '';

            const companyRutRaw = rutQuestionIdStr ? responses[rutQuestionIdStr] : null;
            const companyRut = typeof companyRutRaw === 'string' ? companyRutRaw.trim() : undefined;

            let finalCompanyId = existingCompanyId;

            // --- A) CREAR LA EMPRESA SI NO EXISTE PREVIAMENTE ---
            if (!finalCompanyId) {
                const createPayload: CreateCompanyPayload = { name: companyName || 'Nueva Empresa' };
                if (companyRut) {
                    createPayload.rut = companyRut;
                    createPayload.company_rut = companyRut;
                }

                type CreateParam = Parameters<typeof apiService.createCompany>[0];
                const companyRes = await apiService.createCompany(createPayload as unknown as CreateParam);

                finalCompanyId = companyRes?.company_id || companyRes?.id || companyRes?.data?.company_id || companyRes?.data?.id;

                if (!finalCompanyId) {
                    throw new Error("No se pudo obtener el ID de la empresa creada. Revisa la consola.");
                }
            }

            setCreatedCompanyId(finalCompanyId);

            // --- B) SUBIR ARCHIVOS y FORMATEAR RESPUESTAS ---
            const formattedAnswers = await Promise.all(
                Object.entries(responses).map(async ([qIdStr, val]) => {
                    const qId = Number(qIdStr);
                    let finalValue = val;
                    const question = template?.questions.find((q) => q.question_id === qId);

                    if (val instanceof File) {
                        try {
                            const uploadRes = await apiService.uploadFile(val, { ownerCompanyId: finalCompanyId as string });
                            finalValue = uploadRes.data?.url || uploadRes.url || `[Archivo Subido: ${val.name}]`;
                        } catch (uploadError) {
                            console.error("Error al subir archivo", uploadError);
                            finalValue = `[Error al subir: ${val.name}]`;
                        }
                    }

                    if (question?.type === 'date' && typeof finalValue === 'string') {
                        finalValue = formatISODateToDDMMYY(finalValue);
                    }

                    return {
                        questionId: qId,
                        answer: Array.isArray(finalValue) ? finalValue.map(String) : String(finalValue)
                    };
                })
            );

            // --- C) ENVIAR EL FORMULARIO DE ONBOARDING ---
            const payloadForm = {
                title: template?.title || 'Formulario de Onboarding',
                companyId: finalCompanyId,
                formTemplateId: template?.form_template_id || templateId,
                accountId: targetAccountId as string,
                answers: formattedAnswers
            };

            if (existingOnboardingFormId && !requiresNewOnboarding) {
                await apiService.updateForm(existingOnboardingFormId, {
                    answers: formattedAnswers
                });
            } else {
                await apiService.submitForm(payloadForm as Parameters<typeof apiService.submitForm>[0]);
            }

            // Limpiamos el borrador apenas el envío del formulario fue exitoso.
            localStorage.removeItem(buildDraftStorageKey(DRAFT_RESPONSES_KEY, draftStorageScope));
            localStorage.removeItem(buildDraftStorageKey(DRAFT_STEP_KEY, draftStorageScope));

            // --- D) ACTUALIZACIÓN DE EMPRESA (PUT) AL PERFIL PÚBLICO ---
            const publicProfileData: Record<string, unknown> = {};
            const formatAnswer = (val: unknown) => Array.isArray(val) ? val.join(', ') : String(val);

            const findResponseByQuestionText = (pattern: RegExp): unknown => {
                const match = template?.questions.find((q) => pattern.test(q.text));
                if (!match) return undefined;
                return responses[String(match.question_id)];
            };

            const companyTypeRaw = COMPANY_TYPE_QUESTION_ID
                ? responses[COMPANY_TYPE_QUESTION_ID]
                : findResponseByQuestionText(/tipo\s+de\s+empresa|company\s*type/i);
            const companyType = typeof companyTypeRaw === 'string' && companyTypeRaw.trim().length > 0
                ? companyTypeRaw.split(/\s*[-\u2013\u2014]\s*/)[0].trim().substring(0, 50)
                : undefined;

            const ageRaw = COMPANY_AGE_QUESTION_ID
                ? responses[COMPANY_AGE_QUESTION_ID]
                : findResponseByQuestionText(/\b(edad|antig[üu]edad|a[nñ]os)\b/i);
            const ageCandidate = typeof ageRaw === 'string' ? Number(ageRaw) : Number.NaN;
            const companyAge = Number.isFinite(ageCandidate) ? ageCandidate : undefined;

            // EXTRACCIÓN DE RUBRO / MERCADO Y MAPEO AL NOMBRE CORTO
            const marketRaw = marketQuestionIdStr ? responses[marketQuestionIdStr] : findResponseByQuestionText(/rubro|mercado|industria/i);
            const rawCompanyMarket = typeof marketRaw === 'string' && marketRaw.trim().length > 0 ? marketRaw.trim() : undefined;
            
            let companyMarketMapped: string | undefined = undefined;
            if (rawCompanyMarket) {
                // Buscamos la respuesta larga en nuestro diccionario para sacar la corta
                companyMarketMapped = MARKET_MAPPING[rawCompanyMarket] || rawCompanyMarket.split(' — ')[0].replace(' & Consultoría', '').trim();
            }

            // Agregando variables exclusivas a public_info
            if (responses["4"]) {
                const raw = formatAnswer(responses["4"]).trim().toLowerCase();
                const isFemaleLead = /^(s[ií]|yes|true|1)/.test(raw);
                publicProfileData["femaleLeadership"] = isFemaleLead;
                publicProfileData["liderazgoFemenino"] = isFemaleLead; 
            }
            if (responses["7"]) {
                publicProfileData["serviceOffered"] = formatAnswer(responses["7"]);
                publicProfileData["servicioOfrecido"] = formatAnswer(responses["7"]);
            }
            if (responses["13"]) {
                publicProfileData["operatingRegion"] = formatAnswer(responses["13"]);
                publicProfileData["regionOperaciones"] = formatAnswer(responses["13"]); 
            }
            if (responses["14"]) {
                publicProfileData["operatingCommune"] = formatAnswer(responses["14"]);
                publicProfileData["comunaOperaciones"] = formatAnswer(responses["14"]); 
            }
            if (responses["29"]) {
                publicProfileData["investmentReason"] = formatAnswer(responses["29"]);
                publicProfileData["motivoInversion"] = formatAnswer(responses["29"]);
            }
            if (companyAge !== undefined) publicProfileData["age"] = companyAge;

            const updatePayload: Record<string, unknown> = {};

            if (companyName) {
                updatePayload.companyName = companyName;
            }

            // LAS VARIABLES DE COLUMNA RAÍZ NO SE METEN A PUBLIC_PROFILE
            if (selectedStage) {
                updatePayload.businessPhase = selectedStage;
            }

            if (companyType) {
                updatePayload.companyType = companyType;
            }

            // ASIGNAR EL VALOR CORTO MAPEAADO DIRECTAMENTE A LA RAÍZ
            if (companyMarketMapped) {
                updatePayload.companyMarket = companyMarketMapped;
            }

            if (Object.keys(publicProfileData).length > 0) {
                updatePayload.publicProfile = publicProfileData;
            }

            if (Object.keys(updatePayload).length > 0) {
                type UpdateParam = Parameters<typeof apiService.updateCompany>[1];
                await apiService.updateCompany(finalCompanyId, updatePayload as unknown as UpdateParam);
            }

            // --- E) MOSTRAR ÉXITO ---
            setIsCompleted(true);

        } catch (err: unknown) {
            let errorMessage = 'Ocurrió un error inesperado al enviar el formulario.';
            if (err instanceof Error) errorMessage = err.message;
            setError(errorMessage);
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    // 7. RENDERIZADO DINÁMICO DE INPUTS
    const renderField = (q: Question) => {
        const qIdStr = String(q.question_id);
        const val = responses[qIdStr] !== undefined ? responses[qIdStr] : (q.type === 'checkbox' ? [] : '');

        switch (q.type) {
            case 'comuna-select': {
                const regionKey = "13";
                const selectedRegion = responses[regionKey] as string;
                const comunasDisponibles = selectedRegion && REGION_COMUNAS_MAP[selectedRegion] ? REGION_COMUNAS_MAP[selectedRegion] : [];

                return (
                    <select
                        required={q.required}
                        disabled={!selectedRegion}
                        value={val as string}
                        onChange={(e) => handleInputChange(qIdStr, e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-[#7400b8]/20 outline-none text-slate-700 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        <option value="" disabled>
                            {!selectedRegion ? "Primero selecciona una Región" : (q.placeholder || "Selecciona tu comuna...")}
                        </option>
                        {comunasDisponibles.map(comuna => (
                            <option key={comuna} value={comuna}>{comuna}</option>
                        ))}
                    </select>
                );
            }

            case 'file': {
                return (
                    <input
                        type="file"
                        required={q.required && (val === '' || val === undefined)}
                        accept=".pdf,.png,.jpg,.jpeg"
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleInputChange(qIdStr, file);
                        }}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[#7400b8]/10 file:text-[#7400b8] hover:file:bg-[#7400b8]/20"
                    />
                );
            }

            case 'date': {
                return (
                    <input
                        type="date"
                        required={q.required}
                        value={val as string}
                        onChange={(e) => handleInputChange(qIdStr, e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-[#7400b8]/20 outline-none text-slate-700 transition-all"
                    />
                );
            }

            case 'multiple-choice':
                return (
                    <select
                        required={q.required}
                        value={val as string}
                        onChange={(e) => handleInputChange(qIdStr, e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-[#7400b8]/20 outline-none text-slate-700 transition-all"
                    >
                        <option value="" disabled>{q.placeholder || "Seleccione una opción..."}</option>
                        {q.options.map(opt => (
                            <option key={opt} value={opt}>{opt}</option>
                        ))}
                    </select>
                );

            case 'checkbox': {
                const checkedValues = (val as string[]) || [];
                return (
                    <div className="space-y-2 mt-2">
                        {q.options.map(opt => (
                            <label key={opt} className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors">
                                <input
                                    type="checkbox"
                                    value={opt}
                                    checked={checkedValues.includes(opt)}
                                    onChange={(e) => {
                                        if (e.target.checked) {
                                            handleInputChange(qIdStr, [...checkedValues, opt]);
                                        } else {
                                            handleInputChange(qIdStr, checkedValues.filter(v => v !== opt));
                                        }
                                    }}
                                    className="w-5 h-5 rounded border-slate-300 text-[#7400b8] focus:ring-[#7400b8]"
                                />
                                <span className="text-sm font-medium text-slate-700">{opt}</span>
                            </label>
                        ))}
                    </div>
                );
            }

            case 'number':
                return (
                    <input
                        type="number"
                        required={q.required}
                        value={val as string}
                        onChange={(e) => handleInputChange(qIdStr, e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all placeholder:text-slate-400/50"
                        placeholder={q.placeholder || "0"}
                    />
                );

            case 'text':
            default: {
                const isLongText = q.max_characters !== undefined && q.max_characters > 150;

                return (
                    <div className="relative">
                        {isLongText ? (
                            <textarea
                                required={q.required}
                                value={val as string}
                                maxLength={q.max_characters}
                                onChange={(e) => handleInputChange(qIdStr, e.target.value)}
                                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all placeholder:text-slate-400/50 resize-y min-h-30 pb-8 pr-4"
                                placeholder={q.placeholder || "Escribe tu respuesta aquí..."}
                            />
                        ) : (
                            <input
                                type="text"
                                required={q.required}
                                value={val as string}
                                maxLength={q.max_characters}
                                onChange={(e) => handleInputChange(qIdStr, e.target.value)}
                                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all placeholder:text-slate-400/50 pr-16"
                                placeholder={q.placeholder || "Escribe tu respuesta..."}
                            />
                        )}

                        {q.max_characters !== undefined && q.max_characters > 0 && (
                            <span
                                className={`absolute text-xs font-medium ${(val as string).length >= q.max_characters ? 'text-red-400' : 'text-slate-400'} ${isLongText ? 'bottom-3 right-4' : 'top-3.5 right-3'}`}
                            >
                                {(val as string).length}/{q.max_characters}
                            </span>
                        )}
                    </div>
                );
            }
        }
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7400b8] mb-4"></div>
                <p className="text-slate-500 font-medium animate-pulse">Preparando tu perfil...</p>
            </div>
        );
    }

    if (!template) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
                <div className="text-6xl mb-4">⚠️</div>
                <div className="text-center">
                    <h2 className="text-xl font-bold text-slate-700 mb-2">Error al cargar la plantilla</h2>
                    <p className="text-slate-500 mb-4">{error || 'No se pudo cargar el formulario'}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="bg-linear-to-r from-[#7400b8] to-[#5e60ce] text-white px-6 py-2 rounded-lg font-semibold"
                    >
                        Reintentar
                    </button>
                </div>
            </div>
        );
    }

    // --- VISTA DE ÉXITO MEJORADA ---
    if (isCompleted || isSuccessPreview) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center relative overflow-hidden font-sans p-4 py-12">
                <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
                    <div className="absolute -top-[10%] -left-[5%] w-125 h-125 bg-[#72efdd] opacity-20 rounded-full blur-3xl"></div>
                    <div className="absolute bottom-[0%] -right-[5%] w-125 h-125 bg-[#7400b8] opacity-10 rounded-full blur-3xl"></div>
                </div>

                <div className="w-full max-w-xl bg-white/90 backdrop-blur-xl rounded-3xl shadow-xl border border-slate-100 p-10 md:p-12 text-center relative z-10 animate-fade-in">
                    <div className="w-24 h-24 mx-auto mb-8 rounded-full bg-linear-to-br from-[#72efdd] to-[#5390d9] text-white flex items-center justify-center shadow-lg shadow-[#5390d9]/30">
                        <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                    </div>

                    <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4 tracking-tight">
                        ¡Hemos guardado tu perfil!
                    </h2>

                    <p className="text-slate-600 text-lg mb-10 leading-relaxed mx-auto">
                        Agradecemos la información compartida. Nuestro equipo utilizará estos datos para elaborar un
                        <strong className="text-[#7400b8]"> reporte estratégico enfocado en el crecimiento y financiamiento</strong> de tu proyecto.
                        <br /><br />
                        <span className="block rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-center text-sm leading-relaxed text-amber-900 shadow-sm">
                            <strong className="font-bold">Aviso de privacidad:</strong> La información que compartiste será tratada de forma confidencial y utilizada exclusivamente para el análisis interno de tu empresa. Solo algunos datos de tu perfil podran mostrarse a otros usuarios dentro de la plataforma.
                            <button
                                type="button"
                                onClick={() => setIsPrivacyModalOpen(true)}
                                className="mx-1 inline font-bold text-amber-950 underline decoration-amber-500 decoration-2 underline-offset-2 transition-colors hover:text-amber-700"
                            >
                                Ver qué datos son públicos acá.
                            </button>
                        </span>
                        <br /><br />
                        El documento estará disponible en tu perfil dentro de un plazo máximo de <strong className="text-slate-900">15 días hábiles</strong>.
                    </p>

                    {isPrivacyModalOpen && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" onClick={() => setIsPrivacyModalOpen(false)}>
                            <div
                                className="w-full max-w-lg rounded-3xl border border-amber-200 bg-white p-6 text-left shadow-2xl"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <div className="mb-4 flex items-start justify-between gap-4">
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-600">Privacidad</p>
                                        <h3 className="mt-1 text-xl font-bold text-slate-900">Datos que podrían ser visibles en tu perfil público</h3>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setIsPrivacyModalOpen(false)}
                                        className="rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                                        aria-label="Cerrar aviso de privacidad"
                                    >
                                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>

                                <p className="mb-4 text-sm leading-relaxed text-slate-600">
                                    Estos campos pueden usarse para construir tu perfil público dentro de la plataforma. El resto de tu información se mantiene para uso interno y análisis confidencial.
                                </p>

                                <ul className="space-y-3 rounded-2xl bg-amber-50 p-4 text-sm text-slate-700">
                                    <li className="flex items-start gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-amber-500" /><span>Nombre de la empresa</span></li>
                                    <li className="flex items-start gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-amber-500" /><span>Etapa o fase del negocio</span></li>
                                    <li className="flex items-start gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-amber-500" /><span>Rubro o mercado objetivo</span></li>
                                    <li className="flex items-start gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-amber-500" /><span>Servicio ofrecido</span></li>
                                    <li className="flex items-start gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-amber-500" /><span>Región y comuna de operación</span></li>
                                    <li className="flex items-start gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-amber-500" /><span>Motivo de inversión</span></li>
                                    <li className="flex items-start gap-3"><span className="mt-1 h-2 w-2 rounded-full bg-amber-500" /><span>Información sobre liderazgo femenino</span></li>
                                </ul>

                                <div className="mt-5 flex justify-end">
                                    <button
                                        type="button"
                                        onClick={() => setIsPrivacyModalOpen(false)}
                                        className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-amber-600"
                                    >
                                        Entendido
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-4 justify-center">
                        <button
                            onClick={() => navigate(createdCompanyId ? `/profile/${createdCompanyId}` : '/companies')}
                            className="px-8 py-3.5 rounded-xl bg-linear-to-r from-[#7400b8] to-[#5390d9] text-white font-bold text-lg hover:shadow-lg transition-all"
                        >
                            {createdCompanyId ? 'Ir a mi perfil' : 'Ir a empresas'}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const currentSection = template.sections[currentSectionIndex];
    const isLastSection = currentSectionIndex === template.sections.length - 1;

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center relative overflow-hidden font-sans p-4 py-12">
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
                <div className="absolute -top-[10%] -left-[5%] w-125 h-125 bg-[#72efdd] opacity-20 rounded-full blur-3xl"></div>
                <div className="absolute bottom-[0%] -right-[5%] w-125 h-125 bg-[#7400b8] opacity-10 rounded-full blur-3xl"></div>
            </div>

            <div className="w-full max-w-3xl bg-white/90 backdrop-blur-xl rounded-3xl shadow-xl border border-slate-100 p-8 md:p-12 relative z-10">

                <div className="mb-8">
                    <div className="flex gap-2 mb-6">
                        {template.sections.map((sec, i) => (
                            <div
                                key={sec.section_id}
                                className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i <= currentSectionIndex ? 'bg-[#7400b8]' : 'bg-slate-200'
                                    }`}
                            />
                        ))}
                    </div>

                    <span className="text-[#7400b8] font-bold text-sm tracking-wider uppercase mb-1 block">
                        Paso {currentSectionIndex + 1} de {template.sections.length}
                    </span>
                    <h2 className="text-3xl font-bold text-slate-900 mb-2">
                        {currentSection?.name}
                    </h2>
                    {currentSection?.description && (
                        <p className="text-slate-500 text-sm">{currentSection.description}</p>
                    )}
                </div>

                {error && (
                    <div className="mb-6 p-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl text-center font-medium">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">

                    {currentSectionQuestions.length > 0 ? (
                        currentSectionQuestions.map((q) => {
                            const qIdStr = String(q.question_id);
                            const isStageQuestion = qIdStr === stageQuestionIdStr;
                            return (
                                <div key={qIdStr} className="animate-fade-in">
                                    <label className="block text-sm font-bold text-slate-700 mb-2">
                                        {q.text}
                                        {!q.required && (
                                            <span className="ml-2 text-xs font-normal text-slate-400">(Opcional)</span>
                                        )}
                                        {isStageQuestion && (
                                            <span className="ml-2 text-xs font-normal text-[#7400b8]">(Esta respuesta personalizará las siguientes preguntas)</span>
                                        )}
                                    </label>
                                    {renderField(q)}
                                </div>
                            );
                        })
                    ) : (
                        <div className="text-center py-8 bg-slate-50 rounded-xl border border-slate-100">
                            <p className="text-slate-500">No hay preguntas aplicables para tu etapa en esta sección.</p>
                        </div>
                    )}

                    <div className="flex justify-between mt-10 pt-6 border-t border-slate-100 gap-4">
                        {currentSectionIndex > 0 ? (
                            <button
                                type="button"
                                onClick={() => setCurrentSectionIndex(prev => prev - 1)}
                                className="px-6 py-3 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-colors"
                            >
                                Atrás
                            </button>
                        ) : (
                            <div />
                        )}

                        <button
                            type="submit"
                            disabled={isSubmitting || (currentSectionQuestions.length > 0 && currentSectionQuestions.some(q => {
                                if (q.required === false) return false;
                                const val = responses[String(q.question_id)];
                                return val === undefined || val === '' || (Array.isArray(val) && val.length === 0) || (q.type === 'file' && !(val instanceof File));
                            }))}
                            className="px-8 py-3 rounded-xl bg-linear-to-r from-[#7400b8] to-[#5390d9] text-white font-bold hover:shadow-lg disabled:opacity-70 transition-all flex items-center gap-2"
                        >
                            {isSubmitting ? 'Enviando...' : (isLastSection ? 'Finalizar Registro' : 'Siguiente')}
                            {!isSubmitting && !isLastSection && (
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                            )}
                        </button>
                    </div>
                </form>
            </div>

            <style>{`
                .animate-fade-in { animation: fadeIn 0.4s ease-out forwards; }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
            `}</style>
        </div>
    );
};