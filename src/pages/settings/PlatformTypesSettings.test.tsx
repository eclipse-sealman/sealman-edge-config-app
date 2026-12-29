import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import PlatformTypesSettings from "./PlatformTypesSettings";

vi.mock("@/generated/edge-administration/api", () => ({
  edgeApi: {
    useQuery: () => ({ data: [], isLoading: false, refetch: vi.fn() }),
    useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  },
}));
vi.mock("@/features/authorization/permissions/use-permissions", () => ({
  usePermissions: () => ({ hasPermission: true, isLoading: false }),
}));
vi.mock("@/features/PlatformFunctions/platformFunctionsApi", () => ({ useNetworkScanEnabled: () => true }));
vi.mock("@/features/Extensions/outlets/useOutletUser", () => ({ useOutletUser: () => null }));
vi.mock("@/features/Extensions/outlets/ExtensionOutlet", () => ({
  default: ({ context }: { context: { typeKind?: string } }) => <span data-testid="outlet-type-kind">{context.typeKind}</span>,
}));
vi.mock("@/features/PlatformTypes/TypesManager", () => ({
  default: ({ title }: { title: string }) => <h2>{title}</h2>,
}));

describe("asset type settings", () => {
  it("orders the tabs by device, endpoint, and service and shows Network Scan under services", async () => {
    render(<PlatformTypesSettings />);
    const tablist = screen.getByRole("tablist");
    expect(tablist.parentElement?.firstElementChild).toBe(tablist);
    const tabs = within(tablist).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Device Types", "Endpoint Types", "Service Types"]);
    expect(tabs[0]).toHaveClass("text-sm", "font-medium", "text-primary");
    expect(tabs[1]).toHaveClass("text-sm", "font-medium", "text-foreground");
    await userEvent.click(tabs[1]);
    expect(screen.getByRole("heading", { name: "Endpoint Types" })).toBeInTheDocument();
    await userEvent.click(tabs[2]);
    expect(screen.getByRole("heading", { name: "Service Types" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Network Scan" })).toBeInTheDocument();
  });

  it("tells extension cards which tab is open", async () => {
    render(<PlatformTypesSettings />);
    expect(screen.getByTestId("outlet-type-kind")).toHaveTextContent("device");
    await userEvent.click(screen.getByRole("tab", { name: "Service Types" }));
    expect(screen.getByTestId("outlet-type-kind")).toHaveTextContent("service");
  });
});
