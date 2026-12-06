import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { apiService, API_URL } from '../../services/api';
import type { CreateConvocationDTO, Convocation, UpdateConvocationDTO } from '../../services/api';
import type { SharedApiCompany } from '../../assets/pages/AdminPage';
import { useNavigate } from 'react-router-dom';

interface Props {
    companies: SharedApiCompany[];
    convocations: Convocation[]; // Recibe los datos centralizados
    isLoading: boolean;
    refreshConvocations: () => Promise<void>; // Para refrescar datos al guardar
}

type BasesInputType = 'url' | 'pdf';
type SortOption = 'newest' | 'oldest' | 'az' | 'za';
type StatusOption = 'active' | 'upcoming' | 'closed' | 'indefinite';
type VisibilityFilter = 'all' | 'active' | 'hidden';

interface ConvocationFormState {
    convocationName: string;
    description: string;
    basisUrl: string;
    startDate: string;
    endDate: string;
    participantsLimit: number | '';
}

interface FormTemplateOption {
    id: string;
    name: string;
}

const getCompanyId = (company: SharedApiCompany): string => {
    const normalized = company as SharedApiCompany & { companyId?: string };
    return String(normalized.company_id ?? normalized.companyId ?? '').trim();
};

const getConvocationOwnerCompanyIds = (convocation: Convocation): string[] => {
    type CompanyLike = {
        id?: string | number;
        companyId?: string | number;
        company_id?: string | number;
        ownerCompanyId?: string | number;
        owner_company_id?: string | number;
        company?: CompanyLike;
        ownerCompany?: CompanyLike;
        sponsorCompany?: CompanyLike;
        sponsor?: CompanyLike;
    };

    type ConvocationWithOwners = Convocation & {
        owner_company_id?: string | number | Array<string | number | CompanyLike>;
        ownerCompanyId?: string | number | Array<string | number | CompanyLike>;
        owner_company_ids?: Array<string | number | CompanyLike>;
        ownerCompanyIds?: Array<string | number | CompanyLike>;
        owners?: CompanyLike[];
        ownerCompanies?: CompanyLike[];
        sponsorCompanies?: CompanyLike[];
        sponsors?: CompanyLike[];
    };

    const normalized = convocation as ConvocationWithOwners;

    const toId = (value: unknown): string => {
        if (typeof value === 'string' || typeof value === 'number') {
            return String(value).trim();
        }

        if (value && typeof value === 'object') {
            const companyLike = value as CompanyLike;

            const nestedCandidate = companyLike.company
                ?? companyLike.ownerCompany
                ?? companyLike.sponsorCompany
                ?? companyLike.sponsor;

            if (nestedCandidate && nestedCandidate !== value) {
                const nestedId = toId(nestedCandidate);
                if (nestedId) return nestedId;
            }

            return String(
                companyLike.ownerCompanyId
                ?? companyLike.owner_company_id
                ?? companyLike.companyId
                ?? companyLike.company_id
                ?? companyLike.id
                ?? ''
            ).trim();
        }

        return '';
    };

    const fromSingleOrArray = (value: unknown): string[] => {
        if (Array.isArray(value)) {
            return value.map(toId).filter(Boolean);
        }

        if (typeof value === 'string' && value.includes(',')) {
            return value.split(',').map((id) => id.trim()).filter(Boolean);
        }

        const id = toId(value);
        return id ? [id] : [];
    };

    const resolved = [
        ...fromSingleOrArray(normalized.ownerCompanyId),
        ...fromSingleOrArray(normalized.owner_company_id),
        ...fromSingleOrArray(normalized.ownerCompanyIds),
        ...fromSingleOrArray(normalized.owner_company_ids),
        ...fromSingleOrArray(normalized.owners),
        ...fromSingleOrArray(normalized.ownerCompanies),
        ...fromSingleOrArray(normalized.sponsors),
        ...fromSingleOrArray(normalized.sponsorCompanies)
    ];

    return Array.from(new Set(resolved));
};

const normalizeCompanyName = (value: string): string =>
    value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

const getConvocationSponsorNames = (convocation: Convocation): string[] => {
    type CompanyLike = {
        company_name?: string;
        companyName?: string;
        name?: string;
        company?: CompanyLike;
        ownerCompany?: CompanyLike;
        sponsorCompany?: CompanyLike;
        sponsor?: CompanyLike;
    };

    const normalized = convocation as Convocation & {
        sponsor?: unknown;
        ownerCompanyName?: unknown;
        owner_company_name?: unknown;
        sponsors?: unknown;
        sponsorCompanies?: unknown;
        owners?: unknown;
        ownerCompanies?: unknown;
    };

    const toNames = (value: unknown): string[] => {
        if (typeof value === 'string') {
            return value
                .split(/[,|•]/)
                .map((name) => name.trim())
                .filter(Boolean);
        }

        if (Array.isArray(value)) {
            return value.flatMap(toNames);
        }

        if (value && typeof value === 'object') {
            const companyLike = value as CompanyLike;

            const nestedCandidate = companyLike.company
                ?? companyLike.ownerCompany
                ?? companyLike.sponsorCompany
                ?? companyLike.sponsor;

            if (nestedCandidate && nestedCandidate !== value) {
                const nestedNames = toNames(nestedCandidate);
                if (nestedNames.length > 0) return nestedNames;
            }

            const name = String(
                companyLike.company_name
                ?? companyLike.companyName
                ?? companyLike.name
                ?? ''
            ).trim();
            return name ? [name] : [];
        }

        return [];
    };

    const names = [
        ...toNames(normalized.sponsor),
        ...toNames(normalized.ownerCompanyName),
        ...toNames(normalized.owner_company_name),
        ...toNames(normalized.sponsors),
        ...toNames(normalized.sponsorCompanies),
        ...toNames(normalized.owners),
        ...toNames(normalized.ownerCompanies)
    ];

    return Array.from(new Set(names));
};

const resolveSponsorIdsByName = (convocation: Convocation, companies: SharedApiCompany[]): string[] => {
    const sponsorNames = getConvocationSponsorNames(convocation).map(normalizeCompanyName);
    if (sponsorNames.length === 0) return [];

    const matchedIds = companies
        .map((company) => ({
            id: getCompanyId(company),
            normalizedName: normalizeCompanyName(String(company.company_name ?? ''))
        }))
        .filter((entry) => entry.id && sponsorNames.includes(entry.normalizedName))
        .map((entry) => entry.id);

    return Array.from(new Set(matchedIds));
};

