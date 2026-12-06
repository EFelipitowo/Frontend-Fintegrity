import { useEffect, useMemo, useState } from 'react';

export interface ReportCompanyOption {
    companyId: string;
    companyName: string;
    ownerEmail?: string | null;
}

interface CreateReportModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (payload: { reportName: string; companyId: string; file: File; ownerEmail?: string | null }) => Promise<void>;
    companies: ReportCompanyOption[];
    preselectedCompanyId?: string;
    isSubmitting?: boolean;
    title?: string;
}

export const CreateReportModal = ({
    isOpen,
    onClose,
    onSubmit,
    companies,
    preselectedCompanyId,
    isSubmitting = false,
    title = 'Crear Reporte'
}: CreateReportModalProps) => {
    const [reportName, setReportName] = useState('');
    const [companySearch, setCompanySearch] = useState('');
    const [selectedCompanyId, setSelectedCompanyId] = useState('');
    const [reportFile, setReportFile] = useState<File | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isOpen) return;

        const initialCompanyId = preselectedCompanyId || '';
        const initialCompany = companies.find((company) => company.companyId === initialCompanyId);

        setReportName('');
        setSelectedCompanyId(initialCompanyId);
        setCompanySearch(initialCompany?.companyName || '');
        setReportFile(null);
        setError('');
    }, [isOpen, preselectedCompanyId, companies]);

    const filteredCompanies = useMemo(() => {
        const normalizedSearch = companySearch.trim().toLowerCase();
        if (!normalizedSearch) return companies;

        return companies.filter((company) => {
            const normalizedName = company.companyName.toLowerCase();
            const normalizedEmail = (company.ownerEmail || '').toLowerCase();
            return normalizedName.includes(normalizedSearch) || normalizedEmail.includes(normalizedSearch);
        });
    }, [companySearch, companies]);

    const selectedCompany = companies.find((company) => company.companyId === selectedCompanyId);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const normalizedName = reportName.trim();
        if (!normalizedName) {
            setError('Debes ingresar un nombre para el reporte.');
            return;
        }

        if (!selectedCompanyId) {
            setError('Debes seleccionar una compañía.');
            return;
        }

        if (!reportFile) {
            setError('Debes adjuntar un archivo para el reporte.');
            return;
        }

        setError('');
        await onSubmit({
            reportName: normalizedName,
            companyId: selectedCompanyId,
            file: reportFile,
            ownerEmail: selectedCompany?.ownerEmail
        });
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <button
                type="button"
                aria-label="Cerrar modal"
                className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
                onClick={onClose}
            />

            <div className="relative z-10 w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                    <h3 className="text-lg font-bold text-slate-800">{title}</h3>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
                        aria-label="Cerrar"
                    >
                        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5 px-6 py-5">
                    <div>
                        <label htmlFor="report-name" className="mb-1 block text-sm font-bold text-slate-700">
                            Nombre del reporte
                        </label>
                        <input
                            id="report-name"
                            type="text"
                            value={reportName}
                            onChange={(event) => setReportName(event.target.value)}
                            placeholder="Ej: Diagnóstico Financiero Q2"
                            className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-700 outline-none transition-all focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20"
                        />
                    </div>

                    <div>
                        <label htmlFor="company-search" className="mb-1 block text-sm font-bold text-slate-700">
                            Compañía
                        </label>
                        <input
                            id="company-search"
                            type="text"
                            value={companySearch}
                            onChange={(event) => {
                                if (!preselectedCompanyId) {
                                    setSelectedCompanyId('');
                                    setCompanySearch(event.target.value);
                                }
                            }}
                            disabled={Boolean(preselectedCompanyId)}
                            placeholder="Buscar por nombre o email del owner"
                            className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-700 outline-none transition-all focus:border-[#7400b8] focus:ring-2 focus:ring-[#7400b8]/20 disabled:cursor-not-allowed disabled:bg-slate-50"
                        />

                        {!preselectedCompanyId && (
                            <div className="mt-2 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                                {filteredCompanies.length > 0 ? (
                                    filteredCompanies.map((company) => {
                                        const isSelected = company.companyId === selectedCompanyId;
                                        return (
                                            <button
                                                key={company.companyId}
                                                type="button"
                                                onClick={() => {
                                                    setSelectedCompanyId(company.companyId);
                                                    setCompanySearch(company.companyName);
                                                }}
                                                className={`flex w-full flex-col items-start gap-0.5 border-b border-slate-100 px-4 py-2.5 text-left transition-colors last:border-b-0 ${isSelected ? 'bg-[#7400b8]/10' : 'hover:bg-slate-50'
                                                    }`}
                                            >
                                                <span className="text-sm font-bold text-slate-800">{company.companyName}</span>
                                                <span className="text-xs text-slate-500">
                                                    Owner: {company.ownerEmail || 'Sin email disponible'}
                                                </span>
                                            </button>
                                        );
                                    })
                                ) : (
                                    <div className="px-4 py-3 text-sm text-slate-500">No hay resultados para la búsqueda.</div>
                                )}
                            </div>
                        )}

                        {selectedCompany && (
                            <p className="mt-2 text-xs font-medium text-slate-500">
                                Empresa seleccionada: {selectedCompany.companyName}
                                {selectedCompany.ownerEmail ? ` (${selectedCompany.ownerEmail})` : ''}
                            </p>
                        )}
                    </div>

                    <div>
                        <label htmlFor="report-file" className="mb-1 block text-sm font-bold text-slate-700">
                            Archivo del reporte
                        </label>
                        <input
                            id="report-file"
                            type="file"
                            onChange={(event) => {
                                const file = event.target.files?.[0] || null;
                                setReportFile(file);
                            }}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-[#7400b8]/10 file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-[#7400b8] hover:file:bg-[#7400b8]/15"
                        />
                        {reportFile && (
                            <p className="mt-2 text-xs font-medium text-slate-500">
                                Archivo seleccionado: {reportFile.name}
                            </p>
                        )}
                    </div>

                    {error && (
                        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
                            {error}
                        </p>
                    )}

                    <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 transition-colors hover:bg-slate-50"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#7400b8] px-4 py-2 text-sm font-bold text-white transition-all hover:bg-[#6400a0] disabled:cursor-not-allowed disabled:opacity-70"
                        >
                            {isSubmitting && (
                                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
                                    <path d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" fill="currentColor" className="opacity-75" />
                                </svg>
                            )}
                            {isSubmitting ? 'Creando...' : 'Crear Reporte'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
