import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
  useSetDeviceDiscoveryEnabled,
  type FailedDiscoveredDevice,
} from "@/features/DeviceDiscovery/deviceDiscoveryApi";
import { formatDate } from "@/features/ModuleConfigTemplates/utils";
import { usePlatformFunctions } from "@/features/PlatformFunctions/platformFunctionsApi";
import { getErrorMessage } from "@/lib/errors";

const PAGE_SIZE = 10;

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
          aria-label={`Retry ${device.device_id}`}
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
  const [page, setPage] = useState(0);
  const total = query.data?.length ?? 0;
  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
  // The list can get shorter (retry, refetch), so the shown page is clamped to the pages that exist.
  const shownPage = Math.min(page, lastPage);
  const start = shownPage * PAGE_SIZE;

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
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.slice(start, start + PAGE_SIZE).map((device) => (
                <FailedDeviceRow key={device.device_id} device={device} attemptLimit={attemptLimit} />
              ))}
            </TableBody>
          </Table>
          {total > PAGE_SIZE && (
            <div className="flex items-center justify-between gap-4 border-t px-2 py-2">
              <p className="text-sm text-muted-foreground">
                {start + 1}–{Math.min(start + PAGE_SIZE, total)} of {total}
              </p>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" disabled={shownPage === 0} onClick={() => setPage(shownPage - 1)}>
                  Previous
                </Button>
                <Button type="button" variant="outline" size="sm" disabled={shownPage === lastPage} onClick={() => setPage(shownPage + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default function DeviceDiscoverySettings() {
  const settingsQuery = useDeviceDiscoverySettings();
  const functions = usePlatformFunctions().data;
  const update = useSetDeviceDiscoveryEnabled();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { hasPermission: canWrite, noPermissionsMessage } = usePermissions({ permissionKey: PERMISSION_KEYS.PLATFORM_CONFIG_WRITE });
  const settings = settingsQuery.data;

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

      <div className="space-y-1">
        {!settings ? (
          <LoadingState label="Loading device discovery..." />
        ) : (
          <div className="flex items-center justify-between gap-6 rounded-lg border bg-background px-6 py-4 shadow-xs">
            <div className="space-y-1">
              <Label htmlFor="deviceDiscovery" className="cursor-pointer">
                Device discovery
              </Label>
              <p className="text-sm text-muted-foreground">
                When enabled, new IoT Edge devices of the IoT Hub are registered automatically. A device keeps its hub
                identity and its deployment. Fields with no matching twin tag stay empty. The change applies at once.
              </p>
            </div>
            <Switch
              id="deviceDiscovery"
              checked={settings.enabled}
              disabled={!canWrite || update.isPending}
              title={canWrite ? undefined : noPermissionsMessage}
              // Enabling changes devices, so it is confirmed first; disabling applies at once.
              onCheckedChange={(enabled) => (enabled ? setConfirmOpen(true) : update.mutate(false))}
            />
          </div>
        )}
        {update.isError && (
          <p role="alert" className="text-sm text-destructive">
            {getErrorMessage(update.error)}
          </p>
        )}
      </div>

      {settings && <FailedDevices attemptLimit={settings.attempt_limit} />}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Enable device discovery?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>
                  {settings?.tag_filter_name && settings.tag_filter_value
                    ? `Sealman registers the IoT Edge devices of the IoT Hub that have the twin tag ${settings.tag_filter_name} = ${settings.tag_filter_value}.`
                    : "Sealman registers all IoT Edge devices of the IoT Hub that it does not have yet."}
                </p>
                <p>
                  If Smart EMS already has a device with the same serial number, that device gets the platform template,
                  is enabled, and its configuration is installed again.
                </p>
                <p>Disabling device discovery later does not remove the registered devices.</p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => update.mutate(true)}>Enable</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
