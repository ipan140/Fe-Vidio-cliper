import { describe, expect, it } from 'vitest';
import { buildSignupRequest, isDemoSignup, isHoneypotFilled, isValidEmail } from './signup';
import type { SignupConfig } from '../config/site';

const post: SignupConfig = {
  action: 'https://provider.example/subscribe',
  method: 'POST',
  emailField: 'email_address',
  hidden: { form_id: '1234' },
  honeypotField: '_gotcha',
};

const get: SignupConfig = { ...post, method: 'GET' };

describe('isValidEmail', () => {
  it('accepts an ordinary address', () => {
    expect(isValidEmail('elena@meridian.example')).toBe(true);
  });

  it('rejects addresses missing a domain or an at sign', () => {
    expect(isValidEmail('elena@')).toBe(false);
    expect(isValidEmail('meridian.example')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('rejects whitespace inside the address', () => {
    expect(isValidEmail('elena meridian@example.com')).toBe(false);
  });
});

describe('isDemoSignup', () => {
  it("recognizes only the literal 'demo' action", () => {
    expect(isDemoSignup({ ...post, action: 'demo' })).toBe(true);
    expect(isDemoSignup(post)).toBe(false);
    expect(isDemoSignup({ ...post, action: 'mailto:x@y.example' })).toBe(false);
  });
});

describe('isHoneypotFilled', () => {
  it('is false for an empty value', () => {
    expect(isHoneypotFilled('')).toBe(false);
  });

  it('is false for whitespace only, matching isValidEmail\'s trim', () => {
    expect(isHoneypotFilled('   ')).toBe(false);
  });

  it('is true for anything a real visitor could not have typed', () => {
    expect(isHoneypotFilled('Acme Inc')).toBe(true);
  });
});

describe('buildSignupRequest', () => {
  it('sends POST fields in the body, leaving the URL untouched', () => {
    const { url, init } = buildSignupRequest(post, 'elena@meridian.example');
    expect(url).toBe('https://provider.example/subscribe');
    expect(init.method).toBe('POST');
    const body = init.body as URLSearchParams;
    expect(body.get('email_address')).toBe('elena@meridian.example');
    expect(body.get('form_id')).toBe('1234');
  });

  it('sends GET fields as query parameters with no body', () => {
    const { url, init } = buildSignupRequest(get, 'elena@meridian.example');
    const [base, query] = url.split('?');
    expect(base).toBe('https://provider.example/subscribe');
    expect(query.split('&').sort()).toEqual(
      ['email_address=elena%40meridian.example', 'form_id=1234'].sort(),
    );
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
  });

  it('preserves query parameters already present on a GET action', () => {
    const { url } = buildSignupRequest(
      { ...get, action: 'https://provider.example/sub?list=9' },
      'tom@northwind.example',
    );
    expect(url).toContain('list=9');
    expect(url).toContain('email_address=tom%40northwind.example');
  });
});
