import React, { useMemo, useState } from 'react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell
} from 'recharts';

import type { FinancialDataPoint, CostDataPoint, KPI } from '../../types/company';

interface DashboardProps {
    financialData: FinancialDataPoint[];
    costData: CostDataPoint[];
    kpi: KPI;
}

interface TooltipPayload {
    name: string;
    value: number;
    color: string;
    dataKey?: string;
    payload?: Record<string, unknown>;
}

interface CustomTooltipProps {
    active?: boolean;
    payload?: TooltipPayload[];
    label?: string;
}

interface ChartDataPoint {
    name: string;
    [key: string]: string | number;
}

const YEAR_COLORS = [
    '#7400b8', // Púrpura principal
    '#5390d9', // Azul
    '#72efdd', // Turquesa
    '#5e60ce', // Púrpura medio
    '#4ea8de', // Azul claro
    '#6930c3', // Púrpura oscuro
    '#48bfe3', // Cyan
    '#64dfdf'  // Turquesa claro
];

const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const CustomTooltip = ({ active, payload, label }: CustomTooltipProps) => {
    if (!active || !payload || payload.length === 0) return null;

    const sortedPayload = [...payload].sort((a, b) => (b.value || 0) - (a.value || 0));

    return (
        <div className="bg-white p-4 rounded-xl shadow-lg border border-slate-200 min-w-64">
            <p className="font-bold text-slate-700 mb-3 text-sm border-b border-slate-100 pb-2">{label}</p>
            <div className="space-y-2">
                {sortedPayload.map((entry, index) => {
                    // Extraer el año del dataKey (formato: year_2024)
                    const year = entry.dataKey?.toString().replace('year_', '') || entry.name;

                    return (
                        <div key={index} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div
                                    className="w-3 h-3 rounded-full"
                                    style={{ backgroundColor: entry.color }}
                                />
                                <span className="text-xs font-medium text-slate-600">
                                    {year}
                                </span>
                            </div>
                            <span
                                className="font-bold text-sm"
                                style={{ color: entry.color }}
                            >
                                ${entry.value.toLocaleString('es-CL')}
                            </span>
                        </div>
                    );
                })}
            </div>
            <div className="mt-3 pt-2 border-t border-slate-100 text-xs text-slate-400">
                Total: ${sortedPayload.reduce((sum, entry) => sum + (entry.value || 0), 0).toLocaleString('es-CL')}
            </div>
        </div>
    );
};

