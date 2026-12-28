import { ChangeDetectionStrategy, Component } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { UserRole } from '../../core/models/lims.models';
import { colorFor, initialsOf } from '../../shared/catalog/catalog-colors';
import { CatalogPage, required } from '../../shared/catalog/catalog-page';
import { emailAddress } from '../../shared/catalog/email';
import { mobileDigits, mobileNumber, mobileText } from '../../shared/catalog/mobile';
import { ageOf, bornYearsAgo, isoDate, yearsOld } from './patient-age';
import { BLOOD_GROUPS, PATIENT_GENDERS, Patient, PatientInput, PatientService } from './patient.service';

const MAX_AGE = 120;

const pastDate = (control: AbstractControl): ValidationErrors | null => {
  const date = control.value as string;
  return !date || (date <= isoDate(new Date()) && date >= bornYearsAgo(MAX_AGE)) ? null : { date: true };
};

const wholeYears = (control: AbstractControl): ValidationErrors | null => {
  const text = String(control.value ?? '').trim();
  return !text || (/^\d{1,3}$/.test(text) && +text >= 1 && +text <= MAX_AGE) ? null : { years: true };
};

const dateOrAge = (group: AbstractControl): ValidationErrors | null =>
  group.get('dateOfBirth')?.value || String(group.get('age')?.value ?? '').trim() ? null : { born: true };

@Component({
  selector: 'app-patients',
  standalone: false,
  templateUrl: './patients.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class PatientsComponent extends CatalogPage<Patient, PatientInput> {
  readonly genders = PATIENT_GENDERS;
  readonly bloodGroups = BLOOD_GROUPS;
  readonly mobileText = mobileText;
  readonly colorFor = colorFor;
  readonly initialsOf = initialsOf;
  readonly today = isoDate(new Date());

  /** As the API sends them. */
  protected override readonly newestFirst = true;

  readonly form = new FormGroup({
    firstName: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(50)] }),
    lastName: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(50)] }),
    gender: new FormControl('', { nonNullable: true, validators: [required] }),
    dateOfBirth: new FormControl('', { nonNullable: true, validators: [pastDate] }),
    age: new FormControl('', { nonNullable: true, validators: [wholeYears] }),
    mobileNo: new FormControl('', { nonNullable: true, validators: [required, mobileNumber] }),
    email: new FormControl('', { nonNullable: true, validators: [emailAddress, Validators.maxLength(256)] }),
    bloodGroup: new FormControl('', { nonNullable: true }),
    emergencyContact: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(100)] }),
    isActive: new FormControl(true, { nonNullable: true }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] }),
    allergies: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] }),
    medicalHistory: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(1000)] })
  }, { validators: dateOrAge });
  protected readonly labels = {
    firstName: 'First name', lastName: 'Last name', gender: 'Gender', dateOfBirth: 'Date of birth', age: 'Age',
    mobileNo: 'Mobile number', email: 'Email', emergencyContact: 'Emergency contact', address: 'Address',
    allergies: 'Allergies', medicalHistory: 'Medical history'
  };

  constructor(protected readonly store: PatientService, route: ActivatedRoute, router: Router) {
    super();

    // One or the other: a date that was filled in replaces the age, and the other way round
    const { dateOfBirth, age } = this.form.controls;
    dateOfBirth.valueChanges.pipe(takeUntilDestroyed()).subscribe(date => { if (date && age.value) age.setValue(''); });
    age.valueChanges.pipe(takeUntilDestroyed()).subscribe(years => { if (years && dateOfBirth.value) dateOfBirth.setValue(''); });

    // "Add patient" on the dashboard leads here with ?action=new
    this.openFormFromLink(route, router);
  }

  /** New patients turn up at the reception desk. */
  override get canManage(): boolean {
    return this.permissions.hasAnyRole([UserRole.LabAdmin, UserRole.Receptionist]);
  }

  override get canDelete(): boolean {
    return this.permissions.hasAnyRole([UserRole.LabAdmin]);
  }

  ageText(patient: Patient): string {
    return (patient.isDobEstimated ? 'about ' : '') + ageOf(patient.dateOfBirth);
  }

  trackById(_index: number, patient: Patient): string {
    return patient.id;
  }

  override errorFor(key: string): string {
    if (key === 'dateOfBirth' && this.form.errors?.['born'] && this.form.controls.age.touched) return 'Enter the date of birth or the age.';
    if (key === 'gender' && this.form.controls.gender.touched && this.form.controls.gender.invalid) return 'Select the gender.';
    return super.errorFor(key);
  }

  protected override formatError(key: string): string {
    switch (key) {
      case 'dateOfBirth': return `Enter a date from the last ${MAX_AGE} years.`;
      case 'age': return `Enter whole years, 1 to ${MAX_AGE}.`;
      case 'mobileNo': return 'Enter a 10 digit mobile number.';
      default: return 'Enter an email like name@example.com.';
    }
  }

  protected toForm(patient: Patient | null): Record<string, unknown> {
    return {
      firstName: patient?.firstName ?? '',
      lastName: patient?.lastName ?? '',
      gender: patient?.gender ?? '',
      dateOfBirth: patient && !patient.isDobEstimated ? patient.dateOfBirth : '',
      age: patient?.isDobEstimated ? String(yearsOld(patient.dateOfBirth)) : '',
      mobileNo: patient?.mobileNo ?? '',
      email: patient?.email ?? '',
      bloodGroup: patient?.bloodGroup ?? '',
      emergencyContact: patient?.emergencyContact ?? '',
      isActive: patient?.isActive ?? true,
      address: patient?.address ?? '',
      allergies: patient?.allergies ?? '',
      medicalHistory: patient?.medicalHistory ?? ''
    };
  }

  protected fromForm(): PatientInput {
    const value = this.form.getRawValue();
    const text = (entry: string): string | null => entry.trim() || null;
    return {
      firstName: value.firstName.trim(),
      lastName: text(value.lastName),
      gender: value.gender,
      dateOfBirth: value.dateOfBirth || this.bornFromAge(+value.age),
      isDobEstimated: !value.dateOfBirth,
      mobileNo: mobileDigits(value.mobileNo),
      email: text(value.email),
      bloodGroup: value.bloodGroup || null,
      emergencyContact: text(value.emergencyContact),
      isActive: value.isActive,
      address: text(value.address),
      allergies: text(value.allergies),
      medicalHistory: text(value.medicalHistory)
    };
  }

  /** Saving someone again with the same age must not move their birthday to today. */
  private bornFromAge(years: number): string {
    const before = this.editing;
    return before?.isDobEstimated && yearsOld(before.dateOfBirth) === years ? before.dateOfBirth : bornYearsAgo(years);
  }}
