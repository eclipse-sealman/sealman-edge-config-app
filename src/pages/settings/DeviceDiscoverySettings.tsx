import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ErrorState, InlineAlert, LoadingState } from "@/components/ui/page-state";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PERMISSION_KEYS } from "@/features/authorization/permissions/permission-keys";
import { usePermissions } from "@/features/authorization/permissions/use-permissions";
import {
  useDeviceDiscoverySettings,
  useFailedDiscoveredDevices,
  useRetryDiscoveredDevice,
  useUpdateDeviceDiscoverySettings,
  type FailedDiscoveredDevice,
} from "@/features/DeviceDiscovery/deviceDiscoveryApi";
import { formatDate } from "@/features/ModuleConfigTemplates/utils";
import { usePlatformFunctions } from "@/features/PlatformFunctions/platformFunctionsApi";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { CHANGED_BLOCK, usePendingChanges } from "./pendingChanges";

function FailedDeviceRow({ device, attemptLimit }: { device: FailedDiscoveredDevice; attemptLimit: number }) {
  // One mutation per row, so the pending state and the error belong to this device only.
  const retry = useRetryDiscoveredDevice();
  const { hasPermission: canWrite, noPermissionsMessage } = usePermissions({ permissionKey: PERMISSION_KEYS.PLATFORM_CONFIG_WRITE });

  return (
    <TableRow>
      <TableCell className="font-mono text-xs">{device.device_id}</TableCell>
      <TableCell className="whitespace-nowrap">
        {device.attempts} of {attemptLimit}
      </TableCell>
      <TableCell>{device.failed_step ?? "-"}</TableCell>
      <TableCell>{device.error_code ?? "-"}</TableCell>
      <TableCell className="whitespace-normal break-words">{device.error_text ?? "-"}</TableCell>
      <TableCell>{device.last_attempt ? formatDate(device.last_attempt) : "-"}</TableCell>
      <TableCell className="space-y-1 text-right">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!canWrite || retry.isPending}
          title={canWrite ? undefined : noPermissionsMessage}
          onClick={() => retry.mutate(device.device_id)}
        >
          {retry.isPending ? "Retrying..." : "Retry"}
        </Button>
        {retry.isError && (
          <p role="alert" className="text-sm text-destructive">
            {getErrorMessage(retry.error)}
          </p>
        )}
      </TableCell>
    </TableRow>
  );
}

function FailedDevices({ attemptLimit }: { attemptLimit: number }) {
  const query = useFailedDiscoveredDevices();

  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <h3 className="text-base font-semibold">Failed devices</h3>
        <p className="text-sm text-muted-foreground">
          Devices that could not be registered. A device is tried again until it has {attemptLimit} failed attempts.
        </p>
      </div>
      {query.isLoading ? (
        <LoadingState label="Loading failed devices..." />
      ) : !query.data ? (
        <ErrorState message={getErrorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">No failed devices.</p>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Device ID</TableHead>
                <TableHead>Attempts</TableHead>
                <TableHead>Step</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Last attempt</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.map((device) => (
                <FailedDeviceRow key={device.device_id} device={device} attemptLimit={attemptLimit} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

export default function DeviceDiscoverySettings() {
  const settingsQuery = useDeviceDiscoverySettings();
  const functions = usePlatformFunctions().data;
  const update = useUpdateDeviceDiscoverySettings();
  const { hasPermission: canWrite, noPermissionsMessage } = usePermissions({ permissionKey: PERMISSION_KEYS.PLATFORM_CONFIG_WRITE });
  // Unsaved switch position.
  const [draft, setDraft] = useState<boolean | null>(null);

  const settings = settingsQuery.data;
  const saved = settings?.enabled ?? false;
  const checked = draft ?? saved;
  const changed = checked !== saved;

  usePendingChanges("device-discovery", {
    label: "Device discovery",
    dirty: changed,
    save: async () => {
      if (!settings) return;
      await update.mutateAsync({ ...settings, enabled: checked });
      setDraft(null);
    },
  });

  if (settingsQuery.isError && !settings) {
    return <ErrorState message={getErrorMessage(settingsQuery.error)} onRetry={() => void settingsQuery.refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h3 className="text-base font-semibold">Device discovery</h3>
        <p className="text-sm text-muted-foreground">
          Sealman scans the IoT Hub at an interval and registers the IoT Edge devices that it does not have yet.
        </p>
      </div>

      {functions?.azure_iot_edge_enabled === false && (
        <InlineAlert variant="info">
          Device discovery needs the Azure IoT Edge configuration. No scan runs while it is disabled.
        </InlineAlert>
      )}

      <div className={cn("flex items-center justify-between gap-6 rounded-lg border bg-background px-6 py-4 shadow-xs", changed && CHANGED_BLOCK)}>
        <div className="space-y-1">
          <Label htmlFor="deviceDiscovery" className="cursor-pointer">
            Device discovery
          </Label>
          <p className="text-sm text-muted-foreground">
            When enabled, new IoT Edge devices of the IoT Hub are registered automatically. A device keeps its hub
            identity and its deployment. Fields with no matching twin tag stay empty.
          </p>
        </div>
        <Switch
          id="deviceDiscovery"
          checked={checked}
          disabled={!settings || !canWrite || update.isPending}
          title={canWrite ? undefined : noPermissionsMessage}
          onCheckedChange={setDraft}
        />
      </div>

      {settings && <FailedDevices attemptLimit={settings.attempt_limit} />}
    </div>
  );
}
