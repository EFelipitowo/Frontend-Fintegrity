import { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { apiService } from '../services/api';

const Navbar = () => {
    const [open, setOpen] = useState(false);
    const [profileOpen, setProfileOpen] = useState(false);
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const dropdownRef = useRef<HTMLDivElement>(null);

    // NUEVO ESTADO: Para almacenar el ID de la empresa del usuario logueado
    const [userCompanyId, setUserCompanyId] = useState<string | null>(null);

    const isSuperAdmin = user?.platformRole?.toLowerCase() === 'superadmin';

    const links = [
        ...(isSuperAdmin ? [{ label: 'Empresas', to: '/companies' }] : []),
        { label: 'Patrocinadores', to: '/patrocinadores' },
        { label: 'Convocatorias', to: '/convocatorias' },
    ];

    // Cerrar el dropdown al hacer click afuera
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setProfileOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // NUEVO EFECTO: Buscar el Company ID si el usuario está logueado y es tipo "company"
    useEffect(() => {
        const fetchUserCompany = async () => {
            if (user && user.role === 'company') {
                try {
                    const response = await apiService.getAccountCompanies();
                    const data = response.data || response;
                    const companies = Array.isArray(data) ? data : data.items || [];

                    if (companies.length > 0) {
                        setUserCompanyId(companies[0].company_id || companies[0].id);
                    }
                } catch (error) {
                    console.error("Error al buscar la empresa del usuario para el Navbar:", error);
                }
            }
        };

        fetchUserCompany();
    }, [user]);

    const handleLogout = () => {
        logout();
        setProfileOpen(false);
        setUserCompanyId(null); // Limpiamos el estado al salir
        navigate('/');
    };

    // Determina la ruta del perfil
    const getProfileRoute = () => {
        if (!user) return '/';

        if (user.role === 'company') {
            // Si ya cargó el ID de la empresa, lo usamos; si no, mandamos al onboarding
            return userCompanyId ? `/profile/${userCompanyId}` : `/onboarding`;
        }

        // Ruta para patrocinadores (asumiendo que sigue usando el accountId)
        return `/patrocinador/${user.accountId}`;
    };

    return (
        <nav className="fixed top-0 w-full z-50 backdrop-blur-md bg-white/80 border-b border-slate-200 transition-all duration-300">
            <div className="max-w-9xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-20">

                    {/* Logo - Ahora es un <div> sin redirección */}
                    <div className="flex items-center">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-linear-to-br from-[#6930c3] to-[#5390d9] flex items-center justify-center text-white font-bold overflow-hidden">
                                <img
                                    src="/favicon.svg"
                                    alt="Logo"
                                    width={24}
                                    height={24}
                                    className="w-6 h-6 object-contain"
                                />
                            </div>
                            <span className="font-bold text-xl tracking-tight text-slate-800 whitespace-nowrap">
                                Cooper <span className="text-transparent bg-clip-text bg-linear-to-r from-[#6930c3] to-[#5390d9]">Integrator</span>
                                <span className="text-[#7400b8]">.</span>
                            </span>
                        </div>
                    </div>

                    {/* Links Desktop */}
                    <div className="hidden md:flex items-center space-x-8">
                        {links.map((item) => (
                            <Link
                                key={item.label}
                                to={item.to}
                                className="text-sm font-medium text-slate-600 hover:text-[#6930c3] transition-colors"
                            >
                                {item.label}
                            </Link>
                        ))}

                        {/* CTAs Desktop O Perfil */}
                        <div className="flex items-center gap-4 ml-4 pl-8 border-l border-slate-200">
                            {!user ? (
                                <>
                                    <Link
                                        to="/login"
                                        state={{ isLogin: true }}
                                        className="text-sm font-medium text-slate-600 hover:text-[#6930c3] transition-colors"
                                    >
                                        Iniciar sesión
                                    </Link>
                                    <Link
                                        to="/login"
                                        state={{ isLogin: false }}
                                        className="px-5 py-2.5 rounded-full bg-[#7400b8] text-white text-sm font-semibold hover:bg-[#6930c3] transition-all shadow-lg shadow-[#6930c3]/20"
                                    >
                                        Crear cuenta
                                    </Link>
                                </>
                            ) : (
                                <div className="relative" ref={dropdownRef}>
                                    <button
                                        onClick={() => setProfileOpen(!profileOpen)}
                                        className="flex items-center gap-2 p-1 pr-3 rounded-full border border-slate-200 hover:border-[#7400b8]/50 hover:bg-slate-50 transition-all focus:outline-none"
                                    >
                                        <div className="w-8 h-8 rounded-full bg-linear-to-r from-[#7400b8] to-[#5390d9] text-white flex items-center justify-center text-xs font-bold shadow-inner">
                                            {user.avatarInitials}
                                        </div>
                                        <span className="text-sm font-bold text-slate-700 max-w-25 truncate">
                                            {user.name}
                                        </span>
                                        <svg className={`w-4 h-4 text-slate-400 transition-transform ${profileOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                                    </button>

                                    {/* Dropdown de Perfil */}
                                    {profileOpen && (
                                        <div className="absolute right-0 mt-3 w-56 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 animate-fade-in origin-top-right">
                                            <div className="px-4 py-3 border-b border-slate-100 mb-1">
                                                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                                                    Cuenta {user.role === 'company' ? 'Empresa' : 'Patrocinador'}
                                                </p>
                                            </div>
                                            <Link
                                                to={getProfileRoute()}
                                                onClick={() => setProfileOpen(false)}
                                                className="flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:text-[#7400b8] hover:bg-slate-50 transition-colors"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                                                Mi Perfil
                                            </Link>
                                            <Link
                                                to="/settings"
                                                onClick={() => setProfileOpen(false)}
                                                className="flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:text-[#7400b8] hover:bg-slate-50 transition-colors"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                                Configuración
                                            </Link>
                                            {user?.platformRole === 'SuperAdmin' && (
                                                <>
                                                    <button
                                                        onClick={() => {
                                                            setProfileOpen(false);
                                                            navigate('/admin');
                                                        }}
                                                        className="flex items-center gap-3 w-full px-4 py-3 text-sm font-bold text-emerald-600 hover:bg-emerald-50 transition-colors"
                                                    >
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                                        </svg>
                                                        Panel de Administración
                                                    </button>
                                                    <div className="border-t border-slate-100 my-1"></div>
                                                </>
                                            )}
                                            <button
                                                onClick={handleLogout}
                                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
                                                Cerrar sesión
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Menú Hamburguesa (Móvil) */}
                    <div className="flex items-center md:hidden">
                        <button
                            onClick={() => setOpen(!open)}
                            className="text-slate-600 hover:text-[#6930c3] focus:outline-none transition-colors"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                {open ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                ) : (
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                                )}
                            </svg>
                        </button>
                    </div>
                </div>
            </div>

            {/* Menú Desplegable (Móvil) */}
            {open && (
                <div className="md:hidden bg-white border-t border-slate-100 shadow-xl">
                    <div className="flex flex-col px-4 pt-2 pb-6 space-y-1">
                        {/* Info de Usuario Móvil */}
                        {user && (
                            <div className="flex items-center gap-3 px-3 py-4 mb-2 border-b border-slate-100">
                                <div className="w-10 h-10 rounded-full bg-linear-to-r from-[#7400b8] to-[#5390d9] text-white flex items-center justify-center text-sm font-bold shadow-inner">
                                    {user.avatarInitials}
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-slate-800">{user.name}</p>
                                    <p className="text-xs text-slate-500 uppercase">{user.role}</p>
                                </div>
                            </div>
                        )}

                        {links.map((item) => (
                            <Link
                                key={item.label}
                                to={item.to}
                                onClick={() => setOpen(false)}
                                className="block px-3 py-3 text-base font-medium text-slate-700 hover:text-[#6930c3] hover:bg-slate-50 rounded-md transition-colors"
                            >
                                {item.label}
                            </Link>
                        ))}

                        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col gap-3 px-3">
                            {!user ? (
                                <>
                                    <Link
                                        to="/login"
                                        state={{ isLogin: true }}
                                        onClick={() => setOpen(false)}
                                        className="w-full py-2.5 text-center text-sm font-semibold text-slate-600 border border-slate-200 rounded-full hover:bg-slate-50 transition-colors"
                                    >
                                        Iniciar sesión
                                    </Link>
                                    <Link
                                        to="/login"
                                        state={{ isLogin: false }}
                                        onClick={() => setOpen(false)}
                                        className="w-full py-2.5 text-center text-sm font-semibold rounded-full bg-[#7400b8] text-white shadow-md hover:bg-[#6930c3] transition-colors"
                                    >
                                        Crear cuenta
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <Link
                                        to={getProfileRoute()}
                                        onClick={() => setOpen(false)}
                                        className="w-full py-2.5 text-center text-sm font-bold border-2 border-[#7400b8] text-[#7400b8] rounded-full hover:bg-[#7400b8]/5 transition-colors"
                                    >
                                        Mi Perfil
                                    </Link>
                                    <button
                                        onClick={handleLogout}
                                        className="w-full py-2.5 text-center text-sm font-semibold text-red-600 hover:bg-red-50 rounded-full transition-colors"
                                    >
                                        Cerrar sesión
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </nav>
    );
};

export default Navbar;