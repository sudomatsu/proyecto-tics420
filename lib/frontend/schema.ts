export const UI_ROLES = ["guest", "viewer", "editor", "owner"] as const;

export type UiRole = (typeof UI_ROLES)[number];

export type ScreenKind =
  | "auth"
  | "home"
  | "list"
  | "detail"
  | "form"
  | "settings";

export type UiScreen = {
  id: string;
  name: string;
  route: string;
  kind: ScreenKind;
  purpose: string;
  mvpSource: string;
  rolesAllowed: UiRole[];
  relatedEntityIds: string[];
};

export type UiNavigation = {
  id: string;
  fromScreenId: string;
  toScreenId: string;
  label: string;
  trigger: string;
};

export type MockupBlockType =
  | "header"
  | "nav"
  | "content"
  | "form"
  | "list"
  | "actions"
  | "status";

export type MockupBlock = {
  id: string;
  type: MockupBlockType;
  label: string;
  contents: string[];
};

export type MockupStateId =
  | "default"
  | "empty"
  | "loading"
  | "error"
  | "success";

export type MockupState = {
  id: MockupStateId;
  name: string;
  description: string;
};

export type ScreenMockup = {
  screenId: string;
  title: string;
  layout: MockupBlock[];
  states: MockupState[];
  /** Self-contained HTML document for visual preview (iframe srcdoc). */
  htmlPreview?: string;
};

export type ActionMatrixRow = {
  id: string;
  screenId: string;
  actionLabel: string;
  endpointId: string | null;
  endpointMethod: string | null;
  endpointPath: string | null;
  rolesAllowed: UiRole[];
  mvpSource: string;
};

export type FrontendSpecDocument = {
  explanation: string;
  screens: UiScreen[];
  navigations: UiNavigation[];
  mockups: ScreenMockup[];
  actionMatrix: ActionMatrixRow[];
};

export function isUiRole(value: string): value is UiRole {
  return (UI_ROLES as readonly string[]).includes(value);
}
