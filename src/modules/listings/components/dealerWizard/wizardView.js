import { createContext, useContext } from "react";

export const WizardViewContext = createContext(null);
export const useWizardView = () => useContext(WizardViewContext);

export const sectionHeadings = {
  4: "Vehicle Information", 5: "Vehicle Specifications", 6: "Vehicle Features",
  7: "Vehicle Media", 8: "Vehicle Location", 9: "Pricing",
};

const sellerFields = new Set(["sellerName", "companyName", "mobileNumber", "whatsappNumber", "whatsappAvailable", "contactEmail"]);
export const fieldTabId = (name) => sellerFields.has(name) ? "seller" : ["title", "description"].includes(name) ? "copy" : name;
