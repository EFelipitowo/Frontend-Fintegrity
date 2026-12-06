import { useEffect } from 'react';
import { animate, stagger } from 'animejs';
import Navbar from '../../components/NavBar';

const LandingPage = () => {

    useEffect(() => {
        animate('.animate-text', {
            translateY: [30, 0],
            opacity: [0, 1],
            delay: stagger(150),
            easing: 'out-expo',
            duration: 1000,
        });

        animate('.animate-card', {
            scale: [0.95, 1],
            opacity: [0, 1],
            translateY: [20, 0],
            delay: stagger(150, { start: 500 }), 
            easing: 'out-elastic(1, .8)',
            duration: 800,
        });

        animate('.animate-benefit', {
            translateX: [-20, 0],
            opacity: [0, 1],
            delay: stagger(120, { start: 1000 }),
            easing: 'out-quad',
            duration: 600,
        });

        animate('.animate-cta', {
            translateY: [20, 0],
            opacity: [0, 1],
            scale: [0.95, 1],
            delay: stagger(150, { start: 1400 }),
            easing: 'out-expo',
            duration: 700,
        });
    }, []);

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 overflow-x-hidden flex flex-col relative">
            <Navbar />

            {/* --- HERO SECTION --- */}
            <div className="relative pt-32 pb-20 lg:pt-44 lg:pb-32 overflow-hidden">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                    <div className="text-center max-w-4xl mx-auto">
                        <div className="animate-text opacity-0 inline-flex items-center px-4 py-1.5 rounded-full border border-[#5390d9]/30 bg-[#5390d9]/10 text-[#7400b8] text-xs font-semibold uppercase tracking-wide mb-6">
                            Plataforma de financiamiento empresarial
                        </div>
                        <h1 className="animate-text opacity-0 text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight text-slate-900 mb-8 leading-tight">
                            Encuentra financiamiento para <br />
                            <span className="text-transparent bg-clip-text bg-linear-to-r from-[#6930c3] to-[#56cfe1]">
                                hacer crecer tu empresa.
                            </span>
                        </h1>
                        <p className="animate-text opacity-0 mt-4 text-xl text-slate-600 mb-10 max-w-2xl mx-auto leading-relaxed">
                            Detectamos convocatorias estatales y privadas compatibles con tu empresa y te guiamos en todo el proceso de postulación al instante.
                        </p>

                        <div className="animate-text opacity-0 flex flex-col sm:flex-row gap-4 justify-center items-center">
                            <button className="w-full sm:w-auto px-8 py-4 rounded-full bg-[#7400b8] text-white font-bold text-lg hover:bg-[#6930c3] transition-all transform hover:scale-105 shadow-xl shadow-[#7400b8]/30 flex items-center justify-center gap-2">
                                Ver convocatorias
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 8l4 4m0 0l-4 4m4-4H3"></path>
                                </svg>
                            </button>
                            <button className="w-full sm:w-auto px-8 py-4 rounded-full bg-white text-slate-700 font-bold text-lg border border-slate-200 hover:bg-slate-50 transition-all flex items-center justify-center">
                                Cómo funciona
                            </button>
                        </div>

                        {/* AI Badge (Simulado como en el index.html) */}
                        <div className="animate-text opacity-0 mt-10 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/80 backdrop-blur-sm border border-slate-200 shadow-sm">
                            <span className="text-sm text-slate-600">
                                <span className="font-semibold">Potenciado por</span>{' '}
                                <span className="font-bold text-transparent bg-clip-text bg-linear-to-r from-[#6930c3] via-[#5390d9] to-[#5e60ce]">
                                    INTEGRATOR AI
                                </span>
                            </span>
                        </div>
                    </div>
                </div>

                {/* Fondos difuminados del Hero */}
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-200 h-200 bg-[#48bfe3] opacity-10 rounded-full blur-3xl -z-10 animate-pulse"></div>
                <div className="absolute -bottom-10 -left-10 w-72 h-72 bg-[#6930c3] opacity-10 blur-3xl rounded-full -z-10"></div>
                <div className="absolute top-20 -right-10 w-72 h-72 bg-[#72efdd] opacity-20 blur-3xl rounded-full -z-10"></div>
            </div>

            {/* --- QUÉ HACEMOS (How it works) --- */}
            <section className="py-24 bg-white relative overflow-hidden">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                    <div className="text-center mb-16">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-linear-to-r from-[#7400b8]/5 via-[#5390d9]/5 to-[#72efdd]/5 border border-[#6930c3]/15 mb-5">
                            <span className="text-xs font-bold text-transparent bg-clip-text bg-linear-to-r from-[#6930c3] via-[#5390d9] to-[#5e60ce] uppercase tracking-wider">
                                Proceso simplificado
                            </span>
                        </div>
                        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">Todo el proceso en un solo lugar</h2>
                        <p className="text-slate-600 max-w-2xl mx-auto text-lg">
                            Olvídate de buscar en decenas de páginas. Automatizamos la conexión entre tu empresa y el capital disponible.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        {[
                            {
                                num: '1',
                                title: 'Búsqueda Inteligente',
                                desc: 'Identificamos convocatorias alineadas a tu rubro, etapa y tamaño automáticamente.',
                                colorClass: 'text-[#64dfdf]',
                                bgClass: 'bg-[#80ffdb]/20'
                            },
                            {
                                num: '2',
                                title: 'Análisis de Datos',
                                desc: 'Estimamos tus probabilidades reales de adjudicación usando nuestro motor de IA.',
                                colorClass: 'text-[#5390d9]',
                                bgClass: 'bg-[#5390d9]/20'
                            },
                            {
                                num: '3',
                                title: 'Gestión Guiada',
                                desc: 'Postula con documentos centralizados, notificaciones y checklist integrado.',
                                colorClass: 'text-[#6930c3]',
                                bgClass: 'bg-[#6930c3]/20'
                            }
                        ].map((item, i) => (
                            <div key={i} className="animate-card opacity-0 bg-white p-8 rounded-2xl shadow-sm border border-slate-100 hover:shadow-xl transition-all duration-300 group">
                                <div className={`w-14 h-14 ${item.bgClass} rounded-xl flex items-center justify-center ${item.colorClass} font-bold text-2xl mb-6 group-hover:scale-110 transition-transform`}>
                                    {item.num}
                                </div>
                                <h3 className="text-xl font-bold text-slate-900 mb-3">{item.title}</h3>
                                <p className="text-slate-600 leading-relaxed">
                                    {item.desc}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* --- BENEFICIOS --- */}
            <section className="py-24 bg-slate-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="bg-[#7400b8] rounded-3xl overflow-hidden shadow-2xl relative">
                        {/* Background Gradients inside the card */}
                        <div className="absolute inset-0 bg-linear-to-br from-[#7400b8] to-[#5e60ce] opacity-90"></div>
                        <div className="absolute -right-20 -top-20 w-96 h-96 bg-[#72efdd] opacity-20 rounded-full blur-3xl"></div>

                        <div className="relative z-10 p-10 md:p-16 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                            <div className="text-white">
                                <h2 className="text-3xl md:text-4xl font-bold mb-8 leading-tight">
                                    ¿Por qué usar <br/>nuestra plataforma?
                                </h2>
                                <div className="space-y-6">
                                    {[
                                        { title: 'Menos errores', desc: 'Evita quedar fuera por falta de un documento o requisito técnico.' },
                                        { title: 'Menos tiempo perdido', desc: 'Concéntrate en tu negocio, nosotros filtramos el ruido por ti.' },
                                        { title: 'Mayor tasa de éxito', desc: 'Postula solo a lo que hace match con tu perfil real.' },
                                        { title: 'Todo centralizado', desc: 'Un solo dashboard para seguir todas tus postulaciones.' }
                                    ].map((b, i) => (
                                        <div key={i} className="animate-benefit opacity-0 flex items-start">
                                            <div className="shrink-0 h-6 w-6 rounded-full bg-[#72efdd] flex items-center justify-center mt-1">
                                                <svg className="w-4 h-4 text-[#7400b8]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path>
                                                </svg>
                                            </div>
                                            <div className="ml-4">
                                                <h4 className="text-lg font-bold">{b.title}</h4>
                                                <p className="text-white/80 text-sm mt-0.5">{b.desc}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Decorative Cards on the right */}
                            <div className="relative hidden md:block">
                                <div className="bg-white rounded-xl shadow-2xl p-6 transform rotate-2 hover:rotate-0 transition-transform duration-500">
                                    <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-4">
                                        <div className="w-32 h-4 bg-slate-200 rounded"></div>
                                        <div className="w-8 h-8 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600">
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4"></path></svg>
                                        </div>
                                    </div>
                                    <div className="space-y-4">
                                        <div className="p-4 border border-[#72efdd]/50 bg-[#80ffdb]/10 rounded-lg">
                                            <div className="flex justify-between items-center mb-2">
                                                <div className="font-bold text-[#7400b8]">Corfo - Semilla Expande</div>
                                                <span className="bg-emerald-100 text-emerald-700 text-xs px-2 py-1 rounded-full font-bold">98% Match</span>
                                            </div>
                                            <div className="w-full bg-white rounded-full h-2 mb-2">
                                                <div className="bg-[#72efdd] h-2 rounded-full" style={{ width: '98%' }}></div>
                                            </div>
                                        </div>
                                        <div className="p-4 border border-slate-100 rounded-lg opacity-60">
                                            <div className="flex justify-between items-center mb-2">
                                                <div className="font-bold text-slate-700">Fondo Privado Latam</div>
                                                <span className="bg-amber-100 text-amber-700 text-xs px-2 py-1 rounded-full font-bold">70% Match</span>
                                            </div>
                                            <div className="w-full bg-slate-100 rounded-full h-2 mb-2">
                                                <div className="bg-amber-400 h-2 rounded-full" style={{ width: '70%' }}></div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* --- CALL TO ACTION --- */}
            <section className="py-24 bg-white text-center">
                <div className="max-w-3xl mx-auto px-4">
                    <h2 className="animate-cta opacity-0 text-4xl font-bold text-slate-900 mb-6">
                        ¿Listo para financiar tu empresa?
                    </h2>
                    <p className="animate-cta opacity-0 text-xl text-slate-600 mb-10">
                        Crear una cuenta es gratis, toma menos de 2 minutos y te da acceso inmediato a tus matches.
                    </p>
                    <button className="animate-cta opacity-0 w-full md:w-auto px-10 py-5 rounded-full bg-linear-to-r from-[#7400b8] to-[#6930c3] text-white font-bold text-xl shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all">
                        Crear cuenta gratis
                    </button>
                    <p className="animate-cta opacity-0 mt-6 text-sm text-slate-400">
                        Únete a los fundadores que ya están levantando capital inteligente.
                    </p>
                </div>
            </section>
        </div>
    );
};

export default LandingPage;