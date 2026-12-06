import { useEffect, useMemo, useState } from 'react';
import { apiService } from '../../services/api';
import type { Convocation } from '../../services/api';
import type { SharedApiAccount, SharedApiCompany } from '../../assets/pages/AdminPage';

type PostulacionesTab = 'generador' | 'lista';

interface Props {
    companies: SharedApiCompany[];
    accounts: SharedApiAccount[];
    convocations: Convocation[];
    isLoading: boolean;
}

type ConvocationWithSponsor = Convocation & {
    sponsor?: string;
    sponsorName?: string;
    ownerCompanyName?: string;
    owner_company_name?: string;
    ownerCompanyId?: string | number | Array<string | number>;
    owner_company_id?: string | number | Array<string | number>;
};

type CompanyWithOwnerEmail = SharedApiCompany & {
    owner_email?: string;
};

const normalize = (value: string): string => value.trim().toLowerCase();

const getCompanyId = (company: SharedApiCompany): string => {
    const normalizedCompany = company as SharedApiCompany & { companyId?: string };
    return String(normalizedCompany.company_id ?? normalizedCompany.companyId ?? '').trim();
};

const getConvocationSponsorLabel = (convocation: ConvocationWithSponsor, companies: SharedApiCompany[]): string => {
    const rawCandidates = [
        convocation.sponsor,
        convocation.sponsorName,
        convocation.ownerCompanyName,
        convocation.owner_company_name
    ]
        .map((value) => String(value ?? '').trim())
        .filter(Boolean);

    if (rawCandidates.length > 0) {
        return rawCandidates[0];
    }

    const ownerIds = [convocation.ownerCompanyId, convocation.owner_company_id]
        .flatMap((value) => (Array.isArray(value) ? value : [value]))
        .map((value) => String(value ?? '').trim())
        .filter(Boolean);

    const matchedCompany = companies.find((company) => ownerIds.includes(getCompanyId(company)));
    return matchedCompany?.company_name || 'Sin patrocinador';
};

const getCompanyOwnerLabel = (company: CompanyWithOwnerEmail, accounts: SharedApiAccount[]): string => {
    const directOwnerEmail = String(company.owner_email ?? '').trim();
    if (directOwnerEmail) {
        const directOwnerAccount = accounts.find((account) => normalize(account.email) === normalize(directOwnerEmail));
        if (directOwnerAccount) {
            const fullName = `${directOwnerAccount.first_name || ''} ${directOwnerAccount.last_name || ''}`.trim();
            return fullName ? `${fullName} (${directOwnerAccount.email})` : directOwnerAccount.email;
        }
        return directOwnerEmail;
    }

    const membershipOwner = accounts.find((account) =>
        (account.memberships || []).some((membership) => {
            const role = normalize(membership.role || '');
            return membership.company_id === getCompanyId(company) && (role.includes('owner') || role.includes('admin'));
        })
    );

    if (membershipOwner) {
        const fullName = `${membershipOwner.first_name || ''} ${membershipOwner.last_name || ''}`.trim();
        return fullName ? `${fullName} (${membershipOwner.email})` : membershipOwner.email;
    }

    const linkedOwner = accounts.find((account) =>
        (company.linkedAccounts || []).some((email) => normalize(email) === normalize(account.email))
    );

    if (linkedOwner) {
        const fullName = `${linkedOwner.first_name || ''} ${linkedOwner.last_name || ''}`.trim();
        return fullName ? `${fullName} (${linkedOwner.email})` : linkedOwner.email;
    }

    return 'Sin owner asignado';
};

