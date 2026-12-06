import type { CompanyDetail } from '../types/company';

export const companiesDetailData: CompanyDetail[] = [
    {
        id: '1',
        name: 'Startup Alpha',
        sector: 'Fintech',
        rating: 4.2,
        logo: 'https://via.placeholder.com/150',
        description: 'Líderes en transformación digital bancaria.',
        mission: 'Facilitar el acceso financiero.',
        vision: 'Ser el estándar global.',
        stage: 'Idea',
        
        financialData: [

            { date: '2023-01-10', value: 1 },
            { date: '2023-02-14', value: 2 },
            { date: '2023-03-20', value: 3 }, 
            { date: '2023-04-05', value: 4 },
            { date: '2023-05-15', value: 5 }, 
            { date: '2023-06-25', value: 6 },
            { date: '2023-07-10', value: 7 },
            { date: '2023-08-14', value: 8 },
            { date: '2023-09-20', value: 9 }, 
            { date: '2023-10-05', value: 10 },
            { date: '2023-12-25', value: 11 },
            { date: '2023-11-15', value: 12 }, 

            { date: '2024-01-15', value: 10 },
            { date: '2024-02-10', value: 15 },
            { date: '2024-03-05', value: 5 },
            { date: '2024-04-12', value: 15 },
            { date: '2024-05-20', value: 20 },
            { date: '2024-06-15', value: 18 },
            { date: '2024-07-10', value: 2 },
            { date: '2024-08-14', value: 3 },
            { date: '2024-09-20', value: 43 }, 
            { date: '2024-10-05', value: 5 },
            { date: '2024-11-15', value: 6 }, 
            { date: '2024-12-25', value: 7 },

            { date: '2025-01-10', value: 12 },
            { date: '2025-02-14', value: 19 },
            { date: '2025-03-20', value: 3 }, 
            { date: '2025-04-05', value: 20 },
            { date: '2025-05-15', value: 35 }, 
            { date: '2025-06-25', value: 20 },
            { date: '2025-07-10', value: 11 },
            { date: '2025-08-14', value: 22 },
            { date: '2025-09-20', value: 55 }, 
            { date: '2025-10-05', value: 1 },
            { date: '2025-11-15', value: 2 }, 
            { date: '2025-12-25', value: 3 },

            { date: '2026-01-10', value: 13 },
            { date: '2026-02-02', value: 15 },
        ],   

        documents: {
            finanzas: [
                { id: '1', name: 'Balance 2024', status: 'uploaded' },
                { id: '2', name: 'F29 Enero', status: 'missing' }
            ],
            legales: [
                { id: '3', name: 'Escritura', status: 'uploaded' }
            ],
            negocio: [],
            producto: []
        },
        costData: [
            { name: 'Marketing', value: 300 },
            { name: 'Ventas', value: 700 }
        ],
        kpi: {
            progress: 75,
            goal: "$12M",
            healthScore: 100
        }
    },
    {
        id: '2',
        name: 'GreenTech',
        sector: 'Energía',
        rating: 3.9,
        logo: 'https://via.placeholder.com/150',
        description: 'Energía renovable.',
        mission: 'Descarbonizar.',
        vision: 'Sustentabilidad.',
        financialData: [
            { date: '2024-01-01', value: 8 },
            { date: '2025-01-01', value: 5 },
            { date: '2026-01-01', value: 8 },
        ],
        stage: 'Crecimiento',
        costData: [ { name: 'I+D', value: 500 }, { name: 'Ops', value: 500 } ],
        kpi: { progress: 40, goal: "$5M", healthScore: 60 },
        documents: { finanzas: [], legales: [], negocio: [], producto: [] }
    }
];