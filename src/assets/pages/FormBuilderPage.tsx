import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { apiService } from '../../services/api';

// --- INTERFACES ESTRICTAS BASADAS EN TU BD ---
interface ShowIf {
    value: string | number | boolean;
    question_id: number;
}

interface Question {
    questionId: number;
    section_id: number;
    text: string;
    type: 'text' | 'multiple-choice' | 'comuna-select' | 'date' | string;
    order: number;
    required: boolean;
    placeholder?: string;
    max_characters?: number;
    options?: string[];
    etapas_aplicables?: string[];
    show_if?: ShowIf;
}

interface Section {
    section_id: number;
    section_title: string;
    description: string | null;
}

export const FormBuilderPage = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const location = useLocation();

    const isCreateMode = id === 'new';
    const searchParams = new URLSearchParams(location.search);
    const requestedCompanyId = (searchParams.get('companyId') || '').trim();
    const requestedTemplateCategory = (searchParams.get('templateCategory') || 'other').trim();
    const requestedConvocationId = (searchParams.get('convocationId') || '').trim();
    const requestedTitle = (searchParams.get('title') || '').trim();
    const returnTo = (searchParams.get('returnTo') || '').trim();
    const isAdminBuilderRoute = location.pathname.startsWith('/admin/forms/builder/');
    const builderBasePath = isAdminBuilderRoute ? '/admin/forms/builder' : '/forms/builder';

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isAutoSaving, setIsAutoSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState<Date | null>(null);
    const [templateId, setTemplateId] = useState<string | null>(isCreateMode ? null : (id || null));
    const [currentTemplateCategory, setCurrentTemplateCategory] = useState<string>(requestedTemplateCategory || 'other');
    const [builderMode, setBuilderMode] = useState<'view' | 'edit' | 'user'>('view');

    // Estado principal del Formulario
    const [formTitle, setFormTitle] = useState('');
    const [formDescription, setFormDescription] = useState('');
    const [sections, setSections] = useState<Section[]>([]);
    const [questions, setQuestions] = useState<Question[]>([]);

    // Estado de la UI
    const [activeSectionId, setActiveSectionId] = useState<number | null>(null);

    // --- ESTADOS PARA DRAG & DROP MEJORADO ---
    const [draggedSectionId, setDraggedSectionId] = useState<number | null>(null);
    const [dragOverSectionId, setDragOverSectionId] = useState<number | null>(null);
    const [dropPreviewSectionIndex, setDropPreviewSectionIndex] = useState<number | null>(null);

    const [draggedQuestionId, setDraggedQuestionId] = useState<number | null>(null);
    const [dragOverQuestionId, setDragOverQuestionId] = useState<number | null>(null);
    const [dropPreviewQuestionIndex, setDropPreviewQuestionIndex] = useState<number | null>(null);

    useEffect(() => {
        const loadTemplate = async () => {
            if (!id) {
                setIsLoading(false);
                return;
            }

            if (isCreateMode) {
                const initialTitle = requestedTitle || 'Nueva plantilla de postulación';
                setFormTitle(initialTitle);
                setFormDescription('');
                setCurrentTemplateCategory(requestedTemplateCategory || 'other');
                setSections([]);
                setQuestions([]);
                setActiveSectionId(null);
                setTemplateId(null);
                setIsLoading(false);
                return;
            }

            setIsLoading(true);
            try {
                const res = await apiService.getFormTemplate(id);
                const data = res.data || res;
                
                setFormTitle(data.title || data.name || 'Formulario sin título');
                setFormDescription(data.description || '');
                setCurrentTemplateCategory(String(data.templateCategory || data.template_category || requestedTemplateCategory || 'other'));
                
                const loadedSections = data.sections || [];
                setSections(loadedSections);
                setQuestions(data.questions || []);
                
                if (loadedSections.length > 0) {
                    setActiveSectionId(loadedSections[0].section_id);
                }
                setTemplateId(id);
            } catch (error) {
                console.error("Error al cargar la plantilla:", error);
                alert("No se pudo cargar la plantilla.");
                navigate('/admin?tab=formularios');
            } finally {
                setIsLoading(false);
            }
        };

        loadTemplate();
    }, [id, isCreateMode, navigate, requestedTemplateCategory, requestedTitle]);

    const isConvocationApplicationContext = currentTemplateCategory.trim().toLowerCase() === 'convocation_application';
    const isReadOnly = builderMode !== 'edit';
    const isUserPreview = builderMode === 'user';

    const handleSave = async (silent = false) => {
        if (isReadOnly) return;

        const currentTemplateId = templateId;

        if (!currentTemplateId && !isCreateMode) return;

        if (isCreateMode && !currentTemplateId && silent) {
            // En modo creación evitamos crear en auto-save para no disparar POSTs inesperados.
            return;
        }
        
        if (silent) {
            setIsAutoSaving(true);
        } else {
            setIsSaving(true);
        }
        
        try {
            const updatePayload = {
                title: formTitle,
                description: formDescription,
                sections,
                questions
            };

            if (!currentTemplateId) {
                if (!requestedCompanyId) {
                    throw new Error('Falta companyId para crear la plantilla.');
                }

                const createPayload = {
                    companyId: requestedCompanyId,
                    title: formTitle,
                    sections,
                    questions,
                    templateCategory: requestedTemplateCategory || 'other'
                };

                const createResponse = await apiService.createFormTemplate(createPayload as unknown as {
                    name: string;
                    description: string;
                    questions: unknown[];
                    title?: string;
                    companyId?: string;
                    company_id?: string;
                    templateCategory?: string;
                    template_category?: string;
                });

                const created = createResponse as {
                    id?: string;
                    form_template_id?: string;
                    formTemplateId?: string;
                    templateId?: string;
                    data?: { id?: string; form_template_id?: string; formTemplateId?: string };
                };

                const createdTemplateId = String(
                    created?.id
                    ?? created?.form_template_id
                    ?? created?.formTemplateId
                    ?? created?.templateId
                    ?? created?.data?.id
                    ?? created?.data?.form_template_id
                    ?? created?.data?.formTemplateId
                    ?? ''
                );

                if (!createdTemplateId) {
                    throw new Error('No se pudo obtener el ID de la plantilla creada.');
                }

                if (requestedConvocationId) {
                    await apiService.setConvocationApplicationForm(requestedConvocationId, {
                        formTemplateId: createdTemplateId
                    });
                }

                setTemplateId(createdTemplateId);
                const nextParams = new URLSearchParams();
                if (returnTo) nextParams.set('returnTo', returnTo);
                const nextQuery = nextParams.toString();

                navigate(
                    `${builderBasePath}/${createdTemplateId}${nextQuery ? `?${nextQuery}` : ''}`,
                    { replace: true }
                );
            } else {
                await apiService.updateFormTemplate(currentTemplateId, updatePayload as unknown as Record<string, unknown>);
            }
            
            setLastSaved(new Date());
            
            if (!silent) {
                alert("Plantilla guardada exitosamente.");
            }
        } catch (error) {
            console.error("Error al guardar:", error);
            if (!silent) {
                const message = error instanceof Error ? error.message : 'Hubo un problema al guardar los cambios.';
                alert(message);
            }
        } finally {
            if (silent) {
                setIsAutoSaving(false);
            } else {
                setIsSaving(false);
            }
        }
    };

    // ==========================================
    // AUTO-SCROLL PARA DRAG & DROP - MEJORADO
    // ==========================================
    const scrollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const handleContainerDragOver = (e: React.DragEvent<HTMLElement>) => {
        e.preventDefault(); 
        e.dataTransfer.dropEffect = 'move';
        
        const container = e.currentTarget;
        const scrollZone = 120; // Zona más grande para mejor UX
        const scrollSpeed = 20; // Velocidad de scroll
        const rect = container.getBoundingClientRect();
        const y = e.clientY - rect.top;
        
        // Limpiar intervalo previo
        if (scrollIntervalRef.current) {
            clearInterval(scrollIntervalRef.current);
            scrollIntervalRef.current = null;
        }
        
        // Scroll hacia arriba
        if (y < scrollZone) {
            scrollIntervalRef.current = setInterval(() => {
                container.scrollTop -= scrollSpeed;
            }, 50);
        } 
        // Scroll hacia abajo
        else if (rect.height - y < scrollZone) {
            scrollIntervalRef.current = setInterval(() => {
                container.scrollTop += scrollSpeed;
            }, 50);
        }
    };

    const stopAutoScroll = () => {
        if (scrollIntervalRef.current) {
            clearInterval(scrollIntervalRef.current);
            scrollIntervalRef.current = null;
        }
    };

    // Cleanup del scroll interval al desmontar
    useEffect(() => {
        return () => {
            if (scrollIntervalRef.current) {
                clearInterval(scrollIntervalRef.current);
            }
        };
    }, [isReadOnly]);

    // ==========================================
    // MANEJADORES DE SECCIONES
    // ==========================================
    const addNewSection = () => {
        const newId = sections.length > 0 ? Math.max(...sections.map(s => s.section_id)) + 1 : 1;
        const newSection: Section = {
            section_id: newId,
            section_title: 'Nueva Sección',
            description: ''
        };
        setSections([...sections, newSection]);
        setActiveSectionId(newId);
    };

    const removeSection = (sectionId: number) => {
        if(window.confirm("¿Estás seguro de eliminar esta sección? TODAS sus preguntas se borrarán permanentemente.")) {
            setSections(sections.filter(s => s.section_id !== sectionId));
            setQuestions(questions.filter(q => q.section_id !== sectionId));
            
            if (activeSectionId === sectionId) {
                const remainingSections = sections.filter(s => s.section_id !== sectionId);
                setActiveSectionId(remainingSections.length > 0 ? remainingSections[0].section_id : null);
            }
        }
    };

    const updateActiveSection = <K extends keyof Section>(field: K, value: Section[K]) => {
        setSections(sections.map(sec => 
            sec.section_id === activeSectionId ? { ...sec, [field]: value } : sec
        ));
    };

    // --- Drag & Drop: SECCIONES MEJORADO ---
    const handleSectionDragStart = (e: React.DragEvent<HTMLDivElement>, sectionId: number) => {
        setDraggedSectionId(sectionId);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', sectionId.toString());
        
        // Establecer imagen del drag personalizada
        const dragElement = e.currentTarget;
        const ghost = dragElement.cloneNode(true) as HTMLElement;
        ghost.style.position = 'absolute';
        ghost.style.top = '-1000px';
        ghost.style.opacity = '0.8';
        ghost.style.transform = 'rotate(-2deg)';
        document.body.appendChild(ghost);
        e.dataTransfer.setDragImage(ghost, 0, 0);
        setTimeout(() => document.body.removeChild(ghost), 0);
    };

    const handleSectionDragOver = (e: React.DragEvent<HTMLDivElement>, targetId: number) => {
        e.preventDefault();
        e.stopPropagation();
        
        if (draggedSectionId !== null && draggedSectionId !== targetId) {
            const targetIndex = sections.findIndex(s => s.section_id === targetId);
            
            // Mostrar preview de dónde va a caer
            setDropPreviewSectionIndex(targetIndex);
            setDragOverSectionId(targetId);
        }
    };

    const handleSectionDrop = (e: React.DragEvent<HTMLDivElement>, targetId: number) => {
        e.preventDefault();
        e.stopPropagation();
        
        stopAutoScroll(); // Detener auto-scroll
        setDragOverSectionId(null);
        setDropPreviewSectionIndex(null);
        
        if (draggedSectionId === null || draggedSectionId === targetId) return;

        const draggedIndex = sections.findIndex(s => s.section_id === draggedSectionId);
        const targetIndex = sections.findIndex(s => s.section_id === targetId);

        const newSections = [...sections];
        const [removed] = newSections.splice(draggedIndex, 1);
        newSections.splice(targetIndex, 0, removed);

        setSections(newSections);
        setDraggedSectionId(null);

        // Auto-guardar después de reordenar (silencioso)
        setTimeout(() => {
            handleSave(true);
        }, 500);
    };

    const handleSectionDragEnd = () => {
        stopAutoScroll(); // Detener auto-scroll
        setDraggedSectionId(null);
        setDragOverSectionId(null);
        setDropPreviewSectionIndex(null);
    };

    // ==========================================
    // MANEJADORES DE PREGUNTAS
    // ==========================================
    const updateQuestion = <K extends keyof Question>(questionId: number, field: K, value: Question[K]) => {
        setQuestions(questions.map(q => 
            q.questionId === questionId ? { ...q, [field]: value } : q
        ));
    };

    // --- Drag & Drop: PREGUNTAS MEJORADO ---
    const handleQuestionDragStart = (e: React.DragEvent<HTMLDivElement>, questionId: number) => {
        setDraggedQuestionId(questionId);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', questionId.toString());
        
        // Imagen del drag personalizada
        const dragElement = e.currentTarget;
        const ghost = dragElement.cloneNode(true) as HTMLElement;
        ghost.style.position = 'absolute';
        ghost.style.top = '-1000px';
        ghost.style.opacity = '0.85';
        ghost.style.transform = 'rotate(-1deg) scale(0.98)';
        document.body.appendChild(ghost);
        e.dataTransfer.setDragImage(ghost, 0, 0);
        setTimeout(() => document.body.removeChild(ghost), 0);
    };

    const handleQuestionDragOver = (e: React.DragEvent<HTMLDivElement>, targetId: number) => {
        e.preventDefault();
        e.stopPropagation();
        
        if (draggedQuestionId !== null && draggedQuestionId !== targetId) {
            const sectionQs = questions.filter(q => q.section_id === activeSectionId).sort((a, b) => a.order - b.order);
            const targetIndex = sectionQs.findIndex(q => q.questionId === targetId);
            
            // Mostrar preview de dónde va a caer
            setDropPreviewQuestionIndex(targetIndex);
            setDragOverQuestionId(targetId);
        }
    };

    const handleQuestionDrop = (e: React.DragEvent<HTMLDivElement>, targetId: number) => {
        e.preventDefault();
        e.stopPropagation();
        
        stopAutoScroll(); // Detener auto-scroll
        setDragOverQuestionId(null);
        setDropPreviewQuestionIndex(null);

        if (draggedQuestionId === null || draggedQuestionId === targetId) return;

        const sectionQs = questions.filter(q => q.section_id === activeSectionId).sort((a, b) => a.order - b.order);
        const otherQs = questions.filter(q => q.section_id !== activeSectionId);

        const draggedIndex = sectionQs.findIndex(q => q.questionId === draggedQuestionId);
        const targetIndex = sectionQs.findIndex(q => q.questionId === targetId);

        const newSectionQs = [...sectionQs];
        const [removed] = newSectionQs.splice(draggedIndex, 1);
        newSectionQs.splice(targetIndex, 0, removed);

        const updatedSectionQs = newSectionQs.map((q, i) => ({ ...q, order: i + 1 }));
        setQuestions([...otherQs, ...updatedSectionQs]);
        setDraggedQuestionId(null);

        // Auto-guardar después de reordenar (silencioso)
        setTimeout(() => {
            handleSave(true);
        }, 500);
    };

    const handleQuestionDragEnd = () => {
        stopAutoScroll(); // Detener auto-scroll
        setDraggedQuestionId(null);
        setDragOverQuestionId(null);
        setDropPreviewQuestionIndex(null);
    };

    // --- Otros manejadores de preguntas ---
    const updateQuestionOption = (questionId: number, index: number, value: string) => {
        setQuestions(questions.map(q => {
            if (q.questionId === questionId && q.options) {
                const newOptions = [...q.options];
                newOptions[index] = value;
                return { ...q, options: newOptions };
            }
            return q;
        }));
    };

    const addOptionToQuestion = (questionId: number) => {
        setQuestions(questions.map(q => {
            if (q.questionId === questionId) {
                return { ...q, options: [...(q.options || []), `Opción ${(q.options?.length || 0) + 1}`] };
            }
            return q;
        }));
    };

    const removeOptionFromQuestion = (questionId: number, index: number) => {
        setQuestions(questions.map(q => {
            if (q.questionId === questionId && q.options) {
                const newOptions = q.options.filter((_, i) => i !== index);
                return { ...q, options: newOptions };
            }
            return q;
        }));
    };

    const toggleEtapa = (questionId: number, etapa: string) => {
        setQuestions(questions.map(q => {
            if (q.questionId === questionId) {
                const etapas = q.etapas_aplicables || [];
                const newEtapas = etapas.includes(etapa) 
                    ? etapas.filter(e => e !== etapa)
                    : [...etapas, etapa];
                return { ...q, etapas_aplicables: newEtapas };
            }
            return q;
        }));
    };

    const removeQuestion = (questionId: number) => {
        if(window.confirm("¿Seguro que deseas eliminar esta pregunta?")) {
            setQuestions(questions.filter(q => q.questionId !== questionId));
        }
    };

    const addNewQuestion = () => {
        if (!activeSectionId) return;
        const newId = questions.length > 0 ? Math.max(...questions.map(q => q.questionId)) + 1 : 1;
        const sectionQs = questions.filter(q => q.section_id === activeSectionId);
        const newOrder = sectionQs.length > 0 ? Math.max(...sectionQs.map(q => q.order)) + 1 : 1;
        
        const newQuestion: Question = {
            questionId: newId,
            section_id: activeSectionId,
            text: 'Nueva pregunta...',
            type: 'text',
            order: newOrder,
            required: false,
            etapas_aplicables: ['Idea', 'Ventas Iniciales', 'Crecimiento']
        };
        setQuestions([...questions, newQuestion]);

        setTimeout(() => {
            const mainEl = document.getElementById('questions-main-container');
            if (mainEl) mainEl.scrollTop = mainEl.scrollHeight;
        }, 100);
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7400b8] mb-4 mx-auto"></div>
                    <p className="text-slate-500 font-medium">Cargando formulario...</p>
                </div>
            </div>
        );
    }

    const activeQuestions = questions.filter(q => q.section_id === activeSectionId).sort((a, b) => a.order - b.order);
    const activeSection = sections.find(s => s.section_id === activeSectionId);

    return (
        <div className="h-screen bg-slate-50 flex flex-col text-slate-800 overflow-hidden">
            {/* HEADER SUPERIOR */}
            <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-30 shadow-sm shrink-0">
                <div className="flex items-center gap-4">
                    <button 
                        onClick={() => navigate(returnTo || (isAdminBuilderRoute ? '/admin?tab=formularios' : '/convocatorias'))}
                        className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-all hover:shadow-sm"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                    </button>
                    <div className="flex flex-col max-w-sm sm:max-w-md">
                        <input 
                            type="text" 
                            value={formTitle}
                            onChange={(e) => setFormTitle(e.target.value)}
                            readOnly={isReadOnly}
                            className="font-bold text-xl leading-tight bg-transparent outline-none focus:border-b-2 focus:border-[#7400b8] pb-1 transition-colors"
                            placeholder="Título del Formulario"
                        />
                        <div className="flex items-center gap-2 mt-1.5">
                            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Constructor de Plantilla</p>
                            {isCreateMode && (
                                <p className="text-[10px] text-[#7400b8] font-bold uppercase tracking-widest bg-[#7400b8]/10 px-2 py-0.5 rounded-full border border-[#7400b8]/20">
                                    Modo creación
                                </p>
                            )}
                            {builderMode === 'view' && (
                                <p className="text-[10px] text-slate-600 font-bold uppercase tracking-widest bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                                    Solo lectura
                                </p>
                            )}
                            {builderMode === 'user' && (
                                <p className="text-[10px] text-[#5390d9] font-bold uppercase tracking-widest bg-[#5390d9]/10 px-2 py-0.5 rounded-full border border-[#5390d9]/20">
                                    Vista usuario
                                </p>
                            )}
                            {isAutoSaving && (
                                <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 font-semibold">
                                    <div className="w-3 h-3 border-2 border-emerald-600/30 border-t-emerald-600 rounded-full animate-spin"></div>
                                    Guardando...
                                </div>
                            )}
                            {!isAutoSaving && lastSaved && (
                                <div className="text-[10px] text-slate-400 font-medium">
                                    Guardado {lastSaved.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <div className="bg-slate-100 border border-slate-200 rounded-xl p-1 flex items-center gap-1">
                        <button
                            type="button"
                            onClick={() => setBuilderMode('user')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${builderMode === 'user' ? 'bg-white text-[#5390d9] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            Usuario
                        </button>
                        <button
                            type="button"
                            onClick={() => setBuilderMode('view')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${builderMode === 'view' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            Ver
                        </button>
                        <button
                            type="button"
                            onClick={() => setBuilderMode('edit')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${builderMode === 'edit' ? 'bg-white text-[#7400b8] shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            Editar
                        </button>
                    </div>

                    <button 
                        onClick={() => handleSave(false)}
                        disabled={isSaving || isReadOnly}
                        className="bg-linear-to-r from-[#7400b8] to-[#5390d9] text-white px-6 py-2.5 rounded-xl font-bold hover:shadow-lg hover:shadow-[#7400b8]/20 transition-all flex items-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                    {isSaving ? (
                        <>
                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                            Guardando...
                        </>
                    ) : (
                        <>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            Guardar Cambios
                        </>
                    )}
                    </button>
                </div>
            </header>

            <div className="flex flex-1 overflow-hidden">
                {/* PANEL IZQUIERDO: SECCIONES */}
                <aside 
                    onDragOver={isReadOnly ? undefined : handleContainerDragOver}
                    className="w-80 bg-white border-r border-slate-200 flex flex-col shadow-sm z-20 shrink-0"
                >
                    <div className="p-5 border-b border-slate-100 bg-linear-to-br from-slate-50 to-white flex justify-between items-center">
                        <div>
                            <h2 className="text-xs font-bold text-[#7400b8] uppercase tracking-widest mb-1">Estructura</h2>
                            <p className="text-sm font-bold text-slate-700">{sections.length} Secciones</p>
                        </div>
                        <button 
                            onClick={addNewSection}
                            disabled={isReadOnly}
                            className="w-9 h-9 rounded-xl bg-linear-to-br from-[#7400b8] to-[#5390d9] text-white hover:shadow-lg hover:shadow-[#7400b8]/20 flex items-center justify-center transition-all"
                            title="Añadir Sección"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                        </button>
                    </div>
                    
                    <div className="p-3 space-y-2 overflow-y-auto flex-1">
                        {sections.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-12">
                                <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                                    <svg className="w-8 h-8 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 011.414.586l5.414 5.414a1 1 0 01.586 1.414V19a2 2 0 01-2 2z" />
                                    </svg>
                                </div>
                                <p className="text-center text-xs text-slate-500 font-medium">No hay secciones</p>
                                <p className="text-center text-xs text-slate-400 mt-1">Crea una para comenzar</p>
                            </div>
                        ) : (
                            sections.map((section, index) => {
                                const isDragged = draggedSectionId === section.section_id;
                                const isDragOver = dragOverSectionId === section.section_id;
                                const showDropPreview = dropPreviewSectionIndex === index && !isDragged;
                                const isActive = activeSectionId === section.section_id;

                                return (
                                    <div key={section.section_id} className="relative">
                                        {/* Drop Preview Indicator */}
                                        {showDropPreview && (
                                            <div className="absolute -top-3 left-0 right-0 h-1 bg-linear-to-r from-[#7400b8] to-[#5390d9] rounded-full z-10 shadow-lg shadow-[#7400b8]/30 animate-pulse">
                                                <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-[#7400b8] rounded-full"></div>
                                            </div>
                                        )}
                                        
                                        <div
                                            draggable={!isReadOnly}
                                            onDragStart={isReadOnly ? undefined : (e) => handleSectionDragStart(e, section.section_id)}
                                            onDragOver={isReadOnly ? undefined : (e) => handleSectionDragOver(e, section.section_id)}
                                            onDrop={isReadOnly ? undefined : (e) => handleSectionDrop(e, section.section_id)}
                                            onDragEnd={isReadOnly ? undefined : handleSectionDragEnd}
                                            onDragLeave={isReadOnly ? undefined : () => setDragOverSectionId(null)}
                                            className={`w-full text-left p-4 rounded-xl border transition-all duration-200 group
                                                ${isActive && !isDragged ? 'bg-linear-to-br from-[#7400b8]/5 to-[#5390d9]/5 border-[#7400b8]/30 shadow-md' : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-sm'}
                                                ${isDragged ? 'opacity-30 scale-95 rotate-1' : 'opacity-100'}
                                                ${isDragOver && !isDragged ? 'ring-2 ring-[#7400b8]/20' : ''}
                                            `}
                                        >
                                            <div className="flex items-start gap-3">
                                                <div className="text-slate-400 hover:text-[#7400b8] mt-0.5 cursor-grab active:cursor-grabbing transition-colors pointer-events-auto">
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
                                                    </svg>
                                                </div>

                                                <div className="flex-1">
                                                    <div className="flex items-start gap-2 mb-1">
                                                        <div className="flex flex-col gap-0.5 mt-0.5 pointer-events-auto">
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                max={sections.length}
                                                                value={index + 1}
                                                                onChange={(e) => {
                                                                    e.stopPropagation();
                                                                    const newPosition = parseInt(e.target.value);
                                                                    if (newPosition >= 1 && newPosition <= sections.length && newPosition !== index + 1) {
                                                                        const newSections = [...sections];
                                                                        const [removed] = newSections.splice(index, 1);
                                                                        newSections.splice(newPosition - 1, 0, removed);
                                                                        setSections(newSections);
                                                                        setTimeout(() => handleSave(true), 500);
                                                                    }
                                                                }}
                                                                onClick={(e) => e.stopPropagation()}
                                                                disabled={isReadOnly}
                                                                className={`text-xs font-bold w-9 text-center px-1.5 py-1 rounded outline-none transition-all
                                                                    ${isActive ? 'bg-[#7400b8] text-white' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'}
                                                                    focus:ring-2 focus:ring-[#7400b8]/50`}
                                                                title="Cambiar posición"
                                                            />
                                                            <div className="flex gap-0.5">
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        if (index > 0) {
                                                                            const newSections = [...sections];
                                                                            [newSections[index - 1], newSections[index]] = [newSections[index], newSections[index - 1]];
                                                                            setSections(newSections);
                                                                            setTimeout(() => handleSave(true), 500);
                                                                        }
                                                                    }}
                                                                    disabled={isReadOnly || index === 0}
                                                                    className="flex-1 p-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-[#7400b8] disabled:opacity-30 disabled:cursor-not-allowed transition-all pointer-events-auto"
                                                                    title="Mover arriba"
                                                                >
                                                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 15l7-7 7 7" />
                                                                    </svg>
                                                                </button>
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        if (index < sections.length - 1) {
                                                                            const newSections = [...sections];
                                                                            [newSections[index], newSections[index + 1]] = [newSections[index + 1], newSections[index]];
                                                                            setSections(newSections);
                                                                            setTimeout(() => handleSave(true), 500);
                                                                        }
                                                                    }}
                                                                    disabled={isReadOnly || index === sections.length - 1}
                                                                    className="flex-1 p-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-[#7400b8] disabled:opacity-30 disabled:cursor-not-allowed transition-all pointer-events-auto"
                                                                    title="Mover abajo"
                                                                >
                                                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
                                                                    </svg>
                                                                </button>
                                                            </div>
                                                        </div>
                                                        <div className="flex-1">
                                                            <h3 
                                                                onClick={() => setActiveSectionId(section.section_id)}
                                                                className={`font-bold text-sm leading-tight cursor-pointer ${isActive ? 'text-[#7400b8]' : 'text-slate-700 group-hover:text-slate-900'}`}
                                                            >
                                                                {section.section_title || 'Sección sin título'}
                                                            </h3>
                                                        </div>
                                                    </div>
                                                    <p 
                                                        onClick={() => setActiveSectionId(section.section_id)}
                                                        className="text-[10px] text-slate-500 line-clamp-2 leading-relaxed ml-11 cursor-pointer"
                                                    >
                                                        {section.description || 'Sin descripción'}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </aside>

                {/* PANEL DERECHO: EDICIÓN DE PREGUNTAS */}
                <main 
                    id="questions-main-container"
                    onDragOver={isReadOnly ? undefined : handleContainerDragOver}
                    className="flex-1 overflow-y-auto bg-linear-to-br from-slate-50 to-slate-100/50 p-6 md:p-10 relative"
                >
                    {/* Background Decoration */}
                    <div className="absolute top-0 right-0 w-96 h-96 bg-linear-to-br from-[#72efdd]/10 to-transparent rounded-full blur-3xl pointer-events-none" />
                    <div className="absolute bottom-0 left-0 w-96 h-96 bg-linear-to-tr from-[#7400b8]/5 to-transparent rounded-full blur-3xl pointer-events-none" />
                    
                    <div className="max-w-4xl mx-auto relative z-10">
                        {!activeSection ? (
                            <div className="flex flex-col items-center justify-center h-96 text-center">
                                <div className="w-20 h-20 bg-white rounded-2xl flex items-center justify-center text-slate-300 shadow-lg mb-6">
                                    <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                                    </svg>
                                </div>
                                <h3 className="text-xl font-bold text-slate-800 mb-2">Selecciona o crea una sección</h3>
                                <p className="text-sm text-slate-500 max-w-md">Selecciona una sección en el panel lateral para comenzar a editar sus preguntas.</p>
                            </div>
                        ) : (
                            <>
                                {isUserPreview ? (
                                    <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-sm">
                                        <div className="mb-6 pb-5 border-b border-slate-100">
                                            <h2 className="text-2xl font-bold text-slate-800 mb-2">{activeSection.section_title || 'Sección'}</h2>
                                            {activeSection.description && (
                                                <p className="text-sm text-slate-600">{activeSection.description}</p>
                                            )}
                                        </div>

                                        <div className="space-y-5">
                                            {activeQuestions.length === 0 ? (
                                                <p className="text-sm text-slate-500">Esta sección aún no tiene preguntas.</p>
                                            ) : activeQuestions.map((q, idx) => (
                                                <div key={q.questionId} className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                                                    <label className="block text-sm font-semibold text-slate-800 mb-2">
                                                        {idx + 1}. {q.text || 'Pregunta sin texto'}
                                                        {q.required ? <span className="text-rose-500 ml-1">*</span> : null}
                                                    </label>

                                                    {q.type === 'multiple-choice' ? (
                                                        <div className="space-y-2">
                                                            {(q.options || []).map((opt, optIdx) => (
                                                                <label key={`${q.questionId}-opt-${optIdx}`} className="flex items-center gap-2 text-sm text-slate-700">
                                                                    <input type="radio" disabled name={`preview-${q.questionId}`} />
                                                                    <span>{opt || `Opción ${optIdx + 1}`}</span>
                                                                </label>
                                                            ))}
                                                        </div>
                                                    ) : q.type === 'date' ? (
                                                        <input
                                                            type="date"
                                                            disabled
                                                            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-500"
                                                        />
                                                    ) : (
                                                        <input
                                                            type="text"
                                                            disabled
                                                            placeholder={q.placeholder || 'Respuesta del usuario'}
                                                            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-500"
                                                        />
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ) : (
                                <>
                                {/* EDICIÓN DE LA SECCIÓN ACTIVA */}
                                <div className="bg-white rounded-2xl p-8 border border-slate-200 shadow-sm mb-8 relative group">
                                    <div className="absolute -top-3 left-8">
                                        <div className="bg-linear-to-r from-[#7400b8] to-[#5390d9] text-white px-4 py-1 rounded-full text-xs font-bold shadow-lg">
                                            Sección Activa
                                        </div>
                                    </div>

                                    <div className="absolute top-6 right-6">
                                        <button 
                                            onClick={() => removeSection(activeSection.section_id)}
                                            disabled={isReadOnly}
                                            className="flex items-center gap-2 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 px-3 py-2 rounded-lg transition-all opacity-0 group-hover:opacity-100 border border-red-200"
                                            title="Eliminar Sección Completa"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                            Eliminar Sección
                                        </button>
                                    </div>

                                    <div className="space-y-5 pr-32 mt-4">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Título de la Sección</label>
                                            <input 
                                                type="text" 
                                                value={activeSection.section_title || ''} 
                                                onChange={(e) => updateActiveSection('section_title', e.target.value)}
                                                readOnly={isReadOnly}
                                                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-bold text-lg text-slate-800 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/10 outline-none transition-all"
                                                placeholder="Ej. Información General"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Descripción Informativa</label>
                                            <textarea 
                                                value={activeSection.description || ''} 
                                                onChange={(e) => updateActiveSection('description', e.target.value)}
                                                readOnly={isReadOnly}
                                                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/10 outline-none transition-all min-h-22.5 resize-y"
                                                placeholder="Explica brevemente qué información se solicitará en esta sección..."
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* LISTA DE PREGUNTAS */}
                                <div className="space-y-4">
                                    {activeQuestions.map((q, index) => {
                                        const isDragged = draggedQuestionId === q.questionId;
                                        const isDragOver = dragOverQuestionId === q.questionId;
                                        const showDropPreview = dropPreviewQuestionIndex === index && !isDragged;

                                        return (
                                            <div key={q.questionId} className="relative">
                                                {/* Drop Preview Indicator */}
                                                {showDropPreview && (
                                                    <div className="absolute -top-3 left-0 right-0 h-1.5 bg-linear-to-r from-[#7400b8] to-[#5390d9] rounded-full z-10 shadow-lg shadow-[#7400b8]/30">
                                                        <div className="flex items-center justify-center h-full">
                                                            <div className="w-4 h-4 bg-[#7400b8] rounded-full animate-pulse shadow-lg"></div>
                                                        </div>
                                                    </div>
                                                )}

                                                <div 
                                                    draggable={!isReadOnly}
                                                    onDragStart={isReadOnly ? undefined : (e) => handleQuestionDragStart(e, q.questionId)}
                                                    onDragOver={isReadOnly ? undefined : (e) => handleQuestionDragOver(e, q.questionId)}
                                                    onDrop={isReadOnly ? undefined : (e) => handleQuestionDrop(e, q.questionId)}
                                                    onDragEnd={isReadOnly ? undefined : handleQuestionDragEnd}
                                                    onDragLeave={isReadOnly ? undefined : () => setDragOverQuestionId(null)}
                                                    className={`bg-white rounded-2xl border overflow-hidden transition-all duration-200 group
                                                        ${isDragged ? 'opacity-30 scale-98 rotate-1 shadow-none' : 'shadow-md border-slate-200'}
                                                        ${isDragOver && !isDragged ? 'ring-2 ring-[#7400b8]/30 ring-offset-2' : ''}
                                                    `}
                                                >
                                                    {/* Cabecera de la Pregunta */}
                                                    <div className="bg-linear-to-r from-slate-50 to-white border-b border-slate-100 px-6 py-3 flex items-center justify-between">
                                                        <div className="flex items-center gap-3">
                                                            <div className="text-slate-400 hover:text-[#7400b8] transition-colors cursor-grab active:cursor-grabbing pointer-events-auto">
                                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
                                                                </svg>
                                                            </div>
                                                            
                                                            <div className="flex items-center gap-1.5 pointer-events-auto">
                                                                <input
                                                                    type="number"
                                                                    min="1"
                                                                    max={activeQuestions.length}
                                                                    value={index + 1}
                                                                    onChange={(e) => {
                                                                        e.stopPropagation();
                                                                        const newPosition = parseInt(e.target.value);
                                                                        if (newPosition >= 1 && newPosition <= activeQuestions.length && newPosition !== index + 1) {
                                                                            const sectionQs = questions.filter(q => q.section_id === activeSectionId).sort((a, b) => a.order - b.order);
                                                                            const otherQs = questions.filter(q => q.section_id !== activeSectionId);
                                                                            
                                                                            const newSectionQs = [...sectionQs];
                                                                            const [removed] = newSectionQs.splice(index, 1);
                                                                            newSectionQs.splice(newPosition - 1, 0, removed);
                                                                            
                                                                            const updatedSectionQs = newSectionQs.map((q, i) => ({ ...q, order: i + 1 }));
                                                                            setQuestions([...otherQs, ...updatedSectionQs]);
                                                                            setTimeout(() => handleSave(true), 500);
                                                                        }
                                                                    }}
                                                                    onClick={(e) => e.stopPropagation()}
                                                                    disabled={isReadOnly}
                                                                    className="bg-linear-to-br from-[#7400b8] to-[#5390d9] text-white text-xs font-bold w-12 text-center rounded-lg px-2 py-1.5 shadow-sm outline-none focus:ring-2 focus:ring-[#7400b8]/50 transition-all"
                                                                    title="Cambiar posición"
                                                                />
                                                                
                                                                {/* Botones arriba/abajo */}
                                                                <div className="flex flex-col gap-0.5">
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            if (index > 0) {
                                                                                const sectionQs = questions.filter(q => q.section_id === activeSectionId).sort((a, b) => a.order - b.order);
                                                                                const otherQs = questions.filter(q => q.section_id !== activeSectionId);
                                                                                
                                                                                const newSectionQs = [...sectionQs];
                                                                                [newSectionQs[index - 1], newSectionQs[index]] = [newSectionQs[index], newSectionQs[index - 1]];
                                                                                
                                                                                const updatedSectionQs = newSectionQs.map((q, i) => ({ ...q, order: i + 1 }));
                                                                                setQuestions([...otherQs, ...updatedSectionQs]);
                                                                                setTimeout(() => handleSave(true), 500);
                                                                            }
                                                                        }}
                                                                        disabled={isReadOnly || index === 0}
                                                                        className="p-0.5 rounded bg-white hover:bg-slate-100 text-slate-600 hover:text-[#7400b8] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                                                                        title="Mover arriba"
                                                                    >
                                                                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 15l7-7 7 7" />
                                                                        </svg>
                                                                    </button>
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            if (index < activeQuestions.length - 1) {
                                                                                const sectionQs = questions.filter(q => q.section_id === activeSectionId).sort((a, b) => a.order - b.order);
                                                                                const otherQs = questions.filter(q => q.section_id !== activeSectionId);
                                                                                
                                                                                const newSectionQs = [...sectionQs];
                                                                                [newSectionQs[index], newSectionQs[index + 1]] = [newSectionQs[index + 1], newSectionQs[index]];
                                                                                
                                                                                const updatedSectionQs = newSectionQs.map((q, i) => ({ ...q, order: i + 1 }));
                                                                                setQuestions([...otherQs, ...updatedSectionQs]);
                                                                                setTimeout(() => handleSave(true), 500);
                                                                            }
                                                                        }}
                                                                        disabled={isReadOnly || index === activeQuestions.length - 1}
                                                                        className="p-0.5 rounded bg-white hover:bg-slate-100 text-slate-600 hover:text-[#7400b8] disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                                                                        title="Mover abajo"
                                                                    >
                                                                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
                                                                        </svg>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                            
                                                            <select 
                                                                value={q.type || 'text'} 
                                                                onChange={(e) => updateQuestion(q.questionId, 'type', e.target.value)}
                                                                disabled={isReadOnly}
                                                                className="bg-white border border-slate-200 text-xs font-bold text-[#7400b8] rounded-lg px-3 py-1.5 outline-none cursor-pointer hover:border-[#7400b8]/50 hover:shadow-sm transition-all pointer-events-auto"
                                                            >
                                                                <option value="text">📝 Texto</option>
                                                                <option value="multiple-choice">☑️ Selección Múltiple</option>
                                                                <option value="comuna-select">📍 Selector de Comuna</option>
                                                                <option value="date">📅 Fecha</option>
                                                            </select>
                                                        </div>

                                                        <button 
                                                            onClick={(e) => { e.stopPropagation(); removeQuestion(q.questionId); }}
                                                            disabled={isReadOnly}
                                                            className="text-slate-400 hover:text-red-500 p-2 rounded-lg hover:bg-red-50 transition-all pointer-events-auto"
                                                            title="Eliminar pregunta"
                                                        >
                                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                            </svg>
                                                        </button>
                                                    </div>

                                                    {/* Cuerpo de la Pregunta */}
                                                    <div className="p-6 space-y-5">
                                                        <div>
                                                            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Enunciado de la Pregunta</label>
                                                            <textarea 
                                                                value={q.text || ''} 
                                                                onChange={(e) => updateQuestion(q.questionId, 'text', e.target.value)}
                                                                readOnly={isReadOnly}
                                                                className="w-full px-4 py-3 bg-white border-2 border-slate-200 rounded-xl font-semibold text-slate-800 focus:border-[#7400b8] focus:ring-4 focus:ring-[#7400b8]/10 outline-none transition-all min-h-22.5 resize-y"
                                                                placeholder="Escribe aquí tu pregunta..."
                                                            />
                                                        </div>

                                                        <div className="grid md:grid-cols-2 gap-5">
                                                            {(q.type === 'text' || q.type === 'date' || q.type === 'comuna-select') && (
                                                                <>
                                                                    <div>
                                                                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Texto de Ayuda</label>
                                                                        <input 
                                                                            type="text" 
                                                                            value={q.placeholder || ''} 
                                                                            onChange={(e) => updateQuestion(q.questionId, 'placeholder', e.target.value)}
                                                                            readOnly={isReadOnly}
                                                                            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/10 outline-none transition-all"
                                                                            placeholder="Ej. Escribe tu respuesta..."
                                                                        />
                                                                    </div>
                                                                    {q.type === 'text' && (
                                                                        <div>
                                                                            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Límite de Caracteres</label>
                                                                            <input 
                                                                                type="number" 
                                                                                value={q.max_characters || ''} 
                                                                                onChange={(e) => updateQuestion(q.questionId, 'max_characters', parseInt(e.target.value) || 0)}
                                                                                disabled={isReadOnly}
                                                                                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-700 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/10 outline-none transition-all"
                                                                                placeholder="Ej. 500"
                                                                            />
                                                                        </div>
                                                                    )}
                                                                </>
                                                            )}

                                                            {q.type === 'multiple-choice' && (
                                                                <div className="md:col-span-2 bg-linear-to-br from-slate-50 to-white p-5 rounded-2xl border border-slate-200">
                                                                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Opciones de Respuesta</label>
                                                                    <div className="space-y-2 mb-3">
                                                                        {(q.options || []).map((opt, oIndex) => (
                                                                            <div key={oIndex} className="flex gap-2 items-center group">
                                                                                <div className="w-5 h-5 rounded-full border-2 border-slate-300 shrink-0"></div>
                                                                                <input 
                                                                                    type="text" 
                                                                                    value={opt}
                                                                                    onChange={(e) => updateQuestionOption(q.questionId, oIndex, e.target.value)}
                                                                                    readOnly={isReadOnly}
                                                                                    className="flex-1 px-3 py-2.5 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/10 transition-all"
                                                                                />
                                                                                <button 
                                                                                    onClick={() => removeOptionFromQuestion(q.questionId, oIndex)}
                                                                                    disabled={isReadOnly}
                                                                                    className="text-slate-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition-all opacity-0 group-hover:opacity-100"
                                                                                >
                                                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                                                    </svg>
                                                                                </button>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                    <button 
                                                                        onClick={() => addOptionToQuestion(q.questionId)}
                                                                        disabled={isReadOnly}
                                                                        className="text-xs font-bold text-[#7400b8] hover:text-[#5390d9] flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-[#7400b8]/5 transition-all"
                                                                    >
                                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                                                        </svg>
                                                                        Añadir opción
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>

                                                        <div className="flex flex-wrap items-center gap-6 pt-4 border-t border-slate-100">
                                                            <label className="flex items-center gap-2.5 cursor-pointer group">
                                                                <div className={`w-11 h-6 rounded-full transition-all relative ${q.required ? 'bg-linear-to-r from-[#7400b8] to-[#5390d9]' : 'bg-slate-200'}`}>
                                                                    <div className={`absolute top-0.5 left-0.5 bg-white w-5 h-5 rounded-full transition-transform shadow-sm ${q.required ? 'translate-x-5' : ''}`}></div>
                                                                </div>
                                                                <input 
                                                                    type="checkbox" 
                                                                    checked={q.required || false} 
                                                                    onChange={(e) => updateQuestion(q.questionId, 'required', e.target.checked)}
                                                                    disabled={isReadOnly}
                                                                    className="hidden"
                                                                />
                                                                <span className="text-xs font-bold text-slate-600 group-hover:text-slate-900 transition-colors">Respuesta Obligatoria</span>
                                                            </label>

                                                            {!isConvocationApplicationContext && (
                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Etapas:</span>
                                                                    {['Idea', 'Ventas Iniciales', 'Crecimiento'].map(etapa => {
                                                                        const isActive = (q.etapas_aplicables || []).includes(etapa);
                                                                        return (
                                                                            <button 
                                                                                key={etapa}
                                                                                onClick={() => toggleEtapa(q.questionId, etapa)}
                                                                                disabled={isReadOnly}
                                                                                className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                                                                                    isActive 
                                                                                        ? 'bg-linear-to-r from-[#7400b8] to-[#5390d9] border-transparent text-white shadow-md shadow-[#7400b8]/20' 
                                                                                        : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300 hover:shadow-sm'
                                                                                }`}
                                                                            >
                                                                                {etapa}
                                                                            </button>
                                                                        );
                                                                    })}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                <button 
                                    onClick={addNewQuestion}
                                    disabled={isReadOnly}
                                    className="w-full mt-8 py-5 border-2 border-dashed border-slate-300 rounded-2xl text-slate-500 font-bold hover:border-[#7400b8] hover:bg-linear-to-br hover:from-[#7400b8]/5 hover:to-[#5390d9]/5 hover:text-[#7400b8] hover:shadow-lg transition-all flex items-center justify-center gap-2.5 group"
                                >
                                    <svg className="w-6 h-6 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                    </svg>
                                    Añadir nueva pregunta
                                </button>
                                </>
                                )}
                            </>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
};