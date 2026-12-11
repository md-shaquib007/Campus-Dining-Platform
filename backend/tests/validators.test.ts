import { describe, it, expect } from 'vitest';
import {
  loginSchema,
  ratingSchema,
  collegeSchema,
  collegeUpdateSchema,
  menuQuerySchema,
  mealSkipApprovalSchema,
  mealIdParamSchema,
} from '../src/validators';

describe('Validators', () => {
  it('validates login schema', () => {
    const result = loginSchema.safeParse({ email: 'test@demo.edu', password: 'password123' });
    expect(result.success).toBe(true);
  });

  it('rejects invalid email', () => {
    const result = loginSchema.safeParse({ email: 'invalid', password: 'password123' });
    expect(result.success).toBe(false);
  });

  it('validates rating schema', () => {
    const result = ratingSchema.safeParse({
      mealId: '550e8400-e29b-41d4-a716-446655440000',
      taste: 4,
      quality: 5,
      quantity: 3,
      hygiene: 4,
      variety: 4,
      temperature: 5,
      overall: 4,
    });
    expect(result.success).toBe(true);
  });

  it('rejects rating out of range', () => {
    const result = ratingSchema.safeParse({
      mealId: '550e8400-e29b-41d4-a716-446655440000',
      taste: 6,
      quality: 5,
      quantity: 3,
      hygiene: 4,
      variety: 4,
      temperature: 5,
      overall: 4,
    });
    expect(result.success).toBe(false);
  });

  it('validates college schema', () => {
    const result = collegeSchema.safeParse({ name: 'Test University', city: 'Delhi' });
    expect(result.success).toBe(true);
  });

  it('validates collegeUpdateSchema and rejects empty update payloads', () => {
    expect(collegeUpdateSchema.safeParse({ name: 'Updated Name', isActive: true }).success).toBe(true);
    expect(collegeUpdateSchema.safeParse({}).success).toBe(false);
    expect(collegeUpdateSchema.safeParse({ website: 'not-a-url' }).success).toBe(false);
  });

  it('validates menuQuerySchema and rejects missing or malformed date', () => {
    expect(menuQuerySchema.safeParse({ diningHallId: 'seed-dining-hall', date: '2026-12-02' }).success).toBe(true);
    expect(menuQuerySchema.safeParse({ diningHallId: 'seed-dining-hall' }).success).toBe(false);
    expect(menuQuerySchema.safeParse({ diningHallId: 'seed-dining-hall', date: 'not-a-date' }).success).toBe(false);
  });

  it('validates mealSkipApprovalSchema only allows APPROVED or REJECTED', () => {
    expect(mealSkipApprovalSchema.safeParse({ status: 'APPROVED' }).success).toBe(true);
    expect(mealSkipApprovalSchema.safeParse({ status: 'REJECTED' }).success).toBe(true);
    expect(mealSkipApprovalSchema.safeParse({ status: 'PENDING' }).success).toBe(false);
  });

  it('validates mealIdParamSchema requires valid UUID', () => {
    expect(mealIdParamSchema.safeParse({ mealId: '550e8400-e29b-41d4-a716-446655440000' }).success).toBe(true);
    expect(mealIdParamSchema.safeParse({ mealId: 'bad-id' }).success).toBe(false);
  });
});
