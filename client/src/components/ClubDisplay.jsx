import React, { lazy, Suspense, useCallback, useState } from "react";
import { SceneBoundary, useReducedMotion } from "./SceneSupport";
import "./ClubDisplay.css";

const ClubScene = lazy(() => import("./ClubScene"));

function Display({ variant, playerCount, fallback, staticOnly }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onUnavailable = useCallback(() => {
    setFailed(true);
    setReady(false);
  }, []);

  return (
    <div className={`club-display club-display--${variant}`} aria-hidden="true">
      {!ready && <div className="club-display__fallback">{fallback}</div>}
      {!staticOnly && !failed && (
        <div className={`club-display__canvas${ready ? " is-ready" : ""}`}>
          <SceneBoundary onUnavailable={onUnavailable}>
            <Suspense fallback={null}>
              <ClubScene
                variant={variant}
                playerCount={playerCount}
                onReady={onReady}
                onUnavailable={onUnavailable}
              />
            </Suspense>
          </SceneBoundary>
        </div>
      )}
    </div>
  );
}

export default function ClubDisplay(props) {
  const reducedMotion = useReducedMotion();
  return <Display key={String(reducedMotion)} staticOnly={reducedMotion} {...props} />;
}
