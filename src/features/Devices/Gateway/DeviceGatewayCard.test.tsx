import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DeviceGatewayCard from "./DeviceGatewayCard";

const mocks = vi.hoisted(() => {
  const field = {
    type: "string", ui: "input", required: false, changeable: true, show_in_list: true, default: null,
  };
  return {
    patchMetadata: vi.fn(),
    refetchMetadata: vi.fn(),
    patchDeviceType: vi.fn(),
    notify: vi.fn(),
    metadata: {
      typeId: "gateway",
      deviceMetadata: {
        name: { value: "Saved name" },
        serial: { value: "Saved serial" },
        note: { value: "Custom note" },
      },
    },
    types: [
      { type_id: "default", label: "Default", fields: { name: { ...field, label: "Name", required: true } } },
      { type_id: "gateway", label: "Gateway type", fields: { serial: { ...field, label: "Serial" } } },
      { type_id: "other", label: "Other type", fields: {} },
    ],
  };
});

it("opens and highlights device details for a search result", () => {
  vi.useFakeTimers();
  const done = vi.fn();
  const { container, unmount } = render(<DeviceGatewayCard deviceId="device-a" highlighted onHighlightDone={done} />);
  expect(container.querySelector("#gateway-details")).toHaveAttribute("data-highlighted", "true");
  expect(container.querySelector("#gateway-details")).toHaveClass("px-3");
  expect(container.querySelector("#gateway-details")).toHaveClass("rounded-md");
  expect(screen.getByText("Saved serial")).toBeInTheDocument();
  act(() => { vi.advanceTimersByTime(8000); });
  expect(done).toHaveBeenCalledOnce();
  unmount();
  vi.useRealTimers();
});

vi.mock("@/generated/edge-administration/hooks/device_metadata/useGetDeviceMetadata", () => ({
  default: () => ({ data: mocks.metadata, refetch: mocks.refetchMetadata }),
}));
vi.mock("@/generated/edge-administration/hooks/device_types/useGetDeviceTypes", () => ({
  default: () => ({ data: mocks.types }),
}));
vi.mock("@/generated/edge-administration/hooks/device_metadata/usePatchDeviceMetadata", () => ({
  default: () => ({ query: mocks.patchMetadata, isPending: false }),
}));
vi.mock("@/generated/edge-administration/hooks/device_metadata/usePatchDeviceType", () => ({
  default: () => ({ patchDeviceType: mocks.patchDeviceType, isPending: false }),
}));
vi.mock("@/features/authorization/permissions/use-permissions", () => ({
  usePermissions: () => ({ hasPermission: true }),
}));
vi.mock("react-toastify", () => ({ toast: { success: mocks.notify, error: mocks.notify } }));

