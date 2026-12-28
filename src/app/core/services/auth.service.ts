import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, Observable, catchError, finalize, map, of, shareReplay, tap, throwError } from 'rxjs';
import { ApiService } from './api.service';
import { ToastService } from './toast.service';
import { ApiResponse, MeUser } from '../models/lims.models';

export interface LoginRequest {
  userId: string;
  password: string;
  rememberMe: boolean;
  captchaId: string;
  captchaAnswer: string;
}

export interface CaptchaResultDto {
  captchaId: string;
  imageSvg: string;
  expiresOn: string;
}

export interface RegisterRequest {
  companyName: string;
  labin: string;
  registrationType: string;
  state: string;
  firstName: string;
  lastName: string;
  mobileNo: string;
  email: string;
  password: string;
}

export interface OtpSentResult {
  otpId: string;
  sentTo: string;
  expiresOn: string;
}

export interface LoginResult {
  status: 'Success' | 'OTPRequired';
  user?: MeUser;
  otpId?: string;
  sentTo?: string;
  expiresOn?: string;
}

export interface OtpVerifyResult {
  status: 'Success' | 'IncorrectOTP' | 'Expired';
  user?: MeUser;
  attemptsLeft?: number;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly userSubject = new BehaviorSubject<MeUser | null>(null);
  private sessionChecked = false;
  private renewal$?: Observable<boolean>;

  readonly user$ = this.userSubject.asObservable();

  constructor(private readonly api: ApiService, private readonly toast: ToastService) {}

  login(request: LoginRequest): Observable<ApiResponse<LoginResult>> {
    return this.api.post<ApiResponse<LoginResult>>('auth/login', request).pipe(
      tap(result => {
        if (result.response?.status === 'Success' && result.response.user) {
          this.setUser(result.response.user);
        }
      })
    );
  }

  register(request: RegisterRequest): Observable<ApiResponse<OtpSentResult>> {
    return this.api.post<ApiResponse<OtpSentResult>>('auth/register', request);
  }

  verifyOtp(otpId: string, otpValue: string, rememberMe: boolean): Observable<ApiResponse<OtpVerifyResult>> {
    return this.api.post<ApiResponse<OtpVerifyResult>>('auth/verify-otp', { otpId, otpValue, rememberMe }).pipe(
      tap(result => {
        if (result.response?.status === 'Success' && result.response.user) {
          this.setUser(result.response.user);
        }
      })
    );
  }

  resendOtp(otpId: string): Observable<ApiResponse<OtpSentResult>> {
    return this.api.post<ApiResponse<OtpSentResult>>('auth/resend-otp', { otpId });
  }

  forgotPassword(email: string, captchaId: string, captchaAnswer: string): Observable<ApiResponse<string>> {
    return this.api.post<ApiResponse<string>>('auth/forgot-password', { email, captchaId, captchaAnswer });
  }

  /** Single-use image captcha: fetch a fresh one before every login/forgot-password attempt. */
  captcha(): Observable<ApiResponse<CaptchaResultDto>> {
    return this.api.get<ApiResponse<CaptchaResultDto>>('auth/captcha');
  }

  resetPassword(email: string, otpValue: string, newPassword: string): Observable<ApiResponse<string>> {
    return this.api.post<ApiResponse<string>>('auth/reset-password', { email, otpValue, newPassword });
  }

  logout(): Observable<ApiResponse<string>> {
    return this.api.post<ApiResponse<string>>('auth/logout', {}).pipe(
      tap(() => this.clearUser())
    );
  }

  restoreSession(): Observable<boolean> {
    if (this.sessionChecked) return of(!!this.userSubject.value);

    return this.api.get<ApiResponse<MeUser>>('auth/me').pipe(
      map(result => this.acceptUser(result)),
      catchError(() => this.renewSession()),
      catchError(() => {
        this.clearUser();
        return of(false);
      }),
      tap(() => { this.sessionChecked = true; })
    );
  }

  /**
   * The access cookie lasts 15 minutes. This swaps the refresh cookie for a new pair and says whether the user
   * is still signed in. Calls made at the same time share one request, because each refresh cookie works once.
   */
  renewSession(): Observable<boolean> {
    this.renewal$ ??= this.api.post<ApiResponse<MeUser>>('auth/refresh', {}).pipe(
      // Another tab may have renewed a moment ago; then the browser already holds the new cookies
      catchError(() => this.api.get<ApiResponse<MeUser>>('auth/me')),
      map(result => this.acceptUser(result)),
      catchError((error: HttpErrorResponse) => {
        // No answer or a server fault doesn't mean the session ended
        if (!(error.status >= 400 && error.status < 500)) return throwError(() => error);
        if (this.currentUser) this.toast.info('Your session has ended. Please sign in again.', 'Signed out');
        this.clearUser();
        return of(false);
      }),
      finalize(() => { this.renewal$ = undefined; }),
      shareReplay(1)
    );
    return this.renewal$;
  }

  private acceptUser(result: ApiResponse<MeUser>): boolean {
    if (!result.response) {
      this.clearUser();
      return false;
    }
    this.setUser(result.response);
    return true;
  }

  get currentUser(): MeUser | null {
    return this.userSubject.value;
  }

  setUser(user: MeUser): void {
    this.userSubject.next(user);
    this.sessionChecked = true;
  }

  clearUser(): void {
    this.userSubject.next(null);
    this.sessionChecked = true;
  }
}
