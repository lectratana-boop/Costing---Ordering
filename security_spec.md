# Security Specification — Cost - Ord

## 1. Data Invariants
1. **Owner Integrity**: Every `/costOrdEntries/{entryId}`, `/orgNodes/{nodeId}`, `/techMembers/{memberId}`, `/techRelations/{relationId}`, and `/pendingTasks/{taskId}` document MUST carry an `ownerId` matching `request.auth.uid` on creation, and `ownerId` is immutable on update.
2. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Role Protection**: Regular users registering at `/users/{userId}` can only create their profile with `role == 'member'` and cannot escalate to `'admin'` (`lectratana@gmail.com` is the verified admin email).
4. **PII Isolation**: User email addresses are stored exclusively in `/users/{userId}/private/{docId}`, readable and writable only by the owning user or the verified admin.
5. **Temporal Integrity**: `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on both create and update.
6. **Strict Schema & Bounds**: Unknown shadow fields are rejected via `hasOnly` / `hasAll`, and every string field (including `customerMens`, `customerLadies`, `garmentTech`, `patternTech`, and `roleType`) enforces explicit length and enum constraints matching `firebase-blueprint.json`.
7. **Terminal State Locking**: Once a `CostOrdEntry` reaches `status == 'Validé'`, non-admin users cannot mutate it further.
8. **Secure List Queries**: No blanket `allow list` rules; every list query enforces `resource.data.ownerId == request.auth.uid || isAdminEmail()` without `get()`/`exists()` lookups.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: Create `/costOrdEntries/e1` with `auth == null`.
2. **Unverified Email Write**: Create `/costOrdEntries/e1` with `email_verified == false`.
3. **Owner Spoofing**: Create `/costOrdEntries/e1` with `ownerId: "victim-uid"` while authenticated as `"attacker-uid"`.
4. **Shadow Field Injection**: Create `/costOrdEntries/e1` with extra ghost field `isApproved: true`.
5. **Privilege Escalation**: Create `/users/attacker-uid` with `role: "admin"`.
6. **Admin Email Spoof**: Read `/costOrdEntries/other-uid-doc` with `email: "lectratana@gmail.com"` and `email_verified: false`.
7. **PII Cross-Read**: Read `/users/victim-uid/private/info` as `"attacker-uid"`.
8. **ID Poisoning**: Create `/costOrdEntries/bad id with spaces!` or a 300-character ID.
9. **String Exhaustion**: Create `/costOrdEntries/e1` with a 5,000-character `style` or `notes` field.
10. **Immutable Field Mutation**: Update `/costOrdEntries/e1` changing `ownerId` or `createdAt`.
11. **Backdated Timestamp**: Create `/costOrdEntries/e1` with client-forged `createdAt` instead of `request.time`.
12. **Terminal State Bypass**: Non-admin user updating a `CostOrdEntry` whose existing `status` is `'Validé'`.
