/**
 * Demo customers for `npm run db:seed`.
 *
 * All addresses use `demo.example.com`, a subdomain of a domain reserved for
 * documentation (RFC 2606), so they can never belong to a real person. The seed
 * and the reset only ever touch customer accounts on this domain.
 */

export const DEMO_EMAIL_DOMAIN = 'demo.example.com';

export interface DemoCustomer {
  email: string;
  firstName: string;
  lastName: string;
  /** How long ago the account was registered, in days. */
  registeredDaysAgo: number;
}

const customer = (
  firstName: string,
  lastName: string,
  registeredDaysAgo: number,
): DemoCustomer => ({
  email: `${firstName}.${lastName}`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z.]/g, '')
    .concat(`@${DEMO_EMAIL_DOMAIN}`),
  firstName,
  lastName,
  registeredDaysAgo,
});

export const demoCustomers: DemoCustomer[] = [
  customer('Anna', 'Schmidt', 410),
  customer('Lukas', 'Becker', 395),
  customer('Sofia', 'Rossi', 360),
  customer('Mateo', 'García', 320),
  customer('Emma', 'Janssen', 280),
  customer('Jonas', 'Nielsen', 240),
  customer('Chloé', 'Martin', 200),
  customer('Arben', 'Krasniqi', 160),
  customer('Mia', 'Novak', 120),
  customer('Daniel', 'Weber', 75),
  customer('Elena', 'Popescu', 40),
  customer('Liam', "O'Connor", 14),
];
