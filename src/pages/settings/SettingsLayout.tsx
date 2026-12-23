import SectionLayout from "@/layouts/SectionLayout";
import { Blocks, Palette, Puzzle, SlidersHorizontal } from "lucide-react";
import { usePermissions } from "@/features/authorization/permissions/use-permissions";
import { PERMISSION_KEYS } from "@/features/authorization/permissions/permission-keys";

const SETTINGS_TABS = [
  { label: "Global Device Settings", path: "devices", icon: SlidersHorizontal },
  { label: "UI-Styling", path: "appearance", icon: Palette },
  { label: "Platform Functions", path: "platform-functions", icon: Blocks },
];

export default function SettingsLayout() {
  const { hasPermission } = usePermissions({ permissionKey: PERMISSION_KEYS.EXTENSION_READ });
  const tabs = hasPermission ? [...SETTINGS_TABS, { label: "Extensions", path: "extensions", icon: Puzzle }] : SETTINGS_TABS;
  return <SectionLayout tabs={tabs} />;
}
