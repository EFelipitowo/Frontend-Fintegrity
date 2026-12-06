import type { PublicProfile } from '../types/public-profile';

const today = new Date();
const nextMonth = new Date(new Date().setMonth(today.getMonth() + 1));

export const mockPublicProfiles: PublicProfile[] = [
    {
        id: '1',
        type: 'company',
        name: 'Startup Alpha',
        subName: 'Alpha SpA',
        description: 'Líderes en transformación digital bancaria.',
        rating: 4.5,
        socials: { linkedin: '#' },
        activeConvocatorias: [
            { 
                id: 'c1', 
                name: 'Desafío Fintech 2026', 
                startDate: '2025-01-01', 
                endDate: '2026-12-31' // En curso
            },
            { 
                id: 'c2', 
                name: 'Talento Digital', 
                startDate: '2024-01-01', 
                endDate: '2024-12-31' // Cerrada
            }
        ]
    },
    {
        id: 'sponsor-1',
        type: 'sponsor',
        name: 'Banco Estado',
        subName: 'Corporación Banco Estado',
        description: 'Impulsando el emprendimiento nacional.',
        socials: { linkedin: '#', website: '#' },
        activeConvocatorias: [
            { 
                id: 'c3', 
                name: 'Fondo Impulsa', 
                startDate: today.toISOString().split('T')[0], 
                endDate: nextMonth.toISOString().split('T')[0] // En curso
            },
            { 
                id: 'c4', 
                name: 'Crédito Verde (Próximamente)', 
                startDate: nextMonth.toISOString().split('T')[0], 
                endDate: '2026-12-31' // Próxima
            }
        ]
    },
    // ... resto de perfiles
];