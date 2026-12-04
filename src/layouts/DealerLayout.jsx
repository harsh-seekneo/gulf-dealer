import { useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate, useMatch } from "react-router-dom";
import DealerSidebar from "../components/layout/DealerSidebar";
import DealerTopbar from "../components/layout/DealerTopbar";
import PageLoader from "../components/ui/PageLoader";
import { getCompanyProfileApi } from "../modules/company/api/companyApi";
import { subscriptionApi } from "../modules/subscription/api/subscriptionApi";
import { useToast } from "../context/ToastContext";

const hasActiveDealerSubscription = (subscription) => {
  if (!subscription || subscription.status !== "ACTIVE") {
    return false;
  }

  if (!subscription.endDate) {
    return false;
  }

  return new Date(subscription.endDate) > new Date();
};

export default function DealerLayout() {
  const guidedListing = Boolean(useMatch("/listings/add-vehicle"));
  const location = useLocation();
  const navigate = useNavigate();
  const { pathname } = location;
  const { showToast } = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [companyAddress, setCompanyAddress] = useState("");
  const [subscriptionCheck, setSubscriptionCheck] = useState(null);
  const toastShownRef = useRef(false);
  const subscription = subscriptionCheck?.subscription ?? null;
  const subscriptionChecked = subscriptionCheck?.pathname === pathname;
  const hasActiveSubscription = hasActiveDealerSubscription(subscription);

  useEffect(() => {
    let isActive = true;

    getCompanyProfileApi()
      .then((profile) => {
        if (isActive) {
          setCompanyAddress(profile?.companyAddress || "");
        }
      })
      .catch(() => {
        if (isActive) {
          setCompanyAddress("");
        }
      });

    return () => {
      isActive = false;
    };
  }, []);

  useEffect(() => {
    let isActive = true;

    subscriptionApi
      .getCurrentPlan()
      .then((subscription) => {
        if (isActive) {
          setSubscriptionCheck({ pathname, subscription });
        }
      })
      .catch(() => {
        if (isActive) {
          setSubscriptionCheck({ pathname, subscription: null });
        }
      });

    return () => {
      isActive = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (!subscriptionChecked || hasActiveSubscription) {
      if (hasActiveSubscription) {
        toastShownRef.current = false;
      }
      return;
    }

    if (!location.pathname.startsWith("/subscription")) {
      if (!toastShownRef.current) {
        showToast(
          "Your business subscription has expired. Please renew, upgrade, or choose a plan to continue.",
          "error",
          5000,
        );
        toastShownRef.current = true;
      }
      navigate("/subscription", { replace: true });
    }
  }, [
    hasActiveSubscription,
    location.pathname,
    navigate,
    showToast,
    subscriptionChecked,
  ]);

  const subscriptionLocked =
    subscriptionChecked &&
    !hasActiveSubscription &&
    !location.pathname.startsWith("/subscription");

  return (
    <div className="flex min-h-screen items-start bg-slate-50">
      <DealerSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        subscription={subscription}
      />
      <div className={guidedListing ? "flex h-dvh min-w-0 flex-1 flex-col overflow-hidden" : "flex min-h-screen flex-1 flex-col overflow-x-hidden"}>
        <DealerTopbar onMenuClick={() => setSidebarOpen(true)} />
        <main className={guidedListing ? "min-h-0 min-w-0 flex-1 overflow-hidden bg-[#eef0fc] p-2 sm:p-4" : "flex-1 p-4 sm:p-6"}>
          {!subscriptionChecked || subscriptionLocked ? (
            <PageLoader />
          ) : (
            <Outlet context={subscription} />
          )}
        </main>
        {companyAddress && !guidedListing ? (
          <footer className="border-t border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-500 sm:px-6">
            {companyAddress}
          </footer>
        ) : null}
      </div>
    </div>
  );
}
