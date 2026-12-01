import { useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Check, Circle, X } from "lucide-react";
import { toast } from "react-toastify";
import { edgeConfigApi } from "@/api/edgeConfig/edgeConfigApi";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { InlineAlert } from "@/components/ui/page-state";
import { WaterLoader } from "@/components/ui/water-loader";
import { getErrorMessage } from "@/lib/errors";
import { PendingRegisterContext, PendingSectionsContext, type PendingSection } from "./pendingChanges";

interface SaveRun {
  labels: string[];
  completed: number;
  startedAt: number;
  status: "running" | "done" | "failed";
  /** Set once the run has ended, so the elapsed time stops counting. */
  finishedAt?: number;
  error?: string;
}

function formatElapsed(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function PendingChangesProvider({ children }: { children: ReactNode }) {
  const [sections, setSections] = useState<Record<string, PendingSection>>({});

  const register = useCallback((id: string, section: PendingSection | null) => {
    setSections((previous) => {
      if (section) return { ...previous, [id]: section };
      if (!(id in previous)) return previous;
      const next = { ...previous };
      delete next[id];
      return next;
    });
  }, []);

  return (
    <PendingRegisterContext.Provider value={register}>
      <PendingSectionsContext.Provider value={sections}>{children}</PendingSectionsContext.Provider>
    </PendingRegisterContext.Provider>
  );
}

/** Saves every changed section of the current page after the user has confirmed. */
export function SaveChangesButton() {
  const sections = useContext(PendingSectionsContext);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [run, setRun] = useState<SaveRun | null>(null);
  const [now, setNow] = useState(0);
  const [checking, setChecking] = useState(false);
  const saving = run?.status === "running";

  useEffect(() => {
    if (!saving) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [saving]);

  const dirty = Object.values(sections)
    .filter((section) => section.dirty)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const invalid = dirty.find((section) => section.error);
  const warnings = dirty.flatMap((section) => (section.warning ? [section.warning] : []));

  // The current device configuration has to be valid before anything is changed.
  const checkThenConfirm = async () => {
    setChecking(true);
    try {
      const result = await edgeConfigApi.testDeviceConfig();
      if (!result.valid) {
        toast.error(`Device config check failed: ${result.message}. Nothing was saved.`);
        return;
      }
      setConfirmOpen(true);
    } catch (error) {
      toast.error(`Device config check failed: ${getErrorMessage(error)}. Nothing was saved.`);
    } finally {
      setChecking(false);
    }
  };

  const saveAll = async () => {
    const startedAt = Date.now();
    setNow(startedAt);
    setRun({ labels: dirty.map((section) => section.label), completed: 0, startedAt, status: "running" });
    let current = "";
    try {
      for (const [index, section] of dirty.entries()) {
        current = section.label;
        await section.save();
        setRun((previous) => previous && { ...previous, completed: index + 1 });
      }
      setRun((previous) => previous && { ...previous, status: "done", finishedAt: Date.now() });
    } catch (error) {
      setRun(
        (previous) =>
          previous && {
            ...previous,
            status: "failed",
            finishedAt: Date.now(),
            error: `Could not save ${current}: ${getErrorMessage(error)}`,
          },
      );
    }
  };

  const step = run ? Math.min(run.completed + 1, run.labels.length) : 0;
  const finished = run !== null && run.status !== "running";

  return (
    <>
      <Button
        onClick={() => void checkThenConfirm()}
        disabled={dirty.length === 0 || saving || checking || invalid !== undefined}
        title={invalid ? `${invalid.label}: ${invalid.error}` : undefined}
      >
        {(saving || checking) && <WaterLoader />}
        {saving ? `Saving (${step}/${run.labels.length})...` : checking ? "Checking..." : "Save"}
      </Button>

      <AlertDialog open={run !== null} onOpenChange={(open) => !open && finished && setRun(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {run?.status === "done"
                ? "Changes applied"
                : run?.status === "failed"
                  ? "Saving failed"
                  : "Applying changes..."}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {run?.status === "done"
                ? "All changes were saved and written to the devices in SEMS."
                : run?.status === "failed"
                  ? run.error
                  : "The settings are written to every device in SEMS. With many devices this can take several minutes. Please keep this page open."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {run && (
            <div className="space-y-3">
              <Progress
                value={(run.completed / run.labels.length) * 100}
                className={saving ? "animate-pulse" : undefined}
              />
              <p className="text-sm text-muted-foreground">
                {saving ? `Step ${step} of ${run.labels.length} - running` : `${run.completed} of ${run.labels.length} saved - took`}{" "}
                {formatElapsed((run.finishedAt ?? now) - run.startedAt)}
              </p>
              <ul className="space-y-1.5 text-sm">
                {run.labels.map((label, index) => (
                  <li key={label} className="flex items-center gap-2">
                    {index < run.completed ? (
                      <Check className="h-4 w-4 text-green-600" />
                    ) : index === run.completed && run.status === "failed" ? (
                      <X className="h-4 w-4 text-red-600" />
                    ) : index === run.completed && saving ? (
                      <WaterLoader className="h-4 w-4" />
                    ) : (
                      <Circle className="h-4 w-4 text-muted-foreground" />
                    )}
                    <span className={index > run.completed ? "text-muted-foreground" : undefined}>{label}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {finished && (
            <AlertDialogFooter>
              <AlertDialogAction>Close</AlertDialogAction>
            </AlertDialogFooter>
          )}
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apply these changes to the whole platform?</AlertDialogTitle>
            <AlertDialogDescription>
              Global device settings are applied to all existing devices and to every device created afterwards. Wrong
              values can cut devices off from SEMS or the IoT Hub, so that they no longer receive any configuration.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="text-sm">
            <p className="font-medium">Changed:</p>
            <ul className="list-disc pl-5 text-muted-foreground">
              {dirty.map((section) => (
                <li key={section.label}>{section.label}</li>
              ))}
            </ul>
          </div>
          {warnings.map((warning) => (
            <InlineAlert key={warning} variant="warning">
              {warning}
            </InlineAlert>
          ))}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void saveAll()}>Yes, save changes</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
