import SectionLayout from "@/layouts/SectionLayout";
import { ScanSearch, ShieldCheck, UserRound, Users } from "lucide-react";

const AUTHORIZATION_TABS = [
  { label: "Teams", path: "teams", icon: Users },
  { label: "Roles", path: "roles", icon: ShieldCheck },
  { label: "Scopes", path: "scopes", icon: ScanSearch },
  { label: "Users", path: "users", icon: UserRound },
];

export default function Authorization() {
  return <SectionLayout tabs={AUTHORIZATION_TABS} />;
}