describe("gateway metadata editing", () => {
  let view: ReturnType<typeof render>;
  beforeEach(() => {
    mocks.patchMetadata.mockReset().mockResolvedValue(undefined);
    mocks.refetchMetadata.mockReset().mockResolvedValue({ isError: false });
    mocks.patchDeviceType.mockReset();
    mocks.notify.mockReset();
    view = render(<DeviceGatewayCard deviceId="device-a" />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  });

  it("shows the existing device type read-only and keeps its metadata fields editable", () => {
    expect(screen.getByText("Gateway type")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByText("Other type")).not.toBeInTheDocument();
    expect(screen.getByDisplayValue("Saved name")).toBeEnabled();
    expect(screen.getByDisplayValue("Saved serial")).toBeEnabled();
  });

  it("shows custom fields separately from type-defined device fields", () => {
    const custom = screen.getByRole("region", { name: "Custom device fields" });
    expect(within(custom).getByDisplayValue("Custom note")).toBeInTheDocument();
    expect(within(custom).queryByDisplayValue("Saved serial")).not.toBeInTheDocument();
    expect(within(custom).getByRole("button", { name: "Remove note" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(within(screen.getByRole("region", { name: "Custom device fields" })).getByText("Custom note")).toBeInTheDocument();
  });

  it("hides the empty custom fields section but keeps the add action available", () => {
    fireEvent.click(screen.getByRole("button", { name: "Remove note" }));

    expect(screen.queryByRole("region", { name: "Custom device fields" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add custom field" })).toBeInTheDocument();
  });

  it("saves metadata without submitting a device type change", async () => {
    fireEvent.change(screen.getByDisplayValue("Saved name"), { target: { value: "Updated name" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(mocks.patchMetadata).toHaveBeenCalledWith({
      deviceId: "device-a",
      body: { name: "Updated name", serial: "Saved serial", note: "Custom note" },
    }));
    expect(mocks.patchDeviceType).not.toHaveBeenCalled();
    await screen.findByRole("button", { name: "Edit" });
  });

  it("saves new empty custom fields as empty strings", async () => {
    mocks.patchMetadata.mockImplementation(async ({ body }: { body: Record<string, unknown> }) => {
      Object.assign(mocks.metadata.deviceMetadata, { optional_note: { value: body.optional_note } });
    });
    fireEvent.click(screen.getByRole("button", { name: "Add custom field" }));
    fireEvent.change(screen.getByLabelText("Field name"), { target: { value: "optional_note" } });
    fireEvent.click(screen.getByRole("button", { name: "Add Field" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(mocks.patchMetadata).toHaveBeenCalledWith({
      deviceId: "device-a",
      body: expect.objectContaining({ optional_note: "" }),
    }));
    view.unmount();
    render(<DeviceGatewayCard deviceId="device-a" />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("optional_note")).toHaveValue("");
    Reflect.deleteProperty(mocks.metadata.deviceMetadata, "optional_note");
  });

  it("keeps an existing custom field when its value is cleared", async () => {
    fireEvent.change(screen.getByDisplayValue("Custom note"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(mocks.patchMetadata).toHaveBeenCalledWith({
      deviceId: "device-a",
      body: expect.objectContaining({ note: "" }),
    }));
  });

  it("removes a saved custom field only when saved", async () => {
    mocks.patchMetadata.mockImplementation(async () => {
      Reflect.deleteProperty(mocks.metadata.deviceMetadata, "note");
    });
    expect(screen.queryByRole("button", { name: "Remove Name" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove Serial" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove note" }));
    expect(screen.queryByDisplayValue("Custom note")).not.toBeInTheDocument();
    expect(mocks.patchMetadata).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mocks.patchMetadata).toHaveBeenCalledWith({
      deviceId: "device-a",
      body: expect.objectContaining({ note: null }),
    }));
    await screen.findByRole("button", { name: "Edit" });
    expect(screen.queryByText("Custom note")).not.toBeInTheDocument();
    Object.assign(mocks.metadata.deviceMetadata, { note: { value: "Custom note" } });
  });

  it("restores a removed custom field when editing is cancelled", () => {
    fireEvent.click(screen.getByRole("button", { name: "Remove note" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Custom note")).toBeInTheDocument();
    expect(mocks.patchMetadata).not.toHaveBeenCalled();
  });

  it("discards a new custom field without sending a deletion", async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add custom field" }));
    fireEvent.change(screen.getByLabelText("Field name"), { target: { value: "draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Add Field" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove draft" }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mocks.patchMetadata).toHaveBeenCalled());
    expect(mocks.patchMetadata.mock.calls[0][0].body).not.toHaveProperty("draft");
  });

  it("clears optional metadata fields manually", async () => {
    expect(screen.queryByRole("button", { name: "Remove Serial" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByDisplayValue("Saved serial"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(mocks.patchMetadata).toHaveBeenCalledWith({
      deviceId: "device-a",
      body: { name: "Saved name", serial: null, note: "Custom note" },
    }));
    expect(mocks.patchDeviceType).not.toHaveBeenCalled();
  });

  it("still validates the current type and default metadata fields before saving", () => {
    fireEvent.change(screen.getByDisplayValue("Saved name"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(mocks.notify).toHaveBeenCalledWith('"Name" is required');
    expect(mocks.patchMetadata).not.toHaveBeenCalled();
    expect(mocks.patchDeviceType).not.toHaveBeenCalled();
  });

  it("reveals device metadata from the details disclosure", () => {
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    const details = screen.getByRole("button", { name: /Device details/ });
    expect(details).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(details);
    expect(details).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(details);
    expect(details).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Saved serial")).toBeInTheDocument();
  });

  it("keeps the gateway detail grid unchanged when switching to edit mode", () => {
    const editingGrid = document.querySelectorAll("#gateway-details dl > div").length;
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(document.querySelectorAll("#gateway-details dl > div")).toHaveLength(editingGrid);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(document.querySelectorAll("#gateway-details dl > div")).toHaveLength(editingGrid);
  });
});
