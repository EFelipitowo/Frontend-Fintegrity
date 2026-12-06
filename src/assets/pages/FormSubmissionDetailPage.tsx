import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Navbar from '../../components/NavBar';
import { apiService, type ReviewFormDecision } from '../../services/api';

type ApplicationStatus = 'pending' | 'approved' | 'denied';

interface FormAnswerItem {
    questionId: number | null;
    sectionId: number | null;
    order: number | null;
    question: string;
    answer: string;
}

interface TemplateQuestionRef {
    questionId: number;
    text: string;
    section_id?: number;
    order?: number;
}

interface TemplateSectionRef {
    section_id: number;
    section_title: string;
    description?: string | null;
}

interface SectionAnswersGroup {
    sectionId: number;
    sectionTitle: string;
    answers: FormAnswerItem[];
}

interface SubmissionSummary {
    id: string;
    formId: string;
    companyName: string;
    email: string;
    submittedAt: string;
    status: ApplicationStatus;
}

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
    if (raw.includes('DENIED') || raw.includes('DENY') || raw.includes('REJECTED')) return 'denied';
    if (raw.includes('ACCEPTED') || raw.includes('APPROVED') || raw.includes('ACCEPT')) return 'approved';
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

const getFormRecordFromPayload = (payload: unknown): Record<string, unknown> => {
    if (!payload || typeof payload !== 'object') return {};
    const root = payload as Record<string, unknown>;
    if (root.data && typeof root.data === 'object') return root.data as Record<string, unknown>;
    return root;
};

const getAnswersFromFormResponse = (payload: unknown): unknown[] => {
    const formRecord = getFormRecordFromPayload(payload);
    const answersCandidate = formRecord.answers
        ?? formRecord.form_answers
        ?? formRecord.responses
        ?? formRecord.questionsAndAnswers
        ?? [];

    return Array.isArray(answersCandidate) ? answersCandidate : [];
};

const normalizeTemplateQuestions = (value: unknown): TemplateQuestionRef[] => {
    if (!Array.isArray(value)) return [];

    return value
        .map((rawQuestion, index) => {
            const question = typeof rawQuestion === 'object' && rawQuestion !== null ? rawQuestion as Record<string, unknown> : {};
            const text = String(question.text ?? question.question ?? question.label ?? '').trim();
            if (!text) return null;

            const parsedQuestionId = Number(question.questionId ?? question.question_id ?? question.id);
            const sectionId = Number(question.section_id ?? question.sectionId);
            const order = Number(question.order ?? question.position ?? index + 1);

            return {
                questionId: Number.isFinite(parsedQuestionId) ? parsedQuestionId : index + 1,
                text,
                section_id: Number.isFinite(sectionId) ? sectionId : undefined,
                order: Number.isFinite(order) ? order : index + 1,
            } as TemplateQuestionRef;
        })
        .filter((question): question is TemplateQuestionRef => question !== null)
        .sort((a, b) => {
            const aSection = Number(a.section_id ?? Number.MAX_SAFE_INTEGER);
            const bSection = Number(b.section_id ?? Number.MAX_SAFE_INTEGER);
            if (aSection !== bSection) return aSection - bSection;
            return Number(a.order ?? Number.MAX_SAFE_INTEGER) - Number(b.order ?? Number.MAX_SAFE_INTEGER);
        });
};

const getQuestionsFromFormResponse = (payload: unknown): TemplateQuestionRef[] => {
    const formRecord = getFormRecordFromPayload(payload);
    return normalizeTemplateQuestions(formRecord.questions);
};

const getSectionsFromFormResponse = (payload: unknown): TemplateSectionRef[] => {
    const formRecord = getFormRecordFromPayload(payload);
    const rawSections = formRecord.sections;
    if (!Array.isArray(rawSections)) return [];

    return rawSections
        .map((rawSection) => {
            const section = typeof rawSection === 'object' && rawSection !== null ? rawSection as Record<string, unknown> : {};
            const sectionId = Number(section.section_id ?? section.sectionId ?? section.id);
            if (!Number.isFinite(sectionId)) return null;

            return {
                section_id: sectionId,
                section_title: String(section.section_title ?? section.sectionTitle ?? section.title ?? `Seccion ${sectionId}`),
                description: section.description ? String(section.description) : null,
            } as TemplateSectionRef;
        })
        .filter((section): section is TemplateSectionRef => section !== null)
        .sort((a, b) => a.section_id - b.section_id);
};

