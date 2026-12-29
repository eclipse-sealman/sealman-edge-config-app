import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { edgeConfigApiInstance } from "@/api/edgeConfig/edgeConfigApi";
import { queryClient } from "@/config/queryConfig";
import { FAILED_DISCOVERED_DEVICES_QUERY_KEY } from "@/features/DeviceDiscovery/deviceDiscoveryApi";
import DeviceDiscoverySettings from "./DeviceDiscoverySettings";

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
      <DeviceDiscoverySettings />
    </QueryClientProvider>,
  );

describe("device discovery settings", () => {
  beforeEach(() => {
    vi.spyOn(edgeConfigApiInstance, "get").mockImplementation(async (url) => ({ data: responses[url] }));
    vi.spyOn(edgeConfigApiInstance, "put").mockImplementation(async (_url, body) => ({ data: body }));
    vi.spyOn(edgeConfigApiInstance, "post").mockResolvedValue({ data: { status: "queued" } });
  });

  afterEach(() => {
    queryClient.clear();
    vi.restoreAllMocks();
  });

  it("enables discovery only after the confirmation, with all other settings unchanged", async () => {
    renderPage();
    const toggle = await screen.findByRole("switch", { name: "Device discovery" });
    await waitFor(() => expect(toggle).toBeEnabled());
    await userEvent.click(toggle);
    expect(edgeConfigApiInstance.put).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Enable" }));
    await waitFor(() =>
      expect(edgeConfigApiInstance.put).toHaveBeenCalledWith("/platform/device-discovery", { ...settings, enabled: true }),
    );
  });

  it("disables discovery at once", async () => {
    vi.mocked(edgeConfigApiInstance.get).mockImplementation(async (url) => ({
      data: url === "/platform/device-discovery" ? { ...settings, enabled: true } : responses[url],
    }));
    renderPage();
    const toggle = await screen.findByRole("switch", { name: "Device discovery" });
    await waitFor(() => expect(toggle).toBeEnabled());
    await userEvent.click(toggle);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(edgeConfigApiInstance.put).toHaveBeenCalledWith("/platform/device-discovery", { ...settings, enabled: false }),
    );
  });

  it("retries one failed device", async () => {
    renderPage();
    const row = (await screen.findByRole("cell", { name: "1002" })).closest("tr")!;
    await userEvent.click(within(row).getByRole("button", { name: "Retry 1002" }));
    expect(vi.mocked(edgeConfigApiInstance.post).mock.calls).toEqual([
      ["/platform/device-discovery/failed-devices/1002/retry"],
    ]);
  });

  it("shows the failed devices in pages of 10", async () => {
    const devices = Array.from({ length: 12 }, (_, index) => failed(String(1001 + index)));
    vi.mocked(edgeConfigApiInstance.get).mockImplementation(async (url) => ({
      data: url === "/platform/device-discovery/failed-devices" ? devices : responses[url],
    }));
    renderPage();
    expect(await screen.findByRole("cell", { name: "1001" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "1010" })).toBeInTheDocument();
    expect(screen.queryByRole("cell", { name: "1011" })).not.toBeInTheDocument();
    expect(screen.getByText("1–10 of 12")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("cell", { name: "1011" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "1012" })).toBeInTheDocument();
    expect(screen.getByText("11–12 of 12")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();

    act(() => {
      queryClient.setQueryData(FAILED_DISCOVERED_DEVICES_QUERY_KEY, devices.slice(0, 10));
    });
    expect(await screen.findByRole("cell", { name: "1001" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument();
  });
});
