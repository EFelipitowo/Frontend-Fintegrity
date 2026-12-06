import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiService, API_URL } from '../../services/api';
import { CompanyDocuments } from '../Company/CompanyDocuments';
import type { CompanyDocumentFolder, DocumentsData } from '../Company/CompanyDocuments';
import { OnePagerSection } from '../OnePagerSection';

interface Asesoria {
  title: string;
  date: string;
  url: string;
  formStatus?: string;
  formId?: string;
}

export interface ConvocatoriaParticipante {
  id: string;
  name: string;
  sponsor: string;
  startDate: string;
  endDate: string;
  participantCount: number;
  status: 'activa' | 'cerrada' | 'proxima';
  applicationStatus: 'pending' | 'approved' | 'denied';
  description: string;
  basisUrl?: string;
  submittedAt?: string;
}

interface ProfileOwnerViewProps {
  profile: {
    company_name: string;
    company_id: string;
    description?: string;
    servicioOfrecido?: string;
    motivoInversion?: string;
    regionOperaciones?: string;
    comunaOperaciones?: string;
    contactEmail?: string;
    contactPhone?: string;
    documents?: DocumentsData;
    asesorias?: Asesoria[];
  };
  activeTab: 'dashboard' | 'documentos' | 'onepager' | 'asesorias' | 'info' | 'onboarding' | 'convocatorias';
  onTabChange: (tab: 'dashboard' | 'documentos' | 'onepager' | 'asesorias' | 'info' | 'onboarding' | 'convocatorias') => void;
  isEditing: boolean;
  editedDescription: string;
  editedServicioOfrecido: string;
  editedMotivoInversion: string;
  editedRegionOperaciones: string;
  editedComunaOperaciones: string;
  editedContactEmail: string;
  editedContactPhone: string;
  regionOptions: string[];
  availableComunas: string[];
  onDescriptionChange: (value: string) => void;
  onServicioChange: (value: string) => void;
  onMotivoChange: (value: string) => void;
  onRegionChange: (value: string) => void;
  onComunaChange: (value: string) => void;
  onContactEmailChange: (value: string) => void;
  onContactPhoneChange: (value: string) => void;
  onUploadDocument?: (folder: CompanyDocumentFolder, file: File) => Promise<void>;
  uploadingFolder?: CompanyDocumentFolder | null;
  onDownloadDocument?: (doc: { id: string; name: string }) => Promise<void>;
  downloadingDocId?: string | null;
  onDeleteDocument?: (doc: { id: string; name: string }) => Promise<void>;
  deletingDocId?: string | null;
  convocatorias: ConvocatoriaParticipante[];
  isLoadingConvocatorias: boolean;
  convocatoriasError: string | null;
  onRetryLoadConvocatorias: () => Promise<void>;
  onePagerStatus: 'checking' | 'available' | 'unavailable';
  pdfKey: number;
  companyId: string;
  accountId?: string;
  onSaveOnePager: (file: File) => Promise<void>;
  showCreateReportButton?: boolean;
  onCreateReport?: () => void;
  showGenerateLatestReportButton?: boolean;
  onGenerateLatestReport?: () => void;
  isGeneratingLatestReport?: boolean;
  showCopyOnboardingButton?: boolean;
}


