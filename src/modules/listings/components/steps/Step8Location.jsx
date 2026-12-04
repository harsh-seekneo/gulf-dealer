"use client";

import { useMemo, useRef, useState } from "react";

import { useListingFormState } from "../../hooks/useListingFormState";
import { useWizardView } from "../dealerWizard/wizardView";
import { useBulkVehicleWizard } from "../../context/BulkVehicleWizardContext";
import {
  GULF_COUNTRIES,
  getNormalizedLocationCity,
  getNormalizedLocationCountry,
  getNormalizedLocationState,
} from "../../config/gulfLocations.config";
import { ModalSelect } from "../formFields/SelectionFlowProvider";
import FormField from "../FormField";
import ToggleSwitch from "../ToggleSwitch";
import WizardFooterNav from "../WizardFooterNav";
import MapLinkPreview from "../MapLinkPreview";
import { Info, LocateFixed } from "lucide-react";
import { previewListingMapApi } from "../../api/vehicleListingApi";
import { carFormConfig } from "../../config/categoryForms/carForm.config";
import { commercialFormConfig } from "../../config/categoryForms/commercialForm.config";
import { heavyEquipmentFormConfig } from "../../config/categoryForms/heavyEquipmentForm.config";
import { motorbikeFormConfig } from "../../config/categoryForms/motorbikeForm.config";
import { buggyFormConfig } from "../../config/categoryForms/buggyForm.config";
import { caravanFormConfig } from "../../config/categoryForms/caravanForm.config";
import { specialNumberFormConfig } from "../../config/categoryForms/specialNumberForm.config";
import SellerAutoInfo from "../detail/SellerAutoInfo";
import { scrollFirstWizardError } from "../../utils/wizardScroll";
import useAuth from "../../../auth/hooks/useAuth";

const configByFormType = {
  CAR: carFormConfig,
  COMMERCIAL: commercialFormConfig,
  HEAVY_EQUIPMENT: heavyEquipmentFormConfig,
  MOTORBIKE: motorbikeFormConfig,
  BUGGY: buggyFormConfig,
  CARAVAN: caravanFormConfig,
  SPECIAL_NUMBER: specialNumberFormConfig,
};

const inputClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100";

