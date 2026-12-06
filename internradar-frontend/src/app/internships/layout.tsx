import { PublicOpportunityLayout } from "@/components/layout/PublicOpportunityLayout";

export default function InternshipsLayout({ children }: { children: React.ReactNode }) {
  return <PublicOpportunityLayout current="internships">{children}</PublicOpportunityLayout>;
}
