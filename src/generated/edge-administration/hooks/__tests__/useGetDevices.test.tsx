import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { edgeApi } from "../../api";
import useGetDevices from "../useGetDevices/useGetDevices";

const mocks = vi.hoisted(() => ({ queryFn: vi.fn(), queryOptions: vi.fn() }));
vi.mock("../../api", () => ({
  edgeApi: { queryOptions: mocks.queryOptions.mockReturnValue({ queryFn: mocks.queryFn }) },
}));

describe("useGetDevices", () => {
  it("fetches devices and enriches their country data", async () => {
    mocks.queryFn.mockResolvedValueOnce([
      { deviceId: "device-1", deviceMetadata: { countryCode: { value: "DEU" } } },
    ]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result, unmount } = renderHook(() => useGetDevices(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(edgeApi.queryOptions).toHaveBeenCalledWith("get", "/devices");
    expect(mocks.queryFn).toHaveBeenCalledWith(expect.objectContaining({
      queryKey: ["get", "/devices", "withCountryData"],
      signal: expect.any(AbortSignal),
    }));
    expect(result.current.data).toEqual([
      expect.objectContaining({ deviceId: "device-1", countryCodeAlpha2: "de", countryName: "Germany" }),
    ]);

    unmount();
    client.clear();
  });
});
