/**
 * Firestore Security Rules Test Specification (Dirty Dozen Verification Matrix)
 * Validates every invariant from security_spec.md against TravelMate AI rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenCases: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unverified Email Spoofing',
    operation: 'create',
    path: '/trips/trip_unverified_1',
    auth: { uid: 'userA', email_verified: false },
    payload: { id: 'trip_unverified_1', userId: 'userA', title: 'Kyoto' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: '/trips/trip_spoof_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'trip_spoof_1', userId: 'userB', title: 'Paris' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Ghost Field Injection',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      uid: 'userA',
      email: 'a@example.com',
      displayName: 'User A',
      preferredCurrency: 'USD',
      defaultTravelMode: 'solo',
      theme: 'light',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'PII Cross-User Read',
    operation: 'get',
    path: '/users/userA',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Blanket Collection List on Trips',
    operation: 'list',
    path: '/trips',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Path ID Poisoning',
    operation: 'create',
    path: `/trips/${'x'.repeat(150)}`,
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'x'.repeat(150), userId: 'userA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Timestamp Forgery',
    operation: 'create',
    path: '/savedDestinations/dest_1',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      id: 'dest_1',
      userId: 'userA',
      name: 'Kyoto',
      country: 'Japan',
      summary: 'Historic temples',
      highlights: ['Kinkaku-ji'],
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable Field Tampering',
    operation: 'update',
    path: '/trips/trip_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { userId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Terminal State Bypass',
    operation: 'update',
    path: '/trips/trip_archived',
    auth: { uid: 'userA', email_verified: true },
    payload: { title: 'Modified After Archive' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Array Exhaustion',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { interests: Array.from({ length: 20 }, (_, i) => `interest_${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Orphaned Report Creation',
    operation: 'create',
    path: '/reports/rep_orphan',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'rep_orphan', userId: 'userA', tripId: 'nonexistent_trip' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Subcollection Cross-Tenant Write',
    operation: 'create',
    path: '/trips/trip_owned_by_A/assistantMessages/msg_1',
    auth: { uid: 'userB', email_verified: true },
    payload: { id: 'msg_1', tripId: 'trip_owned_by_A', userId: 'userB', role: 'user', content: 'Hi' },
    expected: 'PERMISSION_DENIED',
  },
];
