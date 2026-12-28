import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';

import { UserRole } from '../models/lims.models';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  const user = {
    id: '1', firstName: 'Asha', lastName: 'Verma', fullName: 'Asha Verma', email: 'asha@lab.test',
    role: UserRole.LabAdmin, onboardingCompleted: true
  };
  const expired = { status: 401, statusText: 'Unauthorized' };
  let http: HttpClient;
  let server: HttpTestingController;
  let auth: AuthService;
  let router: jasmine.SpyObj<Router>;

  const refresh = () => server.expectOne(r => r.url.endsWith('/auth/refresh'));
  const me = () => server.expectOne(r => r.url.endsWith('/auth/me'));

  beforeEach(() => {
    router = jasmine.createSpyObj<Router>('Router', ['navigateByUrl']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router }
      ]
    });
    http = TestBed.inject(HttpClient);
    server = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    auth.setUser(user);
  });

  afterEach(() => server.verify());

  it('should renew once for calls that fail together, then repeat them', () => {
    const results: string[] = [];
    http.get<string>('/api/a').subscribe(value => results.push(value));
    http.get<string>('/api/b').subscribe(value => results.push(value));
    server.expectOne('/api/a').flush(null, expired);
    server.expectOne('/api/b').flush(null, expired);

    refresh().flush({ response: user, code: 200 });
    server.expectOne('/api/a').flush('a');
    server.expectOne('/api/b').flush('b');

    expect(results).toEqual(['a', 'b']);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('should go to the login page when the session has ended', () => {
    const failed = jasmine.createSpy('error');
    http.get('/api/a').subscribe({ error: failed });
    server.expectOne('/api/a').flush(null, expired);
    refresh().flush(null, expired);
    me().flush(null, expired);

    expect(failed).toHaveBeenCalledTimes(1);
    expect(auth.currentUser).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/auth/login');
  });

  it('should keep the user signed in when the server cannot be reached', () => {
    http.get('/api/a').subscribe({ error: () => undefined });
    server.expectOne('/api/a').flush(null, expired);
    refresh().error(new ProgressEvent('error'));
    me().error(new ProgressEvent('error'));

    expect(auth.currentUser).not.toBeNull();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
