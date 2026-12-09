# FLIXO HUB Firestore Security Specification

## 1. Data Invariants
1. Only the verified channel owner (`skmuhammed511@gmail.com` with `email_verified == true`) can create, edit, or delete channel settings, videos, media manifests/chunks, posts, and playlists, or delete comments/profiles.
2. Public collections (`channel`, `videos`, `media`, `posts`, `playlists`, `comments`, `profiles`) explicitly require `visibility == 'public'` on list queries.
3. No PII (mobile numbers, PIN codes, text codes, or private emails) is ever stored in `profiles/{profileId}` or any public collection.
4. Comments can only be created when `targetId` references an existing document in `/videos/{targetId}` or `/posts/{targetId}`.
5. Media chunks under `/media/{mediaId}/chunks/{chunkId}` strictly require the parent `/media/{mediaId}` document to belong to `request.auth.uid`.
6. Public engagement updates (`views`, `hypes`, `supporterCount`, `pollOptions`, `friendCount`) are strictly scoped via `affectedKeys().hasOnly(...)` and numeric bounds so non-owners cannot modify titles, URLs, descriptions, or `ownerUid`.
7. All `createdAt` and `updatedAt` timestamps on creates/updates must equal `request.time`.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail with PERMISSION_DENIED)
1. **Unauthenticated Video Create**: Anonymous user sends `POST /videos/v1` -> Rejected (`!isOwner()`).
2. **Spoofed Owner Video Create**: Authenticated user with different email or `email_verified: false` sends `POST /videos/v2` -> Rejected (`!isOwner()`).
3. **Ghost Field Shadow Injection**: Owner sends `POST /videos/v3` with extra `isVerified: true` field -> Rejected (`hasOnly` check fails).
4. **Oversized ID Poisoning**: User attempts `get /videos/<200-char-id>` -> Rejected (`!isValidId()`).
5. **Orphaned Media Chunk**: Non-owner or chunk referencing non-existent `/media/missing` -> Rejected (`exists`/`get` parent gate).
6. **Orphaned Comment**: Visitor posts comment with `targetId: "non_existent_video"` -> Rejected (`exists()` parent gate).
7. **PII Injection on Public Profile**: Visitor sends `{ phone: "+8801..." }` to `/profiles/p1` -> Rejected (`hasOnly` whitelist).
8. **Comment Text Overflow**: Visitor sends 700-char comment -> Rejected (`text.size() <= 600`).
9. **View/Hype Tampering**: Visitor updates `title` alongside `views` -> Rejected (`affectedKeys().hasOnly(['views', 'updatedAt'])`).
10. **Supporter Negative Underflow**: Visitor updates `supporterCount` from `0` to `-1` -> Rejected (`existing().supporterCount > 0`).
11. **Immutable `ownerUid` Hijack**: Update attempts to change `ownerUid` or `createdAt` -> Rejected (`incoming().ownerUid == existing().ownerUid`).
12. **Client-Forged Timestamp**: Create/Update passes custom `createdAt` != `request.time` -> Rejected.
