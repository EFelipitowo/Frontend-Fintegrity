import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import Navbar from '../../components/NavBar';
import { API_URL, apiService } from '../../services/api';

type TemplateFieldType = 'text' | 'multiple-choice' | 'comuna-select' | 'date' | string;

interface TemplateQuestion {
    questionId?: number;  // ← Opcional, la API no lo devuelve
    section_id: number;
    text: string;
    type: TemplateFieldType;
    required?: boolean;
    placeholder?: string;
    options?: string[];
    order?: number;
    maxCharacters?: number;
}

interface TemplateSection {
    section_id: number;
    section_title: string;
    description?: string | null;
}

interface FormSchema {
    id: string;
    title: string;
    description: string;
    sections: TemplateSection[];
    questions: TemplateQuestion[];
}

interface AccountCompanyOption {
    id: string;
    name: string;
}

const getTemplateFromResponse = (payload: unknown, fallbackId: string): FormSchema => {
    const raw = payload as Record<string, unknown>;
    const data = (raw.data && typeof raw.data === 'object' ? raw.data : raw) as Record<string, unknown>;

    const sections = Array.isArray(data.sections) ? data.sections as TemplateSection[] : [];
    const questions = Array.isArray(data.questions) ? data.questions as TemplateQuestion[] : [];

    return {
        id: String(data.id ?? data.form_template_id ?? fallbackId),
        title: String(data.title ?? data.name ?? 'Formulario de postulación'),
        description: String(data.description ?? 'Completa la información solicitada para enviar tu postulación.'),
        sections,
        questions
    };
};

