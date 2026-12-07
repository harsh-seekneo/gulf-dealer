import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Save } from "lucide-react";
import { Link } from "react-router-dom";
import { WizardViewContext, sectionHeadings } from "./wizardView";
import { useSinglePageListing } from "../../context/SinglePageListingContext";
import DealerListingReuse from "./DealerListingReuse";

const vehicleOrder = ["brand", "catalogModel", "bodyType", "manufacturingYear", "variantTrim", "fuelType", "seatUpholstery", "transmission", "exteriorColor", "interiorColor", "registrationCountry"];
const groupLabels = { seller: "Seller", copy: "Title & Description" };
const fixedTabs = [
  { id: "pricing", label: "Pricing", section: 9 },
  { id: "media", label: "Media", section: 7 },
  { id: "review", label: "Review", section: 10 },
];
const button = "dealer-wizard-action";

function readTabs(root) {
  const tabs = new Map();
  for (const node of root.querySelectorAll("[data-dealer-tab]")) {
    const id = node.dataset.dealerTab;
    const choice = node.querySelector("[data-choice-label]")?.dataset.choiceLabel;
    const old = tabs.get(id);
    tabs.set(id, {
      id, label: groupLabels[id] || old?.label || node.dataset.fieldLabel,
      section: old?.section || Number(node.dataset.fieldSection),
      choice: groupLabels[id] ? "" : choice || old?.choice || "",
      invalid: node.dataset.invalid === "true" || Boolean(old?.invalid),
    });
  }
  const fields = [...tabs.values()];
  const information = fields.filter((item) => item.section === 4 && !groupLabels[item.id]);
  const ordered = [...vehicleOrder.flatMap((id) => information.filter((item) => item.id === id)),
    ...information.filter((item) => !vehicleOrder.includes(item.id))];
  return [...ordered, ...fields.filter((item) => item.section === 5 || item.section === 6),
    ...fields.filter((item) => item.id === "seller"), ...fields.filter((item) => item.section === 8 && item.id !== "seller"),
    ...fixedTabs.slice(0, 2), ...fields.filter((item) => item.id === "copy"), fixedTabs[2]];
}

