import { useState, useRef, useEffect } from "react";
import { animate } from "animejs";

interface Props {
    title: string;
    icon: React.ReactNode;
    color: string;
    content?: string | null;
}

export const ExpandableCard = ({ title, icon, color, content }: Props) => {
    const [expanded, setExpanded] = useState(false);
    const cardRef = useRef<HTMLDivElement>(null);
    const iconRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!cardRef.current) return;

        animate(cardRef.current, {
            opacity: [0, 1],
            translateY: [20, 0],
            duration: 600,
            easing: "easeOutExpo"
        });
    }, []);

    const handleMouseEnter = () => {
        if (iconRef.current) {
            animate(iconRef.current, {
                scale: 1.15,
                rotate: 5,
                duration: 300,
                easing: "easeOutQuad"
            });
        }
    };

    const handleMouseLeave = () => {
        if (iconRef.current) {
            animate(iconRef.current, {
                scale: 1,
                rotate: 0,
                duration: 300,
                easing: "easeOutQuad"
            });
        }
    };

    const isLongText = content ? content.length > 120 : false;
    const displayContent = expanded || !isLongText ? content : content?.slice(0, 120) + "...";

    return (
        <div
            ref={cardRef}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onClick={() => isLongText && setExpanded(!expanded)}
            className={`
        group relative bg-white rounded-2xl border border-slate-200 p-6 
        shadow-sm hover:shadow-xl transition-all duration-300 
        ${isLongText ? 'cursor-pointer' : 'cursor-default'}
        overflow-hidden
      `}
            style={{ borderColor: expanded ? `${color}40` : undefined }}
        >
            {/* HEADER */}
            <div className="flex items-center gap-3 mb-4">
                <div
                    ref={iconRef}
                    className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-300"
                    style={{ backgroundColor: `${color}15` }}
                >
                    <div
                        className="w-6 h-6"
                        style={{ color: color }}
                    >
                        {icon}
                    </div>
                </div>
                <h4 className="text-sm font-bold text-slate-700 uppercase tracking-wider">
                    {title}
                </h4>
            </div>

            {/* CONTENT */}
            <p className="text-slate-600 text-sm leading-relaxed transition-all duration-300">
                {displayContent || <span className="italic text-slate-400">No especificado.</span>}
            </p>

            {/* CTA */}
            {isLongText && (
                <button
                    className="mt-3 text-xs font-semibold transition-colors duration-200 hover:underline"
                    style={{ color: color }}
                >
                    {expanded ? "Ver menos" : "Ver más"}
                </button>
            )}

            {/* SVG ANIMATION DECOR */}
            <svg
                className="absolute right-4 bottom-4 w-16 h-16 opacity-10 pointer-events-none"
                viewBox="0 0 100 100"
            >
                <circle cx="50" cy="50" r="40" stroke={color} strokeWidth="2" fill="none">
                    <animate
                        attributeName="stroke-dasharray"
                        values="0,250;250,0"
                        dur="3s"
                        repeatCount="indefinite"
                    />
                </circle>
            </svg>
        </div>
    );
};