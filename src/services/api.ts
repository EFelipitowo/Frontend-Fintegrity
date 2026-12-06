// Usamos una ruta relativa para el proxy local (Vite) o la variable de entorno en producción
export const API_URL = import.meta.env.DEV
    ? '/api' // Proxy local configurado en vite.config.ts
    : import.meta.env.VITE_API_URL;

// --- INTERFACES DE PAYLOADS (DTOs) ---
export interface CreateConvocationDTO {
    convocationName: string;
    description: string;
    basisUrl?: string;
    startDate?: string; // formato YYYY-MM-DD o ISO
    endDate?: string;
    participantsLimit?: number;
}

export interface UpdateConvocationDTO {
    convocationName?: string;
    description?: string;
    basisUrl?: string;
    startDate?: string;
    endDate?: string;
    participantsLimit?: number;
}

export interface ConvocationApplicationFormDTO {
    formTemplateId: string;
}

export interface GeneratePostulacionesBatchDTO {
    companyId: string;
    convocationIds: string[];
    context?: {
        triggeredBy?: string;
    };
}

export interface CompanyConvocationApplicationsQuery {
    companyId: string;
}
export interface UpdateCompanyDTO {
    companyName?: string;
    description?: string;
    businessPhase?: string;
}

export interface FormAnswer {
    questionId: number;
    answer: string | string[];
}

export interface SubmitFormDTO { 
    title: string;
    answers: FormAnswer[];
    convocationId?: string;
    formTemplateId?: string;
    companyId?: string;
    userCompanyId?: string;
    applyingCompanyId?: string;
} 

export interface UpdateFormDTO {
    answers?: FormAnswer[];
    formStatusCode?: string;
    contact_name?: string;
    contact_email?: string;
    contact_phone?: string;
    answers_review?: unknown;
    answersReview?: unknown;
}

export interface LatestOnboardingAnswer {
    questionId?: number;
    question_id?: number;
    question?: string;
    text?: string;
    answer?: unknown;
    value?: unknown;
}

export interface LatestOnboardingForm {
    id?: string;
    formId?: string;
    form_id?: string;
    formTemplateId?: string;
    form_template_id?: string;
    companyId?: string;
    company_id?: string;
    submittedAt?: string;
    createdAt?: string;
    updatedAt?: string;
    answers?: LatestOnboardingAnswer[];
}

export interface LatestOnboardingResponse {
    latestOnboarding: LatestOnboardingForm | null;
    currentOnboardingTemplate: unknown;
    requiresNewOnboarding: boolean;
}

export interface LatestOnboardingQuery {
    companyId?: string;
    accountId?: string;
}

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

export type ReviewFormDecision = 'ACCEPT' | 'DENY';
export type ConvocationSubmissionStatus = 'sent' | 'accepted' | 'denied' | 'all';

export interface UploadFileParams {
    ownerCompanyId?: string;
    convocationId?: string;
    convocationFolder?: string;
    companyFolder?: string;
    accountFolder?: string;
}

export interface FileMetadataItem {
    fileId: string;
    ownerCompanyId: string;
    companyFolder: string;
    convocationId: string | null;
    meetingId: string | null;
    fileName: string;
    fileType: string;
    createdBy: string;
    createdAt: string;
    downloadUrl: string;
}

export interface FilesMetadataResponse {
    count: number;
    files: FileMetadataItem[];
}

export interface Convocation {
    convocationId: string;
    convocationName: string;
    description: string;
    basisUrl: string;
    startDate: string;
    endDate: string;
    participantsLimit: number;
    createdAt: string;
    ownerCompanyId?: string;
}

export type ReportsScope = 'mine' | 'all';

export interface ReportFilters {
    companyId?: string;
    reportName?: string;
    contactEmail?: string;
    formStatus?: string;
    hasForm?: boolean;
    createdAtFrom?: string;
    createdAtTo?: string;
    scope?: ReportsScope;
}

export interface CreateReportDTO {
    companyId: string;
    reportName: string;
    file: File;
}

export interface ReportItem {
    report_id: string;
    company_id: string;
    form_id: string | null;
    report_name: string | null;
    report_url: string | null;
    contact_email: string | null;
    contact_rut: string | null;
    created_at: string;
    form_status_id: string | null;
    form_status_code: string | null;
    form_status_name: string | null;
}

