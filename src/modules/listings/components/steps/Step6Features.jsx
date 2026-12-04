"use client";

import { useEffect, useState } from "react";

import { useListingFormState } from "../../hooks/useListingFormState";
import DealerOptionPicker from "../dealerWizard/DealerOptionPicker";
import { resolveFeatureIcon } from "../dealerWizard/featureIcons";
import { useWizardView } from "../dealerWizard/wizardView";
import { useBulkVehicleWizard } from "../../context/BulkVehicleWizardContext";
import { carFormConfig } from "../../config/categoryForms/carForm.config";
import { commercialFormConfig } from "../../config/categoryForms/commercialForm.config";
import { heavyEquipmentFormConfig } from "../../config/categoryForms/heavyEquipmentForm.config";
import { motorbikeFormConfig } from "../../config/categoryForms/motorbikeForm.config";
import { buggyFormConfig } from "../../config/categoryForms/buggyForm.config";
import { caravanFormConfig } from "../../config/categoryForms/caravanForm.config";
import { specialNumberFormConfig } from "../../config/categoryForms/specialNumberForm.config";
import CollapsibleFeatureGroup from "../CollapsibleFeatureGroup";
import WizardFooterNav from "../WizardFooterNav";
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

const Step6Features = ({ useWizardHook = useBulkVehicleWizard }) => {
  const view = useWizardView();
  const { listing, isSaving, saveStep, goPrevious, saveDraft } =
    useWizardHook();

  const categoryId = listing?.category?._id || listing?.category;
  const formType = listing?.category?.vehicleFormType || "CAR";
  const baseConfig = configByFormType[formType] || carFormConfig;
  const { config } = useListingAttributeConfig(categoryId, baseConfig);
  const isSpecialNumber = formType === "SPECIAL_NUMBER";

  /*
   * Some vehicle configs (e.g. motorcycle) don't define
   * featureGroups yet. Always fall back to an empty array
   * so .forEach/.map never run on undefined.
   */
  const featureGroups = Array.isArray(config?.featureGroups)
    ? config.featureGroups
    : [];

  const existingFeatures = listing?.features || {};

  const buildInitialSelected = () => {
    const initial = {};
    featureGroups.forEach((group) => {
      initial[group.key] = existingFeatures[group.key] || [];
    });
    return initial;
  };

  const [selected, setSelected] = useListingFormState("Step6Features.jsx:selected", buildInitialSelected);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setSelected((previous) => ({
        ...buildInitialSelected(),
        ...previous,
      }));
    }, 0);

    return () => window.clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId, formType, featureGroups.length]);

  const toggleFeature = (groupKey, option) => {
    setSelected((previous) => {
      const current = previous[groupKey] || [];
      const next = current.includes(option)
        ? current.filter((item) => item !== option)
        : [...current, option];

      return { ...previous, [groupKey]: next };
    });
    setErrors((previous) => ({ ...previous, [groupKey]: "" }));
  };

  const handleNext = async () => {
    const nextErrors = {};

    featureGroups.forEach((group) => {
      if (group.required && !(selected[group.key] || []).length) {
        nextErrors[group.key] = `${group.label} is required`;
      }
    });

    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    await saveStep(6, selected);
  };

  return (
    <div>
      <h2 hidden={Boolean(view)} className="text-lg font-bold text-slate-950">
        {isSpecialNumber ? "Plate Features" : "Vehicle Features"}
      </h2>
      <p hidden={Boolean(view)} className="mt-1 text-sm text-slate-500">
        {isSpecialNumber
          ? "Select all features that apply to this plate."
          : "Select all features included with your vehicle."}
      </p>

      {featureGroups.length === 0 ? (
        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-5">
          <p className="text-sm text-slate-600">
            No additional features are available for this category.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {featureGroups.map((group, index) => (
            <div key={group.key} {...view?.field("features." + group.key, group.label, 6, errors[group.key])}>
              {view ? <DealerOptionPicker label={group.label} multiple value={selected[group.key]}
                options={group.options.map((item) => {
                  const value = typeof item === "object" ? item.value : item;
                  const label = typeof item === "object" ? item.label : item;
                  return { value, label, Icon: resolveFeatureIcon(value, label) };
                })} onPick={(item) => toggleFeature(group.key, item.value)} /> : <CollapsibleFeatureGroup
                title={group.required ? `${group.label} *` : group.label}
                options={group.options}
                selectedValues={selected[group.key]}
                onToggle={(option) => toggleFeature(group.key, option)}
                defaultOpen={index === 0}
              />}
              {errors[group.key] ? (
                <p className="mt-1 text-xs font-medium text-red-600">{errors[group.key]}</p>
              ) : null}
            </div>
          ))}
        </div>
      )}

      <WizardFooterNav
        onPrevious={goPrevious}
        onSaveDraft={saveDraft}
        onNext={handleNext}
        isSaving={isSaving}
      />
    </div>
  );
};

export default Step6Features;
