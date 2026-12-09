import { describe, expect, it } from 'vitest';
import {
  b2bEnquirySchema,
  indianGstinSchema,
  indianPhoneSchema,
  indianPincodeSchema,
  sanitizePlainText,
  shippingAddressSchema,
} from '../../src/lib/commerce/schemas';

describe('Commerce Input Validation & XSS Sanitization', () => {
  it('strips control characters and angle brackets from plain text', () => {
    expect(sanitizePlainText('  <script>alert(1)</script>Hello\u0000World  ')).toBe(
      'scriptalert(1)/scriptHelloWorld'
    );
  });

  it('validates Indian 6-digit PIN codes and rejects invalid leading zeros', () => {
    expect(indianPincodeSchema.parse('421302')).toBe('421302');
    expect(() => indianPincodeSchema.parse('021302')).toThrow();
    expect(() => indianPincodeSchema.parse('42130')).toThrow();
    expect(() => indianPincodeSchema.parse('42130A')).toThrow();
  });

  it('normalizes valid Indian mobile numbers and rejects invalid prefixes', () => {
    expect(indianPhoneSchema.parse('99203 29133')).toBe('+919920329133');
    expect(indianPhoneSchema.parse('+91-9920329133')).toBe('+919920329133');
    expect(indianPhoneSchema.parse('09920329133')).toBe('+919920329133');
    expect(() => indianPhoneSchema.parse('1234567890')).toThrow();
  });

  it('validates Indian GSTIN format', () => {
    expect(indianGstinSchema.parse('27aabcp1234a1z5')).toBe('27AABCP1234A1Z5');
    expect(() => indianGstinSchema.parse('INVALIDGSTIN')).toThrow();
  });

  it('validates and sanitizes shipping address & B2B enquiry payloads', () => {
    const addr = shippingAddressSchema.parse({
      fullName: 'Adheep Ojha',
      phone: '9920329133',
      line1: 'House No. 100, Shop No. 8, Gurudev Plaza',
      city: 'Bhiwandi',
      state: 'Maharashtra',
      pincode: '421302',
    });
    expect(addr.phone).toBe('+919920329133');

    const quote = b2bEnquirySchema.parse({
      businessName: 'Spice Hotel Kitchens',
      contactName: 'Rohan',
      phone: '+91 9920329133',
      email: 'buyer@example.com',
      gstin: '',
      productInterest: 'Tomato Powder & Kashmiri Chilli',
      estimatedMonthlyKg: 50,
      notes: 'Need 1 kg bulk packs <script>',
      marketingConsent: true,
    });
    expect(quote.notes).toBe('Need 1 kg bulk packs script');
  });
});
