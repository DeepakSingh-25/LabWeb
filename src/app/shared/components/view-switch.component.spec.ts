import { TestBed } from '@angular/core/testing';
import { SharedModule } from '../shared.module';
import { ViewSwitchComponent } from './view-switch.component';

describe('ViewSwitchComponent', () => {
  const start = async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [SharedModule] });
    const fixture = TestBed.createComponent(ViewSwitchComponent);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    const page: HTMLElement = fixture.nativeElement;
    return {
      choose: async (index: number) => {
        page.querySelectorAll('button')[index].click();
        await fixture.whenStable();
      },
      pressed: () => [...page.querySelectorAll('button')].map(button => button.getAttribute('aria-pressed'))
    };
  };

  beforeEach(() => localStorage.removeItem('lims-list-view'));
  afterAll(() => localStorage.removeItem('lims-list-view'));

  it('should switch between cards and list, and remember the choice', async () => {
    const first = await start();
    expect(first.pressed()).toEqual(['true', 'false']);
    await first.choose(1);
    expect(first.pressed()).toEqual(['false', 'true']);

    const later = await start();
    expect(later.pressed()).toEqual(['false', 'true']);
    await later.choose(0);
    expect((await start()).pressed()).toEqual(['true', 'false']);
  });
});
