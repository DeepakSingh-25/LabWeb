import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { Part, unwrapPart } from '../../shared/catalog/api-data';
import { CatalogSearch, CatalogStore } from '../../shared/catalog/catalog-page';
import { TestParameter } from './test-parameter.service';

/** Same lists as Genders and AgeUnits in the API (Lab.Domain/Constants/Constants.cs). */
export const GENDERS = ['All', 'Male', 'Female'] as const;
export const AGE_UNITS = ['Days', 'Months', 'Years'] as const;
export type Gender = typeof GENDERS[number];
export type AgeUnit = typeof AGE_UNITS[number];

/** Average days in one unit; 12 months make a year. */
export const DAYS_IN: Record<AgeUnit, number> = { Days: 1, Months: 365.25 / 12, Years: 365.25 };

interface RangeData {
  id: string;
  parameterId: string;
  gender: Gender;
  /** Completed age, both ends included. Without an end, the range has no upper age. */
  ageFrom: number;
  ageTo: number | null;
  ageUnit: AgeUnit;
  /** At least one of the two; only a maximum reads as "up to 200". */
  minValue: number | null;
  maxValue: number | null;
  /** Null means the limit of the parameter itself applies. */
  criticalLow: number | null;
  criticalHigh: number | null;
}

/** The name is worked out here: "Male, 18 years and above". */
export interface ReferenceRange extends RangeData { name: string; }
export type ReferenceRangeInput = Omit<RangeData, 'id'>;

/** A row of the list: a parameter with its ranges, or without any yet. */
export interface ParameterRanges { parameter: TestParameter; ranges: ReferenceRange[]; }

type Ages = Pick<RangeData, 'ageFrom' | 'ageTo' | 'ageUnit'>;

/** "0 to 28 days", "1 month to 12 years", "18 years and above". */
export function ageText({ ageFrom, ageTo, ageUnit }: Ages): string {
  const split = (age: number): [number, string] =>
    ageUnit === 'Months' && age >= 24 && age % 12 === 0 ? [age / 12, 'year'] : [age, ageUnit.toLowerCase().slice(0, -1)];
  const text = ([amount, unit]: [number, string]): string => `${amount} ${unit}${amount === 1 ? '' : 's'}`;

  const from = split(ageFrom);
  if (ageTo === null) return ageFrom === 0 ? 'All ages' : `${text(from)} and above`;
  const to = split(ageTo);
  if (ageFrom === ageTo) return text(to);
  return from[1] === to[1] || !ageFrom ? `${from[0]} to ${text(to)}` : `${text(from)} to ${text(to)}`;
}

const named = (range: RangeData): ReferenceRange => {
  const age = ageText(range);
  return { ...range, name: `${range.gender === 'All' ? 'Everyone' : range.gender}, ${age === 'All ages' ? 'all ages' : age}` };
};

@Injectable({ providedIn: 'root' })
export class ReferenceRangeService implements CatalogStore<ReferenceRange, ReferenceRangeInput, ParameterRanges> {
  constructor(private readonly api: ApiService) {}

  /** The ranges of a parameter come youngest first, and for one age everyone before men and women. */
  search(search: CatalogSearch): Observable<Part<ParameterRanges>> {
    const start = (range: RangeData): number => range.ageFrom * DAYS_IN[range.ageUnit];
    return this.api.post<ApiResponse<Part<{ parameter: TestParameter; ranges: RangeData[] }>>>('tests/reference-ranges/search', search).pipe(
      unwrapPart(),
      map(({ data, totalCount }) => ({
        data: data.map(({ parameter, ranges }) => ({
          parameter, ranges: ranges.map(named).sort((a, b) => start(a) - start(b) || GENDERS.indexOf(a.gender) - GENDERS.indexOf(b.gender))
        })),
        totalCount
      })));
  }

  save(input: ReferenceRangeInput, id?: string): Observable<ReferenceRange> {
    const request = id
      ? this.api.put<ApiResponse<RangeData>>(`tests/reference-ranges/${id}`, input)
      : this.api.post<ApiResponse<RangeData>>('tests/reference-ranges', input);
    return request.pipe(map(result => named(result.response!)));
  }

  delete(id: string): Observable<unknown> {
    return this.api.delete(`tests/reference-ranges/${id}`);
  }
}
