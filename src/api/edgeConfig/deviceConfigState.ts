import { isAxiosError } from "axios";

// Types for the desired/current device config flow: /{device}/smartems/config/*.
// Hand written because the generated OpenAPI types do not contain these endpoints yet.

export type DeviceConfigSectionName = "lan" | "nat" | "port_forwarding";

export const DEVICE_CONFIG_SECTIONS: readonly DeviceConfigSectionName[] = ["lan", "nat", "port_forwarding"];

export type DeviceConfigStatus = "up_to_date" | "unapplied_changes" | "applying" | "failed";

export type DeviceConfigIface =
  | { dhcp: true }
  | { dhcp: false; ip: string; subnet: string; gw?: string; dns?: string };

export interface LanSectionConfig {
  lan2?: DeviceConfigIface;
  lan3?: DeviceConfigIface;
}

export interface NatRuleConfig {
  name: string;
  extIp: string;
  intIp: string;
}

export interface NatSectionConfig {
  nat_enabled: boolean;
  nat_rules: NatRuleConfig[];
}

export interface PortForwardingRuleConfig {
  name: string;
  interface: "lan1" | "lan2" | "lan3";
  srcPort: number;
  destAddr: string;
  destPort: number;
}

export interface PortForwardingSectionConfig {
  rules: PortForwardingRuleConfig[];
}

export interface DeviceConfigSectionConfigs {
  lan: LanSectionConfig;
  nat: NatSectionConfig;
  port_forwarding: PortForwardingSectionConfig;
}

export interface DeviceConfigChange {
  /** e.g. "rules.0.srcPort", "lan2.ip", "nat_enabled" */
  path: string;
  change: "modified" | "added" | "removed";
  /** Name of the input that changed. */
  field: string | null;
  /** Index in the DESIRED list; null for removed rows. */
  row_index: number | null;
  /** Identity (name) of the rule; also set for removed rows. */
  row_key: string | null;
  /** Value currently on the device (null if added). */
  old: unknown;
  /** Desired value (null if removed). */
  new: unknown;
}

export interface DeviceConfigSectionState<S extends DeviceConfigSectionName = DeviceConfigSectionName> {
  desired: DeviceConfigSectionConfigs[S];
  current: DeviceConfigSectionConfigs[S];
  changed: boolean;
  changes: DeviceConfigChange[];
}

export interface DeviceConfigLastAttempt {
  status: "success" | "failed";
  /** write = could not write to SEMS (nothing activated); device = device failed to apply. */
  phase: "write" | "device" | null;
  error: string | null;
  command_status: string | null;
  rolled_back: boolean | null;
  rollback_error: string | null;
  requested_at: string | null;
  finished_at: string | null;
}

export interface DeviceConfigApply {
  status: "idle" | "applying" | "failed";
  requested_at: string | null;
  written_at: string | null;
  /** Last time the device contacted SEMS; only while applying, null if SEMS can't be reached. */
  last_seen_at: string | null;
  /** How often the device contacts SEMS. */
  poll_interval_seconds: number;
  /** last_seen_at + poll interval: when the device applies the config. In the past if the device is late or offline. */
  next_poll_at: string | null;
  has_newer_changes: boolean;
  last_attempt: DeviceConfigLastAttempt | null;
}

export interface DeviceConfigState {
  device: string;
  state: DeviceConfigStatus;
  has_unapplied_changes: boolean;
  changed_sections: DeviceConfigSectionName[];
  sections: { [S in DeviceConfigSectionName]: DeviceConfigSectionState<S> };
  apply: DeviceConfigApply;
}

export type DeviceConfigSaveResponse = DeviceConfigState & { saved_section: DeviceConfigSectionName };

export type DeviceConfigActivateResponse = DeviceConfigState & {
  apply_now_triggered: boolean;
  apply_now_error: string | null;
};

export interface DeviceConfigValidationError {
  location?: string;
  message: string;
}

/** Schema validation errors (HTTP 400 `{ message, errors: [{ location, message }] }`) of a failed save. */
export function getValidationErrors(error: unknown): DeviceConfigValidationError[] {
  if (!isAxiosError(error)) return [];
  const errors = (error.response?.data as { errors?: unknown } | undefined)?.errors;
  if (!Array.isArray(errors)) return [];
  return errors.filter(
    (e): e is DeviceConfigValidationError => !!e && typeof e === "object" && typeof (e as { message?: unknown }).message === "string",
  );
}
