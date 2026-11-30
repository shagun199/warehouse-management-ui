import { expect, type Page } from '@playwright/test';

export interface EvalCredentials {
  admin: { username: string; password: string };
  auditor: { username: string; password: string };
  technician: { username: string; password: string };
}

export function getEvalCredentials(): EvalCredentials {
  const adminUser = process.env.EVAL_ADMIN_USERNAME;
  const adminPass = process.env.EVAL_ADMIN_PASSWORD;
  const auditorUser = process.env.EVAL_AUDITOR_USERNAME;
  const auditorPass = process.env.EVAL_AUDITOR_PASSWORD;
  const techUser = process.env.EVAL_TECHNICIAN_USERNAME;
  const techPass = process.env.EVAL_TECHNICIAN_PASSWORD;

  if (!adminUser || !adminPass || !auditorUser || !auditorPass || !techUser || !techPass) {
    throw new Error(
      'Missing EVAL_* credentials. Set EVAL_ADMIN_USERNAME/PASSWORD, EVAL_AUDITOR_USERNAME/PASSWORD, and EVAL_TECHNICIAN_USERNAME/PASSWORD.'
    );
  }

  return {
    admin: { username: adminUser, password: adminPass },
    auditor: { username: auditorUser, password: auditorPass },
    technician: { username: techUser, password: techPass },
  };
}

export async function loginViaUi(page: Page, username: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('current-username')).toHaveText(username);
}
