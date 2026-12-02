import React, { lazy, Suspense, useCallback, useState } from "react";
import { SceneBoundary, useReducedMotion } from "./SceneSupport";
import "./TabletopTrack.css";

const TabletopScene = lazy(() => import("./TabletopScene"));
const emptyLayout = { lanes: [], cramps: [] };

function TabletopSurface({
  staticOnly,
  lanes = [],
  laneNodes,
  sourceCards,
  crampLabel,
  crampDescriptions = [],
  drawLabel,
  drawDescription,
  loadingLabel,
  ...scene
}) {
  const [status, setStatus] = useState("loading");
  const [layout, setLayout] = useState(emptyLayout);
  const ready = status === "ready";
  const loadScene = !staticOnly && status !== "unavailable";
  const onReady = useCallback(() => setStatus("ready"), []);
  const onUnavailable = useCallback(() => setStatus("unavailable"), []);
  const lastDraw = scene.draws?.[0];

  return (
    <div
      className={`tabletop-track ${ready ? "tabletop-track--ready" : "tabletop-track--static"}`}
    >
      {loadScene && (
        <div className="tabletop-track__scene" aria-hidden="true">
          <SceneBoundary onUnavailable={onUnavailable}>
            <Suspense fallback={null}>
              <TabletopScene
                {...scene}
                onLayout={setLayout}
                onReady={onReady}
                onUnavailable={onUnavailable}
              />
            </Suspense>
          </SceneBoundary>
        </div>
      )}
      {loadScene && !ready && (
        <span className="tabletop-track__loading">{loadingLabel}</span>
      )}
      <div className="tabletop-track__lanes">
        {lanes.map(({ suit, leading, progress, content }, index) => (
          <div
            className={`tabletop-lane race-lane--${suit}${leading ? " tabletop-lane--leader" : ""}`}
            key={suit}
            ref={(node) => {
              if (laneNodes) laneNodes.current[suit] = node;
            }}
            style={ready ? layout.lanes[index] : { "--lane-progress": `${progress}%` }}
          >
            {content}
          </div>
        ))}
      </div>
      <div className="tabletop-track__draw" role="img" aria-label={drawDescription}>
        <span className="tabletop-track__draw-label">{drawLabel}</span>
        {!ready && <img src={`/Images/${lastDraw || "back_of_card"}.png`} alt="" />}
      </div>
      {crampDescriptions.length > 0 && (
        <div className="tabletop-track__cramps" role="group" aria-label={crampLabel}>
          <span className="tabletop-track__cramp-label" aria-hidden="true">
            {crampLabel}
          </span>
          <div className="tabletop-track__cramp-slots">
            {crampDescriptions.map((description, index) => {
              const card = scene.crampCards?.[index];
              return (
                <span
                  className={`tabletop-track__cramp-slot${index === scene.flyingIndex ? " is-flying" : ""}`}
                  key={index}
                  role="img"
                  aria-label={description}
                  ref={(node) => {
                    if (sourceCards) sourceCards.current[index] = node;
                  }}
                  style={ready ? layout.cramps[index] : undefined}
                >
                  {!ready && card && card !== "back_of_card" && (
                    <img src={`/Images/${card}.png`} alt="" />
                  )}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function TabletopTrack(props) {
  const reducedMotion = useReducedMotion();
  return (
    <TabletopSurface
      key={String(reducedMotion)}
      staticOnly={reducedMotion}
      {...props}
    />
  );
}
