export interface PasswordCheckResult {
  minLength: boolean;
  hasLetter: boolean;
  hasNumber: boolean;
  matches: boolean;
}

export function evaluatePassword(password: string, confirmPassword: string): PasswordCheckResult {
  return {
    minLength: password.length >= 8,
    hasLetter: /[A-Za-z]/.test(password),
    hasNumber: /\d/.test(password),
    matches: confirmPassword.length > 0 && password === confirmPassword,
  };
}

export function validateSignUpFields(params: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}): string | null {
  const { fullName, email, password, confirmPassword } = params;
  if (fullName.trim().length < 2) {
    return 'Please enter your full name (at least 2 characters).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return 'Please enter a valid email address.';
  }
  const checks = evaluatePassword(password, confirmPassword);
  if (!checks.minLength || !checks.hasLetter || !checks.hasNumber) {
    return 'Password must be at least 8 characters and include at least one letter and one number.';
  }
  if (password !== confirmPassword) {
    return 'Password and Confirm Password do not match.';
  }
  return null;
}
