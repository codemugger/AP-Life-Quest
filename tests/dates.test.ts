// Stored moments are UTC; the player sees them in their own time (Singapore: +8).
import { afterEach, describe, expect, it } from "vitest";
import { monthDay, nextReminder, storedDate, storedMs, storedWhen, zonedTime } from "../shared/dates";
import { registerDict, setLang } from "../shared/i18n";
import * as zh from "../src/i18n/zh";

const SG = "Asia/Singapore";

describe("stored moments", () => {
  afterEach(() => setLang("en"));

  it("shows Singapore date and time, also across midnight", () => {
    expect(storedWhen("2026-12-24 17:06:12", SG)).toBe("25 Dec 2026, 1:06 am");
    expect(storedWhen("2026-12-25 04:00:00", SG)).toBe("25 Dec 2026, 12:00 pm");
    expect(storedWhen("2026-12-24 16:00:00", SG)).toBe("25 Dec 2026, 12:00 am");
    expect(storedWhen("2026-12-31 15:59:59", SG)).toBe("31 Dec 2026, 11:59 pm");
    expect(storedWhen("2026-12-24 17:06:12", "America/New_York")).toBe("24 Dec 2026, 12:06 pm");
  });

  it("writes it the Chinese way in Chinese", () => {
    registerDict("zh", zh.ui);
    setLang("zh");
    expect(storedWhen("2026-12-24 17:06:12", SG)).toBe("2026年12月25日 上午1:06");
  });

  it("gives the local calendar date, not the UTC one", () => {
    expect(storedDate("2026-12-24 23:30:00", SG)).toBe("2026-12-25");
    expect(storedDate("2026-12-24 15:59:00", SG)).toBe("2026-12-24");
    expect(storedDate("2026-12-24", SG)).toBe("2026-12-24"); // a plain date stays that date
    expect(storedDate("2026-12-24T17:00:00.000Z", SG)).toBe("2026-12-25");
  });

  it("survives a broken value", () => {
    expect(storedWhen("", SG)).toBe("");
    expect(storedWhen("not a date", SG)).toBe("");
    expect(storedMs("2026-12-24 17:06:12")).toBe(Date.UTC(2026, 11, 24, 17, 6, 12));
  });
});

describe("a birthday typed by hand", () => {
  it("accepts the usual ways to write month and day", () => {
    for (const s of ["03-27", "3-27", "3/27", " 03.27 ", "3 27"]) expect(monthDay(s)).toBe("03-27");
    expect(monthDay("2-29")).toBe("02-29");
  });
  it("refuses what isn't a day", () => {
    for (const s of ["27-03", "2-30", "0-1", "March 27", "", "1990-03-27"]) expect(monthDay(s)).toBe(null);
  });
});

describe("repeating reminders", () => {
  const at = (date: string, time: string, tz = SG) => zonedTime(date, time, tz);
  const next = (from: number, repeat: string, now: number, tz = SG) => {
    const n = nextReminder(from, repeat, now, tz);
    return n === null ? null : new Date(n).toISOString();
  };

  it("monthly on the 31st rings on the last day of shorter months", () => {
    expect(next(at("2027-01-31", "09:00"), "monthly", at("2027-01-31", "10:00"))).toBe("2027-02-28T01:00:00.000Z");
    expect(next(at("2027-01-31", "09:00"), "monthly", at("2027-03-05", "10:00"))).toBe("2027-03-31T01:00:00.000Z");
    // 7 am on the 1st in Singapore is still last month in UTC
    expect(next(at("2027-03-01", "07:00"), "monthly", at("2027-03-01", "08:00"))).toBe(new Date(at("2027-04-01", "07:00")).toISOString());
    expect(next(at("2026-12-15", "09:00"), "monthly", at("2026-12-15", "09:00"))).toBe("2027-01-15T01:00:00.000Z");
  });

  it("daily and weekly keep their clock time and catch up after a long wait", () => {
    expect(next(at("2026-12-24", "20:30"), "daily", at("2026-12-25", "08:00"))).toBe("2026-12-25T12:30:00.000Z");
    expect(next(at("2020-01-01", "20:30"), "daily", at("2026-12-25", "21:00"))).toBe("2026-12-26T12:30:00.000Z");
    expect(next(at("2026-12-01", "08:00"), "weekly", at("2026-12-25", "08:00"))).toBe("2026-12-29T00:00:00.000Z");
    // the clocks change in New York on 14 March 2027: 9 am stays 9 am
    expect(next(at("2027-03-13", "09:00", "America/New_York"), "daily", at("2027-03-13", "10:00", "America/New_York"), "America/New_York")).toBe("2027-03-14T13:00:00.000Z");
  });

  it("one that hasn't rung yet stays, and one that doesn't repeat ends", () => {
    expect(next(at("2027-01-10", "09:00"), "monthly", at("2027-01-01", "09:00"))).toBe("2027-01-10T01:00:00.000Z");
    expect(next(at("2027-01-10", "09:00"), "never", 0)).toBe(null);
  });
});