const getFormTitleFromFormResponse = (payload: unknown): string => {
    const formRecord = getFormRecordFromPayload(payload);
    return String(formRecord.title ?? formRecord.form_title ?? '').trim();
};

const getFormSubmittedAtFromFormResponse = (payload: unknown): string => {
    const formRecord = getFormRecordFromPayload(payload);
    return String(formRecord.submittedAt ?? formRecord.createdAt ?? formRecord.created_at ?? '').trim();
};

const getTemplateIdFromFormResponse = (payload: unknown): string => {
    const formRecord = getFormRecordFromPayload(payload);
    return String(
        formRecord.formTemplateId
        ?? formRecord.form_template_id
        ?? formRecord.templateId
        ?? formRecord.template_id
        ?? ''
    ).trim();
};

const getTemplateDataFromResponse = (payload: unknown): { questions: TemplateQuestionRef[]; sections: TemplateSectionRef[] } => {
    const root = payload as Record<string, unknown>;
    const data = (root?.data && typeof root.data === 'object' ? root.data : root) as Record<string, unknown>;
    const questions = Array.isArray(data.questions) ? data.questions as TemplateQuestionRef[] : [];
    const sections = Array.isArray(data.sections) ? data.sections as TemplateSectionRef[] : [];

    return { questions, sections };
};

const getQuestionMapFromTemplateQuestions = (questions: TemplateQuestionRef[]): Map<number, string> => {

    return new Map(
        questions
            .map((question) => [Number(question.questionId), String(question.text || '')] as const)
            .filter(([questionId, text]) => Number.isFinite(questionId) && text.trim().length > 0)
    );
};

const normalizeAnswersFromUnknown = (
    value: unknown,
    questionMap: Map<number, string>,
    templateQuestions: TemplateQuestionRef[]
): FormAnswerItem[] => {
    const sortedTemplateQuestions = [...templateQuestions].sort((a, b) => {
        const aSection = Number(a.section_id ?? Number.MAX_SAFE_INTEGER);
        const bSection = Number(b.section_id ?? Number.MAX_SAFE_INTEGER);
        if (aSection !== bSection) return aSection - bSection;
        return Number(a.order ?? Number.MAX_SAFE_INTEGER) - Number(b.order ?? Number.MAX_SAFE_INTEGER);
    });

    if (!Array.isArray(value)) {
        return sortedTemplateQuestions.map((question) => ({
            questionId: Number(question.questionId),
            sectionId: Number.isFinite(Number(question.section_id)) ? Number(question.section_id) : null,
            order: Number.isFinite(Number(question.order)) ? Number(question.order) : null,
            question: String(question.text || ''),
            answer: 'Sin respuesta',
        }));
    }

    if (value.length === 0 && sortedTemplateQuestions.length > 0) {
        return sortedTemplateQuestions.map((question) => ({
            questionId: Number(question.questionId),
            sectionId: Number.isFinite(Number(question.section_id)) ? Number(question.section_id) : null,
            order: Number.isFinite(Number(question.order)) ? Number(question.order) : null,
            question: String(question.text || ''),
            answer: 'Sin respuesta',
        }));
    }

    return value.map((rawItem, index) => {
        const item = typeof rawItem === 'object' && rawItem !== null ? rawItem as Record<string, unknown> : {};
        const templateQuestionByIndex = sortedTemplateQuestions[index];
        const questionId = Number(item.questionId ?? item.question_id ?? item.id ?? templateQuestionByIndex?.questionId);
        const questionFromTemplate = Number.isFinite(questionId) ? questionMap.get(questionId) : templateQuestionByIndex?.text;
        const question = String(
            questionFromTemplate
            ?? item.question
            ?? item.questionText
            ?? item.questionLabel
            ?? item.label
            ?? item.title
            ?? `Pregunta ${index + 1}`
        );

        const sectionId = Number(item.section_id ?? item.sectionId ?? templateQuestionByIndex?.section_id);
        const order = Number(item.order ?? item.position ?? templateQuestionByIndex?.order ?? index + 1);
        const answerCandidate =
            typeof rawItem === 'object' && rawItem !== null
                ? (item.answer ?? item.value ?? item.response ?? item.selectedValue)
                : rawItem;
        const answer = answerToString(answerCandidate ?? '');

        return {
            questionId: Number.isFinite(questionId) ? questionId : null,
            sectionId: Number.isFinite(sectionId) ? sectionId : null,
            order: Number.isFinite(order) ? order : null,
            question,
            answer: answer.trim().length > 0 ? answer : 'Sin respuesta',
        };
    });
};

