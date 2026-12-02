import React, { useSyncExternalStore } from "react";

const motionQuery = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(callback) {
  const query = window.matchMedia?.(motionQuery);
  query?.addEventListener?.("change", callback);
  return () => query?.removeEventListener?.("change", callback);
}

function prefersReducedMotion() {
  return window.matchMedia?.(motionQuery)?.matches ?? false;
}

export function useReducedMotion() {
  return useSyncExternalStore(subscribeToMotion, prefersReducedMotion);
}

export class SceneBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.warn("The 3D scene could not load.", error);
    this.props.onUnavailable();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
