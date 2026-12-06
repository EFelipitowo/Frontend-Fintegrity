import { useState, useRef, useEffect } from 'react';

interface OnePagerSectionProps {
    onSave?: (file: File) => void | Promise<void>;
    onRemove?: () => void;
    initialFileUrl?: string | null;
    initialFileName?: string | null;
}

export const OnePagerSection = ({
    onSave,
    onRemove,
    initialFileUrl = null,
    initialFileName = null
}: OnePagerSectionProps) => {
    const [pendingFile, setPendingFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(initialFileUrl);
    const [isSaving, setIsSaving] = useState(false);
    const [showToast, setShowToast] = useState(false);
    const [toastMessage, setToastMessage] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Sincronizar si la URL inicial cambia desde el componente padre
    useEffect(() => {
        setPreviewUrl(initialFileUrl);
        setPendingFile(null);
    }, [initialFileUrl]);

    // Mostrar toast notification
    const showNotification = (message: string) => {
        setToastMessage(message);
        setShowToast(true);
        setTimeout(() => setShowToast(false), 3000);
    };

    // Manejar selección de OnePager (Vista Previa)
    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.type !== 'application/pdf') {
                showNotification('⚠️ Solo se permiten archivos PDF');
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                showNotification('⚠️ El archivo no puede superar 5MB');
                return;
            }
            
            // Guardamos el archivo y creamos URL local, pero no subimos aún
            setPendingFile(file);
            setPreviewUrl(URL.createObjectURL(file));
            e.target.value = ''; // Limpiamos el input
        }
    };

    // Confirmar subida
    const handleConfirm = async () => {
        if (!pendingFile || !onSave) return;
        setIsSaving(true);
        try {
            await onSave(pendingFile);
        } catch (error) {
            console.error(error);
        } finally {
            setIsSaving(false);
        }
    };

    // Cancelar subida
    const handleCancel = () => {
        setPendingFile(null);
        setPreviewUrl(initialFileUrl);
    };

    // Eliminar OnePager
    const handleRemoveOnePager = () => {
        setPendingFile(null);
        setPreviewUrl(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        if (onRemove) {
            onRemove();
        }
    };

    return (
        <>
            {/* Toast Notification */}
            {showToast && (
                <div className="fixed top-24 right-6 z-50 animate-slide-in-right">
                    <div className="bg-slate-800 text-white px-6 py-3 rounded-xl shadow-lg shadow-slate-800/30 flex items-center gap-3">
                        <span className="text-lg">{toastMessage.split(' ')[0]}</span>
                        <span className="font-medium text-sm">{toastMessage.slice(2)}</span>
                    </div>
                </div>
            )}

            <div className="space-y-6 animate-fade-in">
                <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
                    <div className="flex items-start justify-between mb-6">
                        <div>
                            <h2 className="text-2xl font-bold text-slate-800 mb-2 flex items-center gap-3">
                                <span className="w-1.5 h-7 bg-linear-to-b from-emerald-500 to-cyan-500 rounded-full" />
                                Gestión de OnePager
                            </h2>
                            <p className="text-slate-500 text-sm">
                                El OnePager es un resumen ejecutivo de una página que presenta tu empresa a inversionistas y fondos.
                            </p>
                        </div>
                        {previewUrl && !pendingFile && !previewUrl.includes('default-onepager') && (
                            <span className="px-3 py-1.5 rounded-full text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 uppercase tracking-wider">
                                ✓ Activo
                            </span>
                        )}
                        {pendingFile && (
                            <span className="px-3 py-1.5 rounded-full text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 uppercase tracking-wider animate-pulse">
                                ⏳ Cambios sin guardar
                            </span>
                        )}
                    </div>

                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf"
                        onChange={handleFileSelect}
                        className="hidden"
                    />

                    {!previewUrl ? (
                        <div className="grid md:grid-cols-1 gap-6">
                            <div 
                                onClick={() => fileInputRef.current?.click()}
                                className="group bg-linear-to-br from-emerald-50 to-cyan-50 rounded-xl p-12 border-2 border-dashed border-emerald-200 hover:border-emerald-400 cursor-pointer transition-all hover:shadow-lg hover:shadow-emerald-500/10 flex flex-col items-center justify-center min-h-100"
                            >
                                <div className="text-center">
                                    <div className="w-20 h-20 mx-auto mb-6 bg-white rounded-2xl shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                                        <svg className="w-10 h-10 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                        </svg>
                                    </div>
                                    <h3 className="text-xl font-bold text-slate-800 mb-2">Subir OnePager PDF</h3>
                                    <p className="text-slate-500 mb-4">Arrastra tu archivo o haz clic para buscar</p>
                                    <span className="text-xs text-slate-400 font-medium">Máximo 5MB • Solo formato PDF</span>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {/* Vista Previa */}
                            <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="font-bold text-slate-700 flex items-center gap-2">
                                        <svg className="w-5 h-5 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 011.414.586l5.414 5.414a1 1 0 01.586 1.414V19a2 2 0 01-2 2z" />
                                        </svg>
                                        Vista Previa del Documento
                                    </h3>
                                    <span className="text-xs font-medium text-slate-500 max-w-50 truncate">
                                        {pendingFile?.name || initialFileName || 'documento.pdf'}
                                    </span>
                                </div>
                                
                                <div className="relative w-full bg-slate-200 rounded-lg border border-slate-300 overflow-hidden min-h-150 flex flex-col justify-center items-center">
                                    <object 
                                        data={previewUrl} 
                                        type="application/pdf"
                                        className="w-full h-full border-none absolute inset-0 z-10"
                                    >
                                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50 p-10 text-center">
                                            <div className="text-6xl mb-4 opacity-40">📄</div>
                                            <h3 className="text-xl font-bold text-slate-800 mb-2">Error de visualización</h3>
                                            <p className="text-slate-500 max-w-md">Tu navegador no pudo cargar la vista previa. Puedes descargarlo para verlo.</p>
                                        </div>
                                    </object>
                                </div>
                            </div>

                            {/* Acciones Condicionales */}
                            <div className="flex flex-wrap justify-end gap-3 pt-4">
                                {pendingFile ? (
                                    <>
                                        <button
                                            onClick={handleCancel}
                                            disabled={isSaving}
                                            className="inline-flex items-center gap-2 bg-white text-slate-600 px-6 py-3 rounded-xl text-sm font-bold border-2 border-slate-200 hover:bg-slate-50 transition-all disabled:opacity-50"
                                        >
                                            Cancelar
                                        </button>
                                        <button
                                            onClick={handleConfirm}
                                            disabled={isSaving}
                                            className="inline-flex items-center gap-2 bg-emerald-500 text-white px-8 py-3 rounded-xl text-sm font-bold shadow-lg shadow-emerald-500/30 hover:bg-emerald-600 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                                        >
                                            {isSaving ? (
                                                <span className="animate-pulse">Guardando...</span>
                                            ) : (
                                                <>
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                    </svg>
                                                    Confirmar Subida
                                                </>
                                            )}
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        {/* Solo mostrar botón descargar si NO es el PDF por defecto */}
                                        {previewUrl && !previewUrl.includes('default-onepager') && (
                                            <a
                                                href={previewUrl}
                                                download={initialFileName || 'onepager.pdf'}
                                                className="inline-flex items-center gap-2 bg-white text-[#7400b8] px-6 py-3 rounded-xl text-sm font-bold border-2 border-[#7400b8]/20 hover:bg-[#7400b8]/5 transition-all"
                                            >
                                                Descargar Actual
                                            </a>
                                        )}
                                        
                                        <button
                                            onClick={() => fileInputRef.current?.click()}
                                            className="inline-flex items-center gap-2 bg-[#5390d9] text-white px-6 py-3 rounded-xl text-sm font-bold shadow-lg shadow-[#5390d9]/30 hover:bg-[#4a80c2] transition-all"
                                        >
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                            </svg>
                                            Reemplazar Documento
                                        </button>

                                        {previewUrl && !previewUrl.includes('default-onepager') && (
                                            <button
                                                onClick={handleRemoveOnePager}
                                                className="inline-flex items-center gap-2 bg-white text-red-600 px-6 py-3 rounded-xl text-sm font-bold border-2 border-red-200 hover:bg-red-50 transition-all ml-4"
                                            >
                                                Eliminar
                                            </button>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Guía Rápida */}
                <div className="bg-linear-to-br from-emerald-50 to-cyan-50 rounded-2xl p-6 border border-emerald-100">
                    <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                        <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        ¿Qué debe incluir tu OnePager?
                    </h3>
                    <div className="grid md:grid-cols-3 gap-4">
                        <div className="bg-white/70 rounded-xl p-4 border border-emerald-100">
                            <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center mb-3">
                                <span className="text-emerald-600 font-bold text-sm">1</span>
                            </div>
                            <h4 className="font-bold text-slate-800 text-sm mb-1">Problema y Solución</h4>
                            <p className="text-xs text-slate-500">Describe claramente el dolor del mercado y cómo tu producto lo resuelve.</p>
                        </div>
                        <div className="bg-white/70 rounded-xl p-4 border border-emerald-100">
                            <div className="w-8 h-8 bg-cyan-100 rounded-lg flex items-center justify-center mb-3">
                                <span className="text-cyan-600 font-bold text-sm">2</span>
                            </div>
                            <h4 className="font-bold text-slate-800 text-sm mb-1">Modelo de Negocio</h4>
                            <p className="text-xs text-slate-500">Explica cómo generas ingresos y tu estructura de costos principal.</p>
                        </div>
                        <div className="bg-white/70 rounded-xl p-4 border border-emerald-100">
                            <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center mb-3">
                                <span className="text-emerald-600 font-bold text-sm">3</span>
                            </div>
                            <h4 className="font-bold text-slate-800 text-sm mb-1">Tracción y Equipo</h4>
                            <p className="text-xs text-slate-500">Muestra métricas clave y presenta a los fundadores del proyecto.</p>
                        </div>
                    </div>
                </div>
            </div>

            <style>{`
                @keyframes slide-in-right {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
                .animate-slide-in-right { animation: slide-in-right 0.3s ease-out forwards; }
                @keyframes fade-in {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in { animation: fade-in 0.4s ease-out forwards; }
            `}</style>
        </>
    );
};