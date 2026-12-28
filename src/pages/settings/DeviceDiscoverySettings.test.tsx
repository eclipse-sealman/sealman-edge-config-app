import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { edgeConfigApiInstance } from "@/api/edgeConfig/edgeConfigApi";
import { queryClient } from "@/config/queryConfig";
import DeviceDiscoverySettings from "./DeviceDiscoverySettings";
import { PendingChangesProvider, SaveChangesButton } from "./PendingChangesProvider";

vi.mock("@/features/authorization/permissions/use-permissions", () => ({
  usePermissions: () => ({ hasPermission: true, isLoading: false }),
}));

const settings = {
  enabled: false,
  tag_filter_name: "site",
  tag_filter_value: "plant-1",
  device_type_id: "default",
  attempt_limit: 7,
};

const failed = (device_id: string) => ({
  device_id,
  attempts: 2,
  failed_step: "hub",
  error_code: null,
  error_text: null,
  first_seen: "2026-01-01T10:00:00Z",
  last_attempt: null,
});

const responses: Record<string, unknown> = {
  "/platform/device-discovery": settings,
  "/platform/device-discovery/failed-devices": [failed("1001"), failed("1002")],
  "/platform/functions": { network_scan_enabled: true, azure_iot_edge_enabled: true, azure_dps_enabled: true },
};

const renderPage = () =>
  render(
    <QueryClientProvider client={queryClient}>
      <PendingChangesProvider>
        <SaveChangesButton />
        <DeviceDiscoverySettings />
      </PendingChangesProvider>
    </QueryClientProvider>,
  );

describe("device discovery settings", () => {
  beforeEach(() => {
    vi.spyOn(edgeConfigApiInstance, "get").mockImplementation(async (url) => ({ data: responses[url] }));
    vi.spyOn(edgeConfigApiInstance, "put").mockImplementation(async (_url, body) => ({ data: body }));
    vi.spyOn(edgeConfigApiInstance, "post").mockResolvedValue({ data: { valid: true, message: "" } });
  });

  afterEach(() => {
    queryClient.clear();
    vi.restoreAllMocks();
  });

  it("saves the switch with all other settings unchanged", async () => {
    renderPage();
    const toggle = await screen.findByRole("switch", { name: "Device discovery" });
    await waitFor(() => expect(toggle).toBeEnabled());
    await userEvent.click(toggle);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await userEvent.click(await screen.findByRole("button", { name: "Yes, save changes" }));
    await waitFor(() =>
      expect(edgeConfigApiInstance.put).toHaveBeenCalledWith("/platform/device-discovery", { ...settings, enabled: true }),
    );
  });

  it("retries one failed device", async () => {
    renderPage();
    const row = (await screen.findByRole("cell", { name: "1002" })).closest("tr")!;
    await userEvent.click(within(row).getByRole("button", { name: "Retry" }));
    expect(vi.mocked(edgeConfigApiInstance.post).mock.calls).toEqual([
      ["/platform/device-discovery/failed-devices/1002/retry"],
    ]);
  });
});
