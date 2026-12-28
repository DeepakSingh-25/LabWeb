import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { LabOrder, LabOrderDetail } from '../../shared/workflow/workflow.models';
import { WorkflowModule } from '../../shared/workflow/workflow.module';
import { ResultReviewComponent } from '../../shared/workflow/result-review.component';
import { WorkflowService } from '../../shared/workflow/workflow.service';
import { ResultEntryComponent } from './result-entry.component';

describe('Laboratory dialogs', () => {
  const order = {
    id: 'o', code: 'ORD-1001-1', testName: 'Blood count', status: 'To verify', sampleCode: 'SMP-1', attempt: 1,
    patient: { id: 'p', code: 'PAT-1001', name: 'Meera Rao', gender: 'Female', dateOfBirth: '1990-05-17', isDobEstimated: false, mobileNo: '9876500001' }
  } as LabOrder;
  const line = (parameterId: string, name: string, value: string | null, flag: string | null = null) => ({ parameterId, name, value, flag, unit: 'g/dL', rangeText: '12 - 15' });
  const detail: LabOrderDetail = {
    order, lines: [line('hb', 'Hemoglobin', '9.1', 'Low'), line('wbc', 'White cells', null)], remarks: null, verifierRemarks: 'Check the unit', retestReason: null, past: []
  };
  let workflow: jasmine.SpyObj<WorkflowService>;

  beforeEach(() => {
    workflow = jasmine.createSpyObj('WorkflowService', ['order', 'saveResults', 'review']);
    workflow.order.and.returnValue(of(detail));
    workflow.saveResults.and.returnValue(of(order));
    workflow.review.and.returnValue(of({ ...order, status: 'To approve' }));
    TestBed.configureTestingModule({
      declarations: [ResultEntryComponent],
      imports: [WorkflowModule],
      providers: [{ provide: WorkflowService, useValue: workflow }, { provide: ToastService, useValue: {} }]
    });
  });

  it('should send results only when all are there, but save a draft any time', () => {
    const fixture = TestBed.createComponent(ResultEntryComponent);
    fixture.componentInstance.order = order;
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Check the unit');

    fixture.componentInstance.save(true);
    expect(workflow.saveResults).not.toHaveBeenCalled();
    fixture.componentInstance.save(false);
    expect(workflow.saveResults).toHaveBeenCalledOnceWith('o', [{ parameterId: 'hb', value: '9.1' }, { parameterId: 'wbc', value: '' }], null, false);

    fixture.componentInstance.values[1] = ' 8200 ';
    fixture.componentInstance.save(true);
    expect(workflow.saveResults.calls.mostRecent().args).toEqual(['o', [{ parameterId: 'hb', value: '9.1' }, { parameterId: 'wbc', value: '8200' }], null, true]);
  });

  it('should want a reason to send results back or repeat the test', () => {
    const fixture = TestBed.createComponent(ResultReviewComponent);
    const review = fixture.componentInstance;
    let message = '';
    review.saved.subscribe(text => { message = text; });
    review.order = order;
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Low');

    review.answer = 'retest';
    review.save();
    expect(workflow.review).not.toHaveBeenCalled();
    review.remarks = ' Clotted ';
    review.newSample = true;
    review.save();
    expect(workflow.review).toHaveBeenCalledOnceWith('o', 'retest', 'Clotted', true);

    review.answer = 'accept';
    review.remarks = '';
    review.save();
    expect(workflow.review.calls.mostRecent().args).toEqual(['o', 'accept', null, false]);
    expect(message).toContain('waits for approval');
  });
});
