import { HttpErrorResponse } from '@angular/common/http';
import { OperatorFunction, map } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';

/** One part of a long list, and how many match in all. */
export interface Part<T> { data: T[]; totalCount: number; }

/** Takes the data out of the API's envelope. */
export const unwrap = <T>(): OperatorFunction<ApiResponse<T>, T> => map(answer => answer.response as T);

export const unwrapPart = <T>(): OperatorFunction<ApiResponse<Part<T>>, Part<T>> =>
  map(({ response }) => ({ data: response?.data ?? [], totalCount: response?.totalCount ?? 0 }));

/** errorInterceptor shows what the API said, but stays quiet when there was no answer at all. */
export const isOffline = (error: unknown): boolean => (error as HttpErrorResponse)?.status === 0;
