import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Link, useBlocker } from "react-router-dom";
import { useBulkVehicleWizard } from "../context/BulkVehicleWizardContext";
import { ListingSectionContext, SinglePageListingContext, useSinglePageListing } from "../context/SinglePageListingContext";
import { useToast } from "../../../context/ToastContext";
import { submitSingleBulkListingApi, saveDealerDraftInputsApi } from "../api/bulkListingApi";
import { clearListingFormState } from "../hooks/useListingFormState";
import DealerWizardShell from "./dealerWizard/DealerWizardShell";
import { useWizardView } from "./dealerWizard/wizardView";
import "./dealerWizard/dealerWizard.css";
import Step1Category from "./steps/Step1Category";
import Step2ListingType from "./steps/Step2ListingType";
import Step4VehicleInfo from "./steps/Step4VehicleInfo";
import Step5Specs from "./steps/Step5Specs";
import Step6Features from "./steps/Step6Features";
import Step7Media from "./steps/Step7Media";
import Step8Location from "./steps/Step8Location";
import Step9Pricing from "./steps/Step9Pricing";

const useFormWizard = () => {
  const wizard = useBulkVehicleWizard();
  const page = useSinglePageListing();
  return {
    ...wizard,
    listing: page.source ? { ...wizard.listing, ...page.source } : wizard.listing,
    singlePage: true,
    saveCategory: (category) => wizard.selectCategory(category),
    isSaving: wizard.isSaving || page.busy,
    saveStep: page.collectStep,
    saveMedia: page.saveMedia,
  };
};

const Section = ({ step, register, children }) => {
  const view = useWizardView();
  const value = useMemo(() => ({ register: (callback) => register(step, callback) }), [register, step]);
  return <ListingSectionContext.Provider value={value}>
    <section id={`listing-section-${step}`} hidden={view?.hideSection(step)}>
      {children}
    </section>
  </ListingSectionContext.Provider>;
};

const leaveMessage = "You have unsaved changes. Leave without saving?";

