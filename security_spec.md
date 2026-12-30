# Little Chapters Security Specification

## 1. Data Invariants

1. **Strict Single-Tenant Ownership**: Every record lives under `/users/{userId}/...`. Only the authenticated user with `request.auth.uid == userId` may read or list documents. Writes additionally require `request.auth.token.email_verified == true`.
2. **Owner Field Integrity**: Every document carries an `ownerId` field that must equal `request.auth.uid` on create and remain immutable on update.
3. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` (on mutable entities) must equal `request.time` on create and update.
4. **No Shadow Fields**: Every `create` checks `keys().hasAll(...) && keys().hasOnly(...)`. Every `update` checks `incoming().diff(existing()).affectedKeys().hasOnly(...)` inside named action branches.
5. **Bounded Payloads**: Every string enforces `size() <= maxLength`. `photoFileIds` is bounded to `<= 6` items with element validation. File chunks are capped at `750000` chars and `chunkIndex` `0..3`.
6. **Valid IDs**: Single-document `get`, `create`, `update`, and `delete` enforce `isValidId()` (`^[a-zA-Z0-9_\\-]+$`, length `<= 128`).
7. **List Query Enforcement**: Every `allow list` explicitly checks `resource.data.ownerId == request.auth.uid` in addition to matching the parent `userId` path wildcard.
8. **Private Files Isolation**: File metadata and binary chunks live strictly under `/users/{userId}/files/{fileId}` and `/users/{userId}/fileChunks/{chunkId}`, completely inaccessible to any other user.
9. **Immutable File Chunks**: File metadata and chunk documents cannot be overwritten after creation (delete and re-upload instead).

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Cross-User Profile Read**: User B attempts `get /users/userA/profile/child`. Expected: `PERMISSION_DENIED`.
2. **Owner Spoofing on Create**: User A creates `/users/userA/milestones/m1` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection**: User A creates `/users/userA/reminders/r1` with extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
4. **Client Timestamp Forgery**: User A creates `/users/userA/growth/g1` with backdated `createdAt`. Expected: `PERMISSION_DENIED`.
5. **Unverified Email Write**: User A with `email_verified: false` writes to `/users/userA/profile/child`. Expected: `PERMISSION_DENIED`.
6. **Oversized String Poisoning**: User A writes a 5000-char `title` to `/users/userA/healthRecords/h1`. Expected: `PERMISSION_DENIED`.
7. **Invalid Date Format**: User A writes `dob: "29/12/2026"` instead of `YYYY-MM-DD` to `/users/userA/profile/child`. Expected: `PERMISSION_DENIED`.
8. **Invalid MIME Type Upload**: User A writes `mimeType: "text/html"` to `/users/userA/files/f1`. Expected: `PERMISSION_DENIED`.
9. **Unbounded Array Injection**: User A writes 20 items into `photoFileIds` on `/users/userA/milestones/m1`. Expected: `PERMISSION_DENIED`.
10. **Immutable Owner Mutation**: User A updates `/users/userA/memories/mem1` changing `ownerId` to `"userB"`. Expected: `PERMISSION_DENIED`.
11. **Malformed Document ID**: User A creates `/users/userA/milestones/bad$id!`. Expected: `PERMISSION_DENIED`.
12. **Out-of-Range Growth Value**: User A writes `weightKg: -5` or `heightCm: 500` to `/users/userA/growth/g1`. Expected: `PERMISSION_DENIED`.
