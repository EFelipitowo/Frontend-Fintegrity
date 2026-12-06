import { useState, useEffect, useMemo } from 'react';
import { animate, stagger } from 'animejs';
import Navbar from '../../components/NavBar';
import { SponsorCard } from '../../components/Sponsor/SponsorCard';
import { apiService, API_URL } from '../../services/api';
import { useAuth } from '../../context/useAuth';

// El tipo de datos esperado por SponsorCard
interface Sponsor {
    id: string;
    name: string;
    type: string;
    description: string;
    activeCalls: number;
    logoUrl?: string;
}

// El tipo de datos recibido desde el backend
interface BackendSponsor {
    company_id?: string | number;
    id?: string | number;
    company_name?: string;
    name?: string;
    company_market?: string;
    type?: string;
    company_type?: string;
    description?: string;
    active_calls?: number;
    activeCalls?: number;
    owner_convocations_count?: number;
    sponsor_convocations_count?: number;
    owner_or_sponsor_convocations_count?: number;
    logo_url?: string;
    logoUrl?: string;
}

export const SponsorsPage = () => {
    useEffect(() => {
        document.title = "Patrocinadores | Cooper Integrator";
    }, []);
    const { token } = useAuth();
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedType, setSelectedType] = useState<string>('');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | 'calls_desc' | 'calls_asc'>('calls_desc'); // NUEVO ESTADO PARA EL ORDENAMIENTO
    const [sponsors, setSponsors] = useState<Sponsor[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Fetch sponsors from API
    useEffect(() => {
        const fetchSponsors = async () => {
            if (!token) return;
            setIsLoading(true);
            setError(null);
            try {
                const result = await apiService.getCompanies(1, 50, '&companyType=Patrocinador&ownershipScope=claimed_or_membered');
                const backendSponsors = result.data || [];
                if (!Array.isArray(backendSponsors)) {
                    setError('Formato de datos inválido');
                    setSponsors([]);
                    return;
                }
                // Adaptar los datos al formato SponsorCard, usando la misma lógica de logo que CompaniesPage
                const mappedSponsors: Sponsor[] = backendSponsors.map((c: BackendSponsor) => {
                    const rawLogoUrl = c.logo_url || c.logoUrl;
                    let safeLogoUrl = typeof rawLogoUrl === 'string' ? rawLogoUrl : undefined;
                    const convocationCount =
                        (typeof c.owner_or_sponsor_convocations_count === 'number' ? c.owner_or_sponsor_convocations_count : undefined)
                        ?? (typeof c.sponsor_convocations_count === 'number' ? c.sponsor_convocations_count : undefined)
                        ?? (typeof c.owner_convocations_count === 'number' ? c.owner_convocations_count : undefined)
                        ?? (typeof c.active_calls === 'number' ? c.active_calls : undefined)
                        ?? (typeof c.activeCalls === 'number' ? c.activeCalls : 0);

                    // Si es ruta relativa, anteponer API_URL
                    if (safeLogoUrl && safeLogoUrl.startsWith('/')) {
                        safeLogoUrl = `${API_URL}${safeLogoUrl}`;
                    }
                    return {
                        id: String(c.company_id || c.id),
                        name: String(c.company_name || c.name || 'Sin nombre'),
                        type: String(c.company_market || c.type || c.company_type || 'Patrocinador'),
                        description: String(c.description || 'Sin descripción'),
                        activeCalls: convocationCount,
                        logoUrl: safeLogoUrl,
                    };
                });
                setSponsors(mappedSponsors);
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Error desconocido');
                setSponsors([]);
            } finally {
                setIsLoading(false);
            }
        };
        fetchSponsors();
    }, [token]);

    // Tipos únicos para filtro
    const sponsorTypes = useMemo(() => Array.from(new Set(sponsors.map(s => s.type))), [sponsors]);

    // Filtro local y Ordenamiento
    const filteredSponsors = useMemo(() => {
        const filtered = sponsors.filter(sponsor => {
            const matchesSearch = sponsor.name.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesType = selectedType ? sponsor.type === selectedType : true;
            return matchesSearch && matchesType;
        });

        // Aplicamos el ordenamiento
        return filtered.sort((a, b) => {
            if (sortOrder === 'calls_desc') {
                if (b.activeCalls !== a.activeCalls) return b.activeCalls - a.activeCalls;
                return a.name.localeCompare(b.name);
            }

            if (sortOrder === 'calls_asc') {
                if (a.activeCalls !== b.activeCalls) return a.activeCalls - b.activeCalls;
                return a.name.localeCompare(b.name);
            }

            if (sortOrder === 'asc') return a.name.localeCompare(b.name);
            return b.name.localeCompare(a.name);
        });
    }, [searchTerm, selectedType, sponsors, sortOrder]);

    // Animación de entrada
    useEffect(() => {
        const timer = setTimeout(() => {
            const cards = document.querySelectorAll('.animate-sponsors-card');
            if (cards.length > 0) {
                animate('.animate-sponsors-card', {
                    opacity: [0, 1],
                    translateY: [15, 0],
                    delay: stagger(80),
                    easing: 'linear',
                    duration: 350
                });
            }
        }, 50);
        return () => clearTimeout(timer);
    }, [filteredSponsors]);

    return (
        <>
            <Navbar />
            <div className="min-h-screen bg-slate-50 pt-20 flex">
                {/* SIDEBAR DE FILTROS */}
                <aside 
                    className={`fixed left-0 top-20 bottom-0 bg-linear-to-b from-[#7400b8] to-[#5e60ce] z-40 transition-all duration-300 shadow-2xl overflow-hidden
                        ${isFilterOpen ? 'w-72' : 'w-16'}`}
                >
                    <div className="flex flex-col h-full relative">
                        {/* Glow decorativo del Sidebar */}
                        <div className="absolute -top-10 -right-10 w-40 h-40 bg-[#72efdd]/20 rounded-full blur-3xl" />
                        {/* Botón Toggle */}
                        <button 
                            onClick={() => setIsFilterOpen(!isFilterOpen)}
                            className="h-16 w-full flex items-center justify-center text-white hover:bg-white/10 transition-colors border-b border-white/10 relative z-10"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                            </svg>
                        </button>
                        {/* Contenido del Filtro */}
                        <div className={`p-6 flex-1 overflow-y-auto transition-opacity duration-300 relative z-10 ${isFilterOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
                            <h3 className="text-white font-bold text-lg mb-6 flex items-center gap-2">
                                Filtros
                                <span className="text-xs bg-[#72efdd] text-[#7400b8] px-2 py-0.5 rounded-full font-bold">
                                    {filteredSponsors.length}
                                </span>
                            </h3>
                            {/* Filtro Tipo */}
                            <div className="mb-8">
                                <label className="block text-white/70 text-sm font-semibold mb-3 uppercase tracking-wider">Tipo de Entidad</label>
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-white/90 cursor-pointer hover:text-white transition-colors">
                                        <input 
                                            type="radio" 
                                            name="type" 
                                            checked={selectedType === ''}
                                            onChange={() => setSelectedType('')}
                                            className="accent-[#72efdd]"
                                        />
                                        Todos
                                    </label>
                                    {sponsorTypes.map(type => (
                                        <label key={type} className="flex items-center gap-2 text-white/90 cursor-pointer hover:text-white transition-colors">
                                            <input 
                                                type="radio" 
                                                name="type"
                                                checked={selectedType === type}
                                                onChange={() => setSelectedType(type)}
                                                className="accent-[#72efdd]"
                                            />
                                            {type}
                                        </label>
                                    ))}
                                </div>
                            </div>
                            {/* Botón Reset */}
                            <button 
                                onClick={() => {
                                    setSearchTerm('');
                                    setSelectedType('');
                                    setSortOrder('asc'); // Reseteamos también el ordenamiento
                                }}
                                className="w-full py-2 text-sm text-white/90 border border-white/20 rounded-lg hover:bg-white/10 hover:text-white transition-all"
                            >
                                Limpiar Filtros
                            </button>
                        </div>
                        {/* Texto vertical (Solo visible si está CERRADO) */}
                        {!isFilterOpen && (
                            <div className="absolute top-20 bottom-0 left-0 w-16 flex items-center justify-center pointer-events-none">
                                <span className="[writing-mode:vertical-lr] rotate-180 text-white/50 font-bold tracking-[0.2em] text-xs uppercase">
                                    Filtros
                                </span>
                            </div>
                        )}
                    </div>
                </aside>
                {/* CONTENIDO PRINCIPAL */}
                <main className={`flex-1 transition-all duration-300 p-6 md:p-10 ${isFilterOpen ? 'ml-72' : 'ml-16'}`}>
                    <div className="max-w-7xl mx-auto">
                        {/* Header */}
                        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6 mb-10">
                            <div>
                                <h1 className="text-4xl md:text-5xl font-bold bg-linear-to-r from-[#7400b8] via-[#5390d9] to-[#72efdd] bg-clip-text text-transparent mb-2 pb-1">
                                    Patrocinadores
                                </h1>
                                <p className="text-slate-500 font-medium">Explora las entidades que financian el ecosistema.</p>
                            </div>
                            {/* Controles: Barra de Búsqueda y Ordenamiento */}
                            <div className="flex flex-col sm:flex-row items-center gap-3 w-full xl:w-auto">
                                <div className="relative w-full sm:w-80 group">
                                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                        <svg className="h-5 w-5 text-slate-400 group-focus-within:text-[#7400b8] transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                        </svg>
                                    </div>
                                    <input
                                        type="text"
                                        className="block w-full pl-12 pr-4 py-3.5 border border-slate-200 rounded-full leading-5 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] transition-all shadow-sm"
                                        placeholder="Buscar patrocinador..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                </div>
                                <div className="relative w-full sm:w-auto shrink-0">
                                    <select
                                        value={sortOrder}
                                        onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc' | 'calls_desc' | 'calls_asc')}
                                        className="block w-full pl-5 pr-10 py-3.5 border border-slate-200 rounded-full text-sm font-semibold text-slate-600 bg-white focus:outline-none focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] transition-all shadow-sm appearance-none cursor-pointer"
                                    >
                                        <option value="asc">Orden: A - Z</option>
                                        <option value="desc">Orden: Z - A</option>
                                        <option value="calls_desc">Convocatorias: Mayor a menor</option>
                                        <option value="calls_asc">Convocatorias: Menor a mayor</option>
                                    </select>
                                    <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none text-slate-400">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </div>
                                </div>
                            </div>
                        </div>
                        {/* Grid de Resultados */}
                        {isLoading ? (
                            <div className="text-center py-20">Cargando patrocinadores...</div>
                        ) : error ? (
                            <div className="text-center py-20 text-red-500">{error}</div>
                        ) : filteredSponsors.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                {filteredSponsors.map(sponsor => (
                                    <SponsorCard key={sponsor.id} sponsor={sponsor} />
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-20 bg-white rounded-2xl border border-slate-200 shadow-sm mt-8">
                                <div className="text-5xl mb-4 opacity-50">🏛️</div>
                                <h3 className="text-xl font-bold text-slate-800">No se encontraron resultados</h3>
                                <p className="text-slate-500 mt-2">Intenta ajustar los filtros o la búsqueda.</p>
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </>
    );
};