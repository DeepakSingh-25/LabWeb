import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { UserRole } from '../../core/models/lims.models';
import { colorFor, initialsOf } from '../../shared/catalog/catalog-colors';
import { CatalogPage, required } from '../../shared/catalog/catalog-page';
import { emailAddress } from '../../shared/catalog/email';
import { mobileDigits, mobileNumber, mobileText } from '../../shared/catalog/mobile';
import { Staff, StaffInput, StaffService } from './staff.service';

@Component({
  selector: 'app-staff',
  standalone: false,
  templateUrl: './staff.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class StaffComponent extends CatalogPage<Staff, StaffInput> {
  readonly roles = Object.values(UserRole);
  readonly departments = ['Reception', 'Hematology', 'Biochemistry', 'Microbiology', 'Pathology', 'Accounts', 'Store', 'Administration'];
  readonly colorFor = colorFor;
  readonly initialsOf = initialsOf;
  readonly mobileText = mobileText;
  role = '';

  readonly form = new FormGroup({
    firstName: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(50)] }),
    lastName: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(50)] }),
    email: new FormControl('', { nonNullable: true, validators: [required, emailAddress, Validators.maxLength(256)] }),
    mobileNo: new FormControl('', { nonNullable: true, validators: [mobileNumber] }),
    role: new FormControl<string>(UserRole.Receptionist, { nonNullable: true }),
    department: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(100)] }),
    isActive: new FormControl(true, { nonNullable: true })
  });
  protected readonly labels = { firstName: 'First name', lastName: 'Last name', email: 'Email', mobileNo: 'Mobile number', department: 'Department' };

  constructor(protected readonly store: StaffService) {
    super();
  }

  override openForm(person: Staff | null = null): void {
    super.openForm(person);
    // Nobody can lock themselves out, and an email that signs in stays as it is
    const { email, role, isActive } = this.form.controls;
    person?.hasSignedIn ? email.disable() : email.enable();
    person?.isYou ? role.disable() : role.enable();
    person?.isYou ? isActive.disable() : isActive.enable();
  }

  trackById(_index: number, person: Staff): string {
    return person.id;
  }

  protected override filters(): Record<string, unknown> {
    return { ...super.filters(), role: this.role || null };
  }

  protected override resetFilters(): void {
    super.resetFilters();
    this.role = '';
  }

  protected override formatError(key: string): string {
    return key === 'mobileNo' ? 'Enter a 10 digit mobile number.' : 'Enter an email like name@example.com.';
  }

  protected toForm(person: Staff | null): Record<string, unknown> {
    return {
      firstName: person?.firstName ?? '', lastName: person?.lastName ?? '', email: person?.email ?? '', mobileNo: person?.mobileNo ?? '',
      role: person?.role ?? UserRole.Receptionist, department: person?.department ?? '', isActive: person?.isActive ?? true
    };
  }

  protected fromForm(): StaffInput {
    const value = this.form.getRawValue();
    return {
      ...value, firstName: value.firstName.trim(), lastName: value.lastName.trim(), email: value.email.trim(),
      mobileNo: mobileDigits(value.mobileNo) || null, department: value.department.trim() || null
    };
  }
}
