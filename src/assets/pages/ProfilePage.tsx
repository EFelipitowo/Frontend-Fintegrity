import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode';
import { animate } from 'animejs';
import Navbar from '../../components/NavBar';
import type { CompanyDocumentFolder, DocumentsData } from '../../components/Company/CompanyDocuments';
import { apiService, API_URL } from '../../services/api';
import { useAuth } from '../../context/useAuth';
import { ProfileHeader } from '../../components/Profile/ProfileHeader';
import { ProfileOwnerView, type ConvocatoriaParticipante } from '../../components/Profile/ProfileOwnerView';
import { ProfilePublicView } from '../../components/Profile/PublicProfileView';
import { CreateReportModal, type ReportCompanyOption } from '../../components/Report/CreateReportModal';

// --- INTERFACES ESTRICTAS ---
interface Convocatoria {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
}

interface Asesoria {
    title: string;
    date: string;
    url: string;
    formStatus?: string;
    formId?: string;
}

interface CompanyProfile {
    company_id: string;
    company_name: string;
    company_type?: string;
    company_market?: string; // NUEVO CAMPO AÑADIDO
    briefDescription?: string;
    description?: string;
    mission?: string;
    vision?: string;
    rating?: number;
    account_id?: string;
    logo_url?: string;
    business_phase?: string;
    femaleLeadership?: boolean;
    motivoInversion?: string;
    servicioOfrecido?: string;
    comunaOperaciones?: string;
    regionOperaciones?: string;
    liderazgoFemenino?: string;
    contactEmail?: string;
    contactPhone?: string;
    activeConvocatorias?: Convocatoria[];
    asesorias?: Asesoria[];
    documents?: DocumentsData;
}

interface DecodedToken {
    accountId?: string;
    id?: string;
    sub?: string;
    platformRole?: string;
    [key: string]: unknown;
}

type ApplicationDecision = 'pending' | 'approved' | 'denied';

const COMPANY_FOLDER_MAP: Record<CompanyDocumentFolder, string> = {
    finanzas: 'finance',
    legales: 'legal',
    negocio: 'business',
    producto: 'product'
};

const COMPANY_FOLDER_ALIASES: Record<CompanyDocumentFolder, string[]> = {
    finanzas: ['finance', 'finanzas'],
    legales: ['legal', 'legales'],
    negocio: ['business', 'negocio'],
    producto: ['product', 'producto']
};

const EMPTY_DOCUMENTS: DocumentsData = { finanzas: [], legales: [], negocio: [], producto: [] };

const getArrayFromPayload = (payload: unknown): unknown[] => {
    if (Array.isArray(payload)) return payload;

    if (payload && typeof payload === 'object') {
        const record = payload as Record<string, unknown>;

        if (Array.isArray(record.data)) return record.data;
        if (Array.isArray(record.items)) return record.items;
        if (Array.isArray(record.applications)) return record.applications;
        if (Array.isArray(record.results)) return record.results;

        if (record.data && typeof record.data === 'object') {
            const nestedData = record.data as Record<string, unknown>;
            if (Array.isArray(nestedData.data)) return nestedData.data;
            if (Array.isArray(nestedData.items)) return nestedData.items;
            if (Array.isArray(nestedData.applications)) return nestedData.applications;
            if (Array.isArray(nestedData.results)) return nestedData.results;
        }

        if (record.body && typeof record.body === 'object') {
            const nestedBody = record.body as Record<string, unknown>;
            if (Array.isArray(nestedBody.data)) return nestedBody.data;
            if (Array.isArray(nestedBody.items)) return nestedBody.items;
            if (Array.isArray(nestedBody.applications)) return nestedBody.applications;
            if (Array.isArray(nestedBody.results)) return nestedBody.results;
        }
    }

    return [];
};

const normalizeApplicationStatus = (value: unknown): ApplicationDecision => {
    const raw = String(value || '').trim().toUpperCase();

    if (!raw) return 'pending';
    if (raw.includes('APPLICATION_DENIED') || raw.includes('APPLICATION DENIED')) return 'denied';
    if (raw.includes('APPLICATION_ACCEPTED') || raw.includes('APPLICATION ACCEPTED')) return 'approved';
    if (raw.includes('APPLICATION_RECEIVED') || raw.includes('APPLICATION RECEIVED')) return 'pending';
    if (raw.includes('DENIED') || raw.includes('REJECTED') || raw.includes('DECLINED') || raw.includes('DENY')) return 'denied';
    if (raw.includes('ACCEPTED') || raw.includes('APPROVED') || raw.includes('ACCEPT')) return 'approved';
    if (raw.includes('PENDING') || raw.includes('RECEIVED') || raw.includes('SUBMITTED') || raw.includes('SENT')) return 'pending';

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
        const keys = [
            'status', 'status_code', 'statusCode', 'statusName', 'status_name',
            'decision', 'reviewStatus', 'review_status',
            'applicationStatus', 'application_status',
            'formStatus', 'form_status', 'formStatusCode', 'form_status_code',
            'companyConvocationStatus', 'company_convocation_status',
            'submissionStatus', 'submission_status',
            'name', 'label', 'value', 'code'
        ];

        const values: string[] = [];
        for (const key of keys) {
            if (key in record) {
                values.push(...collectStatusSignals(record[key], depth + 1));
            }
        }

        for (const nested of Object.values(record)) {
            values.push(...collectStatusSignals(nested, depth + 1));
        }

        return values;
    }

    return [];
};

