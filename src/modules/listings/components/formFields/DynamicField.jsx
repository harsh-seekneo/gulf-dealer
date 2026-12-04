"use client";

import { useEffect, useState } from "react";
import DealerOptionPicker from "../dealerWizard/DealerOptionPicker";
import { useWizardView } from "../dealerWizard/wizardView";
import { ModalSelect } from "./SelectionFlowProvider";
import ColorSwatchField from "./ColorSwatchField";
import PhoneNumberField from "./PhoneNumberField";
import ToggleGroupField from "./ToggleGroupField";
import ToggleSwitch from "../ToggleSwitch";
import {
  getBrandOptionsApi,
  getCatalogModelOptionsApi,
  getFacetOptionOptionsApi,
  getVariantOptionsApi,
} from "../../api/catalogApi";
import { GULF_COUNTRY_NAMES } from "../../config/gulfLocations.config";

// Model years include next year's vehicles, matching server validation.
const maxModelYear = new Date().getFullYear() + 1;
const yearOptions = Array.from({ length: maxModelYear - 1979 }, (_, i) => maxModelYear - i);
const baseInputClass =
  "h-11 w-full min-w-0 rounded-lg border bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:h-10";
const OTHER_OPTION_VALUE = "__OTHER__";
const dynamicFacetFields = new Set([
  "bodyType",
  "equipmentType",
  "bikeCategory",
  "bikeType",
]);
const getTextareaLimit = (field) =>
  field.maxLength || (field.name === "description" ? 2000 : undefined);
const getCounterClass = (currentLength, maxLength) => {
  if (!maxLength) return "text-slate-400";
  if (currentLength >= maxLength) return "text-red-600";
  if (currentLength >= maxLength * 0.9) return "text-amber-600";
  return "text-slate-400";
};