const resolveConvocationSponsorIds = (convocation: Convocation, sponsors: SharedApiCompany[]): string[] => {
    const validSponsorIds = new Set(
        sponsors
            .map((company) => getCompanyId(company))
            .filter(Boolean)
    );

    const rawOwnerIds = getConvocationOwnerCompanyIds(convocation);
    const directIds = rawOwnerIds.filter((id) => validSponsorIds.has(id));

    const unresolvedTokens = rawOwnerIds.filter((id) => !validSponsorIds.has(id));
    const unresolvedFromIdsAsNames = unresolvedTokens.length > 0
        ? resolveSponsorIdsByName(
            {
                ...convocation,
                sponsor: unresolvedTokens
            } as Convocation,
            sponsors
        )
        : [];

    const fallbackIds = resolveSponsorIdsByName(convocation, sponsors);

    return Array.from(new Set([...directIds, ...unresolvedFromIdsAsNames, ...fallbackIds]));
};

// Helper para calcular el estado en base a las fechas
const getConvocationStatus = (startDate?: string, endDate?: string): 'En curso' | 'Próxima' | 'Cerrada' | 'Indefinida' => {
    if (!startDate || !endDate) return 'Indefinida';
    const today = new Date().toISOString().split('T')[0];
    const start = startDate.split('T')[0];
    const end = endDate.split('T')[0];

    if (today < start) return 'Próxima';
    if (today > end) return 'Cerrada';
    return 'En curso';
};

const isConvocationHidden = (convocation: Convocation): boolean => {
    const normalized = convocation as Convocation & {
        hidden?: boolean;
        isHidden?: boolean;
        is_hidden?: boolean;
        is_active?: boolean;
        isActive?: boolean;
        visible?: boolean;
        isVisible?: boolean;
    };

    if (typeof normalized.hidden === 'boolean') return normalized.hidden;
    if (typeof normalized.isHidden === 'boolean') return normalized.isHidden;
    if (typeof normalized.is_hidden === 'boolean') return normalized.is_hidden;
    if (typeof normalized.is_active === 'boolean') return !normalized.is_active;
    if (typeof normalized.isActive === 'boolean') return !normalized.isActive;
    if (typeof normalized.visible === 'boolean') return !normalized.visible;
    if (typeof normalized.isVisible === 'boolean') return !normalized.isVisible;

    return false;
};