const resolveApplicationStatus = (candidates: unknown[]): ApplicationDecision => {
    const signals = candidates.flatMap((candidate) => collectStatusSignals(candidate));

    for (const signal of signals) {
        const normalized = normalizeApplicationStatus(signal);
        if (normalized === 'approved' || normalized === 'denied') return normalized;
    }

    return 'pending';
};

const extractCompanyName = (value: unknown): string => {
    if (typeof value === 'string') return value.trim();
    if (!value || typeof value !== 'object') return '';

    const record = value as Record<string, unknown>;
    const nestedCompany = record.company && typeof record.company === 'object'
        ? record.company as Record<string, unknown>
        : {};

    return String(
        record.companyName
        ?? record.company_name
        ?? record.name
        ?? record.displayName
        ?? nestedCompany.companyName
        ?? nestedCompany.company_name
        ?? nestedCompany.name
        ?? nestedCompany.displayName
        ?? ''
    ).trim();
};

const extractSponsorNames = (...sources: Array<Record<string, unknown>>): string[] => {
    const candidates = sources
        .flatMap((source) => [source.sponsors, source.sponsorCompanies, source.ownerCompanies, source.owners, source.sponsor])
        .filter((value): value is unknown[] | unknown => value !== undefined && value !== null)
        .flatMap((value) => Array.isArray(value) ? value : [value]);

    return Array.from(new Set(candidates.map(extractCompanyName).filter(Boolean)));
};

const resolveConvocatoriaStatus = (startDate: string, endDate: string): ConvocatoriaParticipante['status'] => {
    if (!startDate || !endDate) return 'cerrada';

    const now = new Date();
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'cerrada';
    if (now < start) return 'proxima';
    if (now >= start && now <= end) return 'activa';
    return 'cerrada';
};

const formatReportFormStatus = (report: Record<string, unknown>): string => {
    const formId = String(report.form_id ?? report.formId ?? '').trim();
    if (!formId) return '';

    const rawStatusCode = String(report.form_status_code ?? report.formStatusCode ?? '').trim().toUpperCase();
    if (rawStatusCode === 'COMPLETED - READY TO SHOW') return 'Reporte Listo';

    return 'Reporte en Proceso';
};

const mapReportsToAsesorias = (payload: unknown): Asesoria[] => {
    const reportsArray = Array.isArray(payload)
        ? payload
        : (payload && typeof payload === 'object' && Array.isArray((payload as { reports?: unknown[] }).reports)
            ? (payload as { reports: unknown[] }).reports
            : []);

    return reportsArray
        .map((entry) => {
            const report = entry && typeof entry === 'object' ? entry as Record<string, unknown> : {};
            return {
                title: String(report.report_name || report.title || 'Reporte de Asesoría'),
                date: String(report.created_at || report.date || 'Fecha no especificada'),
                url: report.form_id && report.report_id
                    ? `/reports/${String(report.report_id)}/review`
                    : String(report.report_url || report.url || '#'),
                formStatus: formatReportFormStatus(report),
                formId: String(report.form_id ?? report.formId ?? '')
            };
        })
        .sort((a, b) => {
            const dateA = new Date(a.date).getTime();
            const dateB = new Date(b.date).getTime();
            return (isNaN(dateB) ? 0 : dateB) - (isNaN(dateA) ? 0 : dateA);
        });
};

