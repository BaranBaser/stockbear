import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import type { Asset, AssetKind } from "@/lib/asset-catalog";
import { readCatalogAsset, searchAssetCatalog } from "@/lib/asset-catalog.functions";

export function useCatalogAsset(id?: string) {
  const read = useServerFn(readCatalogAsset);
  return useQuery({
    queryKey: ["catalog-asset", id],
    queryFn: () => read({ data: id! }),
    enabled: Boolean(id),
    staleTime: 60_000,
  });
}

export function useAssetSearch(query: string, kind?: AssetKind, page = 0, size = 24, enabled = true) {
  const search = useServerFn(searchAssetCatalog);
  const [term, setTerm] = useState(query);
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(query), 180);
    return () => window.clearTimeout(timer);
  }, [query]);
  return useQuery({
    queryKey: ["asset-catalog", term, kind, page, size],
    queryFn: () => search({ data: { query: term.slice(0, 120), kind, page, size } }),
    enabled: enabled && term === query,
    staleTime: 60_000,
  });
}

export function useOpenAsset() {
  const navigate = useNavigate();
  return (asset: Asset) => {
    if (asset.kind === "bist_pay") {
      void navigate({ to: "/analiz", search: { symbol: asset.symbol } });
    } else {
      void navigate({ to: "/analiz", search: { asset: asset.id } });
    }
  };
}
