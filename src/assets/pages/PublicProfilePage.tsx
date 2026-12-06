import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Navbar from '../../components/NavBar';
import { apiService } from '../../services/api'; // Importamos el servicio

// Interfaces
interface Convocatoria {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
}

interface Profile {
    id: string;
    type: 'company' | 'sponsor' | 'consultant';
    name: string;
    subName?: string;
    description?: string;
    rating?: number;
    activeConvocatorias?: Convocatoria[];
}

// Helper para calcular el estado basado en fechas 
const getConvocatoriaStatus = (startDate: string, endDate: string): 'En curso' | 'Próxima' | 'Cerrada' => {
    const today = new Date().toISOString().split('T')[0];
    if (today < startDate) return 'Próxima';
    if (today > endDate) return 'Cerrada';
    return 'En curso';
};

export const PublicProfilePage = () => {
    useEffect(() => {
        document.title = "Perfil";
    }, []);
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();

    const [profile, setProfile] = useState<Profile | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // BÚSQUEDA A LA API
    useEffect(() => {
        const fetchProfile = async () => {
            if (!id) return;
            try {
                setIsLoading(true);
                const response = await apiService.getCompanyById(id);
                const data = response.data || response;

                // Mapeo de la BD al formato del Perfil Público
                setProfile({
                    id: data.company_id || id,
                    type: 'company',
                    name: data.company_name || data.companyName,
                    subName: data.company_type || data.companyType || 'Empresa',
                    description: data.description,
                    rating: data.rating || 4.0,
                    // Como aún no tienes endpoint de las convocatorias de la empresa, lo simulamos vacío o con el formato listo
                    activeConvocatorias: data.activeConvocatorias || [] 
                });
            } catch (err) {
                console.error(err);
                setError('No se pudo encontrar el perfil de esta cuenta.');
            } finally {
                setIsLoading(false);
            }
        };

        fetchProfile();
    }, [id]);

    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#7400b8]"></div>
            </div>
        );
    }

    if (error || !profile) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-center p-6">
                <div className="text-6xl mb-4 opacity-50">🏢</div>
                <h2 className="text-2xl font-bold text-slate-800 mb-2">Perfil no encontrado</h2>
                <p className="text-slate-500 mb-6">{error}</p>
                <button onClick={() => navigate(-1)} className="px-6 py-2 bg-slate-800 text-white font-bold rounded-lg hover:bg-slate-700 transition">
                    Volver
                </button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
            <Navbar />

            <div className="max-w-7xl mx-auto px-6 pt-24 pb-20">

                <div className="mb-6">
                    <button
                        onClick={() => navigate(-1)}
                        className="inline-flex items-center text-slate-500 hover:text-[#7400b8] transition-colors font-medium bg-transparent border-none cursor-pointer"
                    >
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        Volver
                    </button>
                </div>

                {/* --- HEADER CARD --- */}
                <div className="bg-white rounded-2xl border border-slate-200 p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-sm mb-8">

                    {/* Izquierda: Logo y Datos */}
                    <div className="flex items-center gap-6 relative z-10">
                        <div className="w-28 h-28 rounded-2xl bg-linear-to-br from-[#7400b8]/10 to-[#72efdd]/10 border border-[#7400b8]/20 flex items-center justify-center overflow-hidden shrink-0 shadow-md">
                            <svg className="w-12 h-12 text-[#7400b8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                {profile.type === 'company' && <path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" strokeLinecap="round" strokeLinejoin="round" />}
                                {profile.type === 'sponsor' && <path d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round" />}
                                {profile.type === 'consultant' && <path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" strokeLinecap="round" strokeLinejoin="round" />}
                            </svg>
                        </div>

                        <div>
                            <h1 className="text-3xl md:text-4xl font-bold text-slate-900 mb-2">{profile.name}</h1>
                            {profile.subName && (
                                <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#72efdd]/10 text-[#5390d9] border border-[#72efdd]/20 mb-4">
                                    {profile.subName}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Derecha: Rating */}
                    {profile.rating !== undefined && (
                        <div className="flex items-center gap-2 bg-linear-to-br from-emerald-50 to-white px-4 py-2 rounded-xl border border-emerald-100 shadow-sm">
                            <span className="text-yellow-400 text-xl">★★★★</span>
                            <span className="text-slate-700 font-bold">{profile.rating}</span>
                        </div>
                    )}
                </div>

                {/* --- INFO SECTION --- */}
                {profile.description && (
                    <div className="mb-12">
                        <div className="bg-linear-to-br from-[#7400b8]/5 to-[#72efdd]/5 rounded-2xl p-8 md:p-10 relative overflow-hidden border border-[#7400b8]/10">
                            <h2 className="text-xl font-bold text-slate-900 mb-4 relative z-10 flex items-center gap-3">
                                <span className="w-1.5 h-6 bg-linear-to-b from-[#7400b8] to-[#5390d9] rounded-full" />
                                Información General
                            </h2>
                            <p className="text-slate-700 font-medium max-w-4xl leading-relaxed text-lg relative z-10">
                                {profile.description}
                            </p>
                            <div className="absolute -top-10 -right-10 w-40 h-40 bg-[#5390d9]/10 rounded-full blur-2xl" />
                            <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-[#72efdd]/10 rounded-full blur-2xl" />
                        </div>
                    </div>
                )}

                {/* --- SECCIÓN CONVOCATORIAS ACTIVAS --- */}
                <div>
                    <h3 className="text-xl font-bold text-slate-800 mb-6 px-1">Convocatorias Activas</h3>

                    {profile.activeConvocatorias && profile.activeConvocatorias.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {profile.activeConvocatorias.map((conv: Convocatoria) => {
                                const status = getConvocatoriaStatus(conv.startDate, conv.endDate);

                                return (
                                    <div key={conv.id} className="group bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col h-full relative overflow-hidden">
                                        <div className={`absolute left-0 top-0 bottom-0 w-1.5 
                                            ${status === 'En curso' ? 'bg-[#72efdd]' :
                                                status === 'Próxima' ? 'bg-[#5390d9]' : 'bg-amber-500'}`}
                                        />

                                        <div className="flex justify-between items-start mb-4 pl-3">
                                            <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border 
                                                ${status === 'En curso' ? 'bg-[#72efdd]/10 text-[#0f172a] border-[#72efdd]/40' :
                                                    status === 'Próxima' ? 'bg-[#5390d9]/10 text-[#5390d9] border-[#5390d9]/40' :
                                                        'bg-amber-50 text-amber-700 border-amber-200'}`}>
                                                {status}
                                            </span>
                                            <span className="text-xs text-slate-400 font-medium">
                                                Cierre: {conv.endDate}
                                            </span>
                                        </div>

                                        <div className="flex-1 mb-6 pl-3">
                                            <h4 className="text-lg font-bold text-slate-900 mb-2 leading-snug group-hover:text-[#7400b8] transition-colors">
                                                {conv.name}
                                            </h4>
                                        </div>

                                        <div className="pl-3 mt-auto">
                                            <button onClick={() => navigate(`/convocatoria/${conv.id}`)}
                                                className="w-full py-2.5 rounded-lg text-sm font-bold text-slate-700 bg-slate-50 border border-slate-200 hover:bg-[#7400b8] hover:text-white transition-all flex items-center justify-center gap-2 group-hover:shadow-md">
                                                Ver Detalles
                                                <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="p-12 bg-white border border-slate-200 rounded-2xl text-center shadow-sm">
                            <div className="text-4xl mb-4 opacity-50">📭</div>
                            <p className="text-slate-500 font-medium">Este perfil no tiene convocatorias activas en este momento.</p>
                        </div>
                    )}
                </div>

            </div>
        </div>
    );
};