const normalizeCompanyApplications = (payload: unknown): ConvocatoriaParticipante[] => {
    return getArrayFromPayload(payload).map((entry, index) => {
        const item = entry && typeof entry === 'object' ? entry as Record<string, unknown> : {};
        const convocation = item.convocation && typeof item.convocation === 'object'
            ? item.convocation as Record<string, unknown>
            : {};
        const form = item.form && typeof item.form === 'object'
            ? item.form as Record<string, unknown>
            : {};
        const review = item.review && typeof item.review === 'object'
            ? item.review as Record<string, unknown>
            : {};

        const startDate = String(
            item.date_start
            ?? item.startDate
            ?? item.start_date
            ?? item.convocation_start_date
            ?? convocation.startDate
            ?? convocation.start_date
            ?? ''
        ).split('T')[0];

        const endDate = String(
            item.date_end
            ?? item.endDate
            ?? item.end_date
            ?? item.convocation_end_date
            ?? convocation.endDate
            ?? convocation.end_date
            ?? ''
        ).split('T')[0];

        const sponsorNames = extractSponsorNames(item, convocation, form);
        const applicationStatus = resolveApplicationStatus([
            item.applicationStatus,
            item.application_status,
            item.status,
            item.statusCode,
            item.status_code,
            item.formStatus,
            item.form_status,
            item.formStatusCode,
            item.form_status_code,
            item.companyConvocationStatus,
            item.company_convocation_status,
            item.companyConvocationStatusCode,
            item.company_convocation_status_code,
            item.submissionStatus,
            item.submission_status,
            item.decision,
            review,
            form
        ]);

        const ownerCompanyName = String(
            item.owner_company_name
            ?? item.ownerCompanyName
            ?? convocation.owner_company_name
            ?? convocation.ownerCompanyName
            ?? ''
        ).trim();

        return {
            id: String(
                item.convocation_id
                ?? item.convocationId
                ?? convocation.convocationId
                ?? convocation.convocation_id
                ?? convocation.id
                ?? item.applicationId
                ?? item.application_id
                ?? item.formId
                ?? item.form_id
                ?? item.id
                ?? `convocation-application-${index + 1}`
            ),
            name: String(
                item.convocation_name
                ?? item.convocationName
                ?? item.convocation_name
                ?? convocation.convocationName
                ?? convocation.convocation_name
                ?? convocation.name
                ?? item.name
                ?? 'Sin nombre'
            ),
            sponsor: ownerCompanyName || sponsorNames.join(' • ') || String(item.sponsor ?? convocation.sponsor ?? 'Patrocinador'),
            startDate,
            endDate,
            participantCount: Number(
                item.participants_limit
                ?? item.participantsLimit
                ?? item.participants_limit
                ?? convocation.participantsLimit
                ?? convocation.participants_limit
                ?? 0
            ),
            status: resolveConvocatoriaStatus(startDate, endDate),
            applicationStatus,
            description: String(
                item.convocation_description
                ?? item.description
                ?? convocation.description
                ?? 'Sin descripción disponible.'
            ),
            basisUrl: typeof (item.basis_url ?? item.basisUrl ?? convocation.basisUrl) === 'string'
                ? String(item.basis_url ?? item.basisUrl ?? convocation.basisUrl)
                : undefined,
            submittedAt: String(
                item.created_at
                ?? item.submittedAt
                ?? item.submitted_at
                ?? item.createdAt
                ?? item.created_at
                ?? form.submittedAt
                ?? form.submitted_at
                ?? form.createdAt
                ?? form.created_at
                ?? ''
            ).split('T')[0]
        };
    });
};

const REGION_OPTIONS: string[] = [
    'Región XV - Arica y Parinacota',
    'Región I - Tarapacá',
    'Región II - Antofagasta',
    'Región III - Atacama',
    'Región IV - Coquimbo',
    'Región V - Valparaíso',
    'Región RM - Metropolitana de Santiago',
    "Región VI - Libertador General Bernardo O'Higgins",
    'Región VII - Maule',
    'Región XVI - Ñuble',
    'Región VIII - Biobío',
    'Región IX - La Araucanía',
    'Región XIV - Los Ríos',
    'Región X - Los Lagos',
    'Región XI - Aysén',
    'Región XII - Magallanes'
];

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

