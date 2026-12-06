import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { jwtDecode } from 'jwt-decode'; // <-- IMPORTAMOS JWT DECODE
import Navbar from '../../components/NavBar';
import { useAuth } from '../../context/useAuth';
import { apiService } from '../../services/api';

// --- INTERFAZ DEL TOKEN ---
interface DecodedToken {
    accountId?: string;
    id?: string;
    sub?: string;
    [key: string]: unknown;
}

export const SettingsPage = () => {
    useEffect(() => {
        document.title = "Configuración";
    }, []);

    const navigate = useNavigate();
    const { user, token } = useAuth();

    const [activeTab, setActiveTab] = useState<'personal' | 'security'>('personal');
    const [isLoading, setIsLoading] = useState(false);
    
    // Toast
    const [showToast, setShowToast] = useState(false);
    const [toastMessage, setToastMessage] = useState('');

    // --- FORMULARIO: DATOS PERSONALES ---
    const initialFirstName = user?.name?.split(' ')[0] || '';
    const initialLastName = user?.name?.split(' ').slice(1).join(' ') || '';

    const [firstName, setFirstName] = useState(initialFirstName);
    const [lastName, setLastName] = useState(initialLastName);
    const [rut, setRut] = useState(user?.rut);

    // --- FORMULARIO: SEGURIDAD ---
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    // Prevenir acceso sin token
    useEffect(() => {
        if (!token) {
            navigate('/login');
        }
    }, [token, navigate]);

    // OBTENER INFORMACIÓN DE LA CUENTA DESDE LA API
    useEffect(() => {
        const fetchPersonalData = async () => {
            if (!token) return;
            try {
                const response = await apiService.getAccountMe();
                const data = response.data || response;
                
                const apiFirstName = data.first_name || data.person?.firstName;
                const apiLastName = data.last_name || data.person?.lastName;
                const apiRut = data.rut || data.person?.rut;
                
                if (apiFirstName) setFirstName(apiFirstName);
                if (apiLastName) setLastName(apiLastName);
                if (apiRut) setRut(apiRut);
            } catch (error) {
                console.error("Error al cargar los datos personales:", error);
            }
        };

        fetchPersonalData();
    }, [token]);

    const showNotification = (message: string) => {
        setToastMessage(message);
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
    };

    const handleSavePersonalData = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!token) {
            showNotification('❌ Error: No hay sesión activa.');
            return;
        }

        // EXTRAEMOS EL ID REAL DESDE EL JWT
        let realAccountId = user?.accountId;
        try {
            const decodedToken = jwtDecode<DecodedToken>(token);
            realAccountId = decodedToken.accountId || decodedToken.id || decodedToken.sub || realAccountId;
        } catch (err) {
            console.error("Error decodificando token:", err);
        }

        if (!realAccountId) {
            showNotification('❌ Error: No se pudo identificar el ID de la cuenta en el token.');
            return;
        }

        setIsLoading(true);
        try {
            // USAMOS EL ID EXTRAÍDO DEL TOKEN
            await apiService.updatePersonalData(realAccountId, { firstName, lastName });
            showNotification('✅ Datos personales actualizados con éxito.');
        } catch (error) {
            console.error("Error al actualizar datos:", error);
            showNotification('❌ Error al actualizar los datos personales.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleSavePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword !== confirmPassword) {
            showNotification('⚠️ Las contraseñas nuevas no coinciden.');
            return;
        }
        
        setIsLoading(true);
        try {
            await apiService.changePassword({ 
                currentPassword, 
                newPassword 
            });
            showNotification('✅ Contraseña actualizada correctamente.');
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch (error) {
            console.error("Error al cambiar contraseña:", error);
            showNotification('❌ Error al cambiar la contraseña. Verifica tu contraseña actual.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-20">
            <Navbar />

            {/* Toast Notification */}
            {showToast && (
                <div className="fixed top-24 right-6 z-50 animate-slide-in-right">
                    <div className="bg-slate-800 text-white px-6 py-3 rounded-xl shadow-lg shadow-slate-800/30 flex items-center gap-3">
                        <span className="text-lg">{toastMessage.split(' ')[0]}</span>
                        <span className="font-medium text-sm">{toastMessage.slice(2)}</span>
                    </div>
                </div>
            )}

            <div className="max-w-6xl mx-auto px-6 pt-28">
                
                {/* --- BOTÓN DE VOLVER --- */}
                <div className="mb-6">
                    <button
                        onClick={() => navigate(-1)}
                        className="inline-flex items-center text-slate-500 hover:text-[#7400b8] transition-colors font-medium group"
                    >
                        <svg className="w-5 h-5 mr-2 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        Volver
                    </button>
                </div>

                <div className="mb-8">
                    <h1 className="text-3xl md:text-4xl font-bold bg-linear-to-r from-[#7400b8] to-[#5390d9] bg-clip-text text-transparent mb-2 pb-1">
                        Configuración de la Cuenta
                    </h1>
                    <p className="text-slate-500 font-medium">Administra tus datos personales y opciones de seguridad.</p>
                </div>

                <div className="flex flex-col md:flex-row gap-8 relative z-10 animate-fade-in">
                    
                    {/* Sidebar de pestañas */}
                    <div className="w-full md:w-64 shrink-0 flex flex-col gap-2">
                        <button
                            onClick={() => setActiveTab('personal')}
                            className={`flex items-center gap-3 px-5 py-3.5 rounded-xl font-bold text-sm transition-all border ${
                                activeTab === 'personal'
                                    ? 'bg-white text-[#7400b8] border-slate-200 shadow-sm'
                                    : 'bg-transparent text-slate-500 border-transparent hover:bg-slate-200/50 hover:text-slate-700'
                            }`}
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                            Datos Personales
                        </button>

                        <button
                            onClick={() => setActiveTab('security')}
                            className={`flex items-center gap-3 px-5 py-3.5 rounded-xl font-bold text-sm transition-all border ${
                                activeTab === 'security'
                                    ? 'bg-white text-[#7400b8] border-slate-200 shadow-sm'
                                    : 'bg-transparent text-slate-500 border-transparent hover:bg-slate-200/50 hover:text-slate-700'
                            }`}
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                            Seguridad
                        </button>
                    </div>

                    {/* Contenido del Formulario */}
                    <div className="flex-1 bg-white rounded-3xl border border-slate-200 shadow-sm p-8 md:p-10 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-linear-to-br from-[#72efdd]/10 to-transparent rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
                        
                        {activeTab === 'personal' && (
                            <div className="animate-fade-in relative z-10">
                                <h2 className="text-2xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                                    <span className="w-1.5 h-6 bg-[#7400b8] rounded-full" />
                                    Información Personal
                                </h2>

                                <form onSubmit={handleSavePersonalData} className="space-y-6 max-w-xl">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Nombre</label>
                                            <input
                                                type="text"
                                                required
                                                value={firstName}
                                                onChange={(e) => setFirstName(e.target.value)}
                                                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all text-slate-700"
                                                placeholder="Tu nombre"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Apellido</label>
                                            <input
                                                type="text"
                                                required
                                                value={lastName}
                                                onChange={(e) => setLastName(e.target.value)}
                                                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all text-slate-700"
                                                placeholder="Tu apellido"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2 opacity-60">
                                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">RUT (No editable)</label>
                                        <input
                                            type="text"
                                            disabled
                                            value={rut}
                                            className="w-full px-4 py-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 cursor-not-allowed"
                                        />
                                    </div>
                                    
                                    <div className="space-y-2 opacity-60">
                                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Correo Electrónico (No editable)</label>
                                        <input
                                            type="email"
                                            disabled
                                            value={user?.email || 'usuario@correo.com'}
                                            className="w-full px-4 py-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 cursor-not-allowed"
                                        />
                                    </div>

                                    <div className="pt-4">
                                        <button
                                            type="submit"
                                            disabled={isLoading}
                                            className="px-8 py-3 rounded-xl bg-linear-to-r from-[#7400b8] to-[#5e60ce] text-white font-bold hover:shadow-lg hover:shadow-[#7400b8]/30 transition-all disabled:opacity-70 flex items-center gap-2"
                                        >
                                            {isLoading ? 'Guardando...' : 'Guardar Cambios'}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        )}

                        {activeTab === 'security' && (
                            <div className="animate-fade-in relative z-10">
                                <h2 className="text-2xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                                    <span className="w-1.5 h-6 bg-[#5390d9] rounded-full" />
                                    Cambiar Contraseña
                                </h2>

                                <form onSubmit={handleSavePassword} className="space-y-6 max-w-xl">
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Contraseña Actual</label>
                                        <input
                                            type="password"
                                            required
                                            value={currentPassword}
                                            onChange={(e) => setCurrentPassword(e.target.value)}
                                            className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-[#5390d9]/20 focus:border-[#5390d9] outline-none transition-all text-slate-700"
                                            placeholder="••••••••"
                                        />
                                    </div>
                                    
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Nueva Contraseña</label>
                                        <input
                                            type="password"
                                            required
                                            minLength={8}
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-[#5390d9]/20 focus:border-[#5390d9] outline-none transition-all text-slate-700"
                                            placeholder="••••••••"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Confirmar Nueva Contraseña</label>
                                        <input
                                            type="password"
                                            required
                                            minLength={8}
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            className={`w-full px-4 py-3 rounded-xl bg-slate-50 border outline-none transition-all text-slate-700 ${
                                                confirmPassword && newPassword !== confirmPassword 
                                                ? 'border-red-400 focus:ring-2 focus:ring-red-400/20' 
                                                : 'border-slate-200 focus:ring-2 focus:ring-[#5390d9]/20 focus:border-[#5390d9]'
                                            }`}
                                            placeholder="••••••••"
                                        />
                                        {confirmPassword && newPassword !== confirmPassword && (
                                            <p className="text-xs font-bold text-red-500 mt-1 ml-1">Las contraseñas no coinciden</p>
                                        )}
                                    </div>

                                    <div className="pt-4">
                                        <button
                                            type="submit"
                                            disabled={isLoading || (newPassword !== confirmPassword)}
                                            className="px-8 py-3 rounded-xl bg-linear-to-r from-[#5390d9] to-[#4ea8de] text-white font-bold hover:shadow-lg hover:shadow-[#5390d9]/30 transition-all disabled:opacity-70 flex items-center gap-2"
                                        >
                                            {isLoading ? 'Actualizando...' : 'Actualizar Contraseña'}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <style>{`
                @keyframes slide-in-right {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
                .animate-slide-in-right { animation: slide-in-right 0.3s ease-out forwards; }
                
                @keyframes fade-in {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in { animation: fade-in 0.4s ease-out forwards; }
            `}</style>
        </div>
    );
};