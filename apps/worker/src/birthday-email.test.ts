import { describe, expect, it } from "vitest";
import { birthdayEmailDetails } from "./email";
import type { Birthday } from "./types";

const details = (birth_date: string, at: string, timezone = "Europe/London") =>
  birthdayEmailDetails({ person_name: "Charles", birth_date } as Birthday, timezone, new Date(at));

describe("birthday email details", () => {
  it("includes date and countdown for advance reminders", () => {
    const result = details("1980-12-15", "2026-12-01T08:00:00Z");
    expect(result.subject).toBe("Charles's birthday is in 14 days");
    expect(result.intro).toContain("Tuesday, 15 December");
  });
  it("uses today on the birthday", () => {
    expect(details("1980-12-15", "2026-12-15T08:00:00Z").subject).toBe("It's Charles's birthday today");
  });
  it("uses calendar days even for a working-day reminder", () => {
    expect(details("1980-12-07", "2026-12-04T08:00:00Z").subject).toContain("3 days");
  });
  it("handles year rollover and singular day", () => {
    expect(details("1980-01-01", "2026-12-31T08:00:00Z").subject).toContain("in 1 day");
  });
  it("uses the local date", () => {
    expect(details("1980-12-15", "2026-12-14T23:00:00Z", "Europe/Paris").subject).toContain("today");
  });
  it("observes leap birthdays on February 28 in non-leap years", () => {
    expect(details("1980-02-29", "2027-02-28T08:00:00Z").subject).toContain("today");
  });
});