const SinglePageListingForm = () => {
  const wizard = useBulkVehicleWizard();
  const { showToast } = useToast();
  const callbacks = useRef(new Map());
  const payloads = useRef(new Map());
  const formInputs = useRef({});
  const busyRef = useRef(false);
  const savedPayloads = useRef(new Map());
  const dirtyRef = useRef(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [completed, setCompleted] = useState(null);
  const [source, setSource] = useState(null);
  const [invalid, setInvalid] = useState(null);
  const categoryId = wizard.listing?.category?._id || wizard.listing?.category || "";
  const isPlate = wizard.listingFormType === "SPECIAL_NUMBER";
  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    setDirty(true);
  }, []);
  const markSaved = () => {
    dirtyRef.current = false;
    setDirty(false);
  };

  const blocker = useBlocker(useCallback(({ currentLocation, nextLocation }) => dirtyRef.current && (
    currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search
  ), []));

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm(leaveMessage)) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (!dirty) return;
    const warnBeforeUnload = (event) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [dirty]);
  const register = useCallback((step, callback) => {
    callbacks.current.set(step, callback);
    return () => callbacks.current.delete(step);
  }, []);
  const collectStep = useCallback(async (step, payload) => {
    payloads.current.set(step, payload);
    return wizard.listing;
  }, [wizard.listing]);
  const { saveMedia: persistMedia } = wizard;
  const saveMedia = useCallback((data) => persistMedia(data, { advance: false }), [persistMedia]);

  const save = async (publish) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setMessage("");
    setInvalid(null);
    payloads.current.clear();
    const steps = [1, 2, 4, ...(!isPlate ? [5] : []), 6, 8, 9];
    try {
      // Validate everything before uploads or submission. Each section still uses
      // its original validator; an invalid section never produces a payload.
      let firstInvalid;
      for (const step of steps) {
        await callbacks.current.get(step)?.({ validateOnly: true, draft: !publish });
        if (!payloads.current.has(step)) { firstInvalid ??= step; if (publish) break; }
      }
      if (publish && firstInvalid) {
        setInvalid({ step: firstInvalid });
        setMessage("Please complete the highlighted details before publishing.");
        return;
      }
      const mediaValid = await callbacks.current.get(7)?.({ validateOnly: true, draft: !publish });
      if (publish && !mediaValid) {
        setInvalid({ step: 7 });
        setMessage("Please add the required media before publishing.");
        return;
      }
      if (!publish && wizard.listing.status === "DRAFT") {
        const persisted = await wizard.ensureListing();
        await saveDealerDraftInputsApi(persisted._id, { categoryId, fields: formInputs.current });
      }
      for (const step of steps) {
        if (!payloads.current.has(step)) continue;
        const payload = payloads.current.get(step);
        const signature = JSON.stringify([categoryId, payload]);
        if (savedPayloads.current.get(step) === signature) continue;
        await wizard.saveStep(step, payload, { advance: false });
        savedPayloads.current.set(step, signature);
      }
      if (mediaValid) {
        const mediaSaved = await callbacks.current.get(7)?.({ draft: !publish });
        if (!mediaSaved) { setInvalid({ step: 7 }); setMessage("Media could not be saved. Your other details are saved; please retry."); return; }
      }
      if (!publish) {
        markSaved();
        wizard.markDraftSaved();
        setMessage(firstInvalid || !mediaValid ? "Draft saved, including incomplete details. Complete the highlighted fields before publishing." : "Draft saved. You can continue from My Listings.");
        showToast("Draft saved", "success");
        return;
      }
      if (wizard.listing.status !== "DRAFT") {
        markSaved();
        setMessage("Listing changes saved.");
        showToast("Listing changes saved", "success");
        return;
      }
      const persisted = await wizard.ensureListing();
      const result = await submitSingleBulkListingApi(persisted._id);
      clearListingFormState(persisted._id);
      markSaved();
      setCompleted(result);
      showToast(result.status === "PUBLISHED" ? "Your listing is live" : "Listing submitted for review", "success");
    } catch (error) {
      setMessage(error.response?.data?.message || error.message || "Unable to save. Please retry.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  if (wizard.isInitializing) return <div className="flex min-h-64 items-center justify-center gap-3"><Loader2 className="animate-spin" />Loading vehicle…</div>;
  if (wizard.initError) return <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6"><p>{wizard.initError}</p><Link className="mt-4 inline-block underline" to="/vehicles">Back to Listings</Link></div>;
  if (completed) return <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
    <CheckCircle2 className="mx-auto h-12 w-12 text-blue-600" />
    <h1 className="mt-4 text-2xl font-bold">{completed.status === "PUBLISHED" ? "Your listing is live!" : "Listing submitted"}</h1>
    <p className="mt-2 text-slate-600">{completed.status === "PUBLISHED" ? "Your vehicle has been published successfully." : "Your listing has been submitted for admin review."}</p>
    <div className="mt-6 flex flex-wrap justify-center gap-3"><Link className="rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white" to={`/vehicles/${completed._id}`}>View Listing</Link><Link className="rounded-lg border px-4 py-3" to="/vehicles">My Listings</Link></div>
  </div>;

  const currentSource = source?.categoryId === String(categoryId) ? source : null;
  const page = { busy, collectStep, saveMedia, formInputs, source: currentSource?.values,
    initialInputs: !currentSource && String(wizard.listing.savedDraftInputs?.categoryId) === String(categoryId) ? wizard.listing.savedDraftInputs.fields : {},
  };
  return <SinglePageListingContext.Provider value={page}>
    <DealerWizardShell listing={wizard.listing} categoryId={categoryId} busy={busy || wizard.isSaving} markDirty={markDirty}
      message={message} invalid={invalid} save={save} onSource={(next) => {
        markDirty();
        wizard.updateListingPreview({ listingType: next.values.listingType, condition: next.values.condition });
        setSource(next);
      }}
      renderCategory={<Section step={1} register={register}><Step1Category useWizardHook={useFormWizard} /></Section>}
      renderType={categoryId && <Section key={categoryId + ":" + (currentSource?.revision || "")} step={2} register={register}><Step2ListingType useWizardHook={useFormWizard} /></Section>}>
      {categoryId && <div key={categoryId + ":" + (currentSource?.revision || "")}>
        <Section step={4} register={register}><Step4VehicleInfo useWizardHook={useFormWizard} /></Section>
        {!isPlate && <Section step={5} register={register}><Step5Specs useWizardHook={useFormWizard} /></Section>}
        <Section step={6} register={register}><Step6Features useWizardHook={useFormWizard} /></Section>
        <Section step={8} register={register}><Step8Location useWizardHook={useFormWizard} /></Section>
        <Section step={9} register={register}><Step9Pricing useWizardHook={useFormWizard} /></Section>
      </div>}
      {categoryId && <Section key={categoryId} step={7} register={register}><Step7Media useWizardHook={useFormWizard} /></Section>}
    </DealerWizardShell>
  </SinglePageListingContext.Provider>;
};

export default SinglePageListingForm;
