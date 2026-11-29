import type { ReactNode } from "react";
import type { PartnerExtensionSlotProps, PartnerSlotLocation } from "../../shared/types";

export type PartnerSlotRenderer = (
  props: PartnerExtensionSlotProps
) => ReactNode;

const partnerSlotRegistry: Partial<
  Record<PartnerSlotLocation, PartnerSlotRenderer[]>
> = {};

/**
 * Permet aux modules développés par la binôme d'enregistrer des composants
 * dans des zones d'extension dédiées sans modifier les pages principales.
 */
export function registerPartnerSlot(
  location: PartnerSlotLocation,
  renderer: PartnerSlotRenderer
): () => void {
  const existing = partnerSlotRegistry[location] || [];
  partnerSlotRegistry[location] = [...existing, renderer];

  return () => {
    const current = partnerSlotRegistry[location] || [];
    partnerSlotRegistry[location] = current.filter((item) => item !== renderer);
  };
}

export function PartnerExtensionSlot({
  location,
  contextData,
}: PartnerExtensionSlotProps) {
  const renderers = partnerSlotRegistry[location];
  if (!renderers || renderers.length === 0) {
    return null;
  }

  return (
    <>
      {renderers.map((render, index) => (
        <div key={`${location}-${index}`} className="lt-partner-slot">
          {render({ location, contextData })}
        </div>
      ))}
    </>
  );
}
