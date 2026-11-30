//[DEALER] /Users/personal/Desktop/gulf--dealer/gulf-dealer/src/modules/listings/components/ListingsPagination.jsx

import { ChevronLeft, ChevronRight } from "lucide-react";

export default function ListingsPagination({
  page = 1,
  limit,
  totalItems = 0,
  onPageChange,
}) {
  if (totalItems === 0) return null;

  const totalPages = Math.ceil(totalItems / limit);
  const rangeStart = (page - 1) * limit + 1;
  const rangeEnd = Math.min(page * limit, totalItems);
  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1);

  const goTo = (p) => {
    if (p < 1 || p > totalPages || p === page) return;
    onPageChange?.(p);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-2 py-4">
      <p className="text-sm text-slate-500">
        Showing {rangeStart}–{rangeEnd} of {totalItems} listings
      </p>

      <nav aria-label="Listings pagination" className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => goTo(page - 1)}
          disabled={page === 1}
          aria-label="Previous page"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft size={16} />
        </button>

        {pageNumbers.map((p) => (
          <button
            key={p}
            type="button"
            aria-label={`Page ${p}`}
            aria-current={p === page ? "page" : undefined}
            onClick={() => goTo(p)}
            className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-1 text-sm font-semibold transition ${
              p === page
                ? "bg-blue-700 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          onClick={() => goTo(page + 1)}
          disabled={page === totalPages}
          aria-label="Next page"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight size={16} />
        </button>
      </nav>
    </div>
  );
}
