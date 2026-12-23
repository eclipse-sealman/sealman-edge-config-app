import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PanelHost from "../PanelHost";
import { resetExtensionPanelCache } from "../lazyPanel";
import { resetAssetSessionForTests, setAssetIdentity } from "../assetSession";
import type { Contribution } from "../useExtensionUi";

const mocks = vi.hoisted(() => ({ getAccessToken: vi.fn(), loadRemote: vi.fn(), registerRemotes: vi.fn() }));
vi.mock("@/auth", () => ({ getAccessToken: mocks.getAccessToken }));
vi.mock("@module-federation/runtime", () => ({
  createInstance: () => ({ registerRemotes: mocks.registerRemotes, loadRemote: mocks.loadRemote }),
}));

const contribution: Contribution = {
  extension: "webftp",
  remoteName: "webftp",
  entry: "/ext-ui/webftp/remoteEntry.js",
  module: "./WebFTP",
  label: "WebFTP",
  target: "service",
  placement: "browse",
};

describe("PanelHost asset session failure", () => {
  beforeEach(() => {
    resetAssetSessionForTests();
    resetExtensionPanelCache();
    setAssetIdentity("issuer|user");
    mocks.getAccessToken.mockReset().mockResolvedValue("token");
    mocks.loadRemote.mockReset().mockResolvedValue({ default: () => <div>WebFTP panel</div> });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    resetAssetSessionForTests();
    resetExtensionPanelCache();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("reports a 404 once and retries only after user action", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValue(new Response(JSON.stringify({
        server_time: "2026-01-01T00:00:00Z",
        expires_at: "2026-01-01T00:10:00Z",
      }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<PanelHost contribution={contribution} contextKey="{}" errorFallback={<div>unavailable</div>} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("HTTP 404");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(mocks.loadRemote).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("WebFTP panel")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(mocks.loadRemote).toHaveBeenCalledTimes(1);
  });

  it("retries a failed load when the device context changes", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValue(new Response(JSON.stringify({
        server_time: "2026-01-01T00:00:00Z",
        expires_at: "2026-01-01T00:10:00Z",
      }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { rerender } = render(<PanelHost contribution={contribution} contextKey={'{"deviceId":"one"}'} errorFallback={null} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("HTTP 404");
    rerender(<PanelHost contribution={contribution} contextKey={'{"deviceId":"two"}'} errorFallback={null} />);
    expect(await screen.findByText("WebFTP panel")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