const DynamicField = ({ field, value, onChange, error, form, categoryId }) => {
  const view = useWizardView();
  const errorClass = error
    ? "border-red-400 ring-2 ring-red-400 ring-offset-1"
    : "border-slate-300";
  const isDisabled =
    Boolean(field.disabled) ||
    (field.disabledWhen &&
      form?.[field.disabledWhen.field] === field.disabledWhen.value);

  const [brandOptions, setBrandOptions] = useState([]);
  const [modelOptions, setModelOptions] = useState({ key: "", items: [] });
  const [variantOptions, setVariantOptions] = useState({ key: "", items: [] });
  const [facetOptions, setFacetOptions] = useState([]);

  const shouldLoadFacetOptions =
    field.type === "select" && dynamicFacetFields.has(field.name);

  useEffect(() => {
    if (field.type !== "brandSelect" || !categoryId) return;
    getBrandOptionsApi({ category: categoryId, status: "ACTIVE" })
      .then((data) => setBrandOptions(data || []))
      .catch(() => setBrandOptions([]));
  }, [field.type, categoryId]);

  useEffect(() => {
    if (
      field.type !== "modelSelect" ||
      !categoryId ||
      !form?.brand ||
      form?.brand === OTHER_OPTION_VALUE
    ) {
      return;
    }

    let isMounted = true;

    getCatalogModelOptionsApi({
      category: categoryId,
      brand: form.brand,
      status: "ACTIVE",
    })
      .then((data) => {
        if (isMounted) setModelOptions({ key: `${categoryId}:${form.brand}`, items: data || [] });
      })
      .catch(() => {
        if (isMounted) setModelOptions({ key: `${categoryId}:${form.brand}`, items: [] });
      });

    return () => {
      isMounted = false;
    };
  }, [field.type, categoryId, form?.brand]);

  useEffect(() => {
    if (
      field.type !== "variantSelect" ||
      !categoryId ||
      !form?.brand ||
      !form?.catalogModel ||
      form?.brand === OTHER_OPTION_VALUE ||
      form?.catalogModel === OTHER_OPTION_VALUE
    ) {
      return;
    }

    let isMounted = true;

    getVariantOptionsApi({
      category: categoryId,
      brand: form.brand,
      catalogModel: form.catalogModel,
      status: "ACTIVE",
    })
      .then((data) => {
        if (isMounted) setVariantOptions({ key: `${categoryId}:${form.brand}:${form.catalogModel}`, items: data || [] });
      })
      .catch(() => {
        if (isMounted) setVariantOptions({ key: `${categoryId}:${form.brand}:${form.catalogModel}`, items: [] });
      });

    return () => {
      isMounted = false;
    };
  }, [field.type, categoryId, form?.brand, form?.catalogModel]);

  useEffect(() => {
    if (!shouldLoadFacetOptions || !categoryId) {
      return;
    }

    let isMounted = true;

    getFacetOptionOptionsApi({
      category: categoryId,
      facetKey: "type",
      status: "ACTIVE",
    })
      .then((data) => {
        if (isMounted) {
          setFacetOptions(data || []);
        }
      })
      .catch(() => {
        if (isMounted) setFacetOptions([]);
      });

    return () => {
      isMounted = false;
    };
  }, [shouldLoadFacetOptions, categoryId]);

  const visibleModelOptions =
    field.type === "modelSelect" && modelOptions.key === `${categoryId}:${form?.brand}` ? modelOptions.items : [];
  const visibleVariantOptions =
    field.type === "variantSelect" && variantOptions.key === `${categoryId}:${form?.brand}:${form?.catalogModel}`
      ? variantOptions.items
      : [];

  switch (field.type) {
    case "text":
    case "number":
      return (
        <input
          type={field.type}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          readOnly={field.readOnly}
          disabled={isDisabled}
          className={`${baseInputClass} ${errorClass} ${field.readOnly || isDisabled ? "cursor-not-allowed bg-slate-100 text-slate-600" : ""}`}
        />
      );

    case "vin":
      return (
        <input
          type="text"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          maxLength={17}
          placeholder="Enter 17-character  VIN"
          readOnly={field.readOnly}
          className={`${baseInputClass} ${errorClass} font-mono uppercase ${field.readOnly ? "cursor-not-allowed bg-slate-100 text-slate-600" : ""}`}
        />
      );

    case "date":
      return (
        <input
          type="date"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          min={new Date().toISOString().split("T")[0]}
          className={`${baseInputClass} ${errorClass}`}
        />
      );

    case "textarea":
      {
        const maxLength = getTextareaLimit(field);
        const currentLength = String(value ?? "").length;

      return (
        <div>
          <textarea
            value={value ?? ""}
            onChange={(e) =>
              onChange(maxLength ? e.target.value.slice(0, maxLength) : e.target.value)
            }
            maxLength={maxLength}
            placeholder={field.placeholder}
            className={`${baseInputClass} ${errorClass} h-auto min-h-[120px] resize-y py-2.5`}
          />
          {maxLength ? (
            <div className={`mt-1 text-right text-xs font-medium ${getCounterClass(currentLength, maxLength)}`}>
              {currentLength}/{maxLength} characters
            </div>
          ) : null}
        </div>
      );
      }

    case "url":
      return (
        <input
          type="url"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || "https://maps.google.com/..."}
          className={`${baseInputClass} ${errorClass}`}
        />
      );

    case "email":
      return (
        <input
          type="email"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || "email@example.com"}
          readOnly={field.readOnly}
          className={`${baseInputClass} ${errorClass} ${field.readOnly ? "cursor-not-allowed bg-slate-100 text-slate-600" : ""}`}
        />
      );

    case "phone":
      {
        const isSyncedWhatsapp = field.name === "whatsappNumber" && Boolean(form?.whatsappAvailable);

      return (
        <PhoneNumberField
          value={value}
          onChange={onChange}
          error={error}
          placeholder={field.placeholder}
          disabled={isSyncedWhatsapp}
          helperText={isSyncedWhatsapp ? "Using the same mobile number for WhatsApp." : field.description}
        />
      );
      }

    case "select":
      {
        const selectOptions =
          shouldLoadFacetOptions && categoryId
            ? facetOptions
            : field.options || [];
        const mergedOptions = [...selectOptions];
        (field.extraOptions || []).forEach((extraOption) => {
          const extraValue =
            typeof extraOption === "object" && extraOption !== null
              ? extraOption.value
              : extraOption;
          const hasOption = mergedOptions.some((option) => {
            const optionValue =
              typeof option === "object" && option !== null ? option.value : option;
            return String(optionValue).toLowerCase() === String(extraValue).toLowerCase();
          });
          if (!hasOption) mergedOptions.push(extraOption);
        });

        return (
          <ModalSelect
            label={field.label}
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value)}
            className={`${baseInputClass} ${errorClass}`}
          >
            <option value="">
              {field.placeholder || `Select ${field.label ? field.label.toLowerCase() : ""}`}
            </option>
            {mergedOptions.map((option, idx) => {
              const isObject = typeof option === "object" && option !== null;
              const optVal = isObject ? option.value : option;
              const optLabel = isObject ? option.label : option;
              const uniqueKey = isObject
                ? option.value || option.label || idx
                : `${option}-${idx}`;

              return (
                <option key={uniqueKey} value={optVal}>
                  {optLabel}
                </option>
              );
            })}
          </ModalSelect>
        );
      }

    case "yearSelect":
      return (
        <ModalSelect
            label={field.label}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className={`${baseInputClass} ${errorClass}`}
        >
          <option value="">Select year</option>
          {yearOptions.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </ModalSelect>
      );

    case "countrySelect":
      return (
        <ModalSelect
            label={field.label}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className={`${baseInputClass} ${errorClass}`}
        >
          <option value="">Select country</option>
          {GULF_COUNTRY_NAMES.map((country) => (
            <option key={country} value={country}>
              {country}
            </option>
          ))}
        </ModalSelect>
      );

    case "brandSelect":
      return (
        <ModalSelect
          brandSearchCategory={categoryId}
            label={field.label}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          disabled={!categoryId}
          className={`${baseInputClass} ${errorClass} disabled:bg-slate-100`}
        >
          <option value="">Select brand</option>
          {brandOptions.map((brand) => (
            <option key={brand._id} value={brand._id} data-logo={brand.brandLogo?.url || ""}>
              {brand.name}
            </option>
          ))}
          <option value={OTHER_OPTION_VALUE}>Other</option>
        </ModalSelect>
      );

    case "modelSelect":
      return (
        <ModalSelect
            label={field.label}
          loading={Boolean(categoryId && form?.brand && form.brand !== OTHER_OPTION_VALUE && modelOptions.key !== `${categoryId}:${form.brand}`)}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          disabled={!form?.brand}
          className={`${baseInputClass} ${errorClass} disabled:bg-slate-100`}
        >
          <option value="">Select model</option>
          {visibleModelOptions.map((model) => (
            <option key={model._id} value={model._id}>
              {model.name}
            </option>
          ))}
          <option value={OTHER_OPTION_VALUE}>Other</option>
        </ModalSelect>
      );

    case "yesNoSelect":
      return (
        <ModalSelect
            label={field.label}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className={`${baseInputClass} ${errorClass}`}
        >
          <option value="">Select</option>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </ModalSelect>
      );

    case "toggle2":
    case "toggle3":
      return (
        <ModalSelect label={field.label} value={value ?? ""} onChange={(event) => onChange(event.target.value)} className={`${baseInputClass} ${errorClass}`}
          fallback={<ToggleGroupField value={value} onChange={onChange} options={field.options} error={error} />}>
          <option value="">Select</option>
          {(field.options || []).map((option) => <option key={option.value ?? option} value={option.value ?? option}>{option.label ?? option}</option>)}
        </ModalSelect>
      );

    case "colorSwatch":
      return <ColorSwatchField value={value} onChange={onChange} swatches={field.swatches} error={error} />;

    case "toggleSwitch":
      if (view) return <DealerOptionPicker label={field.label} value={Boolean(value)} disabled={isDisabled}
        options={[{ value: true, label: "Yes" }, { value: false, label: "No" }]}
        onPick={(item) => { onChange(item.value); view.advance(); }} />;
  return (
    <ToggleSwitch
      checked={Boolean(value)}
      onChange={onChange}
      label={field.label}
      description={field.description}
    />
  );

    case "variantSelect":
      return (
        <ModalSelect
            label={field.label}
          loading={Boolean(categoryId && form?.brand && form?.catalogModel && form.brand !== OTHER_OPTION_VALUE && form.catalogModel !== OTHER_OPTION_VALUE && variantOptions.key !== `${categoryId}:${form.brand}:${form.catalogModel}`)}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
          disabled={!form?.catalogModel}
          className={`${baseInputClass} ${errorClass} disabled:bg-slate-100`}
        >
          <option value="">Select variant</option>
          {visibleVariantOptions.map((variant) => (
            <option key={variant._id} value={variant.name}>
              {variant.name}
            </option>
          ))}
          <option value={OTHER_OPTION_VALUE}>Other</option>
        </ModalSelect>
      );

    default:
      return null;
  }
};

export default DynamicField;
