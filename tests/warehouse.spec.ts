import { expect, test } from '@playwright/test';
import { getEvalCredentials, loginViaUi } from './helpers';

test.describe('Warehouse Management System E2E', () => {
  test('technician load/unload updates warehouse map and syncs to auditor session within 5s', async ({
    browser,
  }) => {
    const creds = getEvalCredentials();
    const uniqueSuffix = Date.now().toString().slice(-6);
    const palletNumber = `PLT-E2E-${uniqueSuffix}`;
    const barcode = `BC-E2E-${uniqueSuffix}`;

    const techContext = await browser.newContext();
    const auditorContext = await browser.newContext();
    const techPage = await techContext.newPage();
    const auditorPage = await auditorContext.newPage();

    try {
      await loginViaUi(techPage, creds.technician.username, creds.technician.password);
      await loginViaUi(auditorPage, creds.auditor.username, creds.auditor.password);

      // Verify 5x5 floor invariants: A1 transfer point & E5 free
      await expect(techPage.getByTestId('cell-A1')).toHaveAttribute('data-state', 'TRANSFER');
      await expect(techPage.getByTestId('cell-E5')).toHaveAttribute('data-state', 'FREE');
      await expect(auditorPage.getByTestId('cell-E5')).toHaveAttribute('data-state', 'FREE');

      // Auditor cannot initiate Load
      await expect(auditorPage.getByTestId('open-load-dialog')).toHaveCount(0);

      // Technician opens Load dialog and types values; verify 3s polling does not reset inputs
      await techPage.getByTestId('open-load-dialog').click();
      await techPage.getByLabel('Pallet Number').fill(palletNumber);
      await techPage.getByLabel('Barcode').fill(barcode);
      await techPage.getByLabel('Item / Product Name').fill('E2E Test Servo Pack');
      await techPage.getByLabel('Quantity').fill('14');
      await techPage.getByLabel('Destination Storage Location').selectOption('E5');
      await techPage.waitForTimeout(3500);
      await expect(techPage.getByLabel('Pallet Number')).toHaveValue(palletNumber);
      await expect(techPage.getByLabel('Barcode')).toHaveValue(barcode);
      await expect(techPage.getByLabel('Item / Product Name')).toHaveValue('E2E Test Servo Pack');
      await expect(techPage.getByLabel('Quantity')).toHaveValue('14');
      await expect(techPage.getByLabel('Destination Storage Location')).toHaveValue('E5');
      await techPage.getByRole('button', { name: 'Confirm Load' }).click();

      await expect(techPage.getByTestId('cell-E5')).toHaveAttribute('data-state', 'OCCUPIED');
      await expect(techPage.getByTestId('location-inspector')).toContainText(palletNumber);

      // Multi-session sync: Auditor session reflects E5 OCCUPIED within 5 seconds
      await expect(auditorPage.getByTestId('cell-E5')).toHaveAttribute('data-state', 'OCCUPIED', {
        timeout: 5500,
      });
      await auditorPage.getByTestId('cell-E5').click();
      await expect(auditorPage.getByTestId('location-inspector')).toContainText(palletNumber);
      await expect(auditorPage.getByTestId('unload-button')).toHaveCount(0);

      // Technician unloads E5 back through A1
      await techPage.getByTestId('cell-E5').click();
      await techPage.getByTestId('unload-button').click();
      await techPage.getByTestId('confirm-unload-button').click();

      await expect(techPage.getByTestId('cell-E5')).toHaveAttribute('data-state', 'FREE');
      await expect(auditorPage.getByTestId('cell-E5')).toHaveAttribute('data-state', 'FREE', {
        timeout: 5500,
      });
    } finally {
      await techContext.close();
      await auditorContext.close();
    }
  });

  test('auditor inspects 7-day dashboard, shuttle status, and RBAC route boundaries', async ({
    page,
  }) => {
    const creds = getEvalCredentials();
    await loginViaUi(page, creds.auditor.username, creds.auditor.password);

    // Auditor Dashboard
    await page.getByRole('link', { name: 'Auditor Dashboard' }).click();
    await expect(page.getByRole('heading', { name: 'Auditor Dashboard' })).toBeVisible();
    await expect(page.getByTestId('auditor-occupied-count')).toBeVisible();
    await expect(page.getByTestId('auditor-free-count')).toBeVisible();

    const chart = page.getByTestId('occupancy-chart');
    await expect(chart).toBeVisible();
    await expect(chart.locator('[data-testid^="history-bar-"]')).toHaveCount(7);

    // Shuttle Status
    await page.getByRole('link', { name: 'Shuttle Status' }).click();
    await expect(page.getByTestId('shuttle-identifier')).not.toBeEmpty();
    await expect(page.getByTestId('shuttle-status')).not.toBeEmpty();
    await expect(page.getByTestId('shuttle-battery')).toContainText('%');

    // Auditor blocked from Admin route
    await page.goto('/users');
    await expect(page.getByRole('alert')).toContainText('Access Restricted');
  });

  test('admin manages user lifecycle and mobile layout renders warehouse grid cleanly', async ({
    browser,
  }) => {
    const creds = getEvalCredentials();
    const tempUsername = `e2e_worker_${Date.now().toString().slice(-5)}`;
    const tempPassword = 'TempPassword123!';

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();

    try {
      await loginViaUi(adminPage, creds.admin.username, creds.admin.password);
      await adminPage.getByRole('link', { name: 'User Management' }).click();
      await expect(adminPage.getByRole('heading', { name: 'User Management' })).toBeVisible();

      // Create temporary user
      await adminPage.getByTestId('open-create-user').click();
      await adminPage.getByLabel('Username').fill(tempUsername);
      await adminPage.getByLabel('Initial Password (min 8 chars)').fill(tempPassword);
      await adminPage.getByLabel('Role', { exact: true }).selectOption('TECHNICIAN');
      await adminPage.getByRole('button', { name: 'Create Account' }).click();

      const row = adminPage.getByTestId(`user-row-${tempUsername}`);
      await expect(row).toBeVisible();

      // Reassign role to AUDITOR
      await row.getByLabel(`Role for ${tempUsername}`).selectOption('AUDITOR');
      await expect(adminPage.getByRole('status')).toContainText('AUDITOR');

      // Verify new user can sign in and see Auditor Dashboard link
      const userContext = await browser.newContext({ viewport: { width: 375, height: 812 } });
      const userPage = await userContext.newPage();
      try {
        await loginViaUi(userPage, tempUsername, tempPassword);
        await expect(userPage.getByTestId('cell-A1')).toBeVisible();
        await expect(userPage.getByTestId('cell-E5')).toBeVisible();
        const hasOverflow = await userPage.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth
        );
        expect(hasOverflow).toBe(false);
      } finally {
        await userContext.close();
      }

      // Admin removes user access
      await adminPage.getByTestId(`remove-user-${tempUsername}`).click();
      await expect(row).toHaveCount(0);
    } finally {
      await adminContext.close();
    }
  });
});
