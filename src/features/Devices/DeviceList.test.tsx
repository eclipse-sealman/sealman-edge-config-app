import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DeviceList from "./DeviceList";

const mocks = vi.hoisted(() => ({
  getDeviceManagementPermissions: vi.fn(),
  getDeviceCreationReadiness: vi.fn(),
  getPermissions: vi.fn(),
  metadataFields: [] as [string, { label: string; type: string; show_in_list: boolean }][],
  devices: [
    { deviceId: "device-1", iotEdgeRuntime: "Connected", deviceMetadata: {} },
    { deviceId: "device-2", iotEdgeRuntime: "Disconnected", deviceMetadata: {} },
  ],
}));

vi.mock("@/auth", () => ({ useAuth: () => ({ isAuthenticated: true, user: { iss: "test", sub: "user-1" } }) }));
vi.mock("@/api/edgeConfig/edgeConfigApi", () => ({ edgeConfigApi: mocks }));
vi.mock("@/generated/edge-administration/hooks/device_types/useGetDeviceTypes", () => ({
  default: () => ({ data: [], refetch: vi.fn() }),
}));
vi.mock("@/generated/edge-administration/hooks/useGetDevices/useGetDevices", () => ({
  default: () => ({
    isLoading: false,
    isError: false,
    data: mocks.devices,
  }),
}));
vi.mock("@/features/PlatformTypes/useDeviceMetadataFields", () => ({ default: () => ({ fields: mocks.metadataFields }) }));
vi.mock("./DevicesHeader", () => ({ default: () => null, DeviceOnlineFilterStatus: { All: "ALL", Online: "ONLINE", Offline: "OFFLINE" } }));

describe("device list delete permissions", () => {
  beforeEach(() => {
    mocks.getDeviceManagementPermissions.mockReset().mockResolvedValue({ can_create: true, deletable_device_ids: ["device-1"] });
    mocks.getDeviceCreationReadiness.mockReset().mockResolvedValue({ ready: true, missing: [], tpm_available: true });
    mocks.getPermissions.mockReset();
    mocks.devices = [
      { deviceId: "device-1", iotEdgeRuntime: "Connected", deviceMetadata: {} },
      { deviceId: "device-2", iotEdgeRuntime: "Disconnected", deviceMetadata: {} },
    ];
    mocks.metadataFields = [];
  });

  it("uses one bulk response to enable only authorized delete buttons", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(<QueryClientProvider client={client}><MemoryRouter><DeviceList /></MemoryRouter></QueryClientProvider>);

    await waitFor(() => expect(screen.getByRole("button", { name: "Delete device device-1" })).toBeEnabled());
    expect(screen.getByRole("heading", { name: "Devices" }).parentElement?.parentElement).toHaveClass("min-h-9");
    expect(screen.getByRole("button", { name: "Add Device" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Delete device device-2" })).toBeDisabled();
    expect(mocks.getDeviceManagementPermissions).toHaveBeenCalledTimes(1);
    expect(mocks.getDeviceManagementPermissions).toHaveBeenCalledWith(expect.any(AbortSignal));
    expect(mocks.getPermissions).not.toHaveBeenCalled();

    view.unmount();
    client.clear();
  });

  it("allows creation on an empty device list", async () => {
    mocks.devices = [];
    mocks.getDeviceManagementPermissions.mockResolvedValue({ can_create: true, deletable_device_ids: [] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(<QueryClientProvider client={client}><MemoryRouter><DeviceList /></MemoryRouter></QueryClientProvider>);

    await waitFor(() => expect(screen.getByRole("button", { name: "Add Device" })).toBeEnabled());
    expect(mocks.getDeviceManagementPermissions).toHaveBeenCalledTimes(1);
    expect(mocks.getDeviceManagementPermissions).toHaveBeenCalledWith(expect.any(AbortSignal));

    view.unmount();
    client.clear();
  });

  it("does not mistake a permission lookup failure for a denial and allows retry", async () => {
    mocks.getDeviceManagementPermissions.mockRejectedValueOnce(new Error("Service unavailable"));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(<QueryClientProvider client={client}><MemoryRouter><DeviceList /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByRole("alert")).toHaveTextContent("Service unavailable");
    expect(screen.queryByRole("button", { name: "Add Device" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete device device-1" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Add Device" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Delete device device-1" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Delete device device-2" })).toBeDisabled();

    view.unmount();
    client.clear();
  });

  it.each([true, false])("preserves an open create draft on permission refresh failure, then handles can_create=%s", async (canCreate) => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(<QueryClientProvider client={client}><MemoryRouter><DeviceList /></MemoryRouter></QueryClientProvider>);

    await user.click(await screen.findByRole("button", { name: "Add Device" }));
    const dialog = screen.getByRole("dialog", { name: "Create Device" });
    const deviceId = within(dialog).getByPlaceholderText("e.g. 90909090");
    await user.type(deviceId, "draft-device");

    let resolveRetry!: (value: { can_create: boolean; deletable_device_ids: string[] }) => void;
    mocks.getDeviceManagementPermissions.mockRejectedValueOnce(new Error("Service unavailable"))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveRetry = resolve; }));
    await act(async () => { await client.invalidateQueries({ queryKey: ["permissions", "device-management"] }); });

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Service unavailable");
    expect(deviceId).toHaveValue("draft-device");
    expect(within(dialog).getByRole("button", { name: "Create" })).toBeDisabled();
    await user.click(within(dialog).getByRole("button", { name: "Try again" }));
    expect(await within(dialog).findByRole("button", { name: "Checking..." })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Create" })).toBeDisabled();
    expect(deviceId).toHaveValue("draft-device");
    await act(async () => { resolveRetry({ can_create: canCreate, deletable_device_ids: [] }); });
    await waitFor(() => {
      expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: "Create" }).hasAttribute("disabled")).toBe(!canCreate);
    });
    expect(deviceId).toHaveValue("draft-device");
    if (!canCreate) expect(within(dialog).getByText(/no longer have permission/)).toBeInTheDocument();

    view.unmount();
    client.clear();
  });

  it("disables create and delete only for denied permissions", async () => {
    mocks.getDeviceManagementPermissions.mockResolvedValue({ can_create: false, deletable_device_ids: [] });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(<QueryClientProvider client={client}><MemoryRouter><DeviceList /></MemoryRouter></QueryClientProvider>);

    expect(await screen.findByRole("button", { name: "Add Device" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete device device-1" })).toBeDisabled();

    view.unmount();
    client.clear();
  });

  it("sorts arbitrary metadata columns as well as the standard columns", async () => {
    mocks.metadataFields = [["description", { label: "Description", type: "string", show_in_list: true }]];
    mocks.devices = [
      { deviceId: "device-1", iotEdgeRuntime: "Connected", deviceMetadata: { description: { value: "Zulu" } } },
      { deviceId: "device-2", iotEdgeRuntime: "Disconnected", deviceMetadata: { description: { value: "Alpha" } } },
    ];
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><DeviceList /></MemoryRouter></QueryClientProvider>);

    const descriptionSort = screen.getByRole("button", { name: "Description" });
    expect(screen.getByRole("button", { name: "Device-ID" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Status" })).toBeInTheDocument();
    await userEvent.click(descriptionSort);

    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("device-2");
    expect(rows[2]).toHaveTextContent("device-1");
    client.clear();
  });
});