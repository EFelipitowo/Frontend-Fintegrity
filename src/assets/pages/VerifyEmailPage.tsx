import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';

type VerifyState = 'loading' | 'success' | 'error';

import { API_URL as API_BASE_URL } from '../../services/api';

export const VerifyEmailPage = () => {
    useEffect(() => {
        document.title = "Verificar Correo | Cooper Integrator";
    }, []);
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const token = useMemo(() => searchParams.get('token') ?? '', [searchParams]);
    const email = useMemo(() => searchParams.get('email') ?? '', [searchParams]);

    const [status, setStatus] = useState<VerifyState>('loading');
    const [message, setMessage] = useState('Estamos verificando tu cuenta. Un momento por favor...');

    useEffect(() => {
        let cancelled = false;

        async function verify() {
            if (!token) {
                if (!cancelled) {
                    setStatus('error');
                    setMessage('El enlace no es válido o no contiene un token de verificación.');
                }
                return;
            }

            try {
                const response = await fetch(`${API_BASE_URL}/auth/verify-email`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ token })
                });

                const data = await response.json();

                if (!response.ok || !data?.success) {
                    throw new Error(data?.message ?? 'No se pudo verificar el correo. Es posible que el enlace haya expirado.');
                }

                if (!cancelled) {
                    setStatus('success');
                    setMessage('Tu correo ha sido verificado correctamente.');
                    // Redirige al login (ajusta la ruta '/' o '/login' según tu router)
                    setTimeout(() => navigate('/'), 3000); 
                }
            } catch (error) {
                if (!cancelled) {
                    setStatus('error');
                    setMessage(error instanceof Error ? error.message : 'Ocurrió un error en la verificación.');
                }
            }
        }

        verify();

        return () => {
            cancelled = true;
        };
    }, [token, navigate]);

    async function handleResend() {
        if (!email) {
            setMessage('No tenemos tu correo registrado en este enlace. Por favor, intenta registrarte o iniciar sesión nuevamente.');
            return;
        }

        try {
            setStatus('loading');
            setMessage('Enviando un nuevo correo...');
            
            const response = await fetch(`${API_BASE_URL}/auth/resend-verification`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email })
            });

            const data = await response.json();

            if (!response.ok || !data?.success) {
                throw new Error(data?.message ?? 'No se pudo reenviar el correo.');
            }

            setStatus('error'); // Lo mantenemos en la vista de error para que vea el botón de volver, pero con mensaje de éxito
            setMessage('✅ Te hemos enviado un nuevo correo de verificación. Revisa tu bandeja de entrada.');
        } catch (error) {
            setStatus('error');
            setMessage(error instanceof Error ? error.message : 'Error al reenviar el correo.');
        }
    }

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center relative overflow-hidden font-sans p-4">
            
            {/* --- FONDOS DIFUMINADOS --- */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
                <div className="absolute -top-[20%] -left-[10%] w-150 h-150 bg-[#48bfe3] opacity-20 rounded-full blur-3xl"></div>
                <div className="absolute bottom-[0%] -right-[10%] w-150 h-150 bg-[#6930c3] opacity-15 rounded-full blur-3xl"></div>
            </div>

            <div className="w-full max-w-md bg-white/90 backdrop-blur-xl rounded-3xl shadow-2xl border border-slate-100 p-8 sm:p-12 relative z-10 text-center animate-fade-in">
                
                {/* ICONO DINÁMICO SEGÚN ESTADO */}
                <div className="flex justify-center mb-6">
                    {status === 'loading' && (
                        <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#7400b8]"></div>
                        </div>
                    )}
                    
                    {status === 'success' && (
                        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                        </div>
                    )}

                    {status === 'error' && (
                        <div className="w-16 h-16 rounded-full bg-red-100 text-red-500 flex items-center justify-center shadow-lg shadow-red-500/20">
                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </div>
                    )}
                </div>

                {/* TEXTOS */}
                <h2 className="text-2xl font-bold text-slate-900 mb-3">
                    {status === 'loading' ? 'Verificando...' : status === 'success' ? '¡Cuenta Verificada!' : 'Verificación Fallida'}
                </h2>
                <p className={`text-sm mb-8 ${status === 'success' ? 'text-emerald-600 font-medium' : 'text-slate-500'}`}>
                    {message}
                </p>

                {/* ACCIONES */}
                {status === 'success' && (
                    <div className="flex flex-col gap-3 animate-fade-in">
                        <div className="text-xs text-slate-400 mb-2">Serás redirigido automáticamente en unos segundos...</div>
                        <Link 
                            to="/" 
                            className="w-full py-3.5 rounded-xl bg-linear-to-r from-[#7400b8] to-[#6930c3] text-white font-bold hover:shadow-lg transition-all inline-block"
                        >
                            Ir al Login ahora
                        </Link>
                    </div>
                )}

                {status === 'error' && (
                    <div className="flex flex-col gap-3 animate-fade-in">
                        {email && (
                            <button 
                                onClick={handleResend}
                                className="w-full py-3.5 rounded-xl bg-linear-to-r from-[#7400b8] to-[#6930c3] text-white font-bold hover:shadow-lg transition-all"
                            >
                                Reenviar enlace
                            </button>
                        )}
                        <Link 
                            to="/" 
                            className="w-full py-3.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-all inline-block"
                        >
                            Volver al inicio
                        </Link>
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
        </div>
    );
};