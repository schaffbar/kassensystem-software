import { Component, computed, input } from '@angular/core';
import {
  MaxLengthValidationError,
  MaxValidationError,
  MinLengthValidationError,
  MinValidationError,
  ReadonlyFieldTree,
  ValidationError,
} from '@angular/forms/signals';

import { TranslatePipe } from '@ngx-translate/core';

// a datepicker reports a typed day outside its [min] / [max] itself, without a text, before the validators of the
// form – the validator that checks the same range says why
const DATEPICKER_RANGE_ERRORS = ['matDatepickerMin', 'matDatepickerMax'];

interface ErrorMessage {
  key: string;
  value?: number;
}

@Component({
  selector: 'schbar-field-error',
  templateUrl: './field-error.component.html',
  styleUrl: './field-error.component.scss',
  imports: [TranslatePipe],
})
export class FieldErrorComponent {
  readonly field = input.required<ReadonlyFieldTree<unknown>>();
  // translation key of the field's label – the messages read "Vorname ist erforderlich"
  readonly label = input.required<string>();

  protected readonly message = computed(() => {
    const fieldTree = this.field();
    const fieldState = fieldTree(); // calling a field tree returns its state (errors, touched, …)
    const errors = fieldState.errors();
    const error = errors.find((candidate) => !DATEPICKER_RANGE_ERRORS.includes(candidate.kind)) ?? errors[0];
    return error ? toErrorMessage(error) : undefined;
  });
}

// ----------------------------------------------------------------------------
// mappers

function toErrorMessage(error: ValidationError): ErrorMessage {
  if (error.message) return { key: error.message };

  if (error instanceof MinLengthValidationError) return { key: 'shared.errors.minLength', value: error.minLength };
  if (error instanceof MaxLengthValidationError) return { key: 'shared.errors.maxLength', value: error.maxLength };
  if (error instanceof MinValidationError) return { key: 'shared.errors.min', value: error.min };
  if (error instanceof MaxValidationError) return { key: 'shared.errors.max', value: error.max };

  switch (error.kind) {
    case 'required':
      return { key: 'shared.errors.required' };
    case 'email':
      return { key: 'shared.errors.email' };
    default:
      return { key: 'shared.errors.invalid' };
  }
}
