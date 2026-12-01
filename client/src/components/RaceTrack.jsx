import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { LanguageSelect, useLanguage, cardName } from "../LanguageContext";
import { createPortal } from "react-dom";
import { useTrackPreview } from "../TrackPreview";
import WinnerReveal from "./WinnerReveal";
import TabletopTrack from "./TabletopTrack";
import { DrawFan, RaceCall } from "./RaceExtras";
import { CrampShockwave, HoofbeatTrail, StreakBanner, suitMarks } from "./RaceEffects";
import "./RaceTrack.css";

const horses = ["clubs", "diamonds", "hearts", "spades"];
const CRAMP_REVEAL_MS = 2050;
const SETBACK_MS = 950;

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
  const { t } = useLanguage();
  const previewTrack = useTrackPreview();
  const totalSteps = Math.max(grid.length - 1, 1);
  const drawnSuit = lastCard?.split("_")[0];
  const [retreatingCard, setRetreatingCard] = useState(null);
  const sourceCards = useRef([]);
  const rails = useRef({});
  const aceDialog = useRef(null);
  const [inspectedSuit, setInspectedSuit] = useState(null);
  const setbackSuit = crampCard?.split("_")[0];
  const isRetreating = Boolean(crampCard && retreatingCard === crampCard);
  const showCrampCard = Boolean(crampCard && !isRetreating);
  const crampCards = grid
    .slice(1)
    .reverse()
    .map((row) => row[4] || "back_of_card");
  const field = horses.map((suit, column) => {
    const row = grid.findIndex((cells) => cells[column] === `${suit}_ace`);
    return { suit, progress: row < 0 ? 0 : totalSteps - row };
  });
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
  const showGates = started && !lastCard;
  const finalFurlong = started && totalSteps > 1 && lead >= totalSteps - 1;
  const streakSuit =
    started &&
    drawnSuit &&
    recentDraws?.length >= 3 &&
    recentDraws.slice(0, 3).every((card) => card.startsWith(drawnSuit + "_"))
      ? drawnSuit
      : null;

  const inspectAce = (suit) => (
    <button
      type="button"
      className="race-lane__name race-lane__inspect"
      aria-label={t("View Ace of {suit}", { suit: t(suit) })}
      onClick={() => {
        setInspectedSuit(suit);
        aceDialog.current.showModal();
      }}
    >
      <span className="race-lane__symbol">{suitMarks[suit]}</span>
      <span>{t(suit)}</span>
      {picks.includes(suit) && (
        <small className="race-lane__pick">{t("Your pick")}</small>
      )}
    </button>
  );

  const setbackBadge = (suit) =>
    isRetreating &&
    suit === setbackSuit && (
      <span
        className="race-lane__setback"
        aria-label={t("{suit} back one length", { suit: t(suit) })}
      >
        −1
      </span>
    );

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
          {" " + t(finalFurlong ? "Final furlong" : "Live track")}
        </span>
      </div>
      <div className="race-track__heading">
        <div>
          <h2>{t("And they’re off!")}</h2>
          <p>{t("Every drawn suit advances its horse one length.")}</p>
        </div>
        {lastCard && hostView && recentDraws?.length ? (
          <DrawFan cards={recentDraws} />
        ) : (
          lastCard && (
            <div className="race-track__draw">
              <span>{t("Last draw")}</span>
              <img
                key={lastCard}
                src={`/Images/${lastCard}.png`}
                alt={cardName(lastCard, t)}
              />
            </div>
          )
        )}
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
          enabled={previewTrack && started}
          standings={Object.fromEntries(
            field.map((horse) => [horse.suit, visibleProgress(horse)]),
          )}
          totalSteps={totalSteps}
          leaders={leaders}
          finalFurlong={finalFurlong}
          setbackSuit={isRetreating ? setbackSuit : undefined}
          winner={winner}
        >
          {(tabletopReady) =>
            tabletopReady ? (
              <div className="tabletop-scorecard">
                {field.map((horse) => {
                  const { suit } = horse;
                  return (
                    <div
                      className={`tabletop-scorecard__lane race-lane--${suit}${leaders.includes(suit) ? " tabletop-scorecard__lane--leader" : ""}`}
                      ref={(node) => {
                        rails.current[suit] = node;
                      }}
                      key={suit}
                    >
                      {inspectAce(suit)}
                      <span className="tabletop-scorecard__distance">
                        {visibleProgress(horse)}/{totalSteps}
                      </span>
                      {setbackBadge(suit)}
                    </div>
                  );
                })}
              </div>
            ) : (
              field.map((horse) => {
                const { suit } = horse;
                const setback = setbackSuit === suit;
                const progress = visibleProgress(horse);
                const fraction = progress / totalSteps;
                const isLeader = started && leaders.includes(suit);
                const wins = winner === `${suit}_ace` && !crampCard;
                return (
                  <div
                    className={`race-lane race-lane--${suit}${isLeader ? " race-lane--leader" : ""}`}
                    key={suit}
                  >
                    {inspectAce(suit)}
                    <div
                      className="race-lane__rail"
                      ref={(node) => {
                        rails.current[suit] = node;
                      }}
                      style={{
                        "--race-progress": fraction,
                        "--finish-stretch": `${Math.min(2 / totalSteps, 1) * 100}%`,
                      }}
                    >
                      <span className="race-lane__finish-stretch" aria-hidden="true" />
                      {wins && (
                        <span className="finish-ribbon" aria-hidden="true">
                          <i />
                          <i />
                        </span>
                      )}
                      {drawnSuit === suit && (
                        <span
                          className="race-lane__flash"
                          key={lastCard}
                          aria-hidden="true"
                        />
                      )}
                      <span className="race-lane__progress" aria-hidden="true" />
                      <div className="race-lane__ticks" aria-hidden="true">
                        {Array.from({ length: totalSteps + 1 }, (_, index) => (
                          <i key={index} />
                        ))}
                      </div>
                      <div
                        className={`race-lane__runner${setback && isRetreating ? " is-retreating" : ""}`}
                        style={{ left: `${fraction * 100}%` }}
                      >
                        {started && drawnSuit === suit && (
                          <HoofbeatTrail key={lastCard} />
                        )}
                        <img
                          src={
                            previewTrack
                              ? `/Images/tabletop/${suit}.jpg`
                              : `/Images/${suit}_ace.png`
                          }
                          alt=""
                        />
                        {setbackBadge(suit)}
                      </div>
                      {showGates && (
                        <div className="starting-gate" aria-hidden="true">
                          <i />
                          <i />
                        </div>
                      )}
                    </div>
                    <span className="race-lane__distance">
                      {progress}/{totalSteps}
                    </span>
                  </div>
                );
              })
            )
          }
        </TabletopTrack>
        <div className="race-track__crampcards" aria-label={t("Track cramp cards")}>
          <span className="race-track__cramp-label">{t("CRAMP CARDS")}</span>
          <div className="race-track__cramp-line">
            {crampCards.map((card, index) => {
              const revealed = card !== "back_of_card";
              const isFlying = showCrampCard && card === crampCard;
              return (
                <div className="race-track__cramp-slot" key={index}>
                  <span className="race-track__link-number">{index + 1}</span>
                  <div
                    className={`race-track__cramp-card${revealed ? " is-revealed" : ""}${isFlying ? " is-flying" : ""}`}
                    ref={(node) => {
                      sourceCards.current[index] = node;
                    }}
                    aria-label={
                      revealed
                        ? t("Link {number}: {card}", {
                            number: index + 1,
                            card: cardName(card, t),
                          })
                        : t("Link {number}: face down", { number: index + 1 })
                    }
                  >
                    <div className="race-track__cramp-card-inner">
                      <img
                        className="race-track__cramp-back"
                        src="/Images/back_of_card.png"
                        alt=""
                      />
                      <img
                        className="race-track__cramp-front"
                        src={`/Images/${card}.png`}
                        alt=""
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <span className="race-track__cramp-end" aria-hidden="true">
            ↗
          </span>
        </div>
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
          sourceIndex={crampCards.indexOf(crampCard)}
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