export const CompanyDashboard: React.FC<DashboardProps> = ({
    financialData,
    costData,
    kpi
}) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [startDate, setStartDate] = useState(() => {
        if (!financialData?.length) return '';

        const dates = financialData.map(item => new Date(item.date));
        const maxDate = new Date(Math.max(...dates.map(d => d.getTime())));
        const minDate = new Date(maxDate);
        minDate.setMonth(minDate.getMonth() - 12);

        return minDate.toISOString().split('T')[0];
    });

    const [endDate, setEndDate] = useState(() => {
        if (!financialData?.length) return '';

        const dates = financialData.map(item => new Date(item.date));
        const maxDate = new Date(Math.max(...dates.map(d => d.getTime())));

        return maxDate.toISOString().split('T')[0];
    });


    const { processedChartData, yearsInRange } = useMemo(() => {
        if (!financialData || financialData.length === 0) {
            return { processedChartData: [], yearsInRange: [] };
        }

        const start = new Date(startDate);
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);

        const filteredData = financialData.filter(item => {
            const itemDate = new Date(item.date);
            return itemDate >= start && itemDate <= end;
        });

        if (filteredData.length === 0) {
            return { processedChartData: [], yearsInRange: [] };
        }

        const yearsSet = new Set<number>();

        filteredData.forEach(item => {
            const date = new Date(item.date);
            yearsSet.add(date.getFullYear());
        });

        const yearsInRange = Array.from(yearsSet).sort((a, b) => b - a);

        const result: ChartDataPoint[] = [];

        const uniqueMonths = Array.from(
            new Set(filteredData.map(item => {
                const date = new Date(item.date);
                return date.getMonth();
            }))
        ).sort((a, b) => a - b);

        uniqueMonths.forEach(month => {
            const monthData: ChartDataPoint = {
                name: MONTH_NAMES[month]
            };

            yearsInRange.forEach(year => {
                const monthYearData = filteredData.filter(item => {
                    const date = new Date(item.date);
                    return date.getMonth() === month && date.getFullYear() === year;
                });

                monthData[`year_${year}`] = monthYearData.reduce((sum, item) => sum + item.value, 0);
            });

            result.push(monthData);
        });

        return {
            processedChartData: result,
            yearsInRange
        };
    }, [financialData, startDate, endDate]);
    const renderBars = useMemo(() => {
        return yearsInRange.map((year, index) => {
            const color = YEAR_COLORS[index % YEAR_COLORS.length];

            return (
                <Bar
                    key={year}
                    dataKey={`year_${year}`}
                    name={year.toString()}
                    fill={color}
                    radius={[4, 4, 0, 0]}
                    barSize={30}
                />
            );
        });
    }, [yearsInRange]);

    const pieDataWithColors = useMemo(() => {
        return costData.map((item, index) => ({
            ...item,
            fill: YEAR_COLORS[index % YEAR_COLORS.length]
        }));
    }, [costData]);

    // Formateador para valores en el eje Y
    const formatYAxis = (value: number) => {
        if (value >= 1000000) {
            return `$${(value / 1000000).toFixed(1)}M`;
        }
        if (value >= 1000) {
            return `$${(value / 1000).toFixed(0)}k`;
        }
        return `$${value}`;
    };

    return (
        <>
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                {/* Header */}
                <div className="bg-linear-to-r from-[#7400b8] to-[#5390d9] p-4 flex flex-col sm:flex-row justify-between items-center gap-4">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <svg className="w-6 h-6 text-[#72efdd]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                        Resumen Financiero
                    </h2>

                    {/* Selectores de Fecha */}
                    <div className="flex flex-wrap items-center gap-3 bg-white/10 p-1.5 rounded-lg border border-white/20 backdrop-blur-sm">
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] text-white/70 font-bold uppercase tracking-wider pl-1">Desde:</span>
                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="bg-white/10 text-white text-xs border border-white/20 rounded px-2 py-1 
                                            focus:outline-none focus:ring-1 focus:ring-[#72efdd] cursor-pointer
                                            [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert"
                            />
                        </div>
                        <div className="w-px h-4 bg-white/20 hidden sm:block"></div>
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] text-white/70 font-bold uppercase tracking-wider">Hasta:</span>
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="bg-white/10 text-white text-xs border border-white/20 rounded px-2 py-1 
                                            focus:outline-none focus:ring-1 focus:ring-[#72efdd] cursor-pointer
                                            [&::-webkit-calendar-picker-indicator]:filter [&::-webkit-calendar-picker-indicator]:invert"
                            />
                        </div>
                        <div className="w-px h-4 bg-white/20 hidden sm:block"></div>
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] text-white/70 font-bold uppercase tracking-wider">Años:</span>
                            <span className="text-sm font-bold text-[#72efdd]">
                                {yearsInRange.length}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="p-6">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* GRÁFICA PRINCIPAL */}
                        <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200">
                            <div className="flex justify-between items-center mb-6">
                                <div>
                                    <h3 className="font-bold text-slate-700">Ingresos por Mes y Año</h3>
                                    <p className="text-xs text-slate-400">
                                        {yearsInRange.length > 0 ? (
                                            <>Mostrando {yearsInRange.length} {yearsInRange.length === 1 ? 'año' : 'años'}: {yearsInRange.join(' - ')}</>
                                        ) : (
                                            'Selecciona un rango de fechas'
                                        )}
                                    </p>
                                </div>
                                <button
                                    onClick={() => setIsExpanded(true)}
                                    className="p-2 rounded-lg text-slate-400 hover:text-[#7400b8] hover:bg-slate-50 transition"
                                    title="Expandir gráfico"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                                    </svg>
                                </button>
                            </div>

                            {processedChartData.length > 0 ? (
                                <div className="h-80 w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart
                                            data={processedChartData}
                                            margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                                        >
                                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                            <XAxis
                                                dataKey="name"
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fill: '#94a3b8', fontSize: 12 }}
                                                dy={10}
                                            />
                                            <YAxis
                                                axisLine={false}
                                                tickLine={false}
                                                tick={{ fill: '#94a3b8', fontSize: 12 }}
                                                tickFormatter={formatYAxis}
                                            />
                                            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(116, 0, 184, 0.1)' }} />
                                            {renderBars}
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            ) : (
                                <div className="h-80 flex items-center justify-center bg-slate-50 rounded-xl border border-slate-200">
                                    <div className="text-center">
                                        <div className="text-4xl mb-3 opacity-30">📊</div>
                                        <p className="text-slate-500 font-medium">No hay datos en el rango seleccionado</p>
                                        <p className="text-xs text-slate-400 mt-1">Ajusta las fechas para ver información</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* COLUMNA DERECHA (Widgets) */}
                        <div className="space-y-6">
                            {/* Widget 1: Progreso */}
                            <div className="bg-white p-6 rounded-xl border border-slate-200">
                                <div className="flex justify-between mb-4">
                                    <h3 className="font-bold text-slate-700 text-sm">Progreso Anual</h3>
                                    <span className={`px-2 py-0.5 rounded text-xs font-bold ${kpi.progress >= 70
                                        ? 'text-[#72efdd] bg-[#72efdd]/10'
                                        : 'text-amber-500 bg-amber-50'
                                        }`}>
                                        {kpi.progress >= 70 ? 'On Track' : 'Atención'}
                                    </span>
                                </div>
                                <div className="mb-2 flex justify-between text-xs text-slate-500">
                                    <span>{kpi.progress}% completado</span>
                                    <span>Meta: {kpi.goal}</span>
                                </div>
                                <div className="w-full bg-slate-100 rounded-full h-2.5">
                                    <div
                                        className="bg-linear-to-r from-[#7400b8] to-[#5390d9] h-2.5 rounded-full transition-all duration-1000"
                                        style={{ width: `${kpi.progress}%` }}
                                    />
                                </div>
                            </div>

                            {/* Widget 2: Salud Financiera */}
                            <div className="bg-white p-6 rounded-xl border border-slate-200 relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-[#72efdd]/5 rounded-full blur-2xl" />
                                <h3 className="font-bold text-slate-700 text-sm mb-4 relative z-10">Salud Financiera</h3>
                                <div className="flex justify-center relative h-28">
                                    <div className="w-40 h-24 bg-slate-100 rounded-t-full overflow-hidden relative">
                                        <div
                                            className="absolute bottom-0 left-0 w-full h-full transition-all duration-1000"
                                            style={{ 
                                                background: `conic-gradient(
                                                    from 270deg at 50% 100%, 
                                                    ${kpi.healthScore >= 70 ? '#72efdd' : kpi.healthScore >= 40 ? '#f59e0b' : '#ef4444'} 0deg ${kpi.healthScore * 1.8}deg, 
                                                    #e2e8f0 ${kpi.healthScore * 1.8}deg 180deg, 
                                                    transparent 180deg)`
                                            }}
                                        />
                                        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-28 h-16 bg-white rounded-t-full flex items-end justify-center pb-2">
                                            <span className="text-3xl font-bold text-[#7400b8]">{kpi.healthScore}%</span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Widget 3: Distribución de Costos */}
                            {pieDataWithColors.length > 0 && (
                                <div className="bg-white p-6 rounded-xl border border-slate-200">
                                    <h3 className="font-bold text-slate-700 text-sm mb-4">Distribución de Costos</h3>
                                    <div className="flex items-center gap-4">
                                        <div className="w-24 h-24 shrink-0">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <PieChart>
                                                    <Pie
                                                        data={pieDataWithColors}
                                                        innerRadius={28}
                                                        outerRadius={40}
                                                        paddingAngle={2}
                                                        dataKey="value"
                                                        stroke="none"
                                                    >
                                                        {pieDataWithColors.map((entry, index) => (
                                                            <Cell key={`cell-${index}`} fill={entry.fill} />
                                                        ))}
                                                    </Pie>
                                                </PieChart>
                                            </ResponsiveContainer>
                                        </div>
                                        <div className="flex-1">
                                            {pieDataWithColors.map((item, index) => (
                                                <div key={index} className="flex items-center justify-between text-xs mb-1.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="w-2 h-2 rounded-full block" style={{ backgroundColor: item.fill }} />
                                                        <span className="text-slate-600">{item.name}</span>
                                                    </div>
                                                    <span className="font-bold text-slate-700">{item.value}%</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* MODAL EXPANDIDO */}
            {isExpanded && (
                <div className="fixed inset-0 z-50 bg-slate-900/90 backdrop-blur-sm flex items-center justify-center p-4 md:p-10 animate-fade-in rounded-2xl">
                    <div className="bg-white rounded-2xl w-full h-full max-w-7xl p-8 flex flex-col shadow-2xl relative">
                        <button
                            onClick={() => setIsExpanded(false)}
                            className="absolute top-6 right-6 p-3 bg-slate-100 rounded-full hover:bg-slate-200 transition z-10 shadow-lg group"
                        >
                            <svg className="w-6 h-6 text-slate-600 group-hover:text-[#7400b8] transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>

                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 pr-16">
                            <h2 className="text-2xl font-bold text-slate-800">Análisis Detallado de Ingresos</h2>
                            <div className="bg-linear-to-r from-[#7400b8]/10 to-[#5390d9]/10 px-4 py-2 rounded-full border border-[#7400b8]/20">
                                <span className="text-sm font-medium text-slate-700">
                                    {startDate} <span className="mx-2 text-[#7400b8]">→</span> {endDate}
                                </span>
                            </div>
                        </div>

                        <div className="flex-1 w-full min-h-0 mb-8">
                            {processedChartData.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart
                                        data={processedChartData}
                                        margin={{ top: 30, right: 40, left: 40, bottom: 20 }}
                                    >
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                        <XAxis
                                            dataKey="name"
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fill: '#64748b', fontSize: 14, fontWeight: 500 }}
                                            dy={10}
                                        />
                                        <YAxis
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fill: '#64748b', fontSize: 14 }}
                                            tickFormatter={formatYAxis}
                                        />
                                        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(116, 0, 184, 0.1)' }} />
                                        {renderBars}
                                    </BarChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="h-full flex items-center justify-center bg-slate-50 rounded-xl">
                                    <p className="text-slate-500">No hay datos para mostrar</p>
                                </div>
                            )}
                        </div>

                        {/* Leyenda de años */}
                        {yearsInRange.length > 0 && (
                            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                                <div className="flex items-center justify-center gap-4 flex-wrap">
                                    {yearsInRange.map((year, index) => {
                                        const color = YEAR_COLORS[index % YEAR_COLORS.length];
                                        return (
                                            <div key={year} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white shadow-sm">
                                                <div className="w-4 h-4 rounded" style={{ backgroundColor: color }} />
                                                <span className="font-medium text-slate-700">{year}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );
};