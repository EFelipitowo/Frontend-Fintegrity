import { useState, useEffect, useMemo } from 'react';
import { animate, stagger } from 'animejs';
import type { Company } from '../../types/company';
import { CompanyGrid } from '../../components/Company/CompanyGrid';
import { CompanyModal } from '../../components/Company/CompanyModal';
import Navbar from '../../components/NavBar';
import { apiService, API_URL } from '../../services/api';
import { useAuth } from '../../context/useAuth';

export const CompaniesPage = () => {
    useEffect(() => {
        document.title = "Empresas | Cooper Integrator";
    }, []);
    const { token } = useAuth();
    const [companies, setCompanies] = useState<Company[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

    // Filtros
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedSector, setSelectedSector] = useState<string>('');
    const [selectedStage, setSelectedStage] = useState<string>('');
    const [minRating, setMinRating] = useState<number>(0);

    // Fetch inicial a la API
    useEffect(() => {
        const fetchCompanies = async () => {
            if (!token) {
                console.log('⏳ Esperando token de autenticación...');
                return;
            }

            try {
                setIsLoading(true);
                setError(null);

                console.log('🔄 Obteniendo empresas de la API...');
                const result = await apiService.getCompanies(1, 50, '&companyType=Empresa&ownershipScope=claimed_or_membered');
                console.log('✅ Empresas obtenidas:', result);

                // Extraer el array de la propiedad "data"
                const backendCompanies = result.data || [];

                if (!Array.isArray(backendCompanies)) {
                    console.error('❌ La respuesta no es un array:', backendCompanies);
                    setError('Formato de datos inválido');
                    return;
                }

                // Usamos 'any' o un Record genérico para la lectura cruda de la API
                const mappedCompanies: Company[] = backendCompanies.map((c: Record<string, unknown>) => {
                    // Mapear stage a valores válidos basándonos en la propiedad "business_phase" que trae la BD
                    const rawStage = String(c.business_phase || c.businessPhase || c.stage || '');
                    const stageMap: Record<string, Company['stage']> = {
                        'idea': 'Idea',
                        'seed': 'Idea',
                        'ventas iniciales': 'Ventas Iniciales',
                        'crecimiento': 'Crecimiento',
                        'escala': 'Crecimiento',
                    };
                    const validStage: Company['stage'] = (['Idea', 'Ventas Iniciales', 'Crecimiento'].includes(rawStage))
                        ? rawStage as Company['stage']
                        : stageMap[rawStage.toLowerCase()] ?? undefined as unknown as Company['stage'];

                    // --- NUEVO: Extracción segura para evitar 'unknown' ---
                    const rawLogoUrl = c.logo_url || c.logoUrl;
                    const safeLogoUrl = typeof rawLogoUrl === 'string' ? rawLogoUrl : undefined;

                    // (Hacemos lo mismo para el onePagerUrl si tu modelo lo ocupa en algún lado)
                    const rawOnePagerUrl = c.one_pager_url || c.onePagerUrl;
                    const safeOnePagerUrl = typeof rawOnePagerUrl === 'string' ? rawOnePagerUrl : undefined;

                    const BACKEND_URL = API_URL;
                    const fullOnePagerUrl = safeOnePagerUrl && safeOnePagerUrl.startsWith('/') 
                        ? `${BACKEND_URL}${safeOnePagerUrl}` 
                        : safeOnePagerUrl;

                    const publicProfile = c.public_profile as Record<string, unknown> | undefined;
                    const rawFemaleLeadership = c.female_leadership ?? publicProfile?.femaleLeadership ?? publicProfile?.liderazgoFemenino;
                    const femaleLeadership = rawFemaleLeadership === true || rawFemaleLeadership === 'true' || (typeof rawFemaleLeadership === 'string' && /^(s[ií]|yes|1)$/i.test(rawFemaleLeadership.trim()));

                    return {
                        id: String(c.company_id),
                        name: String(c.company_name || 'Sin nombre'),
                        sector: String(c.company_market || ''),
                        description: String(c.description || 'Sin descripción'),
                        rating: typeof c.rating === 'number' ? c.rating : 4.0,
                        stage: validStage,
                        logoUrl: safeLogoUrl,
                        onePagerUrl: fullOnePagerUrl,
                        femaleLeadership: femaleLeadership || undefined
                    };
                });

                setCompanies(mappedCompanies);
            } catch (error) {
                console.error("❌ Error fetching companies:", error);
                setError(error instanceof Error ? error.message : 'Error desconocido');
            } finally {
                setIsLoading(false);
            }
        };

        fetchCompanies();
    }, [token]); // Volver a ejecutar cuando el token cambie

    const sectors = useMemo(() =>
        Array.from(new Set(companies.map(c => c.sector))),
        [companies]
    );

    const stages = useMemo(() =>
        Array.from(new Set(companies.map(c => c.stage).filter((s): s is Company['stage'] & string => !!s))),
        [companies]
    );

    // Filtro local sobre los datos ya traídos
    const filteredCompanies = useMemo(() => {
        return companies.filter(company => {
            const matchesSearch = company.name.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesSector = selectedSector ? company.sector === selectedSector : true;
            const matchesStage = selectedStage ? company.stage === selectedStage : true;
            const matchesRating = company.rating >= minRating;

            return matchesSearch && matchesSector && matchesStage && matchesRating;
        });
    }, [companies, searchTerm, selectedSector, selectedStage, minRating]);

    // Animación solo cuando hay datos y no está cargando
    useEffect(() => {
        if (filteredCompanies.length > 0 && !isLoading) {
            const timer = setTimeout(() => {
                animate('.animate-companies-card', {
                    opacity: [0, 1],
                    translateY: [15, 0],
                    delay: stagger(80),
                    easing: 'linear',
                    duration: 350
                });
            }, 50);
            return () => clearTimeout(timer);
        }
    }, [filteredCompanies, isLoading]);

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
                        {/* Glow decorativo */}
                        <div className="absolute -top-10 -right-10 w-40 h-40 bg-cyan-400/20 rounded-full blur-3xl" />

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
                                    {filteredCompanies.length}
                                </span>
                            </h3>

                            {/* Filtro Sector */}
                            <div className="mb-8">
                                <label className="block text-white/70 text-sm font-semibold mb-3 uppercase tracking-wider">Sector</label>
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-white/90 cursor-pointer hover:text-white transition-colors">
                                        <input
                                            type="radio"
                                            name="sector"
                                            checked={selectedSector === ''}
                                            onChange={() => setSelectedSector('')}
                                            className="accent-[#72efdd]"
                                        />
                                        Todos
                                    </label>
                                    {sectors.map(sector => (
                                        <label key={sector} className="flex items-center gap-2 text-white/90 cursor-pointer hover:text-white transition-colors">
                                            <input
                                                type="radio"
                                                name="sector"
                                                checked={selectedSector === sector}
                                                onChange={() => setSelectedSector(sector)}
                                                className="accent-[#72efdd]"
                                            />
                                            {sector}
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Filtro Etapa */}
                            <div className="mb-8">
                                <label className="block text-white/70 text-sm font-semibold mb-3 uppercase tracking-wider">Etapa</label>
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 text-white/90 cursor-pointer hover:text-white transition-colors">
                                        <input
                                            type="radio"
                                            name="stage"
                                            checked={selectedStage === ''}
                                            onChange={() => setSelectedStage('')}
                                            className="accent-[#72efdd]"
                                        />
                                        Todas
                                    </label>
                                    {stages.map(stage => (
                                        <label key={stage} className="flex items-center gap-2 text-white/90 cursor-pointer hover:text-white transition-colors">
                                            <input
                                                type="radio"
                                                name="stage"
                                                checked={selectedStage === stage}
                                                onChange={() => setSelectedStage(stage ?? '')}
                                                className="accent-[#72efdd]"
                                            />
                                            {stage}
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Filtro Rating */}
                            <div className="mb-8">
                                <label className="block text-white/70 text-sm font-semibold mb-3 uppercase tracking-wider">Rating Mínimo</label>
                                <div className="flex flex-row-reverse justify-end gap-1">
                                    {[5, 4, 3, 2, 1].map((star) => (
                                        <button
                                            key={star}
                                            onClick={() => setMinRating(minRating === star ? 0 : star)}
                                            className={`text-2xl transition-transform hover:scale-110 ${minRating >= star ? 'text-[#72efdd]' : 'text-white/20'}`}
                                        >
                                            ★
                                        </button>
                                    ))}
                                </div>
                                <p className="text-xs text-white/60 mt-2">
                                    {minRating > 0 ? `${minRating} estrellas o más` : 'Cualquier calificación'}
                                </p>
                            </div>

                            {/* Botón Reset */}
                            <button
                                onClick={() => {
                                    setSearchTerm('');
                                    setSelectedSector('');
                                    setSelectedStage('');
                                    setMinRating(0);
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
                <main className={`flex-1 transition-all duration-300 p-6 ${isFilterOpen ? 'ml-72' : 'ml-16'}`}>
                    <div className="max-w-7xl mx-auto">

                        {/* Header */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
                            <div>
                                <h1 className="text-4xl md:text-5xl font-bold bg-linear-to-r from-[#7400b8] via-[#5390d9] to-[#72efdd] bg-clip-text text-transparent mb-2">
                                    Empresas
                                </h1>
                                <p className="text-slate-500 mt-1 font-medium">Encuentra tu aliado estratégico</p>
                            </div>

                            {/* Barra de Búsqueda */}
                            <div className="relative w-full md:w-96 group">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <svg className="h-5 w-5 text-slate-400 group-focus-within:text-[#7400b8] transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                </div>
                                <input
                                    type="text"
                                    className="block w-full pl-10 pr-3 py-3 border border-slate-200 rounded-full leading-5 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#7400b8] focus:border-transparent transition shadow-sm"
                                    placeholder="Buscar empresa..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Estados de Carga/Error */}
                        {isLoading && (
                            <div className="text-center py-20">
                                <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-[#7400b8] mb-4"></div>
                                <p className="text-slate-600 font-medium">Cargando empresas...</p>
                            </div>
                        )}

                        {error && (
                            <div className="text-center py-20">
                                <div className="text-6xl mb-4">⚠️</div>
                                <h3 className="text-xl font-bold text-slate-700 mb-2">Error al cargar</h3>
                                <p className="text-slate-500 mb-4">{error}</p>
                                <button
                                    onClick={() => window.location.reload()}
                                    className="bg-linear-to-r from-[#7400b8] to-[#5e60ce] text-white px-6 py-2 rounded-lg font-semibold hover:shadow-lg transition-all"
                                >
                                    Reintentar
                                </button>
                            </div>
                        )}

                        {/* Resultados */}
                        {!isLoading && !error && (
                            filteredCompanies.length > 0 ? (
                                <CompanyGrid
                                    companies={filteredCompanies}
                                    onOpenCompany={setSelectedCompany}
                                />
                            ) : (
                                <div className="text-center py-20">
                                    <div className="text-6xl mb-4">🔍</div>
                                    <h3 className="text-xl font-bold text-slate-700">No se encontraron resultados</h3>
                                    <p className="text-slate-500">Intenta ajustar los filtros o la búsqueda.</p>
                                </div>
                            )
                        )}
                    </div>
                </main>

                <CompanyModal
                    company={selectedCompany}
                    onClose={() => setSelectedCompany(null)}
                />
            </div>
        </>
    );
};