const groupAnswersBySections = (answers: FormAnswerItem[], questions: TemplateQuestionRef[], sections: TemplateSectionRef[]): SectionAnswersGroup[] => {
    if (answers.length === 0) return [];

    const sectionTitleMap = new Map<number, string>(
        sections
            .map((section) => [Number(section.section_id), String(section.section_title || 'Sección')] as const)
            .filter(([sectionId]) => Number.isFinite(sectionId))
    );

    const questionSectionMap = new Map<number, number>(
        questions
            .map((question) => [Number(question.questionId), Number(question.section_id)] as const)
            .filter(([questionId, sectionId]) => Number.isFinite(questionId) && Number.isFinite(sectionId))
    );

    const sectionOrderMap = new Map<number, number>(
        sections.map((section, index) => [Number(section.section_id), index] as const)
    );

    const grouped = new Map<number, SectionAnswersGroup>();
    const fallbackSectionId = -1;

    for (const answer of answers) {
        const mappedSectionId = answer.sectionId ?? (answer.questionId !== null ? questionSectionMap.get(answer.questionId) : undefined);
        const sectionId = mappedSectionId ?? fallbackSectionId;
        const sectionTitle = sectionId === fallbackSectionId
            ? 'Otras respuestas'
            : (sectionTitleMap.get(sectionId) || `Sección ${sectionId}`);

        if (!grouped.has(sectionId)) {
            grouped.set(sectionId, {
                sectionId,
                sectionTitle,
                answers: []
            });
        }

        grouped.get(sectionId)?.answers.push(answer);
    }

    for (const section of grouped.values()) {
        section.answers.sort((a, b) => {
            const aOrder = a.order ?? Number.MAX_SAFE_INTEGER;
            const bOrder = b.order ?? Number.MAX_SAFE_INTEGER;
            return aOrder - bOrder;
        });
    }

    return Array.from(grouped.values()).sort((a, b) => {
        const aOrder = sectionOrderMap.get(a.sectionId) ?? Number.MAX_SAFE_INTEGER;
        const bOrder = sectionOrderMap.get(b.sectionId) ?? Number.MAX_SAFE_INTEGER;
        return aOrder - bOrder;
    });
};

const normalizeSubmissions = (payload: unknown): SubmissionSummary[] => {
    return getArrayFromResponse(payload).map((entry, index) => {
        const item = typeof entry === 'object' && entry !== null ? entry as Record<string, unknown> : {};
        const formId = String(item.formId ?? item.form_id ?? item.id ?? `form-${index + 1}`);
        const company = item.company && typeof item.company === 'object' ? item.company as Record<string, unknown> : {};

        return {
            id: formId,
            formId,
            companyName: String(item.companyName ?? item.company_name ?? company.company_name ?? company.name ?? `Empresa ${index + 1}`),
            email: String(item.contactEmail ?? item.email ?? company.email ?? 'sin-correo@empresa.cl'),
            submittedAt: String(item.submittedAt ?? item.createdAt ?? item.created_at ?? new Date().toISOString().split('T')[0]),
            status: normalizeStatus(item.status ?? item.formStatus ?? item.companyConvocationStatus),
        };
    });
};

