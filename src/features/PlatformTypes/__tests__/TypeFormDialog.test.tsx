import { describe, expect, it, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TypeFormDialog, { TypeRecord } from "../TypeFormDialog";
import type { FieldDefinition } from "../FieldsEditor";
import {
  DEVICE_TYPE_PROTECTED_FIELD_KEYS,
  ENDPOINT_ROLE_OPTIONS,
  ENDPOINT_TYPE_PROTECTED_FIELD_KEYS,
  ENDPOINT_TYPE_DEFAULT_FIELDS,
  ENDPOINT_TYPE_DEFAULT_MAPPING,
  SERVICE_ROLE_OPTIONS,
  SERVICE_TYPE_PROTECTED_FIELD_KEYS,
  SERVICE_TYPE_DEFAULT_FIELDS,
  SERVICE_TYPE_DEFAULT_MAPPING,
} from "../typeRoles";

function stringField(label: string, required = false): FieldDefinition {
  return { type: "string", label, required, ui: "input", default: null, changeable: true, show_in_list: true };
}

function renderEndpointCreate(supportsListFields = false) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(
    <TypeFormDialog
      isOpen
      onClose={() => {}}
      onSubmit={onSubmit}
      singularLabel="Endpoint Type"
      defaultFields={ENDPOINT_TYPE_DEFAULT_FIELDS}
      defaultMapping={ENDPOINT_TYPE_DEFAULT_MAPPING}
      roleOptions={ENDPOINT_ROLE_OPTIONS}
      supportsListVisibility
      supportsListFields={supportsListFields}
    />
  );
  return onSubmit;
}

