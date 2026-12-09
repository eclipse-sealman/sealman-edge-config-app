/**
 * All user facing strings of the Device Config flow (banners, buttons, toasts, notes).
 * The repo has no i18n library yet; keeping the copy in one typed catalog makes a later move to one trivial.
 */
export const deviceConfigMessages = {
  banner: {
    upToDate: {
      title: "All changes are up to date.",
      description: "Your device configuration is in sync.",
    },
    unapplied: {
      title: "You have unapplied changes.",
      description: "Click Activate Config to apply them to the device.",
    },
    applying: {
      title: "Currently applying configuration...",
      description: "You can continue to edit and save. Those changes will be applied with the next activation.",
      newerChanges: "You have newer saved changes that are not part of this activation.",
    },
    failed: {
      title: "Configuration activation failed",
      writePhase: "The configuration could not be written to the device management system. Nothing was activated.",
      devicePhase: "The device could not apply the configuration. The previous working configuration was restored.",
      unknownPhase: "The configuration could not be activated.",
      details: "Details",
      commandStatus: (status: string) => `Device command status: ${status}`,
      notRolledBack: "The previous configuration could not be confirmed as restored.",
      rollbackError: (error: string) => `Rollback error: ${error}`,
    },
    offline: "The device is offline. Changes will be applied once the device comes back online.",
    connectionProblem: "Connection problem, retrying...",
  },
  actions: {
    activate: "Activate Config",
    activateAndApplyNow: "Activate and apply now",
    retry: "Retry",
    applyNow: "Apply now",
    save: "Save",
    cancel: "Cancel",
    activateAnyway: "Activate anyway",
  },
  attention: {
    unappliedChangesIcon: "Unapplied changes",
    tabHasChanges: "Has unapplied changes",
  },
  unsavedEditsDialog: {
    title: "Unsaved edits",
    description: "You have edits that are not saved. They will not be activated. Save them first or continue?",
  },
  countdown: {
    label: (remaining: string) => `The device applies the configuration within about ${remaining}`,
    waiting: "Waiting for the device to apply the configuration...",
    lessThanAMinute: "less than a minute",
    minutes: (minutes: number) => `${minutes} min`,
    hoursMinutes: (hours: number, minutes: number) => (minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`),
  },
  toast: {
    saved: "Saved. Click Activate Config to apply it to the device.",
    applied: "Configuration applied",
    activationStarted: "Configuration activation started.",
    applyNowFailed: (error: string) =>
      `The configuration is activated but the device could not be triggered: ${error}. It will be applied at the next scheduled poll.`,
    activateFailed: (error: string) => `Could not activate the configuration: ${error}`,
    activateConflictNothing: "There are no unapplied changes to activate.",
    activateConflictApplying: "The configuration is already being applied.",
    applyNowConflict: "There is no activated configuration waiting to be applied.",
    applyNowFailedRequest: (error: string) => `Could not trigger the device: ${error}`,
  },
  save: {
    failed: (error: string) => `Could not save the configuration: ${error}`,
  },
  load: {
    errorTitle: "Could not load the device configuration",
    loading: "Loading device configuration...",
  },
  changes: {
    removedRules: (count: number) => (count === 1 ? "1 rule removed (not applied yet)" : `${count} rules removed (not applied yet)`),
    removedInterface: (name: string) => `${name} was removed (not applied yet)`,
    currentOnDevice: (value: string) => `Currently on device: ${value}`,
    changedNotApplied: "Changed, not applied yet",
    unsavedEdit: "Unsaved edit",
  },
} as const;
