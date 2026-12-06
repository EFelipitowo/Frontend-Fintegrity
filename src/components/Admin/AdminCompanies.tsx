import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { apiService, API_URL } from '../../services/api';
import { REGION_COMUNAS_MAP } from '../../types/company';
import type { SharedApiAccount, SharedApiCompany } from '../../assets/pages/AdminPage'; 

type CreateCompanyParam = Parameters<typeof apiService.createCompany>[0];
const BACKEND_URL = API_URL;

interface CompanyMembership {
    account_id: string;
    company_role: string;
    email: string;
    first_name: string;
    last_name: string;
}

interface Props {
    companies: SharedApiCompany[];
    accounts: SharedApiAccount[];
    isLoading: boolean;
    refreshCompanies: () => Promise<void>;
    refreshAccounts: () => Promise<void>;
}

type LinkRole = 'COMPANY_ADMIN' | 'COMPANY_MEMBER';

export const AdminCompanies = ({ companies, accounts, isLoading, refreshCompanies, refreshAccounts }: Props) => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState<'Empresa' | 'Patrocinador'>('Empresa');
    const [isCreating, setIsCreating] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('');

    const initialFormState = {
        name: '', 
        region: '', 
        comuna: '', 
        etapa: '', 
        description: '', 
        website: '', 
        accepts_international_startups: false
    };
    const [formData, setFormData] = useState(initialFormState);

    // Estado para el Modal de Vinculación
    const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
    const [isClosingModal, setIsClosingModal] = useState(false);
    const [selectedCompanyToLink, setSelectedCompanyToLink] = useState<SharedApiCompany | null>(null);
    const [emailToLink, setEmailToLink] = useState('');
    const [selectedAccountIdToLink, setSelectedAccountIdToLink] = useState<string | null>(null);
    const [selectedRoleToLink, setSelectedRoleToLink] = useState<LinkRole>('COMPANY_ADMIN');
    const [isLinkingAccount, setIsLinkingAccount] = useState(false);
    const [ , setIsDropdownOpen] = useState(false);

    // Estado para el Modal de Desvinculación
    const [isUnlinkModalOpen, setIsUnlinkModalOpen] = useState(false);
    const [isClosingUnlinkModal, setIsClosingUnlinkModal] = useState(false);
    const [selectedCompanyToUnlink, setSelectedCompanyToUnlink] = useState<SharedApiCompany | null>(null);
    const [membershipsToUnlink, setMembershipsToUnlink] = useState<CompanyMembership[]>([]);
    const [isLoadingMemberships, setIsLoadingMemberships] = useState(false);
    const [unlinkingAccountId, setUnlinkingAccountId] = useState<string | null>(null);
    const [togglingCompanyId, setTogglingCompanyId] = useState<string | null>(null);

    const filteredAccountsToLink = useMemo(() => {
        const normalizedEmail = emailToLink.trim().toLowerCase();
        if (!normalizedEmail) {
            return accounts;
        }

        return accounts.filter((account) =>
            account.email.toLowerCase().includes(normalizedEmail) ||
            `${account.first_name || ''} ${account.last_name || ''}`.toLowerCase().includes(normalizedEmail) ||
            (account.rut && account.rut.toLowerCase().includes(normalizedEmail))
        );
    }, [accounts, emailToLink]);

    const linkedAccountIdsForSelectedCompany = useMemo(() => {
        if (!selectedCompanyToLink) {
            return new Set<string>();
        }

        const linkedEmails = new Set(
            (selectedCompanyToLink.linkedAccounts || []).map((email) => email.trim().toLowerCase())
        );

        return accounts.reduce((acc, account) => {
            const isLinkedByMembership = (account.memberships || []).some(
                (membership) => membership.company_id === selectedCompanyToLink.company_id
            );
            const isLinkedByEmail = linkedEmails.has(account.email.trim().toLowerCase());

            if (isLinkedByMembership || isLinkedByEmail) {
                acc.add(account.account_id);
            }

            return acc;
        }, new Set<string>());
    }, [accounts, selectedCompanyToLink]);

    const handleCreateEntity = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.name) return;

        try {
            const payload: CreateCompanyParam = activeTab === 'Patrocinador' 
                ? {
                    name: formData.name, 
                    companyType: 'Patrocinador', 
                    publicProfile: { 
                        description: formData.description,
                        website: formData.website, 
                        acceptsInternationalStartups: formData.accepts_international_startups 
                    }
                }
                : {
                    name: formData.name, 
                    businessPhase: formData.etapa, 
                    companyType: 'Empresa',
                    publicProfile: { 
                        comunaOperaciones: formData.comuna, 
                        regionOperaciones: formData.region 
                    }
                };

            await apiService.createCompany(payload);
            await refreshCompanies(); 
            setIsCreating(false);
            setFormData(initialFormState);
            alert("Entidad creada exitosamente.");
        } catch (error) {
            console.error("Error al crear entidad:", error);
            alert("Hubo un error al crear la entidad.");
        }
    };

    const handleViewProfile = (company: SharedApiCompany) => {
        if (company.company_type === 'Patrocinador') {
            navigate(`/patrocinador/${company.company_id}`);
        } else {
            navigate(`/profile/${company.company_id}`);
        }
    };

    const openLinkModal = (company: SharedApiCompany) => {
        setSelectedCompanyToLink(company); 
        setEmailToLink(''); 
        setSelectedAccountIdToLink(null);
        setSelectedRoleToLink('COMPANY_ADMIN');
        setIsClosingModal(false); 
        setIsLinkModalOpen(true);
        setIsDropdownOpen(false);
    };

    const closeLinkModal = () => {
        setIsClosingModal(true);
        setTimeout(() => { 
            setIsLinkModalOpen(false); 
            setIsClosingModal(false); 
            setSelectedCompanyToLink(null); 
            setEmailToLink('');
            setSelectedAccountIdToLink(null);
            setSelectedRoleToLink('COMPANY_ADMIN');
        }, 300);
    };

    const handleLinkAccount = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedCompanyToLink || !emailToLink.trim()) return;

        const normalizedEmail = emailToLink.trim().toLowerCase();
        const selectedAccount = selectedAccountIdToLink
            ? accounts.find((account) => account.account_id === selectedAccountIdToLink)
            : accounts.find((account) => account.email.toLowerCase() === normalizedEmail);

        if (!selectedAccount) {
            alert('No existe una cuenta registrada con ese correo. Selecciona una cuenta de la lista sugerida.');
            return;
        }

        if (linkedAccountIdsForSelectedCompany.has(selectedAccount.account_id)) {
            alert('La cuenta seleccionada ya está vinculada a esta compañía.');
            return;
        }

        try {
            setIsLinkingAccount(true);
            await apiService.assignAccountToCompany({
                companyId: selectedCompanyToLink.company_id,
                accountId: selectedAccount.account_id,
                role: selectedRoleToLink
            });

            await Promise.all([refreshCompanies(), refreshAccounts()]);
            alert(`Cuenta ${selectedAccount.email} vinculada exitosamente.`);
            closeLinkModal();
        } catch (error) {
            console.error('Error vinculando cuenta a empresa:', error);
            alert(error instanceof Error ? error.message : 'No se pudo vincular la cuenta.');
        } finally {
            setIsLinkingAccount(false);
        }
    };

    const handlePickSuggestedAccount = (account: SharedApiAccount) => {
        setEmailToLink(account.email);
        setSelectedAccountIdToLink(account.account_id);
    };

    const openUnlinkModal = async (company: SharedApiCompany) => {
        setSelectedCompanyToUnlink(company);
        setMembershipsToUnlink([]);
        setIsClosingUnlinkModal(false);
        setIsUnlinkModalOpen(true);
        setIsLoadingMemberships(true);
        try {
            const res = await apiService.getCompanyMemberships(company.company_id);
            setMembershipsToUnlink(res.memberships || []);
        } catch (err) {
            console.error('Error cargando membresías:', err);
        } finally {
            setIsLoadingMemberships(false);
        }
    };

    const closeUnlinkModal = () => {
        setIsClosingUnlinkModal(true);
        setTimeout(() => {
            setIsUnlinkModalOpen(false);
            setIsClosingUnlinkModal(false);
            setSelectedCompanyToUnlink(null);
            setMembershipsToUnlink([]);
        }, 300);
    };

    const handleUnlinkAccount = async (accountId: string) => {
        if (!selectedCompanyToUnlink) return;
        if (!window.confirm('¿Seguro que deseas desvincular esta cuenta de la empresa?')) return;

        setUnlinkingAccountId(accountId);
        try {
            await apiService.removeAccountFromCompany(accountId, selectedCompanyToUnlink.company_id);
            setMembershipsToUnlink(prev => prev.filter(m => m.account_id !== accountId));
            await Promise.all([refreshCompanies(), refreshAccounts()]);
        } catch (err) {
            alert(err instanceof Error ? err.message : 'No se pudo desvincular la cuenta.');
        } finally {
            setUnlinkingAccountId(null);
        }
    };

    const handleToggleCompanyStatus = async (company: SharedApiCompany) => {
        const isCurrentlyActive = company.is_active !== false;
        const nextIsActive = !isCurrentlyActive;
        const actionLabel = nextIsActive ? 'activar' : 'desactivar';

        if (!window.confirm(`¿Seguro que deseas ${actionLabel} ${company.company_name}?`)) return;

        setTogglingCompanyId(company.company_id);
        try {
            await apiService.updateCompanyIsActive(company.company_id, nextIsActive);
            await refreshCompanies();
            alert(`${company.company_name} fue ${nextIsActive ? 'activada' : 'desactivada'} exitosamente.`);
        } catch (error) {
            console.error('Error actualizando estado de la compañía:', error);
            alert(error instanceof Error ? error.message : 'No se pudo actualizar el estado de la compañía.');
        } finally {
            setTogglingCompanyId(null);
        }
    };

    // Filtrado estricto según la pestaña y la búsqueda
    const filteredCompanies = companies.filter(c => {
        const typeMatch = activeTab === 'Empresa' 
            ? (c.company_type === 'Empresa' || c.company_type === 'Company')
            : (c.company_type === 'Patrocinador' || c.company_type === 'Sponsor');

        const companyIsActive = c.is_active !== false;
        const statusMatch = statusFilter
            ? (statusFilter === 'active' ? companyIsActive : !companyIsActive)
            : true;
            
        const searchMatch = c.company_name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            (c.rut && c.rut.includes(searchTerm));
        return typeMatch && statusMatch && searchMatch;
    });

    console.log("Compañías filtradas para renderizar:", companies);

    const comunasOptions = formData.region ? REGION_COMUNAS_MAP[formData.region as keyof typeof REGION_COMUNAS_MAP] || [] : [];

    return (
        <div className="space-y-8 relative">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 mb-1">Directorio de Entidades</h1>
                    <p className="text-slate-500">Administra startups, crea patrocinadores y gestiona registros.</p>
                </div>
                <button
                    onClick={() => setIsCreating(!isCreating)}
                    className={`${activeTab === 'Patrocinador' ? 'bg-[#7400b8] hover:bg-[#5e0099] shadow-[#7400b8]/30' : 'bg-[#5390d9] hover:bg-[#437ec4] shadow-[#5390d9]/30'} text-white px-6 py-3 rounded-xl font-bold shadow-lg transition-all flex items-center gap-2`}
                >
                    {isCreating ? 'Cancelar' : (
                        <>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                            Crear {activeTab}
                        </>
                    )}
                </button>
            </div>

            {/* PESTAÑAS INTERNAS */}
            <div className="flex gap-2 bg-white p-1.5 rounded-xl w-fit border border-slate-200 shadow-sm overflow-x-auto">
                <button onClick={() => { setActiveTab('Empresa'); setIsCreating(false); setFormData(initialFormState); }} className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'Empresa' ? 'bg-slate-800 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'}`}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg> 
                    Startups / Empresas
                </button>
                <button onClick={() => { setActiveTab('Patrocinador'); setIsCreating(false); setFormData(initialFormState); }} className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'Patrocinador' ? 'bg-slate-800 text-white shadow-md' : 'text-slate-600 hover:bg-slate-100'}`}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg> 
                    Patrocinadores
                </button>
            </div>

            {/* FORMULARIO DE CREACIÓN */}
            {isCreating && (
                <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-xl shadow-slate-200/50 animate-fade-in relative overflow-hidden">
                    <div className={`absolute top-0 left-0 w-full h-1.5 ${activeTab === 'Patrocinador' ? 'bg-linear-to-r from-[#7400b8] to-[#9d4edd]' : 'bg-linear-to-r from-[#5390d9] to-[#4ea8de]'}`} />
                    <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-3">
                        <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${activeTab === 'Patrocinador' ? 'bg-[#7400b8]/10 text-[#7400b8]' : 'bg-[#5390d9]/10 text-[#5390d9]'}`}>
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                        </span>
                        Crear {activeTab}
                    </h2>

                    <form onSubmit={handleCreateEntity} className="grid md:grid-cols-2 gap-6">
                        {activeTab === 'Patrocinador' ? (
                            <>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 ml-1">Nombre Patrocinador</label>
                                    <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 ml-1">Sitio web oficial</label>
                                    <input type="url" value={formData.website} onChange={(e) => setFormData({ ...formData, website: e.target.value })} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20" />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 ml-1">Acerca de nosotros</label>
                                    <textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#7400b8] focus:ring-[#7400b8]/20 min-h-25 resize-y" />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="flex items-center gap-3 p-4 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-100 transition-colors">
                                        <input type="checkbox" checked={formData.accepts_international_startups} onChange={(e) => setFormData({ ...formData, accepts_international_startups: e.target.checked })} className="w-5 h-5 rounded border-slate-300 text-[#7400b8] focus:ring-[#7400b8]" />
                                        <div>
                                            <p className="text-sm font-bold text-slate-800">¿Acepta startups internacionales?</p>
                                            <p className="text-[10px] text-slate-500 leading-tight mt-0.5">Marcar si la entidad abre convocatorias internacionales.</p>
                                        </div>
                                    </label>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 ml-1">Nombre Empresa</label>
                                    <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#5390d9] focus:ring-[#5390d9]/20" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 ml-1">Región de Operaciones</label>
                                    <select required value={formData.region} onChange={(e) => setFormData({ ...formData, region: e.target.value, comuna: '' })} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#5390d9] focus:ring-[#5390d9]/20">
                                        <option value="" disabled>Seleccione una región...</option>
                                        {Object.keys(REGION_COMUNAS_MAP).map(region => (<option key={region} value={region}>{region}</option>))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 ml-1">Comuna</label>
                                    <select required disabled={!formData.region} value={formData.comuna} onChange={(e) => setFormData({ ...formData, comuna: e.target.value })} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#5390d9] focus:ring-[#5390d9]/20 disabled:opacity-50">
                                        <option value="" disabled>Seleccione una comuna...</option>
                                        {comunasOptions.map(comuna => (<option key={comuna} value={comuna}>{comuna}</option>))}
                                    </select>
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 ml-1">Etapa de Negocio</label>
                                    <select required value={formData.etapa} onChange={(e) => setFormData({ ...formData, etapa: e.target.value })} className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:border-[#5390d9] focus:ring-[#5390d9]/20">
                                        <option value="" disabled>Seleccione una etapa...</option>
                                        <option value="Idea">Idea</option>
                                        <option value="Ventas Iniciales">Ventas Iniciales</option>
                                        <option value="Crecimiento">Crecimiento</option>
                                    </select>
                                </div>
                            </>
                        )}
                        <div className="md:col-span-2 flex justify-end mt-2">
                            <button type="submit" className={`${activeTab === 'Patrocinador' ? 'bg-linear-to-r from-[#7400b8] to-[#9d4edd] shadow-[#7400b8]/30' : 'bg-linear-to-r from-[#5390d9] to-[#4ea8de] shadow-[#5390d9]/30'} text-white px-8 py-3.5 rounded-xl font-bold transition-all shadow-lg flex items-center gap-2 hover:scale-[1.02]`}>
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                                Guardar {activeTab}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* TABLA DE ENTIDADES */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden animate-fade-in">
                <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${activeTab === 'Patrocinador' ? 'bg-[#7400b8]' : 'bg-[#5390d9]'}`}></span>
                        Listado de {activeTab === 'Patrocinador' ? 'Patrocinadores' : 'Empresas'}
                    </h3>
                    <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <div className="relative w-full sm:w-48">
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className={`w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 bg-white transition-all shadow-sm cursor-pointer ${activeTab === 'Patrocinador' ? 'focus:border-[#7400b8] focus:ring-[#7400b8]/10' : 'focus:border-[#5390d9] focus:ring-[#5390d9]/10'}`}
                            >
                                <option value="">Todas</option>
                                <option value="active">Activas</option>
                                <option value="inactive">Inactivas</option>
                            </select>
                        </div>

                        <div className="relative w-full sm:w-96">
                            <svg className="absolute left-4 top-3 w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                            <input
                                type="text"
                                placeholder="Buscar por nombre o RUT..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className={`w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 bg-white transition-all shadow-sm ${activeTab === 'Patrocinador' ? 'focus:border-[#7400b8] focus:ring-[#7400b8]/10' : 'focus:border-[#5390d9] focus:ring-[#5390d9]/10'}`}
                            />
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto min-h-75">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center p-12">
                            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#7400b8] mb-4"></div>
                            <p className="text-slate-500 font-medium">Cargando datos...</p>
                        </div>
                    ) : (
                        <table className="w-full text-left text-sm">
                            <thead className="bg-white text-slate-400 font-bold uppercase text-[10px] tracking-widest border-b border-slate-100">
                                <tr>
                                    <th className="px-6 py-5">Nombre Institución</th>
                                    <th className="px-6 py-5">Fase/RUT</th>
                                    {activeTab === 'Empresa' && <th className="px-6 py-5">Tipo</th>}
                                    <th className="px-6 py-5 text-center">Estado</th>
                                    <th className="px-6 py-5 text-right">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                                {filteredCompanies.map(company => {
                                    const rawDate = new Date(company.created_at);
                                    const formattedDate = !isNaN(rawDate.getTime()) ? rawDate.toLocaleDateString('es-CL') : 'Sin fecha';

                                    const fullLogoUrl = (company.logo_url && company.logo_url.startsWith('/')) ? `${BACKEND_URL}${company.logo_url}` : company.logo_url;
                                    
                                    const nestedPublicProfile = company.public_profile || company.publicProfile;
                                    const nestedMarket = nestedPublicProfile ? (nestedPublicProfile.company_market as string || nestedPublicProfile.companyMarket as string) : undefined;
                                    const finalMarket = (company.company_market || company.companyMarket || nestedMarket) || 'NO DEFINIDO';
                                    
                                    // ---> SOLUCIÓN AQUÍ <---
                                    // Filtramos las cuentas globales para buscar a los miembros que tengan asignada esta empresa
                                    const linkedEmailsFromAccounts = accounts
                                        .filter(acc => (acc.memberships || []).some(m => m.company_id === company.company_id))
                                        .map(acc => acc.email);
                                    
                                    // Unimos con `linkedAccounts` por si hay compatibilidad hacia atrás
                                    const uniqueLinkedAccounts = Array.from(new Set([...(company.linkedAccounts || []), ...linkedEmailsFromAccounts]));

                                    const isSponsor = company.company_type === 'Patrocinador' || company.company_type === 'Sponsor';
                                    const isActive = company.is_active !== false;
                                    const isToggling = togglingCompanyId === company.company_id;
                                    const themeColor = isSponsor ? '#7400b8' : '#5390d9';
                                    const themeBg = isSponsor ? 'bg-[#7400b8]/10' : 'bg-[#5390d9]/10';

                                    return (
                                        <tr key={company.company_id} className="hover:bg-slate-50/80 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-4">
                                                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg overflow-hidden border border-slate-200/60 shadow-sm shrink-0 ${!fullLogoUrl ? themeBg : 'bg-white'}`} style={{ color: themeColor }}>
                                                        {fullLogoUrl ? <img src={fullLogoUrl} alt={company.company_name} className="w-full h-full object-contain p-1" /> : company.company_name.substring(0, 2).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <span className="font-bold text-slate-800 block hover:text-[#7400b8] cursor-pointer transition-colors" onClick={() => handleViewProfile(company)}>
                                                            {company.company_name}
                                                        </span>
                                                        <span className="text-xs text-slate-400 font-normal block">Registrado el {formattedDate}</span>
                                                        
                                                        <div className="relative group/tooltip inline-block cursor-help mt-0.5">
                                                            <span className={`text-xs font-semibold flex items-center gap-0 transition-colors ${uniqueLinkedAccounts.length > 0 ? 'text-emerald-500 hover:text-emerald-600' : 'text-slate-400 hover:text-slate-500'}`}>
                                                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                                                                {uniqueLinkedAccounts.length} cuenta(s) vinculada(s)
                                                            </span>

                                                            <div className="absolute bottom-full left-0 mb-2 w-max min-w-50 bg-slate-800 text-white text-xs rounded-lg p-3 opacity-0 invisible group-hover/tooltip:opacity-100 group-hover/tooltip:visible transition-all z-20 shadow-xl transform translate-y-2 group-hover/tooltip:translate-y-0">
                                                                <p className="font-bold text-slate-300 mb-1 uppercase tracking-wider text-[10px]">
                                                                    {uniqueLinkedAccounts.length > 0 ? 'Correos vinculados:' : 'Sin cuentas vinculadas'}
                                                                </p>
                                                                {uniqueLinkedAccounts.length > 0 ? (
                                                                    <ul className="space-y-1">
                                                                        {uniqueLinkedAccounts.map((accountEmail, idx) => (
                                                                            <li key={idx} className="flex items-center gap-2">
                                                                                <span className="w-1 h-1 rounded-full bg-emerald-400"></span>
                                                                                {accountEmail}
                                                                            </li>
                                                                        ))}
                                                                    </ul>
                                                                ) : (
                                                                    <p className="text-slate-200">Vincula una cuenta para asignar administración.</p>
                                                                )}
                                                                <div className="absolute top-full left-4 -mt-1 border-4 border-transparent border-t-slate-800"></div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-slate-500 font-mono text-xs">{company.rut || company.business_phase || 'N/A'}</td>
                                            
                                            {activeTab === 'Empresa' && (
                                                <td className="px-6 py-4"><span className="px-3 py-1.5 rounded-lg text-[10px] uppercase font-bold tracking-wider border bg-blue-50 text-blue-700 border-blue-200">{finalMarket}</span></td>
                                            )}

                                            <td className="px-6 py-4 text-center">
                                                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] uppercase font-bold tracking-wider ${isActive ? 'bg-emerald-50 border-emerald-100 text-emerald-700' : 'bg-red-50 border-red-100 text-red-700'}`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-red-500'}`}></span>
                                                    {isActive ? 'Activa' : 'Inactiva'}
                                                </span>
                                            </td>
                                            
                                            <td className="px-6 py-4 flex justify-end gap-2 transition-opacity">
                                                
                                                <button onClick={() => openUnlinkModal(company)} className="p-2 text-slate-400 hover:text-orange-500 hover:bg-orange-50 rounded-lg transition-colors border border-transparent hover:border-orange-200" title="Desvincular Cuenta">
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                    </svg>
                                                </button>
                                                <button onClick={() => openLinkModal(company)} className="p-2 text-slate-400 hover:text-emerald-500 hover:bg-emerald-50 rounded-lg transition-colors border border-transparent hover:border-emerald-200" title="Vincular Cuenta">
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                                                </button>
                                                <button onClick={() => handleViewProfile(company)} className={`p-2 text-slate-400 rounded-lg transition-colors border border-transparent ${isSponsor ? 'hover:text-[#5390d9] hover:bg-[#5390d9]/10 hover:border-[#5390d9]/30' : 'hover:text-[#7400b8] hover:bg-[#7400b8]/10 hover:border-[#7400b8]/30'}`} title="Ver Perfil">
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                                                </button>
                                                <button
                                                    onClick={() => handleToggleCompanyStatus(company)}
                                                    disabled={isToggling}
                                                    className={`p-2 text-slate-400 rounded-lg transition-colors border border-transparent disabled:opacity-50 disabled:cursor-not-allowed ${isActive ? 'hover:text-red-500 hover:bg-red-50 hover:border-red-200' : 'hover:text-emerald-500 hover:bg-emerald-50 hover:border-emerald-200'}`}
                                                    title={isActive ? 'Desactivar entidad' : 'Activar entidad'}
                                                >
                                                    {isToggling ? (
                                                        <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" /></svg>
                                                    ) : isActive ? (
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" /></svg>
                                                    ) : (
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                                    )}
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {filteredCompanies.length === 0 && (
                                    <tr>
                                        <td colSpan={activeTab === 'Empresa' ? 5 : 4} className="px-6 py-16 text-center">
                                            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                                <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                                            </div>
                                            <p className="text-slate-500 font-medium">No se encontraron resultados para "{searchTerm}"</p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* MODAL DE DESVINCULACIÓN */}
            {isUnlinkModalOpen && selectedCompanyToUnlink && createPortal(
                <div
                    className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 ${isClosingUnlinkModal ? 'animate-fade-out' : 'animate-fade-in'}`}
                    onClick={closeUnlinkModal}
                >
                    <div
                        className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl relative"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            onClick={closeUnlinkModal}
                            className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 transition-colors"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>

                        <div className="mb-6">
                            <div className="w-14 h-14 bg-orange-50 text-orange-500 rounded-2xl flex items-center justify-center mb-4">
                                <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6" /></svg>
                            </div>
                            <h3 className="text-2xl font-bold text-slate-800 mb-1">Desvincular Cuenta</h3>
                            <p className="text-sm text-slate-500">
                                Cuentas vinculadas a <span className="font-bold text-slate-700">{selectedCompanyToUnlink.company_name}</span>. Haz clic en el botón rojo para desvincular.
                            </p>
                        </div>

                        <div className="space-y-2 max-h-72 overflow-y-auto">
                            {isLoadingMemberships ? (
                                <div className="flex items-center justify-center py-8 gap-3">
                                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-orange-500"></div>
                                    <p className="text-slate-500 text-sm font-medium">Cargando membresías...</p>
                                </div>
                            ) : membershipsToUnlink.length === 0 ? (
                                <div className="text-center py-8">
                                    <p className="text-slate-500 text-sm font-medium">Esta empresa no tiene cuentas vinculadas.</p>
                                </div>
                            ) : (
                                membershipsToUnlink.map((membership) => {
                                    const fullName = `${membership.first_name || ''} ${membership.last_name || ''}`.trim();
                                    const isUnlinking = unlinkingAccountId === membership.account_id;
                                    return (
                                        <div
                                            key={membership.account_id}
                                            className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 gap-3"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold text-slate-800 truncate">{membership.email}</p>
                                                <div className="flex items-center gap-2 mt-0.5">
                                                    {fullName && <p className="text-xs text-slate-500 truncate">{fullName}</p>}
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-slate-200 px-1.5 py-0.5 rounded shrink-0">{membership.company_role}</span>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => handleUnlinkAccount(membership.account_id)}
                                                disabled={isUnlinking}
                                                className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                                                title="Desvincular"
                                            >
                                                {isUnlinking
                                                    ? <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" /></svg>
                                                    : <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6" /></svg>
                                                }
                                            </button>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        <button
                            onClick={closeUnlinkModal}
                            className="w-full mt-6 py-3 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-colors"
                        >
                            Cerrar
                        </button>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL DE VINCULACIÓN */}
            {isLinkModalOpen && selectedCompanyToLink && createPortal(
                <div
                    className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 ${isClosingModal ? 'animate-fade-out' : 'animate-fade-in'}`}
                    onClick={closeLinkModal}
                >
                    <div
                        className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl relative"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            onClick={closeLinkModal}
                            className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 transition-colors"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>

                        <div className="mb-6">
                            <div className="w-14 h-14 bg-emerald-50 text-emerald-500 rounded-2xl flex items-center justify-center mb-4">
                                <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
                            </div>
                            <h3 className="text-2xl font-bold text-slate-800 mb-1">Vincular Cuenta</h3>
                            <p className="text-sm text-slate-500">
                                Estás a punto de vincular un usuario a <span className="font-bold text-slate-700">{selectedCompanyToLink.company_name}</span>.
                            </p>
                        </div>

                        <form onSubmit={handleLinkAccount} className="space-y-4">

                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 ml-1">Correo del Usuario</label>
                                <input
                                    type="email" required
                                    value={emailToLink}
                                    onChange={(e) => {
                                        setEmailToLink(e.target.value);
                                        setSelectedAccountIdToLink(null);
                                    }}
                                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all text-slate-800 font-medium"
                                    placeholder="usuario@ejemplo.com"
                                />

                                <div className="mt-3 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                                    {filteredAccountsToLink.length > 0 ? (
                                        filteredAccountsToLink.map((account) => {
                                            const isSelected = account.account_id === selectedAccountIdToLink;
                                            const fullName = `${account.first_name || ''} ${account.last_name || ''}`.trim();
                                            const isAlreadyLinked = linkedAccountIdsForSelectedCompany.has(account.account_id);

                                            return (
                                                <button
                                                    key={account.account_id}
                                                    type="button"
                                                    onClick={() => {
                                                        if (!isAlreadyLinked) {
                                                            handlePickSuggestedAccount(account);
                                                        }
                                                    }}
                                                    disabled={isAlreadyLinked}
                                                    className={`w-full text-left px-4 py-2.5 transition-colors ${isAlreadyLinked ? 'bg-slate-200 text-slate-500 cursor-not-allowed' : isSelected ? 'bg-emerald-50 text-emerald-700' : 'hover:bg-slate-50 text-slate-700'}`}
                                                >
                                                    <p className="text-sm font-semibold">{account.email}</p>
                                                    {isAlreadyLinked && <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Ya vinculada a esta compañía</p>}
                                                    {fullName && <p className="text-xs text-slate-500">{fullName}</p>}
                                                </button>
                                            );
                                        })
                                    ) : (
                                        <p className="px-4 py-3 text-xs text-slate-500">No hay cuentas que coincidan con ese correo.</p>
                                    )}
                                </div>

                                <p className="text-[10px] text-slate-400 mt-2 ml-1">Si no escribes nada, se muestran todas las cuentas. Las ya vinculadas aparecen oscuras y deshabilitadas.</p>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 ml-1">Rol</label>
                                <select
                                    value={selectedRoleToLink}
                                    onChange={(e) => setSelectedRoleToLink(e.target.value as LinkRole)}
                                    className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all text-slate-800 font-medium"
                                >
                                    <option value="COMPANY_ADMIN">Admin</option>
                                    <option value="COMPANY_MEMBER">Miembro</option>
                                </select>
                            </div>

                            <button
                                type="submit"
                                disabled={isLinkingAccount}
                                className="w-full bg-emerald-500 text-white py-3.5 rounded-xl font-bold hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/30 mt-4 disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {isLinkingAccount ? 'Vinculando...' : 'Confirmar Vinculación'}
                            </button>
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
                .animate-fade-in { animation: fade-in 0.3s ease-out forwards; }
                
                @keyframes fade-out {
                    from { opacity: 1; transform: translateY(0); }
                    to { opacity: 0; transform: translateY(10px); }
                }
                .animate-fade-out { animation: fade-out 0.3s ease-in forwards; }
            `}</style>
        </div>
    );
};