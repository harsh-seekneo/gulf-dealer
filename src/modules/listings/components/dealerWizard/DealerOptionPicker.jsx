import { useEffect, useRef, useState } from "react";
import { Check, Search } from "lucide-react";
import { useDebouncedSearch } from "./useDebouncedSearch";

const PAGE_SIZE = 20;

function OptionArt({ item, variant }) {
  const [failed, setFailed] = useState("");
  if (item.image && item.image !== failed) {
    const image = <img src={item.image} alt="" onError={() => setFailed(item.image)}
      className={variant === "flags" ? "size-full object-contain" : "mx-auto h-10 w-16 object-contain"} />;
    return variant === "flags" ? <span className="trial-flag">{image}</span> : image;
  }
  return item.Icon ? <item.Icon aria-hidden="true" size={21} className="mx-auto text-slate-500" /> : null;
}

export default function DealerOptionPicker({ label, options, value, onPick, disabled, loading, multiple, variant, remote }) {
  const local = useDebouncedSearch();
  const searchBox = remote || local;
  const [page, setPage] = useState({ search: "", count: PAGE_SIZE });
  const sentinel = useRef(null);
  const canSearch = Boolean(remote) || options.length >= 10;
  const search = canSearch ? searchBox.search : "";
  const filtered = remote ? options : options.filter((item) => String(item.label).toLowerCase().includes(search));
  const count = page.search === search ? page.count : PAGE_SIZE;
  const hasMore = filtered.length > count;
  useEffect(() => {
    if (!hasMore || !sentinel.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setPage({ search, count: count + PAGE_SIZE });
    }, { rootMargin: "80px" });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [search, count, hasMore]);

  const selectedValues = multiple ? value || [] : [value];
  const selectedLabel = multiple ? "" : options.find((item) => String(item.value) === String(value))?.label;
  const colors = variant === "colors";
  return (
    <div className="space-y-4" data-choice-label={selectedLabel || undefined}>
      {canSearch && <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 focus-within:border-blue-600">
        <Search size={17} className="text-slate-500" />
        <input type="search" aria-label={"Search " + label.toLowerCase()} placeholder={"Search " + label.toLowerCase()}
          value={searchBox.query} onChange={(event) => searchBox.setQuery(event.target.value)} className="min-h-11 w-full bg-transparent text-sm outline-none" />
      </label>}
      <div role="group" aria-label={label} className={colors ? "trial-color-grid" : "dealer-option-grid"}>
        {filtered.slice(0, count).map((item) => {
          const pressed = selectedValues.some((selected) => String(selected) === String(item.value));
          return <button type="button" key={item.value} aria-pressed={pressed} disabled={disabled || item.disabled}
            onClick={() => onPick(item)}
            className={colors ? "trial-color-card" : "dealer-option-card relative grid min-h-12 min-w-0 content-center justify-items-center gap-2 rounded-xl border px-3 py-3 disabled:opacity-60 " +
              (pressed ? "border-blue-600 bg-blue-50 text-blue-900" : "border-slate-200 bg-white text-slate-800 hover:border-blue-300")}>
            {colors ? <>
              <span aria-hidden="true" className="trial-color-disc" style={{ "--swatch": item.swatch }} />
              <span className="trial-color-label">{item.label}</span>
            </> : <>
              {pressed && variant !== "plain" && <Check size={14} className="absolute right-1.5 top-1.5 text-blue-600" />}
              {variant !== "plain" && <OptionArt item={item} variant={variant} />}
              <span className="break-words">{item.label}</span>
            </>}
          </button>;
        })}
      </div>
      {loading ? <p role="status" className="text-sm text-slate-600">Loading options…</p> :
        !filtered.length && <p role="status" className="text-sm text-slate-600">{search ? "No matching options." : "No options available."}</p>}
      {hasMore && <div ref={sentinel} className="text-center">
        <button type="button" className="py-2 text-sm font-semibold text-blue-700" onClick={() => setPage({ search, count: count + PAGE_SIZE })}>Load more</button>
      </div>}
    </div>
  );
}
