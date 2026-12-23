import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorState, LoadingState } from "@/components/ui/page-state";
import { getErrorMessage } from "@/lib/errors";
import { usePermissions } from "@/features/authorization/permissions/use-permissions";
import { PERMISSION_KEYS } from "@/features/authorization/permissions/permission-keys";
import ExtensionOutlet from "@/features/Extensions/outlets/ExtensionOutlet";
import type { ServiceBrowseContext } from "@/features/Extensions/outlets/sdk";
import { useOutletUser } from "@/features/Extensions/outlets/useOutletUser";
import useGetDeviceMetadata from "@/generated/edge-administration/hooks/device_metadata/useGetDeviceMetadata";

type ServiceTarget = Pick<ServiceBrowseContext, "endpointId" | "endpointTypeId" | "serviceId" | "serviceTypeId" | "browserKind" | "ip" | "port">;

export default function ServiceBrowseDialog({ deviceId, target, onClose, onChanged }: {
  deviceId: string;
  target: ServiceTarget;
  onClose: () => void;
  onChanged: () => void | Promise<unknown>;
}) {
  const user = useOutletUser();
  const metadata = useGetDeviceMetadata(deviceId);
  const { hasPermission, isLoading: permissionLoading } = usePermissions({
    deviceId, permissionKey: PERMISSION_KEYS.DEVICE_ENDPOINT_WRITE,
  });
  const context: ServiceBrowseContext = {
    user, deviceId, deviceTypeId: metadata.data?.typeId ?? "",
    canEdit: hasPermission && !permissionLoading, ...target,
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[95vw] w-[95vw] h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>WebFTP — {target.ip}:{target.port}</DialogTitle>
          <DialogDescription>Browse the selected FTP service.</DialogDescription>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-auto">
          {metadata.isLoading ? <LoadingState label="Loading device..." /> :
            metadata.isError ? <ErrorState title="Could not load the device" message={getErrorMessage(metadata.error)} onRetry={() => { void metadata.refetch(); }} /> :
            <ExtensionOutlet
              target="service"
              placement="browse"
              context={context}
              onDataChanged={() => { void onChanged(); }}
              fallback={<p className="text-sm text-muted-foreground">WebFTP is unavailable. Check that a compatible extension is installed and enabled for this service.</p>}
            />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
