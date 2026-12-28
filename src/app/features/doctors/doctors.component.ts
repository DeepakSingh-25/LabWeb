import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { UserRole } from '../../core/models/lims.models';
import { colorFor, initialsOf } from '../../shared/catalog/catalog-colors';
import { CatalogPage, required } from '../../shared/catalog/catalog-page';
import { emailAddress } from '../../shared/catalog/email';
import { mobileDigits, mobileNumber, mobileText } from '../../shared/catalog/mobile';
import { Doctor, DoctorInput, DoctorService } from './doctor.service';

/** People type the title or leave it out; it is kept out of the name, as in the API. */
const withoutTitle = (name: string): string => name.trim().replace(/^(dr(\.\s*|\s+|$))+/i, '');

const doctorName = (control: AbstractControl): ValidationErrors | null =>
  withoutTitle(control.value ?? '') ? null : { required: true };

@Component({
  selector: 'app-doctors',
  standalone: false,
  templateUrl: './doctors.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class DoctorsComponent extends CatalogPage<Doctor, DoctorInput> {
  /** Offered while typing; any other can be typed as well. */
  readonly specializations = [
    'General Physician', 'Cardiologist', 'Dentist', 'Dermatologist', 'Diabetologist', 'Endocrinologist', 'ENT Specialist',
    'Gastroenterologist', 'General Surgeon', 'Gynecologist', 'Nephrologist', 'Neurologist', 'Oncologist', 'Ophthalmologist',
    'Orthopedic Surgeon', 'Pediatrician', 'Psychiatrist', 'Pulmonologist', 'Rheumatologist', 'Urologist'
  ];
  readonly mobileText = mobileText;
  readonly colorFor = colorFor;
  readonly initialsOf = initialsOf;

  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [doctorName, Validators.maxLength(100)] }),
    specialization: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(100)] }),
    hospital: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(150)] }),
    mobileNo: new FormControl('', { nonNullable: true, validators: [required, mobileNumber] }),
    email: new FormControl('', { nonNullable: true, validators: [emailAddress, Validators.maxLength(256)] }),
    isActive: new FormControl(true, { nonNullable: true }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] })
  });
  protected readonly labels = {
    name: 'Doctor name', specialization: 'Specialization', hospital: 'Hospital or clinic', mobileNo: 'Mobile number',
    email: 'Email', address: 'Address'
  };

  constructor(protected readonly store: DoctorService) {
    super();
  }

  /** A new doctor usually turns up at the reception desk, on a patient's prescription. */
  override get canManage(): boolean {
    return this.permissions.hasAnyRole([UserRole.LabAdmin, UserRole.Receptionist]);
  }

  override get canDelete(): boolean {
    return this.permissions.hasAnyRole([UserRole.LabAdmin]);
  }

  trackById(_index: number, doctor: Doctor): string {
    return doctor.id;
  }

  protected override formatError(key: string): string {
    return key === 'mobileNo' ? 'Enter a 10 digit mobile number.' : 'Enter an email like doctor@clinic.com.';
  }

  protected toForm(doctor: Doctor | null): Record<string, unknown> {
    return {
      name: doctor?.name ?? '',
      specialization: doctor?.specialization ?? '',
      hospital: doctor?.hospital ?? '',
      mobileNo: doctor?.mobileNo ?? '',
      email: doctor?.email ?? '',
      isActive: doctor?.isActive ?? true,
      address: doctor?.address ?? ''
    };
  }

  protected fromForm(): DoctorInput {
    const value = this.form.getRawValue();
    return {
      name: withoutTitle(value.name),
      specialization: value.specialization.trim(),
      hospital: value.hospital.trim() || null,
      mobileNo: mobileDigits(value.mobileNo),
      email: value.email.trim() || null,
      isActive: value.isActive,
      address: value.address.trim() || null
    };
  }
}
