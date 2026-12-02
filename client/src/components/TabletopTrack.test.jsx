import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import TabletopTrack from "./TabletopTrack";

jest.mock("./TabletopScene", () => ({
  __esModule: true,
  default: ({ onReady, onUnavailable, onLayout }) => (
    <>
      <button
        onClick={() => {
          onLayout({
            lanes: [{ left: "25%", top: "50%" }],
            cramps: [{ left: "15%", top: "70%", width: "5%", height: "8%" }],
          });
          onReady();
        }}
      >
        Scene ready
      </button>
      <button onClick={onUnavailable}>Graphics lost</button>
    </>
  ),
}));

test("keeps the tabletop labels during startup and graphics loss, and projects them into the 3D scene", async () => {
  const sourceCards = { current: [] };
  render(
    <TabletopTrack
      lanes={[{ suit: "clubs", progress: 0, content: <button>Clubs 0/7</button> }]}
      sourceCards={sourceCards}
      crampLabel="Cramp cards"
      crampDescriptions={["Link 1: face down"]}
      drawLabel="Last draw"
      drawDescription="Last draw. 2 of clubs"
    />,
  );
  const marker = screen
    .getByRole("button", { name: "Clubs 0/7" })
    .closest(".tabletop-lane");
  expect(marker.closest(".tabletop-track")).toHaveClass("tabletop-track--static");

  fireEvent.click(await screen.findByText("Scene ready"));
  expect(marker.closest(".tabletop-track")).toHaveClass("tabletop-track--ready");
  expect(marker).toHaveStyle({ left: "25%", top: "50%" });
  expect(
    screen.getByRole("img", { name: "Last draw. 2 of clubs" }),
  ).toBeInTheDocument();
  const slot = screen.getByRole("img", { name: "Link 1: face down" });
  expect(slot).toHaveStyle({ left: "15%", top: "70%" });
  expect(sourceCards.current[0]).toBe(slot);

  fireEvent.click(screen.getByText("Graphics lost"));
  expect(marker.closest(".tabletop-track")).toHaveClass("tabletop-track--static");
  expect(screen.queryByText("Scene ready")).not.toBeInTheDocument();
  expect(sourceCards.current[0]).toBe(slot);
});

test("uses the static tabletop when reduced motion is enabled", () => {
  const original = window.matchMedia;
  window.matchMedia = () => ({ matches: true });
  try {
    const { container } = render(<TabletopTrack />);
    expect(container.querySelector(".tabletop-track--static")).toBeInTheDocument();
    expect(screen.queryByText("Scene ready")).not.toBeInTheDocument();
  } finally {
    window.matchMedia = original;
  }
});
