import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import { apiService } from '../../services/api';
import { jwtDecode } from 'jwt-decode';

// Interfaces estrictas para evitar 'any'
interface ClaimableCompany {
    company_id: string;
    company_name: string;
    company_rut: string | null;
    description: string | null;
    public_profile: Record<string, string> | null;
    created_at: string;
    account_id: string | null;
}

export const LoginPage = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { login, register, isLoading } = useAuth();

    const [isLogin, setIsLogin] = useState(location.state?.isLogin ?? true);
    const [error, setError] = useState<string | null>(null);
    const [isCheckingAccount, setIsCheckingAccount] = useState(false);
    
    // Controla si el registro fue exitoso para mostrar el mensaje
    const [registrationSuccess, setRegistrationSuccess] = useState(false);

    // Estados para el formulario
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState(''); 
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [rut, setRut] = useState('');

    useEffect(() => {
        document.title = isLogin ? "Iniciar Sesión | Cooper Integrator" : "Registrarse | Cooper Integrator";
    }, [isLogin]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        // Validación de contraseñas en el registro
        if (!isLogin && password !== confirmPassword) {
            setError('Las contraseñas no coinciden.');
            return;
        }

        try {
            if (isLogin) {
                await login(email, password);
                
                // --- INTERCEPTAR SUPER ADMIN ---
                const storedToken = localStorage.getItem('accessToken');
                if (storedToken) {
                    const decoded = jwtDecode<{platformRole?: string}>(storedToken);
                    if (decoded.platformRole === 'SuperAdmin') {
                        navigate('/companies'); 
                        return;
                    }
                }
                // --------------------------------------

                setIsCheckingAccount(true);

                try {
                    // A) Revisar si YA tiene empresas vinculadas a la cuenta
                    const result = await apiService.getAccountCompanies();
                    
                    // --- EXTRACCIÓN ROBUSTA DE LA LISTA DE EMPRESAS ---
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    let userCompanies: any[] = [];
                    if (result?.data?.data && Array.isArray(result.data.data)) {
                        userCompanies = result.data.data;
                    } else if (result?.data && Array.isArray(result.data)) {
                        userCompanies = result.data;
                    } else if (result?.items && Array.isArray(result.items)) {
                        userCompanies = result.items;
                    } else if (Array.isArray(result)) {
                        userCompanies = result;
                    }
                    
                    if (userCompanies.length > 0) {
                        const companyId = userCompanies[0].company_id || userCompanies[0].id;
                        
                        // --- CAPA ONBOARDING: Verificar si realmente completó el onboarding ---
                        try {
                            const latestRes = await apiService.getLatestOnboarding(companyId);
                            const latestOnboarding = latestRes?.latestOnboarding;
                            const requiresNew = latestRes?.requiresNewOnboarding ?? false;
                            const hasOnboarding = !!latestOnboarding && !requiresNew;

                            if (hasOnboarding) {
                                navigate(`/profile/${companyId}`);
                            } else {
                                navigate(`/onboarding?companyId=${companyId}`);
                            }
                        } catch (onboardingErr) {
                            console.error("Error al verificar onboarding:", onboardingErr);
                            navigate(`/onboarding?companyId=${companyId}`);
                        }
                        
                        return; // Cortamos ejecución aquí
                    }

                    // B) Si no tiene empresas, buscamos si hay alguna reclamable (Claim)
                    const claimableRes = await apiService.getClaimableCompaniesByEmail();
                    
                    // Extracción segura de empresas reclamables
                    let claimableCompanies: ClaimableCompany[] = [];
                    if (claimableRes?.data?.data?.companies) claimableCompanies = claimableRes.data.data.companies;
                    else if (claimableRes?.data?.companies) claimableCompanies = claimableRes.data.companies;
                    else if (claimableRes?.companies) claimableCompanies = claimableRes.companies;
                    else if (Array.isArray(claimableRes?.data?.data)) claimableCompanies = claimableRes.data.data;
                    else if (Array.isArray(claimableRes?.data)) claimableCompanies = claimableRes.data;
                    else if (Array.isArray(claimableRes)) claimableCompanies = claimableRes;

                    if (claimableCompanies.length > 0) {
                        // Ordenamos para tomar la más reciente
                        const mostRecent = claimableCompanies.sort((a, b) => {
                            const dateA = new Date(a.created_at).getTime();
                            const dateB = new Date(b.created_at).getTime();
                            return dateB - dateA;
                        })[0];

                        const companyIdToClaim = mostRecent.company_id;

                        if (companyIdToClaim) {
                            // Hacemos el claim
                            await apiService.claimCompanyByEmail({ companyId: companyIdToClaim });
                            console.log(`Empresa reclamada exitosamente: ${mostRecent.company_name} (ID: ${companyIdToClaim})`);
                            
                            // --- NUEVA LÓGICA DE REDIRECCIÓN BASADA EN ACCOUNT_ID Y ONBOARDING ---
                            if (mostRecent.account_id) {
                                try {
                                    const latestRes = await apiService.getLatestOnboarding(companyIdToClaim);
                                    const latestOnboarding = latestRes?.latestOnboarding;
                                    const requiresNew = latestRes?.requiresNewOnboarding ?? false;
                                    const hasOnboarding = !!latestOnboarding && !requiresNew;

                                    if (hasOnboarding) {
                                        navigate(`/profile/${companyIdToClaim}`);
                                    } else {
                                        navigate(`/onboarding?companyId=${companyIdToClaim}`);
                                    }
                                } catch (e) {
                                    console.error("Error verificando onboarding después de claim:", e);
                                    navigate(`/onboarding?companyId=${companyIdToClaim}`);
                                }
                            } else {
                                // Si no tenía un account_id, es primera vez que se vincula a alguien, va al onboarding
                                navigate(`/onboarding?companyId=${companyIdToClaim}`);
                            }
                            return; // Cortamos ejecución aquí
                        }
                    }

                    // C) Si no tiene empresa y tampoco reclamó nada, debe hacer el Onboarding
                    navigate('/onboarding');

                } catch (checkError) {
                    console.error("Error verificando empresas de la cuenta:", checkError);
                    // Por seguridad, si falla la verificación, lo mandamos a onboarding
                    navigate('/onboarding');
                }
                
            } else {
                // LLAMADA A LA API DE REGISTRO
                const signUpDTO = {
                    email,
                    password,
                    accountTypeId: 'type-company-id', // Siempre lo forzamos por detrás
                    person: { firstName, lastName, rut }
                };
                
                await register(signUpDTO);
                setRegistrationSuccess(true);
            }
        } catch (err: unknown) {
            let errorMessage = 'Ocurrió un error inesperado. Por favor, vuelve a intentarlo más tarde.';
            
            if (err instanceof Error) {
                if (err.message === 'Failed to fetch') {
                    errorMessage = 'Ocurrió un error de conexión con el servidor. Por favor, vuelve a intentarlo más tarde.';
                } else {
                    errorMessage = err.message;
                }
            }
            
            setError(errorMessage);
        } finally {
            setIsCheckingAccount(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center relative overflow-hidden font-sans p-4">

            {/* --- FONDOS DIFUMINADOS (Estilo Landing Page) --- */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
                <div className="absolute -top-[20%] -left-[10%] w-150 h-150 bg-[#48bfe3] opacity-20 rounded-full blur-3xl"></div>
                <div className="absolute bottom-[0%] -right-[10%] w-150 h-150 bg-[#6930c3] opacity-15 rounded-full blur-3xl"></div>
            </div>

            {/* --- CONTENEDOR PRINCIPAL (Glass Card) --- */}
            <div className="w-full max-w-md bg-white/90 backdrop-blur-xl rounded-3xl shadow-2xl border border-slate-100 p-8 sm:p-12 relative z-10 my-8">

                {registrationSuccess ? (
                    // --- VISTA DE ÉXITO DE REGISTRO ---
                    <div className="text-center animate-fade-in">
                        <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-emerald-100 text-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900 mb-3">
                            ¡Solicitud recibida!
                        </h2>
                        <p className="text-slate-500 text-sm mb-8 leading-relaxed">
                            Hemos creado tu cuenta, pero necesitamos verificar tu identidad. <br/><br/>
                            Se ha enviado un enlace de verificación a <strong>{email}</strong>. Por favor, <strong>revisa tu bandeja de entrada (o la carpeta de spam)</strong> para continuar.
                        </p>
                        <button
                            onClick={() => {
                                setRegistrationSuccess(false);
                                setIsLogin(true); // Cambiamos a login para cuando vuelva
                            }}
                            className="w-full py-3.5 rounded-xl border-2 border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-all"
                        >
                            Volver a Iniciar Sesión
                        </button>
                    </div>
                ) : (
                    // --- VISTA DE LOGIN / REGISTRO NORMAL ---
                    <>
                        <div className="flex justify-center mb-8">
                            <img 
                                src="/favicon.svg" 
                                alt="Logo" 
                                className="w-16 h-16 drop-shadow-xl hover:scale-105 transition-transform duration-300"
                            />
                        </div>

                        <div className="text-center mb-6">
                            <h2 className="text-3xl font-bold text-slate-900 mb-2">
                                {isLogin ? 'Bienvenido' : 'Crea tu cuenta'}
                            </h2>
                            <p className="text-slate-500 text-sm">
                                {isLogin
                                    ? 'Ingresa tus credenciales para acceder a tus matches.'
                                    : 'Únete a los fundadores que ya levantan capital inteligente.'}
                            </p>
                        </div>

                        {error && (
                            <div className="mb-6 p-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl text-center font-medium animate-fade-in">
                                {error}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4 transition-all duration-300">
                            {!isLogin && (
                                <div className="space-y-4 animate-fade-in">
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1 ml-1">Nombre</label>
                                            <input
                                                type="text"
                                                required={!isLogin}
                                                value={firstName}
                                                onChange={(e) => setFirstName(e.target.value)}
                                                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all text-slate-800"
                                                placeholder="Ej. Martín"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase mb-1 ml-1">Apellido</label>
                                            <input
                                                type="text"
                                                required={!isLogin}
                                                value={lastName}
                                                onChange={(e) => setLastName(e.target.value)}
                                                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all text-slate-800"
                                                placeholder="Ej. Pérez"
                                            />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1 ml-1">RUT Personal</label>
                                        <input
                                            type="text"
                                            required={!isLogin}
                                            value={rut}
                                            onChange={(e) => setRut(e.target.value)}
                                            className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all text-slate-800"
                                            placeholder="12345678-9"
                                        />
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1 ml-1">Correo Electrónico</label>
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all text-slate-800"
                                    placeholder="tu@correo.com"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1 ml-1">Contraseña</label>
                                <input
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all text-slate-800 tracking-widest"
                                    placeholder="••••••••"
                                />
                            </div>

                            {!isLogin && (
                                <div className="animate-fade-in">
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1 ml-1">Confirmar Contraseña</label>
                                    <input
                                        type="password"
                                        required={!isLogin}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        className={`w-full px-4 py-3 rounded-xl bg-slate-50 border transition-all text-slate-800 focus:outline-none tracking-widest ${
                                            confirmPassword && password !== confirmPassword 
                                                ? 'border-red-400 focus:ring-2 focus:ring-red-400/20' 
                                                : 'border-slate-200 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20'
                                        }`}
                                        placeholder="••••••••"
                                    />
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={isLoading || isCheckingAccount || (!isLogin && password !== confirmPassword)}
                                className="w-full py-3.5 mt-4 rounded-xl bg-linear-to-r from-[#7400b8] to-[#6930c3] text-white font-bold text-lg hover:shadow-lg disabled:opacity-70 transition-all flex items-center justify-center gap-2"
                            >
                                {isLoading || isCheckingAccount 
                                    ? <span className="animate-pulse">Procesando...</span> 
                                    : (isLogin ? 'Ingresar a mi cuenta' : 'Comenzar ahora')
                                }
                            </button>
                        </form>

                        <div className="mt-6 flex items-center justify-between gap-3 text-sm text-slate-500">
                            <div>
                                {isLogin && (
                                    <Link
                                        to="/reset-password"
                                        className="font-semibold text-[#6930c3] hover:text-[#7400b8] hover:underline transition-all"
                                    >
                                        ¿Olvidaste tu contraseña?
                                    </Link>
                                )}
                            </div>

                            <p className="text-right">
                                {isLogin ? '¿Aún no tienes cuenta?' : '¿Ya tienes una cuenta?'}{' '}
                                <button
                                    onClick={() => {
                                        setIsLogin(!isLogin);
                                        setError(null);
                                        setConfirmPassword(''); // Limpiar el estado visual de las contraseñas
                                    }}
                                    className="font-bold text-[#6930c3] hover:text-[#7400b8] hover:underline transition-all"
                                >
                                    {isLogin ? 'Regístrate' : 'Inicia Sesión'}
                                </button>
                            </p>
                        </div>
                    </>
                )}
            </div>

            <style>{`
                .animate-fade-in { animation: fadeIn 0.4s ease-out forwards; }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
            `}</style>
        </div>
    );
};