import { useReducer, useRef } from 'react';
import { disconnectObserver } from './events.js';
import reducer, { initialState, type State } from './reducer.js';
import {
  isFormValid,
  type SchemaResolver,
  type ValidationProps,
  validation
} from './validation.js';

type BaseConfig = NonNullable<ValidationProps['config']>;
type FieldValidation = NonNullable<BaseConfig['validations']>[string];
/**
 * A map keyed by field name. With the default `string`, any key; with a
 * union such as `'email' | 'password'`, only those keys, each possibly absent.
 */
type ByName<Name extends string, T> = string extends Name
  ? Record<string, T>
  : Partial<Record<Name, T>>;

export type { SchemaResolver };
export type Config<Name extends string = string> =
  | (Omit<BaseConfig, 'validations'> & {
      /**
       * Custom rules, keyed by the field's `name` attribute. Ignored when
       * `resolver` is set.
       */
      validations?: ByName<Name, FieldValidation>;
    })
  | undefined;
export type Value = State['values'][string];
export type FieldError = State['errors'][string];
export type NumberOfRequiredFields = State['numberOfRequiredFields'];

type RapidForm<Name extends string> = {
  /**
   * Attaches validation to a form. Pass it as the form's `ref` callback:
   * `ref={(ref) => refValidation(ref, config)}`.
   */
  refValidation: (ref: HTMLFormElement | null, config?: Config<Name>) => void;
  /** Live value of every tracked field, keyed by its `name` attribute. */
  values: ByName<Name, Value>;
  /**
   * Validation result of each field, keyed by its `name` attribute. A field
   * appears once it has been checked: after an event on it, or a submit.
   */
  errors: ByName<Name, FieldError>;
  /**
   * How many distinct field names carry `required`. A radio group counts
   * once; required elements without a `name` are not counted.
   */
  numberOfRequiredFields: State['numberOfRequiredFields'];
  /**
   * Whether a submit would pass now. Without a resolver: every tracked field
   * passes its rules, untouched fields included. With a resolver: its last
   * run reported no errors (`false` before the first run). Computed only
   * when read.
   */
  isValid: boolean;
};

/**
 * Rapid form hook. Pass the form's field names to type `values`, `errors`
 * and `validations`: `useRapidForm<'email' | 'password'>()`.
 */
export function useRapidForm<Name extends string = string>(): RapidForm<Name> {
  const [state, dispatch] = useReducer(reducer, initialState);
  const formRef = useRef<HTMLFormElement | null>(null);
  // Types only: the field names are the caller's promise, not checked at runtime.
  return {
    refValidation: (ref, config) => {
      if (ref === null) {
        disconnectObserver(formRef.current);
        formRef.current = null;
        return;
      }
      formRef.current = ref;
      validation({ ref, dispatch, config: config as BaseConfig | undefined });
    },
    ...state,
    // A getter: the rules run only for components that read isValid.
    get isValid() {
      return isFormValid(formRef.current, state.errors);
    }
  } as RapidForm<Name>;
}
