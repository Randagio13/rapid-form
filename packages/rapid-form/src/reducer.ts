import type { Reducer } from 'react';

/**
 * Represents a value with a name and a corresponding value.
 *
 * `string[]` covers fields that hold a list rather than a single value —
 * checkbox groups sharing a `name`, `<select multiple>` and
 * `<input type="file" multiple>`.
 */
interface Value {
  name: string;
  value: string | string[];
}

/**
 * Represents an error associated with a value.
 */
interface Error extends Value {
  /** True when the field fails its rules. */
  isInvalid: boolean;
  errorType?: 'invalidFormat';
  /**
   * Empty when valid. Otherwise the rule's or the resolver's message, or a
   * generic one for the built-in rules.
   */
  message?: string;
}

/**
 * Represents the state of the reducer.
 */
export interface State {
  values: Record<string, Value>;
  errors: Record<string, Error>;
  numberOfRequiredFields: number;
}

type BaseAction = State & {
  type: 'setValue' | 'reset' | 'replaceErrors';
};
type RemoveFieldAction = {
  type: 'removeField';
  name: string;
  numberOfRequiredFields: number;
};

/**
 * Represents an action that can be dispatched to the reducer.
 */
export type Action = BaseAction | RemoveFieldAction;

/**
 * Represents the initial state of the reducer.
 */
export const initialState: State = {
  values: {},
  errors: {},
  numberOfRequiredFields: 0
};

/**
 * The reducer function that handles state updates based on dispatched actions.
 * @param state The current state.
 * @param action The action to be dispatched.
 * @returns The new state after applying the action.
 */
export const reducer: Reducer<State, Action> = (state, action) => {
  switch (action.type) {
    // Each action carries whole field entries, so a field's new entry replaces
    // its old one (a stale errorType must not survive). Spread defines own
    // properties, so a field named "__proto__" cannot reach the prototype.
    case 'setValue':
      return {
        values: { ...state.values, ...action.values },
        errors: { ...state.errors, ...action.errors },
        numberOfRequiredFields: action.numberOfRequiredFields
      };
    // Resolver mode: each run is a full snapshot, so errors it no longer
    // reports (e.g. a form-level one under '') must disappear.
    case 'replaceErrors':
      return {
        values: { ...state.values, ...action.values },
        errors: action.errors,
        numberOfRequiredFields: action.numberOfRequiredFields
      };
    case 'reset':
      return {
        values: action.values,
        errors: {},
        numberOfRequiredFields: action.numberOfRequiredFields
      };
    case 'removeField': {
      const { [action.name]: _v, ...values } = state.values;
      const { [action.name]: _e, ...errors } = state.errors;
      return {
        ...state,
        values,
        errors,
        numberOfRequiredFields: action.numberOfRequiredFields
      };
    }
  }
};

export default reducer;
