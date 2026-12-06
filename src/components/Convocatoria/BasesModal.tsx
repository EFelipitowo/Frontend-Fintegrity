import React, { useEffect, useRef, useState } from 'react';
import { animate } from 'animejs';
import type { Convocatoria } from '../../types/convocatoria';

interface BasesModalProps {
    isOpen: boolean;
    onClose: () => void;
    convocatoria?: Convocatoria;
}

export const BasesModal: React.FC<BasesModalProps> = ({ isOpen, onClose, convocatoria }) => {
    const overlayRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const [isClosing, setIsClosing] = useState(false);

    // 1. Animación de Entrada
    useEffect(() => {
        if (isOpen && overlayRef.current && contentRef.current) {
            animate(overlayRef.current, { opacity: [0, 1], duration: 400, easing: 'easeOutQuad' });
            animate(contentRef.current, { opacity: [0, 1], translateY: [20, 0], scale: [0.95, 1], duration: 500, easing: 'easeOutExpo', delay: 50 });
        }
    }, [isOpen]);

    // 2. Función de Cierre Controlado
    const handleClose = () => {
        if (isClosing) return;
        setIsClosing(true);

        if (overlayRef.current && contentRef.current) {
            const onAnimationComplete = () => {
                setTimeout(() => {
                    setIsClosing(false);
                    onClose();
                }, 10);
            };

            animate(overlayRef.current, { opacity: 0, duration: 300, easing: 'easeInQuad' });
            animate(contentRef.current, { 
                opacity: 0, 
                translateY: 10, 
                scale: 0.95, 
                duration: 300, 
                easing: 'easeInQuad', 
                complete: onAnimationComplete 
            });
        } else {
            setIsClosing(false);
            onClose();
        }
    };

    const handlePostular = () => {
        console.log("Postulando a:", convocatoria?.name);
        handleClose();
    };

    if (!isOpen || !convocatoria) return null;

    const bases = convocatoria.bases || {
        objetivo: "Información no disponible.",
        beneficiarios: [],
        monto: { maximo: "N/A", cofinanciamiento: "N/A", descripcion: "" },
        criterios: []
    };

    return (
        <div 
            ref={overlayRef}
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
            onClick={handleClose}
            style={{ opacity: 0 }}
        >
            <div 
                ref={contentRef}
                className="bg-white w-full max-w-4xl h-[85vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
                style={{ opacity: 0 }}
            >
                {/* Header */}
                <div className="px-8 py-5 border-b border-slate-200 flex justify-between items-center bg-slate-50">
                    <div>
                        <h2 className="text-xl font-bold text-slate-800">Bases de la Convocatoria</h2>
                        <p className="text-sm text-slate-500 mt-0.5">{convocatoria.name}</p>
                    </div>
                    <button onClick={handleClose} disabled={isClosing} className="p-2 hover:bg-slate-200 rounded-full text-slate-400 hover:text-slate-600 transition">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>

                {/* Contenido Dinámico */}
                <div className="flex-1 overflow-y-auto p-8 md:p-10 space-y-8 text-slate-700 leading-relaxed">
                    
                    {/* 1. Objetivo */}
                    <section>
                        <h3 className="text-lg font-bold text-slate-900 mb-3 border-b pb-2 border-slate-100">1. Objetivo del Instrumento</h3>
                        <p className="mb-4">{bases.objetivo}</p>
                        <div className="flex gap-4 mt-4">
                            <span className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-sm font-semibold border border-emerald-100">
                                Sponsor: {convocatoria.sponsor}
                            </span>
                            <span className="bg-slate-100 text-slate-600 px-3 py-1 rounded-full text-sm font-semibold border border-slate-200">
                                Cierre: {convocatoria.endDate}
                            </span>
                        </div>
                    </section>

                    {/* 2. Beneficiarios */}
                    <section>
                        <h3 className="text-lg font-bold text-slate-900 mb-3 border-b pb-2 border-slate-100">2. Beneficiarios Elegibles</h3>
                        <ul className="list-disc list-inside space-y-2 ml-2 bg-slate-50 p-4 rounded-lg border border-slate-100">
                            {bases.beneficiarios.length > 0 ? (
                                bases.beneficiarios.map((req, index) => (
                                    <li key={index}>{req}</li>
                                ))
                            ) : (
                                <li>No se especifican requisitos.</li>
                            )}
                        </ul>
                    </section>

                    {/* 3. Monto y Financiamiento */}
                    <section>
                        <h3 className="text-lg font-bold text-slate-900 mb-3 border-b pb-2 border-slate-100">3. Monto y Financiamiento</h3>
                        <p className="mb-4">
                            El subsidio máximo a otorgar será de hasta <strong>{bases.monto.maximo}</strong>.
                        </p>
                        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                            <h4 className="font-semibold text-sm text-slate-900 mb-2">
                                Cofinanciamiento: {bases.monto.cofinanciamiento}
                            </h4>
                            <p className="text-sm">{bases.monto.descripcion}</p>
                        </div>
                    </section>

                    {/* 4. Criterios*/}
                    <section>
                        <h3 className="text-lg font-bold text-slate-900 mb-3 border-b pb-2 border-slate-100">4. Criterios de Evaluación</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {bases.criterios.length > 0 ? (
                                bases.criterios.map((criterio, index) => (
                                    <div key={index} className="border border-slate-200 p-4 rounded-lg text-center">
                                        <span className="block text-2xl font-bold text-emerald-500 mb-1">{criterio.porcentaje}%</span>
                                        <span className="text-sm font-medium">{criterio.nombre}</span>
                                    </div>
                                ))
                            ) : (
                                <p className="text-sm text-slate-500 col-span-3">Criterios no especificados.</p>
                            )}
                        </div>
                    </section>
                </div>

                {/* Footer */}
                <div className="p-5 border-t border-slate-200 bg-white flex flex-col sm:flex-row justify-end gap-3">
                    <button className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 transition">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                        Descargar PDF
                    </button>
                    
                    <button onClick={handlePostular} className="flex items-center justify-center gap-2 bg-emerald-500 px-6 py-2.5 rounded-lg font-bold text-white hover:bg-emerald-600 transition shadow-lg shadow-emerald-500/30">
                        Postular ahora
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" /></svg>
                    </button>
                </div>
            </div>
        </div>
    );
};