export interface ReportsMeta {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
}

export interface ReportsListResponse {
    data: ReportItem[];
    meta: ReportsMeta;
    scope: ReportsScope;
}

export interface ReportFeedbackItem {
    questionId: number;
    advisorFeedback: string;
}

export interface UpdateReportFeedbackDTO {
    reportId?: string;
    feedback: ReportFeedbackItem[];
}

export interface UpdateReportReviewedAnswersDTO {
    answers_review: unknown;
    answersReview?: unknown;
}


// --- FUNCIÓN BASE ---

// Función genérica interceptora para peticiones
async function fetchWithAuth(endpoint: string, options: RequestInit = {}) {
    const token = localStorage.getItem('accessToken');
    const headers = new Headers(options.headers || {});

    // Solo agregar el token si existe y es válido
    if (token && token !== 'undefined' && token !== 'null') {
        headers.set('Authorization', `Bearer ${token}`);
    }

    // Si el body es un objeto (no FormData), agregar Content-Type
    if (options.body && !(options.body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers,
    });

    // --- NUEVO: Interceptar 401 (No Autorizado) por Token Expirado ---
    if (response.status === 401) {
        // Disparamos un evento global para que el AuthContext lo escuche
        window.dispatchEvent(new Event('unauthorized'));
        throw new Error('Tu sesión ha expirado.');
    }

    // Algunos endpoints pueden devolver un error en texto plano en lugar de JSON, esto previene que se rompa
    const contentType = response.headers.get("content-type");
    let data;
    if (contentType && contentType.indexOf("application/json") !== -1) {
        data = await response.json();
    } else {
        data = { message: await response.text() };
    }

    if (!response.ok) {
        throw new Error(data.message || data.error || 'Error en la petición a la API');
    }

    return data;
}

async function fetchWithAuthFallback<T>(
    candidates: Array<{ endpoint: string; options?: RequestInit }>
): Promise<T> {
    let lastError: unknown = null;

    for (const candidate of candidates) {
        try {
            return await fetchWithAuth(candidate.endpoint, candidate.options) as T;
        } catch (error) {
            lastError = error;
        }
    }

    throw lastError instanceof Error
        ? lastError
        : new Error('Error en la petición a la API');
}

async function downloadWithAuth(endpoint: string, fallbackFileName: string) {
    const token = localStorage.getItem('accessToken');
    const headers = new Headers();

    if (token && token !== 'undefined' && token !== 'null') {
        headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'GET',
        headers
    });

    if (response.status === 401) {
        window.dispatchEvent(new Event('unauthorized'));
        throw new Error('Tu sesión ha expirado.');
    }

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'No se pudo descargar el archivo');
    }

    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');

    const dispositionHeader = response.headers.get('content-disposition') || '';
    const matchedFileName = dispositionHeader.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
    const decodedName = decodeURIComponent(matchedFileName?.[1] || matchedFileName?.[2] || fallbackFileName);

    anchor.href = blobUrl;
    anchor.download = decodedName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(blobUrl);
}

// --- CATÁLOGO DE ENDPOINTS ---

