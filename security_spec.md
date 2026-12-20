# BlessYou Security Specification

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document under `/users/{userId}` (profile, `sneezes`, `shabbatDays`) is readable and writable **only** by the verified authenticated user whose `request.auth.uid == userId`.
2. **Email Verification Gate**: All authenticated reads and writes require `request.auth.token.email_verified == true`.
3. **Shabbat Purity**: `shabbatDays/{dateKey}` strictly accepts only `['uid', 'dateKey', 'count', 'mode', 'createdAt', 'updatedAt']` — no intensity, trigger, note, or shocked fields may ever be stored in a Shabbat/holiday tally.
4. **Immutable Ownership & Timestamps**: `uid`, `createdAt`, and `dateKey` (on `shabbatDays`) cannot change after creation. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
5. **Strict Key Allowlists & Size Bounds**: Every create enforces `hasAll` + `hasOnly`; every update enforces `affectedKeys().hasOnly(...)` and runs the standalone `isValid*` helper. All strings and arrays have strict `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Read/Write**: User A attempting to read or create `/users/userB/sneezes/s1`.
2. **Shadow Field Injection (User)**: Profile create with extra field `{ isAdmin: true }`.
3. **Shadow Field Injection (Shabbat)**: Shabbat day create containing `{ triggers: ['light'], intensity: 3 }`.
4. **UID Spoofing**: User A creating `/users/userA/sneezes/s1` with `{ uid: 'userB' }`.
5. **Unverified Email Bypass**: Token with `email_verified: false` writing a sneeze log.
6. **Intensity Out-of-Range**: Sneeze event with `intensity: 6` or `intensity: 0` or `intensity: 'loud'`.
7. **Invalid Trigger Enum**: Sneeze event with `triggers: ['pollen']` or `triggers: []` or 5 elements.
8. **Shocked Count Poisoning**: Sneeze event with `peopleShocked: -1` or `peopleShocked: 99999`.
9. **Oversized Note String**: Sneeze event with `otherNote` longer than 120 characters.
10. **Path Variable ID Poisoning**: Creating `/users/userA/sneezes/bad$id!with*symbols` or ID > 128 chars.
11. **Client-Forged Timestamp**: Create payload supplying a past `createdAt` instead of `request.time`.
12. **Immutable Field Mutation**: Updating `shabbatDays/2026-12-19` to change `uid`, `dateKey`, or `createdAt`, or setting `count: 999`.
