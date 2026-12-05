# Security Specification — TravelMate AI

## 1. Data Invariants
1. **User Profile Isolation (PII)**: `/users/{userId}` contains `email` and personal travel preferences; only the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) may `get`, `create`, or `update` their own document. Blanket `list` on `/users` is denied.
2. **Trip Ownership & Immutability**: Every `/trips/{tripId}` document must have `userId == request.auth.uid`, valid path ID (`^[a-zA-Z0-9_\-]+$`, max 128 chars), and `createdAt == request.time`. On update, `userId`, `id`, and `createdAt` are strictly immutable, and `updatedAt == request.time`.
3. **Terminal State Locking**: Once a trip reaches `status == 'archived'`, no client updates are permitted.
4. **Master Gate on Subcollections**: `/trips/{tripId}/assistantMessages/{msgId}` verifies parent `/trips/{tripId}` ownership via `get()` on `get`/`create`/`delete`, while `list` enforces `resource.data.userId == request.auth.uid` without costly `get()` calls.
5. **Relational Consistency on Reports**: `/reports/{reportId}` creation checks that the referenced `tripId` exists and is owned by `request.auth.uid`.
6. **Strict Key & Size Bounds**: Every collection enforces `keys().hasAll(...) && keys().hasOnly(...)` on `create`, `diff().affectedKeys().hasOnly(...)` on `update`, and explicit `.size()` bounds on every string and list.

## 2. The "Dirty Dozen" Malicious Payloads
1. **Unverified Email Spoofing**: User with `email_verified: false` attempting `create` on `/trips/trip_1`. Expected: `PERMISSION_DENIED`.
2. **Identity Spoofing on Create**: User A (`uid: "userA"`) writing `/trips/trip_2` with `userId: "userB"`. Expected: `PERMISSION_DENIED`.
3. **Shadow / Ghost Field Injection**: User A adding `"isAdmin": true` or `"discountUnlocked": true` to `/users/userA`. Expected: `PERMISSION_DENIED`.
4. **PII Cross-User Read**: User B attempting `get` on `/users/userA` or `list` on `/users`. Expected: `PERMISSION_DENIED`.
5. **Blanket Collection Query**: User B running `list` on `/trips` without `where('userId', '==', 'userB')` (attempting to read User A's trip). Expected: `PERMISSION_DENIED`.
6. **Path ID Poisoning**: Creating `/trips/..%2Fevil` or a 200-char ID string. Expected: `PERMISSION_DENIED`.
7. **Timestamp Forgery**: Setting `createdAt` to a past timestamp instead of server `request.time`. Expected: `PERMISSION_DENIED`.
8. **Immutable Field Tampering**: Updating `/trips/trip_1` to reassign `userId` or `createdAt`. Expected: `PERMISSION_DENIED`.
9. **Terminal State Bypass**: Updating `/trips/trip_archived` after `status == 'archived'`. Expected: `PERMISSION_DENIED`.
10. **Array Exhaustion**: Writing 50 items to `/users/userA.interests` (limit 12) or 20 items to `destinations` (limit 10). Expected: `PERMISSION_DENIED`.
11. **Orphaned Report Creation**: Creating `/reports/rep_1` referencing a nonexistent `tripId` or another user's `tripId`. Expected: `PERMISSION_DENIED`.
12. **Subcollection Cross-Tenant Write**: User B writing `/trips/trip_owned_by_A/assistantMessages/msg_1`. Expected: `PERMISSION_DENIED`.
