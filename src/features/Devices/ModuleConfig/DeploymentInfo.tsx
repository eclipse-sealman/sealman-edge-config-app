import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AxiosError } from "axios";
import Badge, { BadgeColor } from "../../../components/Typography/Badge";
import { Heading } from "../../../components/Typography/Heading";
import { InformationCircleIcon } from "@heroicons/react/24/outline";
import { edgeConfigApi } from "../../../api/edgeConfig/edgeConfigApi";
import { DictionaryList2 } from "../../../components/Table/DictionaryList";
import MaintenanceMode from "./MaintenanceMode";

interface DeploymentInfoData {
  deviceId: string;
  deploymentId?: string | null;
  success: boolean;
}

interface DeploymentHistoryItem {
  run_id: string;
  device_id: string;
  deployment_name: string;
  deployment_version: number;
}

function DeploymentRow({
  info,
  execution,
}: {
  info?: DeploymentInfoData | null;
  execution?: DeploymentHistoryItem;
}) {
  if (!info?.deploymentId && !execution) return <Badge color={BadgeColor.Gray}>None</Badge>;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {execution ? (
        <Link
          to={`/deployments/executions?runId=${encodeURIComponent(execution.run_id)}`}
          className="font-medium text-blue-700 hover:underline"
        >
          {execution.deployment_name} · v{execution.deployment_version}
        </Link>
      ) : (
        <Badge color={BadgeColor.Blue}>{info?.deploymentId}</Badge>
      )}
      {info?.deploymentId && (
        <Badge color={info.success ? BadgeColor.Green : BadgeColor.Yellow}>
          {info.success ? "Success" : "Pending"}
        </Badge>
      )}
    </div>
  );
}

export default function DeploymentInfo({ canEdit }: { canEdit: boolean }) {
  const { deviceId = "" } = useParams();

  const iotEdge = useQuery<DeploymentInfoData, AxiosError>({
    queryKey: ["getDeploymentStatus", deviceId],
    queryFn: () => edgeConfigApi.getDeploymentStatus(deviceId),
    refetchInterval: 30000, // Polling
  });
  const history = useQuery({
    queryKey: ["deployment-history", "device", deviceId],
    queryFn: () => edgeConfigApi.getDeploymentHistory({ search: deviceId, limit: 200 }),
    enabled: Boolean(deviceId),
  });
  const execution = (history.data as { items?: DeploymentHistoryItem[] } | undefined)
    ?.items?.find((item) => item.device_id === deviceId);

  const errorMessage = iotEdge.isError ? `${iotEdge.error.message}` : undefined;

  return (
    <div>
      <Heading processing={iotEdge.isFetching}>
        <InformationCircleIcon className="w-7 h-7 mr-1" />
        Module Deployment
      </Heading>
      <DictionaryList2 processing={iotEdge.isPending} error={errorMessage}>
        <li className="flex flex-wrap items-center justify-between gap-3 px-1 py-2.5 text-sm">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-muted-foreground">IoTEdge-Deployment</span>
            <DeploymentRow info={iotEdge.data} execution={execution} />
          </div>
          {deviceId && <MaintenanceMode deviceId={deviceId} canEdit={canEdit} />}
        </li>
      </DictionaryList2>
    </div>
  );
}
