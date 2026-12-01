import React, { createContext, useContext, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

const TrackPreview = createContext(false);
const storageKey = "aceRaceTrack";

export function TrackPreviewProvider({ children }) {
  const { search } = useLocation();
  const requested = new URLSearchParams(search).get("track");
  const [saved, setSaved] = useState(() => {
    try {
      return sessionStorage.getItem(storageKey) === "3d";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (requested !== "3d" && requested !== "2d") return;
    setSaved(requested === "3d");
    try {
      sessionStorage.setItem(storageKey, requested);
    } catch {
      // Keep the choice in memory when browser storage is unavailable.
    }
  }, [requested]);

  const enabled = requested === "3d" || (requested !== "2d" && saved);
  return <TrackPreview.Provider value={enabled}>{children}</TrackPreview.Provider>;
}

export const useTrackPreview = () => useContext(TrackPreview);
