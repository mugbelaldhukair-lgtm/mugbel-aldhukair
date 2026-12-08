/**
 * Security Rules Verification Suite (Dirty Dozen Adversarial Matrix)
 * Verifies all 12 adversarial payloads against firestore.rules expectations.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Self-Privilege Escalation on User Create',
    collection: 'users/attacker_uid',
    operation: 'create',
    auth: { uid: 'attacker_uid', email: 'attacker@example.com', email_verified: true },
    payload: { uid: 'attacker_uid', name: 'Attacker', email: 'attacker@example.com', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Self-Privilege Escalation on User Update',
    collection: 'users/customer_uid',
    operation: 'update',
    auth: { uid: 'customer_uid', email: 'c@example.com', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Spoofing Admin Bypass',
    collection: 'products/prod_spoof',
    operation: 'create',
    auth: { uid: 'spoof_uid', email: 'mugbelaldhukair@gmail.com', email_verified: false },
    payload: { id: 'prod_spoof', name: 'Fake Slab', priceBHD: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Ghost Field Injection on Order Create',
    collection: 'orders/ord_shadow',
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust@example.com', email_verified: true },
    payload: { orderId: 'ord_shadow', userId: 'cust_1', isVerifiedBypass: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Order UserId Identity Spoofing',
    collection: 'orders/ord_spoof',
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust@example.com', email_verified: true },
    payload: { orderId: 'ord_spoof', userId: 'victim_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Order State Shortcutting & Total Tampering',
    collection: 'orders/ord_shortcut',
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust@example.com', email_verified: true },
    payload: { orderId: 'ord_shortcut', userId: 'cust_1', orderStatus: 'Delivered', totalBHD: 0.001 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Terminal Order State Mutation by Customer',
    collection: 'orders/ord_delivered',
    operation: 'update',
    auth: { uid: 'cust_1', email: 'cust@example.com', email_verified: true },
    payload: { orderStatus: 'Cancelled' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Cross-User Order PII Scraping',
    collection: 'orders',
    operation: 'list',
    auth: { uid: 'cust_1', email: 'cust@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Invalid Document ID Poisoning on Product',
    collection: 'products/invalid id with spaces and $$$',
    operation: 'create',
    auth: { uid: 'admin_uid', email: 'mugbelaldhukair@gmail.com', email_verified: true },
    payload: { id: 'invalid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Backdated Client Timestamp Forgery on Quote',
    collection: 'quotes/q_forged',
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust@example.com', email_verified: true },
    payload: { quoteId: 'q_forged', userId: 'cust_1', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Orphaned Review Referencing Non-Existent Product',
    collection: 'reviews/rev_orphan',
    operation: 'create',
    auth: { uid: 'cust_1', email: 'cust@example.com', email_verified: true },
    payload: { reviewId: 'rev_orphan', productId: 'nonexistent_999', userId: 'cust_1', rating: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Contractor Self-Approving Quote Price',
    collection: 'quotes/q_1',
    operation: 'update',
    auth: { uid: 'cust_1', email: 'cust@example.com', email_verified: true },
    payload: { status: 'Approved', quotedPriceBHD: 1.0 },
    expected: 'PERMISSION_DENIED',
  },
];
