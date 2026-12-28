import { ageOf } from '../../features/patients/patient-age';
import { PatientBrief } from './workflow.models';

/** "Female, 34 years" on a list; "about" when only the age was known. */
export const patientFacts = (patient: PatientBrief): string =>
  `${patient.gender}, ${patient.isDobEstimated ? 'about ' : ''}${ageOf(patient.dateOfBirth)}`;

/** The age on the day of the booking, which is the one a report has to show. */
export const patientFactsOn = (patient: PatientBrief, day: string): string => {
  const [year, month, date] = day.split('-').map(Number);
  return `${patient.gender}, ${patient.isDobEstimated ? 'about ' : ''}${ageOf(patient.dateOfBirth, new Date(year, month - 1, date))}`;
};
