import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { LanguageSelect, useLanguage, cardName } from "../LanguageContext";
import { createPortal } from "react-dom";
import WinnerReveal from "./WinnerReveal";
import TabletopTrack from "./TabletopTrack";
import { RaceCall } from "./RaceExtras";
import { CrampShockwave, StreakBanner, suitMarks } from "./RaceEffects";
import "./RaceTrack.css";

const horses = ["clubs", "diamonds", "hearts", "spades"];
const CRAMP_REVEAL_MS = 2050;
const SETBACK_MS = 950;
const cardBack = "back_of_card";

function CrampCardSpotlight({ card, sourceCards, sourceIndex }) {
  const { t } = useLanguage();
  const destination = useRef(null);
  const [suit] = card.split("_");

  useLayoutEffect(() => {
    const target = destination.current;
    const source = sourceCards.current[sourceIndex]?.getBoundingClientRect();
    const center = target.getBoundingClientRect();
    if (!source?.width || !center.width) return;

    target.style.setProperty(
      "--flight-x",
      `${source.left + (source.width - center.width) / 2 - center.left}px`,
    );
    target.style.setProperty(
      "--flight-y",
      `${source.top + (source.height - center.height) / 2 - center.top}px`,
    );
    target.style.setProperty("--flight-scale", source.width / center.width);
  }, [sourceCards, sourceIndex]);

  return createPortal(
    <div
      className="cramp-reveal"
      role="status"
      style={{ "--cramp-reveal-duration": `${CRAMP_REVEAL_MS}ms` }}
    >
      <span className="eyebrow cramp-reveal__caption">{t("Cramp card revealed")}</span>
      <div className="cramp-reveal__destination" ref={destination} aria-hidden="true">
        <div className="cramp-reveal__flight">
          <div className="cramp-reveal__flip">
            <img src="/Images/back_of_card.png" alt="" />
            <img className="cramp-reveal__face" src={`/Images/${card}.png`} alt="" />
          </div>
        </div>
      </div>
      <div className="cramp-reveal__caption">
        <h2>{cardName(card, t)}</h2>
        <p>{t("{suit} cramped up. Back one spot.", { suit: t(suit) })}</p>
      </div>
    </div>,
    document.body,
  );
}

