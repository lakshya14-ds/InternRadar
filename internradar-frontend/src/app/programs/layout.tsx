import { PublicOpportunityLayout } from "@/components/layout/PublicOpportunityLayout";

export default function ProgramsLayout({ children }: { children: React.ReactNode }) {
  return <PublicOpportunityLayout current="programs">{children}</PublicOpportunityLayout>;
}
