import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TypesManager from "../TypesManager";
import { ENDPOINT_ROLE_OPTIONS, ENDPOINT_TYPE_DEFAULT_FIELDS, ENDPOINT_TYPE_DEFAULT_MAPPING } from "../typeRoles";

describe("TypesManager mapping", () => {
  it.each(["Device Type", "Endpoint Type", "Service Type"])("uses the primary Add style for %s", (singularLabel) => {
    render(<TypesManager title={`${singularLabel}s`} singularLabel={singularLabel} types={[]} isLoading={false}
      onCreate={vi.fn()} onUpdate={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByRole("button", { name: `Add ${singularLabel.toLowerCase()}` }))
      .toHaveClass("bg-primary", "text-primary-foreground");
  });
  it("disables inherited field removal but permits removing custom fields", async () => {
    const defaultField = { type: "string", label: "City", required: false, changeable: true, show_in_list: true } as const;
    const customField = { ...defaultField, label: "Serial" };
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    render(<TypesManager title="Device Types" singularLabel="Device Type" isLoading={false} protectedTypeId="default"
      types={[{ type_id: "gateway", label: "Gateway", description: null, fields: { city: defaultField, serial: customField } }]}
      defaultFields={{ city: defaultField }} onCreate={vi.fn()} onUpdate={onUpdate} onDelete={vi.fn()} />);

    await userEvent.click(screen.getByRole("button", { name: "Edit Gateway" }));
    const buttons = screen.getAllByRole("button", { name: "Remove field" });
    expect(buttons[0]).toHaveAttribute("aria-disabled", "true");
    expect(buttons[1]).not.toHaveAttribute("aria-disabled");
    await userEvent.click(buttons[1]);
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onUpdate).toHaveBeenCalledWith("gateway", expect.objectContaining({ fields: expect.objectContaining({ serial: null }) }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("requires confirmation when the Default type loses a field", async () => {
    const defaultField = { type: "string", label: "City", required: false, changeable: true, show_in_list: true } as const;
    const onUpdate = vi.fn().mockResolvedValue(undefined);
    render(<TypesManager title="Device Types" singularLabel="Device Type" isLoading={false} protectedTypeId="default"
      types={[{ type_id: "default", label: "Default", description: null, fields: { city: defaultField } }]}
      defaultFields={{ city: defaultField }} onCreate={vi.fn()} onUpdate={onUpdate} onDelete={vi.fn()} />);

    await userEvent.click(screen.getByRole("button", { name: "Edit Default" }));
    await userEvent.click(screen.getByRole("button", { name: "Remove field" }));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onUpdate).not.toHaveBeenCalled();
    await userEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Remove and save" }));
    expect(onUpdate).toHaveBeenCalledWith("default", expect.objectContaining({ fields: { city: null } }));
  });

  it("shows disabled mutation controls when read-only", () => {
    render(<TypesManager title="Device Types" singularLabel="Device Type" types={[{ type_id: "gateway", label: "Gateway", description: null, fields: {} }]} isLoading={false} canEdit={false} onCreate={vi.fn()} onUpdate={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText("Gateway")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add device type" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Edit Gateway" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete Gateway" })).toBeDisabled();
    expect(screen.getByRole("columnheader", { name: "Action" })).toBeInTheDocument();
  });

  it("disables saving without disabling cancel when write permission is lost", async () => {
    const onCreate = vi.fn();
    const props = { title: "Device Types", singularLabel: "Device Type", types: [], isLoading: false, onCreate, onUpdate: vi.fn(), onDelete: vi.fn() };
    const { rerender } = render(<TypesManager {...props} canEdit />);
    await userEvent.click(screen.getByRole("button", { name: "Add device type" }));
    rerender(<TypesManager {...props} canEdit={false} />);
    expect(screen.getAllByRole("button", { name: "Add device type" }).every((button) => button.hasAttribute("disabled"))).toBe(true);
    expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("sends mapping on create when roleOptions are set", async () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    render(
      <TypesManager
        title="Endpoint Types"
        singularLabel="Endpoint Type"
        types={[]}
        isLoading={false}
        defaultFields={ENDPOINT_TYPE_DEFAULT_FIELDS}
        defaultMapping={ENDPOINT_TYPE_DEFAULT_MAPPING}
        roleOptions={ENDPOINT_ROLE_OPTIONS}
        onCreate={onCreate}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Add endpoint type" }));
    await userEvent.type(screen.getByPlaceholderText("Human readable name"), "PLC");
    const buttons = screen.getAllByRole("button", { name: "Add endpoint type" });
    await userEvent.click(buttons[buttons.length - 1]);
    expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ mapping: { ip: "ip", name: "name" } }));
  });

  it("sends no mapping without roleOptions", async () => {
    const onCreate = vi.fn().mockResolvedValue(undefined);
    render(<TypesManager title="Device Types" singularLabel="Device Type" types={[]} isLoading={false} onCreate={onCreate} onUpdate={vi.fn()} onDelete={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Add device type" }));
    await userEvent.type(screen.getByPlaceholderText("Human readable name"), "Gateway");
    const buttons = screen.getAllByRole("button", { name: "Add device type" });
    await userEvent.click(buttons[buttons.length - 1]);
    expect(onCreate.mock.calls[0][0]).not.toHaveProperty("mapping");
  });
});

describe("TypesManager write permission", () => {
  it("disables create, edit, and delete actions without write access", () => {
    render(
      <TypesManager
        title="Device Types"
        singularLabel="Device Type"
        types={[{ type_id: "device-type-id", label: "Gateway", description: null, fields: {} }]}
        isLoading={false}
        canEdit={false}
        onCreate={vi.fn()}
        onUpdate={vi.fn()}
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Add device type" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Edit Gateway" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Delete Gateway" })).toBeDisabled();
  });
});
