import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { AuthComponent } from './auth.component';
import { AuthService } from '../../core/services/auth.service';
import { ApiResponse } from '../../core/models/lims.models';

describe('AuthComponent', () => {
  let fixture: ComponentFixture<AuthComponent>;
  let component: AuthComponent;
  let auth: jasmine.SpyObj<AuthService>;
  let router: jasmine.SpyObj<Router>;

  const captchaResponse: ApiResponse<{ captchaId: string; imageSvg: string; expiresOn: string }> = {
    response: { captchaId: 'cap-1', imageSvg: '<svg></svg>', expiresOn: new Date(Date.now() + 60000).toISOString() },
    code: 200
  };

  function setup(routeData: Record<string, unknown> = {}): void {
    auth = jasmine.createSpyObj<AuthService>('AuthService', [
      'login', 'register', 'verifyOtp', 'resendOtp', 'forgotPassword', 'resetPassword', 'captcha'
    ]);
    auth.captcha.and.returnValue(of(captchaResponse));
    router = jasmine.createSpyObj<Router>('Router', ['navigate', 'navigateByUrl']);

    TestBed.configureTestingModule({
      declarations: [AuthComponent],
      imports: [ReactiveFormsModule],
      providers: [
        FormBuilder,
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { data: routeData } } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    });

    fixture = TestBed.createComponent(AuthComponent);
    component = fixture.componentInstance;
  }

  it('should create in the login mode, on the identifier step', () => {
    setup();
    fixture.detectChanges();
    expect(component.mode).toBe('login');
    expect(component.step).toBe('identifier');
  });

  it('should create in the forgot mode, on the forgotRequest step, and load a captcha', () => {
    setup({ mode: 'forgot' });
    fixture.detectChanges();
    expect(component.mode).toBe('forgot');
    expect(component.step).toBe('forgotRequest');
    expect(auth.captcha).toHaveBeenCalled();
    expect(component.captchaId).toBe('cap-1');
  });

  it('should move to the password step and fetch a captcha when the identifier is valid', () => {
    setup();
    fixture.detectChanges();
    component.loginForm.controls.userId.setValue('someone@example.com');

    component.nextIdentifier();

    expect(component.step).toBe('password');
    expect(auth.captcha).toHaveBeenCalled();
  });

  it('should shake and stay on the identifier step when nothing was typed', () => {
    setup();
    fixture.detectChanges();

    component.nextIdentifier();

    expect(component.step).toBe('identifier');
    expect(component.loginForm.controls.userId.touched).toBeTrue();
  });

  it('should require the captcha answer before calling login', () => {
    setup();
    fixture.detectChanges();
    component.loginForm.controls.userId.setValue('someone@example.com');
    component.nextIdentifier();
    component.loginForm.controls.password.setValue('Secret123!');

    component.submitPassword();

    expect(auth.login).not.toHaveBeenCalled();
    expect(component.loginForm.controls.captchaAnswer.touched).toBeTrue();
  });

  it('should send captchaId and captchaAnswer and navigate to the dashboard on a successful login', () => {
    setup();
    fixture.detectChanges();
    component.loginForm.controls.userId.setValue('someone@example.com');
    component.nextIdentifier();
    component.loginForm.patchValue({ password: 'Secret123!', captchaAnswer: 'ABCD' });
    auth.login.and.returnValue(of({ response: { status: 'Success' }, code: 200 } as ApiResponse<{ status: 'Success' }>));

    component.submitPassword();

    expect(auth.login).toHaveBeenCalledWith(jasmine.objectContaining({
      userId: 'someone@example.com',
      password: 'Secret123!',
      captchaId: 'cap-1',
      captchaAnswer: 'ABCD'
    }));
    expect(router.navigateByUrl).toHaveBeenCalledWith('/dashboard');
  });

  it('should move to the otp step when login replies OTPRequired', () => {
    setup();
    fixture.detectChanges();
    component.loginForm.controls.userId.setValue('someone@example.com');
    component.nextIdentifier();
    component.loginForm.patchValue({ password: 'Secret123!', captchaAnswer: 'ABCD' });
    auth.login.and.returnValue(of({
      response: { status: 'OTPRequired', otpId: 'otp-1', sentTo: 'so***@example.com', expiresOn: '' }, code: 200
    } as ApiResponse<{ status: 'OTPRequired'; otpId: string; sentTo: string; expiresOn: string }>));

    component.submitPassword();

    expect(component.step).toBe('otp');
    expect(component.otpId).toBe('otp-1');
  });

  it('should show the amber locked banner and refresh the captcha on a 423 reply', () => {
    setup();
    fixture.detectChanges();
    component.loginForm.controls.userId.setValue('someone@example.com');
    component.nextIdentifier();
    component.loginForm.patchValue({ password: 'Secret123!', captchaAnswer: 'ABCD' });
    auth.login.and.returnValue(throwError(() => ({ status: 423, error: { error: 'Your account is locked. Try again in 5 minutes.' } })));

    component.submitPassword();

    expect(component.lockedMessage).toContain('locked');
    expect(component.errorMessage).toBe('');
    expect(auth.captcha).toHaveBeenCalledTimes(2); // once on entering the step, once after the failed attempt
  });

  it('should fill the OTP boxes from a paste and keep the form control in sync', () => {
    setup();
    fixture.detectChanges();
    component.step = 'otp';
    const clipboardData = { getData: () => '123456' } as unknown as DataTransfer;
    const pasteEvent = { preventDefault: () => undefined, clipboardData } as unknown as ClipboardEvent;

    component.onOtpDigitPaste(pasteEvent);

    expect(component.otpDigits.join('')).toBe('123456');
    expect(component.otpForm.controls.otpValue.value).toBe('123456');
  });

  describe('typing the code', () => {
    let boxes: HTMLInputElement[];
    const shown = () => Array.from(fixture.nativeElement.querySelectorAll('.otp-box') as NodeListOf<HTMLInputElement>).map(box => box.value);
    const cursor = () => boxes.indexOf(document.activeElement as HTMLInputElement);
    const type = (text: string) => {
      const box = document.activeElement as HTMLInputElement;
      box.value = text;
      box.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const press = (key: string) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      fixture.detectChanges();
    };

    beforeEach(() => {
      document.body.style.visibility = 'visible';
      setup();
      component.step = 'otp';
      fixture.detectChanges();
      boxes = Array.from(fixture.nativeElement.querySelectorAll('.otp-box'));
      boxes[0].focus();
    });

    afterEach(() => { document.body.style.visibility = ''; });

    it('should put each digit in one box and move on by one', () => {
      type('8');
      expect(shown()).toEqual(['8', '', '', '', '', '']);
      expect(cursor()).toBe(1);
      type('8');
      type('6');
      expect(shown()).toEqual(['8', '8', '6', '', '', '']);
      expect(cursor()).toBe(3);
      expect(component.otpForm.controls.otpValue.value).toBe('886');
    });

    it('should remove one digit with every Backspace', () => {
      ['8', '6', '7'].forEach(type);
      press('Backspace');
      expect(shown()).toEqual(['8', '6', '', '', '', '']);
      expect(cursor()).toBe(2);
      press('Backspace');
      expect(cursor()).toBe(1);
      type('5');
      expect(component.otpForm.controls.otpValue.value).toBe('85');
    });

    it('should spread a whole code that lands in one box', () => {
      type('867072');
      expect(shown().join('')).toBe('867072');
      expect(component.otpForm.controls.otpValue.value).toBe('867072');
    });
  });

  describe('after the right code', () => {
    const verify = (response: object) => {
      component.step = 'otp';
      component.otpId = 'otp-1';
      component.otpForm.controls.otpValue.setValue('123456');
      auth.verifyOtp.and.returnValue(of({ response, code: 200 } as ApiResponse<{ status: 'Success' }>));
      component.verifyOtp();
    };

    it('should open the login screen after a signup, with the email filled in', () => {
      setup({ mode: 'signup' });
      fixture.detectChanges();
      component.signupForm.controls.email.setValue('new@example.com');

      verify({ status: 'Success' });

      expect(router.navigate).toHaveBeenCalledWith(['/auth', 'login'], { replaceUrl: true });
      expect(router.navigateByUrl).not.toHaveBeenCalled();

      // The login route builds its own component
      const login = TestBed.createComponent(AuthComponent);
      login.detectChanges();
      expect(login.componentInstance.successMessage).toContain('Your account is ready');
      expect(login.componentInstance.loginForm.controls.userId.value).toBe('new@example.com');
    });

    it('should ask to sign in again when a signup is finished from the login page', () => {
      setup();
      fixture.detectChanges();
      component.loginForm.patchValue({ userId: 'new@example.com', password: 'Secret123!' });

      verify({ status: 'Success' });

      expect(router.navigateByUrl).not.toHaveBeenCalled();
      expect(component.step).toBe('identifier');
      expect(component.successMessage).toContain('Your account is ready');
      expect(component.loginForm.getRawValue()).toEqual(jasmine.objectContaining({ userId: 'new@example.com', password: '' }));
    });

    it('should open the dashboard when the reply signs the user in', () => {
      setup();
      fixture.detectChanges();

      verify({ status: 'Success', user: { email: 'staff@example.com' } });

      expect(router.navigateByUrl).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('should go back to the identifier step from the OTP step', () => {
    setup();
    fixture.detectChanges();
    component.step = 'otp';
    component.otpId = 'otp-1';

    component.backToCredentials();

    expect(component.step).toBe('identifier');
    expect(component.otpId).toBe('');
  });
});
