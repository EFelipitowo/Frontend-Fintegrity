import { useState, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { API_URL } from '../../services/api';

type PageState = 'form' | 'loading' | 'success' | 'error';

export const ResetPasswordPage = () => {
    const [searchParams] = useSearchParams();
    const token = useMemo(() => searchParams.get('token') ?? '', [searchParams]);
    const hasToken = Boolean(token);

    const [pageState, setPageState] = useState<PageState>('form');
    const [email, setEmail] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [formError, setFormError] = useState<string | null>(null);
    const [serverMessage, setServerMessage] = useState('');

    const passwordsMatch = confirmPassword === '' || newPassword === confirmPassword;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError(null);

        setPageState('loading');

        try {
            if (!hasToken) {
                if (!email.trim()) {
                    setPageState('form');
                    setFormError('Debes ingresar un correo electrónico.');
                    return;
                }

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

                setPageState('success');
                return;
            }

            if (newPassword !== confirmPassword) {
                setPageState('form');
                setFormError('Las contraseñas no coinciden.');
                return;
            }

            if (newPassword.length < 8) {
                setPageState('form');
                setFormError('La contraseña debe tener al menos 8 caracteres.');
                return;
            }

            const response = await fetch(`${API_URL}/auth/reset-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, newPassword }),
            });

            const contentType = response.headers.get('content-type');
            const data = contentType?.includes('application/json')
                ? await response.json()
                : { message: await response.text() };

            if (!response.ok) {
                throw new Error(data?.message || data?.error || 'No se pudo restablecer la contraseña.');
            }

            setPageState('success');
        } catch (err) {
            setServerMessage(err instanceof Error ? err.message : 'Ocurrió un error inesperado.');
            setPageState('error');
        }
    };

    return (
        <div className="min-h-screen bg-linear-to-br from-slate-50 via-purple-50 to-slate-100 flex flex-col items-center justify-center p-4">
            <div className="w-full max-w-md bg-white/80 backdrop-blur-sm rounded-3xl shadow-xl border border-white/60 p-8">

                {/* Logo */}
                <div className="flex justify-center mb-6">
                    <img
                        src="/favicon.svg"
                        alt="Logo"
                        className="w-16 h-16 drop-shadow-xl hover:scale-105 transition-transform duration-300"
                    />
                </div>

                {/* --- FORM STATE --- */}
                {(pageState === 'form' || pageState === 'loading') && (
                    <>
                        <div className="text-center mb-6">
                            <h2 className="text-3xl font-bold text-slate-900 mb-2">
                                {hasToken ? 'Nueva contraseña' : 'Recuperar contraseña'}
                            </h2>
                            <p className="text-slate-500 text-sm">
                                {hasToken
                                    ? 'Ingresa y confirma tu nueva contraseña para recuperar el acceso a tu cuenta.'
                                    : 'Ingresa tu correo y te enviaremos un enlace para restablecer tu contraseña.'}
                            </p>
                        </div>

                        {formError && (
                            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-xl text-center font-medium">
                                {formError}
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4">
                            {!hasToken ? (
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1 ml-1">
                                        Correo Electrónico
                                    </label>
                                    <input
                                        type="email"
                                        required
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        disabled={pageState === 'loading'}
                                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all text-slate-800 disabled:opacity-60"
                                        placeholder="tu@correo.com"
                                        autoComplete="email"
                                    />
                                </div>
                            ) : (
                                <>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1 ml-1">
                                            Nueva Contraseña
                                        </label>
                                        <input
                                            type="password"
                                            required
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            disabled={pageState === 'loading'}
                                            className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20 outline-none transition-all text-slate-800 disabled:opacity-60"
                                            placeholder="••••••••"
                                            autoComplete="new-password"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1 ml-1">
                                            Confirmar Contraseña
                                        </label>
                                        <input
                                            type="password"
                                            required
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            disabled={pageState === 'loading'}
                                            className={`w-full px-4 py-3 rounded-xl bg-slate-50 border transition-all text-slate-800 focus:outline-none disabled:opacity-60 ${
                                                !passwordsMatch
                                                    ? 'border-red-400 focus:ring-2 focus:ring-red-400/20'
                                                    : 'border-slate-200 focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20'
                                            }`}
                                            placeholder="••••••••"
                                            autoComplete="new-password"
                                        />
                                        {!passwordsMatch && (
                                            <p className="text-xs text-red-500 mt-1 ml-1">Las contraseñas no coinciden.</p>
                                        )}
                                    </div>
                                </>
                            )}

                            <button
                                type="submit"
                                disabled={pageState === 'loading' || (hasToken && !passwordsMatch)}
                                className="w-full py-3 px-6 rounded-xl bg-[#7400b8] hover:bg-[#6200a0] text-white font-semibold transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed mt-2"
                            >
                                {pageState === 'loading' ? (
                                    <span className="flex items-center justify-center gap-2">
                                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                                        </svg>
                                        Procesando...
                                    </span>
                                ) : (
                                    hasToken ? 'Restablecer contraseña' : 'Enviar correo de recuperación'
                                )}
                            </button>
                        </form>

                        <p className="text-center text-sm text-slate-500 mt-6">
                            <Link to="/login" className="text-[#7400b8] font-semibold hover:underline">
                                Volver al inicio de sesión
                            </Link>
                        </p>
                    </>
                )}

                {/* --- SUCCESS STATE --- */}
                {pageState === 'success' && (
                    <div className="text-center space-y-4">
                        <div className="flex justify-center">
                            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
                                <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900">
                            {hasToken ? '¡Contraseña restablecida!' : 'Correo enviado'}
                        </h2>
                        <p className="text-slate-500 text-sm">
                            {hasToken
                                ? 'Tu contraseña ha sido actualizada correctamente. Ya puedes iniciar sesión con tu nueva contraseña.'
                                : 'Si el correo existe en nuestra plataforma, recibirás un enlace para restablecer tu contraseña.'}
                        </p>
                        <Link
                            to="/login"
                            className="inline-block mt-2 py-3 px-8 rounded-xl bg-[#7400b8] hover:bg-[#6200a0] text-white font-semibold transition-all duration-200 shadow-md hover:shadow-lg"
                        >
                            Ir al inicio de sesión
                        </Link>
                    </div>
                )}

                {/* --- ERROR STATE --- */}
                {pageState === 'error' && (
                    <div className="text-center space-y-4">
                        <div className="flex justify-center">
                            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
                                <svg className="w-8 h-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </div>
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900">Algo salió mal</h2>
                        <p className="text-slate-500 text-sm">{serverMessage}</p>
                        <button
                            onClick={() => { setPageState('form'); setFormError(null); }}
                            className="inline-block mt-2 py-3 px-8 rounded-xl bg-[#7400b8] hover:bg-[#6200a0] text-white font-semibold transition-all duration-200 shadow-md hover:shadow-lg"
                        >
                            Intentar de nuevo
                        </button>
                        <p className="text-sm text-slate-500">
                            <Link to="/login" className="text-[#7400b8] font-semibold hover:underline">
                                Volver al inicio de sesión
                            </Link>
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};
