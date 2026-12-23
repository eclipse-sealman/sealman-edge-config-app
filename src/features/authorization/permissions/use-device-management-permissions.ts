import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth";
import { edgeConfigApi } from "@/api/edgeConfig/edgeConfigApi";

export function useDeviceManagementPermissions(enabled: boolean) {
  const auth = useAuth();
  const { data, isError, isFetching, error, refetch } = useQuery({
    queryKey: ["permissions", "device-management", auth.user?.iss, auth.user?.sub],
    queryFn: ({ signal }) => edgeConfigApi.getDeviceManagementPermissions(signal),
    enabled: auth.isAuthenticated && enabled,
    gcTime: 0,
  });

  return {
    permissions: isError || !auth.isAuthenticated || !enabled ? undefined : data,
    isError: auth.isAuthenticated && enabled && isError,
    isFetching: auth.isAuthenticated && enabled && isFetching,
    error,
    refetch,
  };
}