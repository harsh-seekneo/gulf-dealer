"use client";

import { useEffect, useRef, useState } from "react";

import { useListingFormState } from "../../hooks/useListingFormState";
import { useBulkVehicleWizard } from "../../context/BulkVehicleWizardContext";
import { carFormConfig } from "../../config/categoryForms/carForm.config";
import { commercialFormConfig } from "../../config/categoryForms/commercialForm.config";
import { heavyEquipmentFormConfig } from "../../config/categoryForms/heavyEquipmentForm.config";
import { motorbikeFormConfig } from "../../config/categoryForms/motorbikeForm.config";
import { buggyFormConfig } from "../../config/categoryForms/buggyForm.config";
import { caravanFormConfig } from "../../config/categoryForms/caravanForm.config";
import { specialNumberFormConfig } from "../../config/categoryForms/specialNumberForm.config";
import { useWizardView, fieldTabId } from "../dealerWizard/wizardView";
import DynamicField from "../formFields/DynamicField";
import WizardFooterNav from "../WizardFooterNav";
import { scrollFirstWizardError } from "../../utils/wizardScroll";
import FormField from "../FormField";
import { useListingAttributeConfig } from "../../hooks/useListingAttributeConfig";

const configByFormType = {
  CAR: carFormConfig,
  COMMERCIAL: commercialFormConfig,
  HEAVY_EQUIPMENT: heavyEquipmentFormConfig,
  MOTORBIKE: motorbikeFormConfig,
  BUGGY: buggyFormConfig,
  CARAVAN: caravanFormConfig,
  SPECIAL_NUMBER: specialNumberFormConfig,
};

const ELECTRIC_OPTION = "electric";
const ELECTRIC_OPTIONAL_FIELDS = new Set(["engineCapacity", "numberOfCylinders"]);

const isElectricFuel = (value) =>
  String(value || "").trim().toLowerCase() === ELECTRIC_OPTION;

const Step5Specs = ({ useWizardHook = useBulkVehicleWizard }) => {
  const view = useWizardView();
  const { listing, isSaving, saveStep, goPrevious, saveDraft, singlePage } =
    useWizardHook();

  const categoryId = listing?.category?._id || listing?.category;
  const formType = listing?.category?.vehicleFormType || "CAR";
  const baseConfig = configByFormType[formType] || carFormConfig;
  const { config } = useListingAttributeConfig(categoryId, baseConfig);

  const existingSpecs = listing?.specs || {};

  const buildInitialForm = () => {
    const initial = {};
    config.specsFields.forEach((field) => {
      if (field.type === "yesNoSelect") {
        const raw = existingSpecs[field.name];
        initial[field.name] = raw === null || raw === undefined ? "" : String(raw);
      } else if (field.type === "toggleSwitch") {
        initial[field.name] = existingSpecs[field.name] ?? false;
      } else {
        initial[field.name] = existingSpecs[field.name] ?? "";
      }
    });
    return initial;
  };

  const [form, setForm] = useListingFormState("Step5Specs.jsx:form", buildInitialForm);
  const [errors, setErrors] = useState({});
  const fieldRefs = useRef({});
  const selectedFuelType = form?.fuelType || listing?.vehicleInfo?.fuelType;
  const hasFuelType = String(selectedFuelType || "").trim() !== "";
  const shouldRelaxEngineFields = isElectricFuel(selectedFuelType);
  const shouldHideField = (field) =>
    shouldRelaxEngineFields && ELECTRIC_OPTIONAL_FIELDS.has(field.name);
  const visibleSpecsFields = config.specsFields.filter(
    (field) => !shouldHideField(field)
  );
  const isRequiredField = (field) =>
    (Boolean(field.required) &&
      !(shouldRelaxEngineFields && ELECTRIC_OPTIONAL_FIELDS.has(field.name))) ||
    (!shouldRelaxEngineFields && hasFuelType && ELECTRIC_OPTIONAL_FIELDS.has(field.name));

  /*
   * listing.specs may not be available yet on first render
   * (e.g. it's still being fetched from the API when this
   * step mounts). Re-sync the form once real saved data
   * shows up, so reopening a draft actually shows the
   * previously entered values instead of a blank form.
   */
  useEffect(() => {
    if (singlePage || !listing?.specs) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm(buildInitialForm());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listing?.specs, formType]);

  const handleChange = (fieldName, value) => {
    setForm((previous) => ({ ...previous, [fieldName]: value }));
    setErrors((previous) => ({ ...previous, [fieldName]: "" }));
  };

  const handleNext = async () => {
    const payload = {};
    const nextErrors = {};

    config.specsFields.forEach((field) => {
      if (shouldHideField(field)) {
        payload[field.name] = null;
        return;
      }

      const rawValue = form[field.name];

      if (
        isRequiredField(field) &&
        field.type !== "toggleSwitch" &&
        (rawValue === "" || rawValue === null || rawValue === undefined)
      ) {
        nextErrors[field.name] = `${field.label} is required`;
      }

      if (field.type === "number") {
        payload[field.name] = rawValue === "" ? null : Number(rawValue);
      } else if (field.type === "yesNoSelect") {
        payload[field.name] = rawValue === "" ? null : rawValue === "true";
      } else if (field.type === "toggleSwitch") {
        payload[field.name] = Boolean(rawValue);
      } else {
        payload[field.name] = rawValue === "" ? undefined : rawValue;
      }
    });

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      scrollFirstWizardError(
        fieldRefs,
        visibleSpecsFields.map((field) => field.name),
        nextErrors
      );
      return;
    }

    await saveStep(5, payload);
  };

  return (
    <div>
      <h2 hidden={Boolean(view)} className="text-lg font-bold text-slate-950">
        {config.engineSectionTitle || `${config.label} Specifications`}
      </h2>
      <p hidden={Boolean(view)} className="mt-1 text-sm text-slate-500">
        {config.engineSectionDescription || "Add technical details to help buyers make an informed decision."}
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {visibleSpecsFields.map((field) => {
          const isFullWidth = field.type === "toggleSwitch" || field.fullWidth;

          return (
            <div
              key={field.name}
              {...view?.field(fieldTabId(field.name), field.label, 5, errors[field.name],
                isRequiredField(field) && field.type !== "toggleSwitch" && (form[field.name] === "" || form[field.name] == null))}
              ref={(node) => {
                fieldRefs.current[field.name] = node;
              }}
              className={isFullWidth ? "sm:col-span-2" : ""}
            >
              {field.type !== "toggleSwitch" && (

                <FormField label={field.label} required={isRequiredField(field)} error={errors[field.name]}>

              <DynamicField
                field={field}
                value={form[field.name]}
                onChange={(value) => handleChange(field.name, value)}
                error={errors[field.name]}
                form={form}
                categoryId={categoryId}
              />
              </FormField>
               )}
               {field.type === "toggleSwitch" &&(
                <>
                  {view && <p className="trial-field-label mb-2 font-semibold">{field.label}</p>}
               <DynamicField
                field={field}
                value={form[field.name]}
                onChange={(value) => handleChange(field.name, value)}
                error={errors[field.name]}
                form={form}
                categoryId={categoryId}
              />
               {errors[field.name] && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {errors[field.name]}
                </p>
              )}
</>
               )}

            </div>
          );
        })}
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

export default Step5Specs;
