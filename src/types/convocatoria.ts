import type { Company } from './company';

export interface Convocatoria {
    id: string;
    name: string;
    sponsor: string;
    startDate: string; // Formato: 'YYYY-MM-DD'
    endDate: string;   // Formato: 'YYYY-MM-DD'
    participantCount: number;
    tags: string[];
    info: string;
    participatingCompanies: Company[];
    bases?: { objetivo: string; beneficiarios: string[]; monto: { maximo: string; cofinanciamiento: string; descripcion: string }; criterios: { nombre: string; porcentaje: number }[] };
}