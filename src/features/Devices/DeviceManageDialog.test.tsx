import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DeviceManageDialog, { DeleteDeviceButton, DeleteDeviceDialog } from "./DeviceManageDialog";
import { usePermissions } from "@/features/authorization/permissions/use-permissions";

const mocks = vi.hoisted(() => ({ invalidateQueries: vi.fn(), deleteDevice: vi.fn(), createDevice: vi.fn(), deviceTypes: [] as unknown[] }));

vi.mock("@/features/authorization/permissions/use-permissions", () => ({
  usePermissions: vi.fn(),
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }),
}));
vi.mock("@/generated/edge-administration/hooks/device_types/useGetDeviceTypes", () => ({
  default: () => ({ data: mocks.deviceTypes, refetch: vi.fn() }),
}));
vi.mock("@/api/edgeConfig/edgeConfigApi", () => ({ edgeConfigApi: { deleteDevice: mocks.deleteDevice, createDevice: mocks.createDevice } }));
vi.mock("@/api/edgeConfig/edgeConfigApiHooks", () => ({
  edgeConfigApiHooks: { useDeviceCreationReadiness: () => ({ readinessQuery: { isSuccess: false, refetch: vi.fn() } }) },
}));

describe("device management permissions", () => {
  beforeEach(() => {
    vi.mocked(usePermissions).mockReset();
    mocks.invalidateQueries.mockReset();
    mocks.deleteDevice.mockReset().mockResolvedValue(undefined);
    mocks.createDevice.mockReset().mockResolvedValue(undefined);
    mocks.deviceTypes = [];
  });

  it.each([false, true])("enables Add Device only when create is granted: %s", (hasPermission) => {
    render(<DeviceManageDialog canCreate={hasPermission} />);

    expect(usePermissions).not.toHaveBeenCalled();
    const button = screen.getByRole("button", { name: "Add Device" });
    expect(button).toBeInTheDocument();
    expect(button.hasAttribute("disabled")).toBe(!hasPermission);
  });

  it("blocks letters while typing or pasting coordinates without affecting other text fields", async () => {
    mocks.deviceTypes = [{ type_id: "default", label: "Default", fields: {
      geoLocation: { type: "string", ui: "input", label: "Geo Location", required: true },
      city: { type: "string", ui: "input", label: "City", required: false },
    } }];
    const user = userEvent.setup();
    render(<DeviceManageDialog canCreate />);
    await user.click(screen.getByRole("button", { name: "Add Device" }));
    await user.click(screen.getAllByRole("combobox")[1]);
    await user.click(screen.getByRole("option", { name: "Default" }));
    const coordinates = screen.getByPlaceholderText("Latitude, longitude");
    await user.type(coordinates, "abc-12.345, 67.89xyz");
    expect(coordinates).toHaveValue("-12.345, 67.89");
    await user.paste("north");
    expect(coordinates).toHaveValue("-12.345, 67.89");
    await user.clear(coordinates);
    await user.paste("51.123456, -6.654321");
    expect(coordinates).toHaveValue("51.123456, -6.654321");
    await user.type(screen.getByPlaceholderText("City"), "Berlin");
    expect(screen.getByPlaceholderText("City")).toHaveValue("Berlin");
  });

  it("still rejects coordinates outside the valid range when creating a device", async () => {
    mocks.deviceTypes = [{ type_id: "default", label: "Default", fields: {
      geoLocation: { type: "string", ui: "input", label: "Geo Location", required: true },
    } }];
    const user = userEvent.setup();
    render(<DeviceManageDialog canCreate />);
    await user.click(screen.getByRole("button", { name: "Add Device" }));
    await user.type(screen.getByPlaceholderText("e.g. 90909090"), "1234");
    await user.click(screen.getAllByRole("combobox")[1]);
    await user.click(screen.getByRole("option", { name: "Default" }));
    await user.type(screen.getByPlaceholderText("Latitude, longitude"), "91, 0");
    await user.click(screen.getByRole("button", { name: "Create" }));
    expect(screen.getByText(/Enter a valid latitude and longitude/)).toBeInTheDocument();
    expect(mocks.createDevice).not.toHaveBeenCalled();
  });

  it.each([false, true])("enables delete only when the device capability allows it: %s", (canDelete) => {
    render(<DeleteDeviceButton deviceId="device-123" canDelete={canDelete} onDelete={vi.fn()} />);

    expect(usePermissions).not.toHaveBeenCalled();
    const button = screen.getByRole("button", { name: "Delete device device-123" });
    expect(button.hasAttribute("disabled")).toBe(!canDelete);
    expect(button).toHaveClass(canDelete ? "text-destructive" : "text-muted-foreground");
  });

  it("disables both actions while permissions are loading or unavailable", () => {
    vi.mocked(usePermissions).mockReturnValue({ hasPermission: false, isLoading: true });
    const { rerender } = render(<><DeviceManageDialog canCreate={false} /><DeleteDeviceButton deviceId="device-123" canDelete={false} onDelete={vi.fn()} /></>);
    expect(screen.getAllByRole("button").every((button) => button.hasAttribute("disabled"))).toBe(true);

    vi.mocked(usePermissions).mockReturnValue({ hasPermission: false, isError: true });
    rerender(<><DeviceManageDialog canCreate={false} /><DeleteDeviceButton deviceId="device-123" canDelete={false} onDelete={vi.fn()} /></>);
    expect(screen.getAllByRole("button").every((button) => button.hasAttribute("disabled"))).toBe(true);
  });

  it("refreshes management permissions after deleting a device", async () => {
    render(<DeleteDeviceDialog deviceId="device-123" onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(mocks.deleteDevice).toHaveBeenCalledWith("device-123"));
    await waitFor(() => expect(mocks.invalidateQueries).toHaveBeenCalledWith({ queryKey: ["permissions", "device-management"] }));
  });
});