export default function RaceTrack({
  grid = [],
  players = [],
  raceWagers,
  lastCard,
  recentDraws,
  started = false,
  picks = [],
  hostView = false,
  winner,
  crampCard,
  onCrampCardEnd,
  onWinnerRevealEnd,
}) {
  const { t, language } = useLanguage();
  const totalSteps = grid.length > 1 ? grid.length - 1 : 7;
  const drawnSuit = lastCard?.split("_")[0];
  const [retreatingCard, setRetreatingCard] = useState(null);
  const sourceCards = useRef([]);
  const rails = useRef({});
  const laneId = useId();
  const aceDialog = useRef(null);
  const [inspectedSuit, setInspectedSuit] = useState(null);
  const setbackSuit = crampCard?.split("_")[0];
  const isRetreating = Boolean(crampCard && retreatingCard === crampCard);
  const showCrampCard = Boolean(crampCard && !isRetreating);
  const crampCards = Array.from(
    { length: totalSteps },
    (_, index) => grid[totalSteps - index]?.[4] || cardBack,
  );
  const flyingIndex = showCrampCard ? crampCards.indexOf(crampCard) : -1;
  const draws = lastCard
    ? hostView && recentDraws?.length
      ? recentDraws
      : [lastCard]
    : [];
  const drawLabel = t(
    draws.length > 1 ? "Recent draws" : lastCard ? "Last draw" : "Draw pile",
  );
  const describeCramp = (card, index) =>
    card === cardBack
      ? t("Link {number}: face down", { number: index + 1 })
      : t("Link {number}: {card}", { number: index + 1, card: cardName(card, t) });
  const field = horses.map((suit, column) => {
    const row = grid.findIndex((cells) => cells[column] === `${suit}_ace`);
    return { suit, progress: row < 0 ? 0 : totalSteps - row };
  });
  const coinCounts =
    raceWagers ??
    Object.fromEntries(
      horses.map((suit) => [
        suit,
        players.reduce((total, player) => {
          const amount = player.bet?.[suit];
          return total + (Number.isSafeInteger(amount) && amount > 0 ? amount : 0);
        }, 0),
      ]),
    );
  const visibleProgress = ({ suit, progress }) =>
    progress + (showCrampCard && setbackSuit === suit ? 1 : 0);
  const lead = Math.max(...field.map(visibleProgress));
  const leaders = lead
    ? field.filter((horse) => visibleProgress(horse) === lead).map(({ suit }) => suit)
    : [];
  const photoFinish = Boolean(
    winner &&
    lead === totalSteps &&
    totalSteps > 1 &&
    field.some(
      ({ suit, progress }) => `${suit}_ace` !== winner && progress === totalSteps - 1,
    ),
  );
  const finalFurlong = started && totalSteps > 1 && lead >= totalSteps - 1;
  const streakSuit =
    started &&
    drawnSuit &&
    recentDraws?.length >= 3 &&
    recentDraws.slice(0, 3).every((card) => card.startsWith(drawnSuit + "_"))
      ? drawnSuit
      : null;

  const lanes = field.map((horse) => {
    const { suit } = horse;
    const progress = visibleProgress(horse);
    const picked = picks.includes(suit);
    const coins = coinCounts[suit] ?? 0;
    const count = coins.toLocaleString(language);
    const wagerDescription = t(
      coins === 1 ? "{count} sip bet on {suit}" : "{count} sips bet on {suit}",
      { count, suit: t(suit) },
    );
    return {
      suit,
      leading: leaders.includes(suit),
      progress: (progress / totalSteps) * 100,
      content: (
        <>
          <button
            type="button"
            className="tabletop-lane__label"
            aria-label={t("View Ace of {suit}", { suit: t(suit) })}
            aria-describedby={`${laneId}-${suit}-distance ${laneId}-${suit}-wagers`}
            onClick={() => {
              setInspectedSuit(suit);
              aceDialog.current.showModal();
            }}
          >
            <span className="tabletop-lane__heading">
              <span className="tabletop-lane__symbol" aria-hidden="true">
                {suitMarks[suit]}
              </span>
              <span className="tabletop-lane__name">{t(suit)}</span>
            </span>
            <span className="tabletop-lane__metrics">
              <span
                id={`${laneId}-${suit}-distance`}
                className="tabletop-lane__distance"
              >
                {progress}/{totalSteps}
              </span>
              {coins > 0 && (
                <span
                  className="tabletop-lane__wager-count"
                  title={wagerDescription}
                  aria-hidden="true"
                >
                  {count}
                </span>
              )}
            </span>
          </button>
          <span className="tally-accessible" id={`${laneId}-${suit}-wagers`}>
            {wagerDescription}
          </span>
          {picked && <small className="tabletop-lane__pick">{t("Your pick")}</small>}
          {isRetreating && suit === setbackSuit && (
            <span
              className="tabletop-lane__setback"
              aria-label={t("{suit} back one length", { suit: t(suit) })}
            >
              −1
            </span>
          )}
        </>
      ),
    };
  });

  useLayoutEffect(() => {
    if ((crampCard || winner) && aceDialog.current.open) aceDialog.current.close();
  }, [crampCard, winner]);

  useEffect(() => {
    if (!crampCard) {
      setRetreatingCard(null);
      return;
    }
    const retreat = window.setTimeout(
      () => setRetreatingCard(crampCard),
      CRAMP_REVEAL_MS,
    );
    const finish = window.setTimeout(onCrampCardEnd, CRAMP_REVEAL_MS + SETBACK_MS);
    return () => {
      window.clearTimeout(retreat);
      window.clearTimeout(finish);
    };
  }, [crampCard, onCrampCardEnd]);
  return (
    <section
      className={`race-track${finalFurlong ? " race-track--final-furlong" : ""}`}
      aria-label={t("Live race positions")}
    >
      <div className="race-track__topline">
        <span className="eyebrow">{t("The racecourse · seven furlongs")}</span>
        <span className="race-track__live">
          <span />
          {" " +
            t(
              finalFurlong
                ? "Final furlong"
                : started
                  ? "Live track"
                  : "Before the off",
            )}
        </span>
      </div>
      <div className="race-track__heading">
        <div>
          <h2>{t(started ? "And they’re off!" : "Waiting at the gates")}</h2>
          <p>{t("Every drawn suit advances its horse one length.")}</p>
        </div>
      </div>
      {started && hostView && (
        <RaceCall
          leaders={leaders}
          nearFinish={lead === totalSteps - 1}
          winner={winner}
          paused={showCrampCard}
        />
      )}
      {streakSuit && <StreakBanner key={streakSuit} suit={streakSuit} />}
      <div className="race-track__course">
        <div className="race-track__scale">
          <span>{t("START")}</span>
          <span>{t("THE COURSE")}</span>
          <span>{t("FINISH")}</span>
        </div>
        <TabletopTrack
          lanes={lanes}
          coinCounts={coinCounts}
          laneNodes={rails}
          loadingLabel={t("Loading…")}
          standings={Object.fromEntries(
            field.map((horse) => [horse.suit, visibleProgress(horse)]),
          )}
          totalSteps={totalSteps}
          leaders={leaders}
          finalFurlong={finalFurlong}
          setbackSuit={isRetreating ? setbackSuit : undefined}
          winner={winner}
          draws={draws}
          drawLabel={drawLabel}
          drawDescription={[drawLabel, ...draws.map((card) => cardName(card, t))].join(
            ". ",
          )}
          crampCards={crampCards}
          crampLabel={t("CRAMP CARDS")}
          crampDescriptions={crampCards.map(describeCramp)}
          flyingIndex={flyingIndex}
          sourceCards={sourceCards}
        />
      </div>
      <div className="race-track__foot">
        <span>{t("FOUR HORSES")}</span>
        <span>{t("ONE FINISH LINE")}</span>
        <span>♠ ♥ ♦ ♣</span>
      </div>
      <dialog
        className="ace-preview club-panel"
        aria-labelledby="ace-preview-title"
        ref={aceDialog}
      >
        <form method="dialog">
          <LanguageSelect />
          <button className="race-toolbar__button" type="submit">
            {t("Close")}
          </button>
        </form>
        {inspectedSuit && (
          <>
            <h2 id="ace-preview-title">
              {t("Ace of {suit}", { suit: t(inspectedSuit) })}
            </h2>
            <img
              src={`/Images/${inspectedSuit}_ace.png`}
              alt={t("Ace of {suit}", { suit: t(inspectedSuit) })}
            />
          </>
        )}
      </dialog>
      {showCrampCard && (
        <CrampCardSpotlight
          key={crampCard}
          card={crampCard}
          sourceCards={sourceCards}
          sourceIndex={flyingIndex}
        />
      )}
      {winner && !crampCard && (
        <WinnerReveal
          key={winner}
          winner={winner}
          photoFinish={photoFinish}
          onComplete={onWinnerRevealEnd}
        />
      )}
      {isRetreating && (
        <CrampShockwave
          key={crampCard}
          sourceCards={sourceCards}
          sourceIndex={crampCards.indexOf(crampCard)}
          rails={rails}
          suit={setbackSuit}
          fraction={
            field.find(({ suit }) => suit === setbackSuit)?.progress / totalSteps || 0
          }
        />
      )}
    </section>
  );
}
