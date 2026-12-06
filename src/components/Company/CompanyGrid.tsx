import type { Company } from "../../types/company";
import { CompanyCard } from './CompanyCard';

interface CompanyGridProps {
    companies: Company[];
    onOpenCompany: (company: Company) => void;
}

export const CompanyGrid: React.FC<CompanyGridProps> = ({
    companies,
    onOpenCompany
}) => {
    return (
        <section className="max-w-7xl mx-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {companies.map(company => (
                    <CompanyCard
                        key={company.id}
                        company={company}
                        onOpen={onOpenCompany}
                    />
                ))}
            </div>
        </section>
    );
};