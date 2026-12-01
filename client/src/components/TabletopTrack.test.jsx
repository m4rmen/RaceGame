import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import TabletopTrack from "./TabletopTrack";

jest.mock("./TabletopScene", () => ({
  __esModule: true,
  default: ({ onReady, onUnavailable }) => (
    <>
      <button onClick={onReady}>Scene ready</button>
      <button onClick={onUnavailable}>Graphics lost</button>
    </>
  ),
}));

const standings = (ready) => <p>{ready ? "Tabletop standings" : "Classic track"}</p>;

test("keeps the classic track while 3D loads and restores it after graphics loss", async () => {
  render(<TabletopTrack enabled>{standings}</TabletopTrack>);
  expect(screen.getByText("Classic track")).toBeInTheDocument();

  fireEvent.click(await screen.findByText("Scene ready"));
  expect(screen.getByText("Tabletop standings")).toBeInTheDocument();

  fireEvent.click(screen.getByText("Graphics lost"));
  expect(screen.getByText("Classic track")).toBeInTheDocument();
  expect(screen.queryByText("Scene ready")).not.toBeInTheDocument();
});

test("uses the classic track when reduced motion is enabled", () => {
  const original = window.matchMedia;
  window.matchMedia = () => ({ matches: true });
  try {
    render(<TabletopTrack enabled>{standings}</TabletopTrack>);
    expect(screen.getByText("Classic track")).toBeInTheDocument();
    expect(screen.queryByText("Scene ready")).not.toBeInTheDocument();
  } finally {
    window.matchMedia = original;
  }
});
