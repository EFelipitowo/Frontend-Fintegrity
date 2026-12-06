import React, { useState, useMemo, useRef, useEffect } from 'react';
import { animate } from 'animejs';
import type { Convocatoria } from '../../types/convocatoria';

interface Props {
    convocatorias: Convocatoria[];
    selectedId: string;
    onSelect: (id: string) => void;
}

const getConvocatoriaStatus = (startDate: string, endDate: string): 'En curso' | 'Próxima' | 'Cerrada' => {
    const today = new Date().toISOString().split('T')[0];
    if (today < startDate) return 'Próxima';
    if (today > endDate) return 'Cerrada';
    return 'En curso';
};

export const ConvocatoriaSidebar: React.FC<Props> = ({ convocatorias, selectedId, onSelect }) => {
    const filterPanelRef = useRef<HTMLDivElement>(null);
    const switcherBgRef = useRef<HTMLDivElement>(null);

    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [searchBy, setSearchBy] = useState<'name' | 'sponsor'>('name');

    const [filterStatus, setFilterStatus] = useState<string>('');
    const [filterMinParticipants, setFilterMinParticipants] = useState<number | ''>('');
    const [filterStartDate, setFilterStartDate] = useState<string>('');
    const [filterEndDate, setFilterEndDate] = useState<string>('');
    const [filterTag, setFilterTag] = useState<string>('');
    const [filterSponsor, setFilterSponsor] = useState<string>('');

    useEffect(() => {
        if (!filterPanelRef.current) return;
        if (isFilterOpen) {
            animate(filterPanelRef.current, { height: [0, filterPanelRef.current.scrollHeight], opacity: [0, 1], duration: 400, easing: 'out-expo' });
        } else if (filterPanelRef.current.style.height) {
            animate(filterPanelRef.current, { height: [filterPanelRef.current.scrollHeight, 0], opacity: [1, 0], duration: 300, easing: 'out-quad' });
        }
    }, [isFilterOpen]);

    useEffect(() => {
        if (switcherBgRef.current) {
            animate(switcherBgRef.current, { translateX: searchBy === 'name' ? '0%' : '100%', duration: 300, easing: 'out-expo' });
        }
    }, [searchBy]);

    const allTags = useMemo(() => Array.from(new Set(convocatorias.flatMap(c => c.tags))), [convocatorias]);
    const allSponsors = useMemo(() => Array.from(new Set(convocatorias.map(c => c.sponsor))), [convocatorias]);

    const clearFilters = () => {
        setSearchTerm(''); setFilterStatus(''); setFilterMinParticipants('');
        setFilterStartDate(''); setFilterEndDate(''); setFilterTag(''); setFilterSponsor('');
    };

    const activeFiltersCount = [filterStatus, filterMinParticipants, filterStartDate, filterEndDate, filterTag, filterSponsor].filter(Boolean).length;

    const filteredConvocatorias = useMemo(() => {
        return convocatorias.filter(conv => {
            const currentStatus = getConvocatoriaStatus(conv.startDate, conv.endDate);
            const matchesSearch = conv[searchBy].toLowerCase().includes(searchTerm.toLowerCase());
            const matchesStatus = filterStatus ? currentStatus === filterStatus : true;
            const matchesParticipants = filterMinParticipants !== '' ? conv.participantCount >= Number(filterMinParticipants) : true;
            const matchesTag = filterTag ? conv.tags.includes(filterTag) : true;
            const matchesSponsor = filterSponsor ? conv.sponsor === filterSponsor : true;
            const matchesStartDate = filterStartDate ? conv.endDate >= filterStartDate : true;
            const matchesEndDate = filterEndDate ? conv.startDate <= filterEndDate : true;

            return matchesSearch && matchesStatus && matchesParticipants && matchesStartDate && matchesEndDate && matchesTag && matchesSponsor;
        });
    }, [convocatorias, searchTerm, searchBy, filterStatus, filterMinParticipants, filterStartDate, filterEndDate, filterTag, filterSponsor]);

    return (
        <aside className="w-96 bg-white border-r border-slate-200 flex flex-col shadow-xl z-20 h-full relative">
            <div className="p-5 border-b border-slate-100 bg-white">
                
                {/* Switcher Búsqueda */}
                <div className="flex relative bg-slate-100 p-1 rounded-xl mb-4">
                    <div ref={switcherBgRef} className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] bg-white shadow-sm rounded-lg pointer-events-none" />
                    <button onClick={() => setSearchBy('name')} className={`relative z-10 flex-1 text-xs font-bold py-2 transition-colors duration-200 ${searchBy === 'name' ? 'text-[#7400b8]' : 'text-slate-500 hover:text-slate-700'}`}>Por Nombre</button>
                    <button onClick={() => setSearchBy('sponsor')} className={`relative z-10 flex-1 text-xs font-bold py-2 transition-colors duration-200 ${searchBy === 'sponsor' ? 'text-[#7400b8]' : 'text-slate-500 hover:text-slate-700'}`}>Por Patrocinador</button>
                </div>

                {/* Input y Botón de Filtros */}
                <div className="flex gap-2">
                    <div className="flex-1 relative group">
                        <svg className="absolute left-3.5 top-3 w-4 h-4 text-slate-400 group-focus-within:text-[#7400b8] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        <input type="text" placeholder={`Buscar ${searchBy === 'name' ? 'convocatoria' : 'patrocinador'}...`}
                            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] transition-all" 
                            value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} 
                        />
                    </div>

                    <button onClick={() => setIsFilterOpen(!isFilterOpen)} className={`relative p-3 rounded-xl border transition-all ${isFilterOpen ? 'bg-[#7400b8] border-[#7400b8] text-white shadow-md' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300'}`}>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                        </svg>
                        {activeFiltersCount > 0 && <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#72efdd] border-2 border-white text-[10px] font-bold text-[#0f172a] shadow-sm">{activeFiltersCount}</span>}
                    </button>
                </div>

                {/* Panel de Filtros Desplegable */}
                <div ref={filterPanelRef} className="overflow-hidden h-0 opacity-0 mt-3">
                    <div className="p-5 bg-white border border-slate-200 rounded-2xl text-slate-800 text-sm space-y-4 shadow-xl">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-slate-500 text-xs font-bold uppercase tracking-wide">Estado</label>
                                <select className="w-full mt-1.5 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-700 text-xs focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] outline-none" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                                    <option value="">Todos</option>
                                    <option value="En curso">En curso</option>
                                    <option value="Próxima">Próxima</option>
                                    <option value="Cerrada">Cerrada</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-slate-500 text-xs font-bold uppercase tracking-wide">Mín. Participantes</label>
                                <input type="number" min="0" placeholder="Ej: 50" className="w-full mt-1.5 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-700 text-xs focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] outline-none" value={filterMinParticipants} onChange={(e) => setFilterMinParticipants(e.target.value ? Number(e.target.value) : '')} />
                            </div>
                        </div>

                        <div>
                            <label className="text-slate-500 text-xs font-bold uppercase tracking-wide">Rango de Fechas</label>
                            <div className="grid grid-cols-2 gap-4 mt-1.5">
                                <input type="date" className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-slate-700 text-xs focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] outline-none" value={filterStartDate} onChange={(e) => setFilterStartDate(e.target.value)} />
                                <input type="date" className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-slate-700 text-xs focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] outline-none" value={filterEndDate} onChange={(e) => setFilterEndDate(e.target.value)} />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-slate-500 text-xs font-bold uppercase tracking-wide">Patrocinador</label>
                                <select className="w-full mt-1.5 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-700 text-xs focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] outline-none" value={filterSponsor} onChange={(e) => setFilterSponsor(e.target.value)}>
                                    <option value="">Todos</option>
                                    {allSponsors.map(sponsor => <option key={sponsor} value={sponsor}>{sponsor}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-slate-500 text-xs font-bold uppercase tracking-wide">Sector / Tag</label>
                                <select className="w-full mt-1.5 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-slate-700 text-xs focus:ring-2 focus:ring-[#7400b8]/20 focus:border-[#7400b8] outline-none" value={filterTag} onChange={(e) => setFilterTag(e.target.value)}>
                                    <option value="">Todas</option>
                                    {allTags.map(tag => <option key={tag} value={tag}>{tag}</option>)}
                                </select>
                            </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100">
                            <button onClick={clearFilters} disabled={activeFiltersCount === 0 && !searchTerm} className="w-full py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold rounded-xl transition-colors">Limpiar Filtros</button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Lista de Convocatorias */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
                {filteredConvocatorias.length > 0 ? (
                    filteredConvocatorias.map((conv) => {
                        const status = getConvocatoriaStatus(conv.startDate, conv.endDate);
                        return (
                            <div
                                key={conv.id}
                                onClick={() => onSelect(conv.id)}
                                className={`p-5 rounded-2xl cursor-pointer transition-all border ${selectedId === conv.id ? 'bg-[#7400b8]/5 border-[#7400b8]/30 shadow-sm' : 'bg-white border-slate-200 hover:border-[#7400b8]/20 hover:shadow-md'}`}
                            >
                                <div className="flex justify-between items-start mb-2">
                                    <h3 className={`font-bold leading-tight ${selectedId === conv.id ? 'text-[#7400b8]' : 'text-slate-900'}`}>{conv.name}</h3>
                                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap ml-3 border ${status === 'En curso' ? 'bg-[#72efdd]/20 text-[#0f172a] border-[#72efdd]/30' : status === 'Próxima' ? 'bg-[#5390d9]/10 text-[#5390d9] border-[#5390d9]/20' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                                        {status}
                                    </span>
                                </div>
                                <p className="text-sm font-semibold text-slate-500 mb-4">{conv.sponsor}</p>

                                <div className="flex flex-wrap gap-1.5">
                                    {conv.tags.slice(0, 2).map(tag => (
                                        <span key={tag} className="text-[10px] font-medium bg-slate-50 text-slate-500 px-2 py-1 rounded-lg border border-slate-100">
                                            {tag}
                                        </span>
                                    ))}
                                    {conv.tags.length > 2 && (
                                        <span className="text-[10px] font-medium bg-slate-50 text-slate-500 px-2 py-1 rounded-lg border border-slate-100">+{conv.tags.length - 2}</span>
                                    )}
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <div className="text-center py-10 text-slate-400">
                        <div className="text-3xl mb-2 opacity-50">📂</div>
                        <p className="text-sm font-medium">No hay convocatorias que coincidan.</p>
                        <button onClick={clearFilters} className="text-[#7400b8] text-xs font-bold mt-2 hover:underline">Limpiar filtros</button>
                    </div>
                )}
            </div>
        </aside>
    );
};