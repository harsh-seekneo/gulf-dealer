import { useEffect, useState } from "react";
import { listingsApi } from "../../api/listingsApi";
import { getListingByIdApi } from "../../api/vehicleListingApi";
import { useDebouncedSearch } from "./useDebouncedSearch";

const categoryOf = (listing) => String(listing.category?._id || listing.category || "");
const unique = new Set(["title", "description", "vinNumber", "registrationNumber", "registrationExpiry", "plateNumber", "platePrefix",
  "sellerName", "mobileNumber", "whatsappNumber", "whatsappAvailable", "contactEmail", "companyName", "images360"]);
const reusable = (data) => Object.fromEntries(Object.entries(data || {}).filter(([name]) => !unique.has(name)));

export default function DealerListingReuse({ listing, categoryId, onSelect }) {
  const { query, setQuery, search } = useDebouncedSearch();
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState({ search: "", page: 1 });
  const [result, setResult] = useState(null);
  const [copying, setCopying] = useState(false);
  const [notice, setNotice] = useState("");
  const page = request.search === search ? request.page : 1;

  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    listingsApi.getAll({ listingSource: "DEALER_BUSINESS", search, page, limit: 20, signal: abort.signal })
      .then((data) => {
        if (abort.signal.aborted) return;
        const rows = (data.items || []).filter((item) => categoryOf(item) === String(categoryId) && item._id !== listing._id && item.status !== "DRAFT");
        setResult((old) => ({ search, page, more: page < (data.pagination?.totalPages || 1),
          items: page > 1 && old?.search === search ? [...old.items, ...rows] : rows }));
      }).catch(() => {
        if (!abort.signal.aborted) setResult({ search, page, error: true, items: [] });
      });
    return () => abort.abort();
  }, [open, search, page, categoryId, listing._id]);

  async function copy(item) {
    if (!window.confirm("Replace the form details with those from this listing?")) return;
    setCopying(true);
    setNotice("");
    try {
      const detail = await getListingByIdApi(item._id);
      if (categoryOf(detail) !== String(categoryId)) throw new Error("This listing belongs to another category.");
      const oldLocation = listing.location || {};
      const sameCountry = !oldLocation.country || oldLocation.country === detail.location?.country;
      const location = sameCountry && detail.location ? {
        ...oldLocation, ...Object.fromEntries(["country", "governorate", "city", "area", "mapsLink", "showPhoneNumber", "showWhatsappNumber"]
          .filter((name) => detail.location[name] != null).map((name) => [name, detail.location[name]])),
      } : oldLocation;
      onSelect({ categoryId: String(categoryId), revision: Date.now(), values: {
        vehicleInfo: reusable(detail.vehicleInfo), specs: reusable(detail.specs), features: detail.features || {},
        location, listingType: detail.listingType, condition: detail.condition, pricing: detail.pricing || {},
      } });
      setNotice("Listing details copied.");
    } catch (error) {
      setNotice(error.response?.data?.message || error.message || "Unable to copy listing.");
    } finally { setCopying(false); }
  }

  const current = result?.search === search ? result : null;
  return <details className="mb-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer text-sm font-semibold">Start from one of my listings</summary>
    <input type="search" aria-label="Search my listings" placeholder="Search title or listing ID" value={query}
      className="my-2 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
      onChange={(event) => { setQuery(event.target.value); setRequest({ search: "", page: 1 }); }} />
    <div className="max-h-52 space-y-2 overflow-y-auto" onScroll={(event) => {
      const area = event.currentTarget;
      if (current?.page === page && current.more && area.scrollHeight - area.scrollTop - area.clientHeight < 60) {
        setRequest({ search, page: page + 1 });
      }
    }}>
      {current?.items.map((item) => <button key={item._id} type="button" disabled={copying} onClick={() => copy(item)}
        className="block w-full rounded-lg border border-slate-200 p-2 text-left text-sm hover:bg-blue-50">
        {item.vehicleInfo?.title || item.title || item.listingId}
      </button>)}
      {!current || current.page !== page ? <p className="text-sm text-slate-600">Searching…</p>
        : current.error ? <p role="alert" className="text-sm text-red-700">Could not load your listings.</p>
          : !current.items.length && <p className="text-sm text-slate-600">No matches on this page for this category.</p>}
      {current?.page === page && current.more && <button type="button" onClick={() => setRequest({ search, page: page + 1 })}
        className="text-sm font-semibold text-blue-700">Load more</button>}
    </div>
    {notice && <p role="status" className="mt-2 text-sm text-slate-700">{notice}</p>}
  </details>;
}