export default function DealerWizardShell({ listing, categoryId, busy, message, invalid, save, markDirty, onSource, renderCategory, renderType, children }) {
  const page = useSinglePageListing();
  const [setup, setSetup] = useState(null);
  const [navigation, setNavigation] = useState({});
  const [hint, setHint] = useState(null);
  const [visited, setVisited] = useState([]);
  const [tabs, setTabs] = useState([]);
  const root = useRef(null);
  const panel = useRef(null);
  const rail = useRef(null);
  const isSetup = setup ?? !(listing._id && categoryId);
  const after = navigation.after ? tabs.findIndex(({ id }) => id === navigation.after) + 1 : -1;
  const index = Math.min(Math.max(0, after >= 0 ? after : tabs.findIndex(({ id }) => id === navigation.id)), Math.max(tabs.length - 1, 0));
  const current = tabs[index];
  const active = current?.id;
  const reviewInfo = active === "review" ? page?.formInputs.current.Step4VehicleInfo_jsx_form : null;
  const heading = current?.section === 4 && !groupLabels[active]
    ? (listing.category?.vehicleFormType === "CAR" ? "Car Information" : listing.category?.name ? listing.category.name + " Information" : "Vehicle Information")
    : ({ seller: "Seller Details", copy: "Listing Title & Description", review: "Review Listing" })[active] || sectionHeadings[current?.section];
  const complete = (item) => item.id !== "review" && !item.invalid && (item.choice || visited.includes(item.id));
  const progress = tabs.length ? Math.round((1 + tabs.filter(complete).length) / tabs.length * 100) : 0;

  useEffect(() => {
    if (!root.current) return;
    const element = root.current;
    const sync = () => {
      const next = readTabs(element);
      setTabs((old) => JSON.stringify(old) === JSON.stringify(next) ? old : next);
    };
    const observer = new MutationObserver(sync);
    observer.observe(element, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-choice-label", "data-invalid", "data-field-label"] });
    const frame = requestAnimationFrame(sync);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [categoryId]);

  useEffect(() => {
    if (!invalid) return;
    const frame = requestAnimationFrame(() => {
      const latest = readTabs(root.current);
      const target = latest.find((item) => item.section === invalid.step && item.invalid)
        || latest.find((item) => item.section === invalid.step);
      if (target) { setSetup(false); setNavigation({ id: target.id }); }
      else setSetup(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [invalid]);

  useEffect(() => {
    panel.current?.scrollTo({ top: 0 });
    const belt = rail.current;
    const selected = belt?.querySelector('[aria-selected="true"]');
    if (selected) belt.scrollLeft = selected.offsetLeft - (belt.clientWidth - selected.clientWidth) / 2;
  }, [active, isSetup]);

  function advance(force = false) {
    if (!active || (!force && groupLabels[active])) return;
    if (force && root.current?.querySelector("[data-dealer-tab]:not([hidden])[data-empty-required=true]")) {
      setHint(active);
      return;
    }
    setHint(null);
    setVisited((items) => items.includes(active) ? items : [...items, active]);
    setNavigation({ after: active });
  }

  const view = {
    active, renderType, markDirty,
    labelFor: (id) => tabs.find((item) => item.id === id)?.choice,
    begin: () => { setNavigation({}); setSetup(false); },
    advance: () => advance(),
    hideSection: (step) => step === 1 ? !isSetup : step === 2 ? false
      : Boolean(isSetup || (current?.section !== step && !(active === "seller" && step === 8))),
    field: (id, label, section, error, emptyRequired = false) => ({
      "data-dealer-tab": id, "data-field-label": label, "data-field-section": section,
      "data-invalid": Boolean(error), "data-empty-required": emptyRequired, hidden: isSetup || id !== active,
    }),
  };

  function useSource(details) {
    onSource(details);
    setNavigation({});
    setVisited([]);
  }

  return <WizardViewContext.Provider value={view}>
    <div ref={root} className="dealer-guided" data-setup={isSetup}>
      <header className="dealer-wizard-header">
        {isSetup ? <Link to="/vehicles" className={button}><ArrowLeft size={16} /> My Listings</Link>
          : <button type="button" disabled={busy} className={button + " border border-slate-200 bg-white"} onClick={() => setSetup(true)}><ArrowLeft size={16} /> Change category</button>}
        {!isSetup && <p className="dealer-wizard-summary">
          {listing.category?.name} · {listing.listingType === "RENT" ? "For rent" : "For sale"}{listing.condition ? " · " + (listing.condition === "NEW" ? "New" : "Used") : ""}
        </p>}
        {listing.status === "DRAFT" && <button type="button" disabled={busy || !categoryId} onClick={() => save(false)}
          className={button + " border border-blue-200 bg-white text-blue-800"}><Save size={17} /> Save draft</button>}
      </header>
      <h1 className="dealer-wizard-heading">{isSetup ? (listing.status === "DRAFT" ? "Add Vehicle" : "Edit Vehicle") : heading}</h1>
      <div className="dealer-wizard-card">
        {!isSetup && <>
          <div className="dealer-wizard-progress">
            <div className="flex justify-between text-xs font-semibold text-slate-600"><span>Form progress</span><span>{progress}%</span></div>
            <progress className="trial-progress mt-2 w-full" max={100} value={progress} aria-label="Form progress" />
          </div>
          <div ref={rail} role="tablist" aria-label="Listing fields" onKeyDown={(event) => {
            const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1 }[event.key];
            if (busy || next === undefined || !tabs[next]) return;
            event.preventDefault();
            setNavigation({ id: tabs[next].id });
            rail.current?.querySelectorAll("[role=tab]")[next]?.focus();
          }} className="trial-tab-rail">
            {tabs.map((item) => <button key={item.id} id={"dealer-tab-" + item.id} role="tab" type="button" disabled={busy}
              aria-selected={active === item.id} aria-controls="dealer-wizard-panel" tabIndex={active === item.id ? 0 : -1}
              onClick={() => setNavigation({ id: item.id })} title={item.label} data-complete={Boolean(complete(item))}>
              {active !== item.id && complete(item) && <Check size={13} />}
              {active !== item.id && complete(item) && item.choice ? item.choice : item.label}
            </button>)}
          </div>
        </>}
        <div ref={panel} id="dealer-wizard-panel" data-wizard-scroll-area role={isSetup ? undefined : "tabpanel"}
          aria-labelledby={!isSetup && active ? "dealer-tab-" + active : undefined}
          className="trial-field-area">
          <fieldset disabled={busy} className="dealer-wizard-fields"
            onChange={(event) => {
              if (event.target.matches("input:not([type=search], [type=file]), textarea, select")) markDirty();
            }}
            onClick={(event) => {
              if (event.target.closest("button[aria-pressed], button[role=switch]")) markDirty();
            }}>
            {renderCategory}
            {!isSetup && current?.id === tabs[0]?.id && listing.status === "DRAFT" && (
              <DealerListingReuse key={categoryId} listing={listing} categoryId={categoryId} onSelect={useSource} />
            )}
            {children}
            {!isSetup && active === "review" && <div className="space-y-3">
              <p className="text-sm text-slate-600">Review your selections before saving the listing.</p>
              {reviewInfo && <div className="rounded-2xl bg-slate-50 p-4">
                <h2 className="text-lg font-semibold">{reviewInfo.title || "Listing title required"}</h2>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{reviewInfo.description}</p>
              </div>}
              <dl className="grid gap-2 sm:grid-cols-3">{tabs.filter((item) => item.choice).map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-200 p-3">
                  <dt className="text-xs font-semibold text-slate-500">{item.label}</dt>
                  <dd><button type="button" className="text-sm font-semibold hover:text-blue-700" onClick={() => setNavigation({ id: item.id })}>{item.choice}</button></dd>
                </div>
              ))}</dl>
            </div>}
          </fieldset>
        </div>
        {(message || !isSetup) && <footer className="dealer-wizard-footer">
          {(message || (hint === active && hint !== null)) && <p role="status" className="mb-2 text-sm text-slate-700">{message || "Complete this field to continue."}</p>}
          {!isSetup && <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <button type="button" className={button + " justify-self-start text-blue-700"} disabled={busy || index === 0} onClick={() => setNavigation({ id: tabs[index - 1].id })}><ArrowLeft size={16} /> Previous</button>
            <span aria-hidden="true" className="flex gap-1.5">
              {[0, 25, 50, 75].map((threshold) => (
                <span key={threshold} className={"size-2 rounded-full " +
                  (progress > threshold ? "bg-[var(--wizard-blue)]" : "bg-slate-300")} />
              ))}
            </span>
            {active === "review"
              ? <button type="button" disabled={busy} className={button + " dealer-wizard-primary justify-self-end"} onClick={() => save(true)}>{busy ? "Saving…" : listing.status === "DRAFT" ? "Publish listing" : "Save changes"}</button>
              : <button type="button" disabled={busy} className={button + " dealer-wizard-primary justify-self-end"} onClick={() => advance(true)}>Next <ArrowRight size={16} /></button>}
          </div>}
        </footer>}
      </div>
    </div>
  </WizardViewContext.Provider>;
}
