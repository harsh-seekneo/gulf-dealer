//[DEALER] /Users/personal/Desktop/gulf--dealer/gulf-dealer/src/modules/listings/pages/ListingsPage.jsx

import { useEffect, useRef, useState } from "react";
import { Search, Plus } from "lucide-react";
import { getDealerStatusApi } from "../../dealer/api/dealerApi";
import { useNavigate } from "react-router-dom";
import { USER_APP_URL } from "../../../config/env";

import ListingsTabs from "../components/ListingsTabs";
import ListingsTable from "../components/ListingsTable";
import { listingsApi } from "../api/listingsApi";
import { getBulkSessionListingsApi } from "../api/bulkListingApi";
import { profileApi } from "../../profile/api/profileApi";
import { LISTING_TABS } from "../listings.constants";
import ConfirmModal from "../../../components/ui/ConfirmModal";
import ListingQuickViewModal from "../components/ListingQuickViewModal";
import ListingsPagination from "../components/ListingsPagination";

const REQUIRED_PROFILE_FIELDS = [
  "businessName",
  "ownerName",
  "phone",
  "email",
];

const SELLER_FILTERS = [
  { key: "all", label: "All" },
  { key: "individual", label: "Individual Sellers" },
  { key: "dealer", label: "Dealers" },
];

const LISTINGS_PER_PAGE = 15;
const EMPTY_PAGINATION = {
  page: 1,
  limit: LISTINGS_PER_PAGE,
  totalItems: 0,
  totalPages: 0,
};

function getDeleteListingMessage(listing) {
  const title = listing?.title || listing?.vehicleInfo?.title || "this listing";

  if (listing?.status === "PUBLISHED") {
    return `Delete "${title}"? This listing has already used a plan slot. Deleting it will not restore that slot. This action cannot be undone.`;
  }

  if (listing?.status === "PENDING_REVIEW" || listing?.status === "DRAFT") {
    return `Delete "${title}"? This listing has not used a final approved slot yet, so its reserved slot will be available again. This action cannot be undone.`;
  }

  return `Delete "${title}"? This action cannot be undone.`;
}

function isPastDate(value) {
  if (!value) return false;

  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date <= new Date();
}

function isDealerPlanExpired(dealerStatus) {
  const subscription =
    dealerStatus?.dealer?.subscription ||
    dealerStatus?.dealer?.business?.businessSubscriptionRef ||
    {};

  return (
    String(subscription.status || "").toUpperCase() === "EXPIRED" ||
    isPastDate(subscription.endDate || subscription.expiresAt)
  );
}

function redirectToUserIndividualListing(reason) {
  const baseUrl = String(USER_APP_URL || "").replace(/\/$/, "");
  const url = new URL(`${baseUrl}/list-a-vehicle`);
  url.searchParams.set("dealerIndividualFallback", "1");
  url.searchParams.set("reason", reason);
  window.location.assign(url.toString());
}