export const apiService = {

    // --- ACCOUNTS ---
    getAccounts: (page = 1, limit = 10000, filters = '') =>
        fetchWithAuth(`/accounts?page=${page}&limit=${limit}${filters}`),

    getAccountMe: () =>
        fetchWithAuth(`/accounts/me`),

    getAccountCompanies: () =>
        fetchWithAuth(`/accounts/me/companies`),  

    updateAccountIsActive: (accountId: string, isActive: boolean) =>
        fetchWithAuth(`/accounts/${accountId}/is-active`, {
            method: 'PATCH',
            body: JSON.stringify({ isActive })
        }),

    assignAccountToCompany: (data: { companyId: string; accountId: string; role: string }) =>
        fetchWithAuth(`/accounts/memberships`, {
            method: 'POST',
            body: JSON.stringify(data)
        }),

    removeAccountFromCompany: (accountId: string, companyId: string) =>
        fetchWithAuth(`/accounts/${accountId}/memberships/${companyId}`, {
            method: 'DELETE',
        }),

    getCompanyMemberships: (companyId: string) =>
        fetchWithAuth(`/companies/${companyId}/memberships`),
        
    updatePersonalData: (accountId: string, data: { firstName: string; lastName: string }) =>
        fetchWithAuth(`/accounts/${accountId}/person`, {
            method: 'PATCH',
            body: JSON.stringify(data)
        }),

    changePassword: (data: { currentPassword: string; newPassword: string }) =>
        fetchWithAuth(`/auth/change-password`, {
            method: 'POST', // O 'PUT', dependiendo de tu API
            body: JSON.stringify(data)
        }),

    // --- CLAIMS ---
    getClaimableCompaniesByEmail: () =>
        fetchWithAuth(`/companies/claimable/by-report-email`),

    claimCompanyByEmail: (data: { companyId: string }) =>
        fetchWithAuth(`/companies/claim/by-report-email`, {
            method: 'POST',
            body: JSON.stringify(data)
        }),

    checkCompanyOnboarding: (companyId: string) =>
        fetchWithAuth(`/companies/${companyId}/onboarding`),

    // --- COMPANIES ---
    createCompany: (data: { name: string; company_rut?: string; businessPhase?: string; companyType?: 'Empresa' | 'Patrocinador';description?: string; publicProfile?: Record<string, unknown>}) =>
        fetchWithAuth(`/companies`, {
            method: 'POST',
            body: JSON.stringify(data)
        }),

    uploadCompanyLogo: (companyId: string, file: File) => {
        const formData = new FormData();
        formData.append('logo', file); // 'logo' es el nombre del campo (body form-data)

        return fetchWithAuth(`/companies/${companyId}/logo`, {
            method: 'PUT',
            body: formData
        });
    },

    getCompanies: (page = 1, limit = 10000, filters = '') =>
        fetchWithAuth(`/companies?page=${page}&limit=${limit}${filters}`),

    getCompaniesForPostulaciones: () =>
        fetchWithAuth(`/companies?page=1&limit=100&ownershipScope=all`),

    getCompanyById: (id: string) =>
        fetchWithAuth(`/companies/${id}`),

    updateCompanyIsActive: (companyId: string, isActive: boolean) =>
        fetchWithAuth(`/companies/${companyId}/is-active`, {
            method: 'PATCH',
            body: JSON.stringify({ isActive })
        }),

updateCompany: (companyId: string, data: Record<string, unknown>, name?: string) => {
        // Agregamos 'companyMarket' a la lista de llaves explícitas
        const hasExplicitPayload = [
            'publicProfile',
            'companyName',
            'businessPhase',
            'companyType',
            'name',
            'companyMarket' 
        ].some((key) => key in data);

        const payload: Record<string, unknown> = hasExplicitPayload
            ? { ...data }
            : { publicProfile: data };

        if (name !== undefined) {
            payload.name = name;
        }

        return fetchWithAuth(`/companies/${companyId}`, {
            method: 'PUT',
            body: JSON.stringify(payload)
        });
    },

    // --- CONVOCATIONS ---
    getConvocations: (page = 1, limit = 10000, filters = '', includeSponsors = false) => {
        const includeSponsorsParam = includeSponsors ? '&includeSponsors=true' : '';
        return fetchWithAuth(`/convocations?page=${page}&limit=${limit}${filters}${includeSponsorsParam}`);
    },

    getConvocationsForPostulaciones: () =>
        fetchWithAuth(`/convocations?page=1&limit=100&hasApplicationFormTemplate=true&includeInactive=true&includeSponsors=true`),

    getConvocationsByOwnerCompany: (
    ownerCompanyId: string,
    page = 1,
    limit = 50,
    includeSponsors = true
) => {
    const includeSponsorsParam = includeSponsors ? '&includeSponsors=true' : '';
    return fetchWithAuth(
        `/convocations?page=${page}&limit=${limit}&ownerCompanyId=${encodeURIComponent(ownerCompanyId)}${includeSponsorsParam}`
    );
},

    getConvocationById: (id: string) =>
        fetchWithAuth(`/convocations/${id}`),

    getConvocationByIdPublic: (id: string) =>
        fetchWithAuth(`/convocations/${id}/public`),

    getConvocationByIdPrivate: (id: string) =>
        fetchWithAuth(`/convocations/${id}/private`),

    getConvocationParticipants: (convocationId: string) =>
        fetchWithAuth(`/convocations/${convocationId}/participants`),

    getConvocationCompanies: (convocationId: string, role?: string) => {
        const query = role ? `?role=${encodeURIComponent(role)}` : '';
        return fetchWithAuth(`/convocations/${convocationId}/companies${query}`);
    },

    createConvocation: (data: CreateConvocationDTO, companyId: string) => {
        const ownerCompanyId = companyId.trim();
        if (!ownerCompanyId) {
            throw new Error('ownerCompanyId is required for SuperAdmin');
        }

        const normalizedPayload = {
            ...data,
            ownerCompanyId,
        } as Record<string, unknown>;

        // Evitamos enviar strings vacíos para los campos opcionales.
        Object.keys(normalizedPayload).forEach((key) => {
            if (normalizedPayload[key] === '') {
                delete normalizedPayload[key];
            }
        });

        return fetchWithAuth(`/convocations`, {
            method: 'POST',
            body: JSON.stringify(normalizedPayload)
        });
    },

    updateConvocation: (convocationId: string, data: UpdateConvocationDTO) => {
        const normalizedPayload = { ...data } as Record<string, unknown>;

        // Evitamos enviar strings vacíos para mantener el contrato del backend.
        Object.keys(normalizedPayload).forEach((key) => {
            if (normalizedPayload[key] === '') {
                delete normalizedPayload[key];
            }
        });

        return fetchWithAuth(`/convocations/${convocationId}`, {
            method: 'PUT',
            body: JSON.stringify(normalizedPayload)
        });
    },

    deleteConvocationPermanent: (convocationId: string) =>
        fetchWithAuth(`/convocations/${convocationId}/permanent`, {
            method: 'DELETE'
        }),

    hideConvocation: (convocationId: string) =>
        fetchWithAuth(`/convocations/${convocationId}/hide`, {
            method: 'PATCH'
        }),

    showConvocation: (convocationId: string) =>
        fetchWithAuth(`/convocations/${convocationId}/show`, {
            method: 'PATCH'
        }),

    setConvocationApplicationForm: (convocationId: string, data: ConvocationApplicationFormDTO) =>
        fetchWithAuth(`/convocations/${convocationId}/application-form`, {
            method: 'PUT',
            body: JSON.stringify(data)
        }),

    generatePostulacionesBatch: (data: GeneratePostulacionesBatchDTO) =>
        fetchWithAuth(`/forms/convocations/generate-batch`, {
            method: 'POST',
            body: JSON.stringify(data)
        }),

    getConvocationApplicationForm: (convocationId: string) =>
        fetchWithAuth(`/convocations/${convocationId}/application-form`),

    // --- FORMS ---
    getConvocationFormSubmissions: (convocationId: string, status: ConvocationSubmissionStatus = 'all') =>
        fetchWithAuth(`/forms/convocations/${convocationId}/submissions?status=${encodeURIComponent(status)}`),

    getCompanyConvocationApplications: ({ companyId }: CompanyConvocationApplicationsQuery) =>
        fetchWithAuth(`/forms/convocations/applications?companyId=${encodeURIComponent(companyId)}`),

    getFormById: (formId: string) =>
        fetchWithAuth(`/forms/${formId}`),

    getLatestOnboarding: async (queryParams?: string | LatestOnboardingQuery): Promise<LatestOnboardingResponse> => {
        const companyId = typeof queryParams === 'string'
            ? queryParams
            : queryParams?.companyId;
        const accountId = typeof queryParams === 'string'
            ? undefined
            : queryParams?.accountId;

        const params = new URLSearchParams();
        if (companyId) params.set('companyId', companyId);
        if (accountId) params.set('accountId', accountId);

        const query = params.toString() ? `?${params.toString()}` : '';
        const raw = await fetchWithAuth(`/forms/onboarding/latest${query}`) as unknown;

        const root = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
        const nestedData = root.data;
        const data = (nestedData && typeof nestedData === 'object'
            ? nestedData
            : root) as Record<string, unknown>;

        const rawCamel = data.requiresNewOnboarding;
        const rawSnake = data.requires_new_onboarding;
        const parsedRequiresNewOnboarding = parseBooleanLike(rawCamel ?? rawSnake);

        if (import.meta.env.DEV) {
            console.log('[getLatestOnboarding] requiresNewOnboarding flags', {
                companyId: companyId ?? null,
                accountId: accountId ?? null,
                rawCamel,
                rawSnake,
                parsed: parsedRequiresNewOnboarding,
                payloadShape: {
                    hasDataWrapper: Boolean(root.data && typeof root.data === 'object')
                }
            });
        }

        return {
            latestOnboarding: (data.latestOnboarding ?? data.latest_onboarding ?? null) as LatestOnboardingForm | null,
            currentOnboardingTemplate: data.currentOnboardingTemplate ?? data.current_onboarding_template ?? null,
            requiresNewOnboarding: parsedRequiresNewOnboarding
        };
    },

    updateForm: (formId: string, data: UpdateFormDTO) =>
        fetchWithAuth(`/forms/${formId}`, {
            method: 'PATCH',
            body: JSON.stringify(data)
        }),

    reviewForm: (formId: string, decision: ReviewFormDecision) =>
        fetchWithAuth(`/forms/${formId}/review`, {
            method: 'POST',
            body: JSON.stringify({ decision })
        }),

    getFormTemplate: (templateId: string) =>
        fetchWithAuth(`/forms/template/${templateId}`),

    // Obtener qué plantilla está asignada a una Feature Key (ej: 'company_onboarding')
    getFormTemplateFeatureKey: (featureKey: string) =>
        fetchWithAuth(`/forms/template/platform/${featureKey}`),

    // Asignar una plantilla a una Feature Key (PUT)
    setPlatformTemplateFeatureSelection: (featureKey: string, data: { formTemplateId: string }) =>
        fetchWithAuth(`/forms/template/platform/${featureKey}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        }),

    createFormTemplate: (data: {
        name: string;
        description: string;
        questions: unknown[];
        title?: string;
        companyId?: string;
        company_id?: string;
        templateCategory?: string;
        template_category?: string;
    }) =>
        fetchWithAuth(`/forms/template`, {
            method: 'POST',
            body: JSON.stringify(data)
        }),
    
    createNewFormBuilder: (data: Record<string, unknown>) =>
        fetchWithAuth(`/forms`, {
            method: 'POST',
            body: JSON.stringify(data)
        }),
    
    getFormTemplates: (page = 1, limit = 10000, filters = '') =>
        fetchWithAuth(`/form-templates?page=${page}&limit=${limit}${filters}`),

    getCompanyFormTemplates: (companyId: string, templateCategory = 'convocation_application') =>
        fetchWithAuth(`/forms/template/company/${companyId}?templateCategory=${encodeURIComponent(templateCategory)}`),
    
    updateFormTemplate: (templateId: string, data: { name?: string; description?: string; questions?: unknown[] }) =>
    fetchWithAuth(`/forms/template/${templateId}`, {
        method: 'PUT',
        body: JSON.stringify(data)
    }),

    // Usamos SubmitFormDTO en lugar de "any"
    submitForm: (data: SubmitFormDTO) =>
        fetchWithAuth(`/forms`, {
            method: 'POST',
            body: JSON.stringify(data)
        }),

    // --- ONE PAGER ---
    uploadOnePager: (companyId: string, onePager: File) => {
        const formData = new FormData();
        // Asumimos que la llave que espera el backend es 'file', cámbiala si es 'onepager' o 'document'
        formData.append('file', onePager); 
        
        return fetchWithAuth(`/companies/${companyId}/one-pager`, {
            method: 'PUT', // O 'POST', según lo que espere tu backend
            body: formData
        });
    },

    deleteOnePager: (companyId: string) =>
        fetchWithAuth(`/companies/${companyId}/one-pager`, {
            method: 'DELETE'
        }),

    // --- REPORTS / ASESORÍAS ---
    getCompanyReports: (companyId: string) =>
        fetchWithAuth(`/companies/${companyId}/reports`),

    createReport: (data: CreateReportDTO) =>
    {
        const formData = new FormData();
        formData.append('companyId', data.companyId);
        formData.append('reportName', data.reportName);
        formData.append('file', data.file);

        return fetchWithAuth(`/reports`, {
            method: 'POST',
            body: formData
        });
    },

    generateLatestOnboardingReport: (companyId: string) =>
        fetchWithAuth(`/reports/generate-latest-onboarding/${encodeURIComponent(companyId)}`, {
            method: 'POST'
        }),

    getReportById: (reportId: string) =>
        fetchWithAuthFallback([
            { endpoint: `/reports/${reportId}` },
            { endpoint: `/reports/${reportId}/detail` },
            { endpoint: `/reports/${reportId}/details` }
        ]),

    getReports: (page = 1, limit = 10000, filters: ReportFilters = {}) => {
        const params = new URLSearchParams({
            page: String(page),
            limit: String(limit)
        });

        Object.entries(filters).forEach(([key, value]) => {
            if (value === undefined || value === null || value === '') return;
            params.set(key, typeof value === 'boolean' ? String(value) : String(value));
        });

        return fetchWithAuth(`/reports?${params.toString()}`) as Promise<ReportsListResponse>;
    },

    deleteReport: (reportId: string) =>
        fetchWithAuth(`/reports/${reportId}`, {
            method: 'DELETE'
        }),

    getPromptByKey: (promptKey: string) =>
        fetchWithAuth(`/prompts/${encodeURIComponent(promptKey)}`),

    updatePromptByKey: (promptKey: string, promptText: string) => {
        const payload = {
            prompt: promptText,
            text: promptText,
            content: promptText,
            value: promptText,
            prompt_text: promptText,
            promptText,
        };

        return fetchWithAuthFallback([
            {
                endpoint: `/prompts/${encodeURIComponent(promptKey)}`,
                options: {
                    method: 'PATCH',
                    body: JSON.stringify(payload)
                }
            },
            {
                endpoint: `/prompts/${encodeURIComponent(promptKey)}`,
                options: {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                }
            },
            {
                endpoint: `/prompts/${encodeURIComponent(promptKey)}`,
                options: {
                    method: 'POST',
                    body: JSON.stringify(payload)
                }
            }
        ]);
    },

    updateReportFeedback: (reportId: string, data: UpdateReportFeedbackDTO) =>
        fetchWithAuthFallback([
            {
                endpoint: `/reports/${reportId}/feedback`,
                options: {
                    method: 'PATCH',
                    body: JSON.stringify(data)
                }
            },
            {
                endpoint: `/reports/${reportId}/feedback`,
                options: {
                    method: 'POST',
                    body: JSON.stringify(data)
                }
            },
            {
                endpoint: `/reports/${reportId}/advisor-feedback`,
                options: {
                    method: 'PATCH',
                    body: JSON.stringify(data)
                }
            },
            {
                endpoint: `/reports/${reportId}`,
                options: {
                    method: 'PATCH',
                    body: JSON.stringify(data)
                }
            }
        ]),

    updateReportReviewedAnswers: (reportId: string, answersReview: unknown) => {
        const payload: UpdateReportReviewedAnswersDTO = {
            answers_review: answersReview,
            answersReview,
        };

        return fetchWithAuthFallback([
            {
                endpoint: `/reports/${reportId}/answers-review`,
                options: {
                    method: 'PATCH',
                    body: JSON.stringify(payload)
                }
            },
            {
                endpoint: `/reports/${reportId}/review-answers`,
                options: {
                    method: 'PATCH',
                    body: JSON.stringify(payload)
                }
            },
            {
                endpoint: `/reports/${reportId}`,
                options: {
                    method: 'PATCH',
                    body: JSON.stringify(payload)
                }
            }
        ]);
    },

    // --- FILES (Subida de documentos) ---
    // Usamos la interfaz UploadFileParams para los parámetros
    uploadFile: (file: File, params: UploadFileParams) => {
        const formData = new FormData();
        formData.append('file', file);

        // Agregar los parámetros adicionales requeridos por tu API
        Object.entries(params).forEach(([key, value]) => {
            if (value) formData.append(key, value);
        });

        // Al enviar FormData, fetch automáticamente pone el Content-Type multipart/form-data
        return fetchWithAuth(`/files/upload`, {
            method: 'POST',
            body: formData
        });
    },

    getFilesMetadata: (ownerCompanyId: string, companyFolder: string) => {
        const query = new URLSearchParams({ ownerCompanyId, companyFolder }).toString();
        return fetchWithAuth(`/files/metadata?${query}`) as Promise<FilesMetadataResponse>;
    },

    downloadFileById: (fileId: string, fileName: string) =>
        downloadWithAuth(`/files/${fileId}/download`, fileName),

    deleteFileById: (fileId: string) =>
        fetchWithAuth(`/files/${fileId}`, {
            method: 'DELETE'
        })
};