export const ProfilePage = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { token } = useAuth();
    const hasAnimatedRef = useRef(false);

    // --- ESTADOS ---
    const [profile, setProfile] = useState<CompanyProfile | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Control de Vistas y Permisos
    const [isOwner, setIsOwner] = useState(false);
    const [isSuperAdminUser, setIsSuperAdminUser] = useState(false);
    const [viewMode, setViewMode] = useState<'public' | 'private'>('public');

    // Estados de Tabs
    const [activeTab, setActiveTab] = useState<'dashboard' | 'documentos' | 'onepager' | 'asesorias' | 'info' | 'onboarding' | 'convocatorias'>('asesorias');
    const [publicTab, setPublicTab] = useState<'info' | 'onepager' | 'convocatorias'>('info');

    // Control de PDF y Cache
    const [onePagerStatus, setOnePagerStatus] = useState<'checking' | 'available' | 'unavailable'>('checking');
    const [pdfKey, setPdfKey] = useState<number>(() => Date.now());

    // Estados de Edición
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [editedBriefDescription, setEditedBriefDescription] = useState('');
    const [editedCompanyMarket, setEditedCompanyMarket] = useState(''); // ESTADO AÑADIDO
    const [editedDescription, setEditedDescription] = useState('');
    const [editedMission, setEditedMission] = useState('');
    const [editedVision, setEditedVision] = useState('');
    const [editedServicioOfrecido, setEditedServicioOfrecido] = useState('');
    const [editedMotivoInversion, setEditedMotivoInversion] = useState('');
    const [editedRegionOperaciones, setEditedRegionOperaciones] = useState('');
    const [editedComunaOperaciones, setEditedComunaOperaciones] = useState('');
    const [editedLiderazgoFemenino, setEditedLiderazgoFemenino] = useState('');
    const [editedLogo, setEditedLogo] = useState<File | null>(null);
    const [logoPreview, setLogoPreview] = useState<string | null>(null);
    const [editedContactEmail, setEditedContactEmail] = useState('');
    const [editedContactPhone, setEditedContactPhone] = useState('');

    // Toast Notifications
    const [showToast, setShowToast] = useState(false);
    const [toastMessage, setToastMessage] = useState('');
    const [uploadingFolder, setUploadingFolder] = useState<CompanyDocumentFolder | null>(null);
    const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);
    const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
    const [convocatorias, setConvocatorias] = useState<ConvocatoriaParticipante[]>([]);
    const [isLoadingConvocatorias, setIsLoadingConvocatorias] = useState(false);
    const [convocatoriasError, setConvocatoriasError] = useState<string | null>(null);
    const [isCreateReportModalOpen, setIsCreateReportModalOpen] = useState(false);
    const [isCreatingReport, setIsCreatingReport] = useState(false);
    const [isGeneratingLatestReport, setIsGeneratingLatestReport] = useState(false);

    const availableComunas = useMemo(() => {
        if (!editedRegionOperaciones) return [];
        return REGION_COMUNAS_MAP[editedRegionOperaciones] || [];
    }, [editedRegionOperaciones]);

    // --- FUNCIONES ---
    const showNotification = useCallback((message: string) => {
        setToastMessage(message);
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
    }, []);

    const refreshCompanyReports = useCallback(async (companyId: string) => {
        const reportsResponse = await apiService.getCompanyReports(companyId);
        const reportsPayload = reportsResponse?.data || reportsResponse;
        const mappedAsesorias = mapReportsToAsesorias(reportsPayload);

        setProfile((previousProfile) => {
            if (!previousProfile || previousProfile.company_id !== companyId) return previousProfile;
            return {
                ...previousProfile,
                asesorias: mappedAsesorias
            };
        });
    }, []);

    // --- ANIMACIONES DE TABS ---
    useEffect(() => {
        if (viewMode === 'private') {
            animate('.tab-content', {
                opacity: [0, 1],
                translateY: [10, 0],
                duration: 400,
                easing: 'easeOutExpo'
            });
            hasAnimatedRef.current = true;
        } else {
            animate('.tab-content-public', {
                opacity: [0, 1],
                translateY: [10, 0],
                duration: 400,
                easing: 'easeOutExpo'
            });
        }
    }, [activeTab, publicTab, viewMode]);

    // --- CARGA DE DATOS ---
    useEffect(() => {
        const fetchProfile = async () => {
            if (!id) {
                setError('ID de empresa no proporcionado.');
                setIsLoading(false);
                return;
            }

            try {
                setIsLoading(true);

                const [profileRes, reportsRes] = await Promise.allSettled([
                    apiService.getCompanyById(id),
                    apiService.getCompanyReports(id)
                ]);

                console.log('Respuesta del perfil:', reportsRes);

                if (profileRes.status === 'rejected') throw new Error('No se pudo encontrar el perfil');

                const data = profileRes.value.data || profileRes.value;
                const BACKEND_URL = API_URL;
                const fullLogoUrl = (data.public_profile?.logoUrl) && (data.public_profile?.logoUrl.startsWith('/'))
                    ? `${BACKEND_URL}${data.public_profile.logoUrl}`
                    : data.public_profile?.logoUrl;

                const reportsDataPayload = reportsRes.status === 'fulfilled'
                    ? (reportsRes.value.data || reportsRes.value)
                    : null;
                const mappedAsesorias = mapReportsToAsesorias(reportsDataPayload);

                // Extrayendo el Rubro/Mercado (company_market)
                const rawMarket = data.company_market || data.companyMarket || data.public_profile?.company_market || data.public_profile?.companyMarket;

                const profileData: CompanyProfile = {
                    company_id: data.company_id || data.id || id,
                    company_name: data.company_name || data.companyName || data.name || data.empresa || 'Empresa',
                    company_type: data.company_type || data.companyType || data.type,
                    company_market: rawMarket,
                    briefDescription: data.public_profile?.briefDescription,
                    description: data.public_profile?.description,
                    mission: data.public_profile?.mission,
                    vision: data.public_profile?.vision,
                    rating: data.rating || 4.0,
                    account_id: data.account_id || data.accountId,
                    logo_url: fullLogoUrl,
                    business_phase: data.business_phase || data.businessPhase,
                    femaleLeadership: (() => {
                        const raw = data.female_leadership ?? data.public_profile?.femaleLeadership ?? data.public_profile?.liderazgoFemenino;
                        if (raw === true || raw === 'true') return true;
                        if (typeof raw === 'string' && /^(s[ií]|yes|1)$/i.test(raw.trim())) return true;
                        return false;
                    })(),
                    motivoInversion: data.public_profile?.motivoInversion || data.public_profile?.investmentReason,
                    servicioOfrecido: data.public_profile?.servicioOfrecido || data.public_profile?.serviceOffered,
                    comunaOperaciones: data.public_profile?.comunaOperaciones || data.public_profile?.operatingCommune,
                    regionOperaciones: data.public_profile?.regionOperaciones || data.public_profile?.operatingRegion,
                    liderazgoFemenino: data.public_profile?.liderazgoFemenino,
                    contactEmail: data.public_profile?.contactEmail || data.contact_email || data.contactEmail,
                    contactPhone: data.public_profile?.contactPhone || data.contact_phone || data.contactPhone,
                    activeConvocatorias: data.activeConvocatorias || [],
                    asesorias: mappedAsesorias,
                    documents: data.documents || { finanzas: [], legales: [], negocio: [], producto: [] }
                };

                setProfile(profileData);
                document.title = `Perfil ${profileData.company_name}`;

                setEditedBriefDescription(profileData.briefDescription || '');
                setEditedCompanyMarket(profileData.company_market || ''); // INICIALIZAR ESTADO DE EDICIÓN
                setEditedDescription(profileData.description || '');
                setEditedMission(profileData.mission || '');
                setEditedVision(profileData.vision || '');
                setEditedServicioOfrecido(profileData.servicioOfrecido || '');
                setEditedMotivoInversion(profileData.motivoInversion || '');
                setEditedRegionOperaciones(profileData.regionOperaciones || '');
                setEditedComunaOperaciones(profileData.comunaOperaciones || '');
                setEditedLiderazgoFemenino(profileData.liderazgoFemenino || '');
                setLogoPreview(profileData.logo_url || null);
                setEditedContactEmail(profileData.contactEmail || '');
                setEditedContactPhone(profileData.contactPhone || '');

                if (token) {
                    try {
                        const decodedToken = jwtDecode<DecodedToken>(token);
                        const currentAccountId = decodedToken.accountId || decodedToken.id || decodedToken.sub;
                        const isSuperAdmin = decodedToken.platformRole === 'SuperAdmin';
                        setIsSuperAdminUser(isSuperAdmin);
                        const isProfileOwner = Boolean(
                            (currentAccountId && profileData.account_id && currentAccountId === profileData.account_id) ||
                            isSuperAdmin
                        );
                        setIsOwner(isProfileOwner);
                        if (isProfileOwner) {
                            setViewMode('private');
                        }
                    } catch (tokenError) {
                        console.error('Error decoding token:', tokenError);
                    }
                }
            } catch (err) {
                console.error('Error fetching profile:', err);
                setError('No se pudo encontrar el perfil de esta empresa.');
            } finally {
                setIsLoading(false);
            }
        };

        fetchProfile();
    }, [id, token]);

    // --- VERIFICACIÓN DEL ONEPAGER ---
    useEffect(() => {
        const isOnePagerTabActive = (viewMode === 'public' && publicTab === 'onepager') || (viewMode === 'private' && activeTab === 'onepager');

        if (isOnePagerTabActive && profile && onePagerStatus === 'checking') {
            const checkPdf = async () => {
                try {
                    const url = `${API_URL}/companies/${profile.company_id}/one-pager?t=${pdfKey}`;
                    const res = await fetch(url);
                    const contentType = res.headers.get('content-type');

                    if (contentType && contentType.includes('application/json')) {
                        setOnePagerStatus('unavailable');
                    } else if (res.ok) {
                        setOnePagerStatus('available');
                    } else {
                        setOnePagerStatus('unavailable');
                    }
                } catch (err) {
                    console.error('Error:', err);
                    setOnePagerStatus('unavailable');
                }
            };
            checkPdf();
        }
    }, [publicTab, activeTab, profile, viewMode, onePagerStatus, pdfKey]);

    // --- HANDLERS ---
    const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setEditedLogo(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setLogoPreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const loadCompanyDocuments = useCallback(async (companyId: string) => {
        const folderEntries = Object.entries(COMPANY_FOLDER_ALIASES) as [CompanyDocumentFolder, string[]][];

        try {
            const settledResults = await Promise.allSettled(folderEntries.map(async ([folderKey, backendFolder]) => {
                const metadataResponses = await Promise.allSettled(
                    backendFolder.map((folderAlias) => apiService.getFilesMetadata(companyId, folderAlias))
                );

                const files = metadataResponses.flatMap((response) => {
                    if (response.status !== 'fulfilled') return [];
                    const normalized = response.value as {
                        data?: { files?: Array<{ fileId?: string; file_id?: string; id?: string; fileName?: string; file_name?: string; original_name?: string; createdAt?: string; created_at?: string; }>; };
                        files?: Array<{ fileId?: string; file_id?: string; id?: string; fileName?: string; file_name?: string; original_name?: string; createdAt?: string; created_at?: string; }>;
                    };
                    return normalized?.data?.files || normalized?.files || [];
                });

                const uniqueFiles = Array.from(
                    new Map(
                        files.map((file) => [
                            file.fileId || file.file_id || file.id || `${file.fileName || file.file_name || file.original_name}-${file.createdAt || file.created_at || ''}`,
                            file
                        ])
                    ).values()
                );

                const mappedDocs = uniqueFiles.map((file) => ({
                    id: file.fileId || file.file_id || file.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                    name: file.fileName || file.file_name || file.original_name || 'Documento',
                    status: 'uploaded' as const,
                    date: (file.createdAt || file.created_at)?.split('T')[0]
                }));

                return [folderKey, mappedDocs] as const;
            }));

            const nextDocuments = settledResults.reduce((acc, result, index) => {
                const fallbackFolder = folderEntries[index][0];
                if (result.status === 'fulfilled') {
                    const [folderKey, docs] = result.value;
                    acc[folderKey] = docs;
                } else {
                    console.error(`Error cargando documentos para carpeta ${fallbackFolder}:`, result.reason);
                    acc[fallbackFolder] = [];
                }
                return acc;
            }, { ...EMPTY_DOCUMENTS });

            setProfile((prev) => {
                if (!prev) return prev;
                return { ...prev, documents: nextDocuments };
            });
        } catch (documentsError) {
            console.error('Error al cargar metadatos de documentos:', documentsError);
        }
    }, []);

    const loadCompanyApplications = useCallback(async (companyId: string) => {
        setIsLoadingConvocatorias(true);
        setConvocatoriasError(null);

        try {
            const response = await apiService.getCompanyConvocationApplications({ companyId });
            console.log('Respuesta de aplicaciones de convocatorias:', response);
            setConvocatorias(normalizeCompanyApplications(response));
        } catch (applicationsError) {
            console.error('Error al cargar postulaciones de convocatorias:', applicationsError);
            setConvocatorias([]);
            setConvocatoriasError('No se pudieron cargar las postulaciones de convocatorias. Intenta nuevamente.');
        } finally {
            setIsLoadingConvocatorias(false);
        }
    }, []);

    const handleSaveChanges = async () => {
        if (!profile) return;

        setIsSaving(true);
        try {
            let finalLogoUrl = profile.logo_url;

            if (editedLogo) {
                const uploadRes = await apiService.uploadCompanyLogo(profile.company_id, editedLogo);
                if (uploadRes) {
                    finalLogoUrl = uploadRes.data?.logo_url || uploadRes.logo_url || uploadRes.url || uploadRes.data?.url || profile.logo_url;
                }
            }

            // AQUÍ SOLO METEMOS LO QUE VA EN LA COLUMNA public_info
            const publicProfileData: Record<string, string | boolean> = {
                briefDescription: editedBriefDescription,
                description: editedDescription,
                mission: editedMission,
                vision: editedVision,
                serviceOffered: editedServicioOfrecido,
                servicioOfrecido: editedServicioOfrecido, // Duplicado por seguridad según tu BD
                investmentReason: editedMotivoInversion,
                motivoInversion: editedMotivoInversion, // Duplicado por seguridad
                operatingRegion: editedRegionOperaciones,
                regionOperaciones: editedRegionOperaciones, // Dato explícito solicitado
                operatingCommune: editedComunaOperaciones,
                comunaOperaciones: editedComunaOperaciones, // Dato explícito solicitado
                femaleLeadership: editedLiderazgoFemenino,
                liderazgoFemenino: editedLiderazgoFemenino, // Duplicado por seguridad
                contactEmail: editedContactEmail,
                contactPhone: editedContactPhone
            };

            if (finalLogoUrl && !finalLogoUrl.startsWith('data:image')) {
                publicProfileData.logo_url = finalLogoUrl;
            }

            // AQUÍ METEMOS LAS COLUMNAS RAÍZ
            const updatePayload: Record<string, unknown> = {
                briefDescription: editedBriefDescription,
                companyMarket: editedCompanyMarket, // ¡AQUÍ VA EN LA RAÍZ!
                publicProfile: publicProfileData
            };

            await apiService.updateCompany(profile.company_id, updatePayload);

            setProfile({
                ...profile,
                briefDescription: editedBriefDescription,
                company_market: editedCompanyMarket,
                description: editedDescription,
                mission: editedMission,
                vision: editedVision,
                servicioOfrecido: editedServicioOfrecido,
                motivoInversion: editedMotivoInversion,
                regionOperaciones: editedRegionOperaciones,
                comunaOperaciones: editedComunaOperaciones,
                liderazgoFemenino: editedLiderazgoFemenino,
                contactEmail: editedContactEmail,
                contactPhone: editedContactPhone,
                logo_url: editedLogo && logoPreview ? logoPreview : finalLogoUrl
            });

            setIsEditing(false);
            showNotification('✅ Cambios guardados exitosamente');
        } catch (err) {
            console.error('Error updating profile:', err);
            showNotification('❌ Error al actualizar el perfil');
        } finally {
            setIsSaving(false);
        }
    };

    const handleCancelEdit = () => {
        setEditedBriefDescription(profile?.briefDescription || '');
        setEditedCompanyMarket(profile?.company_market || ''); // Restaurar rubro
        setEditedDescription(profile?.description || '');
        setEditedMission(profile?.mission || '');
        setEditedVision(profile?.vision || '');
        setEditedServicioOfrecido(profile?.servicioOfrecido || '');
        setEditedMotivoInversion(profile?.motivoInversion || '');
        setEditedRegionOperaciones(profile?.regionOperaciones || '');
        setEditedComunaOperaciones(profile?.comunaOperaciones || '');
        setEditedLiderazgoFemenino(profile?.liderazgoFemenino || '');
        setLogoPreview(profile?.logo_url || null);
        setEditedLogo(null);
        setIsEditing(false);
        showNotification('❌ Edición cancelada');
    };

    const handleSaveOnePager = async (file: File) => {
        if (!profile) return;
        showNotification('⏳ Subiendo OnePager...');
        try {
            await apiService.uploadOnePager(profile.company_id, file);
            showNotification('✅ OnePager subido exitosamente');
            setPdfKey(Date.now());
            setOnePagerStatus('checking');
        } catch (err) {
            console.error('Error al subir OnePager:', err);
            showNotification('❌ Error al guardar el OnePager');
        }
    };

    const handleUploadDocument = async (folder: CompanyDocumentFolder, file: File) => {
        if (!profile) return;
        setUploadingFolder(folder);
        showNotification('⏳ Subiendo documento...');
        try {
            await apiService.uploadFile(file, {
                ownerCompanyId: profile.company_id,
                companyFolder: COMPANY_FOLDER_MAP[folder]
            });
            await loadCompanyDocuments(profile.company_id);
            showNotification('✅ Documento subido exitosamente');
        } catch (err) {
            console.error('Error al subir documento:', err);
            showNotification('❌ Error al subir documento');
        } finally {
            setUploadingFolder(null);
        }
    };

    const handleDownloadDocument = async (doc: { id: string; name: string }) => {
        setDownloadingDocId(doc.id);
        try {
            await apiService.downloadFileById(doc.id, doc.name);
            showNotification('✅ Descarga iniciada');
        } catch (downloadError) {
            console.error('Error al descargar documento:', downloadError);
            showNotification('❌ Error al descargar documento');
        } finally {
            setDownloadingDocId(null);
        }
    };

    const handleDeleteDocument = async (doc: { id: string; name: string }) => {
        if (!profile?.company_id) return;
        const shouldDelete = window.confirm(`¿Seguro que quieres eliminar "${doc.name}"? Esta acción no se puede deshacer.`);
        if (!shouldDelete) return;

        setDeletingDocId(doc.id);
        try {
            await apiService.deleteFileById(doc.id);
            await loadCompanyDocuments(profile.company_id);
            showNotification('✅ Documento eliminado');
        } catch (deleteError) {
            console.error('Error al eliminar documento:', deleteError);
            showNotification('❌ Error al eliminar documento');
        } finally {
            setDeletingDocId(null);
        }
    };

    const createReportCompanyOptions = useMemo<ReportCompanyOption[]>(() => {
        if (!profile) return [];
        return [{
            companyId: profile.company_id,
            companyName: profile.company_name,
            ownerEmail: profile.contactEmail || null
        }];
    }, [profile]);

    const handleCreateReport = async (payload: { reportName: string; companyId: string; file: File; ownerEmail?: string | null }) => {
        try {
            setIsCreatingReport(true);
            await apiService.createReport({
                companyId: payload.companyId,
                reportName: payload.reportName,
                file: payload.file
            });
            await refreshCompanyReports(payload.companyId);
            setIsCreateReportModalOpen(false);
            showNotification('✅ Reporte creado exitosamente');
        } catch (createError) {
            console.error('Error creando reporte:', createError);
            showNotification('❌ No se pudo crear el reporte');
        } finally {
            setIsCreatingReport(false);
        }
    };

    const handleGenerateLatestOnboardingReport = () => {
        if (!profile?.company_id) return;

        const confirmed = window.confirm(
            `¿Deseas generar un nuevo reporte desde el último onboarding para ${profile.company_name}?`
        );
        if (!confirmed) return;

        setIsGeneratingLatestReport(true);
        showNotification('✅ Generación de reporte encolada exitosamente');

        void apiService.generateLatestOnboardingReport(profile.company_id)
            .then(() => {
                void refreshCompanyReports(profile.company_id);
            })
            .catch((generationError) => {
                console.error('Error generando reporte desde onboarding:', generationError);
                showNotification('❌ No se pudo encolar la generación del reporte');
            })
            .finally(() => {
                setIsGeneratingLatestReport(false);
            });
    };

    useEffect(() => {
        if (!profile?.company_id) return;
        void loadCompanyDocuments(profile.company_id);
    }, [profile?.company_id, loadCompanyDocuments]);

    useEffect(() => {
        if (!profile?.company_id || !isOwner || viewMode !== 'private') return;
        void loadCompanyApplications(profile.company_id);
    }, [profile?.company_id, isOwner, viewMode, loadCompanyApplications]);

    useEffect(() => {
        if (viewMode !== 'private') return;
        if (activeTab !== 'documentos') return;
        if (!profile?.company_id) return;
        void loadCompanyDocuments(profile.company_id);
    }, [activeTab, viewMode, profile?.company_id, loadCompanyDocuments]);

    // --- RENDERIZADOS DE ESTADO ---
    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7400b8] mb-4 mx-auto"></div>
                    <p className="text-slate-500 font-medium">Cargando perfil...</p>
                </div>
            </div>
        );
    }

    if (error || !profile) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-center p-6">
                <div className="text-6xl mb-4 opacity-50">🏢</div>
                <h2 className="text-2xl font-bold text-slate-800 mb-2">Perfil no encontrado</h2>
                <p className="text-slate-500 mb-6">{error}</p>
                <button
                    onClick={() => navigate(-1)}
                    className="px-6 py-2 bg-linear-to-r from-[#7400b8] to-[#5e60ce] text-white font-bold rounded-lg hover:shadow-lg transition"
                >
                    Volver
                </button>
            </div>
        );
    }

    // --- RENDERIZADO PRINCIPAL ---
    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-20">
            <Navbar />

            {showToast && (
                <div className="fixed top-24 right-6 z-50 animate-slide-in-right">
                    <div className="bg-slate-800 text-white px-6 py-3 rounded-xl shadow-lg shadow-slate-800/30 flex items-center gap-3">
                        <span className="text-lg">{toastMessage.split(' ')[0]}</span>
                        <span className="font-medium text-sm">{toastMessage.slice(2)}</span>
                    </div>
                </div>
            )}

            <div className="max-w-7xl mx-auto px-6 pt-24">
                {/* Controles superiores */}
                <div className="mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <button
                        onClick={() => navigate(-1)}
                        className="inline-flex items-center text-slate-500 hover:text-[#7400b8] transition-colors font-medium group"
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
                                    className={`px-4 py-1.5 text-sm font-bold rounded-md transition-all flex items-center gap-2 ${viewMode === 'private' ? 'bg-white text-[#7400b8] shadow-sm' : 'text-slate-500 hover:text-slate-700'
                                        }`}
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
                                    className={`px-4 py-1.5 text-sm font-bold rounded-md transition-all flex items-center gap-2 ${viewMode === 'public' ? 'bg-white text-[#5390d9] shadow-sm' : 'text-slate-500 hover:text-slate-700'
                                        }`}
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

                {/* Header Compartido */}
                <ProfileHeader
                    profile={profile}
                    logoPreview={logoPreview}
                    isOwner={isOwner}
                    viewMode={viewMode}
                    isEditing={isEditing}
                    isSaving={isSaving}
                    editedBriefDescription={editedBriefDescription}
                    editedCompanyMarket={editedCompanyMarket} // PASANDO EL MERCADO
                    onEditToggle={() => setIsEditing(!isEditing)}
                    onSave={handleSaveChanges}
                    onCancel={handleCancelEdit}
                    onLogoChange={handleLogoChange}
                    onBriefDescriptionChange={setEditedBriefDescription}
                    onCompanyMarketChange={setEditedCompanyMarket} // PASANDO HANDLER
                />

                {/* Vista Condicional */}
                {viewMode === 'private' && isOwner ? (
                    <ProfileOwnerView
                        profile={profile}
                        activeTab={activeTab}
                        onTabChange={setActiveTab}
                        isEditing={isEditing}
                        editedDescription={editedDescription}
                        editedServicioOfrecido={editedServicioOfrecido}
                        editedMotivoInversion={editedMotivoInversion}
                        editedRegionOperaciones={editedRegionOperaciones}
                        editedComunaOperaciones={editedComunaOperaciones}
                        editedContactEmail={editedContactEmail}
                        editedContactPhone={editedContactPhone}
                        regionOptions={REGION_OPTIONS}
                        availableComunas={availableComunas}
                        onDescriptionChange={setEditedDescription}
                        onServicioChange={setEditedServicioOfrecido}
                        onMotivoChange={setEditedMotivoInversion}
                        onRegionChange={setEditedRegionOperaciones}
                        onComunaChange={setEditedComunaOperaciones}
                        onContactEmailChange={setEditedContactEmail}
                        onContactPhoneChange={setEditedContactPhone}
                        onUploadDocument={handleUploadDocument}
                        uploadingFolder={uploadingFolder}
                        onDownloadDocument={handleDownloadDocument}
                        downloadingDocId={downloadingDocId}
                        onDeleteDocument={handleDeleteDocument}
                        deletingDocId={deletingDocId}
                        convocatorias={convocatorias}
                        isLoadingConvocatorias={isLoadingConvocatorias}
                        convocatoriasError={convocatoriasError}
                        onRetryLoadConvocatorias={() => loadCompanyApplications(profile.company_id)}
                        onePagerStatus={onePagerStatus}
                        pdfKey={pdfKey}
                        companyId={profile.company_id}
                        accountId={profile.account_id}
                        onSaveOnePager={handleSaveOnePager}
                        showCreateReportButton={isSuperAdminUser}
                        onCreateReport={() => setIsCreateReportModalOpen(true)}
                        showGenerateLatestReportButton={isSuperAdminUser}
                        onGenerateLatestReport={() => {
                            if (!isGeneratingLatestReport) {
                                void handleGenerateLatestOnboardingReport();
                            }
                        }}
                        isGeneratingLatestReport={isGeneratingLatestReport}
                        showCopyOnboardingButton={isSuperAdminUser}
                    />
                ) : (
                    <ProfilePublicView
                        profile={profile}
                        publicTab={publicTab}
                        onTabChange={setPublicTab}
                        onePagerStatus={onePagerStatus}
                        pdfKey={pdfKey}
                        companyId={profile.company_id}
                        companyName={profile.company_name}
                        onNavigate={navigate}
                    />
                )}
            </div>

            <style>{`
        @keyframes slide-in-right {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
        .animate-slide-in-right {
            animation: slide-in-right 0.3s ease-out forwards;
        }
        @keyframes fade-in {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in {
            animation: fade-in 0.4s ease-out forwards;
        }
        `}</style>

            <CreateReportModal
                isOpen={isCreateReportModalOpen}
                onClose={() => {
                    if (!isCreatingReport) setIsCreateReportModalOpen(false);
                }}
                onSubmit={handleCreateReport}
                companies={createReportCompanyOptions}
                preselectedCompanyId={profile.company_id}
                isSubmitting={isCreatingReport}
                title="Crear Reporte para Empresa"
            />
        </div>
    );
};