export const DynamicFormPage = () => {

    const getQuestionKey = (q: TemplateQuestion): string => {
        return `${q.section_id}-${q.order}-${q.text.slice(0, 20).replace(/\s+/g, '-')}`;
    };

    useEffect(() => {
        document.title = "Formulario";
    }, []);
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const queryParams = new URLSearchParams(location.search);
    const returnTo = queryParams.get('returnTo') || '';
    const convocationId = queryParams.get('convocationId') || '';
    const requestedFormTemplateId = queryParams.get('formTemplateId') || id || '';

    const [formSchema, setFormSchema] = useState<FormSchema | null>(null);
    const [responses, setResponses] = useState<Record<string, string>>({});
    
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [userCompanies, setUserCompanies] = useState<AccountCompanyOption[]>([]);
    const [selectedApplyingCompanyId, setSelectedApplyingCompanyId] = useState('');
    const [isContactModalOpen, setIsContactModalOpen] = useState(false);
    const [contactError, setContactError] = useState<string | null>(null);
    const [contactDraft, setContactDraft] = useState({
        name: '',
        email: '',
        phone: ''
    });

    useEffect(() => {
    const loadFormTemplate = async () => {
        if (!id) {
            setError('No se indicó un formulario válido.');
            setIsLoading(false);
            return;
        }

        try {
            setIsLoading(true);
            setError(null);
            const response = await apiService.getFormTemplate(id);
            const parsed = getTemplateFromResponse(response, id);
            setFormSchema(parsed);

            // ✅ Inicializar con clave única por pregunta
            const initialResponses: Record<string, string> = {};
            parsed.questions.forEach((question) => {
                const key = getQuestionKey(question);
                initialResponses[key] = '';
            });
            setResponses(initialResponses);
        } catch {
            setError('No fue posible cargar el formulario de postulación.');
        } finally {
            setIsLoading(false);
        }
    };

    void loadFormTemplate();
}, [id]);

    useEffect(() => {
        const loadUserCompanies = async () => {
            try {
                const companyRes = await apiService.getAccountCompanies();
                const responseData = (companyRes as { data?: unknown }).data ?? companyRes;
                const rawCompanies = (Array.isArray(responseData)
                    ? responseData
                    : ((responseData as { items?: unknown[] }).items || [])) as Array<Record<string, unknown>>;

                const normalizedCompanies = rawCompanies
                    .map((company) => ({
                        id: String(company.company_id ?? company.companyId ?? company.id ?? '').trim(),
                        name: String(company.company_name ?? company.companyName ?? company.name ?? 'Empresa').trim()
                    }))
                    .filter((company) => company.id !== '');

                setUserCompanies(normalizedCompanies);
                if (normalizedCompanies.length > 0) {
                    setSelectedApplyingCompanyId(normalizedCompanies[0].id);
                }
            } catch {
                setUserCompanies([]);
            }
        };

        void loadUserCompanies();
    }, []);

    const sectionsWithQuestions = useMemo(() => {
        if (!formSchema) return [];

        const sortedQuestions = [...formSchema.questions].sort((a, b) => (a.order || 0) - (b.order || 0));

        if (formSchema.sections.length === 0) {
            return [
                {
                    key: 'section-default',
                    section: { section_id: 0, section_title: 'Formulario', description: null },
                    questions: sortedQuestions
                }
            ];
        }

        const sectionIds = new Set(formSchema.sections.map((section) => String(section.section_id)));

        const groupedSections = formSchema.sections.map((section, index) => ({
            key: `section-${section.section_id}-${index}`,
            section,
            questions: sortedQuestions.filter((question) => String(question.section_id) === String(section.section_id))
        }));

        const uncategorizedQuestions = sortedQuestions.filter((question) => !sectionIds.has(String(question.section_id)));
        if (uncategorizedQuestions.length > 0) {
            groupedSections.push({
                key: 'section-uncategorized',
                section: { section_id: -1, section_title: 'Otras preguntas', description: null },
                questions: uncategorizedQuestions
            });
        }

        return groupedSections;
    }, [formSchema]);

    const handleInputChange = (questionKey: string, value: string) => {
        setResponses(prev => ({
            ...prev,
            [questionKey]: value  // ✅ Ahora usa la clave única
        }));
    };

    const submitApplication = async (contact?: { name: string; email: string; phone: string }) => {
        if (!formSchema) return;

        setIsSubmitting(true);

        const userCompanyId = userCompanies[0]?.id || selectedApplyingCompanyId;
        const submitPayload = {
            title: formSchema.title,
            convocationId: convocationId || undefined,
            formTemplateId: requestedFormTemplateId || formSchema.id,
            companyId: selectedApplyingCompanyId,
            userCompanyId,
            applyingCompanyId: selectedApplyingCompanyId,
            ...(contact
                ? {
                    contact_name: contact.name,
                    contact_email: contact.email,
                    contact_phone: contact.phone
                }
                : {}),
            answers: formSchema.questions
                .filter((question) => question.questionId !== undefined)
                .map((question) => ({
                    questionId: question.questionId as number,
                    answer: responses[getQuestionKey(question)] || ''
                }))
        };

        console.log('POST /forms endpoint (pre-submit):', `${API_URL}/forms`);
        console.log('POST /forms payload (pre-submit):', submitPayload);

        try {
            await apiService.submitForm(submitPayload);
            setIsSubmitting(false);
            setIsContactModalOpen(false);
            setContactDraft({ name: '', email: '', phone: '' });
            setSuccess(true);
        } catch {
            setIsSubmitting(false);
            setError('No se pudo enviar la postulación. Intenta nuevamente.');
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formSchema) return;

    // ✅ Validar usando la clave única
    const missingRequired = formSchema.questions.find(
        (question) => {
            const key = getQuestionKey(question);
            return question.required && !String(responses[key] || '').trim();
        }
    );

    if (missingRequired) {
        setError(`Debes completar: ${missingRequired.text}`);
        return;
    }

    if (!selectedApplyingCompanyId) {
        setError('Selecciona la empresa que está postulando.');
        return;
    }

    if (!convocationId) {
        void submitApplication();
        return;
    }

    setError(null);
    setContactError(null);
    setContactDraft((prev) => ({
        name: prev.name,
        email: prev.email,
        phone: prev.phone
    }));
    setIsContactModalOpen(true);
};

    const handleConfirmContactAndSubmit = async () => {
        if (!formSchema || !convocationId) return;

        const contactName = contactDraft.name.trim();
        const contactEmail = contactDraft.email.trim();
        const contactPhone = contactDraft.phone.trim();

        if (!contactName || !contactEmail || !contactPhone) {
            setContactError('Completa nombre, email y telefono para enviar la postulación.');
            return;
        }

        setContactError(null);
        await submitApplication({ name: contactName, email: contactEmail, phone: contactPhone });
    };

    const renderQuestionInput = (question: TemplateQuestion) => {
    const commonClasses = "w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all text-slate-800 placeholder-slate-400";
    
    // ✅ Usar clave única en lugar de questionId
    const questionKey = getQuestionKey(question);
    const value = responses[questionKey] || '';

    switch (question.type) {
        case 'text':
            return (
                <input
                    type="text"
                    placeholder={question.placeholder}
                    required={question.required}
                    value={value}
                    onChange={(e) => handleInputChange(questionKey, e.target.value)}  // ✅ Clave única
                    className={commonClasses}
                    maxLength={question.maxCharacters}
                />
            );
        case 'comuna-select':
            return (
                <input
                    type="text"
                    placeholder={question.placeholder || 'Escribe tu comuna'}
                    required={question.required}
                    value={value}
                    onChange={(e) => handleInputChange(questionKey, e.target.value)}
                    className={commonClasses}
                />
            );
        case 'date':
            return (
                <input
                    type="date"
                    required={question.required}
                    value={value}
                    onChange={(e) => handleInputChange(questionKey, e.target.value)}
                    className={commonClasses}
                />
            );
        case 'multiple-choice':
            return (
                <div className="space-y-2">
                    {(question.options || []).map((option, index) => (
                        <label 
                            key={`${questionKey}-option-${index}`}  // ✅ Clave única para opciones
                            className="flex items-center gap-2 text-sm text-slate-700"
                        >
                            <input
                                type="radio"
                                name={`question-${questionKey}`}  // ✅ Name único para grupo de radios
                                checked={value === option}
                                onChange={() => handleInputChange(questionKey, option)}
                            />
                            <span>{option}</span>
                        </label>
                    ))}
                </div>
            );
        default:
            return null;
    }
};

    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="animate-pulse flex flex-col items-center">
                    <div className="w-12 h-12 border-4 border-[#7400b8] border-t-transparent rounded-full animate-spin mb-4"></div>
                    <p className="text-slate-500 font-medium">Cargando formulario...</p>
                </div>
            </div>
        );
    }

    if (!formSchema) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-6">
                <p className="text-slate-700 font-semibold mb-3">No fue posible cargar el formulario.</p>
                {error && <p className="text-sm text-slate-500 mb-4">{error}</p>}
                <button onClick={() => navigate(-1)} className="text-[#5390d9] font-semibold hover:underline">Volver</button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-20 relative overflow-hidden">
            {/* Decoración de fondo */}
            <div className="absolute top-0 left-0 w-full h-96 bg-[#0f172a] z-0">
                <div className="absolute top-0 right-0 w-125 h-125 bg-[#7400b8] opacity-30 rounded-full blur-3xl pointer-events-none -translate-y-1/2 translate-x-1/3"></div>
                <div className="absolute top-0 left-0 w-100 h-100 bg-[#5390d9] opacity-20 rounded-full blur-3xl pointer-events-none -translate-y-1/2 -translate-x-1/2"></div>
            </div>

            <Navbar />

            <div className="max-w-3xl mx-auto px-6 pt-32 relative z-10">
                
                <button 
                    onClick={() => navigate(-1)} 
                    className="inline-flex items-center text-white/70 hover:text-white transition-colors font-medium mb-6"
                >
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                    Volver
                </button>

                {success ? (
                    <div className="bg-white rounded-3xl p-10 md:p-16 text-center shadow-xl border border-slate-100 animate-fade-in">
                        <div className="w-20 h-20 bg-linear-to-br from-[#72efdd] to-[#5390d9] rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-[#72efdd]/30">
                            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                        </div>
                        <h2 className="text-3xl font-bold text-slate-900 mb-4">¡Postulación Enviada!</h2>
                        <p className="text-slate-500 text-lg mb-8">Hemos recibido tus respuestas correctamente. Te notificaremos los próximos pasos por correo electrónico.</p>
                        <button 
                            onClick={() => navigate(returnTo || '/convocatorias')}
                            className="bg-[#0f172a] text-white px-8 py-3 rounded-xl font-bold hover:bg-slate-800 transition-colors"
                        >
                            Volver
                        </button>
                    </div>
                ) : (
                    <div className="bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden">
                        {/* Cabecera del Formulario */}
                        <div className="p-8 md:p-10 border-b border-slate-100 bg-white">
                            <div className="flex items-start justify-between gap-4 mb-4">
                                <span className="inline-block px-3 py-1 rounded-full bg-[#72efdd]/20 text-[#0f172a] text-xs font-bold uppercase tracking-wider border border-[#72efdd]/50">
                                    Formulario de Postulación
                                </span>
                                <button
                                    type="button"
                                    onClick={() => alert('Auto Postular estará disponible próximamente.')}
                                    className="px-4 py-2 rounded-xl text-xs font-bold text-white border border-transparent bg-linear-to-r from-[#7400b8] to-[#5390d9] shadow-lg shadow-[#7400b8]/20 hover:brightness-105 transition-all"
                                >
                                    Auto Postular
                                </button>
                            </div>
                            <h1 className="text-3xl font-bold text-[#0f172a] mb-3">{formSchema.title}</h1>
                            <p className="text-slate-500 leading-relaxed">{formSchema.description}</p>
                        </div>

                        {/* Cuerpo del Formulario Dinámico */}
                        <div className="p-8 md:p-10 bg-slate-50/50">
                            {error && (
                                <div className="mb-6 rounded-xl px-4 py-3 text-sm border bg-rose-50 text-rose-700 border-rose-200">
                                    {error}
                                </div>
                            )}

                            <div className="mb-6 bg-white border border-slate-200 rounded-2xl p-5">
                                <label className="block text-xs font-bold uppercase text-slate-500 mb-2">
                                    Empresa que postula
                                </label>
                                <select
                                    value={selectedApplyingCompanyId}
                                    onChange={(event) => setSelectedApplyingCompanyId(event.target.value)}
                                    className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20 outline-none text-slate-800"
                                >
                                    {userCompanies.length === 0 ? (
                                        <option value="">No tienes empresas asociadas</option>
                                    ) : userCompanies.map((company) => (
                                        <option key={company.id} value={company.id}>{company.name}</option>
                                    ))}
                                </select>
                                <p className="text-[11px] text-slate-500 mt-2">
                                    Esta empresa se enviará como la entidad que está postulando.
                                </p>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-6">
                                {sectionsWithQuestions.map(({ key, section, questions }) => (
                                    <div key={key} className="space-y-4 bg-white border border-slate-100 rounded-2xl p-5">
                                        <div>
                                            <h2 className="text-lg font-bold text-slate-800">{section.section_title || 'Sección'}</h2>
                                            {section.description && <p className="text-sm text-slate-500 mt-1">{section.description}</p>}
                                        </div>

                                        {questions.length === 0 ? (
                                            <p className="text-sm text-slate-500">No hay preguntas en esta sección.</p>
                                        ) : questions.map((question) => (
                                            <div key={question.questionId} className="animate-fade-in">
                                                <label className="block text-sm font-bold text-slate-700 mb-2">
                                                    {question.text} {question.required && <span className="text-red-500 ml-1">*</span>}
                                                </label>
                                                {renderQuestionInput(question)}
                                            </div>
                                        ))}
                                    </div>
                                ))}

                                <div className="pt-8 border-t border-slate-200 mt-8">
                                    <button 
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="w-full py-4 rounded-xl bg-linear-to-r from-[#7400b8] to-[#5390d9] text-white font-bold text-lg hover:shadow-lg hover:shadow-[#7400b8]/30 hover:-translate-y-0.5 disabled:opacity-70 disabled:hover:translate-y-0 transition-all flex items-center justify-center gap-2"
                                    >
                                        {isSubmitting ? (
                                            <>
                                                <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                                Enviando respuestas...
                                            </>
                                        ) : (
                                            <>
                                                Enviar Postulación
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
            
            <style>{`
                .animate-fade-in { animation: fadeIn 0.4s ease-out forwards; }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
            `}</style>

            {isContactModalOpen && convocationId && (
                <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
                    <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl p-6">
                        <div className="flex items-start justify-between gap-3 mb-4">
                            <div>
                                <h3 className="text-lg font-bold text-slate-800">Información de contacto</h3>
                                <p className="text-sm text-slate-500 mt-1">Completa estos 3 campos antes de enviar la postulación.</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsContactModalOpen(false)}
                                className="h-8 w-8 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
                                aria-label="Cerrar"
                                disabled={isSubmitting}
                            >
                                ×
                            </button>
                        </div>

                        {contactError && (
                            <div className="mb-4 rounded-xl px-4 py-3 text-sm border bg-rose-50 text-rose-700 border-rose-200">
                                {contactError}
                            </div>
                        )}

                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Nombre</label>
                                <input
                                    value={contactDraft.name}
                                    onChange={(event) => setContactDraft((prev) => ({ ...prev, name: event.target.value }))}
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20"
                                    placeholder="Nombre completo"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Email</label>
                                <input
                                    type="email"
                                    value={contactDraft.email}
                                    onChange={(event) => setContactDraft((prev) => ({ ...prev, email: event.target.value }))}
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20"
                                    placeholder="contacto@empresa.com"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Teléfono</label>
                                <input
                                    value={contactDraft.phone}
                                    onChange={(event) => setContactDraft((prev) => ({ ...prev, phone: event.target.value }))}
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20"
                                    placeholder="+56 9 1234 5678"
                                />
                            </div>
                        </div>

                        <div className="mt-6 flex flex-wrap justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setIsContactModalOpen(false)}
                                className="px-4 py-2.5 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50"
                                disabled={isSubmitting}
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleConfirmContactAndSubmit()}
                                className="px-5 py-2.5 rounded-lg bg-linear-to-r from-[#7400b8] to-[#5390d9] text-white font-semibold hover:brightness-105 disabled:opacity-70"
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? 'Enviando...' : 'Confirmar y enviar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};