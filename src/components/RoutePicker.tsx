// ─────────────────────────────────────────────────────────────────────────────
// src/components/RoutePicker.tsx
//
// The route picker on Find a ride and Post a ride: a campus place (a dropdown) and a transit hub
// (four tiles: BBS, KUR, BBI, ISBT), joined by a dotted line, with a swap button that turns
// "campus → hub" into "hub → campus". Every ride and every search has exactly one hub end.
//
// Controlled: the page owns campus, hub and direction, and turns them into from/to.
// ─────────────────────────────────────────────────────────────────────────────

import { TRANSIT_LOCATIONS } from "../utils/alertUtils";
import { placeInfo } from "../utils/rideDisplay";
import { BusIcon, ChevronDownIcon, PlaneIcon, SwapIcon, TrainIcon } from "./ixIcons";

export interface CampusOption {
  value: string; // "" means "Anywhere on campus" (search only)
  label: string;
}

const HUB_NAMES: Record<string, string> = {
  "Bhubaneswar Railway Station": "Bhubaneswar Railway Station",
  "Khurda Road Junction Railway Station": "Khurda Road Junction",
  "Biju Patnaik International Airport": "Biju Patnaik Airport",
  "Baramunda ISBT (BSABT)": "Baramunda ISBT",
};

function HubGlyph({ icon }: { icon?: "train" | "plane" | "bus" }) {
  if (icon === "plane") return <PlaneIcon />;
  if (icon === "bus") return <BusIcon />;
  return <TrainIcon />;
}

export function RoutePicker({
  idPrefix,
  campusOptions,
  campus,
  onCampusChange,
  hub,
  onHubChange,
  hubToCampus,
  onSwap,
  campusPlaceholder,
}: {
  idPrefix: string;
  campusOptions: CampusOption[];
  campus: string;
  onCampusChange: (value: string) => void;
  hub: string; // one of TRANSIT_LOCATIONS
  onHubChange: (value: string) => void;
  hubToCampus: boolean; // false: campus → hub; true: hub → campus
  onSwap: () => void;
  // Post a ride: the campus place must be chosen (no "Anywhere"); the form won't submit until it is.
  campusPlaceholder?: string;
}) {
  const hubInfo = placeInfo(hub);
  const campusId = `${idPrefix}-campus`;

  const campusRow = (first: boolean) => (
    <div className="ix-rp__row" key="campus">
      <span className="ix-rp__rail">
        <span
          className={`ix-rp__marker ${first ? "ix-rp__marker--start" : "ix-rp__marker--end"}`}
          aria-hidden="true"
        />
        {first && <span className="ix-rp__line" aria-hidden="true" />}
        {first && (
          <button type="button" className="ix-swap" aria-label="Swap from and to" onClick={onSwap}>
            <SwapIcon />
          </button>
        )}
      </span>
      <label className="ix-field" htmlFor={campusId}>
        <span className="ix-field__label">{first ? "FROM" : "TO"}</span>
        <select
          id={campusId}
          className="ix-select"
          value={campus}
          required={campusPlaceholder !== undefined}
          onChange={(e) => onCampusChange(e.target.value)}
        >
          {campusPlaceholder !== undefined && (
            <option value="" disabled>
              {campusPlaceholder}
            </option>
          )}
          {campusOptions.map((o) => (
            <option key={o.value || "any"} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <span className="ix-field__icon">
          <ChevronDownIcon />
        </span>
      </label>
    </div>
  );

  const hubRow = (first: boolean) => (
    <div className={`ix-rp__row ix-hub-${hubInfo.hub ?? "kur"}`} key="hub">
      <span className="ix-rp__rail">
        <span
          className={`ix-rp__marker ix-rp__marker--hub ${first ? "ix-rp__marker--start" : "ix-rp__marker--end"}`}
          aria-hidden="true"
        />
        {first && <span className="ix-rp__line" aria-hidden="true" />}
        {first && (
          <button type="button" className="ix-swap" aria-label="Swap from and to" onClick={onSwap}>
            <SwapIcon />
          </button>
        )}
      </span>
      <div className="ix-rp__hub">
        <div className="ix-hubfield" aria-live="polite">
          <span className="ix-hubfield__text">
            <span className="ix-field__label">{first ? "FROM" : "TO"}</span>
            <span className="ix-hubfield__name">{HUB_NAMES[hub] ?? hub}</span>
          </span>
          <span className="ix-hubfield__code">{hubInfo.code}</span>
        </div>
        <div className="ix-hubtiles" role="group" aria-label={first ? "Leaving from" : "Going to"}>
          {TRANSIT_LOCATIONS.map((h) => {
            const info = placeInfo(h);
            return (
              <button
                key={h}
                type="button"
                className={`ix-hubtile ix-hub-${info.hub}`}
                aria-pressed={h === hub}
                aria-label={HUB_NAMES[h] ?? h}
                onClick={() => onHubChange(h)}
              >
                <HubGlyph icon={info.icon} />
                <span aria-hidden="true">{info.code}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  return <div className="ix-rp">{hubToCampus ? [hubRow(true), campusRow(false)] : [campusRow(true), hubRow(false)]}</div>;
}
