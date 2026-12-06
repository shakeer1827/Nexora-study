import { describe, expect, it } from 'vitest';
import { evaluatePassword, validateSignUpFields } from '../src/lib/validation.ts';

describe('SignUp validation', () => {
  it('flags mismatched confirm password', () => {
    const err = validateSignUpFields({
      fullName: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'Password123',
      confirmPassword: 'Password456',
    });
    expect(err).toContain('do not match');
  });

  it('flags weak password missing number', () => {
    const checks = evaluatePassword('abcdefgh', 'abcdefgh');
    expect(checks.minLength).toBe(true);
    expect(checks.hasLetter).toBe(true);
    expect(checks.hasNumber).toBe(false);
    expect(
      validateSignUpFields({
        fullName: 'Aarav',
        email: 'aarav@example.com',
        password: 'abcdefgh',
        confirmPassword: 'abcdefgh',
      })
    ).toContain('at least one letter and one number');
  });

  it('passes valid registration input', () => {
    const err = validateSignUpFields({
      fullName: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'StudyPass1',
      confirmPassword: 'StudyPass1',
    });
    expect(err).toBeNull();
  });
});
