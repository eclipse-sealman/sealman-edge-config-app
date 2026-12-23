import { createServer as createHttpServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createServer as createViteServer, type ConfigEnv, type ViteDevServer } from "vite";
import { afterEach, describe, expect, it, vi } from "vitest";
import viteConfig from "../../../../../vite.config";

const configEnv: ConfigEnv = { command: "serve", mode: "test", isSsrBuild: false, isPreview: false };
let upstream: Server | undefined;
let vite: ViteDevServer | undefined;

afterEach(async () => {
  await vite?.close();
  await new Promise<void>((resolve, reject) => {
    if (!upstream?.listening) return resolve();
    upstream.close((error) => error ? reject(error) : resolve());
  });
  vite = undefined;
  upstream = undefined;
  vi.unstubAllEnvs();
});

describe("Vite extension asset proxy", () => {
  it("proxies session and asset requests unchanged while preserving origin and secure cookie", async () => {
    const seen: Array<{ url?: string; method?: string; origin?: string; site?: string; cookie?: string }> = [];
    upstream = createHttpServer((req, res) => {
      seen.push({
        url: req.url, method: req.method, origin: req.headers.origin,
        site: req.headers["sec-fetch-site"], cookie: req.headers.cookie,
      });
      if (req.method === "POST") {
        res.setHeader("Set-Cookie", "asset=secret; Path=/ext-ui/; HttpOnly; Secure; SameSite=Lax");
      }
      res.end("from API");
    });
    await new Promise<void>((resolve) => upstream!.listen(0, "127.0.0.1", resolve));
    const port = (upstream.address() as AddressInfo).port;
    vi.stubEnv("EXTENSION_ASSET_PROXY_TARGET", `http://127.0.0.1:${port}`);
    const config = await viteConfig(configEnv);
    vite = await createViteServer({
      configFile: false,
      server: { ...config.server, host: "127.0.0.1", port: 0, hmr: false },
      logLevel: "silent",
    });
    await vite.listen();
    const appPort = (vite.httpServer!.address() as AddressInfo).port;
    const app = `http://127.0.0.1:${appPort}`;
    const headers = { origin: "http://localhost:3000", "sec-fetch-site": "same-origin" };
    const session = await fetch(`${app}/ext-ui/_session`, { method: "POST", headers });
    expect(await session.text()).toBe("from API");
    expect(session.headers.get("set-cookie")).toBe("asset=secret; Path=/ext-ui/; HttpOnly; Secure; SameSite=Lax");
    const asset = await fetch(`${app}/ext-ui/webftp/remoteEntry.js`, {
      headers: { ...headers, cookie: "asset=secret" },
    });
    expect(await asset.text()).toBe("from API");
    await fetch(`${app}/ext-ui/_session`, { method: "DELETE", headers });
    expect(seen).toEqual([
      { url: "/ext-ui/_session", method: "POST", origin: headers.origin, site: "same-origin", cookie: undefined },
      { url: "/ext-ui/webftp/remoteEntry.js", method: "GET", origin: headers.origin, site: "same-origin", cookie: "asset=secret" },
      { url: "/ext-ui/_session", method: "DELETE", origin: headers.origin, site: "same-origin", cookie: undefined },
    ]);
  });

  it("is opt-in and rejects non-loopback or credential-bearing targets", async () => {
    vi.stubEnv("EXTENSION_ASSET_PROXY_TARGET", "");
    expect((await viteConfig(configEnv)).server?.proxy).toBeUndefined();
    for (const target of ["http://example.com:5000", "http://user:pass@localhost:5000", "http://localhost:5000/api"]) {
      vi.stubEnv("EXTENSION_ASSET_PROXY_TARGET", target);
      await expect(async () => viteConfig(configEnv)).rejects.toThrow("EXTENSION_ASSET_PROXY_TARGET");
    }
  });
});