describe("TypeFormDialog roles", () => {
  it("focuses the label input when opened", () => {
    renderEndpointCreate();
    expect(screen.getByPlaceholderText("Human readable name")).toHaveFocus();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("keeps inherited fields and explains why their removal is disabled", async () => {
    const onSubmit = vi.fn();
    render(<TypeFormDialog isOpen onClose={() => {}} onSubmit={onSubmit} singularLabel="Device Type"
      initial={{ type_id: "custom", label: "Custom", description: null, fields: { geoLocation: stringField("Geo Location") } }}
      inheritedFieldKeys={["geoLocation"]} />);
    const remove = screen.getByRole("button", { name: "Remove field" });
    expect(remove).toHaveAttribute("aria-disabled", "true");
    act(() => remove.focus());
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Inherited from Default");
    await userEvent.click(remove);
    expect(screen.getByDisplayValue("geoLocation")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("confirms removing a Default field before saving", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<TypeFormDialog isOpen onClose={() => {}} onSubmit={onSubmit} singularLabel="Device Type"
      initial={{ type_id: "default", label: "Default", description: null, fields: { city: stringField("City") } }}
      confirmDefaultFieldRemoval />);
    await userEvent.click(screen.getByRole("button", { name: "Remove field" }));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    let confirmation = screen.getByRole("alertdialog");
    expect(confirmation).toHaveTextContent("City");
    expect(confirmation).toHaveTextContent("affects all device types");
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.click(within(confirmation).getByRole("button", { name: "Cancel" }));
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    confirmation = screen.getByRole("alertdialog");
    await userEvent.click(within(confirmation).getByRole("button", { name: "Remove and save" }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ fields: { city: null } }));
  });

  it.each([
    ["Device Type", "city", DEVICE_TYPE_PROTECTED_FIELD_KEYS],
    ["Endpoint Type", "ip", ENDPOINT_TYPE_PROTECTED_FIELD_KEYS],
    ["Service Type", "port", SERVICE_TYPE_PROTECTED_FIELD_KEYS],
  ])("hides removal for protected %s fields but keeps custom fields removable", (singularLabel: string, protectedKey: string, protectedKeys: string[]) => {
    render(
      <TypeFormDialog
        isOpen
        onClose={() => {}}
        onSubmit={vi.fn()}
        singularLabel={singularLabel}
        initial={{
          type_id: "type",
          label: "Type",
          description: null,
          fields: { [protectedKey]: stringField(protectedKey), custom: stringField("Custom") },
        }}
        protectedFieldKeys={protectedKeys}
      />,
    );

    const [protectedKeyInput, customKeyInput] = screen.getAllByPlaceholderText("field_key");
    expect(protectedKeyInput).toHaveValue(protectedKey);
    expect(protectedKeyInput).toHaveAttribute("readonly");
    expect(customKeyInput).toHaveValue("custom");
    expect(customKeyInput).not.toHaveAttribute("readonly");
    expect(screen.getAllByRole("button", { name: "Remove field" })).toHaveLength(1);
  });

  it("also confirms renaming a Default field", async () => {
    const onSubmit = vi.fn();
    render(<TypeFormDialog isOpen onClose={() => {}} onSubmit={onSubmit} singularLabel="Device Type"
      initial={{ type_id: "default", label: "Default", description: null, fields: { city: stringField("City") } }}
      confirmDefaultFieldRemoval />);
    const key = screen.getByDisplayValue("city");
    await userEvent.clear(key);
    await userEvent.type(key, "town");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("City");
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it("pre-fills ip and name with their roles on create", () => {
    renderEndpointCreate();
    expect(screen.getByLabelText("Role of field ip")).toHaveValue("ip");
    expect(screen.getByLabelText("Role of field name")).toHaveValue("name");
  });

  it("sends the pre-filled fields as optional and their roles as mapping", async () => {
    const onSubmit = renderEndpointCreate();
    await userEvent.type(screen.getByPlaceholderText("Human readable name"), "PLC");
    await userEvent.click(screen.getByRole("button", { name: "Add endpoint type" }));
    const result = onSubmit.mock.calls[0][0];
    expect(result.mapping).toEqual({ ip: "ip", name: "name" });
    expect(result.fields.ip).toMatchObject({ type: "string", required: false });
    expect(result.fields.name).toMatchObject({ type: "string", required: false });
  });

  it("drops a removed pre-filled field from fields and mapping", async () => {
    const onSubmit = renderEndpointCreate();
    await userEvent.type(screen.getByPlaceholderText("Human readable name"), "PLC");
    await userEvent.click(screen.getAllByRole("button", { name: "Remove field" })[0]);
    await userEvent.click(screen.getByRole("button", { name: "Add endpoint type" }));
    const result = onSubmit.mock.calls[0][0];
    expect(result.fields).not.toHaveProperty("ip");
    expect(result.mapping).toEqual({ name: "name" });
  });

  it("pre-fills a service type with an optional 0-65535 port field and the port role", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <TypeFormDialog
        isOpen
        onClose={() => {}}
        onSubmit={onSubmit}
        singularLabel="Service Type"
        defaultFields={SERVICE_TYPE_DEFAULT_FIELDS}
        defaultMapping={SERVICE_TYPE_DEFAULT_MAPPING}
        roleOptions={SERVICE_ROLE_OPTIONS}
      />
    );
    await userEvent.type(screen.getByPlaceholderText("Human readable name"), "Modbus");
    await userEvent.click(screen.getByRole("button", { name: "Add service type" }));
    const result = onSubmit.mock.calls[0][0];
    expect(result.fields.port).toMatchObject({ type: "integer", required: false, validation: { minimum: 0, maximum: 65535 } });
    expect(result.mapping).toEqual({ port: "port" });
  });

  it("edits a legacy type: shows its stored roles and sends them back", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const legacy: TypeRecord = {
      type_id: "t1",
      label: "Legacy",
      description: null,
      fields: { ip: stringField("IP Address", true), name: stringField("Name", true) },
      mapping: { ip: "ip" },
    };
    render(
      <TypeFormDialog isOpen onClose={() => {}} onSubmit={onSubmit} initial={legacy} singularLabel="Endpoint Type" roleOptions={ENDPOINT_ROLE_OPTIONS} />
    );
    expect(screen.getByLabelText("Role of field ip")).toHaveValue("ip");
    expect(screen.getByLabelText("Role of field name")).toHaveValue("");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onSubmit.mock.calls[0][0].mapping).toEqual({ ip: "ip" });
  });

  it("sends a role chosen while editing", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const record: TypeRecord = { type_id: "t1", label: "T", description: null, fields: { title: stringField("Title") }, mapping: {} };
    render(<TypeFormDialog isOpen onClose={() => {}} onSubmit={onSubmit} initial={record} singularLabel="Endpoint Type" roleOptions={ENDPOINT_ROLE_OPTIONS} />);
    await userEvent.selectOptions(screen.getByLabelText("Role of field title"), "name");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onSubmit.mock.calls[0][0].mapping).toEqual({ title: "name" });
  });

  it("has no role selector and no mapping without roleOptions", async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<TypeFormDialog isOpen onClose={() => {}} onSubmit={onSubmit} singularLabel="Device Type" defaultFields={{ serial: stringField("Serial") }} />);
    expect(screen.queryByLabelText("Role of field serial")).not.toBeInTheDocument();
    await userEvent.type(screen.getByPlaceholderText("Human readable name"), "Gateway");
    await userEvent.click(screen.getByRole("button", { name: "Add device type" }));
    expect(onSubmit.mock.calls[0][0].mapping).toBeNull();
  });
});

