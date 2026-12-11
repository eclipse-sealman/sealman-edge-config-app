import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PERMISSION_KEYS } from "@/features/authorization/permissions/permission-keys";

/** The permissions the API lets an extension hold (EXTENSION_GRANTABLE_PERMISSIONS in the API). */
const GRANTABLE: { name: string; label: string }[] = [
  { name: PERMISSION_KEYS.DEVICE_READ, label: "Read all devices" },
  { name: PERMISSION_KEYS.DEVICE_ENDPOINT_READ, label: "Read the endpoints of all devices" },
];
const GRANTABLE_NAMES = GRANTABLE.map((p) => p.name);

interface CorePermissionsEditorProps {
  /** Undefined: the manifest does not set the field. */
  value: string[] | undefined;
  onChange: (value: string[]) => void;
}

/** What the extension itself may read from core when it calls the internal app with its
 * internal key. This is not the same as "RBAC actions", which users need to call the extension. */
export function CorePermissionsEditor({ value, onChange }: CorePermissionsEditorProps) {
  const selected = value ?? [];
  // A pasted manifest can hold a name the API does not grant. Show it, so it can be removed.
  const options = [
    ...GRANTABLE,
    ...selected.filter((name) => !GRANTABLE_NAMES.includes(name)).map((name) => ({ name, label: "The API does not grant this permission to an extension" })),
  ];

  function toggle(name: string, on: boolean) {
    const next = on ? [...selected, name] : selected.filter((n) => n !== name);
    // Keep the order of the options, so the same selection always gives the same manifest.
    onChange(options.map((o) => o.name).filter((n) => next.includes(n)));
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        The extension holds these permissions when it calls core with its internal key. They have no device scope.
      </p>
      {options.map((option) => {
        const id = `core-permission-${option.name}`;
        return (
          <div key={option.name} className="flex items-center gap-2">
            <Switch id={id} checked={selected.includes(option.name)} onCheckedChange={(on) => toggle(option.name, on)} />
            <Label htmlFor={id} className="font-normal">
              <span className="font-mono text-xs">{option.name}</span>
              <span className="text-muted-foreground"> - {option.label}</span>
            </Label>
          </div>
        );
      })}
    </div>
  );
}
