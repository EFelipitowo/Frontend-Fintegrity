import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import Navbar from '../../components/NavBar';
import { apiService } from '../../services/api';
import { useAuth } from '../../context/useAuth';

// --- INTERFACES PARA EL REPORTE IA ---
interface MentoringFeedback {
    pregunta_formulacion: string;
    respuesta_usuario: string;
    feedback_mentor: string;
    respuesta_mejorada: string;
}

interface AnalisisEstrategico {
    marketFit: string;
    readiness: string;
    financialSignals: string;
    executionSignals: string;
}

interface ReportPart1 {
    metadata: {
        companyName: string;
        companyRut: string;
        companyType: string;
        businessPhase: string;
    };
    sectionOne: {
        title: string;
        mentoringFeedback: MentoringFeedback[];
    };
    sectionTwo: {
        title: string;
        analisis: AnalisisEstrategico;
    };
}

interface ReportPart2 {
    title: string;
    datosAdmisibilidad: string;
    necesidadesFinanciamiento: string;
    convocationesRecomendadas: ConvocationRecommendation[];
    roadmap: string;
}

type ConvocationRecommendation = string | { name: string };

interface FormAnswerItem {
    questionId: number | null;
    question: string;
    answer: string;
}

interface TemplateQuestionRef {
    questionId?: number;
    text: string;
    section_id?: number;
    order?: number;
}

interface TemplateSectionRef {
    section_id: number;
    section_title: string;
    description?: string | null;
}

interface FormQuestionItem {
    questionId: number | null;
    questionText: string;
    userAnswer: string;
}

interface FormSectionGroup {
    sectionId: number;
    sectionTitle: string;
    questions: FormQuestionItem[];
}

interface CompanyDetails {
    id?: string;
    name?: string;
    company_name?: string;
    businessPhase?: string;
    business_phase?: string;
    companyType?: string;
    company_type?: string;
}

interface ReportDetails {
    id: string;
    title: string;
    companyName: string;
    companyId?: string | null;
    dateSubmitted: string;
    formId: string | null;
    formStatusCode?: string | null;
    ia_answers?: unknown;
    answers_ai?: unknown;
    answers_review?: unknown;
}

interface NormalizedAIReport {
    part1: ReportPart1;
    part2: ReportPart2;
}

interface RoadmapMilestone {
    title: string;
    items: string[];
}

interface ParsedRoadmap {
    heading: string;
    milestones: RoadmapMilestone[];
}

interface ParsedContentBlock {
    title: string;
    items: string[];
    paragraphs: string[];
}

interface ParsedContent {
    heading: string;
    blocks: ParsedContentBlock[];
}

const normalizeQuestionKey = (text: string) =>
    text.toLowerCase().trim().replace(/\s+/g, ' ');

const READY_TO_SHOW_STATUS_CODE = 'COMPLETED - READY TO SHOW';

const formatDateToDDMMYYYY_HHMM = (dateString: string): string => {
    if (!dateString || dateString === '-') return '-';
    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return dateString;

        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');

        return `${day}/${month}/${year} - ${hours}:${minutes}`;
    } catch {
        return dateString;
    }
};

const answerToString = (value: unknown): string => {
    if (Array.isArray(value)) return value.map(answerToString).join(', ');
    if (value === null || value === undefined) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
};

const isConvocationRecommendationObject = (value: unknown): value is { name: string } =>
    isRecord(value) && typeof value.name === 'string';

const normalizeConvocationRecommendation = (value: unknown): ConvocationRecommendation => {
    if (typeof value === 'string') return value;
    if (isConvocationRecommendationObject(value)) return { name: value.name };
    if (isRecord(value)) {
        return {
            name: String(value.name ?? value.nombre ?? value.title ?? value.label ?? '').trim(),
        };
    }
    return '';
};

const getConvocationRecommendationLabel = (value: ConvocationRecommendation): string =>
    typeof value === 'string' ? value : value.name;

const normalizeMentoringFeedbackList = (value: unknown): MentoringFeedback[] => {
    if (!Array.isArray(value)) return [];

    return value
        .map((item) => {
            if (!isRecord(item)) return null;

            const hasRespuestaMejorada =
                'respuesta_mejorada' in item || 'respuestaMejorada' in item;

            const normalized: any = {
                pregunta_formulacion: String(item.pregunta_formulacion ?? item.preguntaFormulacion ?? ''),
                respuesta_usuario: String(item.respuesta_usuario ?? item.respuestaUsuario ?? ''),
                feedback_mentor: String(item.feedback_mentor ?? item.feedbackMentor ?? ''),
            };
            if (hasRespuestaMejorada) {
                normalized.respuesta_mejorada = String(item.respuesta_mejorada ?? item.respuestaMejorada ?? '');
            }
            return normalized;
        })
        .filter((item): item is MentoringFeedback => Boolean(item));
};

const normalizeRoadmapValue = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (!isRecord(value)) return '';

    const heading = String(value.heading ?? value.title ?? value.titulo ?? '').trim();
    const milestonesCandidate = value.milestones ?? value.hitos;
    const milestones = Array.isArray(milestonesCandidate) ? milestonesCandidate : [];
    const lines: string[] = [];

    if (heading) {
        lines.push(`# ${heading}`);
        lines.push('');
    }

    milestones.forEach((rawMilestone, index) => {
        if (!isRecord(rawMilestone)) return;

        const title = String(
            rawMilestone.title
            ?? rawMilestone.titulo
            ?? `Hito ${index + 1}`
        ).trim();

        const items: string[] = [];
        const directItems = Array.isArray(rawMilestone.items) ? rawMilestone.items : [];
        const acciones = Array.isArray(rawMilestone.acciones) ? rawMilestone.acciones : [];
        const entregables = Array.isArray(rawMilestone.entregables) ? rawMilestone.entregables : [];

        directItems.forEach((item) => {
            const text = String(item ?? '').trim();
            if (text) items.push(text);
        });

        acciones.forEach((item) => {
            const text = String(item ?? '').trim();
            if (text) items.push(text);
        });

        entregables.forEach((item) => {
            const text = String(item ?? '').trim();
            if (text) items.push(`Entregable: ${text}`);
        });

        const notas = String(rawMilestone.notas ?? '').trim();
        if (notas) items.push(`Notas: ${notas}`);

        lines.push(`**${title || `Hito ${index + 1}`}**`);
        if (items.length === 0) {
            lines.push('* Sin acciones definidas');
        } else {
            items.forEach((item) => lines.push(`* ${item}`));
        }
        lines.push('');
    });

    return lines.join('\n').trim();
};

const getRecordFromPayload = (payload: unknown): Record<string, unknown> => {
    if (!payload || typeof payload !== 'object') return {};
    const root = payload as Record<string, unknown>;
    if (root.data && typeof root.data === 'object') return root.data as Record<string, unknown>;
    return root;
};

const getAnswersFromFormResponse = (payload: unknown): unknown[] => {
    const formRecord = getRecordFromPayload(payload);
    const answersCandidate = formRecord.answers
        ?? formRecord.form_answers
        ?? formRecord.responses
        ?? formRecord.questionsAndAnswers
        ?? [];

    return Array.isArray(answersCandidate) ? answersCandidate : [];
};

const getTemplateIdFromFormResponse = (payload: unknown): string => {
    const formRecord = getRecordFromPayload(payload);
    return String(
        formRecord.formTemplateId
        ?? formRecord.form_template_id
        ?? formRecord.templateId
        ?? formRecord.template_id
        ?? ''
    ).trim();
};

