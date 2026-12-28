import { useMutation, useQuery } from "@tanstack/react-query";
import { edgeConfigApiInstance } from "@/api/edgeConfig/edgeConfigApi";
import { queryClient } from "@/config/queryConfig";

export interface DeviceDiscoverySettings {
  enabled: boolean;
  tag_filter_name: string | null;
  tag_filter_value: string | null;
  device_type_id: string;
  attempt_limit: number;
}

export interface FailedDiscoveredDevice {
  device_id: string;
  attempts: number;
  failed_step: "check" | "database" | "hub" | "sems" | "unknown" | null;
  error_code: number | null;
  error_text: string | null;
  first_seen: string; // ISO time
  last_attempt: string | null;
}

const SETTINGS_URL = "/platform/device-discovery";
const FAILED_DEVICES_URL = `${SETTINGS_URL}/failed-devices`;

export const DEVICE_DISCOVERY_QUERY_KEY = ["deviceDiscovery"] as const;
export const FAILED_DISCOVERED_DEVICES_QUERY_KEY = ["failedDiscoveredDevices"] as const;

export function useDeviceDiscoverySettings() {
  return useQuery({
    queryKey: DEVICE_DISCOVERY_QUERY_KEY,
    queryFn: async () => (await edgeConfigApiInstance.get<DeviceDiscoverySettings>(SETTINGS_URL)).data,
  });
}

/** The PUT replaces all fields, so the current settings are read first and only `enabled` is changed. */
export function useSetDeviceDiscoveryEnabled() {
  return useMutation({
    mutationFn: async (enabled: boolean) => {
      const { data } = await edgeConfigApiInstance.get<DeviceDiscoverySettings>(SETTINGS_URL);
      return (await edgeConfigApiInstance.put<DeviceDiscoverySettings>(SETTINGS_URL, { ...data, enabled })).data;
    },
    onSuccess: (settings) => queryClient.setQueryData(DEVICE_DISCOVERY_QUERY_KEY, settings),
  });
}

export function useFailedDiscoveredDevices() {
  return useQuery({
    queryKey: FAILED_DISCOVERED_DEVICES_QUERY_KEY,
    queryFn: async () => (await edgeConfigApiInstance.get<FailedDiscoveredDevice[]>(FAILED_DEVICES_URL)).data,
    refetchInterval: 30_000,
  });
}

export function useRetryDiscoveredDevice() {
  return useMutation({
    mutationFn: async (deviceId: string) =>
      (await edgeConfigApiInstance.post<{ status: "queued" }>(`${FAILED_DEVICES_URL}/${encodeURIComponent(deviceId)}/retry`))
        .data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: FAILED_DISCOVERED_DEVICES_QUERY_KEY }),
  });
}
