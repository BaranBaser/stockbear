import assert from "node:assert/strict";
import test from "node:test";
import { checkAndroidOrigin } from "./check-android-origin.mjs";

const input = {
  origin: "https://stockbear.example",
  packageName: "example.stockbear.test",
  fingerprint: Array(32).fill("A0").join(":"),
};
const manifest = { id: "/", scope: "/", start_url: "/", display: "standalone" };
const links = [{
  relation: ["delegate_permission/common.handle_all_urls"],
  target: { namespace: "android_app", package_name: input.packageName, sha256_cert_fingerprints: [input.fingerprint] },
}];

function fixture(overrides = {}) {
  return async (url, options) => {
    assert.equal(url.origin, input.origin);
    assert.equal(options.redirect, "manual");
    if (url.pathname === "/manifest.webmanifest") return Response.json(overrides.manifest ?? manifest);
    assert.equal(url.pathname, "/.well-known/assetlinks.json");
    return overrides.links ?? Response.json(links);
  };
}

test("accepts the exact HTTPS manifest, package and signing fingerprint", async () => {
  await checkAndroidOrigin(input, fixture());
});

test("rejects redirects and misleading HTML", async () => {
  await assert.rejects(checkAndroidOrigin(input, fixture({
    links: Response.redirect("https://stockbear.example/login"),
  })), /HTTP 302/);
  await assert.rejects(checkAndroidOrigin(input, fixture({
    links: new Response("<html>login</html>", { headers: { "content-type": "text/html" } }),
  })), /MIME/);
});

test("rejects non-origin input, incorrect manifest scope and a different certificate", async () => {
  await assert.rejects(checkAndroidOrigin({ ...input, origin: "http://stockbear.example" }, fixture()), /HTTPS/);
  await assert.rejects(checkAndroidOrigin(input, fixture({ manifest: { ...manifest, scope: "/app" } })), /kapsamı/);
  await assert.rejects(checkAndroidOrigin({ ...input, fingerprint: Array(32).fill("B0").join(":") }, fixture()), /eşleşmedi/);
});
