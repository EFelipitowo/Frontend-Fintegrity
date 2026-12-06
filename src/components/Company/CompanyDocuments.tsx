import React, { useState, useRef, useEffect } from 'react';
import { animate, stagger } from 'animejs';

// Tipos exportados para usar en el mock data
export interface Doc {
    id: string;
    name: string;
    status: 'uploaded' | 'missing';
    date?: string;
}

export interface DocumentsData {
    finanzas: Doc[];
    legales: Doc[];
    negocio: Doc[];
    producto: Doc[];
}

export type CompanyDocumentFolder = keyof DocumentsData;

interface CompanyDocumentsProps {
    documents: DocumentsData;
    onUploadDocument?: (folder: CompanyDocumentFolder, file: File) => Promise<void>;
    uploadingFolder?: CompanyDocumentFolder | null;
    onDownloadDocument?: (doc: Doc) => Promise<void>;
    downloadingDocId?: string | null;
    onDeleteDocument?: (doc: Doc) => Promise<void>;
    deletingDocId?: string | null;
}

const DocumentSection = ({
    title,
    docs,
    emptyHint,
    folder,
    onUpload,
    isUploading,
    onDownloadDocument,
    downloadingDocId,
    onDeleteDocument,
    deletingDocId
}: {
    title: string;
    docs: Doc[];
    emptyHint: string;
    folder: CompanyDocumentFolder;
    onUpload?: (folder: CompanyDocumentFolder, file: File) => Promise<void>;
    isUploading?: boolean;
    onDownloadDocument?: (doc: Doc) => Promise<void>;
    downloadingDocId?: string | null;
    onDeleteDocument?: (doc: Doc) => Promise<void>;
    deletingDocId?: string | null;
}) => {
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const contentRef = useRef<HTMLDivElement>(null);
    const itemsRef = useRef<HTMLDivElement[]>([]);

    // Animación al colapsar/expandir
    useEffect(() => {
        if (!contentRef.current) return;

        if (isCollapsed) {
            animate(contentRef.current, {
                height: 0,
                opacity: 0,
                duration: 400,
                easing: 'easeOutExpo'
            });
        } else {
            animate(contentRef.current, {
                height: [0, 'auto'],
                opacity: [0, 1],
                duration: 500,
                easing: 'easeOutExpo'
            });

            // Animación en cascada para los items
            animate(itemsRef.current, {
                opacity: [0, 1],
                translateY: [20, 0],
                duration: 400,
                delay: stagger(80, { start: 100 }),
                easing: 'easeOutQuad'
            });
        }
    }, [isCollapsed]);

    // Animación al cambiar vista (grid <-> list)
    useEffect(() => {
        if (!contentRef.current || isCollapsed) return;

        animate(itemsRef.current, {
            opacity: [0, 1],
            scale: viewMode === 'grid' ? [0.9, 1] : [0.95, 1],
            translateX: viewMode === 'list' ? [-15, 0] : [0, 0],
            duration: 350,
            delay: stagger(60),
            easing: 'easeOutQuad'
        });
    }, [viewMode, isCollapsed]);

    // Registrar cada item en el ref array
    const registerItem = (el: HTMLDivElement | null, index: number) => {
        if (el) {
            itemsRef.current[index] = el;
        }
    };

    return (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm mb-6 transition-shadow duration-300 hover:shadow-md">
            {/* Header de la Sección */}
            <div className="bg-linear-to-r from-slate-50 to-emerald-50/30 p-4 border-b border-slate-200 flex justify-between items-center">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                    <span className="w-1.5 h-5 bg-linear-to-b from-emerald-500 to-cyan-500 rounded-full" />
                    {title}
                </h3>

                <div className="flex items-center gap-2">
                    {/* Toggle Vista Grid/Lista */}
                    <button
                        type="button"
                        onClick={() => {
                            const newMode = viewMode === 'grid' ? 'list' : 'grid';
                            setViewMode(newMode);
                        }}
                        className="h-8 px-2.5 flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:border-emerald-300 transition-all duration-200"
                        aria-label={viewMode === 'grid' ? `Ver ${title} en filas` : `Ver ${title} en grilla`}
                        title={viewMode === 'grid' ? 'Cambiar a vista en filas' : 'Cambiar a vista en grilla'}
                    >
                        {viewMode === 'grid' ? (
                            <>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                </svg>
                                <span className="text-[10px] font-bold uppercase">Filas</span>
                            </>
                        ) : (
                            <>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4h6v6H4V4zm10 0h6v6h-6V4zM4 14h6v6H4v-6zm10 0h6v6h-6v-6z" />
                                </svg>
                                <span className="text-[10px] font-bold uppercase">Grilla</span>
                            </>
                        )}
                    </button>

                    {/* Botón Subir Archivos */}
                    <label className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-all flex items-center gap-1 ${onUpload
                            ? 'text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border-emerald-200 cursor-pointer hover:shadow-sm'
                            : 'text-slate-400 bg-slate-100 border-slate-200 cursor-not-allowed'
                        }`}>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                        {isUploading ? 'Subiendo...' : 'Subir Archivos'}
                        <input
                            type="file"
                            className="hidden"
                            disabled={!onUpload || isUploading}
                            onChange={(event) => {
                                const selectedFile = event.target.files?.[0];
                                if (!selectedFile || !onUpload) return;
                                void onUpload(folder, selectedFile);
                                event.target.value = '';
                            }}
                        />
                    </label>

                    {/* Botón Colapsar/Expandir */}
                    <button
                        type="button"
                        onClick={() => setIsCollapsed((prev) => !prev)}
                        className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-600 transition-all duration-200"
                        aria-label={isCollapsed ? `Expandir ${title}` : `Colapsar ${title}`}
                        title={isCollapsed ? 'Expandir sección' : 'Colapsar sección'}
                    >
                        <svg
                            className={`w-4 h-4 transition-transform duration-300 ${isCollapsed ? 'rotate-180' : ''}`}
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Contenido de la Sección (Animado) */}
            <div
                ref={contentRef}
                className="overflow-hidden"
                style={{ height: isCollapsed ? 0 : 'auto' }}
            >
                <div className="bg-slate-50/50 p-6 border-x border-b border-slate-200">
                    {docs.length === 0 ? (
                        <div className="text-center py-4 space-y-2">
                            <p className="text-slate-400 text-sm font-medium italic">
                                No hay documentos en esta sección.
                            </p>
                            <p className="text-xs text-slate-500 max-w-xl mx-auto leading-relaxed">
                                {emptyHint}
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* Vista Grid */}
                            {viewMode === 'grid' ? (
                                <div className="flex flex-wrap gap-6">
                                    {docs.map((doc, index) => (
                                        <div
                                            key={doc.id}
                                            ref={(el) => registerItem(el, index)}
                                            className="group flex flex-col items-center gap-2 w-24"
                                        >
                                            <div className={`relative w-16 h-20 rounded-xl flex items-center justify-center border-2 transition-all cursor-pointer ${doc.status === 'missing'
                                                    ? 'bg-white border-dashed border-red-300 hover:border-red-500 hover:bg-red-50'
                                                    : 'bg-white border-emerald-200 hover:border-emerald-500 hover:shadow-lg hover:shadow-emerald-500/20'
                                                }`}>
                                                <div className="absolute top-0 right-0 w-4 h-4 bg-slate-100 border-b border-l border-slate-200 rounded-bl-lg" />

                                                {doc.status === 'missing' ? (
                                                    <svg className="w-8 h-8 text-red-300 group-hover:text-red-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                    </svg>
                                                ) : (
                                                    <svg className="w-8 h-8 text-emerald-400 group-hover:text-emerald-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 011.414.586l5.414 5.414a1 1 0 01.586 1.414V19a2 2 0 01-2 2z" />
                                                    </svg>
                                                )}
                                            </div>

                                            <div className="text-center w-full">
                                                <p className="text-xs font-bold text-slate-700 truncate w-full" title={doc.name}>{doc.name}</p>
                                                {doc.status === 'missing' && (
                                                    <span className="text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full border border-red-100 uppercase tracking-wider">
                                                        Faltante
                                                    </span>
                                                )}
                                                {doc.status === 'uploaded' && onDownloadDocument && (
                                                    <div className="mt-1 flex flex-col gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => void onDownloadDocument(doc)}
                                                            disabled={downloadingDocId === doc.id || deletingDocId === doc.id}
                                                            className="text-[10px] font-bold text-cyan-700 bg-cyan-50 px-2 py-0.5 rounded-full border border-cyan-100 uppercase tracking-wider hover:bg-cyan-100 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                                                        >
                                                            {downloadingDocId === doc.id ? 'Bajando...' : 'Descargar'}
                                                        </button>

                                                        {onDeleteDocument && (
                                                            <button
                                                                type="button"
                                                                onClick={() => void onDeleteDocument(doc)}
                                                                disabled={deletingDocId === doc.id || downloadingDocId === doc.id}
                                                                className="text-[10px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-full border border-red-100 uppercase tracking-wider hover:bg-red-100 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                                                            >
                                                                {deletingDocId === doc.id ? 'Eliminando...' : 'Eliminar'}
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                /* Vista Lista */
                                <div className="space-y-3">
                                    <div className="hidden sm:grid sm:grid-cols-[minmax(0,1fr)_140px_210px] gap-4 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                        <span className="text-left">Archivo</span>
                                        <span className="text-left">Fecha Subida</span>
                                        <span className="text-left">Acción</span>
                                    </div>
                                    {docs.map((doc, index) => (
                                        <div
                                            key={doc.id}
                                            ref={(el) => registerItem(el, index)}
                                            className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_140px_210px] gap-2 sm:gap-4 items-center bg-white border border-slate-200 rounded-xl px-3 py-3 hover:border-emerald-300 hover:shadow-sm transition-all duration-200"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-slate-700 truncate" title={doc.name}>{doc.name}</p>
                                                {doc.status === 'missing' && (
                                                    <span className="text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-full border border-red-100 uppercase tracking-wider">
                                                        Faltante
                                                    </span>
                                                )}
                                            </div>

                                            <div className="text-xs text-slate-600 font-medium text-left">
                                                {doc.date || '-'}
                                            </div>

                                            <div className="text-left">
                                                {doc.status === 'uploaded' && onDownloadDocument ? (
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => void onDownloadDocument(doc)}
                                                            disabled={downloadingDocId === doc.id || deletingDocId === doc.id}
                                                            className="text-xs font-bold text-cyan-700 bg-cyan-50 px-3 py-1.5 rounded-lg border border-cyan-100 hover:bg-cyan-100 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                                                        >
                                                            {downloadingDocId === doc.id ? 'Bajando...' : 'Descargar'}
                                                        </button>
                                                        {onDeleteDocument && (
                                                            <button
                                                                type="button"
                                                                onClick={() => void onDeleteDocument(doc)}
                                                                disabled={deletingDocId === doc.id || downloadingDocId === doc.id}
                                                                className="text-xs font-bold text-red-700 bg-red-50 px-3 py-1.5 rounded-lg border border-red-100 hover:bg-red-100 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                                                            >
                                                                {deletingDocId === doc.id ? 'Eliminando...' : 'Eliminar'}
                                                            </button>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-slate-400">-</span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export const CompanyDocuments: React.FC<CompanyDocumentsProps> = ({
    documents,
    onUploadDocument,
    uploadingFolder,
    onDownloadDocument,
    downloadingDocId,
    onDeleteDocument,
    deletingDocId
}) => {
    return (
        <>
            <DocumentSection
                title="Finanzas"
                docs={documents.finanzas}
                folder="finanzas"
                onUpload={onUploadDocument}
                isUploading={uploadingFolder === 'finanzas'}
                onDownloadDocument={onDownloadDocument}
                downloadingDocId={downloadingDocId}
                onDeleteDocument={onDeleteDocument}
                deletingDocId={deletingDocId}
                emptyHint="Puedes subir estados financieros, flujo de caja, proyecciones y métricas clave para facilitar el análisis financiero."
            />
            <DocumentSection
                title="Legales"
                docs={documents.legales}
                folder="legales"
                onUpload={onUploadDocument}
                isUploading={uploadingFolder === 'legales'}
                onDownloadDocument={onDownloadDocument}
                downloadingDocId={downloadingDocId}
                onDeleteDocument={onDeleteDocument}
                deletingDocId={deletingDocId}
                emptyHint="Incluye constitución de sociedad, poderes, RUT, patente municipal y otros respaldos legales relevantes."
            />
            <DocumentSection
                title="Negocio"
                docs={documents.negocio}
                folder="negocio"
                onUpload={onUploadDocument}
                isUploading={uploadingFolder === 'negocio'}
                onDownloadDocument={onDownloadDocument}
                downloadingDocId={downloadingDocId}
                onDeleteDocument={onDeleteDocument}
                deletingDocId={deletingDocId}
                emptyHint="Comparte tu modelo de negocio, estrategia comercial, tamaño de mercado, clientes objetivo o plan de crecimiento."
            />
            <DocumentSection
                title="Producto"
                docs={documents.producto}
                folder="producto"
                onUpload={onUploadDocument}
                isUploading={uploadingFolder === 'producto'}
                onDownloadDocument={onDownloadDocument}
                downloadingDocId={downloadingDocId}
                onDeleteDocument={onDeleteDocument}
                deletingDocId={deletingDocId}
                emptyHint="Adjunta fichas de producto, demos, roadmap, evidencia de tracción, arquitectura o documentación técnica."
            />
        </>
    );
};