import { lookup } from "node:dns/promises";
import { request } from "node:https";
import type { LookupFunction } from "node:net";
import { createGunzip } from "node:zlib";
import ipaddr from "ipaddr.js";

// Fetches links that people paste in. Left open, that would let someone make the
// server read things only it can reach, such as a cloud provider's internal address
// (an attack called SSRF). So: https only, public addresses only, checked on every hop.

const MAX_REDIRECTS = 3;
const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

/** The message is safe to show. It never includes the link, which is a secret. */
export class LinkError extends Error {}

export function isPublicAddress(address: string) {
  try {
    // process() unwraps IPv4 hidden inside IPv6. "unicast" leaves out private,
    // loopback, link-local, shared and reserved ranges.
    return ipaddr.process(address).range() === "unicast";
  } catch {
    return false;
  }
}

export function checkLink(input: string) {
  let url: URL;
  try {
    url = new URL(input.trim().replace(/^webcals?:\/\//i, "https://"));
  } catch {
    throw new LinkError("That doesn't look like a link. Copy the whole address, starting with https:// or webcal://.");
  }
  if (url.protocol !== "https:") throw new LinkError("Seto only opens secure links that start with https:// or webcal://.");
  if (url.port || url.username || url.password) throw new LinkError("Seto can't open that kind of link.");
  url.hash = "";
  return url;
}

/** Tests swap these to reach a local server. The app always uses the defaults. */
export type FetchOptions = {
  resolve?: (host: string) => Promise<string[]>;
  isAllowed?: (address: string) => boolean;
  port?: number;
  ca?: string;
  timeoutMs?: number;
  maxBytes?: number;
};

const resolveAll = async (host: string) => (await lookup(host, { all: true })).map((a) => a.address);

export async function safeFetch(link: string, options: FetchOptions = {}) {
  const signal = AbortSignal.timeout(options.timeoutMs ?? TIMEOUT_MS); // covers every hop together
  const timedOut = new Promise<never>((_, reject) =>
    signal.addEventListener("abort", () => reject(new LinkError("That calendar took too long to answer."))),
  );
  timedOut.catch(() => {});
  return Promise.race([follow(checkLink(link), options, signal), timedOut]);
}

async function follow(url: URL, options: FetchOptions, signal: AbortSignal) {
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const result = await get(url, options, signal);
    if ("body" in result) return result.body;
    let next: string;
    try {
      next = new URL(result.redirect, url).href;
    } catch {
      throw new LinkError("That link sends Seto somewhere it can't open.");
    }
    url = checkLink(next);
  }
  throw new LinkError("That link redirects too many times.");
}

async function get(url: URL, options: FetchOptions, signal: AbortSignal): Promise<{ body: string } | { redirect: string }> {
  const { resolve = resolveAll, isAllowed = isPublicAddress, maxBytes = MAX_BYTES } = options;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  let addresses: string[];
  try {
    addresses = ipaddr.isValid(host) ? [host] : await resolve(host);
  } catch {
    throw new LinkError("Seto can't find that address. Check the link.");
  }
  if (!addresses.length || !addresses.every(isAllowed)) throw new LinkError("Seto can't open links to private addresses.");

  // Connect to the address just checked. Looking the name up again would let a
  // hostile site answer with a safe address for the check and a private one here.
  const address = addresses.find((a) => ipaddr.IPv4.isValid(a)) ?? addresses[0];
  const family = ipaddr.IPv4.isValid(address) ? 4 : 6;
  const pinned: LookupFunction = (_host, opts, callback) =>
    opts.all ? callback(null, [{ address, family }]) : callback(null, address, family);

  return new Promise((resolvePromise, reject) => {
    const failed = () => reject(new LinkError("Seto couldn't open that calendar. Try again later."));
    const req = request(
      url,
      {
        lookup: pinned,
        port: options.port ?? 443,
        ca: options.ca,
        signal,
        agent: false,
        headers: { Accept: "text/calendar, */*;q=0.1", "Accept-Encoding": "gzip", "User-Agent": "Seto calendar" },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
          res.destroy();
          return resolvePromise({ redirect: res.headers.location });
        }
        if (status !== 200) {
          res.destroy();
          return reject(
            new LinkError(
              [401, 403, 404, 410].includes(status)
                ? "That calendar isn't available. The link may have been reset or made private."
                : "The calendar's website had a problem. Try again later.",
            ),
          );
        }
        const encoding = res.headers["content-encoding"];
        if (encoding && encoding !== "gzip" && encoding !== "identity") {
          res.destroy();
          return failed();
        }
        // Counted after unzipping, because a tiny file can unzip into gigabytes.
        const stream = encoding === "gzip" ? res.pipe(createGunzip()) : res;
        const chunks: Buffer[] = [];
        let size = 0;
        stream.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) {
            res.destroy();
            stream.destroy();
            return reject(new LinkError("That calendar is too big for Seto."));
          }
          chunks.push(chunk);
        });
        stream.on("end", () => resolvePromise({ body: Buffer.concat(chunks).toString("utf8") }));
        stream.on("error", failed);
        res.on("error", failed);
      },
    );
    req.on("error", failed);
    req.end();
  });
}

/** Fetches and checks it's a calendar, not a sign-in page. */
export async function fetchCalendar(link: string, options?: FetchOptions) {
  const body = await safeFetch(link, options);
  if (!/^\uFEFF?\s*BEGIN:VCALENDAR/i.test(body)) {
    throw new LinkError("That link isn't a calendar. Look for the secret or public iCal address, which often ends in .ics.");
  }
  return body.trimStart();
}
