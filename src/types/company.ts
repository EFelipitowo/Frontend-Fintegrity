export interface Company {
    id: string;
    name: string;
    sector: string;
    rating: number;
    company_market?: string;
    logoUrl?: string | null;
    description?: string;
    stage?: 'Idea' | 'Crecimiento' | 'Ventas Iniciales';
    femaleLeadership?: boolean;
    asesorias?: Asesoria[];
    company_type?: 'Company' | 'Sponsor';
}

export const REGION_COMUNAS_MAP: Record<string, string[]> = {
    "Región XV - Arica y Parinacota": ["Arica", "Camarones", "General Lagos", "Putre"],
    "Región I - Tarapacá": ["Alto Hospicio", "Camiña", "Colchane", "Huara", "Iquique", "Pica", "Pozo Almonte"],
    "Región II - Antofagasta": ["Antofagasta", "Calama", "María Elena", "Mejillones", "Ollagüe", "San Pedro de Atacama", "Sierra Gorda", "Taltal", "Tocopilla"],
    "Región III - Atacama": ["Alto del Carmen", "Caldera", "Chañaral", "Copiapó", "Diego de Almagro", "Freirina", "Huasco", "Tierra Amarilla", "Vallenar"],
    "Región IV - Coquimbo": ["Andacollo", "Canela", "Combarbalá", "Coquimbo", "Illapel", "La Higuera", "La Serena", "Los Vilos", "Monte Patria", "Ovalle", "Paihuano", "Punitaqui", "Río Hurtado", "Salamanca", "Vicuña"],
    "Región V - Valparaíso": [
        "Algarrobo", "Cabildo", "Calle Larga", "Calera", "Cartagena", "Casablanca", "Catemu", "Concón", "El Quisco",
        "El Tabo", "Hijuelas", "Isla de Pascua", "Juan Fernández", "La Cruz", "La Ligua", "Limache", "Llaillay",
        "Los Andes", "Nogales", "Olmué", "Panquehue", "Papudo", "Petorca", "Puchuncaví", "Putaendo", "Quillota",
        "Quilpué", "Quintero", "Rinconada", "San Antonio", "San Esteban", "San Felipe", "Santa María",
        "Santo Domingo", "Valparaíso", "Villa Alemana", "Viña del Mar", "Zapallar"
    ],
    "Región RM - Metropolitana de Santiago": [
        "Alhué", "Buin", "Calera de Tango", "Cerrillos", "Cerro Navia", "Colina", "Conchalí", "Curacaví",
        "El Bosque", "El Monte", "Estación Central", "Huechuraba", "Independencia", "Isla de Maipo",
        "La Cisterna", "La Florida", "La Granja", "La Pintana", "La Reina", "Lampa", "Las Condes",
        "Lo Barnechea", "Lo Espejo", "Lo Prado", "Macul", "Maipú", "María Pinto", "Melipilla", "Ñuñoa",
        "Padre Hurtado", "Paine", "Pedro Aguirre Cerda", "Peñaflor", "Peñalolén", "Pirque", "Providencia",
        "Pudahuel", "Puente Alto", "Quilicura", "Quinta Normal", "Recoleta", "Renca", "San Bernardo",
        "San Joaquín", "San José de Maipo", "San Miguel", "San Pedro", "San Ramón", "Santiago",
        "Talagante", "Tiltil", "Vitacura"
    ],
    "Región VI - Libertador General Bernardo O'Higgins": [
        "Chépica", "Chimbarongo", "Codegua", "Coinco", "Coltauco", "Doñihue", "Graneros", "La Estrella",
        "Las Cabras", "Litueche", "Lolol", "Machalí", "Malloa", "Marchihue", "Mostazal", "Nancagua",
        "Navidad", "Olivar", "Palmilla", "Paredones", "Peralillo", "Peumo", "Pichidegua", "Pichilemu",
        "Placilla", "Pumanque", "Quinta de Tilcoco", "Rancagua", "Rengo", "Requínoa", "San Fernando",
        "San Vicente", "Santa Cruz"
    ],
    "Región VII - Maule": [
        "Cauquenes", "Chanco", "Colbún", "Constitución", "Curepto", "Curicó", "Empedrado", "Hualañé",
        "Licantén", "Linares", "Longaví", "Maule", "Molina", "Pelarco", "Pelluhue", "Pencahue",
        "Parral", "Rauco", "Retiro", "Río Claro", "Romeral", "Sagrada Familia", "San Clemente",
        "San Javier", "San Rafael", "Talca", "Teno", "Vichuquén", "Villa Alegre", "Yerbas Buenas"
    ],
    "Región XVI - Ñuble": [
        "Bulnes", "Chillán", "Chillán Viejo", "Cobquecura", "Coelemu", "Coihueco", "El Carmen",
        "Ninhue", "Ñiquén", "Pemuco", "Pinto", "Portezuelo", "Quillón", "Quirihue", "Ránquil",
        "San Carlos", "San Fabián", "San Ignacio", "San Nicolás", "Treguaco", "Yungay"
    ],
    "Región VIII - Biobío": [
        "Alto Biobío", "Antuco", "Arauco", "Cabrero", "Cañete", "Chiguayante", "Concepción",
        "Contulmo", "Coronel", "Curanilahue", "Florida", "Hualpén", "Hualqui", "Laja", "Lebu",
        "Lota", "Los Álamos", "Los Ángeles", "Mulchén", "Nacimiento", "Negrete", "Penco",
        "Quilaco", "Quilleco", "San Pedro de la Paz", "San Rosendo", "Santa Bárbara",
        "Santa Juana", "Talcahuano", "Tirúa", "Tomé", "Tucapel", "Yumbel"
    ],
    "Región IX - La Araucanía": [
        "Angol", "Carahue", "Cholchol", "Collipulli", "Cunco", "Curacautín", "Curarrehue",
        "Ercilla", "Freire", "Galvarino", "Gorbea", "Lautaro", "Loncoche", "Lonquimay",
        "Los Sauces", "Lumaco", "Melipeuco", "Nueva Imperial", "Padre las Casas", "Perquenco",
        "Pitrufquén", "Pucón", "Purén", "Renaico", "Saavedra", "Teodoro Schmidt", "Temuco",
        "Toltén", "Traiguén", "Victoria", "Vilcún", "Villarrica"
    ],
    "Región XIV - Los Ríos": [
        "Corral", "Futrono", "Lago Ranco", "Lanco", "La Unión", "Los Lagos",
        "Máfil", "Mariquina", "Paillaco", "Panguipulli", "Río Bueno", "Valdivia"
    ],
    "Región X - Los Lagos": [
        "Ancud", "Calbuco", "Castro", "Chaitén", "Chonchi", "Cochamó", "Curaco de Vélez",
        "Dalcahue", "Fresia", "Frutillar", "Futaleufú", "Hualaihué", "Llanquihue",
        "Los Muermos", "Maullín", "Osorno", "Palena", "Puerto Montt", "Puerto Octay",
        "Puerto Varas", "Puqueldón", "Purranque", "Puyehue", "Queilén", "Quellón",
        "Quemchi", "Quinchao", "Río Negro", "San Juan de la Costa", "San Pablo"
    ],
    "Región XI - Aysén": [
        "Aysén", "Chile Chico", "Cisnes", "Cochrane", "Coyhaique",
        "Guaitecas", "Lago Verde", "O'Higgins", "Río Ibáñez", "Tortel"
    ],
    "Región XII - Magallanes": [
        "Antártica", "Cabo de Hornos", "Laguna Blanca", "Natales",
        "Porvenir", "Primavera", "Punta Arenas", "Río Verde",
        "San Gregorio", "Timaukel", "Torres del Paine"
    ]
};
export interface FinancialDataPoint {
    date: string; 
    value: number;
}

export interface CostDataPoint {
    name: string;
    value: number;
}

export interface KPI {
    progress: number;
    goal: string;
    healthScore: number;
}

export interface Asesoria {
    title: string;
    date: string;
    url: string;
}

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

export interface CompanyDetail extends Company {
    mission: string;
    vision: string;
    logo: string; 
    financialData: FinancialDataPoint[];
    costData: CostDataPoint[];
    kpi: KPI;
    documents: DocumentsData;
}