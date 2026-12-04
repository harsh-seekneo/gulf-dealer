import { CarFront, Search } from "lucide-react";
import { categoryImage } from "./wizardAssets";
import { useDebouncedSearch } from "./useDebouncedSearch";

export default function DealerCategoryGrid({ categories, selectedId, onSelect, renderType, getLabel }) {
  const { query, setQuery, search } = useDebouncedSearch();
  const matching = categories.filter((item) => !search || getLabel(item).toLowerCase().includes(search) || item._id === selectedId);
  return <div>
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2 sm:mb-5">
      <div><h2 className="text-lg font-bold sm:text-xl">Select a Category</h2><p className="text-sm text-slate-600">Choose what you would like to list.</p></div>
      <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 focus-within:border-blue-500 sm:w-auto">
        <Search size={16} aria-hidden="true" className="shrink-0 text-slate-500" />
        <input type="search" aria-label="Search categories" value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder="Search categories" className="w-full bg-transparent outline-none sm:w-44" />
      </label>
    </div>
    <div className="trial-category-grid">
      {matching.map((category) => {
        const selected = selectedId === category._id;
        const fallback = categoryImage(category.vehicleFormType);
        const photo = category.categoryImage?.url || fallback;
        return <article key={category._id} className={"relative min-w-0 " + (selected ? "z-20" : "")}>
          <button type="button" aria-pressed={selected} onClick={() => onSelect(category._id)}
            className={"trial-category-photo relative isolate flex w-full items-end overflow-hidden rounded-xl bg-slate-800 " +
              (selected ? "ring-2 ring-blue-500" : selectedId ? "opacity-70 blur-[1px] hover:opacity-100 hover:blur-none" : "")}>
            <CarFront aria-hidden="true" size={34} className="absolute left-1/2 top-1/3 -translate-x-1/2 text-slate-300" />
            {photo && <img src={photo} alt="" className="absolute inset-0 size-full object-cover object-[65%_center]" onError={(event) => {
              const image = event.currentTarget;
              if (fallback && image.getAttribute("src") !== fallback) image.src = fallback;
              else image.hidden = true;
            }} />}
            <span className="relative w-full bg-gradient-to-t from-slate-950/95 to-transparent px-1 pb-2 pt-6 text-center text-xs font-bold text-white sm:text-base">{getLabel(category)}</span>
          </button>
          {selected && <div className="trial-category-panel absolute inset-x-0 top-full z-20 -mt-3 rounded-2xl border border-blue-500 bg-white p-2.5 text-center shadow-xl">
            {renderType}
          </div>}
        </article>;
      })}
    </div>
    {!matching.length && <p role="status" className="text-sm text-slate-600">No matching categories.</p>}
  </div>;
}
