import { Fragment } from "react";
import type { ReactNode } from "react";
import { LoadingState } from "@/components/ui/page-state";
import PanelHost from "./PanelHost";
import type { OutletTarget } from "./outlets";
import { useContributions, type Contribution } from "./useExtensionUi";

type ExtensionOutletProps = {
  target: OutletTarget;
  placement: "section" | "field-row" | "replace:config" | "replace:page" | "browse";
  /** Passed to each panel as `props.context`; also filters contributions by their `when`. */
  context: object;
  onDataChanged?: () => void;
  /** Single-panel placements: the built-in view, shown when no extension matches or the panel fails. */
  fallback?: ReactNode;
  /** field-row placement: row props (fieldKey, item, updateItem) passed to the panel. */
  extraProps?: Record<string, unknown>;
  /** section placement: shown above the cards, only when at least one extension contributes. */
  header?: ReactNode;
};

export default function ExtensionOutlet({
  target,
  placement,
  context,
  onDataChanged,
  fallback = null,
  extraProps,
  header,
}: ExtensionOutletProps) {
  const { contributions, isLoading } = useContributions(
    target,
    placement,
    context as Record<string, unknown>
  );
  const contextKey = JSON.stringify(context);
  const isReplace = placement.startsWith("replace:") || placement === "browse";

  const render = (c: Contribution, errorFallback: ReactNode) => (
    <PanelHost
      contribution={c}
      contextKey={contextKey}
      onDataChanged={onDataChanged}
      extraProps={extraProps}
      errorFallback={errorFallback}
    />
  );

  if (isReplace) {
    if (placement === "browse" && isLoading) return <LoadingState label="Loading browser..." />;
    const first = contributions[0];
    if (!first) return <>{fallback}</>;
    return render(
      first,
      <>
        <p className="text-sm text-muted-foreground">
          {placement === "browse" ? `${first.label} unavailable` : `${first.label} unavailable, showing the built-in view`}
        </p>
        {fallback}
      </>
    );
  }

  if (placement === "field-row") {
    return (
      <>
        {contributions.map((c) => (
          <Fragment key={`${c.extension}|${c.module}`}>{render(c, null)}</Fragment>
        ))}
      </>
    );
  }

  return (
    <>
      {contributions.length > 0 && header}
      {contributions.map((c) => (
        <Fragment key={`${c.extension}|${c.module}`}>
          <div className="bg-card border rounded-lg p-4 space-y-4">
            <h3 className="text-lg font-semibold">{c.label}</h3>
            {render(c, <p className="text-sm text-muted-foreground">{c.label} unavailable</p>)}
          </div>
        </Fragment>
      ))}
    </>
  );
}
