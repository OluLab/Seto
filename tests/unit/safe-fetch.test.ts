import { createServer, type Server } from "node:https";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import { generate } from "selfsigned";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkLink, fetchCalendar, isPublicAddress, LinkError, safeFetch, type FetchOptions } from "@/lib/safe-fetch";

const CALENDAR = "BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n";
let server: Server;
let options: FetchOptions;
let hits: string[] = [];

beforeAll(async () => {
  const cert = await generate([{ name: "commonName", value: "cal.test" }], {
    extensions: [{ name: "subjectAltName", altNames: [{ type: 2, value: "cal.test" }, { type: 2, value: "evil.test" }] }],
  });
  server = createServer({ key: cert.private, cert: cert.cert }, (req, res) => {
    hits.push(`${req.headers.host}${req.url}`);
    const go = (location: string) => res.writeHead(302, { location }).end();
    switch (req.url) {
      case "/ok.ics": return res.end(CALENDAR);
      case "/zip.ics": return res.writeHead(200, { "content-encoding": "gzip" }).end(gzipSync(CALENDAR));
      case "/bomb.ics": return res.writeHead(200, { "content-encoding": "gzip" }).end(gzipSync(Buffer.alloc(20_000_000)));
      case "/big.ics": return res.end(Buffer.alloc(6_000_000, "a"));
      case "/page": return res.end("<html>Sign in</html>");
      case "/moved": return go("/ok.ics");
      case "/loop": return go("/loop");
      case "/to-private": return go("https://evil.test/ok.ics");
      case "/to-metadata": return go("https://169.254.169.254/latest/meta-data");
      case "/to-http": return go("http://cal.test/ok.ics");
      case "/slow": return void setTimeout(() => res.end(CALENDAR), 2000).unref();
      default: return res.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  options = {
    ca: cert.cert,
    port: (server.address() as AddressInfo).port,
    // cal.test plays a public site. evil.test resolves to a private address.
    resolve: async (host) => (host === "cal.test" ? ["127.0.0.1"] : ["10.0.0.5"]),
    isAllowed: (address) => address === "127.0.0.1" || isPublicAddress(address),
    timeoutMs: 800,
  };
});
afterAll(() => void server.close());

const open = (path: string, extra?: FetchOptions) => fetchCalendar(`https://cal.test${path}`, { ...options, ...extra });

describe("which addresses are allowed", () => {
  it("blocks everything that isn't public", () => {
    for (const address of [
      "127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255",
      "::1", "::", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "64:ff9b::7f00:1", "2002:7f00:1::", "nonsense",
    ]) expect(isPublicAddress(address), address).toBe(false);
    for (const address of ["142.250.187.206", "2a00:1450:4009:823::200e"]) expect(isPublicAddress(address), address).toBe(true);
  });
  it("only takes plain https links", () => {
    expect(checkLink(" webcal://cal.test/a.ics ").href).toBe("https://cal.test/a.ics");
    for (const link of ["http://cal.test", "file:///etc/passwd", "https://cal.test:8443/", "https://me:pw@cal.test/", "hello"]) {
      expect(() => checkLink(link), link).toThrow(LinkError);
    }
  });
  it("blocks private addresses however they're written", async () => {
    for (const host of ["127.0.0.1", "2130706433", "0x7f.1", "[::1]", "[::ffff:7f00:1]", "169.254.169.254", "localhost"]) {
      await expect(safeFetch(`https://${host}/`), host).rejects.toThrow("private");
    }
  });
  it("blocks a name if any of its addresses is private", async () => {
    await expect(open("/ok.ics", { resolve: async () => ["142.250.187.206", "10.0.0.5"] })).rejects.toThrow("private");
  });
});

describe("fetching", () => {
  it("opens, unzips and follows redirects", async () => {
    for (const path of ["/ok.ics", "/zip.ics", "/moved"]) expect(await open(path)).toBe(CALENDAR);
  });
  it("checks every redirect", async () => {
    hits = [];
    await expect(open("/to-private")).rejects.toThrow("private");
    await expect(open("/to-metadata")).rejects.toThrow("private");
    await expect(open("/to-http")).rejects.toThrow("https");
    await expect(open("/loop")).rejects.toThrow("too many");
    expect(hits.every((hit) => hit.startsWith("cal.test"))).toBe(true);
  });
  it("gives up on big, unzipping-to-huge and slow files", async () => {
    await expect(open("/big.ics")).rejects.toThrow("too big");
    await expect(open("/bomb.ics")).rejects.toThrow("too big");
    await expect(open("/slow")).rejects.toThrow("too long");
  });
  it("explains itself without repeating the secret link", async () => {
    await expect(open("/page")).rejects.toThrow("isn't a calendar");
    const error = await open("/secret-token").catch((e: Error) => e);
    expect((error as Error).message).toContain("isn't available");
    expect((error as Error).message).not.toContain("secret-token");
  });
});
