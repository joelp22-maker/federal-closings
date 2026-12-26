export type DateInput = string | Date;

export interface Holiday {
  name: string;
  /** The date the statute names, e.g. 2027-12-25. */
  legal_date: string;
  /** The day federal employees on a Monday-to-Friday week have off, e.g. 2027-12-24. */
  date: string;
  in_lieu: boolean;
  year: number;
  /** "opm": the date OPM prints in its schedule. "computed": from 5 U.S.C. 6103(a) and the weekend shift. */
  basis: 'opm' | 'computed';
  source: string;
  quote: string;
  document: string;
  page?: string;
}

export interface Closing {
  date: string;
  name: string;
  half_day: boolean;
  source: string;
  quote: string;
  document: string;
  page: string;
}

export interface Day {
  date: string;
  weekday: string;
  open: boolean;
  half_day: boolean;
  reason: null | 'weekend' | 'legal public holiday' | 'closing by executive order';
  name: string | null;
  legal_date?: string;
  basis?: 'opm' | 'computed';
  source?: string;
  quote?: string;
  document?: string;
  /** True for a date outside 2021 to 2099, where only ordered closings and weekends are known. */
  holidays_not_held?: boolean;
}

export interface Options {
  /** false: a full-day closing ordered by the President still counts as a business day. Default true. */
  orderedClosings?: boolean;
}

export function holidays(year: number): Holiday[];
export function closings(year?: number | string): Closing[];
export function day(date: DateInput): Day;
export function isClosed(date: DateInput): boolean;
export function isBusinessDay(date: DateInput, opts?: Options): boolean;
export function addBusinessDays(date: DateInput, n: number, opts?: Options): string;
export function nextBusinessDay(date: DateInput, opts?: Options): string;
export function businessDaysBetween(from: DateInput, to: DateInput, opts?: Options): number;
export function sources(): {
  read: string;
  table: string;
  opm_years: number[];
  documents: { document: string; source: string }[];
};
