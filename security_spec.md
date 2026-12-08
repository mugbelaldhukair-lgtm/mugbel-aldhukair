# Security Specification — Bahrain Build & Stone Hub

## 1. Data Invariants
1. **Catalog Integrity**: Only verified administrators may create, edit, or delete documents in `/products/{productId}` and `/storefrontConfig/{configId}`.
2. **RBAC Isolation**: A user's `role` in `/users/{userId}` cannot be escalated by the user on create (`role == 'customer'`) or update (`role` immutable for non-admins). Admin status is verified strictly against `/admins/{uid}` or a verified email claim (`email == 'mugbelaldhukair@gmail.com' && email_verified == true`).
3. **PII & Order Ownership**: `/users/{userId}`, `/orders/{orderId}`, and `/quotes/{quoteId}` contain personal phone numbers and Bahrain street addresses. `get` and `list` operations are strictly restricted to the owning `userId` (`resource.data.userId == request.auth.uid`) or verified admins (`isAdmin()`).
4. **Order & Quote Lifecycle Integrity**: New orders must initialize with `orderStatus == 'Pending'` and `createdAt == request.time`. Customers may only cancel an order while it is `'Pending'`, and cannot alter pricing, totals, or payment verification states.
5. **Relational Review Referential Integrity**: Reviews in `/reviews/{reviewId}` require an existing product document via `exists(/databases/$(database)/documents/products/$(incoming().productId))` and verified author ownership (`incoming().userId == request.auth.uid`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Privilege Escalation (Create)**: Creating `/users/attacker` with `{ role: "admin", ... }`. -> `PERMISSION_DENIED`.
2. **Self-Privilege Escalation (Update)**: Updating `/users/uid` with `affectedKeys: ['role']` -> `{ role: "admin" }`. -> `PERMISSION_DENIED`.
3. **Email Spoofing Admin Bypass**: Request with `email: "mugbelaldhukair@gmail.com"` and `email_verified: false` writing to `/products/p1`. -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Orders**: Creating `/orders/o1` with an extra ghost key `{ isPaidOverride: true }`. -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Orders**: Authenticated user A creating `/orders/o2` with `userId: "user_B"`. -> `PERMISSION_DENIED`.
6. **Order Total Tampering / State Shortcutting**: Customer creating `/orders/o3` with `orderStatus: "Delivered"` or updating `totalBHD: 0.001`. -> `PERMISSION_DENIED`.
7. **Terminal State Mutation**: Customer attempting to update `/orders/o4` after `orderStatus` reached `"Delivered"`. -> `PERMISSION_DENIED`.
8. **Cross-User PII Read / List Scraping**: Authenticated user A calling `get` on `/orders/userB_order` or `list` on `/orders` without `where('userId', '==', uid)`. -> `PERMISSION_DENIED`.
9. **ID Poisoning / Resource Exhaustion**: Writing to `/products/<1500-char-invalid-id!@#>` or injecting >10 image URLs into `images`. -> `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: Creating a quote in `/quotes/q1` with backdated `createdAt` (`!= request.time`). -> `PERMISSION_DENIED`.
11. **Orphaned Review Write**: Creating a review in `/reviews/r1` referencing a non-existent `productId: "ghost_sku_999"`. -> `PERMISSION_DENIED`.
12. **Unverified Quote Price Manipulation**: Contractor updating their own `/quotes/q1` to set `status: "Approved"` and `quotedPriceBHD: 1.000`. -> `PERMISSION_DENIED`.
