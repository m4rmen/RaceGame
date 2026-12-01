import React, {
  lazy,
  Suspense,
  useCallback,
  useState,
  useSyncExternalStore,
} from "react";
import "./TabletopTrack.css";

const TabletopScene = lazy(() => import("./TabletopScene"));
const motionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(callback) {
  const query = window.matchMedia?.(motionQuery);
  query?.addEventListener?.("change", callback);
  return () => query?.removeEventListener?.("change", callback);
}

function prefersReducedMotion() {
  return window.matchMedia?.(motionQuery)?.matches ?? false;
}

class SceneBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.warn("The 3D track could not load. Using the classic track.", error);
    this.props.onUnavailable();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function PreviewSurface({ children, ...scene }) {
  const [status, setStatus] = useState("loading");
  const ready = status === "ready";
  const onReady = useCallback(() => setStatus("ready"), []);
  const onUnavailable = useCallback(() => setStatus("unavailable"), []);

  return (
    <div className="tabletop-preview">
      {status !== "unavailable" && (
        <div
          className={
            ready ? "tabletop-track" : "tabletop-track tabletop-track--loading"
          }
          aria-hidden="true"
        >
          <SceneBoundary onUnavailable={onUnavailable}>
            <Suspense fallback={null}>
              <TabletopScene
                {...scene}
                onReady={onReady}
                onUnavailable={onUnavailable}
              />
            </Suspense>
          </SceneBoundary>
        </div>
      )}
      {children(ready)}
    </div>
  );
}

export default function TabletopTrack({ enabled, children, ...scene }) {
  const reducedMotion = useSyncExternalStore(subscribeToMotion, prefersReducedMotion);
  if (!enabled || reducedMotion) return children(false);

  return <PreviewSurface {...scene}>{children}</PreviewSurface>;
}
