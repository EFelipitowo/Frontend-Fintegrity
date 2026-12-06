import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { animate } from 'animejs';
import Navbar from '../../components/NavBar';
import { CompanyDashboard } from '../../components/Company/CompanyDashboard';
import { CompanyDocuments } from '../../components/Company/CompanyDocuments';
import { OnePagerSection } from '../../components/OnePagerSection';
import { companiesDetailData } from '../../data/mockData';

interface Asesoria {
    title: string;
    date: string;
    url: string;
}


export const CompanyDetailPage = () => {
    const { id } = useParams();
    const [activeTab, setActiveTab] = useState<'dashboard' | 'documentos' | 'onepager' | 'asesorias'>('dashboard');
    const [isEditing, setIsEditing] = useState(false);
    const [showToast, setShowToast] = useState(false);
    const [toastMessage, setToastMessage] = useState('');
    const hasAnimatedRef = useRef(false);

    const company = useMemo(() =>
        companiesDetailData.find(c => c.id === id),
        [id]);

    useEffect(() => {
        if (company?.name) {
            document.title = `Perfil ${company.name}`;
        } else {
            document.title = "Perfil Empresa ";
        }
    }, [company]);

    const [editedMission, setEditedMission] = useState(company?.mission || '');
    const [editedVision, setEditedVision] = useState(company?.vision || '');

    const companyAsesorias: Asesoria[] = company?.asesorias || [];

    useEffect(() => {
        animate('.tab-content', {
            opacity: [0, 1],
            translateY: [10, 0],
            duration: 400,
            easing: 'easeOutExpo'
        });

        hasAnimatedRef.current = true;
    }, [activeTab]);

    useEffect(() => {
        if (!hasAnimatedRef.current) {
            animate('.tab-content', {
                opacity: [0, 1],
                translateY: [10, 0],
                duration: 400,
                easing: 'easeOutExpo'
            });
            hasAnimatedRef.current = true;
        }
    }, []);

    const showNotification = (message: string) => {
        setToastMessage(message);
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
    };

    const handleSaveChanges = () => {
        console.log('Guardando:', { mission: editedMission, vision: editedVision });
        setIsEditing(false);
        showNotification('✅ Cambios guardados exitosamente');
    };

    const handleCancelEdit = () => {
        if (company) {
            setEditedMission(company.mission);
            setEditedVision(company.vision);
        }
        setIsEditing(false);
        showNotification('❌ Edición cancelada');
    };

    // Callbacks para el componente OnePager
    const handleSaveOnePager = (file: File) => {
        console.log('Guardando OnePager en backend:', file.name);
    };

    const handleRemoveOnePager = () => {
        console.log('Eliminando OnePager del backend');
    };

    if (!company) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="text-center">
                    <div className="text-6xl mb-4">🏢</div>
                    <p className="text-slate-500 font-medium text-lg">Empresa no encontrada</p>
                    <Link to="/companies" className="text-emerald-600 font-bold hover:underline mt-2 inline-block">
                        Volver al listado
                    </Link>
                </div>
            </div>
        );
    }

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

            <div className="max-w-7xl mx-auto px-6 pt-24">

                {/* Botón Volver */}
                <div className="mb-8">
                    <Link
                        to="/companies"
                        className="inline-flex items-center text-slate-500 hover:text-emerald-600 transition-colors font-medium group"
                    >
                        <svg className="w-5 h-5 mr-2 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        Volver al listado
                    </Link>
                </div>

                {/* --- HEADER DE EMPRESA --- */}
                <div className="bg-white rounded-2xl border border-slate-200 p-8 md:p-10 shadow-sm mb-10 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-50/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

                    <div className="flex flex-col md:flex-row items-center md:items-start gap-8 relative z-10">
                        <div className="w-32 h-32 rounded-2xl bg-linear-to-br from-emerald-50 to-white border-2 border-emerald-100 shadow-lg flex items-center justify-center overflow-hidden shrink-0">
                            <img src={company.logo} alt="Logo" className="w-full h-full object-cover" />
                        </div>

                        <div className="flex-1 text-center md:text-left w-full">
                            <div className="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
                                <h1 className="text-3xl md:text-4xl font-bold text-slate-900">{company.name}</h1>
                                <div className="flex items-center gap-2 bg-linear-to-br from-emerald-50 to-white px-4 py-2 rounded-xl border border-emerald-100 shadow-sm">
                                    <span className="text-yellow-400 text-xl">★★★★</span>
                                    <span className="text-slate-700 font-bold">{company.rating}</span>
                                </div>
                            </div>

                            {/* MISIÓN Y VISIÓN EDITABLES */}
                            <div className="grid md:grid-cols-2 gap-6 text-sm">
                                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 relative group">
                                    <div className="flex justify-between items-center mb-2">
                                        <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                            <span className="w-1 h-4 bg-linear-to-b from-emerald-500 to-cyan-500 rounded-full" />
                                            Misión
                                        </h3>
                                        {isEditing && (
                                            <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-100 uppercase tracking-wider">
                                                Editando
                                            </span>
                                        )}
                                    </div>
                                    {isEditing ? (
                                        <textarea
                                            value={editedMission}
                                            onChange={(e) => setEditedMission(e.target.value)}
                                            className="w-full h-24 text-slate-600 leading-relaxed bg-white border border-emerald-200 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent resize-none"
                                            placeholder="Escribe la misión de la empresa..."
                                        />
                                    ) : (
                                        <p className="text-slate-600 leading-relaxed">{company.mission}</p>
                                    )}
                                </div>

                                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 relative group">
                                    <div className="flex justify-between items-center mb-2">
                                        <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                            <span className="w-1 h-4 bg-linear-to-b from-cyan-500 to-emerald-500 rounded-full" />
                                            Visión
                                        </h3>
                                        {isEditing && (
                                            <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-100 uppercase tracking-wider">
                                                Editando
                                            </span>
                                        )}
                                    </div>
                                    {isEditing ? (
                                        <textarea
                                            value={editedVision}
                                            onChange={(e) => setEditedVision(e.target.value)}
                                            className="w-full h-24 text-slate-600 leading-relaxed bg-white border border-emerald-200 rounded-lg p-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent resize-none"
                                            placeholder="Escribe la visión de la empresa..."
                                        />
                                    ) : (
                                        <p className="text-slate-600 leading-relaxed">{company.vision}</p>
                                    )}
                                </div>
                            </div>

                            {/* BOTONES DE EDICIÓN */}
                            <div className="flex gap-3 mt-6">
                                {isEditing ? (
                                    <>
                                        <button
                                            onClick={handleSaveChanges}
                                            className="inline-flex items-center gap-2 bg-linear-to-r from-emerald-500 to-cyan-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-emerald-500/30 hover:shadow-emerald-500/50 transition-all"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                            </svg>
                                            Guardar Cambios
                                        </button>
                                        <button
                                            onClick={handleCancelEdit}
                                            className="inline-flex items-center gap-2 bg-slate-100 text-slate-600 px-5 py-2.5 rounded-xl text-sm font-bold border border-slate-200 hover:bg-slate-200 transition-all"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                            </svg>
                                            Cancelar
                                        </button>
                                    </>
                                ) : (
                                    <button
                                        onClick={() => setIsEditing(true)}
                                        className="inline-flex items-center gap-2 bg-slate-800 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-slate-800/30 hover:bg-slate-700 transition-all"
                                    >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                        </svg>
                                        Editar Información
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* --- TABS --- */}
                <div className="flex gap-2 bg-white p-1.5 rounded-xl w-fit mb-8 border border-slate-200 shadow-sm">
                    <button
                        onClick={() => setActiveTab('dashboard')}
                        className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTab === 'dashboard'
                                ? 'bg-linear-to-r from-emerald-500 to-cyan-500 text-white shadow-md shadow-emerald-500/30'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                    >
                        Dashboard
                    </button>
                    <button
                        onClick={() => setActiveTab('documentos')}
                        className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${activeTab === 'documentos'
                                ? 'bg-linear-to-r from-emerald-500 to-cyan-500 text-white shadow-md shadow-emerald-500/30'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                    >
                        Documentos
                    </button>
                    <button
                        onClick={() => setActiveTab('onepager')}
                        className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'onepager'
                                ? 'bg-linear-to-r from-emerald-500 to-cyan-500 text-white shadow-md shadow-emerald-500/30'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 011.414.586l5.414 5.414a1 1 0 01.586 1.414V19a2 2 0 01-2 2z" />
                        </svg>
                        OnePager
                    </button>
                    <button
                        onClick={() => setActiveTab('asesorias')}
                        className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'asesorias'
                                ? 'bg-linear-to-r from-emerald-500 to-cyan-500 text-white shadow-md shadow-emerald-500/30'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                        </svg>
                        Asesorías
                    </button>
                </div>

                {/* --- CONTENIDO DINÁMICO --- */}
                <div className="tab-content">
                    {activeTab === 'dashboard' ? (
                        <CompanyDashboard
                            financialData={company.financialData}
                            costData={company.costData}
                            kpi={company.kpi}
                        />
                    ) : activeTab === 'documentos' ? (
                        <CompanyDocuments documents={company.documents} />
                    ) : activeTab === 'onepager' ? (
                        <OnePagerSection
                            onSave={handleSaveOnePager}
                            onRemove={handleRemoveOnePager}
                        />
                    ) : (
                        /* NUEVA VISTA: ASESORÍAS */
                        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm min-h-100 flex flex-col">
                            <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
                                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                                    <span className="w-1.5 h-6 bg-linear-to-b from-emerald-500 to-cyan-500 rounded-full" />
                                    Asesorías Realizadas
                                </h2>
                            </div>

                            {/* Usamos la variable ya parseada sin necesidad de ignorar errores */}
                            {companyAsesorias.length > 0 ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {companyAsesorias.map((asesoria: Asesoria, index: number) => (
                                        <div key={index} className="flex flex-col p-5 border border-slate-200 rounded-xl hover:border-emerald-300 transition-colors bg-slate-50">
                                            <div className="flex items-start gap-3 mb-4">
                                                <div className="w-10 h-10 rounded-lg bg-red-50 text-red-500 flex items-center justify-center shrink-0">
                                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                                    </svg>
                                                </div>
                                                <div>
                                                    <p className="font-bold text-slate-700 text-sm line-clamp-2">{asesoria.title}</p>
                                                    <p className="text-xs font-medium text-slate-500 mt-1">Fecha: {asesoria.date}</p>
                                                </div>
                                            </div>
                                            <a
                                                href={asesoria.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="mt-auto w-full text-center text-emerald-600 hover:bg-emerald-600 hover:text-white font-bold text-sm px-4 py-2 border border-emerald-200 rounded-lg transition-colors"
                                            >
                                                Descargar / Ver PDF
                                            </a>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="flex-1 flex flex-col items-center justify-center text-center py-10">
                                    <div className="text-6xl mb-4 opacity-50">👨‍🏫</div>
                                    <h3 className="text-xl font-bold text-slate-800 mb-2">Aún no hay asesorías</h3>
                                    <p className="text-slate-500 max-w-md mb-6">
                                        No hay asesorías realizadas aún, por favor contactarse para que lo asistan en esto.
                                    </p>
                                    <button
                                        onClick={() => showNotification("Redirigiendo a soporte...")}
                                        className="px-6 py-2.5 bg-slate-800 text-white rounded-xl font-bold text-sm hover:bg-slate-700 transition-colors shadow-md flex items-center gap-2"
                                    >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                        </svg>
                                        Contactar Soporte
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>

            </div>

            {/* Estilos para animaciones */}
            <style>{`
                @keyframes slide-in-right {
                    from {
                        transform: translateX(100%);
                        opacity: 0;
                    }
                    to {
                        transform: translateX(0);
                        opacity: 1;
                    }
                }
                .animate-slide-in-right {
                    animation: slide-in-right 0.3s ease-out forwards;
                }
            `}</style>
        </div>
    );
};