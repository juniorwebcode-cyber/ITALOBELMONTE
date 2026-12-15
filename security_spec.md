# Security Specification & Hardening Audit

## 1. Data Invariants
1. **Works (`/works/{workId}`)**: Publicly readable (`get`, `list`), strictly writable (`create`, `update`, `delete`) only by authenticated admin (`isAdmin()`). Document IDs must match `^[a-zA-Z0-9_\-]+$` and stay `<= 128` chars. `createdAt` is immutable and strictly set to `request.time` on creation.
2. **Posts (`/posts/{postId}`)**: Publicly readable only when `resource.data.published == true` (enforced directly in both `allow get` and `allow list`); admins may read all posts including drafts. Strictly writable only by `isAdmin()`. `createdAt` is immutable and set to `request.time`.
3. **Newsletter (`/newsletter/{subscriberId}`)**: Public `create` is strictly restricted to `{ email, createdAt }` with valid email format (`<= 254` chars) and `createdAt == request.time`. Public `get`, `list`, `update`, `delete` are completely denied to protect subscriber PII. Only `isAdmin()` may `get`, `list`, or `delete` subscribers.
4. **Media Assets (`/mediaAssets/{assetId}`)**: Private to `isAdmin()` for all reads and writes.
5. **Admins (`/admins/{adminId}`)**: Users may check their own admin marker document (`get`), never write or list.

## 2. The "Dirty Dozen" Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Shadow Field Injection on Newsletter**: `{ "email": "reader@example.com", "createdAt": "<request.time>", "isAdmin": true }` -> Blocked by `hasOnly(['email', 'createdAt'])`.
2. **Newsletter PII Scraping**: Unauthenticated `list` or `get` on `/newsletter` -> Blocked by `allow get, list: if isAdmin()`.
3. **Invalid Email / Oversized Payload on Newsletter**: `{ "email": "not-an-email", "createdAt": "<request.time>" }` or 10KB string -> Blocked by regex and `.size() <= 254`.
4. **Timestamp Forgery on Newsletter**: `{ "email": "a@b.com", "createdAt": "2020-01-01T00:00:00Z" }` -> Blocked by `createdAt == request.time`.
5. **Unauthenticated Work Creation**: Non-admin `create` on `/works/hack1` -> Blocked by `isAdmin()`.
6. **ID Poisoning on Work**: Creating `/works/bad$id..//123` -> Blocked by `isValidId(workId)`.
7. **Shadow Field on Work Update**: Admin or attacker updating `/works/w1` with extra `secretRole: "owner"` -> Blocked by `affectedKeys().hasOnly(...)` and `hasOnly(...)`.
8. **Immutable `createdAt` Tampering on Post**: Attempting to alter `createdAt` during `update` on `/posts/p1` -> Blocked by `incoming().createdAt == existing().createdAt`.
9. **Public Listing of Draft Posts**: Unauthenticated `list` on `/posts` without `where('published', '==', true)` -> Blocked by `allow list: if resource.data.published == true || isAdmin()`.
10. **Unauthenticated Storage / MediaAsset Injection**: Non-admin `create` on `/mediaAssets/file1` -> Blocked by `isAdmin()`.
11. **Non-Admin User Self-Escalation**: Signed-in non-admin user writing `/admins/{uid}` -> Blocked by `allow write: if false`.
12. **Oversized Blog Content DoS**: Writing a 50KB `excerpt` (`> 400` chars) or `title` (`> 160` chars) on `/posts/p1` -> Blocked by `.size() <= max`.
