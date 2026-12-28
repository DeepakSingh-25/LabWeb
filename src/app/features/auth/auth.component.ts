import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, QueryList, ViewChildren } from '@angular/core';
import { FormBuilder, Validators } from '@angular/forms';
import { inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService, OtpSentResult, RegisterRequest } from '../../core/services/auth.service';

type AuthMode = 'login' | 'signup' | 'forgot';
/**
 * identifier  — login/signup: just the identifier (login) or the full sign-up form (signup)
 * password    — login only: password + captcha, behind an identity chip
 * otp         — shared 6-digit code box: signup email verification AND login's OTPRequired step
 * forgotRequest — forgot: identifier + captcha, "Send code"
 * forgotReset   — forgot: 6-digit code + new password, shares the OTP box logic with `otp`
 */
type AuthStep = 'identifier' | 'password' | 'otp' | 'forgotRequest' | 'forgotReset';

/** The server's own error envelope, as read everywhere else in this app (see error.interceptor.ts). */
interface AuthErrorShape {
  status?: number;
  error?: { error?: string; description?: string };
  message?: string;
}

/** The handful of fields a shake animation can be asked of; see `shake()`. */
type ShakeTarget = 'identifierShake' | 'passwordShake' | 'captchaShake' | 'otpShake';

const OTP_LENGTH = 6;
const RESET_RESEND_SECONDS = 60;
/** Same character set the server's password pattern accepts. */
const PASSWORD_ALLOWED = /^[A-Za-z\d@$!%*?&#]*$/;

@Component({
  selector: 'app-auth',
  standalone: false,
  templateUrl: './auth.component.html',
  styleUrl: './auth.component.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class AuthComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  /** Login, signup and forgot are separate routes, so moving between them builds a new component.
   * A message that must survive that move (password reset done, account created) waits here, and so
   * does the new account's email, so it need not be typed again. */
  private static pendingNotice = '';
  private static pendingUserId = '';

  /** Illustration on the brand panel. The normal range fills 25-75% of the track, so
   * position = 25 + 50 * (value - low) / (high - low). */
  readonly sampleReport = [
    { name: 'Haemoglobin', value: '13.8', unit: 'g/dL', low: '13', high: '17', position: 35, isHigh: false },
    { name: 'White cells', value: '11.9', unit: '×10³/µL', low: '4', high: '11', position: 81.4, isHigh: true },
    { name: 'Platelets', value: '268', unit: '×10³/µL', low: '150', high: '410', position: 47.7, isHigh: false }
  ];

  mode: AuthMode = 'login';
  step: AuthStep = 'identifier';
  loading = false;
  errorMessage = '';
  successMessage = '';
  /** A 423 (account locked) reply gets its own amber banner, distinct from a red validation error. */
  lockedMessage = '';
  otpId = '';
  sentTo = '';
  otpAttemptsLeft: number | null = null;
  showPassword = false;

  // ----- shake-on-error flags -----
  identifierShake = false;
  passwordShake = false;
  captchaShake = false;
  otpShake = false;

  // ----- captcha (login password step + forgot request step) -----
  captchaId: string | null = null;
  captchaSvg: string | null = null;
  captchaLoading = false;
  private captchaSub?: Subscription;
  private captchaExpiryTimer?: ReturnType<typeof setTimeout>;

  // ----- 6-digit OTP boxes, shared by the `otp` and `forgotReset` steps -----
  otpDigits: string[] = Array(OTP_LENGTH).fill('');
  @ViewChildren('otpBox') otpBoxes?: QueryList<ElementRef<HTMLInputElement>>;
  private otpAutoSubmitTimer?: ReturnType<typeof setTimeout>;

  // ----- resend cooldown on the forgot/reset step -----
  resendCooldown = 0;
  private cooldownTimer?: ReturnType<typeof setInterval>;

  readonly registrationTypes = ['Regular', 'Composition', 'SEZ', 'Unregistered'];
  readonly states = [
    'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
    'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu',
    'Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
    'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
    'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
    'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
    'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'
  ];

  readonly loginForm = this.fb.nonNullable.group({
    userId: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.maxLength(128)]],
    captchaAnswer: ['', [Validators.required]],
    rememberMe: [true]
  });

  readonly signupForm = this.fb.nonNullable.group({
    companyName: ['', [Validators.required, Validators.maxLength(100)]],
    labin: ['', [Validators.required, Validators.pattern(/^[0-3][0-9][A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/)]],
    registrationType: ['', Validators.required],
    state: ['', Validators.required],
    firstName: ['', [Validators.required, Validators.maxLength(50)]],
    lastName: ['', [Validators.required, Validators.maxLength(50)]],
    mobileNo: ['', [Validators.required, Validators.pattern(/^[6-9][0-9]{9}$/)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/)]],
    confirmPassword: ['', Validators.required]
  });

  readonly otpForm = this.fb.nonNullable.group({
    otpValue: ['', [Validators.required, Validators.pattern(/^[0-9]{6}$/)]],
    rememberMe: [true]
  });

  readonly recoveryForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    captchaAnswer: ['', [Validators.required]]
  });
  readonly resetForm = this.fb.nonNullable.group({
    otpValue: ['', [Validators.required, Validators.pattern(/^[0-9]{6}$/)]],
    newPassword: ['', [Validators.required, Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/)]],
    confirmPassword: ['', Validators.required]
  });

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
    route: ActivatedRoute
  ) {
    this.mode = route.snapshot.data['mode'] === 'signup' ? 'signup' : route.snapshot.data['mode'] === 'forgot' ? 'forgot' : 'login';
    this.step = this.mode === 'forgot' ? 'forgotRequest' : 'identifier';
  }

  ngOnInit(): void {
    this.successMessage = AuthComponent.pendingNotice;
    AuthComponent.pendingNotice = '';
    if (AuthComponent.pendingUserId) this.loginForm.controls.userId.setValue(AuthComponent.pendingUserId);
    AuthComponent.pendingUserId = '';
    if (this.step === 'forgotRequest') this.loadCaptcha();
  }

  ngOnDestroy(): void {
    this.stopCaptcha();
    clearTimeout(this.otpAutoSubmitTimer);
    clearInterval(this.cooldownTimer);
  }

  get isSignup(): boolean { return this.mode === 'signup'; }
  get isForgot(): boolean { return this.mode === 'forgot'; }
  get isOtpStep(): boolean { return this.step === 'otp'; }
  get isForgotResetStep(): boolean { return this.step === 'forgotReset'; }
  get formTitle(): string { return this.isSignup ? 'Create your lab account' : 'Welcome back'; }
  get identifierInitial(): string {
    const typed = this.loginForm.controls.userId.value.trim();
    return (typed ? typed.charAt(0) : 'U').toUpperCase();
  }
  get captchaSrc(): string {
    return this.captchaSvg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(this.captchaSvg) : '';
  }

  switchMode(mode: AuthMode): void {
    this.mode = mode;
    this.step = mode === 'forgot' ? 'forgotRequest' : 'identifier';
    this.clearMessages();
    this.stopCaptcha();
    this.router.navigate(['/auth', mode], { replaceUrl: true });
    if (this.step === 'forgotRequest') this.loadCaptcha();
  }

  // ===== login: identifier step =====
  nextIdentifier(): void {
    this.clearMessages();
    if (this.loginForm.controls.userId.invalid) {
      this.loginForm.controls.userId.markAsTouched();
      this.shake('identifierShake');
      return;
    }
    this.step = 'password';
    this.loadCaptcha();
    this.cdr.detectChanges();
    setTimeout(() => document.getElementById('loginPassword')?.focus(), 50);
  }

  /** The "Change" link on the password step: back to the identifier, nothing else kept. */
  changeIdentifier(): void {
    if (this.loading) return;
    this.stopCaptcha();
    this.loginForm.patchValue({ password: '', captchaAnswer: '' });
    this.showPassword = false;
    this.clearMessages();
    this.step = 'identifier';
    this.cdr.detectChanges();
  }

  // ===== login: password + captcha step =====
  submitPassword(): void {
    if (this.loading) return;
    this.clearMessages();
    if (this.loginForm.controls.password.invalid) {
      this.loginForm.controls.password.markAsTouched();
      this.shake('passwordShake');
      return;
    }
    if (this.loginForm.controls.captchaAnswer.invalid) {
      this.loginForm.controls.captchaAnswer.markAsTouched();
      this.shake('captchaShake');
      return;
    }
    this.loading = true;
    const { userId, password, captchaAnswer, rememberMe } = this.loginForm.getRawValue();
    this.auth.login({ userId, password, rememberMe, captchaId: this.captchaId || '', captchaAnswer }).subscribe({
      next: result => {
        this.loading = false;
        const response = result.response;
        if (!response) {
          this.errorMessage = result.error || 'Login failed.';
          this.shake('passwordShake');
          this.loadCaptcha();
        } else if (response.status === 'Success') {
          this.cdr.detectChanges();
          this.router.navigateByUrl('/dashboard');
          return;
        } else {
          this.startOtp({ otpId: response.otpId!, sentTo: response.sentTo || '', expiresOn: response.expiresOn || '' });
        }
        this.cdr.detectChanges();
      },
      error: error => this.handleCaptchaStepError(error)
    });
  }

  // ===== signup / login shared: OTP verification step =====
  verifyOtp(): void {
    if (this.loading) return;
    this.clearMessages();
    if (this.otpForm.invalid) {
      this.otpForm.markAllAsTouched();
      this.shake('otpShake');
      return;
    }
    this.loading = true;
    const { otpValue, rememberMe } = this.otpForm.getRawValue();
    this.auth.verifyOtp(this.otpId, otpValue, rememberMe).subscribe({
      next: result => {
        this.loading = false;
        const response = result.response;
        if (!response) this.errorMessage = result.error || 'OTP verification failed.';
        else if (response.status === 'Success') {
          // No user in the reply: a new account was created, and its owner signs in themselves
          if (response.user) this.router.navigateByUrl('/dashboard');
          else this.toLoginAfterSignup();
          this.cdr.detectChanges();
          return;
        }
        else if (response.status === 'IncorrectOTP') {
          this.otpAttemptsLeft = response.attemptsLeft ?? null;
          this.errorMessage = `Incorrect code${this.otpAttemptsLeft === null ? '.' : `. ${this.otpAttemptsLeft} attempts left.`}`;
          this.shake('otpShake');
          this.resetOtpDigits();
        } else {
          this.errorMessage = 'This code has expired. Please request a new one.';
          this.shake('otpShake');
        }
        this.cdr.detectChanges();
      },
      error: error => this.handleError(error)
    });
  }

  private toLoginAfterSignup(): void {
    const notice = 'Your account is ready. Sign in to continue.';
    if (this.isSignup) {
      AuthComponent.pendingNotice = notice;
      AuthComponent.pendingUserId = this.signupForm.controls.email.value.trim();
      this.switchMode('login');
    } else {
      // Already on the login page (a signup finished later): same component, so nothing to carry over
      this.loginForm.patchValue({ password: '', captchaAnswer: '' });
      this.backToCredentials();
    }
    this.successMessage = notice;
  }

  resendOtp(): void {
    if (!this.otpId || this.loading) return;
    this.clearMessages();
    this.loading = true;
    this.auth.resendOtp(this.otpId).subscribe({
      next: result => {
        this.loading = false;
        if (result.response) this.startOtp(result.response, 'A new verification code was sent.');
        else {
          this.errorMessage = result.error || 'Unable to resend the code.';
          this.cdr.detectChanges();
        }
      },
      error: error => this.handleError(error)
    });
  }

  /** "Use a different account" on the OTP step: start over at the identifier. */
  backToCredentials(): void {
    this.step = 'identifier';
    this.otpId = '';
    this.resetOtpDigits();
    this.clearMessages();
  }

  // ===== signup / login identifier step submit =====
  submitCredentials(): void {
    this.clearMessages();
    if (this.isSignup) {
      if (this.signupForm.invalid) {
        this.signupForm.markAllAsTouched();
        this.focusFirstInvalid();
        return;
      }
      if (this.signupForm.controls.password.value !== this.signupForm.controls.confirmPassword.value) {
        this.signupForm.controls.confirmPassword.markAsTouched();
        this.focusFirstInvalid();
        return;
      }

      const { confirmPassword, ...formValue } = this.signupForm.getRawValue();
      this.loading = true;
      this.auth.register(formValue as RegisterRequest).subscribe({
        next: result => {
          this.loading = false;
          if (result.response) this.startOtp(result.response);
          else {
            this.errorMessage = result.error || 'Unable to create your account.';
            this.cdr.detectChanges();
            this.revealAlert();
          }
        },
        error: error => this.handleError(error)
      });
      return;
    }

    this.nextIdentifier();
  }

  // ===== forgot password: request step (identifier + captcha) =====
  requestReset(): void {
    if (this.loading) return;
    this.clearMessages();
    if (this.recoveryForm.controls.email.invalid) {
      this.recoveryForm.controls.email.markAsTouched();
      this.shake('identifierShake');
      return;
    }
    if (this.recoveryForm.controls.captchaAnswer.invalid) {
      this.recoveryForm.controls.captchaAnswer.markAsTouched();
      this.shake('captchaShake');
      return;
    }
    this.loading = true;
    const { email, captchaAnswer } = this.recoveryForm.getRawValue();
    this.auth.forgotPassword(email, this.captchaId || '', captchaAnswer).subscribe({
      next: result => {
        this.loading = false;
        if (result.response) {
          this.successMessage = result.response;
          this.toForgotReset();
        } else {
          this.errorMessage = result.error || 'Unable to request a code.';
          this.shake('captchaShake');
          this.loadCaptcha();
        }
        this.cdr.detectChanges();
      },
      error: error => this.handleCaptchaStepError(error)
    });
  }

  private toForgotReset(): void {
    this.stopCaptcha();
    this.resetForm.reset({ otpValue: '', newPassword: '', confirmPassword: '' });
    this.resetOtpDigits();
    this.step = 'forgotReset';
    this.cdr.detectChanges();
    this.focusFirstOtpBox();
    this.startResendCooldown(RESET_RESEND_SECONDS);
  }

  // ===== forgot password: reset step (OTP + new password) =====
  submitReset(): void {
    if (this.loading) return;
    this.clearMessages();
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      if (this.resetForm.controls.otpValue.invalid) {
        this.shake('otpShake');
        this.focusFirstOtpBox();
      } else {
        this.focusFirstInvalid();
      }
      return;
    }
    const { otpValue, newPassword, confirmPassword } = this.resetForm.getRawValue();
    if (newPassword !== confirmPassword) {
      this.resetForm.controls.confirmPassword.markAsTouched();
      this.focusFirstInvalid();
      return;
    }
    this.loading = true;
    this.auth.resetPassword(this.recoveryForm.controls.email.value, otpValue, newPassword).subscribe({
      next: result => {
        this.loading = false;
        if (result.response) {
          AuthComponent.pendingNotice = result.response;
          this.switchMode('login');
          this.successMessage = result.response;
        } else {
          this.errorMessage = result.error || 'Unable to reset password.';
          this.shake('otpShake');
        }
        this.cdr.detectChanges();
      },
      error: error => this.handleError(error)
    });
  }

  /** A resend needs a fresh captcha, so it goes back through the request step rather than calling the API directly. */
  resendResetCode(): void {
    if (this.resendCooldown > 0 || this.loading) return;
    this.clearMessages();
    this.recoveryForm.controls.captchaAnswer.reset('');
    this.step = 'forgotRequest';
    this.loadCaptcha();
    this.cdr.detectChanges();
  }

  /** Only once the field has been left (or submitted): no red text while someone is still typing. */
  hasError(control: { invalid: boolean; touched: boolean }): boolean {
    return control.invalid && control.touched;
  }

  passwordMismatch(password: { value: string }, confirm: { value: string; touched: boolean }): boolean {
    return confirm.touched && confirm.value !== '' && confirm.value !== password.value;
  }

  /** The live checklist under a new-password field. Together the rules match the form's pattern. */
  passwordChecks(value: string): { label: string; met: boolean }[] {
    return [
      { label: '8 or more characters', met: value.length >= 8 },
      { label: 'Upper and lower case', met: /[a-z]/.test(value) && /[A-Z]/.test(value) },
      { label: 'A number', met: /\d/.test(value) },
      { label: 'A symbol: @$!%*?&#', met: /[@$!%*?&#]/.test(value) }
    ];
  }

  passwordError(value: string): string {
    if (!value) return 'Enter a password.';
    if (!PASSWORD_ALLOWED.test(value)) return 'Use only letters, numbers and these symbols: @$!%*?&#';
    return 'This password is missing something from the list below.';
  }

  // ===== 6-digit OTP boxes: shared by the `otp` and `forgotReset` steps =====
  /** A box is known by its place, not by its digit. Otherwise Angular moves and rebuilds the boxes
   * while someone types, which shows digits twice and loses the cursor. */
  trackByPosition(index: number): number {
    return index;
  }

  onOtpDigitInput(index: number, evt: Event): void {
    const input = evt.target as HTMLInputElement;
    const typed = input.value.replace(/[^0-9]/g, '');
    // A phone's autofill puts the whole code into one box
    if (typed.length >= OTP_LENGTH) {
      this.fillOtp(typed);
      return;
    }
    const value = typed.slice(-1);
    input.value = value;
    this.otpDigits[index] = value;
    this.syncOtpControl();
    if (value && index < OTP_LENGTH - 1) {
      this.otpBoxes?.toArray()[index + 1]?.nativeElement.focus();
    }
    this.maybeAutoSubmitOtp();
  }

  onOtpDigitKeydown(index: number, evt: KeyboardEvent): void {
    const boxes = this.otpBoxes?.toArray() ?? [];
    if (evt.key === 'Backspace') {
      // Every press removes one digit and leaves the cursor there, ready for the right one
      evt.preventDefault();
      const target = this.otpDigits[index] || index === 0 ? index : index - 1;
      this.otpDigits[target] = '';
      if (boxes[target]) boxes[target].nativeElement.value = '';
      this.syncOtpControl();
      clearTimeout(this.otpAutoSubmitTimer);
      boxes[target]?.nativeElement.focus();
    } else if (evt.key === 'ArrowLeft' || evt.key === 'ArrowRight') {
      evt.preventDefault();
      boxes[index + (evt.key === 'ArrowLeft' ? -1 : 1)]?.nativeElement.focus();
    }
  }

  onOtpDigitPaste(evt: ClipboardEvent): void {
    evt.preventDefault();
    const digits = (evt.clipboardData?.getData('text') || '').replace(/[^0-9]/g, '');
    if (digits) this.fillOtp(digits);
  }

  private fillOtp(digits: string): void {
    const text = digits.slice(0, OTP_LENGTH);
    this.otpDigits = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < text.length; i++) this.otpDigits[i] = text[i];
    this.otpBoxes?.forEach((ref, i) => (ref.nativeElement.value = this.otpDigits[i] || ''));
    this.syncOtpControl();
    this.otpBoxes?.toArray()[text.length - 1]?.nativeElement.focus();
    this.maybeAutoSubmitOtp();
  }

  private syncOtpControl(): void {
    const joined = this.otpDigits.join('');
    if (this.step === 'otp') this.otpForm.controls.otpValue.setValue(joined);
    else if (this.step === 'forgotReset') this.resetForm.controls.otpValue.setValue(joined);
  }

  /** Autosubmit ~100ms after the last box fills. On the reset step this only fires once a new
   * password has been typed too, so filling the code first never surfaces "required" errors on
   * fields the person has not reached yet. */
  private maybeAutoSubmitOtp(): void {
    const full = this.otpDigits.every(d => d !== '');
    if (!full) return;
    clearTimeout(this.otpAutoSubmitTimer);
    this.otpAutoSubmitTimer = setTimeout(() => {
      if (this.step === 'otp') {
        this.verifyOtp();
      } else if (
        this.step === 'forgotReset' &&
        this.resetForm.controls.newPassword.value &&
        this.resetForm.controls.confirmPassword.value
      ) {
        this.submitReset();
      }
    }, 120);
  }

  private resetOtpDigits(): void {
    this.otpDigits = Array(OTP_LENGTH).fill('');
    this.otpBoxes?.forEach(ref => (ref.nativeElement.value = ''));
    this.focusFirstOtpBox();
  }

  private focusFirstOtpBox(): void {
    this.otpBoxes?.first?.nativeElement.focus();
  }

  /** After a failed submit, take the person to the first field that needs fixing. */
  private focusFirstInvalid(): void {
    this.cdr.detectChanges();
    this.host.nativeElement
      .querySelector<HTMLElement>('form input.ng-invalid, form select.ng-invalid, form input.is-invalid')
      ?.focus();
  }

  /** The sign-up form is taller than the screen; bring a server message at its top into view. */
  private revealAlert(): void {
    this.host.nativeElement.querySelector('.alert')?.scrollIntoView({ block: 'nearest' });
  }

  // ===== captcha: login password step + forgot request step =====
  loadCaptcha(keepMessage = false): void {
    if (this.step !== 'password' && this.step !== 'forgotRequest') return;
    this.stopCaptcha();
    // reset, not setValue: a new picture should not start out marked as an error
    this.loginForm.controls.captchaAnswer.reset('');
    this.recoveryForm.controls.captchaAnswer.reset('');
    if (!keepMessage) this.clearMessages();
    this.captchaLoading = true;
    this.captchaSub = this.auth.captcha().subscribe({
      next: result => {
        this.captchaLoading = false;
        this.captchaId = result.response?.captchaId ?? null;
        this.captchaSvg = result.response?.imageSvg ?? null;
        const expiresOn = result.response?.expiresOn;
        if (expiresOn) {
          const ms = Math.max(30000, (Date.parse(expiresOn) - Date.now()) || 0);
          this.captchaExpiryTimer = setTimeout(() => this.loadCaptcha(true), ms);
        }
        this.cdr.detectChanges();
      },
      error: () => {
        this.captchaLoading = false;
        this.captchaId = null;
        this.captchaSvg = null;
        this.errorMessage = 'Could not load the captcha. Use the refresh button.';
        this.cdr.detectChanges();
      }
    });
  }

  private stopCaptcha(): void {
    clearTimeout(this.captchaExpiryTimer);
    this.captchaSub?.unsubscribe();
    this.captchaSub = undefined;
    this.captchaLoading = false;
  }

  // ===== resend cooldown (forgot/reset step) =====
  private startResendCooldown(seconds: number): void {
    clearInterval(this.cooldownTimer);
    this.resendCooldown = seconds;
    this.cooldownTimer = setInterval(() => {
      this.resendCooldown = Math.max(0, this.resendCooldown - 1);
      if (this.resendCooldown === 0) clearInterval(this.cooldownTimer);
      this.cdr.detectChanges();
    }, 1000);
  }

  private startOtp(result: OtpSentResult, message = ''): void {
    this.otpId = result.otpId;
    this.sentTo = result.sentTo;
    this.otpForm.reset({ otpValue: '', rememberMe: this.loginForm.controls.rememberMe.value });
    this.resetOtpDigits();
    this.step = 'otp';
    this.successMessage = message;
    this.cdr.detectChanges();
    this.focusFirstOtpBox();
  }

  /** Login/forgot-password errors: the captcha just died either way, so always fetch a fresh one.
   * A 423 reply gets the amber "locked" banner instead of the usual red error. */
  private handleCaptchaStepError(error: AuthErrorShape): void {
    this.loading = false;
    if (error.status === 423) {
      this.lockedMessage = error.error?.error || error.error?.description || 'Your account is locked. Try again later.';
    } else {
      this.errorMessage = error.error?.error || error.error?.description || error.message || 'Unable to reach the server.';
    }
    // the error envelope here carries no machine-readable code to say *why* it failed (bad
    // password vs. wrong captcha), so the captcha row — always dead on any reply — is what shakes
    this.shake('captchaShake');
    this.loadCaptcha(true);
    this.cdr.detectChanges();
  }

  private handleError(error: AuthErrorShape): void {
    this.loading = false;
    this.errorMessage = error.error?.error || error.error?.description || error.message || 'Unable to reach the server.';
    this.cdr.detectChanges();
    this.revealAlert();
  }

  private clearMessages(): void {
    this.errorMessage = '';
    this.successMessage = '';
    this.lockedMessage = '';
  }

  private shake(target: ShakeTarget): void {
    this[target] = false;
    this.cdr.detectChanges();
    requestAnimationFrame(() => {
      this[target] = true;
      this.cdr.detectChanges();
      setTimeout(() => {
        this[target] = false;
        this.cdr.detectChanges();
      }, 500);
    });
  }
}
