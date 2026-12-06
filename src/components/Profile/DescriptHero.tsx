import { animate, stagger } from "animejs";
import { useEffect, useRef } from "react";

export const DescriptionHero = ({ text }: { text: string }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Animación usando stagger en los elementos hijos con la clase .hero-element
    animate(".hero-element", {
      opacity: [0, 1],
      translateY: [20, 0],
      duration: 800,
      easing: "easeOutExpo",
      delay: stagger(120, { start: 0 }), // Escalona cada elemento 120ms
    });
  }, [text]);

  return (
    <div
      ref={containerRef}
      className="relative bg-white rounded-3xl border border-slate-200 shadow-lg shadow-slate-200/40 overflow-hidden group hover:shadow-xl transition-all duration-500"
    >
      {/* BARRA LATERAL DE COLOR (El toque llamativo pero profesional) */}
      <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-linear-to-b from-[#5390d9] to-[#7400b8]" />

      {/* RESPLANDOR SUTIL EN LA ESQUINA */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 opacity-60 group-hover:opacity-80 transition-opacity duration-700" />

      {/* CONTENIDO */}
      <div className="relative z-10 p-8 md:p-10 pl-10 md:pl-12">
        
        {/* Header con Icono */}
        <div className="flex items-center gap-4 mb-5 hero-element">
          <div className="p-2.5 bg-blue-50 rounded-xl text-[#5390d9] group-hover:bg-[#5390d9] group-hover:text-white transition-colors duration-300">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-0.5">
              Sobre la Empresa
            </h4>
            <h3 className="text-lg font-bold text-slate-800 leading-tight">
              Descripción General
            </h3>
          </div>
        </div>

        {/* Texto Principal */}
        <div className="prose prose-slate max-w-none hero-element">
          <p className="text-slate-600 text-base md:text-lg leading-relaxed font-light">
            {text}
          </p>
        </div>

        {/* Detalle decorativo inferior */}
        <div className="mt-6 w-12 h-1 bg-slate-100 rounded-full group-hover:w-20 group-hover:bg-[#5390d9]/20 transition-all duration-500 hero-element" />
      </div>
    </div>
  );
};