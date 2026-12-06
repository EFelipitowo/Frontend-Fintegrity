export type ProfileType = 'company' | 'sponsor' | 'consultant';

export interface PublicConvocatoria {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
}

export interface PublicProfile {
    id: string;
    type: ProfileType;
    name: string;
    subName?: string;
    description: string;
    rating?: number;
    socials: {
        linkedin?: string;
        website?: string;
    };
    activeConvocatorias: PublicConvocatoria[];
}