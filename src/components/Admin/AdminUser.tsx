import { useState, useMemo } from 'react';
import type { SharedApiAccount, SharedApiCompany } from '../../assets/pages/AdminPage';
import { apiService, API_URL } from '../../services/api';

interface Props {
    accounts: SharedApiAccount[];
    companies: SharedApiCompany[]; // Recibimos las compañías para hacer match
    isLoading: boolean;
    refreshAccounts: () => Promise<void>;
}

export const AdminUsers = ({ accounts, companies, isLoading, refreshAccounts }: Props) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [entityTypeFilter, setEntityTypeFilter] = useState('');
    const [emailValidationFilter, setEmailValidationFilter] = useState('');
    const [resetNotification, setResetNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [resettingEmail, setResettingEmail] = useState<string | null>(null);
    const [togglingAccountId, setTogglingAccountId] = useState<string | null>(null);

    // Extraemos todos los roles únicos de la API para poblar el <select> automáticamente
    const availableRoles = useMemo(() => {
        const roles = accounts.map(u => u.account_type || 'Usuario'); // 'Usuario' como fallback
        return Array.from(new Set(roles));
    }, [accounts]);

    const handleResetFilters = () => {
        setSearchTerm('');
        setRoleFilter('');
        setStatusFilter('');
        setEntityTypeFilter('');
        setEmailValidationFilter('');
    };

    const handleToggleStatus = async (accountId: string, currentStatus: boolean) => {
        const action = currentStatus ? 'desactivar' : 'activar';
        if (!window.confirm(`¿Seguro que deseas ${action} esta cuenta?`)) return;

        setTogglingAccountId(accountId);
        try {
            await apiService.updateAccountIsActive(accountId, !currentStatus);
            await refreshAccounts();
            setResetNotification({
                type: 'success',
                message: `Cuenta ${!currentStatus ? 'activada' : 'desactivada'} exitosamente.`,
            });
        } catch (err) {
            setResetNotification({
                type: 'error',
                message: err instanceof Error ? err.message : 'No se pudo actualizar el estado de la cuenta.',
            });
        } finally {
            setTogglingAccountId(null);
            setTimeout(() => setResetNotification(null), 5000);
        }
    };

    const handleResetPassword = async (email: string) => {
        if (!window.confirm(`¿Enviar correo de recuperación de contraseña a ${email}?`)) return;

        setResettingEmail(email);
        setResetNotification(null);

        try {
            console.log(`Simulando envío de correo de recuperación a: ${email}`);
            const response = await fetch(`${API_URL}/auth/forgot-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim() }),
            });

            const contentType = response.headers.get('content-type');
            const data = contentType?.includes('application/json')
                ? await response.json()
                : { message: await response.text() };

            if (!response.ok) {
                throw new Error(data?.message || data?.error || 'No se pudo enviar el correo de recuperación.');
            }

            setResetNotification({ type: 'success', message: `Correo de recuperación enviado a ${email}.` });
        } catch (err) {
            setResetNotification({
                type: 'error',
                message: err instanceof Error ? err.message : 'Ocurrió un error inesperado.',
            });
        } finally {
            setResettingEmail(null);
            setTimeout(() => setResetNotification(null), 5000);
        }
    };

    const filteredUsers = accounts.filter(u => {
        const fullName = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email.split('@')[0];
        // Eliminamos espacios sobrantes del RUT (muy común en respuestas de BD)
        const rawRut = u.rut ? u.rut.replace(/\s+/g, '') : '';

        const matchSearch = fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
            rawRut.includes(searchTerm.replace(/\s+/g, ''));

        const userRole = u.account_type || 'Usuario';
        const matchRole = roleFilter ? userRole === roleFilter : true;

        const isActive = u.is_active !== false;
        const matchStatus = statusFilter
            ? (statusFilter === 'active' ? isActive : !isActive)
            : true;

        const isEmailValidated = u.email_verified_at !== null;
        const matchEmailValidation = emailValidationFilter
            ? (emailValidationFilter === 'validated' ? isEmailValidated : !isEmailValidated)
            : true;

        const userMemberships = u.memberships || [];
        const hasEmpresaMembership = userMemberships.some((membership) => {
            const company = companies.find((c) => c.company_id === membership.company_id);
            return company?.company_type === 'Empresa' || company?.company_type === 'Company';
        });
        const hasSponsorMembership = userMemberships.some((membership) => {
            const company = companies.find((c) => c.company_id === membership.company_id);
            return company?.company_type === 'Patrocinador' || company?.company_type === 'Sponsor';
        });
        const matchEntityType = entityTypeFilter
            ? (
                entityTypeFilter === 'empresa'
                    ? hasEmpresaMembership
                    : entityTypeFilter === 'patrocinador'
                        ? hasSponsorMembership
                        : userMemberships.length === 0
            )
            : true;

        return matchSearch && matchRole && matchStatus && matchEntityType && matchEmailValidation;
    });

    return (
        <div className="space-y-6">
            {resetNotification && (
                <div className={`px-4 py-3 rounded-xl text-sm font-medium border ${resetNotification.type === 'success'
                        ? 'bg-green-50 border-green-200 text-green-700'
                        : 'bg-red-50 border-red-200 text-red-600'
                    }`}>
                    {resetNotification.message}
                </div>
            )}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
    {/* Título y Descripción */}
    <div>
        <h1 className="text-3xl font-bold text-slate-900 mb-1">Cuentas y Vinculaciones</h1>
        <p className="text-slate-500">Administra los usuarios registrados, sus roles y los permisos de acceso a empresas.</p>
    </div>
    
    {/* ✅ BOTONES AGRUPADOS EN UN MISMO CONTAINER */}
    <div className="flex items-center gap-2">
        <button
            onClick={handleResetFilters}
            disabled={!searchTerm && !roleFilter && !statusFilter && !entityTypeFilter && !emailValidationFilter}
            className="bg-white border border-slate-200 text-slate-600 px-4 py-2.5 rounded-xl text-sm font-bold shadow-sm hover:bg-slate-50 hover:border-slate-300 flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Limpiar todos los filtros"
        >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            Limpiar Filtros
        </button>

        <button
            onClick={() => refreshAccounts()}
            className="bg-[#7400b8] border border-[#7400b8] text-white px-4 py-2.5 rounded-xl text-sm font-bold shadow-sm hover:bg-[#5e00a3] flex items-center gap-2 transition-colors"
        >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refrescar Datos
        </button>
    </div>
</div>

            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden animate-fade-in">
                <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-4">

                    {/* Select Dinámico de Roles */}
                    <div className="flex gap-3 w-full sm:w-auto flex-wrap">
                        <select
                            value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}
                            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-[#7400b8] bg-white text-slate-600 shadow-sm cursor-pointer"
                        >
                            <option value="">Todos los Roles</option>
                            {availableRoles.map(role => (
                                <option key={role} value={role}>{role}</option>
                            ))}
                        </select>

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-[#7400b8] bg-white text-slate-600 shadow-sm cursor-pointer"
                        >
                            <option value="">Todas las Cuentas</option>
                            <option value="active">Activas</option>
                            <option value="inactive">Suspendidas</option>
                        </select>

                        <select
                            value={entityTypeFilter}
                            onChange={(e) => setEntityTypeFilter(e.target.value)}
                            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-[#7400b8] bg-white text-slate-600 shadow-sm cursor-pointer"
                        >
                            <option value="">Todas las Entidades</option>
                            <option value="empresa">Con Empresa</option>
                            <option value="patrocinador">Con Patrocinador</option>
                            <option value="sin_entidad">Sin Entidad</option>
                        </select>

                        <select
                            value={emailValidationFilter}
                            onChange={(e) => setEmailValidationFilter(e.target.value)}
                            className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-[#7400b8] bg-white text-slate-600 shadow-sm cursor-pointer"
                        >
                            <option value="">Todos los Correos</option>
                            <option value="validated">Mail Validado</option>
                            <option value="not_validated">Sin Validar</option>
                        </select>


                    </div>

                    <div className="relative w-full sm:w-96">
                        <svg className="absolute left-4 top-3 w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                        <input
                            type="text"
                            placeholder="Buscar por nombre, correo o RUT..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] bg-white transition-all shadow-sm"
                        />
                    </div>
                </div>

                <div className="overflow-x-auto min-h-75">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center p-12">
                            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#7400b8] mb-4"></div>
                            <p className="text-slate-500 font-medium">Cargando cuentas...</p>
                        </div>
                    ) : (
                        <table className="w-full text-left text-sm">
                            <thead className="bg-white text-slate-400 font-bold uppercase text-[10px] tracking-widest border-b border-slate-100">
                                <tr>
                                    <th className="px-6 py-5">Usuario</th>
                                    <th className="px-6 py-5">Tipo de Cuenta</th>
                                    <th className="px-6 py-5">Empresas Asignadas (Rol)</th>
                                    <th className="px-6 py-5 text-center">Estado</th>
                                    <th className="px-6 py-5 text-right">Controles</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                                {filteredUsers.map(user => {
                                    const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email.split('@')[0];
                                    const rawRut = user.rut ? user.rut.trim() : 'Sin RUT';
                                    const userRole = user.account_type || 'Usuario';
                                    const initials = fullName.substring(0, 2).toUpperCase();
                                    const isVerified = user.email_verified_at !== null;
                                    const isActive = user.is_active !== false;

                                    // Usamos el arreglo de memberships de la API en lugar del filtro antiguo
                                    const memberships = user.memberships || [];

                                    return (
                                        <tr key={user.account_id} className="hover:bg-slate-50/80 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-4">
                                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shadow-sm text-white ${userRole === 'SuperAdmin' ? 'bg-slate-800' :
                                                            memberships.length > 0 ? 'bg-[#7400b8]' : 'bg-[#5390d9]'
                                                        }`}>
                                                        {initials}
                                                    </div>
                                                    <div>
                                                        <p className="text-slate-900 font-bold capitalize">{fullName}</p>
                                                        <div className="flex items-center gap-2 mt-0.5">
                                                            <p className="text-[10px] font-mono text-slate-400 bg-slate-100 px-1.5 rounded">{rawRut}</p>
                                                            <p className="text-xs text-slate-500 font-normal">{user.email}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`px-3 py-1.5 rounded-lg text-[10px] uppercase font-bold tracking-wider border ${userRole === 'SuperAdmin' ? 'bg-slate-800 text-white border-slate-800' :
                                                        'bg-slate-100 text-slate-600 border-slate-200'
                                                    }`}>
                                                    {userRole}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                {memberships.length > 0 ? (
                                                    <div className="flex flex-wrap gap-2">
                                                        {memberships.map((membership, index) => {
                                                            // Buscamos detalles en companies para color si lo queremos (Patrocinador vs Empresa)
                                                            const companyDetails = companies.find(c => c.company_id === membership.company_id);
                                                            const isSponsor = companyDetails?.company_type === 'Patrocinador' || companyDetails?.company_type === 'Sponsor';

                                                            return (
                                                                <div key={index} className="flex flex-col gap-1 bg-white border border-slate-200 rounded-lg px-2.5 py-2 shadow-sm" title={companyDetails?.company_name || membership.company_name}>
                                                                    <div className="flex items-center gap-1.5">
                                                                        <div className={`w-4 h-4 rounded flex justify-center items-center text-[8px] font-bold text-white ${isSponsor ? 'bg-[#7400b8]' : 'bg-[#5390d9]'}`}>
                                                                            {membership.company_name.substring(0, 1).toUpperCase()}
                                                                        </div>
                                                                        <span className="font-bold text-slate-700 text-[10px] truncate max-w-30">{membership.company_name}</span>
                                                                    </div>
                                                                    <span className="text-[8px] text-slate-400 font-bold uppercase tracking-wider bg-slate-50 border border-slate-100 px-1 py-0.5 rounded inline-block w-fit">
                                                                        {membership.role.replace(/_/g, ' ')}
                                                                    </span>
                                                                </div>
                                                            )
                                                        })}
                                                    </div>
                                                ) : (
                                                    <span className="italic text-slate-400 text-xs bg-slate-50 px-2 py-1 rounded-md border border-slate-100">Sin empresa vinculada</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex flex-col gap-1 items-center">
                                                    {/* Email verification status */}
                                                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border ${isVerified ? 'bg-emerald-50 border-emerald-100' : 'bg-amber-50 border-amber-100'}`} title={isVerified ? `Verificado el: ${new Date(user.email_verified_at!).toLocaleDateString()}` : 'Falta verificar correo'}>
                                                        <div className={`w-1.5 h-1.5 rounded-full ${isVerified ? 'bg-emerald-500' : 'bg-amber-500'}`}></div>
                                                        <span className={`text-[9px] font-bold uppercase tracking-wider ${isVerified ? 'text-emerald-700' : 'text-amber-700'}`}>
                                                            {isVerified ? 'Mail Validado' : 'Sin Validar'}
                                                        </span>
                                                    </div>
                                                    {/* Account Active status */}
                                                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border ${isActive ? 'bg-blue-50 border-blue-100' : 'bg-red-50 border-red-100'}`}>
                                                        <div className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-blue-500' : 'bg-red-500'}`}></div>
                                                        <span className={`text-[9px] font-bold uppercase tracking-wider ${isActive ? 'text-blue-700' : 'text-red-700'}`}>
                                                            {isActive ? 'Activo' : 'Suspendido'}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 flex justify-end gap-2">
                                                <button
                                                    onClick={() => handleResetPassword(user.email)}
                                                    disabled={resettingEmail === user.email}
                                                    className="p-2 text-slate-400 hover:text-[#5390d9] hover:bg-[#5390d9]/10 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                                    title="Enviar reseteo de contraseña"
                                                >
                                                    {resettingEmail === user.email
                                                        ? <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" /></svg>
                                                        : <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" /></svg>
                                                    }
                                                </button>
                                                <button
                                                    onClick={() => handleToggleStatus(user.account_id, isActive)}
                                                    disabled={togglingAccountId === user.account_id}
                                                    className={`p-2 text-slate-400 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${isActive ? 'hover:text-red-500 hover:bg-red-50' : 'hover:text-emerald-500 hover:bg-emerald-50'}`}
                                                    title={isActive ? "Desactivar cuenta" : "Activar cuenta"}
                                                >
                                                    {togglingAccountId === user.account_id ? (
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

                                {filteredUsers.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="px-6 py-16 text-center">
                                            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                                <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                                            </div>
                                            <p className="text-slate-500 font-medium">No se encontraron usuarios {searchTerm ? `para "${searchTerm}"` : ''}.</p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
};