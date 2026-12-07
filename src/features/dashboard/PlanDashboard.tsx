import type { ReactElement } from "react";
import { useDataContext } from "../../context/DataContext";
import PlanDashboardContent from "./PlanDashboardContent";

export default function PlanDashboard(): ReactElement {
  const { plan = null } = useDataContext();

  if (!plan || !Array.isArray(plan.weeks) || plan.totalWeeks === 0) {
    return (
      <div className="text-center text-2xl text-muted p-6">NO DATA FOUND</div>
    );
  }

  if (plan.weeks.length === 0 || !plan.weeks[0]) {
    return (
      <div className="text-center text-2xl text-muted p-6">LOADING...</div>
    );
  }

  return <PlanDashboardContent plan={plan} />;
}