export const FormSubmissionDetailPage = () => {
    const { id: convocationId = '', formId = '' } = useParams();
    const navigate = useNavigate();
    const location = useLocation();

    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [answers, setAnswers] = useState<FormAnswerItem[]>([]);
    const [sectionedAnswers, setSectionedAnswers] = useState<SectionAnswersGroup[]>([]);
    const [submission, setSubmission] = useState<SubmissionSummary | null>(null);
    const [formTitle, setFormTitle] = useState('Formulario de postulación');
    const [isReviewing, setIsReviewing] = useState(false);
    const [reviewResult, setReviewResult] = useState<Exclude<ApplicationStatus, 'pending'> | null>(null);
    const redirectTimerRef = useRef<number | null>(null);

    const applicantFromState = useMemo(() => {
        const state = location.state as { applicant?: Partial<SubmissionSummary> } | null;
        return state?.applicant ?? null;
    }, [location.state]);

    const loadSubmission = useCallback(async () => {
        if (!convocationId || !formId) {
            setError('No se encontraron los datos del formulario.');
            setIsLoading(false);
            return;
        }

        try {
            setIsLoading(true);
            setError(null);

            const [submissionResponse, formResponse] = await Promise.all([
                apiService.getConvocationFormSubmissions(convocationId, 'all'),
                apiService.getFormById(formId)
            ]);
            const formRecord = getFormRecordFromPayload(formResponse);
            const submissions = normalizeSubmissions(submissionResponse);
            const foundSubmission = submissions.find((item) => item.formId === formId || item.id === formId);
            const resolvedFormTitle = getFormTitleFromFormResponse(formResponse) || 'Formulario de postulación';
            const resolvedSubmittedAt = getFormSubmittedAtFromFormResponse(formResponse);

            setFormTitle(resolvedFormTitle);

            if (foundSubmission) {
                setSubmission(foundSubmission);
            } else if (applicantFromState) {
                setSubmission({
                    id: String(applicantFromState.id ?? formId),
                    formId: String(applicantFromState.formId ?? formId),
                    companyName: String(applicantFromState.companyName ?? 'Empresa postulante'),
                    email: String(applicantFromState.email ?? 'Sin correo registrado'),
                    submittedAt: String(applicantFromState.submittedAt ?? '-'),
                    status: normalizeStatus(applicantFromState.status)
                });
            } else {
                setSubmission({
                    id: formId,
                    formId,
                    companyName: 'Empresa postulante',
                    email: 'Sin correo registrado',
                    submittedAt: '-',
                    status: 'pending'
                });
            }

            if (resolvedSubmittedAt) {
                setSubmission((prev) => prev ? { ...prev, submittedAt: prev.submittedAt === '-' ? resolvedSubmittedAt : prev.submittedAt } : prev);
            }

            const statusFromForm = normalizeStatus(formRecord.status_code ?? formRecord.status ?? formRecord.formStatus);
            setSubmission((prev) => prev ? { ...prev, status: prev.status === 'pending' ? statusFromForm : prev.status } : prev);

            const rawAnswers = getAnswersFromFormResponse(formResponse);
            const templateId = getTemplateIdFromFormResponse(formResponse);
            const questionsFromForm = getQuestionsFromFormResponse(formResponse);
            const sectionsFromForm = getSectionsFromFormResponse(formResponse);
            let questionMap = new Map<number, string>();
            let templateQuestions: TemplateQuestionRef[] = [];
            let templateSections: TemplateSectionRef[] = [];

            if (templateId) {
                try {
                    const templateResponse = await apiService.getFormTemplate(templateId);
                    const templateData = getTemplateDataFromResponse(templateResponse);
                    templateQuestions = templateData.questions;
                    templateSections = templateData.sections;
                    questionMap = getQuestionMapFromTemplateQuestions(templateData.questions);
                } catch {
                    questionMap = new Map<number, string>();
                }
            }

            if (templateQuestions.length === 0) {
                templateQuestions = questionsFromForm;
                questionMap = getQuestionMapFromTemplateQuestions(questionsFromForm);
            }

            if (templateSections.length === 0) {
                templateSections = sectionsFromForm;
            }

            const parsedAnswers = normalizeAnswersFromUnknown(rawAnswers, questionMap, templateQuestions);
            const groupedAnswers = groupAnswersBySections(parsedAnswers, templateQuestions, templateSections);

            setAnswers(
                parsedAnswers.length > 0
                    ? parsedAnswers
                    : [{ questionId: null, sectionId: null, order: null, question: 'Sin respuestas', answer: 'Este formulario no contiene respuestas visibles.' }]
            );
            setSectionedAnswers(groupedAnswers);
        } catch {
            setError('No se pudo cargar el detalle del formulario.');
        } finally {
            setIsLoading(false);
        }
    }, [applicantFromState, convocationId, formId]);

    useEffect(() => {
        void loadSubmission();
    }, [loadSubmission]);

    useEffect(() => {
        return () => {
            if (redirectTimerRef.current !== null) {
                window.clearTimeout(redirectTimerRef.current);
            }
        };
    }, []);

    const handleDecision = async (status: Exclude<ApplicationStatus, 'pending'>) => {
        const targetFormId = String(submission?.formId || formId || '').trim();
        if (!targetFormId) return;

        const decision: ReviewFormDecision = status === 'approved' ? 'ACCEPT' : 'DENY';

        try {
            setIsReviewing(true);
            setError(null);
            await apiService.reviewForm(targetFormId, decision);
            setSubmission((prev) => prev ? { ...prev, status } : prev);
            setReviewResult(status);

            if (redirectTimerRef.current !== null) {
                window.clearTimeout(redirectTimerRef.current);
            }

            redirectTimerRef.current = window.setTimeout(() => {
                navigate(`/convocatoria/${convocationId}?view=private`);
            }, 1800);
        } catch (err) {
            const message = err instanceof Error ? err.message : 'No se pudo enviar la decision del formulario. Intenta nuevamente.';
            setError(message);
        } finally {
            setIsReviewing(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#f8fafc]">
            <Navbar />

            <div className="max-w-5xl mx-auto px-4 py-8">
                <button
                    type="button"
                    onClick={() => navigate(`/convocatoria/${convocationId}?view=private`)}
                    className="mb-5 px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
                >
                    Volver a convocatoria
                </button>

                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 md:p-8">
                    {isLoading ? (
                        <p className="text-sm text-slate-500">Cargando formulario...</p>
                    ) : error ? (
                        <div className="rounded-xl px-4 py-3 text-sm border bg-rose-50 text-rose-700 border-rose-200">
                            {error}
                        </div>
                    ) : (
                        <>
                            <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
                                <div>
                                    <h1 className="text-2xl font-bold text-slate-800">{formTitle}</h1>
                                    <p className="text-sm text-slate-500 mt-1">
                                        {submission?.companyName} • {submission?.email}
                                    </p>
                                    <p className="text-xs text-slate-500 mt-1">Enviado: {submission?.submittedAt}</p>
                                </div>
                                {submission && (
                                    <span className={`text-xs px-3 py-1 rounded-full border font-semibold ${getStatusPillStyle(submission.status)}`}>
                                        {getStatusLabel(submission.status)}
                                    </span>
                                )}
                            </div>

                            <div className="space-y-6 mb-8">
                                {(sectionedAnswers.length > 0 ? sectionedAnswers : [{ sectionId: -1, sectionTitle: 'Respuestas', answers }]).map((section) => (
                                    <div key={`section-${section.sectionId}`} className="space-y-4">
                                        <div className="px-4 py-3 rounded-xl bg-slate-100 border border-slate-200">
                                            <h2 className="text-sm font-bold text-slate-700 uppercase tracking-wider">{section.sectionTitle}</h2>
                                        </div>
                                        {section.answers.map((item, index) => (
                                            <div key={`${section.sectionId}-${index}-${item.question}`} className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                                                <p className="text-xs uppercase font-bold text-slate-500 tracking-wider mb-1">{item.question}</p>
                                                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{item.answer}</p>
                                            </div>
                                        ))}
                                    </div>
                                ))}
                            </div>

                            <div className="flex flex-wrap gap-3">
                                <button
                                    type="button"
                                    onClick={() => void handleDecision('approved')}
                                    disabled={isReviewing}
                                    className="px-5 py-2.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                    {isReviewing ? 'Guardando...' : 'Aprobar'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => void handleDecision('denied')}
                                    disabled={isReviewing}
                                    className="px-5 py-2.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                    {isReviewing ? 'Guardando...' : 'Denegar'}
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {reviewResult && (
                <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl p-6 text-center">
                        <div className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full ${
                            reviewResult === 'approved' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
                        }`}>
                            {reviewResult === 'approved' ? '✓' : '✕'}
                        </div>
                        <h3 className="text-xl font-bold text-slate-800 mb-2">
                            {reviewResult === 'approved' ? 'Postulación aprobada' : 'Postulación denegada'}
                        </h3>
                        <p className="text-sm text-slate-500">
                            La decisión fue guardada correctamente. Volviendo a la convocatoria...
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};