const Step8Location = ({ useWizardHook = useBulkVehicleWizard }) => {
  const view = useWizardView();
  const { listing, isSaving, saveStep, goPrevious, saveDraft, singlePage } =
    useWizardHook();
  const { user } = useAuth();

  const formType = listing?.category?.vehicleFormType || "CAR";
  const config = configByFormType[formType] || carFormConfig;
  const hasAreaField = Boolean(config.hasAreaField);

  const existingLocation = listing?.location || {};

  const normalizedCountry = getNormalizedLocationCountry(existingLocation.country);
  const normalizedState = getNormalizedLocationState(
    normalizedCountry,
    existingLocation.governorate,
    existingLocation.city
  );
  const normalizedCity = getNormalizedLocationCity(
    normalizedCountry,
    existingLocation.city,
    normalizedState
  );

  const accountCountry =
    GULF_COUNTRIES.find((item) => item.iso2 === user?.countryIso)?.name || "";

  const [country, setCountry] = useListingFormState("Step8Location.jsx:country", accountCountry || normalizedCountry);
  const [governorate, setGovernorate] = useListingFormState("Step8Location.jsx:governorate", normalizedState);
  const [city, setCity] = useListingFormState("Step8Location.jsx:city", normalizedCity);
  const [area, setArea] = useListingFormState("Step8Location.jsx:area", existingLocation.area || "");
  const [showPhoneNumber, setShowPhoneNumber] = useListingFormState("Step8Location.jsx:showPhoneNumber",
    existingLocation.showPhoneNumber ?? true
  );
  const [showWhatsappNumber, setShowWhatsappNumber] = useListingFormState("Step8Location.jsx:showWhatsappNumber",
    existingLocation.showWhatsappNumber ?? true
  );
  const [mapsLink, setMapsLink] = useListingFormState("Step8Location.jsx:mapsLink", existingLocation.mapsLink || existingLocation.googleMapsUrl || "");

  const [errors, setErrors] = useState({});
  const fieldRefs = useRef({});
  const locationRequest = useRef(0);
  const [locationNotice, setLocationNotice] = useState("");
  const selectedCountry = accountCountry || country;

  const governorateOptions = useMemo(() => {
    return GULF_COUNTRIES.find((item) => item.name === selectedCountry)?.governorates || [];
  }, [selectedCountry]);
  const selectedGovernorate = governorateOptions.some((item) => item.name === governorate)
    ? governorate
    : "";

  const cityOptions = useMemo(() => {
    return governorateOptions.find((item) => item.name === selectedGovernorate)?.cities || [];
  }, [governorateOptions, selectedGovernorate]);
  const selectedCity = cityOptions.includes(city) ? city : "";

  const handleCountryChange = (value) => {
    setCountry(value);
    setGovernorate("");
    setCity("");
    setErrors((previous) => ({ ...previous, country: "" }));
  };

  const handleGovernorateChange = (value) => {
    setGovernorate(value);
    setCity("");
    setErrors((previous) => ({ ...previous, governorate: "", city: "" }));
  };

  const handleCityChange = (value) => {
    setCity(value);
    setErrors((previous) => ({ ...previous, city: "" }));
  };

  const handleNext = async ({ draft = false } = {}) => {
    const nextErrors = {};

    if (!selectedCountry) nextErrors.country = "Country is required";
    if (!selectedGovernorate) nextErrors.governorate = "State / Governorate is required";
    if (!selectedCity) nextErrors.city = "City is required";
    if (hasAreaField && !area) nextErrors.area = "Area is required";
    if (mapsLink.trim() && !/^https?:\/\/.+/i.test(mapsLink.trim())) {
      nextErrors.mapsLink = "Enter a valid Maps link";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      scrollFirstWizardError(fieldRefs, ["country", "governorate", "city", "area", "mapsLink"], nextErrors);
      return;
    }

    const link = mapsLink.trim();
    const savedLink = existingLocation.mapsLink || existingLocation.googleMapsUrl;
    const hasSavedPin = Number.isFinite(existingLocation.latitude) &&
      Number.isFinite(existingLocation.longitude);
    try {
      if (singlePage && link && !(link === savedLink && hasSavedPin)) {
        await previewListingMapApi(link, selectedCountry);
      }
      return await saveStep(8, {
        country: selectedCountry,
        governorate: selectedGovernorate,
        city: selectedCity,
        area: hasAreaField ? area : undefined,
        mapsLink: link || undefined,
        ...(!link && !savedLink && hasSavedPin ? {
          latitude: existingLocation.latitude,
          longitude: existingLocation.longitude,
        } : {}),
        showPhoneNumber,
        showWhatsappNumber,
      });
    } catch (error) {
      const response = error.response?.data;
      if (response?.details?.field === "mapsLink") {
        const mapErrors = { mapsLink: response.message };
        setErrors(mapErrors);
        scrollFirstWizardError(fieldRefs, ["mapsLink"], mapErrors);
        if (draft || !singlePage) return;
      }
      throw error;
    }
  };

  return (
    <div>
      <h2 hidden={Boolean(view)} className="text-lg font-bold text-slate-950">Seller &amp; Location</h2>
      <p hidden={Boolean(view)} className="mt-1 text-sm text-slate-500">
        Tell buyers where the vehicle is located.
      </p>

      {formType === "SPECIAL_NUMBER" && (!view || view.active === "seller") && (
        <div className="mt-5">
          <SellerAutoInfo />
        </div>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div {...view?.field("country", "Country", 8, errors.country, !selectedCountry)} ref={(node) => { fieldRefs.current.country = node; }}>
        <FormField label="Country" required error={errors.country}>
          <ModalSelect
            label="Country"
            value={selectedCountry}
            onChange={(e) => handleCountryChange(e.target.value)}
            disabled={Boolean(accountCountry)}
            className={inputClass}
          >
            <option value="">Select country</option>
            {GULF_COUNTRIES.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}
              </option>
            ))}
          </ModalSelect>
        </FormField>
        </div>

        <div {...view?.field("governorate", "State / Governorate", 8, errors.governorate, !selectedGovernorate)} ref={(node) => { fieldRefs.current.governorate = node; }}>
        <FormField label="State / Governorate" required error={errors.governorate}>
          <ModalSelect
            label="State / Governorate"
            value={selectedGovernorate}
            onChange={(e) => handleGovernorateChange(e.target.value)}
            disabled={!selectedCountry}
            className={inputClass}
          >
            <option value="">Select state / governorate</option>
            {governorateOptions.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}
              </option>
            ))}
          </ModalSelect>
        </FormField>
        </div>

        <div {...view?.field("city", "City", 8, errors.city, !selectedCity)} className={hasAreaField ? "" : "sm:col-span-2"} ref={(node) => { fieldRefs.current.city = node; }}>
        <FormField label="City" required error={errors.city}>
          <ModalSelect
            label="City"
            value={selectedCity}
            onChange={(e) => handleCityChange(e.target.value)}
            disabled={!selectedGovernorate}
            className={inputClass}
          >
            <option value="">Select city</option>
            {cityOptions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </ModalSelect>
        </FormField>
        </div>

        {hasAreaField && (
          <div {...view?.field("locationDetails", "Location details", 8, errors.area)} ref={(node) => { fieldRefs.current.area = node; }}>
          <FormField label="Area" required error={errors.area}>
            <input
              type="text"
              value={area}
              onChange={(e) => {
                setArea(e.target.value);
                setErrors((previous) => ({ ...previous, area: "" }));
              }}
              placeholder="e.g. Adliya, Deira, Al Olaya"
              disabled={!selectedCity}
              className={inputClass}
            />
          </FormField>
          </div>
        )}
      </div>

      <div {...view?.field("locationDetails", "Location details", 8, errors.mapsLink)} ref={(node) => { fieldRefs.current.mapsLink = node; }} className="mt-4">
        <div className="relative">
          <FormField label="Maps Link" error={errors.mapsLink}>
            <input
              type="url"
              aria-label="Maps Link"
              aria-invalid={Boolean(errors.mapsLink)}
              disabled={isSaving}
              maxLength={2048}
              value={mapsLink}
              onChange={(e) => {
                locationRequest.current += 1;
                setLocationNotice("");
                setMapsLink(e.target.value);
                setErrors((previous) => ({ ...previous, mapsLink: "" }));
              }}
              placeholder="https://maps.google.com/..."
              className={inputClass}
            />
          </FormField>
          <details lang="en" className="mt-2 text-xs text-slate-600">
            <summary
              aria-label="How to copy a Google Maps link"
              className="absolute -top-1 end-0 flex h-7 w-7 cursor-pointer list-none items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-500 [&::-webkit-details-marker]:hidden"
            >
              <Info size={16} aria-hidden="true" />
            </summary>
            <p>In Google Maps, select a place or drop a pin. Tap Share, then Copy link, and paste it here.</p>
          </details>
        </div>
        {view && !mapsLink.trim() && selectedCountry
          ? <iframe title="Selected region map" className="mt-3 h-52 w-full rounded-xl border border-slate-200" loading="lazy"
              referrerPolicy="no-referrer" src={"https://maps.google.com/maps?" + new URLSearchParams({
                q: [selectedCity, selectedGovernorate, selectedCountry].filter(Boolean).join(", "), output: "embed",
              })} />
          : <MapLinkPreview
          value={mapsLink}
          country={selectedCountry}
          savedLocation={existingLocation}
          hideError={Boolean(errors.mapsLink)}
        />}
        {view && window.isSecureContext && navigator.geolocation && <button type="button" className="mt-3 inline-flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-900"
          onClick={() => {
            const attempt = ++locationRequest.current;
            setLocationNotice("Getting your location…");
            navigator.geolocation.getCurrentPosition(({ coords }) => {
              if (attempt !== locationRequest.current) return;
              view.markDirty();
              setMapsLink("https://www.google.com/maps?" + new URLSearchParams({ q: coords.latitude.toFixed(6) + "," + coords.longitude.toFixed(6) }));
              setErrors((previous) => ({ ...previous, mapsLink: "" }));
              setLocationNotice("Current location added to the Maps link.");
            }, () => {
              if (attempt === locationRequest.current) setLocationNotice("Current location is unavailable. You can paste a Maps link instead.");
            }, { timeout: 12000 });
          }}><LocateFixed size={17} /> Use my current location</button>}
        {locationNotice && <p role="status" className="mt-2 text-sm text-slate-700">{locationNotice}</p>}
      </div>

      <div {...view?.field("seller", "Seller Details", 8)} className="mt-5 divide-y divide-slate-100 rounded-xl border border-slate-200 px-4">
        <ToggleSwitch
          label="Show Phone Number"
          description="Buyers can call you directly"
          checked={showPhoneNumber}
          onChange={setShowPhoneNumber}
        />
        <ToggleSwitch
          label="Show WhatsApp Number"
          description="Buyers can message you on WhatsApp"
          checked={showWhatsappNumber}
          onChange={setShowWhatsappNumber}
        />
      </div>

      <WizardFooterNav
        onPrevious={goPrevious}
        onSaveDraft={saveDraft}
        onNext={handleNext}
        isSaving={isSaving}
      />
    </div>
  );
};

export default Step8Location;
