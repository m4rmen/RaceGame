import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "../LanguageContext";
import "./RaceEffects.css";

export const suitMarks = { clubs: "♣", diamonds: "♦", hearts: "♥", spades: "♠" };
const confettiMarks = Object.values(suitMarks);

export function HoofbeatTrail() {
  return (
    <span className="hoofbeat-trail" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

export function StreakBanner({ suit }) {
  const { t } = useLanguage();
  return (
    <div className={`race-streak race-lane--${suit}`} role="status">
      <span aria-hidden="true">{suitMarks[suit].repeat(3)}</span>
      {t("{suit} on a tear!", { suit: t(suit) })}
    </div>
  );
}

export function WinnerConfetti() {
  return (
    <div className="winner-confetti" aria-hidden="true">
      {Array.from({ length: 16 }, (_, index) => (
        <i
          key={index}
          style={{
            "--angle": `${index * 22.5}deg`,
            "--fall": `${(index % 4) * 9 + 36}vmin`,
            "--delay": `${(index % 4) * 45}ms`,
          }}
        >
          {confettiMarks[index % confettiMarks.length]}
        </i>
      ))}
    </div>
  );
}

export function measureFlight(source, target, targetFraction = 0.5) {
  if (!source || !target) return null;
  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!from.width || !to.width) return null;
  const x = from.left + from.width / 2;
  const y = from.top + from.height / 2;
  const dx = to.left + to.width * targetFraction - x;
  const dy = to.top + to.height / 2 - y;
  return {
    left: x,
    top: y,
    "--flight-x": `${dx}px`,
    "--flight-y": `${dy}px`,
  };
}

export function FlyingEffect({ path, variant }) {
  if (!path) return null;
  return createPortal(
    <span
      className={`race-flight race-flight--${variant}`}
      style={path}
      aria-hidden="true"
    >
      <i />
    </span>,
    document.body,
  );
}

export function CrampShockwave({ sourceCards, sourceIndex, rails, suit, fraction }) {
  const [path, setPath] = useState(null);

  useLayoutEffect(() => {
    setPath(
      measureFlight(sourceCards.current[sourceIndex], rails.current[suit], fraction),
    );
  }, [sourceCards, sourceIndex, rails, suit, fraction]);

  return <FlyingEffect path={path} variant="cramp" />;
}

export function FinishReplay({ winner, replay }) {
  const { t } = useLanguage();
  const [sequence, setSequence] = useState(0);
  if (!replay) return null;

  const { contenders, frames, length } = replay;
  return (
    <section className="finish-replay" aria-label={t("Final two moves")}>
      <div className="finish-replay__heading">
        <h3>{t("Final two moves")}</h3>
        <button
          type="button"
          className="race-toolbar__button"
          onClick={() => setSequence((current) => current + 1)}
        >
          {t("Watch again")}
        </button>
      </div>
      <div key={sequence}>
        {contenders.map((suit) => (
          <div className={`finish-replay__lane race-lane--${suit}`} key={suit}>
            <span>
              {t(suit)}
              {winner === `${suit}_ace` && (
                <span className="finish-replay__winner" aria-label={t("Race winner")}>
                  {" "}
                  ★
                </span>
              )}
            </span>
            <div className="finish-replay__rail" aria-hidden="true">
              <span
                className="finish-replay__runner"
                style={{
                  "--opening": `${(frames[0][suit] / length) * 100}%`,
                  "--penultimate": `${(frames[1][suit] / length) * 100}%`,
                  "--finish": `${(frames[2][suit] / length) * 100}%`,
                }}
              >
                {suitMarks[suit]}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function RacePoster({ result, round }) {
  const { t } = useLanguage();
  const { winner, highlights } = result;
  const suit = winner.split("_")[0];
  const cramps = highlights?.cramps ?? 0;
  const headline = cramps
    ? t(cramps === 1 ? "Won after one cramp" : "Won after {count} cramps", {
        count: cramps,
      })
    : t(highlights?.photoFinish ? "Won in a photo finish" : "First across the line");
  return (
    <aside className={`race-poster race-lane--${suit}`}>
      <img src={`/Images/${winner}.png`} alt="" />
      <div>
        <span className="eyebrow">{t("Race No. {round}", { round })}</span>
        <h3>{t("Ace of {suit}", { suit: t(suit) })}</h3>
        <p>{headline}</p>
      </div>
    </aside>
  );
}

export function PayoutRow({ className, player, children }) {
  const row = useRef(null);
  const revision = JSON.stringify([player.sent, player.received, player.distributions]);
  const previous = useRef(revision);
  useEffect(() => {
    if (previous.current === revision) return;
    previous.current = revision;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    const target = row.current;
    const animation = target?.animate?.(
      [
        { backgroundColor: "#cfa35064" },
        { backgroundColor: window.getComputedStyle(target).backgroundColor },
      ],
      { duration: 750, easing: "ease-out" },
    );
    return () => animation?.cancel();
  }, [revision]);

  return (
    <tr ref={row} className={className}>
      {children}
    </tr>
  );
}
