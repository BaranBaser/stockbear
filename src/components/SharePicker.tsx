import { useId, useState } from "react";
import { normalizeSearch, searchShares } from "@/lib/catalog";

export function SharePicker({
  label,
  onSelect,
  globals = [],
}: {
  label: string;
  onSelect: (symbol: string) => void;
  globals?: readonly string[];
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(-1);
  const options = [
    ...searchShares(query),
    ...globals
      .filter((code) => normalizeSearch(code).includes(normalizeSearch(query)))
      .map((symbol) => ({ id: `global:${symbol}`, symbol, name: symbol })),
  ];
  const pick = (symbol: string) => {
    onSelect(symbol);
    setQuery("");
    setIndex(-1);
    setOpen(false);
  };

  return (
    <div className="relative min-w-0">
      <input
        aria-label={label}
        placeholder={label}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={
          open && index >= 0 ? `${id}-${index}` : undefined
        }
        autoComplete="off"
        className="w-full rounded-lg border border-border bg-secondary px-3 py-2 text-sm"
        value={query}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setQuery(event.target.value);
          setIndex(-1);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") setOpen(false);
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            if (!options.length) return;
            const next =
              event.key === "ArrowDown"
                ? Math.min(index + 1, options.length - 1)
                : Math.max(index - 1, 0);
            setIndex(next);
            requestAnimationFrame(() =>
              document
                .getElementById(`${id}-${next}`)
                ?.scrollIntoView?.({ block: "nearest" }),
            );
          }
          if (event.key === "Enter" && open) {
            event.preventDefault();
            const option = options[index >= 0 ? index : 0];
            if (option) pick(option.symbol);
          }
        }}
      />
      {open && (
        <div className="absolute z-30 mt-1 max-h-60 w-full min-w-48 overflow-auto rounded-lg border border-border bg-card shadow-lg">
          <ul id={id} role="listbox" aria-label={label}>
            {options.map((option, i) => (
              <li
                key={option.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === index}
                className={`cursor-pointer px-3 py-2 text-sm hover:bg-secondary ${i === index ? "bg-secondary" : ""}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick(option.symbol)}
              >
                {option.symbol}
                {option.name !== option.symbol && ` · ${option.name}`}
              </li>
            ))}
          </ul>
          {!options.length && (
            <p role="status" className="p-2 text-sm">
              Sonuç bulunamadı
            </p>
          )}
        </div>
      )}
    </div>
  );
}
