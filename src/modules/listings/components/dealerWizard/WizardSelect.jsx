import { useEffect, useState } from "react";
import DealerOptionPicker from "./DealerOptionPicker";
import { pickerImage, slug } from "./wizardAssets";
import { GULF_COUNTRIES } from "../../config/gulfLocations.config";
import { getBrandOptionsApi } from "../../api/catalogApi";
import { useDebouncedSearch } from "./useDebouncedSearch";

export default function WizardSelect({ options, label, value, disabled, loading, onChange, brandSearchCategory, onAdvance }) {
  const remote = useDebouncedSearch();
  const [found, setFound] = useState(null);
  const search = remote.search;
  useEffect(() => {
    if (!brandSearchCategory || !search) return;
    let current = true;
    getBrandOptionsApi({ category: brandSearchCategory, status: "ACTIVE", search }).then((rows) => {
      if (current) setFound({ search, rows });
    }).catch(() => { if (current) setFound({ search, failed: true }); });
    return () => { current = false; };
  }, [brandSearchCategory, search]);
  const key = slug(label);
  const flags = key === "country" || key === "registration-country";
  const model = key === "model" || key === "vehicle-model";
  const searching = brandSearchCategory && search;
  const result = found?.search === search ? found : null;
  const choices = searching && !result?.failed
    ? [...(result?.rows || []).map((row) => ({ value: String(row._id), label: row.name, logo: row.brandLogo?.url })),
      ...options.filter((row) => row.value === "__OTHER__" && String(row.label).toLowerCase().includes(search))]
    : options;
  return <DealerOptionPicker label={label} value={value} disabled={disabled} loading={loading || Boolean(searching && !result)}
    variant={flags ? "flags" : model ? "plain" : undefined} remote={brandSearchCategory ? remote : undefined}
    options={choices.filter((item) => !result?.failed || String(item.label).toLowerCase().includes(search)).map((item) => {
      const country = flags && GULF_COUNTRIES.find(({ name }) => name === item.label);
      return { ...item, image: country ? "https://flagcdn.com/w160/" + country.iso2.toLowerCase() + ".png"
        : item.logo || pickerImage(key, item.label) };
    })}
    onPick={(item) => {
      onChange({ target: { value: item.value } });
      if (item.value !== "__OTHER__" && String(item.value).toLowerCase() !== "other") onAdvance();
    }} />;
}
