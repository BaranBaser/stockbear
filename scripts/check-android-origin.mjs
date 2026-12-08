const sha256Pattern = /^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/;
const packagePattern = /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/;

export async function checkAndroidOrigin(input, fetcher = fetch) {
  const origin = new URL(input.origin);
  if (origin.protocol !== "https:" || origin.username || origin.password ||
      origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("TWA için yalnızca kalıcı bir HTTPS origin girin.");
  }
  if (!packagePattern.test(input.packageName ?? "")) throw new Error("Android paket kimliği geçersiz.");
  if (!sha256Pattern.test(input.fingerprint ?? "")) throw new Error("Android imza sertifikası SHA-256 biçimi geçersiz.");

  async function fetchJson(path, mimeType) {
    const response = await fetcher(new URL(path, origin), {
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    if (response.status !== 200) throw new Error(`${path} HTTP ${response.status}; doğrudan 200 gerekli.`);
    const type = response.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
    if (!mimeType.includes(type)) throw new Error(`${path} JSON MIME türü geçersiz.`);
    return response.json();
  }

  const [manifest, links] = await Promise.all([
    fetchJson("/manifest.webmanifest", ["application/manifest+json", "application/json"]),
    fetchJson("/.well-known/assetlinks.json", ["application/json"]),
  ]);

  if (manifest?.display !== "standalone" || manifest.id !== "/" ||
      manifest.scope !== "/" || manifest.start_url !== "/") {
    throw new Error("Stockbear manifestinin kimliği, kapsamı veya başlangıç adresi geçersiz.");
  }
  const verified = Array.isArray(links) && links.some((entry) =>
    Array.isArray(entry?.relation) && entry.relation.includes("delegate_permission/common.handle_all_urls") &&
    entry.target?.namespace === "android_app" && entry.target.package_name === input.packageName &&
    Array.isArray(entry.target.sha256_cert_fingerprints) &&
    entry.target.sha256_cert_fingerprints.includes(input.fingerprint),
  );
  if (!verified) throw new Error("Digital Asset Links içinde paket ve imza sertifikası eşleşmedi.");
}

if (import.meta.main) {
  const [origin, packageName, fingerprint] = process.argv.slice(2);
  if (!origin || !packageName || !fingerprint) {
    console.error("Kullanım: node scripts/check-android-origin.mjs https://alan-adi paket.kimligi SHA256_PARMAK_IZI");
    process.exitCode = 1;
  } else {
    try {
      await checkAndroidOrigin({ origin, packageName, fingerprint });
      console.log("TWA origin, web manifesti ve Digital Asset Links eşleşti.");
    } catch (error) {
      console.error(error instanceof TypeError ? "TWA origin veya ağ bağlantısı doğrulanamadı." : error.message);
      process.exitCode = 1;
    }
  }
}