export default function ListingsPage() {
  const [activeTab, setActiveTab] = useState("all");
  const [sellerFilter, setSellerFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [vehicles, setVehicles] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [deleteVehicle, setDeleteVehicle] = useState(null);
  const [soldVehicle, setSoldVehicle] = useState(null);
  const navigate = useNavigate();
  const [isCheckingPlan, setIsCheckingPlan] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isMarkingSold, setIsMarkingSold] = useState(false);
  const [statusCounts, setStatusCounts] = useState({});
  const [quickViewVehicle, setQuickViewVehicle] = useState(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(EMPTY_PAGINATION);
  const listingRequest = useRef(0);

  const loadVehicles = async () => {
    const request = ++listingRequest.current;
    setLoading(true);

    try {
      const selectedTab = LISTING_TABS.find(
        (tab) => tab.key === activeTab
      );

      const data = await listingsApi.getAll({
        status: selectedTab?.status,
        sellerType: sellerFilter,
        search: appliedSearch || undefined,
        excludeExpired: activeTab === "active" ? true : undefined,
        page,
        limit: LISTINGS_PER_PAGE,
      });

      if (request !== listingRequest.current) return;

      const paginationData = data.pagination || EMPTY_PAGINATION;
      const lastPage = Math.max(1, paginationData.totalPages);
      if (page > lastPage) {
        setPage(lastPage);
        return;
      }

      const mappedVehicles = (data.items || []).map((listing) => ({
        ...listing,

        title: listing.vehicleInfo?.title,
        year: listing.vehicleInfo?.manufacturingYear,
        mileage: listing.vehicleInfo?.mileage,
        fuelType: listing.vehicleInfo?.fuelType,

        price: listing.pricing?.price,

        thumbnailUrl:
          listing.media?.featuredImage?.url ||
          listing.media?.images?.[0]?.url ||
          "/images/placeholder-car.png",
      }));

      setVehicles(mappedVehicles);
      setTotalCount(paginationData.totalItems || 0);
      setPagination(paginationData);
    } catch (err) {
      if (request !== listingRequest.current) return;
      console.error("Failed to load listings:", err);
      setVehicles([]);
      setTotalCount(0);
      setPagination(EMPTY_PAGINATION);
    } finally {
      if (request === listingRequest.current) setLoading(false);
    }
  };

  const loadStatusCounts = async () => {
    try {
      const results = await Promise.all(
        LISTING_TABS.map(async (tab) => {
          const data = await listingsApi.getAll({
            status: tab.status,
            sellerType: sellerFilter,
            excludeExpired: tab.key === "active" ? true : undefined,
            limit: 1,
          });
          return { key: tab.key, count: data.pagination?.totalItems || 0 };
        })
      );

      const counts = {};
      results.forEach((result) => {
        counts[result.key] = result.count;
      });

      setStatusCounts(counts);
    } catch (err) {
      console.error("Failed to load status counts:", err);
    }
  };

  useEffect(() => {
    loadVehicles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, sellerFilter, appliedSearch, page]);

  useEffect(() => {
    loadStatusCounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sellerFilter]);

  useEffect(() => {
    if (search === appliedSearch) return;

    const timer = setTimeout(() => {
      setPage(1);
      setAppliedSearch(search);
    }, 500);

    return () => clearTimeout(timer);
  }, [search, appliedSearch]);

  const handleDelete = (vehicle) => {
    setDeleteVehicle(vehicle);
  };

  const confirmDelete = async () => {
    if (!deleteVehicle) return;

    try {
      setIsDeleting(true);
      await listingsApi.deleteVehicle(deleteVehicle._id);
      setDeleteVehicle(null);
      loadVehicles();
      loadStatusCounts();
    } catch (err) {
      console.error(err);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleFeatured = async (vehicle) => {
    try {
      await listingsApi.toggleFeatured(vehicle._id);
      loadVehicles();
    } catch (err) {
      console.error(err);
    }
  };

  const confirmMarkSold = async () => {
    if (!soldVehicle) return;

    try {
      setIsMarkingSold(true);
      await listingsApi.toggleSold(soldVehicle._id);
      setSoldVehicle(null);
      loadVehicles();
      loadStatusCounts();
    } catch (err) {
      console.error(err);
    } finally {
      setIsMarkingSold(false);
    }
  };

  const handleAddNewVehicle = async () => {
    if (isCheckingPlan) return;

    setIsCheckingPlan(true);

    try {
      const profile = await profileApi.getProfile();

      const missingField = REQUIRED_PROFILE_FIELDS.find(
        (field) => !profile?.[field]
      );

      if (missingField) {
        alert(
          "Please complete your dealer profile (business name, owner name, phone, and email) before adding a vehicle."
        );
        navigate("/profile");
        return;
      }

      const dealerStatus = await getDealerStatusApi();
      const subscriptionId =
        dealerStatus?.dealer?.business?.businessSubscriptionRef?._id;

      if (!subscriptionId) {
        alert(
          "No active business plan found. Please complete your dealer subscription to start listing vehicles."
        );
        return;
      }

      if (isDealerPlanExpired(dealerStatus)) {
        redirectToUserIndividualListing("expired");
        return;
      }

      const quota = await getBulkSessionListingsApi(subscriptionId);

      if (quota?.remaining !== null && quota?.remaining !== undefined && quota.remaining <= 0) {
        redirectToUserIndividualListing("quota_exhausted");
        return;
      }

      const params = new URLSearchParams({
        subscriptionId,
      });

      navigate(`/listings/add-vehicle?${params.toString()}`);
    } catch (err) {
      console.error("Failed to check dealer status:", err);
      alert("Unable to verify your profile or plan. Please try again.");
    } finally {
      setIsCheckingPlan(false);
    }
  };

  const handleEdit = (vehicle) => {
    navigate(`/vehicles/${vehicle._id}`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Listings</h1>

          <a
            href="/vehicles"
            className="text-sm text-gray-600 hover:text-blue-700"
          >
            View all Listings
          </a>
        </div>

        <button
          onClick={handleAddNewVehicle}
          disabled={isCheckingPlan}
          className="flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-wait disabled:opacity-70"
        >
          <Plus size={16} />
          {isCheckingPlan ? "Checking..." : "Add new listing"}
        </button>
      </div>

      <ListingsTabs
        activeTab={activeTab}
        onChange={(tab) => {
          setActiveTab(tab);
          setPage(1);
        }}
        statusCounts={statusCounts}
      />

      <div className="flex w-fit rounded-xl bg-white p-1 shadow-sm">
        {SELLER_FILTERS.map((filter) => (
          <button
            key={filter.key}
            type="button"
            onClick={() => {
              setSellerFilter(filter.key);
              setPage(1);
            }}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              sellerFilter === filter.key
                ? "bg-slate-900 text-white"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="text"
            placeholder="Search vehicles by name, make, model..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                if (search === appliedSearch && page === 1) {
                  loadVehicles();
                } else {
                  setPage(1);
                  setAppliedSearch(search);
                }
              }
            }}
            className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-400"
          />
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">Loading listings...</p>
      ) : (
        <>
          <ListingsTable
            tab={activeTab}
            vehicles={vehicles}
            onEdit={handleEdit}
            onPriceUpdated={loadVehicles}
            onDelete={handleDelete}
            onToggleFeatured={handleToggleFeatured}
            onToggleSold={setSoldVehicle}
            onRowClick={setQuickViewVehicle}
          />

          <ListingsPagination
            page={pagination.page}
            limit={pagination.limit}
            totalItems={pagination.totalItems}
            onPageChange={setPage}
          />
        </>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteVehicle)}
        title="Delete listing"
        message={getDeleteListingMessage(deleteVehicle)}
        confirmText="Delete"
        isLoading={isDeleting}
        onClose={() => {
          if (!isDeleting) setDeleteVehicle(null);
        }}
        onConfirm={confirmDelete}
      />

      <ConfirmModal
        isOpen={Boolean(soldVehicle)}
        title="Mark as sold"
        message={`Mark "${soldVehicle?.title || "this listing"}" as sold? It will show as sold everywhere, and listing duration/date-limit information will no longer be shown.`}
        confirmText="Mark as Sold"
        isLoading={isMarkingSold}
        onClose={() => {
          if (!isMarkingSold) setSoldVehicle(null);
        }}
        onConfirm={confirmMarkSold}
      />

      {quickViewVehicle && (
        <ListingQuickViewModal
          vehicle={quickViewVehicle}
          onClose={() => setQuickViewVehicle(null)}
        />
      )}
    </div>
  );
}
