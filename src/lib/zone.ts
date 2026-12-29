import { Temporal } from "temporal-polyfill";
import { TIME_ZONE } from "./dates";

/** The UK clock at an exact moment. */
export function toLondon(moment: string | number) {
  const instant =
    typeof moment === "number"
      ? Temporal.Instant.fromEpochMilliseconds(moment)
      : Temporal.Instant.from(moment);
  const local = instant.toZonedDateTimeISO(TIME_ZONE);
  return { date: local.toPlainDate().toString(), minutes: local.hour * 60 + local.minute };
}

/**
 * The exact moment (ms) of a clock time like "2027-03-28T01:30:00". When clocks go
 * forward 01:30 doesn't exist, so it becomes 02:30. When they go back 01:30 happens
 * twice, and this picks the first. Calendar apps do the same.
 */
export function wallToMs(wall: string, zone = TIME_ZONE) {
  return Temporal.PlainDateTime.from(wall).toZonedDateTime(zone).epochMilliseconds;
}

export function msToWall(ms: number, zone = TIME_ZONE) {
  return Temporal.Instant.fromEpochMilliseconds(ms)
    .toZonedDateTimeISO(zone)
    .toPlainDateTime()
    .toString({ smallestUnit: "second" });
}

export function isZone(zone: string) {
  try {
    Temporal.Instant.fromEpochMilliseconds(0).toZonedDateTimeISO(zone);
    return true;
  } catch {
    return false;
  }
}