describe("TypeFormDialog list fields", () => {
  it.each<{ key: string; scalarType: FieldDefinition["type"]; supportsListFields: boolean; mapping: Record<string, string>; error: RegExp }>([
    { key: "", scalarType: "string" as const, supportsListFields: true, mapping: {}, error: /without a key/ },
    { key: "nested", scalarType: "list" as const, supportsListFields: true, mapping: {}, error: /must be scalar/ },
    { key: "serial", scalarType: "string" as const, supportsListFields: false, mapping: {}, error: /only on endpoint types/ },
    { key: "serial", scalarType: "string" as const, supportsListFields: true, mapping: { equipment: "ip" }, error: /cannot have a role/ },
  ])("rejects unsupported list definitions before submission: $error", async ({ key, scalarType, supportsListFields, mapping, error }) => {
    const onSubmit = vi.fn();
    const list: FieldDefinition = {
      ...stringField("Equipment"), type: "list", ui: null,
      item_fields: { [key]: { ...stringField("Serial"), type: scalarType } },
    };
    render(<TypeFormDialog isOpen onClose={() => {}} onSubmit={onSubmit} singularLabel="Endpoint Type"
      initial={{ type_id: "t", label: "Machine", description: null, fields: { equipment: list }, mapping }}
      supportsListFields={supportsListFields} />);
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(error)).toBeInTheDocument();
  });

  it("only offers list fields when explicitly enabled", async () => {
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.setPointerCapture ??= () => {};
    Element.prototype.releasePointerCapture ??= () => {};
    Element.prototype.scrollIntoView ??= () => {};
    renderEndpointCreate();

    await userEvent.click(screen.getAllByRole("combobox")[0]);

    expect(screen.queryByRole("option", { name: "List of objects" })).not.toBeInTheDocument();
  });

  it("creates a list definition with scalar item fields", async () => {
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.setPointerCapture ??= () => {};
    Element.prototype.releasePointerCapture ??= () => {};
    Element.prototype.scrollIntoView ??= () => {};
    const onSubmit = renderEndpointCreate(true);

    await userEvent.click(screen.getAllByRole("combobox")[0]);
    await userEvent.click(await screen.findByRole("option", { name: "List of objects" }));
    await userEvent.type(screen.getByPlaceholderText("Human readable name"), "Controller");
    await userEvent.click(screen.getByRole("button", { name: "Add endpoint type" }));

    expect(onSubmit.mock.calls[0][0].fields.ip).toMatchObject({
      type: "list",
      item_fields: { item: { type: "string", label: "Item" } },
    });
    expect(onSubmit.mock.calls[0][0].fields.ip).not.toHaveProperty("item_order");
  });
});
