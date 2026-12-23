import SectionLayout from "@/layouts/SectionLayout";
import { History, Layers3, Rocket, Target, Wrench } from "lucide-react";

const DEPLOYMENT_TABS = [
  { label: "Deployment Definitions", path: "management", icon: Layers3 },
  { label: "Target Rules", path: "target-rules", icon: Target },
  { label: "Deployment Executions", path: "executions", icon: Rocket },
  { label: "History", path: "history", icon: History },
  { label: "Maintenance mode", path: "maintenance-mode", icon: Wrench },
];

export default function DeploymentsLayout() {
  return <SectionLayout tabs={DEPLOYMENT_TABS} />;
}