export const ProfileOwnerView: React.FC<ProfileOwnerViewProps> = ({
  profile,
  activeTab,
  onTabChange,
  isEditing,
  editedDescription,
  editedServicioOfrecido,
  editedMotivoInversion,
  editedRegionOperaciones,
  editedComunaOperaciones,
  editedContactEmail,
  editedContactPhone,
  regionOptions,
  availableComunas,
  onDescriptionChange,
  onServicioChange,
  onMotivoChange,
  onRegionChange,
  onComunaChange,
  onContactEmailChange,
  onContactPhoneChange,
  onUploadDocument,
  uploadingFolder,
  onDownloadDocument,
  downloadingDocId,
  onDeleteDocument,
  deletingDocId,
  convocatorias,
  isLoadingConvocatorias,
  convocatoriasError,
  onRetryLoadConvocatorias,
  onePagerStatus,
  pdfKey,
  companyId,
  accountId,
  onSaveOnePager,
  showCreateReportButton = false,
  onCreateReport,
  showGenerateLatestReportButton = false,
  onGenerateLatestReport,
  isGeneratingLatestReport = false,
  showCopyOnboardingButton = false
}) => {
  const navigate = useNavigate();
  const [isCopyingOnboarding, setIsCopyingOnboarding] = React.useState(false);
  const [isCopyingOnboardingText, setIsCopyingOnboardingText] = React.useState(false);
  const [isCopyingPromptAndOnboarding, setIsCopyingPromptAndOnboarding] = React.useState(false);

  const copyTextToClipboard = async (text: string) => {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }

    const tempTextArea = document.createElement('textarea');
    tempTextArea.value = text;
    tempTextArea.style.position = 'fixed';
    tempTextArea.style.opacity = '0';
    document.body.appendChild(tempTextArea);
    tempTextArea.focus();
    tempTextArea.select();
    document.execCommand('copy');
    document.body.removeChild(tempTextArea);
  };

  const getQuestionIdKey = (value: unknown): string => {
    if (value === null || value === undefined) return '';
    return String(value).trim();
  };

  const getQuestionLabel = (value: unknown): string => {
    if (!value || typeof value !== 'object') return '';
    const candidate = value as Record<string, unknown>;
    return String(
      candidate.question
      ?? candidate.text
      ?? candidate.label
      ?? candidate.title
      ?? candidate.prompt
      ?? ''
    ).trim();
  };

  const getTemplateQuestionsArray = (template: unknown): unknown[] => {
    if (!template || typeof template !== 'object') return [];
    const record = template as Record<string, unknown>;

    if (Array.isArray(record.questions)) return record.questions;
    if (record.data && typeof record.data === 'object') {
      const nested = record.data as Record<string, unknown>;
      if (Array.isArray(nested.questions)) return nested.questions;
    }

    return [];
  };

  const buildQuestionLookup = (template: unknown): Map<string, string> => {
    const lookup = new Map<string, string>();
    const questions = getTemplateQuestionsArray(template);

    questions.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const candidate = item as Record<string, unknown>;
      const id = getQuestionIdKey(candidate.question_id ?? candidate.questionId ?? candidate.id);
      const label = getQuestionLabel(candidate);
      if (id && label) {
        lookup.set(id, label);
      }
    });

    return lookup;
  };

  const extractTemplateId = (payload: unknown): string => {
    if (!payload || typeof payload !== 'object') return '';
    const record = payload as Record<string, unknown>;

    const direct = record.formTemplateId ?? record.form_template_id ?? record.templateId ?? record.id;
    if (direct !== undefined && direct !== null && String(direct).trim()) {
      return String(direct).trim();
    }

    if (record.data && typeof record.data === 'object') {
      const nested = record.data as Record<string, unknown>;
      const nestedId = nested.formTemplateId ?? nested.form_template_id ?? nested.templateId ?? nested.id;
      if (nestedId !== undefined && nestedId !== null && String(nestedId).trim()) {
        return String(nestedId).trim();
      }
    }

    return '';
  };

  const loadQuestionLookup = async (currentTemplate: unknown): Promise<Map<string, string>> => {
    const inlineLookup = buildQuestionLookup(currentTemplate);
    if (inlineLookup.size > 0) return inlineLookup;

    try {
      const featureResponse = await apiService.getFormTemplateFeatureKey('company_onboarding');
      const templateId = extractTemplateId(featureResponse);
      if (!templateId) return inlineLookup;

      const templateResponse = await apiService.getFormTemplate(templateId);
      const fetchedLookup = buildQuestionLookup(templateResponse);
      return fetchedLookup.size > 0 ? fetchedLookup : inlineLookup;
    } catch (error) {
      console.warn('No se pudo cargar la plantilla de onboarding para resolver preguntas:', error);
      return inlineLookup;
    }
  };

  const handleCopyOnboardingJson = async () => {
    try {
      setIsCopyingOnboarding(true);
      const response = await apiService.getLatestOnboarding({ companyId, accountId });
      const answers = Array.isArray(response?.latestOnboarding?.answers)
        ? response.latestOnboarding.answers
        : [];
      const questionLookup = await loadQuestionLookup(response?.currentOnboardingTemplate);

      const normalized = answers.map((item) => {
        const candidate = item as Record<string, unknown>;
        const questionId = candidate.question_id ?? candidate.questionId ?? null;
        const questionFromTemplate = questionLookup.get(getQuestionIdKey(questionId));
        const question = questionFromTemplate || candidate.question || candidate.text || null;
        const answer = candidate.answer ?? candidate.value ?? null;

        return {
          question_id: questionId,
          question,
          answer
        };
      });

      const payload = {
        company_id: profile.company_id,
        company_name: profile.company_name,
        exported_at: new Date().toISOString(),
        answers: normalized
      };

      await copyTextToClipboard(JSON.stringify(payload, null, 2));
      alert('Formulario copiado al portapapeles en formato JSON.');
    } catch (error) {
      console.error('Error copiando formulario de onboarding:', error);
      alert('No se pudo copiar el formulario de onboarding.');
    } finally {
      setIsCopyingOnboarding(false);
    }
  };

  const formatAnswerForText = (value: unknown): string => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (Array.isArray(value)) {
      return value
        .map((item) => (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean'
          ? String(item)
          : JSON.stringify(item)))
        .join(', ');
    }
    return JSON.stringify(value);
  };

  const buildOnboardingQuestionAnswerText = async (): Promise<string> => {
    const response = await apiService.getLatestOnboarding({ companyId, accountId });
    const answers = Array.isArray(response?.latestOnboarding?.answers)
      ? response.latestOnboarding.answers
      : [];
    const questionLookup = await loadQuestionLookup(response?.currentOnboardingTemplate);

    const lines = answers.map((item, index) => {
      const candidate = item as Record<string, unknown>;
      const questionId = candidate.question_id ?? candidate.questionId ?? null;
      const question = String(
        questionLookup.get(getQuestionIdKey(questionId))
        ?? candidate.question
        ?? candidate.text
        ?? `Pregunta ${index + 1}`
      );
      const answer = formatAnswerForText(candidate.answer ?? candidate.value ?? '');
      return `${index + 1}. ${question}: ${answer}`;
    });

    return lines.length > 0
      ? lines.join('\n')
      : 'No hay respuestas de onboarding disponibles para copiar.';
  };

  const extractPromptText = (payload: unknown): string => {
    if (typeof payload === 'string') return payload;
    if (!payload || typeof payload !== 'object') return '';

    const root = payload as Record<string, unknown>;
    const data = root.data && typeof root.data === 'object'
      ? root.data as Record<string, unknown>
      : root;

    const candidate = data.prompt
      ?? data.text
      ?? data.content
      ?? data.value
      ?? data.prompt_text
      ?? data.promptText;

    return typeof candidate === 'string' ? candidate : '';
  };

  const handleCopyOnboardingText = async () => {
    try {
      setIsCopyingOnboardingText(true);
      const plainText = await buildOnboardingQuestionAnswerText();

      await copyTextToClipboard(plainText);
      alert('Formulario copiado en formato pregunta: respuesta.');
    } catch (error) {
      console.error('Error copiando formulario de onboarding (texto):', error);
      alert('No se pudo copiar el formulario en formato texto.');
    } finally {
      setIsCopyingOnboardingText(false);
    }
  };

  const handleCopyPromptAndOnboarding = async () => {
    try {
      setIsCopyingPromptAndOnboarding(true);
      const [promptResponse, onboardingText] = await Promise.all([
        apiService.getPromptByKey('market_research_prompt'),
        buildOnboardingQuestionAnswerText()
      ]);

      const promptText = extractPromptText(promptResponse).trim() || 'Prompt no disponible.';
      const mergedText = [
        'PROMPT',
        promptText,
        '',
        'FORMULARIO (PREGUNTA: RESPUESTA)',
        onboardingText,
      ].join('\n');

      await copyTextToClipboard(mergedText);
      alert('Prompt + formulario copiado al portapapeles.');
    } catch (error) {
      console.error('Error copiando prompt + formulario:', error);
      alert('No se pudo copiar el prompt junto al formulario.');
    } finally {
      setIsCopyingPromptAndOnboarding(false);
    }
  };
  const getReportStatusBadgeStyle = (status?: string): string => {
    const normalized = (status || '').trim().toLowerCase();

    if (normalized.includes('aprob')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (normalized.includes('rechaz')) return 'bg-rose-50 text-rose-700 border-rose-200';
    if (normalized.includes('revisión') || normalized.includes('revision')) return 'bg-blue-50 text-blue-700 border-blue-200';
    if (normalized.includes('enviado')) return 'bg-amber-50 text-amber-700 border-amber-200';
    if (normalized.includes('borrador')) return 'bg-slate-100 text-slate-600 border-slate-200';

    return 'bg-violet-50 text-violet-700 border-violet-200';
  };

  const isProtectedApiUrl = (url: string) => {
    const normalized = (url || '').trim();
    if (!normalized) return false;

    if (normalized.startsWith('/files/')) return true;
    if (normalized.startsWith('/api/files/')) return true;
    if (normalized.startsWith(`${API_URL}/files/`)) return true;

    try {
      const resolved = new URL(normalized, window.location.origin);
      const apiBase = new URL(API_URL, window.location.origin);
      if (resolved.origin !== apiBase.origin) return false;
      return resolved.pathname.startsWith('/api/files/') || resolved.pathname.startsWith('/files/');
    } catch {
      return false;
    }
  };

  const resolveDocumentUrl = (url: string) => {
    const normalized = (url || '').trim();
    if (!normalized) return normalized;

    if (/^https?:\/\//i.test(normalized)) return normalized;
    if (normalized.startsWith('/files/')) return `${API_URL}${normalized}`;
    if (normalized.startsWith('/api/')) return normalized;
    if (normalized.startsWith('/')) return normalized;

    return normalized;
  };

  const openProtectedUrlInNewTab = async (url: string) => {
    const token = localStorage.getItem('accessToken');
    const headers = new Headers();

    console.log('[report-debug] opening protected report url', {
      url,
      profileCompanyId: profile.company_id,
      accountId,
      hasAccessToken: Boolean(token && token !== 'undefined' && token !== 'null')
    });

    if (token && token !== 'undefined' && token !== 'null') {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch(url, { method: 'GET', headers });

    console.log('[report-debug] protected report fetch response', {
      url,
      status: response.status,
      ok: response.ok
    });

    if (response.status === 401) {
      const unauthorizedBody = await response.text();
      console.warn('[report-debug] protected report unauthorized response body', {
        url,
        body: unauthorizedBody
      });
      throw new Error('No tienes permisos para abrir este reporte con tu cuenta.');
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || 'No se pudo abrir el documento.');
    }

    const blob = await response.blob();
    console.log('[report-debug] protected report fetch succeeded', {
      url,
      blobType: blob.type,
      blobSize: blob.size
    });
    const blobUrl = window.URL.createObjectURL(blob);
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
    window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60_000);
  };

  const logMembershipDebugContext = async () => {
    try {
      const companiesResponse = await apiService.getAccountCompanies();
      const companies = Array.isArray(companiesResponse)
        ? companiesResponse
        : (Array.isArray((companiesResponse as { data?: unknown[] })?.data)
          ? (companiesResponse as { data: unknown[] }).data
          : []);

      const companyIds = companies
        .map((item) => {
          if (!item || typeof item !== 'object') return '';
          const record = item as Record<string, unknown>;
          return String(record.company_id ?? record.companyId ?? '').trim();
        })
        .filter((id) => id.length > 0);

      console.log('[report-debug] membership snapshot for current account', {
        profileCompanyId: profile.company_id,
        accountId,
        totalCompanies: companyIds.length,
        membershipCompanyIds: companyIds,
        hasProfileCompanyMembership: companyIds.includes(profile.company_id)
      });
    } catch (error) {
      console.error('[report-debug] failed to load account membership snapshot', error);
    }
  };

  const handleOpenAsesoriaDocument = async (url: string) => {
    try {
      const resolvedUrl = resolveDocumentUrl(url);
      const isProtected = isProtectedApiUrl(resolvedUrl);
      console.log('[report-debug] report open requested', {
        originalUrl: url,
        resolvedUrl,
        isProtected,
        profileCompanyId: profile.company_id,
        accountId
      });
      void logMembershipDebugContext();

      if (isProtected) {
        await openProtectedUrlInNewTab(resolvedUrl);
        return;
      }

      window.open(resolvedUrl, '_blank', 'noopener,noreferrer');
    } catch (error) {
      console.error('Error abriendo documento de asesoria:', error);
      alert(error instanceof Error ? error.message : 'No se pudo abrir el documento.');
    }
  };

  const getStatusBadgeStyle = (status: ConvocatoriaParticipante['status']): string => {
    switch (status) {
      case 'activa':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'proxima':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'cerrada':
        return 'bg-rose-50 text-rose-700 border-rose-200';
    }
  };

  const getApplicationStatusBadgeStyle = (status: ConvocatoriaParticipante['applicationStatus']): string => {
    switch (status) {
      case 'approved':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'denied':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'pending':
        return 'bg-amber-50 text-amber-700 border-amber-200';
    }
  };

  const getApplicationStatusLabel = (status: ConvocatoriaParticipante['applicationStatus']): string => {
    switch (status) {
      case 'approved':
        return 'Postulación aprobada';
      case 'denied':
        return 'Postulación rechazada';
      case 'pending':
        return 'Postulación pendiente';
    }
  };

  const getStatusLabel = (status: ConvocatoriaParticipante['status']): string => {
    switch (status) {
      case 'activa':
        return 'Activa';
      case 'proxima':
        return 'Próxima';
      case 'cerrada':
        return 'Cerrada';
    }
  };

  const formatDateToLocal = (dateString: string): string => {
    if (!dateString) return '';
    const [year, month, day] = dateString.split('-');
    return `${day}-${month}-${year}`;
  };

  const activeConvocatoriasCount = convocatorias.filter(c => c.status === 'activa').length;
  const closedConvocatoriasCount = convocatorias.filter(c => c.status === 'cerrada').length;


  return (
    <div className="tab-content">
      {/* --- NAVEGACIÓN DE TABS --- */}
      <div className="mb-8 space-y-4">
        {/* Disclaimer for sensitive tabs */}
        {isEditing && (activeTab === 'asesorias' || activeTab === 'documentos' || activeTab === 'dashboard' || activeTab === 'onboarding') && (
          <div className="bg-red-50/60 border border-red-200/60 rounded-xl px-4 py-2.5 backdrop-blur-sm">
            <div className="flex items-start gap-3">
              <svg className="w-4 h-4 text-red-500 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <p className="text-xs font-semibold text-red-700">
                Esta información es privada y confidencial. No será compartida con terceros sin tu consentimiento explícito.
              </p>
            </div>
          </div>
        )}

        {isEditing && (activeTab === 'onepager' || activeTab === 'info' || activeTab === 'convocatorias') && (
          <div className="bg-sky-50/70 border border-sky-200/80 rounded-xl px-4 py-2.5 backdrop-blur-sm">
            <div className="flex items-start gap-3">
              <svg className="w-4 h-4 text-sky-500 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-xs font-semibold text-sky-800">
                Esta sección es pública dentro de la plataforma. La información aquí podrá ser vista por otros usuarios.
              </p>
            </div>
          </div>
        )}

        <div className="flex gap-2 bg-white p-1.5 rounded-xl w-fit border border-slate-200 shadow-sm overflow-x-auto custom-scrollbar">
          <button
            onClick={() => onTabChange('asesorias')}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === 'asesorias'
              ? 'bg-slate-800 text-white shadow-md'
              : 'text-slate-600 hover:bg-slate-100'
              }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            Asesorías
          </button>

          <button
            onClick={() => onTabChange('convocatorias')}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === 'convocatorias' ? 'bg-slate-800 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'
              }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            Convocatorias
            {activeConvocatoriasCount > 0 && (
              <span className="ml-1 px-2 py-0.5 bg-emerald-500 text-white text-xs rounded-full">
                {activeConvocatoriasCount}
              </span>
            )}
          </button>

          <button
            onClick={() => onTabChange('info')}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === 'info'
              ? 'bg-slate-800 text-white shadow-md'
              : 'text-slate-600 hover:bg-slate-100'
              }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Información General
          </button>

          <button
            onClick={() => onTabChange('onboarding')}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === 'onboarding'
              ? 'bg-slate-800 text-white shadow-md'
              : 'text-slate-600 hover:bg-slate-100'
              }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Onboarding
          </button>

          <button
            onClick={() => onTabChange('onepager')}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === 'onepager'
              ? 'bg-slate-800 text-white shadow-md'
              : 'text-slate-600 hover:bg-slate-100'
              }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a2 2 0 012-2h12a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V5z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 18a4 4 0 018 0" />
            </svg>
            OnePager
          </button>

          <button
            onClick={() => onTabChange('documentos')}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === 'documentos'
              ? 'bg-slate-800 text-white shadow-md'
              : 'text-slate-600 hover:bg-slate-100'
              }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 011.414.586l5.414 5.414a1 1 0 01.586 1.414V19a2 2 0 01-2 2z" />
            </svg>
            Documentos
          </button>

          <button
            onClick={() => onTabChange('dashboard')}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === 'dashboard'
              ? 'bg-slate-800 text-white shadow-md'
              : 'text-slate-600 hover:bg-slate-100'
              }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3v18h18M7 13l3-3 3 2 4-5" />
            </svg>
            Dashboard
          </button>
        </div>
      </div>

      {/* --- CONTENIDO DE LAS TABS --- */}
      {activeTab === 'dashboard' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 shadow-sm text-center flex flex-col items-center justify-center min-h-75">
          <div className="text-5xl mb-4 opacity-50">📊</div>
          <h3 className="text-xl font-bold text-slate-800 mb-2">Dashboard Financiero en Construcción</h3>
          <p className="text-slate-500 max-w-md">
            Por el momento no hay datos suficientes para mostrar métricas y KPIs.
          </p>
        </div>
      )}

      {activeTab === 'documentos' && (
        <CompanyDocuments
          documents={profile.documents || { finanzas: [], legales: [], negocio: [], producto: [] }}
          onUploadDocument={onUploadDocument}
          uploadingFolder={uploadingFolder}
          onDownloadDocument={onDownloadDocument}
          downloadingDocId={downloadingDocId}
          onDeleteDocument={onDeleteDocument}
          deletingDocId={deletingDocId}
        />
      )}

      {activeTab === 'onepager' && (
        <div className="animate-fade-in">
          {onePagerStatus === 'checking' ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 shadow-sm text-center flex flex-col items-center justify-center min-h-100">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#7400b8] mb-4" />
              <p className="text-slate-500 font-medium">Verificando documento...</p>
            </div>
          ) : (
            <OnePagerSection
              onSave={onSaveOnePager}
              initialFileUrl={
                onePagerStatus === 'available'
                  ? `${API_URL}/companies/${companyId}/one-pager?t=${pdfKey}`
                  : '/default-onepager.pdf'
              }
              initialFileName={
                onePagerStatus === 'available'
                  ? `OnePager_${profile.company_name}.pdf`
                  : 'Plantilla_Por_Defecto.pdf'
              }
            />
          )}
        </div>
      )}

      {activeTab === 'asesorias' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm min-h-75 flex flex-col">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <span className="w-1.5 h-6 bg-[#7400b8] rounded-full" />
              Asesorías y Reportes Registrados
            </h2>
            <div className="flex items-center gap-3">
              {showGenerateLatestReportButton && onGenerateLatestReport && (
                <button
                  type="button"
                  onClick={onGenerateLatestReport}
                  disabled={isGeneratingLatestReport}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#5390d9]/30 bg-[#5390d9]/10 px-4 py-2.5 text-sm font-bold text-[#1d4ed8] shadow-sm transition-all hover:bg-[#5390d9]/20"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m14.836 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0A8.003 8.003 0 015.164 15m14.255 0H15" />
                  </svg>
                  {isGeneratingLatestReport ? 'Encolando...' : 'Generar desde Onboarding'}
                </button>
              )}

              {showCreateReportButton && onCreateReport && (
                <button
                  type="button"
                  onClick={onCreateReport}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#7400b8] px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-[#7400b8]/20 transition-all hover:bg-[#6400a0] hover:shadow-lg"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Crear Reporte
                </button>
              )}
            </div>
          </div>

          {profile.asesorias && profile.asesorias.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {profile.asesorias.map((asesoria, index) => {
                const formattedDate = !isNaN(new Date(asesoria.date).getTime())
                  ? new Date(asesoria.date).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
                  : asesoria.date;
                const normalizedAsesoriaUrl = (asesoria.url || '').trim();
                const isInternalReport = /^\/reports\/[^/]+\/review(\?.*)?$/i.test(normalizedAsesoriaUrl);

                return (
                  <div key={index} className="group flex flex-col p-6 border border-slate-200 rounded-2xl hover:border-[#7400b8]/50 hover:shadow-lg transition-all bg-white">
                    <div className="flex items-start gap-4 mb-4">
                      <div className="w-12 h-12 rounded-xl bg-linear-to-br from-[#7400b8]/10 to-[#5390d9]/10 text-[#7400b8] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-800 line-clamp-2 leading-tight mb-1">{asesoria.title}</h3>
                        <p className="text-xs font-semibold text-slate-500 bg-slate-50 inline-block px-2 py-1 rounded-md border border-slate-100">
                          {formattedDate}
                        </p>
                        {asesoria.formId && (
                          <p className={`mt-2 text-[11px] font-bold inline-block px-2 py-1 rounded-md border ${getReportStatusBadgeStyle(asesoria.formStatus)}`}>
                            Estado: {asesoria.formStatus || 'Reporte en Proceso'}
                          </p>
                        )}
                      </div>
                    </div>
                    {isInternalReport ? (
                      <Link
                        to={normalizedAsesoriaUrl}
                        className="mt-auto w-full text-center text-[#7400b8] bg-[#7400b8]/5 hover:bg-[#7400b8] hover:text-white font-bold text-sm px-4 py-2.5 rounded-xl transition-colors flex items-center justify-center gap-2"
                      >
                        Ver Asesoría
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          void handleOpenAsesoriaDocument(normalizedAsesoriaUrl);
                        }}
                        className="mt-auto w-full text-center text-[#7400b8] bg-[#7400b8]/5 hover:bg-[#7400b8] hover:text-white font-bold text-sm px-4 py-2.5 rounded-xl transition-colors flex items-center justify-center gap-2"
                      >
                        Ver Documento Completo
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10">
              <div className="text-6xl mb-4 opacity-50">📊</div>
              <h3 className="text-lg font-bold text-slate-800 mb-2">Aún no hay asesorías registradas</h3>
              <p className="text-slate-500 max-w-md">Aquí aparecerán los reportes y links de las asesorías que tu empresa reciba en el futuro.</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'info' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm pb-10">
            <h3 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
              <span className="w-1.5 h-6 bg-[#7400b8] rounded-full" />
              Información General
            </h3>

            <div className="grid md:grid-cols-2 gap-8">
              <div className="md:col-span-2">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Descripción</h4>
                {isEditing ? (
                  <textarea
                    value={editedDescription}
                    onChange={(e) => onDescriptionChange(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all resize-y min-h-24 text-slate-700"
                    placeholder="Describe a qué se dedica tu empresa..."
                  />
                ) : (
                  <p className="text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                    {profile.description || <span className="italic opacity-60">Esta empresa no ha proporcionado una descripción.</span>}
                  </p>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Servicio Ofrecido</h4>
                {isEditing ? (
                  <textarea
                    value={editedServicioOfrecido}
                    onChange={(e) => onServicioChange(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all resize-y min-h-24 text-slate-700"
                    placeholder="¿Qué servicio ofrece tu empresa?"
                  />
                ) : (
                  <p className="text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100 h-full">
                    {profile.servicioOfrecido || <span className="italic opacity-60">No especificado.</span>}
                  </p>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Motivo de Inversión</h4>
                {isEditing ? (
                  <textarea
                    value={editedMotivoInversion}
                    onChange={(e) => onMotivoChange(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all resize-y min-h-24 text-slate-700"
                    placeholder="¿Por qué deberían invertir en tu empresa?"
                  />
                ) : (
                  <p className="text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100 h-full">
                    {profile.motivoInversion || <span className="italic opacity-60">No especificado.</span>}
                  </p>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Región de Operaciones</h4>
                {isEditing ? (
                  <select
                    value={editedRegionOperaciones}
                    onChange={(e) => {
                      const selectedRegion = e.target.value;
                      onRegionChange(selectedRegion);
                      if (!REGION_COMUNAS_MAP[selectedRegion]?.includes(editedComunaOperaciones)) {
                        onComunaChange('');
                      }
                    }}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-slate-700"
                  >
                    <option value="">Selecciona una región</option>
                    {regionOptions.map((region) => (
                      <option key={region} value={region}>{region}</option>
                    ))}
                  </select>
                ) : (
                  <p className="text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100 h-full">
                    {profile.regionOperaciones || <span className="italic opacity-60">No especificado.</span>}
                  </p>
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Comuna de Operaciones</h4>
                {isEditing ? (
                  <select
                    value={editedComunaOperaciones}
                    onChange={(e) => onComunaChange(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-slate-700"
                    disabled={!editedRegionOperaciones}
                  >
                    <option value="">{editedRegionOperaciones ? 'Selecciona una comuna' : 'Primero selecciona una región'}</option>
                    {availableComunas.map((comuna) => (
                      <option key={comuna} value={comuna}>{comuna}</option>
                    ))}
                  </select>
                ) : (
                  <p className="text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100 h-full">
                    {profile.comunaOperaciones || <span className="italic opacity-60">No especificado.</span>}
                  </p>
                )}
              </div>

              {/* CONTACTO EDITABLE */}
              <div className="md:col-span-2 mt-6 pt-6 border-t border-slate-100">
                <h4 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-[#5390d9]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 00-2-2H5a2 2 0 00-2-2v10a2 2 0 002 2z" />
                  </svg>
                  Información de Contacto Público
                </h4>

                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Correo Electrónico</label>
                    {isEditing ? (
                      <input
                        type="email"
                        value={editedContactEmail}
                        onChange={(e) => onContactEmailChange(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-slate-700 placeholder-slate-400"
                        placeholder="contacto@empresa.com"
                      />
                    ) : (
                      <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                        <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-slate-400">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2-2v10a2 2 0 002 2z" />
                          </svg>
                        </div>
                        <span className="text-slate-700 font-medium">{profile.contactEmail || <span className="italic text-slate-400">No especificado</span>}</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Número de Teléfono / WhatsApp</label>
                    {isEditing ? (
                      <input
                        type="tel"
                        value={editedContactPhone}
                        onChange={(e) => onContactPhoneChange(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-200 focus:ring-2 focus:ring-emerald-500 outline-none transition-all text-slate-700 placeholder-slate-400"
                        placeholder="+56 9 1234 5678"
                      />
                    ) : (
                      <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                        <div className="w-8 h-8 rounded-lg bg-white flex items-center justify-center text-slate-400">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                          </svg>
                        </div>
                        <span className="text-slate-700 font-medium">{profile.contactPhone || <span className="italic text-slate-400">No especificado</span>}</span>
                      </div>
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-3">
                  ℹ️ Esta información será visible públicamente en la pestaña "Información General" para todos los visitantes.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'onboarding' && (
        <div className="relative bg-white rounded-3xl border border-slate-200 p-10 md:p-16 shadow-sm overflow-hidden flex flex-col items-center text-center animate-fade-in">
          {/* Background decorative blobs */}
          <div className="absolute -top-20 -left-20 w-64 h-64 bg-[#7400b8]/5 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-[#5390d9]/10 rounded-full blur-3xl pointer-events-none"></div>

          {/* Icon */}
          <div className="w-24 h-24 bg-linear-to-br from-[#7400b8]/10 to-[#5390d9]/10 rounded-3xl flex items-center justify-center mb-6 relative z-10 shadow-inner">
            <svg className="w-12 h-12 text-[#7400b8]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 011.414.586l5.414 5.414a1 1 0 01.586 1.414V19a2 2 0 01-2 2z" />
            </svg>
          </div>

          {/* Text content */}
          <h3 className="text-3xl font-black text-slate-800 mb-4 relative z-10">
            Formulario de Onboarding
          </h3>
          <p className="text-slate-500 leading-relaxed mb-8 max-w-2xl relative z-10 text-lg">
            Para mantener la información de tu empresa actualizada y acceder a las mejores oportunidades, revisa periódicamente tu formulario.
            Aquí podrás gestionar y editar todas tus respuestas detalladas.
          </p>

          {showCopyOnboardingButton && (
            <div className="mb-6 relative z-10 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  void handleCopyOnboardingJson();
                }}
                disabled={isCopyingOnboarding}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-sm hover:bg-slate-50 transition-colors disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isCopyingOnboarding ? 'Copiando...' : 'Copiar Formulario (JSON)'}
              </button>

              <button
                type="button"
                onClick={() => {
                  void handleCopyOnboardingText();
                }}
                disabled={isCopyingOnboardingText}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-sm hover:bg-slate-50 transition-colors disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isCopyingOnboardingText ? 'Copiando...' : 'Copiar Pregunta: Respuesta'}
              </button>

              <button
                type="button"
                onClick={() => {
                  void handleCopyPromptAndOnboarding();
                }}
                disabled={isCopyingPromptAndOnboarding}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-sm hover:bg-slate-50 transition-colors disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isCopyingPromptAndOnboarding ? 'Copiando...' : 'Prompt + Formulario'}
              </button>
            </div>
          )}

          {/* Benefits/Badges */}
          <div className="flex flex-wrap justify-center gap-3 mb-10 relative z-10">
            <span className="flex items-center gap-1.5 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-xl text-sm font-bold border border-emerald-100">
              <span className="text-emerald-500">✨</span> Mayor Visibilidad
            </span>
            <span className="flex items-center gap-1.5 px-4 py-2 bg-blue-50 text-blue-700 rounded-xl text-sm font-bold border border-blue-100">
              <span className="text-blue-500">🎯</span> Matches Precisos
            </span>
            <span className="flex items-center gap-1.5 px-4 py-2 bg-purple-50 text-purple-700 rounded-xl text-sm font-bold border border-purple-100">
              <span className="text-purple-500">🚀</span> Más Oportunidades
            </span>
          </div>

          {/* CTA Button */}
          <button
            type="button"
            onClick={() => {
              const params = new URLSearchParams({
                companyId,
                edit: '1'
              });

              if (accountId) {
                params.set('accountId', accountId);
              }

              navigate(`/onboarding?${params.toString()}`);
            }}
            className="relative z-10 inline-flex items-center gap-3 px-8 py-4 rounded-2xl bg-linear-to-r from-[#7400b8] to-[#5390d9] text-white font-bold text-lg hover:shadow-xl hover:shadow-[#7400b8]/30 hover:-translate-y-1 transition-all duration-300"
          >
            Revisar y Actualizar Datos
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </button>
        </div>
      )}

      {activeTab === 'convocatorias' && (
        <div className="space-y-6 animate-fade-in">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
              <div className="w-10 h-10 bg-[#7400b8]/10 text-[#7400b8] rounded-xl flex items-center justify-center mb-3 relative z-10 group-hover:scale-110 transition-transform">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="text-3xl font-black text-slate-800 relative z-10">{convocatorias.length}</p>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Total Convocatorias</p>
              <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-[#7400b8]/5 rounded-full blur-2xl"></div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
              <div className="w-10 h-10 bg-emerald-500/10 text-emerald-500 rounded-xl flex items-center justify-center mb-3 relative z-10 group-hover:scale-110 transition-transform">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="text-3xl font-black text-slate-800 relative z-10">{activeConvocatoriasCount}</p>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Activas</p>
              <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-emerald-500/5 rounded-full blur-2xl"></div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
              <div className="w-10 h-10 bg-amber-500/10 text-amber-500 rounded-xl flex items-center justify-center mb-3 relative z-10 group-hover:scale-110 transition-transform">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="text-3xl font-black text-slate-800 relative z-10">{closedConvocatoriasCount}</p>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 relative z-10">Cerradas</p>
              <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-amber-500/5 rounded-full blur-2xl"></div>
            </div>
          </div>

          {/* Error Message */}
          {convocatoriasError && (
            <div className="rounded-xl px-4 py-3 text-sm border bg-amber-50 text-amber-700 border-amber-200 flex items-center gap-2">
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              {convocatoriasError}
              <button
                onClick={() => {
                  void onRetryLoadConvocatorias();
                }}
                className="ml-auto text-amber-700 font-semibold hover:underline"
              >
                Reintentar
              </button>
            </div>
          )}

          {/* Convocatorias List (Table format) */}
          {isLoadingConvocatorias ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 shadow-sm text-center">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#7400b8] mb-4 mx-auto" />
              <p className="text-slate-500 font-medium">Cargando convocatorias...</p>
            </div>
          ) : convocatorias.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 shadow-sm">
              <div className="flex flex-col items-center justify-center text-center">
                <div className="text-5xl mb-4 opacity-50">📋</div>
                <h3 className="text-lg font-bold text-slate-800 mb-2">
                  No hay convocatorias asociadas
                </h3>
                <p className="text-slate-500 max-w-md mx-auto">
                  Tu empresa aún no ha participado en ninguna convocatoria.
                  Cuando lo hagas, aparecerán aquí.
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto min-h-75">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-400 font-bold uppercase text-[10px] tracking-widest border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-5 w-[40%]">Nombre y Descripción</th>
                      <th className="px-6 py-5">Patrocinador</th>
                      <th className="px-6 py-5">Postulación</th>
                      <th className="px-6 py-5">Convocatoria</th>
                      <th className="px-6 py-5 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                    {convocatorias.map((convocatoria, index) => (
                      <tr
                        key={convocatoria.id}
                        className="hover:bg-slate-50/80 transition-colors group opacity-0 animate-[fade-in_0.4s_ease-out_forwards]"
                        style={{ animationDelay: `${(index % 10) * 50}ms` }}
                      >
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1">
                            <h3 className="font-bold text-slate-800 text-base group-hover:text-[#7400b8] transition-colors line-clamp-1">
                              {convocatoria.name}
                            </h3>
                            <p className="text-xs text-slate-500 line-clamp-2 max-w-md" title={convocatoria.description}>
                              {convocatoria.description}
                            </p>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <span className="inline-flex px-2.5 py-1 rounded-lg border text-xs font-bold bg-[#7400b8]/5 text-[#7400b8] border-[#7400b8]/20">
                            {convocatoria.sponsor}
                          </span>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex flex-col gap-1.5 items-start">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${getApplicationStatusBadgeStyle(convocatoria.applicationStatus)}`}>
                              {getApplicationStatusLabel(convocatoria.applicationStatus)}
                            </span>
                            {convocatoria.submittedAt ? (
                              <span className="text-[11px] font-medium text-slate-500">
                                Postulada el {formatDateToLocal(convocatoria.submittedAt)}
                              </span>
                            ) : (
                              <span className="text-[11px] font-medium text-slate-400">
                                Sin fecha de postulación
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex flex-col gap-1.5 items-start">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${getStatusBadgeStyle(convocatoria.status)}`}>
                              {getStatusLabel(convocatoria.status)}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">
                              {formatDateToLocal(convocatoria.startDate)} al {formatDateToLocal(convocatoria.endDate)}
                            </span>
                          </div>
                        </td>

                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => navigate(`/convocatorias?selected=${encodeURIComponent(convocatoria.id)}`)}
                            className="inline-flex items-center gap-1.5 bg-[#7400b8]/5 hover:bg-[#7400b8] text-[#7400b8] hover:text-white px-4 py-2 rounded-xl text-sm font-bold transition-all border border-[#7400b8]/20 hover:border-[#7400b8]"
                            title="Ver detalles de la convocatoria"
                          >
                            Ver detalles
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
      <style>{`
          @keyframes fade-in {
              from { opacity: 0; transform: translateY(15px); }
              to { opacity: 1; transform: translateY(0); }
          }
          
          .custom-scrollbar::-webkit-scrollbar {
              height: 6px;
              width: 6px;
          }
          .custom-scrollbar::-webkit-scrollbar-track {
              background: transparent;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb {
              background-color: #cbd5e1;
              border-radius: 20px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover {
              background-color: #94a3b8;
          }
      `}</style>
    </div>
  );
};

// Mapa necesario para la validación de comunas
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