const getTemplateDataFromResponse = (payload: unknown): { questions: TemplateQuestionRef[]; sections: TemplateSectionRef[] } => {
    const data = getRecordFromPayload(payload);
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

const normalizeAnswersFromUnknown = (value: unknown, questionMap: Map<number, string>): FormAnswerItem[] => {
    if (!Array.isArray(value)) return [];

    return value.map((rawItem, index) => {
        const item = typeof rawItem === 'object' && rawItem !== null ? rawItem as Record<string, unknown> : {};
        const questionId = Number(item.questionId ?? item.question_id ?? item.id);
        const questionFromTemplate = Number.isFinite(questionId) ? questionMap.get(questionId) : '';
        const question = String(
            questionFromTemplate
            ?? item.question
            ?? item.questionText
            ?? item.questionLabel
            ?? item.label
            ?? item.title
            ?? `Pregunta ${index + 1}`
        );
        const answer = answerToString(item.answer ?? item.value ?? item.response ?? item.selectedValue ?? '');

        return {
            questionId: Number.isFinite(questionId) ? questionId : null,
            question,
            answer,
        };
    });
};

const buildFormSections = (
    answers: FormAnswerItem[],
    questions: TemplateQuestionRef[],
    sections: TemplateSectionRef[]
): FormSectionGroup[] => {
    if (questions.length === 0) {
        return [{
            sectionId: -1,
            sectionTitle: 'Formulario',
            questions: answers.length > 0
                ? answers.map((item) => ({
                    questionId: item.questionId,
                    questionText: item.question,
                    userAnswer: item.answer,
                }))
                : [{
                    questionId: null,
                    questionText: 'Sin preguntas disponibles',
                    userAnswer: '',
                }],
        }];
    }

    const sectionTitleMap = new Map<number, string>(
        sections
            .map((section) => [Number(section.section_id), String(section.section_title || 'Sección')] as const)
            .filter(([sectionId]) => Number.isFinite(sectionId))
    );
    const sectionOrderMap = new Map<number, number>(
        sections.map((section, index) => [Number(section.section_id), index] as const)
    );

    const answersById = new Map<number, { index: number; item: FormAnswerItem }>();
    const answersByText = new Map<string, { index: number; item: FormAnswerItem }>();
    answers.forEach((item, index) => {
        if (item.questionId !== null && !answersById.has(item.questionId)) {
            answersById.set(item.questionId, { index, item });
        }

        const normalizedText = normalizeQuestionKey(item.question);
        if (normalizedText && !answersByText.has(normalizedText)) {
            answersByText.set(normalizedText, { index, item });
        }
    });

    const usedAnswerIndexes = new Set<number>();
    const grouped = new Map<number, FormSectionGroup>();
    const sortedQuestions = [...questions].sort((a, b) => (a.order || 0) - (b.order || 0));

    sortedQuestions.forEach((question, index) => {
        const questionId = Number(question.questionId);
        const normalizedText = normalizeQuestionKey(String(question.text || ''));
        const matchedAnswer = Number.isFinite(questionId)
            ? answersById.get(questionId)
            : answersByText.get(normalizedText);

        if (matchedAnswer) {
            usedAnswerIndexes.add(matchedAnswer.index);
        }

        const sectionId = Number.isFinite(Number(question.section_id)) ? Number(question.section_id) : -1;
        const sectionTitle = sectionId === -1
            ? 'Otras preguntas'
            : (sectionTitleMap.get(sectionId) || `Sección ${sectionId}`);

        if (!grouped.has(sectionId)) {
            grouped.set(sectionId, {
                sectionId,
                sectionTitle,
                questions: [],
            });
        }

        grouped.get(sectionId)?.questions.push({
            questionId: Number.isFinite(questionId) ? questionId : null,
            questionText: String(question.text || `Pregunta ${index + 1}`),
            userAnswer: matchedAnswer?.item.answer || '',
        });
    });

    const unmatchedAnswers = answers.filter((_, index) => !usedAnswerIndexes.has(index));
    if (unmatchedAnswers.length > 0) {
        grouped.set(-999, {
            sectionId: -999,
            sectionTitle: 'Otras respuestas',
            questions: unmatchedAnswers.map((item) => ({
                questionId: item.questionId,
                questionText: item.question,
                userAnswer: item.answer,
            })),
        });
    }

    return Array.from(grouped.values()).sort((a, b) => {
        const aOrder = sectionOrderMap.get(a.sectionId) ?? Number.MAX_SAFE_INTEGER;
        const bOrder = sectionOrderMap.get(b.sectionId) ?? Number.MAX_SAFE_INTEGER;
        return aOrder - bOrder;
    });
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const normalizeIAAnswersValue = (value: unknown): unknown => {
    if (typeof value === 'string' || Array.isArray(value) || isRecord(value)) return value;
    return undefined;
};

const parseIAReportPayload = (iaAnswers?: unknown): unknown => {
    if (!iaAnswers) return [];
    if (Array.isArray(iaAnswers) || isRecord(iaAnswers)) return iaAnswers;
    if (typeof iaAnswers !== 'string') return [];

    try {
        const parsed = JSON.parse(iaAnswers);
        return parsed;
    } catch {
        return [];
    }
};

const cloneRawData = (rawData: unknown): unknown => {
    try {
        return JSON.parse(JSON.stringify(rawData)) as unknown;
    } catch {
        if (Array.isArray(rawData)) return [...rawData];
        if (isRecord(rawData)) return { ...rawData };
        return rawData;
    }
};

const getNestedSectionThree = (value: unknown): Record<string, unknown> | null => {
    if (!isRecord(value)) return null;

    const nested = value.sectionThree;
    if (isRecord(nested) && isRecord(nested.sectionThree)) {
        return nested.sectionThree;
    }

    if (isRecord(nested)) {
        return nested;
    }

    return null;
};

const normalizeAIReportPayload = (rawData: unknown, companyNameFallback: string): NormalizedAIReport | null => {
    if (Array.isArray(rawData)) {
        if (rawData.length < 2 || !isRecord(rawData[0]) || !isRecord(rawData[1])) return null;

        const part1Record = rawData[0] as Record<string, unknown>;
        const part2Record = rawData[1] as Record<string, unknown>;
        const metadata = isRecord(part1Record.metadata) ? part1Record.metadata : {};
        const sectionOne = isRecord(part1Record.sectionOne) ? part1Record.sectionOne : {};
        const sectionTwo = isRecord(part1Record.sectionTwo) ? part1Record.sectionTwo : {};
        const analisis = isRecord(sectionTwo.analisis) ? sectionTwo.analisis : {};

        const convocationesRaw = part2Record.convocationesRecomendadas ?? part2Record.convocatoriasRecomendadas;

        return {
            part1: {
                metadata: {
                    companyName: String(metadata.companyName ?? companyNameFallback),
                    companyRut: String(metadata.companyRut ?? ''),
                    companyType: String(metadata.companyType ?? ''),
                    businessPhase: String(metadata.businessPhase ?? ''),
                },
                sectionOne: {
                    title: String(sectionOne.title ?? 'Mentoría en Formulación (Feedback de Aprendizaje)'),
                    mentoringFeedback: normalizeMentoringFeedbackList(sectionOne.mentoringFeedback),
                },
                sectionTwo: {
                    title: String(sectionTwo.title ?? 'Reporte Estratégico'),
                    analisis: {
                        marketFit: String(analisis.marketFit ?? ''),
                        readiness: String(analisis.readiness ?? ''),
                        financialSignals: String(analisis.financialSignals ?? ''),
                        executionSignals: String(analisis.executionSignals ?? ''),
                    },
                },
            },
            part2: {
                title: String(part2Record.title ?? part2Record.titulo ?? 'Matching de Fondos y Hoja de Ruta Estratégica'),
                datosAdmisibilidad: String(part2Record.datosAdmisibilidad ?? ''),
                necesidadesFinanciamiento: String(part2Record.necesidadesFinanciamiento ?? part2Record.necesidadsFinanciamiento ?? ''),
                convocationesRecomendadas: Array.isArray(convocationesRaw)
                    ? convocationesRaw.map(normalizeConvocationRecommendation)
                    : [],
                roadmap: normalizeRoadmapValue(part2Record.roadmap),
            },
        };
    }

    if (!isRecord(rawData)) return null;

    const sectionOne = isRecord(rawData.sectionOne) ? rawData.sectionOne : {};
    const sectionTwo = isRecord(rawData.sectionTwo) ? rawData.sectionTwo : {};
    const part2Record = getNestedSectionThree(rawData);
    const metadata = isRecord(rawData.metadata) ? rawData.metadata : {};
    const analisis = isRecord(sectionTwo.analisis) ? sectionTwo.analisis : {};

    if (!Array.isArray(sectionOne.mentoringFeedback) && !part2Record && !isRecord(sectionTwo.analisis)) {
        return null;
    }

    const convocationesRaw = part2Record?.convocationesRecomendadas ?? part2Record?.convocatoriasRecomendadas;

    return {
        part1: {
            metadata: {
                companyName: String(metadata.companyName ?? companyNameFallback),
                companyRut: String(metadata.companyRut ?? ''),
                companyType: String(metadata.companyType ?? ''),
                businessPhase: String(metadata.businessPhase ?? ''),
            },
            sectionOne: {
                title: String(sectionOne.title ?? 'Mentoría en Formulación (Feedback de Aprendizaje)'),
                mentoringFeedback: normalizeMentoringFeedbackList(sectionOne.mentoringFeedback),
            },
            sectionTwo: {
                title: String(sectionTwo.title ?? 'Reporte Estratégico (Diagnóstico de Inversión)'),
                analisis: {
                    marketFit: String(analisis.marketFit ?? ''),
                    readiness: String(analisis.readiness ?? ''),
                    financialSignals: String(analisis.financialSignals ?? ''),
                    executionSignals: String(analisis.executionSignals ?? ''),
                },
            },
        },
        part2: {
            title: String(part2Record?.title ?? part2Record?.titulo ?? 'Matching de Fondos y Hoja de Ruta Estratégica'),
            datosAdmisibilidad: String(part2Record?.datosAdmisibilidad ?? ''),
            necesidadesFinanciamiento: String(part2Record?.necesidadesFinanciamiento ?? part2Record?.necesidadsFinanciamiento ?? ''),
            convocationesRecomendadas: Array.isArray(convocationesRaw)
                ? convocationesRaw.map(normalizeConvocationRecommendation)
                : [],
            roadmap: normalizeRoadmapValue(part2Record?.roadmap),
        },
    };
};

const getAIReportSavePayload = (rawData: unknown, companyNameFallback: string): unknown[] | null => {
    if (Array.isArray(rawData)) {
        return cloneRawData(rawData) as unknown[];
    }

    const normalized = normalizeAIReportPayload(rawData, companyNameFallback);
    if (!normalized) return null;

    return [normalized.part1, normalized.part2];
};

const updateMentoringAnswer = (rawData: unknown, index: number, value: string): unknown => {
    const cloned = cloneRawData(rawData);

    let mentoringFeedback: MentoringFeedback[] | undefined;

    if (Array.isArray(cloned)) {
        const part1 = cloned[0] as ReportPart1 | undefined;
        mentoringFeedback = part1?.sectionOne?.mentoringFeedback;
    } else if (isRecord(cloned) && isRecord(cloned.sectionOne)) {
        const sectionOne = cloned.sectionOne as Record<string, unknown>;
        mentoringFeedback = Array.isArray(sectionOne.mentoringFeedback)
            ? sectionOne.mentoringFeedback as MentoringFeedback[]
            : undefined;
    }

    if (!mentoringFeedback || !mentoringFeedback[index]) {
        return rawData;
    }

    mentoringFeedback[index] = {
        ...mentoringFeedback[index],
        feedback_mentor: value,
    };

    return cloned;
};

const updateMentoringField = (
    rawData: unknown,
    index: number,
    field: keyof MentoringFeedback,
    value: string
): unknown => {
    const cloned = cloneRawData(rawData);

    let mentoringFeedback: MentoringFeedback[] | undefined;

    if (Array.isArray(cloned)) {
        const part1 = cloned[0] as ReportPart1 | undefined;
        mentoringFeedback = part1?.sectionOne?.mentoringFeedback;
    } else if (isRecord(cloned) && isRecord(cloned.sectionOne)) {
        const sectionOne = cloned.sectionOne as Record<string, unknown>;
        mentoringFeedback = Array.isArray(sectionOne.mentoringFeedback)
            ? sectionOne.mentoringFeedback as MentoringFeedback[]
            : undefined;
    }

    if (!mentoringFeedback || !mentoringFeedback[index]) {
        return rawData;
    }

    mentoringFeedback[index] = {
        ...mentoringFeedback[index],
        [field]: value,
    };

    return cloned;
};

const updateSectionTwoAnalysisField = (
    rawData: unknown,
    field: keyof AnalisisEstrategico,
    value: string
): unknown => {
    const cloned = cloneRawData(rawData);

    if (Array.isArray(cloned) && isRecord(cloned[0])) {
        const part1 = cloned[0] as Record<string, unknown>;
        if (isRecord(part1.sectionTwo)) {
            const sectionTwo = part1.sectionTwo as Record<string, unknown>;
            const analisis = isRecord(sectionTwo.analisis)
                ? sectionTwo.analisis as Record<string, unknown>
                : {};
            analisis[field] = value;
            sectionTwo.analisis = analisis;
            return cloned;
        }
    }

    if (isRecord(cloned) && isRecord(cloned.sectionTwo)) {
        const sectionTwo = cloned.sectionTwo as Record<string, unknown>;
        const analisis = isRecord(sectionTwo.analisis)
            ? sectionTwo.analisis as Record<string, unknown>
            : {};
        analisis[field] = value;
        sectionTwo.analisis = analisis;
        return cloned;
    }

    return rawData;
};

const updatePart2Field = (
    rawData: unknown,
    field: keyof ReportPart2,
    value: string | ConvocationRecommendation[]
): unknown => {
    const cloned = cloneRawData(rawData);

    const applyPart2Value = (part2Like: Record<string, unknown>) => {
        part2Like[field] = value;
    };

    if (Array.isArray(cloned) && isRecord(cloned[1])) {
        applyPart2Value(cloned[1] as Record<string, unknown>);
        return cloned;
    }

    if (isRecord(cloned) && isRecord(cloned.sectionThree)) {
        const sectionThree = cloned.sectionThree as Record<string, unknown>;

        if (isRecord(sectionThree.sectionThree)) {
            applyPart2Value(sectionThree.sectionThree as Record<string, unknown>);
            return cloned;
        }

        applyPart2Value(sectionThree);
        return cloned;
    }

    return rawData;
};

const updateRoadmapText = (rawData: unknown, value: string): unknown =>
    updatePart2Field(rawData, 'roadmap', value);

const updateConvocationItem = (rawData: unknown, index: number, value: string): unknown => {
    const normalized = normalizeAIReportPayload(rawData, '');
    const list = [...(normalized?.part2.convocationesRecomendadas ?? [])];
    if (index < 0 || index >= list.length) return rawData;
    list[index] = typeof list[index] === 'string'
        ? value
        : { name: value };
    return updatePart2Field(rawData, 'convocationesRecomendadas', list);
};

const addConvocationItem = (rawData: unknown): unknown => {
    const normalized = normalizeAIReportPayload(rawData, '');
    const list = [...(normalized?.part2.convocationesRecomendadas ?? [])];
    const nextItem = list.some(isConvocationRecommendationObject) ? { name: '' } : '';
    return updatePart2Field(rawData, 'convocationesRecomendadas', [...list, nextItem]);
};

const removeConvocationItem = (rawData: unknown, index: number): unknown => {
    const normalized = normalizeAIReportPayload(rawData, '');
    const list = [...(normalized?.part2.convocationesRecomendadas ?? [])];
    if (index < 0 || index >= list.length) return rawData;
    list.splice(index, 1);
    return updatePart2Field(rawData, 'convocationesRecomendadas', list);
};

const updateMetadataField = (
    rawData: unknown,
    field: keyof ReportPart1['metadata'],
    value: string
): unknown => {
    const cloned = cloneRawData(rawData);

    const applyMetadataValue = (part1Like: Record<string, unknown>) => {
        const metadata = isRecord(part1Like.metadata)
            ? part1Like.metadata as Record<string, unknown>
            : {};
        metadata[field] = value;
        part1Like.metadata = metadata;
    };

    if (Array.isArray(cloned) && isRecord(cloned[0])) {
        applyMetadataValue(cloned[0] as Record<string, unknown>);
        return cloned;
    }

    if (isRecord(cloned)) {
        applyMetadataValue(cloned);
        return cloned;
    }

    return rawData;
};

// --- COMPONENTE DE RENDERIZADO DEL INFORME IA ---
const AIReportView = ({
    rawData,
    companyNameFallback,
    isEditable = false,
    onRawDataChange,
    onSave,
    onMarkCompleted,
    isSaving = false,
    isCompleting = false,
}: {
    rawData: unknown;
    companyNameFallback: string;
    isEditable?: boolean;
    onRawDataChange?: (nextRawData: unknown) => void;
    onSave?: () => void;
    onMarkCompleted?: () => void;
    isSaving?: boolean;
    isCompleting?: boolean;
}) => {
    const normalizedReport = normalizeAIReportPayload(rawData, companyNameFallback);
    const hasAnimatedRef = useRef(false);
    const hasNormalizedReport = Boolean(normalizedReport);

    // ── All hooks must come before any conditional returns (React rules) ──────
    useEffect(() => {
        if (!normalizedReport || hasAnimatedRef.current) return;
        hasAnimatedRef.current = true;
        // Animate metric bars (width from 0 to their data-target)
        const bars = document.querySelectorAll<HTMLElement>('.ai-report-bar');
        bars.forEach(bar => {
            const target = bar.dataset.width ?? '0';
            bar.style.width = '0%';
            // Use a CSS transition instead of touching animejs internals
            requestAnimationFrame(() => {
                bar.style.transition = 'width 1s cubic-bezier(0.22,1,0.36,1)';
                bar.style.width = target + '%';
            });
        });

        // Stagger-fade each report card
        import('animejs').then(({ animate, stagger }) => {
            animate('.ai-report-card', {
                opacity: [0, 1],
                translateY: [24, 0],
                delay: stagger(80),
                duration: 600,
                easing: 'easeOutExpo',
            });
            animate('.ai-kpi-card', {
                opacity: [0, 1],
                scale: [0.94, 1],
                delay: stagger(60),
                duration: 500,
                easing: 'easeOutBack',
            });
        });
    }, [hasNormalizedReport, normalizedReport]);

    if (!normalizedReport)
        return (
            <div className="mx-auto max-w-2xl py-12">
                <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white px-8 py-10 text-center shadow-sm">
                    <div className="pointer-events-none absolute -top-10 left-1/2 h-28 w-28 -translate-x-1/2 rounded-full bg-[#7400b8]/10 blur-2xl" />
                    <div className="relative mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-linear-to-br from-[#7400b8] to-[#5390d9] shadow-lg shadow-[#7400b8]/20">
                        <svg className="h-8 w-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12h6m-6 4h3m5 3H7a2 2 0 01-2-2V7a2 2 0 012-2h5.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V17a2 2 0 01-2 2z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M13 5v4h4" />
                        </svg>
                    </div>
                    <h3 className="relative mb-3 text-2xl font-black tracking-tight text-slate-900">
                        Informe aún no disponible
                    </h3>
                    <p className="relative mx-auto max-w-xl text-sm leading-relaxed text-slate-500 md:text-base">
                        El informe todavía no está disponible para su visualización. Vuelve a revisar esta sección en un tiempo más para ver el resultado generado.
                    </p>
                </div>
            </div>
        );

    const { part1, part2 } = normalizedReport;

    const parseRoadmap = (text: string): ParsedRoadmap => {
        const lines = text
            .replace(/\r/g, '')
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean);

        let heading = 'Hoja de Ruta Estratégica';
        const milestones: RoadmapMilestone[] = [];
        let currentMilestone: RoadmapMilestone | null = null;

        const pushCurrentMilestone = () => {
            if (!currentMilestone) return;
            milestones.push(currentMilestone);
            currentMilestone = null;
        };

        for (const line of lines) {
            if (/^#{1,6}\s+/.test(line)) {
                heading = line.replace(/^#{1,6}\s+/, '').trim();
                continue;
            }

            const plainMonthMatch = line.match(/^(Mes\s+\d+(?:-\d+)?)\s*:\s*(.+)$/i);
            if (plainMonthMatch) {
                pushCurrentMilestone();
                currentMilestone = {
                    title: plainMonthMatch[1].trim(),
                    items: plainMonthMatch[2].trim() ? [plainMonthMatch[2].trim()] : [],
                };
                continue;
            }

            const monthMatch = line.match(/^\*\*(.+?)\*\*$/);
            if (monthMatch) {
                pushCurrentMilestone();
                currentMilestone = {
                    title: monthMatch[1],
                    items: [],
                };
                continue;
            }

            const bulletMonthMatch = line.match(/^[•*-]\s*(Mes\s+\d+(?:-\d+)?)\s*:\s*(.*)$/i);
            if (bulletMonthMatch) {
                pushCurrentMilestone();
                currentMilestone = {
                    title: bulletMonthMatch[1].trim(),
                    items: bulletMonthMatch[2].trim() ? [bulletMonthMatch[2].trim()] : [],
                };
                continue;
            }

            const bulletWithBoldLead = line.match(/^\*\s+\*\*(.*?)\*\*:\s*(.*)$/);
            if (bulletWithBoldLead) {
                if (!currentMilestone) {
                    currentMilestone = { title: 'Actividades', items: [] };
                }

                const bulletTitle = bulletWithBoldLead[1].trim();
                const bulletDescription = bulletWithBoldLead[2].trim();
                currentMilestone.items.push(
                    bulletDescription ? `${bulletTitle}: ${bulletDescription}` : bulletTitle
                );
                continue;
            }

            const bulletMatch = line.match(/^[•*-]\s+(.*)$/);
            if (bulletMatch) {
                if (!currentMilestone) {
                    currentMilestone = { title: 'Actividades', items: [] };
                }
                currentMilestone.items.push(bulletMatch[1].replace(/\*\*/g, '').trim());
                continue;
            }

            if (!currentMilestone) {
                currentMilestone = {
                    title: line.replace(/\*\*/g, ''),
                    items: [],
                };
            } else {
                currentMilestone.items.push(line.replace(/\*\*/g, ''));
            }
        }

        pushCurrentMilestone();

        return { heading, milestones };
    };

    const parseContent = (text: string, defaultHeading: string): ParsedContent => {
        const lines = text
            .replace(/\r/g, '')
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean);

        let heading = defaultHeading;
        const blocks: ParsedContentBlock[] = [];
        let currentBlock: ParsedContentBlock = { title: '', items: [], paragraphs: [] };

        const pushCurrentBlock = () => {
            if (!currentBlock.title && currentBlock.items.length === 0 && currentBlock.paragraphs.length === 0) return;
            blocks.push(currentBlock);
            currentBlock = { title: '', items: [], paragraphs: [] };
        };

        for (const line of lines) {
            if (/^#{1,6}\s+/.test(line)) {
                heading = line.replace(/^#{1,6}\s+/, '').trim() || defaultHeading;
                continue;
            }

            const blockTitleMatch = line.match(/^\*\*(.+?)\*\*$/);
            if (blockTitleMatch) {
                pushCurrentBlock();
                currentBlock.title = blockTitleMatch[1].trim();
                continue;
            }

            const bulletMatch = line.match(/^[•*-]\s+(.*)$/);
            if (bulletMatch) {
                currentBlock.items.push(bulletMatch[1].replace(/\*\*/g, '').trim());
                continue;
            }

            currentBlock.paragraphs.push(line.replace(/\*\*/g, '').trim());
        }

        pushCurrentBlock();

        if (blocks.length === 0 && text.trim()) {
            blocks.push({ title: '', items: [], paragraphs: [text.trim()] });
        }

        return { heading, blocks };
    };

    const roadmapData = parseRoadmap(part2.roadmap || '');
    const admisibilidadData = parseContent(part2.datosAdmisibilidad || '', 'Análisis de Admisibilidad');
    const necesidadesData = parseContent(part2.necesidadesFinanciamiento || '', 'Necesidades de Financiamiento');
    const metadataTags = [part1.metadata.businessPhase, part1.metadata.companyType]
        .map((value) => value.trim())
        .filter(Boolean);
    const metadataSummary = metadataTags.length > 0
        ? `Análisis · ${metadataTags.join(' · ')}`
        : 'Análisis de evaluación';

    // ── Strategic analysis cards config ──────────────────────────────────────
    const strategicCards = [
        { key: 'marketFit', icon: '🎯', label: 'Market Fit', accent: '#5390d9', text: part1.sectionTwo.analisis.marketFit },
        { key: 'readiness', icon: '🚀', label: 'Readiness', accent: '#7400b8', text: part1.sectionTwo.analisis.readiness },
        { key: 'financialSignals', icon: '💰', label: 'Señales Financieras', accent: '#72efdd', text: part1.sectionTwo.analisis.financialSignals },
        { key: 'executionSignals', icon: '⚙️', label: 'Capacidad de Ejecución', accent: '#5e60ce', text: part1.sectionTwo.analisis.executionSignals },
    ];

    const updateRawData = (nextData: unknown) => onRawDataChange?.(nextData);

    return (
        <div className="space-y-10 animate-fade-in">

            {/* ── HERO HEADER ─────────────────────────────────────────────────── */}
            <div
                className="relative overflow-hidden rounded-3xl p-8 md:p-10 text-white"
                style={{ background: 'radial-gradient(circle at top right, #80ffdb22 0%, transparent 45%), radial-gradient(circle at bottom left, #e0c3fc33 0%, transparent 45%), #0f172a' }}
            >
                {/* decorative blobs */}
                <div className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-[#7400b8] opacity-20 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-[#72efdd] opacity-15 blur-3xl" />

                <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                    <div>
                        {/* Cooper Integrator badge */}
                        <div className="flex items-center gap-2 mb-4">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-linear-to-br from-[#7400b8] to-[#5390d9]">
                                <svg className="h-4 w-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3H6a2 2 0 00-2 2v13a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2h-3M9 3a2 2 0 002 2h2a2 2 0 002-2M9 3a2 2 0 012-2h2a2 2 0 012 2" />
                                </svg>
                            </div>
                            <span className="text-xs font-bold uppercase tracking-widest text-[#72efdd]">Reporte de Evaluación IA</span>
                        </div>
                        <h2 className="text-3xl md:text-4xl font-black tracking-tight leading-tight mb-2">
                            {isEditable ? (
                                <input
                                    type="text"
                                    value={part1.metadata.companyName}
                                    onChange={(event) => updateRawData(updateMetadataField(rawData, 'companyName', event.target.value))}
                                    className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-3xl md:text-4xl font-black tracking-tight leading-tight text-white outline-none focus:border-[#72efdd]"
                                />
                            ) : (
                                part1.metadata.companyName
                            )}
                        </h2>
                        <p className="text-white/60 text-sm">{metadataSummary}</p>
                        {isEditable && (
                            <div className="mt-3 grid gap-2 md:grid-cols-2">
                                <input
                                    type="text"
                                    value={part1.metadata.businessPhase}
                                    onChange={(event) => updateRawData(updateMetadataField(rawData, 'businessPhase', event.target.value))}
                                    placeholder="Fase del negocio"
                                    className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-sm text-white outline-none placeholder:text-white/50 focus:border-[#72efdd]"
                                />
                                <input
                                    type="text"
                                    value={part1.metadata.companyType}
                                    onChange={(event) => updateRawData(updateMetadataField(rawData, 'companyType', event.target.value))}
                                    placeholder="Tipo de empresa"
                                    className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-sm text-white outline-none placeholder:text-white/50 focus:border-[#72efdd]"
                                />
                            </div>
                        )}
                    </div>

                </div>
            </div>

            {/* ── SECCIÓN 1: MENTORÍA ─────────────────────────────────────────── */}
            <div>
                <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7400b8] shadow-lg shadow-[#7400b8]/30">
                        <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                        </svg>
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-slate-900">{part1.sectionOne.title}</h3>
                        <p className="text-xs text-slate-400 font-medium">Feedback personalizado por pregunta</p>
                    </div>
                </div>

                <div className="space-y-5">
                    {part1.sectionOne.mentoringFeedback.map((item, i) => (
                        <div
                            key={i}
                            className="ai-report-card opacity-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                        >
                            {/* Question header */}
                            <div className="flex items-start gap-4 border-b border-slate-100 bg-slate-50 px-6 py-4">
                                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#7400b8] text-xs font-bold text-white">
                                    {i + 1}
                                </span>
                                {isEditable ? (
                                    <textarea
                                        value={item.pregunta_formulacion}
                                        onChange={(event) => updateRawData(updateMentoringField(rawData, i, 'pregunta_formulacion', event.target.value))}
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800 leading-snug outline-none focus:border-[#7400b8]"
                                    />
                                ) : (
                                    <p className="text-sm font-bold text-slate-800 leading-snug">{item.pregunta_formulacion}</p>
                                )}
                            </div>

                            {/* Vertical body */}
                            <div className="grid grid-cols-1 divide-y divide-slate-100">
                                {/* Company answer */}
                                <div className="px-6 py-5">
                                    <span className="mb-2 block text-[10px] font-bold uppercase tracking-widest text-slate-400">
                                        Respuesta de la empresa
                                    </span>
                                    {isEditable ? (
                                        <textarea
                                            value={item.respuesta_usuario}
                                            onChange={(event) => updateRawData(updateMentoringField(rawData, i, 'respuesta_usuario', event.target.value))}
                                            className="min-h-28 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-700 outline-none focus:border-[#7400b8]"
                                        />
                                    ) : (
                                        <p className="text-sm leading-relaxed text-slate-700 italic">"{item.respuesta_usuario}"</p>
                                    )}
                                </div>

                                {/* Mentor feedback */}
                                <div className="bg-[#7400b8]/3 px-6 py-5">
                                    <span className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#7400b8]">
                                        <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                                            <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                                        </svg>
                                        Feedback del Mentor
                                    </span>
                                    {isEditable ? (
                                        <textarea
                                            value={item.feedback_mentor}
                                            onChange={(event) => updateRawData(updateMentoringAnswer(rawData, i, event.target.value))}
                                            className="min-h-32 w-full rounded-2xl border border-[#7400b8]/20 bg-white px-4 py-3 text-sm font-medium leading-relaxed text-slate-800 outline-none transition-all focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/15"
                                        />
                                    ) : (
                                        <p className="text-sm font-medium leading-relaxed text-slate-800">{item.feedback_mentor}</p>
                                    )}
                                </div>

                                {/* Improved answer */}
                                {(isEditable || (typeof item.respuesta_mejorada === 'string' && item.respuesta_mejorada.trim())) &&
                                    ('respuesta_mejorada' in item) && (
                                        <div className="bg-emerald-50 px-6 py-5">
                                            <span className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-emerald-700">
                                                <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                                                    <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                                                </svg>
                                                Qué responderiamos nosotros
                                            </span>
                                            {isEditable ? (
                                                <textarea
                                                    value={item.respuesta_mejorada}
                                                    onChange={(event) => updateRawData(updateMentoringField(rawData, i, 'respuesta_mejorada', event.target.value))}
                                                    className="min-h-32 w-full rounded-2xl border border-emerald-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-800 outline-none transition-all focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200"
                                                />
                                            ) : (
                                                <p className="text-sm leading-relaxed text-slate-800">{item.respuesta_mejorada}</p>
                                            )}
                                        </div>
                                    )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* ── SECCIÓN 2: DIAGNÓSTICO ESTRATÉGICO ──────────────────────────── */}
            <div className="pt-2">
                <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5390d9] shadow-lg shadow-[#5390d9]/30">
                        <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-slate-900">{part1.sectionTwo.title}</h3>
                        <p className="text-xs text-slate-400 font-medium">Diagnóstico de inversión y señales clave</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-5">
                    {strategicCards.map(({ key, icon, label, accent, text }) => (
                        <div
                            key={key}
                            className="ai-report-card opacity-0 relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                        >
                            {/* Colored left accent bar */}
                            <div className="absolute left-0 top-0 h-full w-1 rounded-r-full" style={{ background: accent }} />
                            <h4 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-800">
                                <span>{icon}</span> {label}
                            </h4>
                            {isEditable ? (
                                <textarea
                                    value={text}
                                    onChange={(event) => updateRawData(updateSectionTwoAnalysisField(rawData, key as keyof AnalisisEstrategico, event.target.value))}
                                    className="min-h-28 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-600 outline-none focus:border-[#5390d9]"
                                />
                            ) : (
                                <p className="text-sm leading-relaxed text-slate-600">{text}</p>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* ── SECCIÓN 3: MATCHING Y HOJA DE RUTA ──────────────────────────── */}
            <div className="pt-2">
                <div className="flex items-center gap-3 mb-6">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 shadow-lg shadow-emerald-500/30">
                        <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-slate-900">{part2.title}</h3>
                        <p className="text-xs text-slate-400 font-medium">Oportunidades de financiamiento detectadas</p>
                    </div>
                </div>

                <div className="mb-5">
                    {/* Admisibilidad + Financiamiento + Convocatorias */}
                    <div className="ai-report-card opacity-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-emerald-600">Análisis de Admisibilidad</h4>
                        {isEditable ? (
                            <textarea
                                value={part2.datosAdmisibilidad}
                                onChange={(event) => updateRawData(updatePart2Field(rawData, 'datosAdmisibilidad', event.target.value))}
                                className="mb-6 min-h-28 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-600 outline-none focus:border-emerald-500"
                            />
                        ) : (
                            <div className="mb-6 space-y-4">
                                {admisibilidadData.blocks.length > 0 ? admisibilidadData.blocks.map((block, blockIdx) => (
                                    <div key={`admisibilidad-${blockIdx}`} className="rounded-xl border border-emerald-100 bg-emerald-50/40 px-4 py-3">
                                        {block.title && (
                                            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-700">{block.title}</p>
                                        )}
                                        {block.paragraphs.map((paragraph, paragraphIdx) => (
                                            <p key={`admisibilidad-paragraph-${blockIdx}-${paragraphIdx}`} className="text-sm leading-relaxed text-slate-600">
                                                {paragraph}
                                            </p>
                                        ))}
                                        {block.items.length > 0 && (
                                            <ul className="mt-2 space-y-1">
                                                {block.items.map((item, itemIdx) => (
                                                    <li key={`admisibilidad-item-${blockIdx}-${itemIdx}`} className="flex items-start gap-2 text-sm text-slate-600">
                                                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                                                        <span>{item}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                )) : (
                                    <p className="text-sm leading-relaxed text-slate-600">Sin información de admisibilidad.</p>
                                )}
                            </div>
                        )}

                        <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-emerald-600">Necesidades de Financiamiento</h4>
                        {isEditable ? (
                            <textarea
                                value={part2.necesidadesFinanciamiento}
                                onChange={(event) => updateRawData(updatePart2Field(rawData, 'necesidadesFinanciamiento', event.target.value))}
                                className="min-h-28 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-600 outline-none focus:border-emerald-500"
                            />
                        ) : (
                            <div className="space-y-4">
                                {necesidadesData.blocks.length > 0 ? necesidadesData.blocks.map((block, blockIdx) => (
                                    <div key={`necesidades-${blockIdx}`} className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                                        {block.title && (
                                            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">{block.title}</p>
                                        )}
                                        {block.paragraphs.map((paragraph, paragraphIdx) => (
                                            <p key={`necesidades-paragraph-${blockIdx}-${paragraphIdx}`} className="text-sm leading-relaxed text-slate-600">
                                                {paragraph}
                                            </p>
                                        ))}
                                        {block.items.length > 0 && (
                                            <ul className="mt-2 space-y-1">
                                                {block.items.map((item, itemIdx) => (
                                                    <li key={`necesidades-item-${blockIdx}-${itemIdx}`} className="flex items-start gap-2 text-sm text-slate-600">
                                                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500" />
                                                        <span>{item}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                )) : (
                                    <p className="text-sm leading-relaxed text-slate-600">Sin necesidades de financiamiento detalladas.</p>
                                )}
                            </div>
                        )}

                        <div className="mt-6 border-t border-slate-100 pt-6">
                            <h4 className="mb-4 text-xs font-bold uppercase tracking-widest text-emerald-600">
                                Convocatorias Recomendadas
                            </h4>
                            {isEditable && (
                                <button
                                    type="button"
                                    onClick={() => updateRawData(addConvocationItem(rawData))}
                                    className="mb-4 inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 transition-colors hover:bg-emerald-100"
                                >
                                    <span className="text-sm leading-none">+</span>
                                    Agregar convocatoria
                                </button>
                            )}
                            <ul className="space-y-3">
                                {part2.convocationesRecomendadas.map((conv, idx) => {
                                    const convocationLabel = getConvocationRecommendationLabel(conv);

                                    return (
                                        <li key={idx} className="flex items-start gap-3 text-sm font-medium text-slate-700">
                                            <span className="mt-0.5 shrink-0">
                                                <svg className="h-4 w-4 text-emerald-500" fill="currentColor" viewBox="0 0 20 20">
                                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                                </svg>
                                            </span>
                                            {isEditable ? (
                                                <div className="flex w-full items-start gap-2">
                                                    <input
                                                        type="text"
                                                        value={convocationLabel}
                                                        onChange={(event) => updateRawData(updateConvocationItem(rawData, idx, event.target.value))}
                                                        className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-sm text-slate-700 outline-none focus:border-emerald-400"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => updateRawData(removeConvocationItem(rawData, idx))}
                                                        className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100"
                                                        aria-label={`Quitar convocatoria ${idx + 1}`}
                                                    >
                                                        Quitar
                                                    </button>
                                                </div>
                                            ) : (
                                                <span>{convocationLabel}</span>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                            {isEditable && part2.convocationesRecomendadas.length === 0 && (
                                <p className="mt-3 text-xs text-slate-500">Aun no hay convocatorias. Usa "Agregar convocatoria" para crear una.</p>
                            )}
                        </div>
                    </div>
                </div>

                {/* ── ROADMAP ──────────────────────────────────────────────────── */}
                <div className="ai-report-card opacity-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h4 className="mb-6 flex items-center gap-2 text-base font-bold text-slate-800">
                        <svg className="h-5 w-5 text-[#5390d9]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                        </svg>
                        {roadmapData.heading || 'Hoja de Ruta Sugerida'}
                    </h4>

                    {isEditable && (
                        <textarea
                            value={part2.roadmap}
                            onChange={(event) => updateRawData(updateRoadmapText(rawData, event.target.value))}
                            className="mb-6 min-h-40 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm leading-relaxed text-slate-700 outline-none focus:border-[#5390d9]"
                        />
                    )}

                    {roadmapData.milestones.length > 0 ? (
                        <div className="space-y-0">
                            {roadmapData.milestones.map((milestone, milestoneIdx) => {
                                const isLastMilestone = milestoneIdx === roadmapData.milestones.length - 1;

                                return (
                                    <div key={milestoneIdx} className="flex gap-4">
                                        <div className="flex flex-col items-center">
                                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#7400b8]/30 bg-[#7400b8]/10 text-xs font-extrabold text-[#7400b8]">
                                                {milestoneIdx + 1}
                                            </div>
                                            {!isLastMilestone && <div className="my-1 w-px flex-1 bg-slate-200" />}
                                        </div>

                                        <div className="pb-6 pt-1 min-w-0 w-full">
                                            <p className="mb-3 text-sm md:text-base font-extrabold text-slate-800">
                                                {milestone.title}
                                            </p>

                                            {milestone.items.length > 0 ? (
                                                <ol className="space-y-2">
                                                    {milestone.items.map((item, itemIdx) => (
                                                        <li key={itemIdx} className="flex items-start gap-2.5">
                                                            <span className="mt-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-500">
                                                                {itemIdx + 1}
                                                            </span>
                                                            <p className="text-sm leading-relaxed text-slate-600">{item}</p>
                                                        </li>
                                                    ))}
                                                </ol>
                                            ) : (
                                                <p className="text-sm leading-relaxed text-slate-600">Sin actividades detalladas.</p>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-sm leading-relaxed text-slate-600">Sin hoja de ruta detallada.</p>
                    )}
                </div>
            </div>

            {/* ── FOOTER POWERED BY ───────────────────────────────────────────── */}
            <div className="flex items-center justify-center gap-2 pt-2 pb-4">
                <svg className="h-4 w-4" viewBox="0 0 28 28" fill="none">
                    <defs>
                        <linearGradient id="ai-g-footer" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#7400b8" />
                            <stop offset="50%" stopColor="#5390d9" />
                            <stop offset="100%" stopColor="#72efdd" />
                        </linearGradient>
                    </defs>
                    <path d="M14 2 L16.5 10.5 L25 8 L18 14 L26 17 L17 16.5 L20 25 L14 18 L8 25 L11 16.5 L2 17 L10 14 L3 8 L11.5 10.5 Z" fill="url(#ai-g-footer)" opacity="0.9" />
                    <circle cx="14" cy="14" r="3" fill="url(#ai-g-footer)" opacity="0.5" />
                </svg>
                <span className="text-xs text-slate-400">
                    Potenciado por{' '}
                    <strong className="bg-linear-to-r from-purple-600 via-blue-500 to-teal-400 bg-clip-text text-transparent">
                        INTEGRATOR AI
                    </strong>
                </span>
            </div>

            {isEditable && normalizedReport && (
                <div className="flex flex-wrap justify-end gap-3 pt-2">
                    <button
                        type="button"
                        onClick={onMarkCompleted}
                        disabled={isCompleting || isSaving}
                        className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/20 transition-all hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                        {isCompleting ? 'Actualizando estado...' : 'Marcar como listo para mostrar'}
                    </button>
                    <button
                        type="button"
                        onClick={onSave}
                        disabled={isSaving || isCompleting}
                        className="rounded-xl bg-linear-to-r from-[#7400b8] to-[#5390d9] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-[#7400b8]/20 transition-all hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-70"
                    >
                        {isSaving ? 'Guardando revisión...' : 'Guardar respuestas revisadas'}
                    </button>
                </div>
            )}
        </div>
    );
}


// --- PÁGINA PRINCIPAL ---
export const ReportReviewPage = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const { user, isLoading: isAuthLoading } = useAuth();
    const isSuperAdmin = user?.platformRole === 'SuperAdmin';

    const [report, setReport] = useState<ReportDetails | null>(null);
    const [formSections, setFormSections] = useState<FormSectionGroup[]>([]);
    const [reportRawData, setReportRawData] = useState<unknown>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSavingReview, setIsSavingReview] = useState(false);
    const [isCompletingStatus, setIsCompletingStatus] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [formNotice, setFormNotice] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    // Tab actual: qa (Edición manual) o json (Informe IA)
    const [viewMode, setViewMode] = useState<'qa' | 'json'>('json');

    // Cargar los datos del reporte
    useEffect(() => {
        const fetchReportDetails = async () => {
            if (!id || isAuthLoading) return;

            try {
                setIsLoading(true);
                setError(null);
                setFormNotice(null);
                setSuccessMessage(null);

                const routeState = location.state as { report?: Record<string, unknown> } | null;
                const routeReport = routeState?.report ?? {};
                const reportResponse = await apiService.getReportById(id);
                console.log('Reporte response:', reportResponse);
                const reportRecord = getRecordFromPayload(reportResponse);

                const linkedFormId = String(
                    reportRecord.form_id
                    ?? reportRecord.formId
                    ?? routeReport.form_id
                    ?? routeReport.formId
                    ?? ''
                ).trim() || null;

                let formResponse: unknown = null;
                let formRecord: Record<string, unknown> = {};
                let formId = linkedFormId;

                if (linkedFormId) {
                    try {
                        formResponse = await apiService.getFormById(linkedFormId);
                        console.log('Formulario response:', formResponse);
                        formRecord = getRecordFromPayload(formResponse);
                        formId = String(
                            formRecord.id
                            ?? formRecord.formId
                            ?? formRecord.form_id
                            ?? linkedFormId
                        ).trim() || linkedFormId;
                    } catch (formError) {
                        console.log(formError);
                    }
                }

                // Resolver company ID
                const companyId = String(
                    reportRecord.company_id
                    ?? reportRecord.companyId
                    ?? formRecord.company_id
                    ?? formRecord.companyId
                    ?? ''
                ).trim() || null;

                // Cargar datos de la compañía si existe company_id
                let companyDetails: CompanyDetails = {};
                if (companyId) {
                    try {
                        const companyResponse = await apiService.getCompanyById(companyId);
                        console.log('Compañía response:', companyResponse);
                        companyDetails = getRecordFromPayload(companyResponse);
                    } catch (companyError) {
                        console.log('Error al cargar compañía:', companyError);
                    }
                }

                const answersAI = normalizeIAAnswersValue(
                    formRecord.answers_ai
                    ?? formRecord.answersAi
                    ?? reportRecord.answers_ai
                    ?? reportRecord.answersAi
                    ?? reportRecord.ia_answers
                    ?? reportRecord.iaAnswers
                );
                const answersReview = normalizeIAAnswersValue(
                    reportRecord.answers_review
                    ?? reportRecord.answersReview
                    ?? formRecord.answers_review
                    ?? formRecord.answersReview
                );
                const rawFormStatusCode = String(
                    reportRecord.form_status_code
                    ?? reportRecord.formStatusCode
                    ?? formRecord.form_status_code
                    ?? formRecord.formStatusCode
                    ?? formRecord.formStatus
                    ?? ''
                ).trim();
                const isReadyToShow = rawFormStatusCode.toLowerCase() === READY_TO_SHOW_STATUS_CODE.toLowerCase();
                const visibleReportAnswers = isSuperAdmin
                    ? (answersReview ?? answersAI)
                    : (isReadyToShow ? answersReview : null);

                const normalizedReport: ReportDetails = {
                    id,
                    title: String(
                        reportRecord.report_name
                        ?? reportRecord.reportName
                        ?? routeReport.report_name
                        ?? routeReport.reportName
                        ?? 'Reporte de asesoría'
                    ),
                    companyName: String(
                        companyDetails.name
                        ?? companyDetails.company_name
                        ?? reportRecord.company_name
                        ?? reportRecord.companyName
                        ?? routeReport.company_name
                        ?? routeReport.companyName
                        ?? 'Empresa'
                    ),
                    companyId,
                    dateSubmitted: String(
                        reportRecord.created_at
                        ?? reportRecord.createdAt
                        ?? routeReport.created_at
                        ?? routeReport.createdAt
                        ?? '-'
                    ),
                    formId,
                    formStatusCode: String(
                        rawFormStatusCode
                    ).trim() || null,
                    ia_answers: visibleReportAnswers,
                    answers_ai: answersAI,
                    answers_review: answersReview,
                };

                setReport(normalizedReport);

                // Enriquecer los datos del reporte con información de la compañía
                const enrichedReportData = parseIAReportPayload(visibleReportAnswers);
                if (companyId && companyDetails && Array.isArray(enrichedReportData) && enrichedReportData.length > 0) {
                    const part1 = enrichedReportData[0] as Record<string, unknown>;
                    if (part1.metadata) {
                        const metadata = part1.metadata as Record<string, unknown>;
                        metadata.companyName = companyDetails.name ?? companyDetails.company_name ?? metadata.companyName;
                        metadata.businessPhase = companyDetails.businessPhase ?? companyDetails.business_phase ?? metadata.businessPhase;
                        metadata.companyType = companyDetails.companyType ?? companyDetails.company_type ?? metadata.companyType;
                    }
                }
                setReportRawData(enrichedReportData);

                if (!formId) {
                    setFormSections([]);
                    setFormNotice('Este reporte no tiene un formulario asociado.');
                    return;
                }

                if (formResponse) {
                    try {
                        const rawAnswers = getAnswersFromFormResponse(formResponse);
                        const templateId = getTemplateIdFromFormResponse(formResponse);
                        let questionMap = new Map<number, string>();
                        let templateQuestions: TemplateQuestionRef[] = [];
                        let templateSections: TemplateSectionRef[] = [];

                        if (templateId) {
                            const templateResponse = await apiService.getFormTemplate(templateId);
                            const templateData = getTemplateDataFromResponse(templateResponse);
                            templateQuestions = templateData.questions;
                            templateSections = templateData.sections;
                            questionMap = getQuestionMapFromTemplateQuestions(templateData.questions);
                        }

                        const parsedAnswers = normalizeAnswersFromUnknown(rawAnswers, questionMap);
                        const sectionedQuestions = buildFormSections(parsedAnswers, templateQuestions, templateSections);

                        setFormSections(sectionedQuestions);

                        if (sectionedQuestions.length === 0) {
                            setFormNotice('No se encontraron preguntas o respuestas visibles para este formulario.');
                        }
                    } catch (formError) {
                        console.log(formError);
                        setFormSections([]);
                        setFormNotice('No se pudo procesar el formulario asociado a este reporte.');
                    }
                } else {
                    setFormSections([]);
                    setFormNotice('No se pudo cargar el formulario asociado a este reporte.');
                }

            } catch (err) {
                console.log(err);
                setError('Error al cargar el reporte de asesoría.');
            } finally {
                setIsLoading(false);
            }
        };

        fetchReportDetails();
    }, [id, isAuthLoading, isSuperAdmin, location.state]);

    const handleReportRawDataChange = (nextRawData: unknown) => {
        setReportRawData(nextRawData);
    };

    const handleSaveReviewedAnswers = async () => {
        if (!report || !isSuperAdmin || !report.formId) return;

        const reviewPayload = getAIReportSavePayload(reportRawData, report.companyName);
        if (!reviewPayload) return;

        try {
            setIsSavingReview(true);
            setError(null);
            setSuccessMessage(null);
            await apiService.updateForm(report.formId, {
                answers_review: reviewPayload,
                answersReview: reviewPayload,
            });

            setReportRawData(reviewPayload);

            setReport((prev) => prev ? {
                ...prev,
                answers_review: reviewPayload,
                ia_answers: reviewPayload,
            } : prev);
            setSuccessMessage('Las respuestas revisadas del informe se guardaron correctamente.');
        } catch (saveError) {
            console.log(saveError);
            setError('No se pudieron guardar las respuestas revisadas del informe.');
        } finally {
            setIsSavingReview(false);
        }
    };

    const handleMarkFormAsCompletedReadyToShow = async () => {
        if (!report || !isSuperAdmin || !report.formId) return;

        if ((report.formStatusCode || '').trim().toLowerCase() === READY_TO_SHOW_STATUS_CODE.toLowerCase()) {
            setError(null);
            setSuccessMessage('El formulario ya está marcado como listo para mostrar.');
            return;
        }

        try {
            setIsCompletingStatus(true);
            setError(null);
            setSuccessMessage(null);

            // Generar el payload de respuestas revisadas
            const reviewPayload = getAIReportSavePayload(reportRawData, report.companyName);

            // Actualizar formulario con ambos: respuestas revisadas y estado
            await apiService.updateForm(report.formId, {
                answers_review: reviewPayload,
                answersReview: reviewPayload,
                formStatusCode: READY_TO_SHOW_STATUS_CODE,
            });

            setReport((prev) => prev ? {
                ...prev,
                formStatusCode: READY_TO_SHOW_STATUS_CODE,
                answers_review: reviewPayload,
                ia_answers: reviewPayload,
            } : prev);
            setSuccessMessage(`Estado del formulario actualizado a "${READY_TO_SHOW_STATUS_CODE}" y respuestas guardadas.`);
        } catch (statusError) {
            console.log(statusError);
            const errorMessage = statusError instanceof Error ? statusError.message : '';
            if (errorMessage.includes('No fields to update')) {
                setReport((prev) => prev ? {
                    ...prev,
                    formStatusCode: READY_TO_SHOW_STATUS_CODE,
                } : prev);
                setSuccessMessage('El formulario ya estaba marcado como listo para mostrar.');
            } else {
                setError('No se pudo actualizar el estado del formulario.');
            }
        } finally {
            setIsCompletingStatus(false);
        }
    };

    if (isLoading || isAuthLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="animate-pulse flex flex-col items-center">
                    <div className="w-12 h-12 border-4 border-[#7400b8] border-t-transparent rounded-full animate-spin mb-4"></div>
                    <p className="text-slate-500 font-medium">Cargando asesoría...</p>
                </div>
            </div>
        );
    }

    if (!report) return null;

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-20 relative">
            <Navbar />

            <div className="max-w-5xl mx-auto px-6 pt-32 relative z-10">
                <button
                    onClick={() => navigate(-1)}
                    className="inline-flex items-center text-slate-500 hover:text-slate-800 transition-colors font-medium mb-6"
                >
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                    Volver
                </button>



                <div className="bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden">

                    {/* Header Principal del Contenedor */}
                    <div className="p-8 md:p-10 border-b border-slate-100 bg-slate-900 text-white relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-[#7400b8] opacity-30 rounded-full blur-3xl pointer-events-none -translate-y-1/2 translate-x-1/3"></div>

                        <div className="flex justify-between items-start mb-4 relative z-10">
                            <span className="inline-block px-3 py-1 rounded-full bg-[#5390d9]/20 text-[#72efdd] text-xs font-bold uppercase tracking-wider border border-[#5390d9]/50">
                                Revisión de formulario
                            </span>
                            <span className="text-sm text-slate-300">
                                Fecha: {formatDateToDDMMYYYY_HHMM(report.dateSubmitted)}
                            </span>
                        </div>
                        <h1 className="text-3xl font-bold mb-2 relative z-10">{report.title}</h1>
                        <p className="text-slate-300 relative z-10">Empresa: <strong className="text-white">{report.companyName}</strong></p>
                    </div>

                    {/* Pestañas de Navegación */}
                    <div className="p-8 md:p-10 bg-slate-50/50 ">
                        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white border border-slate-200 p-2">
                            <button
                                type="button"
                                onClick={() => setViewMode('json')}
                                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${viewMode === 'json'
                                    ? 'bg-[#7400b8] text-white'
                                    : 'text-slate-600 hover:bg-slate-100'
                                    }`}
                            >
                                Vista Informe
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('qa')}
                                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${viewMode === 'qa'
                                    ? 'bg-[#7400b8] text-white'
                                    : 'text-slate-600 hover:bg-slate-100'
                                    }`}
                            >
                                Formulario
                            </button>

                        </div>
                    </div>
                    {/* Vistas Dinámicas */}
                    <div className="p-8 md:p-10 bg-slate-50/50">
                        {error && <div className="mb-6 rounded-xl px-4 text-sm border bg-rose-50 text-rose-700 border-rose-200">{error}</div>}
                        {successMessage && !error && <div className="mb-6 rounded-xl px-4 py-3 text-sm border bg-emerald-50 text-emerald-700 border-emerald-200">{successMessage}</div>}
                        {formNotice && !error && <div className="mb-6 rounded-xl px-4 py-3 text-sm border bg-slate-100 text-slate-700 border-slate-200">{formNotice}</div>}

                        {/* --- MODO: QA (Manual) --- */}
                        {viewMode === 'qa' && (
                            <div className="space-y-8 animate-fade-in">
                                {formSections.map((section) => (
                                    <div key={`section-${section.sectionId}`} className="space-y-5">
                                        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
                                            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">{section.sectionTitle}</h3>
                                        </div>

                                        {section.questions.map((question, index) => (
                                            <div key={`${section.sectionId}-${question.questionId ?? index}-${index}`} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                                                <h4 className="text-sm font-bold text-slate-800 mb-3 flex items-start gap-2">
                                                    <span className="bg-slate-100 text-slate-500 px-2 py-0.5 rounded text-xs">Q{index + 1}</span>
                                                    {question.questionText}
                                                </h4>
                                                <div className="pl-8 border-l-2 border-slate-200">
                                                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Respuesta de {report.companyName}</p>
                                                    {question.userAnswer.trim() ? (
                                                        <p className="text-slate-600 text-sm whitespace-pre-wrap">
                                                            {question.userAnswer}
                                                        </p>
                                                    ) : (
                                                        <p className="text-slate-400 italic text-sm">
                                                            Sin respuesta registrada.
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* --- MODO: INFORME IA (JSON Estilizado) --- */}
                        {viewMode === 'json' && (
                            <AIReportView
                                rawData={reportRawData}
                                companyNameFallback={report.companyName}
                                isEditable={isSuperAdmin && Boolean(normalizeAIReportPayload(reportRawData, report.companyName))}
                                onRawDataChange={handleReportRawDataChange}
                                onSave={handleSaveReviewedAnswers}
                                isSaving={isSavingReview}
                                onMarkCompleted={handleMarkFormAsCompletedReadyToShow}
                                isCompleting={isCompletingStatus}
                            />
                        )}
                    </div>
                </div>
            </div>
            <style>{`
                @keyframes fade-in {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in { animation: fade-in 0.4s ease-out forwards; }
            `}</style>
        </div>
    );
};