export const AdminPostulaciones = ({ companies: initialCompanies, accounts, convocations: initialConvocations, isLoading: parentIsLoading }: Props) => {
    const [activeTab, setActiveTab] = useState<PostulacionesTab>('generador');
    const [companies, setCompanies] = useState<SharedApiCompany[]>(initialCompanies);
    const [convocations, setConvocations] = useState<Convocation[]>(initialConvocations);
    const [isLoadingData, setIsLoadingData] = useState(true);
    const [isGenerating, setIsGenerating] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [generateSuccess, setGenerateSuccess] = useState<string | null>(null);

    const [companySearchTerm, setCompanySearchTerm] = useState('');
    const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
    const [convocationSearchTerm, setConvocationSearchTerm] = useState('');
    const [selectedConvocationIds, setSelectedConvocationIds] = useState<string[]>([]);

    useEffect(() => {
        let isMounted = true;

        const loadData = async () => {
            setIsLoadingData(true);
            setLoadError(null);
            try {
                const [companiesResponse, convocationsResponse] = await Promise.all([
                    apiService.getCompaniesForPostulaciones(),
                    apiService.getConvocationsForPostulaciones()
                ]);

                if (!isMounted) return;

                const companyRows = Array.isArray(companiesResponse?.data)
                    ? companiesResponse.data
                    : Array.isArray(companiesResponse)
                        ? companiesResponse
                        : [];

                const convocationRows = Array.isArray(convocationsResponse?.data)
                    ? convocationsResponse.data
                    : Array.isArray(convocationsResponse?.items)
                        ? convocationsResponse.items
                        : Array.isArray(convocationsResponse)
                            ? convocationsResponse
                            : [];

                setCompanies(companyRows);
                setConvocations(convocationRows);
            } catch (error) {
                if (!isMounted) return;
                setLoadError(error instanceof Error ? error.message : 'No se pudo cargar el generador de postulaciones.');
            } finally {
                if (isMounted) {
                    setIsLoadingData(false);
                }
            }
        };

        void loadData();

        return () => {
            isMounted = false;
        };
    }, []);

    const selectedCompany = useMemo(
        () => companies.find((company) => getCompanyId(company) === selectedCompanyId) ?? null,
        [companies, selectedCompanyId]
    );

    const selectedCompanyOwner = useMemo(() => {
        if (!selectedCompany) return null;
        const company = selectedCompany as CompanyWithOwnerEmail;
        const directOwnerEmail = String(company.owner_email ?? '').trim();

        if (directOwnerEmail) {
            return accounts.find((account) => normalize(account.email) === normalize(directOwnerEmail)) ?? null;
        }

        return accounts.find((account) =>
            (account.memberships || []).some((membership) => membership.company_id === getCompanyId(selectedCompany))
        ) ?? null;
    }, [accounts, selectedCompany]);

    const companyOwnerLabel = selectedCompany ? getCompanyOwnerLabel(selectedCompany as CompanyWithOwnerEmail, accounts) : 'Sin owner asignado';

    const filteredCompanies = useMemo(() => {
        const query = normalize(companySearchTerm);

        return companies.filter((company) => {
            const companyType = normalize(company.company_type || '');
            const isStartup = companyType === 'company' || companyType === 'empresa';
            if (!isStartup) return false;

            if (!query) return true;

            const candidate = `${company.company_name} ${company.owner_email || ''} ${company.rut || ''}`.toLowerCase();
            return candidate.includes(query);
        });
    }, [companies, companySearchTerm]);

    const visibleConvocations = useMemo(() => {
        if (!selectedCompany) return [];

        const query = normalize(convocationSearchTerm);
        const normalizedConvocations = convocations as ConvocationWithSponsor[];

        return normalizedConvocations.filter((convocation) => {
            if (!query) return true;
            const sponsorLabel = getConvocationSponsorLabel(convocation, companies);
            const candidate = `${convocation.convocationName || ''} ${convocation.description || ''} ${sponsorLabel}`.toLowerCase();
            return candidate.includes(query);
        });
    }, [companies, convocationSearchTerm, convocations, selectedCompany]);

    const selectedConvocations = useMemo(() => {
        const normalizedConvocations = convocations as ConvocationWithSponsor[];
        return normalizedConvocations.filter((convocation) => selectedConvocationIds.includes(convocation.convocationId));
    }, [convocations, selectedConvocationIds]);

    const toggleConvocation = (convocationId: string) => {
        setSelectedConvocationIds((current) =>
            current.includes(convocationId)
                ? current.filter((id) => id !== convocationId)
                : [...current, convocationId]
        );
    };

    const handleChooseCompany = (companyId: string) => {
        setSelectedCompanyId(companyId);
        setSelectedConvocationIds([]);
        setGenerateSuccess(null);
    };

    const handleGenerateApplications = async () => {
        if (!selectedCompany || selectedConvocationIds.length === 0) return;

        setIsGenerating(true);
        setLoadError(null);
        setGenerateSuccess(null);

        try {
            await apiService.generatePostulacionesBatch({
                companyId: getCompanyId(selectedCompany),
                convocationIds: selectedConvocationIds,
                context: {
                    triggeredBy: 'admin-ui'
                }
            });

            setGenerateSuccess(`Se generaron ${selectedConvocationIds.length} postulaciones para ${selectedCompany.company_name}.`);
        } catch (error) {
            setLoadError(error instanceof Error ? error.message : 'No se pudo generar el lote de postulaciones.');
        } finally {
            setIsGenerating(false);
        }
    };

    const isLoading = parentIsLoading || isLoadingData || isGenerating;

    return (
        <section className="space-y-8">
            <div>
                <h1 className="text-3xl font-bold text-slate-900 mb-1">Postulaciones</h1>
                <p className="text-slate-500">Gestiona el generador y revisa la lista de postulaciones desde el Control Center.</p>
            </div>

            <div className="flex gap-2 bg-white p-1.5 rounded-xl w-fit border border-slate-200 shadow-sm overflow-x-auto">
                <button
                    onClick={() => setActiveTab('generador')}
                    className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'generador' ? 'bg-slate-800 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    Generador
                </button>
                <button
                    onClick={() => setActiveTab('lista')}
                    className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'lista' ? 'bg-slate-800 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
                    </svg>
                    Lista postulaciones
                </button>
            </div>

            {loadError && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                    {loadError}
                </div>
            )}

            {generateSuccess && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                    {generateSuccess}
                </div>
            )}

            {activeTab === 'generador' ? (
                <div className="space-y-6">
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <h2 className="text-xl font-black text-slate-900">Seleccionar empresa</h2>
                        <p className="mt-2 text-sm text-slate-500">Busca una startup para generar sus postulaciones y revisa su cuenta owner.</p>

                        <div className="mt-4">
                            <input
                                value={companySearchTerm}
                                onChange={(event) => setCompanySearchTerm(event.target.value)}
                                placeholder="Buscar empresa por nombre, owner o RUT..."
                                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700 outline-none transition-all focus:border-[#5390d9] focus:ring-2 focus:ring-[#5390d9]/20"
                            />
                        </div>

                        <div className="mt-4 max-h-72 overflow-y-auto space-y-2 pr-1">
                            {filteredCompanies.map((company) => {
                                const companyId = getCompanyId(company);
                                const isSelected = selectedCompanyId === companyId;
                                const ownerEmail = String((company as CompanyWithOwnerEmail).owner_email ?? '').trim();
                                const label = ownerEmail ? `${company.company_name} (${ownerEmail})` : company.company_name;

                                return (
                                    <button
                                        key={companyId}
                                        type="button"
                                        onClick={() => handleChooseCompany(companyId)}
                                        className={`w-full rounded-xl border px-4 py-3 text-left transition-all ${isSelected ? 'border-[#5390d9] bg-[#5390d9]/5 shadow-sm' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}
                                    >
                                        <p className="text-sm font-bold text-slate-800">{label}</p>
                                        <p className="mt-1 text-xs text-slate-500">RUT: {company.rut || 'No informado'}</p>
                                    </button>
                                );
                            })}

                            {filteredCompanies.length === 0 && !isLoadingData && (
                                <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                                    No hay empresas que coincidan con la búsqueda.
                                </p>
                            )}
                        </div>

                        {selectedCompany && (
                            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Empresa seleccionada</p>
                                <p className="mt-1 text-sm font-bold text-emerald-900">{selectedCompany.company_name}</p>
                                <p className="mt-1 text-sm text-emerald-800">
                                    Owner: <span className="font-semibold">{companyOwnerLabel}</span>
                                </p>
                                {selectedCompanyOwner?.email && (
                                    <p className="mt-1 text-xs text-emerald-700">Cuenta owner: {selectedCompanyOwner.email}</p>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                                <h2 className="text-xl font-black text-slate-900">Convocatorias disponibles</h2>
                                <p className="mt-1 text-sm text-slate-500">Selecciona una o varias convocatorias para generar postulaciones.</p>
                            </div>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600 w-fit">
                                Seleccionadas: {selectedConvocationIds.length}
                            </span>
                        </div>

                        <div className="mt-4">
                            <input
                                value={convocationSearchTerm}
                                onChange={(event) => setConvocationSearchTerm(event.target.value)}
                                placeholder="Buscar convocatoria o sponsor..."
                                disabled={!selectedCompany || isLoading}
                                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700 outline-none transition-all focus:border-[#5390d9] focus:ring-2 focus:ring-[#5390d9]/20 disabled:cursor-not-allowed disabled:bg-slate-50"
                            />
                        </div>

                        {!selectedCompany ? (
                            <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                                Primero selecciona una empresa para habilitar el selector de convocatorias.
                            </p>
                        ) : isLoadingData ? (
                            <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                                Cargando convocatorias...
                            </p>
                        ) : (
                            <div className="mt-4 max-h-80 overflow-y-auto space-y-2 pr-1">
                                {visibleConvocations.map((convocation) => {
                                    const id = convocation.convocationId;
                                    const isChecked = selectedConvocationIds.includes(id);
                                    const sponsor = getConvocationSponsorLabel(convocation, companies);

                                    return (
                                        <label
                                            key={id}
                                            className={`flex items-start gap-3 rounded-xl border px-4 py-3 cursor-pointer transition-all ${isChecked ? 'border-[#5390d9] bg-[#5390d9]/5 shadow-sm' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={() => toggleConvocation(id)}
                                                className="mt-1 h-4 w-4 rounded border-slate-300 text-[#5390d9] focus:ring-[#5390d9]"
                                            />
                                            <span>
                                                <span className="block text-sm font-bold text-slate-800">{convocation.convocationName}</span>
                                                <span className="block text-xs text-slate-500 mt-1">Sponsor: {sponsor}</span>
                                            </span>
                                        </label>
                                    );
                                })}

                                {visibleConvocations.length === 0 && (
                                    <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                                        No hay convocatorias que coincidan con la búsqueda actual.
                                    </p>
                                )}
                            </div>
                        )}

                        {selectedConvocations.length > 0 && (
                            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                                <span className="font-bold text-slate-800">Seleccionadas:</span> {selectedConvocations.length} convocatoria(s)
                            </div>
                        )}

                        <div className="mt-6 flex justify-end">
                            <button
                                type="button"
                                onClick={() => void handleGenerateApplications()}
                                disabled={!selectedCompany || selectedConvocationIds.length === 0 || isLoading}
                                className="rounded-xl bg-[#5390d9] px-6 py-3 text-sm font-bold text-white shadow-lg shadow-[#5390d9]/20 transition-all hover:bg-[#3f7fc9] disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {isGenerating ? 'Generando...' : 'Generar Postulaciones'}
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h2 className="text-xl font-black text-slate-900">Lista de postulaciones</h2>
                    <p className="mt-2 text-sm text-slate-500">Aquí podrás ver y gestionar todas las postulaciones creadas.</p>
                </div>
            )}
        </section>
    );
};
