import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MappedEndpoint, MappedPort } from "@/generated/edge-administration/hooks/network/usePostNetworkOverview";
import { resetExtensionPanelCache } from "@/features/Extensions/outlets/lazyPanel";
import type { PanelProps, ServiceBrowseContext } from "@/features/Extensions/outlets/sdk";
import { ShowConnectionStateContext } from "../connectionStateContext";
import type { BrowseTarget } from "../endpointLogic";
import { EndpointDialogs, PortActions } from "../endpointShared";

const mocks = vi.hoisted(() => ({ ui: vi.fn(), load: vi.fn(), onChanged: vi.fn(), refetch: vi.fn(), metadata: { isLoading: false, isError: false, error: null as Error | null } }));
vi.mock("@/generated/edge-administration/api", () => ({
  edgeApi: {
    useQuery: (method: string, path: string, _init: unknown, options: Record<string, unknown>) =>
      useQuery({ queryKey: [method, path], queryFn: mocks.ui, ...options }),
  },
}));
vi.mock("@/features/Extensions/outlets/federation", () => ({ loadExtensionPanel: mocks.load }));
vi.mock("@/features/Extensions/outlets/useOutletUser", () => ({ useOutletUser: () => ({ id: "user-1", name: "User" }) }));
vi.mock("@/auth", () => ({ getAccessToken: vi.fn() }));
vi.mock("@/generated/edge-administration/hooks/device_metadata/useGetDeviceMetadata", () => ({
  default: () => ({ ...mocks.metadata, data: { typeId: "gateway" }, refetch: mocks.refetch }),
}));
vi.mock("@/features/authorization/permissions/use-permissions", () => ({
  usePermissions: () => ({ hasPermission: true, isLoading: false }),
}));
vi.mock("../AssignEndpointDialog", () => ({ default: () => null }));
vi.mock("../AssignServiceDialog", () => ({ default: () => null }));
vi.mock("../BrowseDialog", () => ({ default: ({ ip, port }: { ip: string; port: number }) => <p>OPC browser {ip}:{port}</p> }));

const endpoint: MappedEndpoint = {
  endpoint_id: "endpoint-1", type_id: "plc", ip: "10.0.0.1", status: "online", source: "configured", ports: [],
};
const ftp: MappedPort = {
  service_id: "service-1", type_id: "custom-ftp-type", browser_kind: "ftp",
  port: 21, status: "online", source: "configured",
};
const entry = {
  name: "webftp", contractVersion: 1, entry: "/ext-ui/webftp/remoteEntry.js", remoteName: "webftp",
  contributions: [{
    target: "service", placement: "browse", module: "./ServiceBrowser", label: "WebFTP",
    when: { browserKind: ["ftp"], serviceTypeId: ["custom-ftp-type"] },
  }],
};

function Harness({ currentEndpoint = endpoint, port = ftp }: { currentEndpoint?: MappedEndpoint; port?: MappedPort }) {
  const [browsing, setBrowsing] = useState<BrowseTarget | null>(null);
  return (
    <>
      <PortActions endpoint={currentEndpoint} port={port} deviceId="device-1" isConfigured onAssignPort={() => {}} onBrowse={setBrowsing} />
      <EndpointDialogs endpoint={currentEndpoint} deviceId="device-1" onCreated={mocks.onChanged}
        assignEndpointOpen={false} setAssignEndpointOpen={() => {}} assignPort={null} setAssignPort={() => {}}
        browsing={browsing} setBrowsing={setBrowsing} />
    </>
  );
}

function setup(currentEndpoint = endpoint, port = ftp, showConnection = true) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ShowConnectionStateContext.Provider value={showConnection}>
        <Harness currentEndpoint={currentEndpoint} port={port} />
      </ShowConnectionStateContext.Provider>
    </QueryClientProvider>,
  );
}

describe("FTP service Browse", () => {
  beforeEach(() => {
    resetExtensionPanelCache();
    mocks.ui.mockReset().mockResolvedValue([entry]);
    mocks.load.mockReset();
    mocks.onChanged.mockReset();
    mocks.refetch.mockReset();
    Object.assign(mocks.metadata, { isLoading: false, isError: false, error: null });
  });

  it("opens the matching extension with the selected service and device context", async () => {
    const received = vi.fn();
    mocks.load.mockResolvedValue((props: PanelProps<ServiceBrowseContext>) => {
      received(props.context);
      return <button onClick={props.onDataChanged}>FTP browser</button>;
    });
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Browse" }));
    fireEvent.click(await screen.findByRole("button", { name: "FTP browser" }));
    expect(received).toHaveBeenCalledWith({
      user: { id: "user-1", name: "User" }, deviceId: "device-1", deviceTypeId: "gateway", canEdit: true,
      endpointId: "endpoint-1", endpointTypeId: "plc", serviceId: "service-1",
      serviceTypeId: "custom-ftp-type", browserKind: "ftp", ip: "10.0.0.1", port: 21,
    });
    expect(mocks.onChanged).toHaveBeenCalledOnce();
  });

  it("uses the selected service type for contribution filtering", async () => {
    setup(endpoint, { ...ftp, type_id: "another-type", service_id: "service-2", port: 2121 });
    fireEvent.click(screen.getByRole("button", { name: "Browse" }));
    expect(await screen.findByText(/compatible extension is installed and enabled for this service/)).toBeInTheDocument();
    expect(mocks.load).not.toHaveBeenCalled();
  });

  it.each([
    ["no browser kind", endpoint, { ...ftp, browser_kind: null }],
    ["unassigned service", endpoint, { ...ftp, source: "default" as const, service_id: null }],
    ["missing service type", endpoint, { ...ftp, type_id: null }],
    ["missing endpoint ID", { ...endpoint, endpoint_id: null }, ftp],
    ["missing IP", { ...endpoint, ip: null }, ftp],
    ["missing port", endpoint, { ...ftp, port: null }],
  ])("does not offer FTP Browse with %s", (_label, currentEndpoint, port) => {
    setup(currentEndpoint, port);
    expect(screen.queryByRole("button", { name: "Browse" })).not.toBeInTheDocument();
  });

  it("follows scan availability like OPC UA", () => {
    setup(endpoint, { ...ftp, status: "offline" });
    expect(screen.getByRole("button", { name: "Browse" })).toBeDisabled();
  });

  it("allows Browse for a service that was online at its last custom scan", () => {
    const observed = { ...ftp, lastObservedAt: 1234 };
    setup(endpoint, observed);
    expect(screen.getByRole("button", { name: "Browse" })).toBeEnabled();
  });

  it("allows Browse without scan state", () => {
    setup(endpoint, { ...ftp, status: "offline" }, false);
    expect(screen.getByRole("button", { name: "Browse" })).toBeEnabled();
  });

  it("preserves the built-in OPC UA browser", () => {
    setup(endpoint, { ...ftp, browser_kind: "opcua", port: 4840 });
    fireEvent.click(screen.getByRole("button", { name: "Browse" }));
    expect(screen.getByText("OPC browser 10.0.0.1:4840")).toBeInTheDocument();
  });

  it("reports device metadata errors without loading an extension", () => {
    Object.assign(mocks.metadata, { isError: true, error: new Error("metadata failed") });
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Browse" }));
    expect(screen.getByText("metadata failed")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mocks.refetch).toHaveBeenCalledOnce();
    expect(mocks.load).not.toHaveBeenCalled();
  });
});
