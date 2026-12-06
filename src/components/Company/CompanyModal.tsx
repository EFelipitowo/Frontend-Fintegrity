import React, { useEffect, useRef, useState } from 'react';
import { animate } from 'animejs';
import { useNavigate } from 'react-router-dom';
import type { Company } from '../../types/company';
import { API_URL } from '../../services/api';

interface ExtendedCompany extends Company {
    onePagerUrl?: string;
    logoUrl?: string | undefined | null;
}

interface CompanyModalProps {
    company: ExtendedCompany | null;
    onClose: () => void;
}

export const CompanyModal: React.FC<CompanyModalProps> = ({
    company,
    onClose
}) => {
    const overlayRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const [isClosing, setIsClosing] = useState(false);
    const navigate = useNavigate();

    // --- ESTADOS PARA VERIFICAR EL PDF Y ROMPER CACHÉ ---
    const [onePagerStatus, setOnePagerStatus] = useState<'checking' | 'available' | 'unavailable'>('checking');
    const [pdfKey, setPdfKey] = useState(Date.now());

    // Animación de Entrada y reseteo de estados
    useEffect(() => {
        if (company && overlayRef.current && contentRef.current) {
            setIsClosing(false);
            setOnePagerStatus('checking'); // Reiniciamos el estado al abrir el modal de una empresa
            setPdfKey(Date.now()); // Forzamos un nuevo timestamp para evitar caché

            const overlayAnim = animate(overlayRef.current, {
                opacity: [0, 1],
                duration: 400,
                easing: 'easeOutQuad'
            });

            const contentAnim = animate(contentRef.current, {
                opacity: [0, 1],
                scale: [0.95, 1],
                translateY: [20, 0],
                duration: 500,
                easing: 'easeOutExpo',
                delay: 100
            });

            return () => {
                overlayAnim.pause();
                contentAnim.pause();
            };
        }
    }, [company]);

    // LÓGICA DE VERIFICACIÓN DEL ONEPAGER
    useEffect(() => {
        if (company && onePagerStatus === 'checking') {
            const checkPdf = async () => {
                try {
                    const url = `${API_URL}/companies/${company.id}/one-pager?t=${pdfKey}`;
                    const res = await fetch(url);
                    const contentType = res.headers.get('content-type');
                    
                    // Si el servidor devuelve JSON, significa que ocurrió el error de que no hay PDF
                    if (contentType && contentType.includes('application/json')) {
                        setOnePagerStatus('unavailable');
                    } else if (res.ok) {
                        setOnePagerStatus('available');
                    } else {
                        setOnePagerStatus('unavailable');
                    }
                } catch (err) {
                    console.error('Error verificando OnePager:', err);
                    setOnePagerStatus('unavailable');
                }
            };
            checkPdf();
        }
    }, [company, onePagerStatus, pdfKey]);

    // Función de Cierre con Animación
    const handleClose = () => {
        if (isClosing) return;

        setIsClosing(true);

        if (overlayRef.current && contentRef.current) {
            let animationsCompleted = 0;
            const onAnimationComplete = () => {
                animationsCompleted++;
                if (animationsCompleted === 2) {
                    onClose();
                }
            };

            animate(overlayRef.current, {
                opacity: [1, 0],
                duration: 300,
                easing: 'easeInQuad',
                complete: onAnimationComplete
            });

            animate(contentRef.current, {
                opacity: [1, 0],
                scale: [1, 0.95],
                translateY: [0, 10],
                duration: 300,
                easing: 'easeInQuad',
                complete: onAnimationComplete
            });
        } else {
            onClose();
        }
    };

    if (!company) return null;

    const fullLogoUrl = company.logoUrl && company.logoUrl.startsWith('/') 
        ? `${API_URL}${company.logoUrl}` 
        : company.logoUrl;

    // URL dinámica que siempre pedirá el archivo más reciente gracias al `pdfKey`
    const dynamicOnePagerUrl = `${API_URL}/companies/${company.id}/one-pager?t=${pdfKey}`;

    return (
        <div
            ref={overlayRef}
            onClick={handleClose}
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
            style={{ opacity: 0 }}
        >
            <div
                ref={contentRef}
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-2xl max-w-7xl w-full h-[95vh] flex flex-col relative shadow-2xl border border-white/20"
                style={{ opacity: 0 }}
            >
                {/* Header Modal */}
                <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 rounded-t-2xl shrink-0">
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-linear-to-br from-[#7400b8]/10 to-[#72efdd]/10 flex items-center justify-center text-2xl border border-[#7400b8]/20 shadow-sm shrink-0">
                            {fullLogoUrl ? (
                                <img src={fullLogoUrl} alt={company.name} className="w-full h-full object-cover rounded-xl" />
                            ) : '🏢'}
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold bg-linear-to-r from-[#7400b8] to-[#5390d9] bg-clip-text text-transparent">
                                OnePager: {company.name}
                            </h2>
                            <p className="text-sm font-medium text-slate-500">{company.sector}</p>
                        </div>
                    </div>
                    
                    <button
                        onClick={handleClose}
                        disabled={isClosing}
                        className="p-2 rounded-full hover:bg-slate-200 transition text-slate-400 hover:text-[#7400b8] disabled:opacity-50"
                    >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Contenido PDF Dinámico */}
                <div className="flex-1 overflow-hidden bg-slate-100 flex flex-col relative">
                    
                    {onePagerStatus === 'checking' && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50 z-10">
                            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#5390d9] mb-4"></div>
                            <p className="text-slate-500 font-medium">Cargando documento...</p>
                        </div>
                    )}

                    {onePagerStatus === 'available' && (
                        <object 
                            data={dynamicOnePagerUrl} 
                            type="application/pdf"
                            className="w-full h-full border-none absolute inset-0"
                        >
                            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50 p-10 text-center">
                                <div className="text-6xl mb-4 opacity-40">📄</div>
                                <h3 className="text-xl font-bold text-slate-800 mb-2">Error de visualización</h3>
                                <p className="text-slate-500 max-w-md">Tu navegador no pudo cargar el PDF integrado.</p>
                            </div>
                        </object>
                    )}

                    {onePagerStatus === 'unavailable' && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-50 p-10 text-center">
                            <div className="text-6xl mb-4 opacity-40">📄</div>
                            <h3 className="text-xl font-bold text-slate-800 mb-2">No hay OnePager disponible</h3>
                            <p className="text-slate-500 max-w-md">
                                {company.name} aún no ha subido un resumen ejecutivo a su perfil.
                            </p>
                        </div>
                    )}
                </div>

                {/* Footer con Acciones */}
                <div className="p-4 sm:p-6 border-t border-slate-100 flex flex-col sm:flex-row justify-end gap-3 bg-white rounded-b-2xl shrink-0">
                    {onePagerStatus === 'available' && (
                        <a
                            href={dynamicOnePagerUrl}
                            download={`OnePager-${company.name}.pdf`}
                            className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-[#7400b8] border-2 border-[#7400b8]/20 hover:bg-[#7400b8]/5 transition-all"
                        >
                            Descargar PDF
                        </a>
                    )}
                    <button
                        onClick={() => navigate(`/profile/${company.id}`)}
                        className="bg-linear-to-r from-[#7400b8] to-[#5e60ce] px-8 py-2.5 rounded-xl font-bold text-white hover:shadow-lg hover:shadow-[#7400b8]/40 transition-all flex items-center justify-center gap-2"
                    >
                        Ver Perfil Público Completo
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                    </button>
                </div>
            </div>
        </div>
    );
};