import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Info, Wrench } from "lucide-react";
import { toast } from "react-toastify";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { edgeConfigApi } from "@/api/edgeConfig/edgeConfigApi";

type MaintenanceModeResponse = {
  device_id: string;
  maintenance_mode: boolean;
};

export default function MaintenanceMode({
  deviceId,
  canEdit,
}: {
  deviceId: string;
  canEdit: boolean;
}) {
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const modeQuery = useQuery({
    queryKey: ["device-maintenance-mode", deviceId],
    queryFn: () => edgeConfigApi.getDeviceMaintenanceMode(deviceId),
    enabled: Boolean(deviceId),
  });
  const mode = modeQuery.data as MaintenanceModeResponse | undefined;
  const updateMutation = useMutation({
    mutationFn: (maintenanceMode: boolean) =>
      edgeConfigApi.setDeviceMaintenanceMode(deviceId, maintenanceMode),
    onSuccess: async (_result, maintenanceMode) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["device-maintenance-mode", deviceId],
        }),
        queryClient.invalidateQueries({ queryKey: ["device-maintenance-modes"] }),
        queryClient.invalidateQueries({
          queryKey: ["deployment-target-rule-values"],
        }),
        queryClient.invalidateQueries({ queryKey: ["deployment-target-rules"] }),
      ]);
      setConfirmOpen(false);
      toast.success(
        maintenanceMode
          ? "Maintenance mode enabled"
          : "Maintenance mode disabled",
      );
    },
    onError: () => toast.error("Could not update maintenance mode"),
  });

  const nextMode = !mode?.maintenance_mode;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {mode?.maintenance_mode && (
        <Badge className="border-yellow-300 bg-yellow-100 text-yellow-900">On</Badge>
      )}
      <div className="flex items-center gap-1">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="Maintenance mode information"
                className="rounded-full p-1 text-muted-foreground hover:bg-yellow-100 hover:text-yellow-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Info className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              Enable this to skip the device in future target-rule deployments. Running applications are not stopped.
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <Button
          type="button"
          variant="outline"
          className="border-yellow-400 bg-yellow-100 text-yellow-950 hover:bg-yellow-200"
          disabled={!canEdit || modeQuery.isLoading || modeQuery.isError || updateMutation.isPending}
          onClick={() => setConfirmOpen(true)}
        >
          <Wrench className="h-4 w-4" />
          {updateMutation.isPending
            ? "Saving..."
            : mode?.maintenance_mode
              ? "Turn maintenance mode off"
              : "Set maintenance mode"}
        </Button>
      </div>
      {modeQuery.isError && (
        <span role="alert" className="text-sm text-destructive">
          Could not load maintenance mode.
        </span>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {nextMode ? "Set maintenance mode?" : "Turn maintenance mode off?"}
            </DialogTitle>
            <DialogDescription>
              {nextMode
                ? `Are you sure you want to enable maintenance mode for device ${deviceId}?`
                : `Are you sure you want to disable maintenance mode for device ${deviceId}?`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={updateMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-yellow-600 text-white hover:bg-yellow-700"
              onClick={() => updateMutation.mutate(nextMode)}
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending ? "Saving..." : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
