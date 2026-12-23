export type PanelProps<Context> = {
  context: Context;
  api(path: string, init?: RequestInit): Promise<Response>; // host adds base URL + bearer token; API origin only
  notify(message: string, severity?: "info" | "success" | "warning" | "error"): void;
  onDataChanged(): void; // tell the host page to refetch what it shows
};

export type BaseContext = { user: { id: string; name: string } };
// typeKind: only on global/section, the open tab of Settings → Platform Types
export type GlobalContext = BaseContext & { typeKind?: "device" | "endpoint" | "service" };
export type DeviceContext = BaseContext & { deviceId: string; deviceTypeId: string; canEdit: boolean };
export type EndpointContext = DeviceContext & { endpointId: string; endpointTypeId: string };
export type ServiceBrowseContext = EndpointContext & {
  serviceId: string;
  serviceTypeId: string;
  browserKind: string;
  ip: string;
  port: number;
};
export type ModuleContext = DeviceContext & { moduleId: string; moduleType: string; moduleVersion: string };
export type FieldRowProps = PanelProps<EndpointContext> & {
  fieldKey: string;
  item: Record<string, unknown>; // current row values, unsaved ones included
  updateItem(patch: Record<string, unknown>): void; // merges into this row in the form state; the user saves with the page's Save button
};
// tab and page panels also get: subPath (the URL part after the contribution's path)
export type RoutedContext<C> = C & { subPath: string };
