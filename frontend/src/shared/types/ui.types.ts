export type ToastType = "success" | "error" | "info" | "warning";

export interface ToastItem {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
}

export interface NavRouteItem {
  path: string;
  label: string;
  badge?: string;
}

export type PartnerSlotLocation =
  | "sidebar_bottom"
  | "dashboard_widgets"
  | "memory_card_actions"
  | "memories_toolbar"
  | "privacy_sections";

export interface PartnerExtensionSlotProps {
  location: PartnerSlotLocation;
  contextData?: Record<string, unknown>;
}