export const AdminConvocations = ({ companies, convocations, isLoading, refreshConvocations }: Props) => {
    const navigate = useNavigate();
    const filterPanelRef = useRef<HTMLDivElement>(null); // Ref para el panel de filtros

    const sponsors = useMemo(() =>
        companies.filter(c => c.company_type === 'Patrocinador' || c.company_type === 'Sponsor'),
        [companies]);

    // Estados de Búsqueda y Ordenamiento
    const [searchTerm, setSearchTerm] = useState('');
    const [sortOrder, setSortOrder] = useState<SortOption>('newest');
    const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>('all');

    // Estados del Panel de Filtros Múltiples
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [selectedSponsors, setSelectedSponsors] = useState<string[]>([]);
    const [selectedStatuses, setSelectedStatuses] = useState<StatusOption[]>([]);

    // Estados del Modal
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isClosingModal, setIsClosingModal] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const [editingCall, setEditingCall] = useState<Convocation | null>(null);
    const [selectedSponsorIds, setSelectedSponsorIds] = useState<string[]>([]);
    const [sponsorSearchTerm, setSponsorSearchTerm] = useState('');
    const [selectedFormTemplateId, setSelectedFormTemplateId] = useState('');
    const [formTemplates, setFormTemplates] = useState<FormTemplateOption[]>([]);
    const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);
    const [linkedTemplateByConvocation, setLinkedTemplateByConvocation] = useState<Record<string, string>>({});
    const [basesInputType, setBasesInputType] = useState<BasesInputType>('url');
    const [basisFile, setBasisFile] = useState<File | null>(null);

    const defaultFormData: ConvocationFormState = {
        convocationName: '', description: '', basisUrl: '', startDate: '', endDate: '', participantsLimit: ''
    };
    const [formData, setFormData] = useState<ConvocationFormState>(defaultFormData);

    // Cierra el panel de filtros si se hace clic fuera de él
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (filterPanelRef.current && !filterPanelRef.current.contains(event.target as Node)) {
                setIsFilterOpen(false);
            }
        }
        if (isFilterOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isFilterOpen]);


    // --- PROCESAMIENTO Y FILTRADO DE DATOS (TABLA) ---
    const processedConvocations = useMemo(() => {
        let filtered = convocations.filter(c => {
            const searchLower = searchTerm.toLowerCase();
            const nameMatch = (c.convocationName || '').toLowerCase().includes(searchLower);
            const descMatch = (c.description || '').toLowerCase().includes(searchLower);
            return nameMatch || descMatch;
        });

        if (visibilityFilter === 'active') {
            filtered = filtered.filter((c) => !isConvocationHidden(c));
        } else if (visibilityFilter === 'hidden') {
            filtered = filtered.filter((c) => isConvocationHidden(c));
        }

        // Filtro Múltiple por Patrocinadores
        if (selectedSponsors.length > 0) {
            filtered = filtered.filter(c => {
                const assignedIds = resolveConvocationSponsorIds(c, sponsors);
                return assignedIds.some(id => selectedSponsors.includes(id));
            });
        }

        // Filtro Múltiple por Estados (Fechas)
        if (selectedStatuses.length > 0) {
            filtered = filtered.filter(c => {
                const status = getConvocationStatus(c.startDate, c.endDate);
                let statusKey: StatusOption = 'indefinite';
                if (status === 'En curso') statusKey = 'active';
                else if (status === 'Próxima') statusKey = 'upcoming';
                else if (status === 'Cerrada') statusKey = 'closed';

                return selectedStatuses.includes(statusKey);
            });
        }

        // Ordenamiento
        filtered.sort((a, b) => {
            if (sortOrder === 'az') {
                return (a.convocationName || '').localeCompare(b.convocationName || '');
            }
            if (sortOrder === 'za') {
                return (b.convocationName || '').localeCompare(a.convocationName || '');
            }

            const dateA = new Date(a.startDate || 0).getTime();
            const dateB = new Date(b.startDate || 0).getTime();

            if (sortOrder === 'newest') return dateB - dateA;
            if (sortOrder === 'oldest') return dateA - dateB;

            return 0;
        });

        return filtered;
    }, [convocations, searchTerm, selectedSponsors, selectedStatuses, sortOrder, sponsors, visibilityFilter]);


    // --- FUNCIONES DE FILTROS ---
    const toggleSponsorFilter = (id: string) => {
        setSelectedSponsors(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
    };

    const toggleStatusFilter = (status: StatusOption) => {
        setSelectedStatuses(prev => prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status]);
    };

    const clearFilters = () => {
        setSelectedSponsors([]);
        setSelectedStatuses([]);
        setVisibilityFilter('all');
        setSearchTerm('');
        setIsFilterOpen(false); // Cerrar panel al limpiar
    };

    const handleHideShowConvocation = async (convocation: Convocation) => {
        const hidden = isConvocationHidden(convocation);
        try {
            if (hidden) {
                await apiService.showConvocation(convocation.convocationId);
            } else {
                await apiService.hideConvocation(convocation.convocationId);
            }
            await refreshConvocations();
        } catch (error) {
            console.error('Error al cambiar visibilidad de la convocatoria:', error);
            alert('No se pudo actualizar la visibilidad de la convocatoria.');
        }
    };

    const handleDeleteConvocationPermanent = async (convocation: Convocation) => {
        const confirmed = window.confirm(`¿Eliminar permanentemente la convocatoria "${convocation.convocationName}"? Esta acción no se puede deshacer.`);
        if (!confirmed) return;

        try {
            await apiService.deleteConvocationPermanent(convocation.convocationId);
            await refreshConvocations();
        } catch (error) {
            console.error('Error al eliminar permanentemente la convocatoria:', error);
            alert('No se pudo eliminar la convocatoria.');
        }
    };

    const activeFilterCount = selectedSponsors.length + selectedStatuses.length + (visibilityFilter === 'all' ? 0 : 1);

    const filteredAndSortedModalSponsors = useMemo(() => {
        const normalizedQuery = sponsorSearchTerm.trim().toLowerCase();

        const filtered = sponsors.filter((company) => {
            if (!normalizedQuery) return true;

            const companyName = String(company.company_name ?? '').toLowerCase();
            const companyId = getCompanyId(company).toLowerCase();
            return companyName.includes(normalizedQuery) || companyId.includes(normalizedQuery);
        });

        return [...filtered].sort((a, b) => {
            const aSelected = selectedSponsorIds.includes(getCompanyId(a));
            const bSelected = selectedSponsorIds.includes(getCompanyId(b));

            if (aSelected !== bSelected) return aSelected ? -1 : 1;

            return String(a.company_name ?? '').localeCompare(String(b.company_name ?? ''), 'es', {
                sensitivity: 'base'
            });
        });
    }, [sponsors, selectedSponsorIds, sponsorSearchTerm]);

    // --- FUNCIONES DE FORMULARIOS Y TEMPLATES (Sin cambios) ---
    const normalizeTemplates = (response: unknown): FormTemplateOption[] => {
        const raw = response as {
            data?: { data?: unknown[] } | unknown[];
            items?: unknown[];
        };

        const templateList = Array.isArray(raw?.data)
            ? raw.data
            : Array.isArray(raw?.data?.data)
                ? raw.data.data
                : Array.isArray(raw?.items)
                    ? raw.items
                    : [];

        return templateList
            .map((item) => {
                const template = item as Record<string, unknown>;
                const id = String(template.id ?? template.form_template_id ?? '');
                const name = String(template.name ?? template.title ?? `Plantilla ${id}`);
                return { id, name };
            })
            .filter((item) => item.id !== '');
    };

    const getFormTemplateIdFromResponse = (response: unknown): string => {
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
    };

    const getConvocationIdFromResponse = (response: unknown): string => {
        const visited = new Set<object>();

        const search = (value: unknown): string => {
            if (!value || typeof value !== 'object') {
                return '';
            }

            if (visited.has(value as object)) {
                return '';
            }

            visited.add(value as object);

            const record = value as Record<string, unknown>;

            for (const key of ['convocationId', 'convocation_id', 'id']) {
                const candidate = record[key];
                if (typeof candidate === 'string' || typeof candidate === 'number') {
                    const normalized = String(candidate).trim();
                    if (normalized) return normalized;
                }
            }

            for (const nestedValue of Object.values(record)) {
                if (Array.isArray(nestedValue)) {
                    for (const item of nestedValue) {
                        const found = search(item);
                        if (found) return found;
                    }
                    continue;
                }

                if (nestedValue && typeof nestedValue === 'object') {
                    const found = search(nestedValue);
                    if (found) return found;
                }
            }

            return '';
        };

        return search(response);
    };

    const getUploadedFileIdFromResponse = (response: unknown): string => {
        const visited = new Set<object>();

        const search = (value: unknown): string => {
            if (!value || typeof value !== 'object') {
                return '';
            }

            if (visited.has(value as object)) {
                return '';
            }

            visited.add(value as object);

            const record = value as Record<string, unknown>;

            for (const key of ['fileId', 'file_id', 'id']) {
                const candidate = record[key];
                if (typeof candidate === 'string' || typeof candidate === 'number') {
                    const normalized = String(candidate).trim();
                    if (normalized) return normalized;
                }
            }

            for (const nestedValue of Object.values(record)) {
                if (Array.isArray(nestedValue)) {
                    for (const item of nestedValue) {
                        const found = search(item);
                        if (found) return found;
                    }
                    continue;
                }

                if (nestedValue && typeof nestedValue === 'object') {
                    const found = search(nestedValue);
                    if (found) return found;
                }
            }

            return '';
        };

        return search(response);
    };

    const handleOpenBases = async (call: Convocation) => {
        const basisUrl = (call.basisUrl || '').trim();
        if (!basisUrl) return;

        const fileDownloadMatch = basisUrl.match(/\/files\/([^/]+)\/download/i);
        if (fileDownloadMatch?.[1]) {
            const fileIdFromBasisUrl = decodeURIComponent(fileDownloadMatch[1]);
            await apiService.downloadFileById(fileIdFromBasisUrl, `bases-${call.convocationId}.pdf`);
            return;
        }

        window.open(basisUrl, '_blank', 'noopener,noreferrer');
    };

    const loadFormTemplates = useCallback(async () => {
        setIsLoadingTemplates(true);
        try {
            const response = await apiService.getFormTemplates(1, 1000);
            setFormTemplates(normalizeTemplates(response));
        } catch (error) {
            console.error('No se pudieron cargar las plantillas de formulario:', error);
        } finally {
            setIsLoadingTemplates(false);
        }
    }, []);

    useEffect(() => {
        loadFormTemplates();
    }, [loadFormTemplates]);

    useEffect(() => {
        const loadLinkedTemplates = async () => {
            const links: Record<string, string> = {};

            await Promise.all(
                convocations.map(async (convocation) => {
                    try {
                        const response = await apiService.getConvocationApplicationForm(convocation.convocationId);
                        const formTemplateId = getFormTemplateIdFromResponse(response);
                        if (formTemplateId) {
                            links[convocation.convocationId] = formTemplateId;
                        }
                    } catch {
                        // Si no tiene formulario asignado, ignoramos el error.
                    }
                })
            );

            setLinkedTemplateByConvocation(links);
        };

        if (convocations.length > 0) {
            void loadLinkedTemplates();
        } else {
            setLinkedTemplateByConvocation({});
        }
    }, [convocations]);

    const getTemplateName = (templateId: string) => {
        const template = formTemplates.find((item) => item.id === templateId);
        return template?.name ?? `Plantilla ${templateId}`;
    };

    // Funciones del Modal
    const openModal = async (call?: Convocation) => {
        if (call) {
            setEditingCall(call);
            setFormData({
                convocationName: call.convocationName || '',
                description: call.description || '',
                basisUrl: call.basisUrl || '',
                startDate: call.startDate ? call.startDate.split('T')[0] : '',
                endDate: call.endDate ? call.endDate.split('T')[0] : '',
                participantsLimit: call.participantsLimit || ''
            });
            setBasesInputType('url');
            setBasisFile(null);
            setSponsorSearchTerm('');

            setSelectedSponsorIds(resolveConvocationSponsorIds(call, sponsors));

            try {
                const linkedResponse = await apiService.getConvocationApplicationForm(call.convocationId);
                setSelectedFormTemplateId(getFormTemplateIdFromResponse(linkedResponse));
            } catch {
                setSelectedFormTemplateId('');
            }
        } else {
            setEditingCall(null);
            setFormData(defaultFormData);
            setSelectedSponsorIds([]);
            setSponsorSearchTerm('');
            setSelectedFormTemplateId('');
            setBasesInputType('url');
            setBasisFile(null);
        }
        setIsClosingModal(false);
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsClosingModal(true);
        setTimeout(() => { setIsModalOpen(false); setIsClosingModal(false); }, 300);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);

        const selectedOwnerCompanyId = selectedSponsorIds[0] || '';
        let sponsorUpdateSkipped = false;

        if (!editingCall && !selectedOwnerCompanyId) {
            setIsSaving(false);
            alert('Debes seleccionar un patrocinador para crear la convocatoria.');
            return;
        }

        const payload: UpdateConvocationDTO = {
            convocationName: formData.convocationName.trim(),
            description: formData.description.trim(),
        };

        if (formData.startDate) payload.startDate = formData.startDate;
        if (formData.endDate) payload.endDate = formData.endDate;
        if (formData.participantsLimit !== '' && formData.participantsLimit > 0) {
            payload.participantsLimit = formData.participantsLimit;
        }
        if (basesInputType === 'url' && formData.basisUrl.trim() !== '') {
            payload.basisUrl = formData.basisUrl.trim();
        }

        try {
            let targetConvocationId = editingCall?.convocationId || '';

            if (editingCall) {
                const updatePayload = {
                    ...payload,
                    ...(selectedOwnerCompanyId ? { ownerCompanyId: selectedOwnerCompanyId } : {})
                } as UpdateConvocationDTO;

                try {
                    await apiService.updateConvocation(editingCall.convocationId, updatePayload);
                } catch (error) {
                    const message = error instanceof Error ? error.message.toLowerCase() : '';
                    const backendRejectedOwner = message.includes('invalid request body') || message.includes('ownercompanyid');

                    if (selectedOwnerCompanyId && backendRejectedOwner) {
                        sponsorUpdateSkipped = true;
                        await apiService.updateConvocation(editingCall.convocationId, payload);
                    } else {
                        throw error;
                    }
                }
            } else {
                const created = await apiService.createConvocation(payload as CreateConvocationDTO, selectedOwnerCompanyId);
                targetConvocationId = getConvocationIdFromResponse(created);

                if (!targetConvocationId) {
                    console.error('Respuesta createConvocation sin ID reconocible:', created);
                }
            }

            if (basesInputType === 'pdf' && basisFile && targetConvocationId) {
                const uploadResponse = await apiService.uploadFile(basisFile, {
                    convocationId: targetConvocationId,
                    ownerCompanyId: selectedOwnerCompanyId || undefined,
                    convocationFolder: 'basis'
                });

                const fileId = getUploadedFileIdFromResponse(uploadResponse);

                if (!fileId) {
                    throw new Error('Se subió el PDF, pero no se pudo obtener file_id para construir basisUrl.');
                }

                await apiService.updateConvocation(targetConvocationId, {
                    basisUrl: `${API_URL}/files/${fileId}/download`
                });
            }

            if (selectedFormTemplateId && targetConvocationId) {
                await apiService.setConvocationApplicationForm(targetConvocationId, {
                    formTemplateId: selectedFormTemplateId
                });
            }

            if ((selectedFormTemplateId || basisFile) && !targetConvocationId) {
                alert('La convocatoria se guardó, pero no se pudo obtener su ID para completar la vinculación de formulario/archivo.');
            } else if (editingCall && sponsorUpdateSkipped) {
                alert('Convocatoria actualizada. El backend actual no permite cambiar el patrocinador en este endpoint.');
            } else if (editingCall) {
                alert('Convocatoria actualizada. Se aplicaron los vínculos de formulario y bases adjuntas.');
            } else {
                alert('Convocatoria creada y configurada exitosamente.');
            }

            await refreshConvocations();
            closeModal();
        } catch (error) {
            console.error("Error guardando convocatoria:", error);
            alert("Error al guardar. Revisa la consola para más detalles.");
        } finally {
            setIsSaving(false);
        }
    };

    const toggleSponsorSelection = (id: string) => {
        if (!id) return;
        setSelectedSponsorIds(prev => (prev.includes(id) ? [] : [id]));
    };

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center p-12 min-h-100">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#7400b8] mb-4"></div>
                <p className="text-slate-500 font-medium">Cargando Convocatorias...</p>
            </div>
        );
    }

    return (
        <div className="space-y-8 pb-10 transition-all duration-300 ease-in-out">
            {/* ENCABEZADO */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 mb-1">Directorio de Convocatorias</h1>
                    <p className="text-slate-500">Administra y monitorea todas las convocatorias y sus configuraciones.</p>
                </div>
                <button
                    onClick={() => openModal()}
                    className="w-full sm:w-auto bg-[#7400b8] hover:bg-[#9d4edd] text-white px-6 py-3 rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-[#7400b8]/30 transition-all shrink-0 hover:scale-105 active:scale-95"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                    Nueva Convocatoria
                </button>
            </div>

            {/* TABLA Y CONTROLES DE CONVOCATORIAS */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm transition-all duration-300 ease-in-out relative">

                {/* Cabecera de la Tabla: Filtros y Búsqueda */}
                <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4 rounded-t-3xl">
                    <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2 shrink-0">
                        <span className="w-2 h-2 rounded-full bg-[#7400b8]"></span>
                        Listado de Convocatorias
                    </h3>

                    <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto relative">

                        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto order-last sm:order-0">
                            <button
                                type="button"
                                onClick={() => setVisibilityFilter('all')}
                                className={`px-3 py-2 rounded-lg border text-xs font-bold transition-colors ${visibilityFilter === 'all'
                                    ? 'bg-[#7400b8]/10 border-[#7400b8]/30 text-[#7400b8]'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                    }`}
                            >
                                Todas
                            </button>
                            <button
                                type="button"
                                onClick={() => setVisibilityFilter('active')}
                                className={`px-3 py-2 rounded-lg border text-xs font-bold transition-colors ${visibilityFilter === 'active'
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                    }`}
                            >
                                Solo activas
                            </button>
                            <button
                                type="button"
                                onClick={() => setVisibilityFilter('hidden')}
                                className={`px-3 py-2 rounded-lg border text-xs font-bold transition-colors ${visibilityFilter === 'hidden'
                                    ? 'bg-slate-100 border-slate-300 text-slate-700'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                    }`}
                            >
                                Solo ocultas
                            </button>
                        </div>

                        {/* Botón y Panel de Filtros Múltiples */}
                        <div className="w-full sm:w-auto flex-1 sm:flex-none relative" ref={filterPanelRef}>
                            <button
                                onClick={() => setIsFilterOpen(!isFilterOpen)}
                                className={`w-full flex justify-between items-center gap-2 px-4 py-2.5 border rounded-xl text-sm font-semibold transition-all shadow-sm ${activeFilterCount > 0
                                        ? 'bg-[#7400b8]/10 border-[#7400b8]/30 text-[#7400b8]'
                                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                    } hover:shadow-md`}
                                aria-expanded={isFilterOpen}
                            >
                                <div className="flex items-center gap-2">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>
                                    Filtros
                                </div>
                                {activeFilterCount > 0 && (
                                    <span className="bg-[#7400b8] text-white px-2 py-0.5 rounded-md text-[10px] ml-2">
                                        {activeFilterCount}
                                    </span>
                                )}
                            </button>

                            {/* Panel Desplegable de Filtros */}
                            <div
                                className={`absolute right-0 sm:left-0 top-[calc(100%+0.5rem)] w-80 bg-white border border-slate-200 shadow-2xl rounded-2xl z-25 overflow-hidden flex flex-col transition-all duration-300 origin-top ${isFilterOpen ? 'opacity-100 scale-100' : 'opacity-0 scale-95 pointer-events-none'
                                    }`}
                                style={{ maxHeight: '70vh' }}
                            >
                                <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 shrink-0">
                                    <h4 className="font-bold text-slate-800">Filtros Avanzados</h4>
                                    {activeFilterCount > 0 && (
                                        <button onClick={clearFilters} className="text-xs font-bold text-red-500 hover:text-red-700 transition-colors">Limpiar todo</button>
                                    )}
                                </div>

                                <div className="overflow-y-auto p-5 space-y-6 flex-1 custom-scrollbar">
                                    {/* Filtro: Estado */}
                                    <div>
                                        <h5 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Estado de Convocatoria</h5>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                                                <input type="checkbox" checked={selectedStatuses.includes('active')} onChange={() => toggleStatusFilter('active')} className="w-4 h-4 rounded border-slate-300 text-[#7400b8] focus:ring-[#7400b8]" />
                                                Activas (En curso)
                                            </label>
                                            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                                                <input type="checkbox" checked={selectedStatuses.includes('upcoming')} onChange={() => toggleStatusFilter('upcoming')} className="w-4 h-4 rounded border-slate-300 text-[#7400b8] focus:ring-[#7400b8]" />
                                                Próximas
                                            </label>
                                            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                                                <input type="checkbox" checked={selectedStatuses.includes('closed')} onChange={() => toggleStatusFilter('closed')} className="w-4 h-4 rounded border-slate-300 text-[#7400b8] focus:ring-[#7400b8]" />
                                                Cerradas
                                            </label>
                                            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                                                <input type="checkbox" checked={selectedStatuses.includes('indefinite')} onChange={() => toggleStatusFilter('indefinite')} className="w-4 h-4 rounded border-slate-300 text-[#7400b8] focus:ring-[#7400b8]" />
                                                Sin fechas definidas
                                            </label>
                                        </div>
                                    </div>

                                    {/* Filtro: Patrocinadores */}
                                    <div>
                                        <h5 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Patrocinadores</h5>
                                        <div className="space-y-3 max-h-56 overflow-y-auto pr-2 custom-scrollbar">
                                            {sponsors.length > 0 ? sponsors.map(sponsor => {
                                                const spId = getCompanyId(sponsor);
                                                const logoUrl = sponsor.logo_url?.startsWith('/') ? `${API_URL}${sponsor.logo_url}` : sponsor.logo_url;

                                                return (
                                                    <label key={spId} className="flex items-center gap-3 cursor-pointer group">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedSponsors.includes(spId)}
                                                            onChange={() => toggleSponsorFilter(spId)}
                                                            className="w-4 h-4 rounded border-slate-300 text-[#7400b8] focus:ring-[#7400b8] transition-colors"
                                                        />
                                                        <div className="flex items-center gap-2 overflow-hidden flex-1">
                                                            <div className="w-5 h-5 rounded bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                                                                {logoUrl ? <img src={logoUrl} alt="L" className="w-full h-full object-contain bg-white" /> : <span className="text-[8px] font-bold text-slate-500">{sponsor.company_name[0]}</span>}
                                                            </div>
                                                            <span className="text-sm text-slate-700 group-hover:text-slate-900 font-medium truncate transition-colors" title={sponsor.company_name}>{sponsor.company_name}</span>
                                                        </div>
                                                    </label>
                                                )
                                            }) : (
                                                <p className="text-xs text-slate-500 italic">No hay patrocinadores registrados.</p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Dropdown de Ordenamiento */}
                        <div className="relative w-full sm:w-auto flex-1 sm:flex-none">
                            <select
                                value={sortOrder}
                                onChange={(e) => setSortOrder(e.target.value as SortOption)}
                                className="block w-full pl-4 pr-10 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold text-slate-600 bg-white focus:outline-none focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] transition-all shadow-sm appearance-none cursor-pointer hover:shadow-md"
                            >
                                <option value="newest">Fecha: Recientes</option>
                                <option value="oldest">Fecha: Antiguas</option>
                                <option value="az">Alfabético (A - Z)</option>
                                <option value="za">Alfabético (Z - A)</option>
                            </select>
                            <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none text-slate-400">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                            </div>
                        </div>

                        {/* Buscador */}
                        <div className="relative w-full sm:w-64">
                            <svg className="absolute left-4 top-3 w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                            <input
                                type="text"
                                placeholder="Buscar convocatoria..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] bg-white transition-all shadow-sm hover:shadow-md"
                            />
                        </div>
                    </div>
                </div>

                {/* Contenedor de la Tabla */}
                <div className="overflow-x-auto rounded-b-3xl relative z-0 min-h-75">
                    <table className="w-full text-left text-sm relative">
                        <thead className="bg-white text-slate-400 font-bold uppercase text-[10px] tracking-widest border-b border-slate-100 sticky top-0 z-10">
                            <tr>
                                <th className="px-6 py-5 w-[30%]">Nombre y Descripción</th>
                                <th className="px-6 py-5">Patrocinador</th>
                                <th className="px-6 py-5">Estado y Fechas</th>
                                <th className="px-6 py-5">Oculta</th>
                                <th className="px-6 py-5">Configuración</th>
                                <th className="px-6 py-5 text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                            {processedConvocations.map((call, index) => {
                                const assignedIds = resolveConvocationSponsorIds(call, sponsors);
                                const assignedSponsors = sponsors.filter(s => assignedIds.includes(getCompanyId(s)));
                                const status = getConvocationStatus(call.startDate, call.endDate);
                                const hidden = isConvocationHidden(call);

                                const statusColors = {
                                    'En curso': 'bg-emerald-50 text-emerald-700 border-emerald-200',
                                    'Cerrada': 'bg-rose-50 text-rose-700 border-rose-200',
                                    'Próxima': 'bg-blue-50 text-blue-700 border-blue-200',
                                    'Indefinida': 'bg-slate-50 text-slate-600 border-slate-200'
                                };

                                const statusDot = {
                                    'En curso': 'bg-emerald-500',
                                    'Cerrada': 'bg-rose-500',
                                    'Próxima': 'bg-blue-500',
                                    'Indefinida': 'bg-slate-400'
                                };

                                return (
                                    <tr
                                        key={call.convocationId}
                                        className="hover:bg-slate-50/80 transition-colors group opacity-0 animate-[fade-in_0.4s_ease-out_forwards]"
                                        style={{ animationDelay: `${index * 50}ms` }}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-start gap-4">
                                                <div className="w-10 h-10 rounded-xl bg-[#7400b8]/10 text-[#7400b8] flex items-center justify-center shrink-0 shadow-sm shadow-[#7400b8]/10 group-hover:scale-105 transition-transform">
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                                </div>
                                                <div>
                                                    <p className="text-slate-900 font-bold text-base hover:text-[#7400b8] cursor-pointer transition-colors" onClick={() => navigate(`/convocatoria/${call.convocationId}?view=private`)}>
                                                        {call.convocationName}
                                                    </p>
                                                    <p className="text-xs text-slate-500 mt-1 line-clamp-2 max-w-md" title={call.description}>
                                                        {call.description || <span className="italic">Sin descripción detallada.</span>}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="px-6 py-4">
                                            {assignedSponsors.length > 0 ? (
                                                <div className="flex flex-wrap gap-2">
                                                    {assignedSponsors.map(sponsor => {
                                                        const logoUrl = sponsor.logo_url?.startsWith('/') ? `${API_URL}${sponsor.logo_url}` : sponsor.logo_url;
                                                        return (
                                                            <div key={getCompanyId(sponsor) || sponsor.company_name} className="flex items-center gap-1.5 bg-white border border-slate-200 px-2 py-1.5 rounded-lg shadow-xs hover:border-[#5390d9]/50 transition-colors cursor-default" title={sponsor.company_name}>
                                                                <div className="w-5 h-5 rounded-md bg-[#5390d9]/10 flex items-center justify-center overflow-hidden shrink-0 border border-slate-100">
                                                                    {logoUrl ? <img src={logoUrl} alt="L" className="w-full h-full object-contain" /> : <span className="text-[9px] font-bold text-[#5390d9]">{sponsor.company_name[0]}</span>}
                                                                </div>
                                                                <span className="text-xs font-bold text-slate-700 truncate max-w-28">{sponsor.company_name}</span>
                                                            </div>
                                                        )
                                                    })}
                                                </div>
                                            ) : (
                                                <span className="text-xs font-semibold text-slate-400 italic bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">No asignado</span>
                                            )}
                                        </td>

                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex flex-col gap-1.5 items-start">
                                                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${statusColors[status]}`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${statusDot[status]}`}></span>
                                                    {status}
                                                </span>
                                                <span className="text-[11px] font-medium text-slate-500">
                                                    {call.startDate ? new Date(call.startDate).toLocaleDateString('es-CL') : '--'} al {call.endDate ? new Date(call.endDate).toLocaleDateString('es-CL') : '--'}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${hidden
                                                ? 'bg-slate-100 text-slate-600 border-slate-200'
                                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                }`}>
                                                <span className={`w-1.5 h-1.5 rounded-full ${hidden ? 'bg-slate-400' : 'bg-emerald-500'}`}></span>
                                                {hidden ? 'Oculta' : 'Visible'}
                                            </span>
                                        </td>

                                        <td className="px-6 py-4">
                                            <div className="flex flex-col gap-2">
                                                {/* Etiqueta de Cupos */}
                                                <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2 py-1 rounded-md w-fit hover:bg-slate-100 transition-colors">
                                                    <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                                                    <span className="text-[10px] font-bold text-slate-600">
                                                        {call.participantsLimit ? `${call.participantsLimit} cupos` : 'Sin límite'}
                                                    </span>
                                                </div>

                                                {/* Etiqueta de Formulario */}
                                                {linkedTemplateByConvocation[call.convocationId] ? (
                                                    <div className="inline-flex items-center gap-1.5 bg-indigo-50 border border-indigo-100 text-indigo-700 px-2 py-1 rounded-md w-fit max-w-37.5 hover:bg-indigo-100 transition-colors cursor-help" title={getTemplateName(linkedTemplateByConvocation[call.convocationId])}>
                                                        <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>
                                                        <span className="text-[10px] font-bold truncate">
                                                            {getTemplateName(linkedTemplateByConvocation[call.convocationId])}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-100 text-amber-700 px-2 py-1 rounded-md w-fit hover:bg-amber-100 transition-colors">
                                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                                                        <span className="text-[10px] font-bold">Sin formulario</span>
                                                    </div>
                                                )}
                                            </div>
                                        </td>

                                        <td className="px-6 py-4 flex justify-end gap-2 transition-opacity">
                                            {call.basisUrl && (
                                                <button type="button" onClick={() => void handleOpenBases(call)} className="p-2 text-slate-400 hover:text-[#5390d9] hover:bg-[#5390d9]/10 rounded-lg transition-colors border border-transparent hover:border-[#5390d9]/20 hover:scale-110" title="Ver bases">
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                                                </button>
                                            )}
                                            <button
                                                onClick={() => openModal(call)}
                                                className="p-2 text-slate-400 hover:text-[#7400b8] hover:bg-[#7400b8]/10 rounded-lg transition-colors border border-transparent hover:border-[#7400b8]/20 hover:scale-110"
                                                title="Editar Configuración"
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                            </button>
                                            <button
                                                onClick={() => navigate(`/convocatoria/${call.convocationId}?view=private`)}
                                                className="p-2 text-slate-400 hover:text-emerald-500 hover:bg-emerald-50 rounded-lg transition-colors border border-transparent hover:border-emerald-200 hover:scale-110"
                                                title="Panel de Postulantes"
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                                            </button>
                                            <div className="relative group/visibility">
                                                <button
                                                    type="button"
                                                    onClick={() => void handleHideShowConvocation(call)}
                                                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-200 hover:text-slate-700 hover:border-slate-300 transition-colors hover:scale-110"
                                                    title={hidden ? 'Mostrar convocatoria' : 'Ocultar convocatoria'}
                                                    aria-label={hidden ? 'Mostrar convocatoria' : 'Ocultar convocatoria'}
                                                >
                                                    <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={hidden ? 'M13.875 18.825A10.05 10.05 0 0112 19c-5 0-9.27-3.11-11-7 1.02-2.27 2.6-4.2 4.55-5.65M6.1 6.1A9.96 9.96 0 0112 5c5 0 9.27 3.11 11 7-.64 1.42-1.52 2.72-2.57 3.84M15 12a3 3 0 01-3 3m0 0a3 3 0 01-3-3m3 3l6 6M3 3l18 18' : 'M2.062 12.348C3.885 7.2 7.893 4 12 4c4.108 0 8.115 3.2 9.938 8.348a1 1 0 010 .304C20.115 17.8 16.108 21 12 21c-4.107 0-8.115-3.2-9.938-8.348a1 1 0 010-.304z M12 15a3 3 0 100-6 3 3 0 000 6z'} /></svg>
                                                </button>
                                                <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[10px] font-bold text-white shadow-lg opacity-0 transition-opacity group-hover/visibility:opacity-100">
                                                    {hidden ? 'Mostrar convocatoria' : 'Ocultar convocatoria'}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => void handleDeleteConvocationPermanent(call)}
                                                className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-transparent bg-rose-50 text-rose-500 hover:bg-rose-100 hover:text-rose-600 hover:border-rose-200 transition-colors hover:scale-110"
                                                title="Eliminar convocatoria permanentemente"
                                            >
                                                <span className="text-sm font-black leading-none">X</span>
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                            {processedConvocations.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="px-6 py-16 text-center">
                                        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                                            <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                                        </div>
                                        <p className="text-slate-500 font-medium">No se encontraron convocatorias que coincidan con los filtros.</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MODAL DE CREACIÓN / EDICIÓN */}
            {isModalOpen && createPortal(
                <div className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto transition-opacity duration-300 ${isClosingModal ? 'opacity-0' : 'opacity-100'}`} onMouseDown={closeModal}>
                    <div className={`bg-white rounded-3xl p-8 w-full max-w-2xl shadow-2xl relative my-auto max-h-[90vh] overflow-y-auto transition-all duration-300 transform ${isClosingModal ? 'scale-95 translate-y-4' : 'scale-100 translate-y-0'}`} onMouseDown={(e) => e.stopPropagation()}>
                        <button onClick={closeModal} className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 transition-colors bg-slate-100 p-2 rounded-full hover:bg-slate-200">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>

                        <div className="mb-6 flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-[#7400b8]/10 text-[#7400b8] flex items-center justify-center">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                            </div>
                            <div>
                                <h3 className="text-2xl font-bold text-slate-800 leading-tight">{editingCall ? 'Editar Convocatoria' : 'Nueva Convocatoria'}</h3>
                                <p className="text-sm text-slate-500">Configura las fechas, bases y vincula patrocinadores.</p>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">

                            <div className="md:col-span-2">
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Nombre de la Convocatoria</label>
                                <input type="text" required value={formData.convocationName} onChange={(e) => setFormData({ ...formData, convocationName: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 font-bold text-slate-800 transition-all hover:border-[#7400b8]/30" placeholder="Ej. Startup Chile 2025" />
                            </div>

                            <div className="md:col-span-2">
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                                    {editingCall ? 'Patrocinador Vinculado (Opcional)' : 'Patrocinador Vinculado *'}
                                </label>
                                <div className="relative mb-2">
                                    <svg className="absolute left-3 top-3.5 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                                    <input
                                        type="text"
                                        value={sponsorSearchTerm}
                                        onChange={(e) => setSponsorSearchTerm(e.target.value)}
                                        placeholder="Buscar patrocinador..."
                                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8]"
                                    />
                                </div>
                                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 max-h-40 overflow-y-auto flex flex-col gap-2 custom-scrollbar">
                                    {sponsors.length === 0 ? (
                                        <p className="text-xs text-slate-500 italic">No hay patrocinadores registrados en la plataforma.</p>
                                    ) : filteredAndSortedModalSponsors.length === 0 ? (
                                        <p className="text-xs text-slate-500 italic">No se encontraron patrocinadores para esa búsqueda.</p>
                                    ) : (
                                        filteredAndSortedModalSponsors.map(s => {
                                            const logoUrl = s.logo_url?.startsWith('/') ? `${API_URL}${s.logo_url}` : s.logo_url;
                                            const sponsorId = getCompanyId(s);
                                            const isSelected = selectedSponsorIds.includes(sponsorId);

                                            return (
                                                <label key={sponsorId || s.company_name} className={`flex items-center gap-3 cursor-pointer p-2 border shadow-none rounded-lg transition-all ${isSelected ? 'bg-white border-[#7400b8]/30 shadow-sm' : 'border-transparent hover:bg-white hover:border-slate-200 hover:shadow-sm'}`}>
                                                    <input
                                                        type="checkbox"
                                                        checked={isSelected}
                                                        onChange={() => toggleSponsorSelection(sponsorId)}
                                                        disabled={!sponsorId}
                                                        className="w-4 h-4 rounded border-slate-300 text-[#7400b8] focus:ring-[#7400b8] transition-colors"
                                                    />
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-6 h-6 rounded bg-slate-200 flex items-center justify-center overflow-hidden border border-slate-100">
                                                            {logoUrl ? <img src={logoUrl} alt="L" className="w-full h-full object-contain bg-white" /> : <span className="text-[10px] font-bold text-slate-500">{s.company_name[0]}</span>}
                                                        </div>
                                                        <span className="font-bold text-slate-700 text-sm transition-colors">{s.company_name}</span>
                                                    </div>
                                                </label>
                                            )
                                        })
                                    )}
                                </div>
                                <p className="text-[11px] text-slate-500 mt-2">
                                    {editingCall
                                        ? 'Solo se vincula 1 patrocinador por convocatoria en este flujo.'
                                        : 'Obligatorio al crear: el backend requiere ownerCompanyId para SuperAdmin.'}
                                </p>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Fecha de Inicio</label>
                                <input type="date" value={formData.startDate} onChange={(e) => setFormData({ ...formData, startDate: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 text-slate-700 transition-all hover:border-[#7400b8]/30" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Fecha de Fin</label>
                                <input type="date" value={formData.endDate} onChange={(e) => setFormData({ ...formData, endDate: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 text-slate-700 transition-all hover:border-[#7400b8]/30" />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Límite de Participantes</label>
                                <input type="number" min="1" value={formData.participantsLimit} onChange={(e) => setFormData({ ...formData, participantsLimit: e.target.value === '' ? '' : parseInt(e.target.value, 10) })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 transition-all hover:border-[#7400b8]/30" placeholder="Opcional" />
                            </div>
                            <div className="md:col-span-2 space-y-3">
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Bases (Opcional)</label>

                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setBasesInputType('url')}
                                        className={`px-3 py-2 rounded-lg text-xs font-bold border transition-all ${basesInputType === 'url' ? 'bg-[#7400b8]/10 text-[#7400b8] border-[#7400b8]/30 shadow-sm' : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'}`}
                                    >
                                        Entregar por URL
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setBasesInputType('pdf')}
                                        className={`px-3 py-2 rounded-lg text-xs font-bold border transition-all ${basesInputType === 'pdf' ? 'bg-[#7400b8]/10 text-[#7400b8] border-[#7400b8]/30 shadow-sm' : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'}`}
                                    >
                                        Subir PDF
                                    </button>
                                </div>

                                {basesInputType === 'url' ? (
                                    <input type="url" value={formData.basisUrl} onChange={(e) => setFormData({ ...formData, basisUrl: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 transition-all hover:border-[#7400b8]/30" placeholder="https://bases.com/pdf" />
                                ) : (
                                    <div className="space-y-2 animate-[fade-in_0.3s_ease-out]">
                                        <input
                                            type="file"
                                            accept="application/pdf"
                                            onChange={(e) => setBasisFile(e.target.files?.[0] || null)}
                                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 transition-all text-sm hover:border-[#7400b8]/30 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[#7400b8]/10 file:text-[#7400b8] hover:file:bg-[#7400b8]/20 cursor-pointer"
                                        />
                                        <p className="text-[11px] text-slate-500">Si subes PDF, se adjuntará al guardar la convocatoria.</p>
                                    </div>
                                )}
                            </div>

                            <div className="md:col-span-2">
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Formulario de Postulación (Opcional)</label>
                                <div className="space-y-3">
                                    <select
                                        value={selectedFormTemplateId}
                                        onChange={(e) => setSelectedFormTemplateId(e.target.value)}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 text-slate-700 transition-all hover:border-[#7400b8]/30 cursor-pointer"
                                    >
                                        <option value="">Sin formulario vinculado</option>
                                        {formTemplates.map((template) => (
                                            <option key={template.id} value={template.id}>{template.name}</option>
                                        ))}
                                    </select>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => navigate('/admin?tab=formularios')}
                                            className="px-3 py-2 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold hover:bg-slate-200 transition-colors"
                                        >
                                            Ir a crear plantilla
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => void loadFormTemplates()}
                                            className="px-3 py-2 rounded-lg bg-slate-50 text-slate-600 border border-slate-200 text-xs font-bold hover:bg-slate-100 transition-colors"
                                            disabled={isLoadingTemplates}
                                        >
                                            {isLoadingTemplates ? 'Actualizando...' : 'Actualizar lista'}
                                        </button>
                                    </div>
                                    <p className="text-[11px] text-slate-500">Flujo recomendado: crea convocatoria, construye la plantilla en el Form Builder y luego vuelve a vincularla aquí.</p>
                                </div>
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Descripción</label>
                                <textarea required value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 min-h-20 resize-y transition-all hover:border-[#7400b8]/30 custom-scrollbar" placeholder="Objetivos del llamado..." />
                            </div>
                            <div className="md:col-span-2 flex justify-end mt-2 pt-4 border-t border-slate-100">
                                <button type="submit" disabled={isSaving} className="bg-[#7400b8] text-white px-8 py-3 rounded-xl font-bold hover:bg-[#5e0099] transition-all shadow-lg shadow-[#7400b8]/30 disabled:opacity-70 hover:scale-105 active:scale-95 flex items-center gap-2">
                                    {isSaving ? (
                                        <>
                                            <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                            Guardando...
                                        </>
                                    ) : (editingCall ? "Guardar Cambios" : "Crear Convocatoria")}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            <style>{`
                @keyframes fade-in {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in { animation: fade-in 0.4s ease-out forwards; }
                
                .custom-scrollbar::-webkit-scrollbar {
                    width: 6px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background-color: #cbd5e1;
                    border-radius: 20px;
                }
            `}</style>
        </div>
    );
};