import { test, expect, Page } from '@playwright/test';

async function loginAs(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20000 });
}

test.describe('CDIP Playwright E2E & Regression Tests', () => {
  test('1. Auth Flows: Invalid login, Forgot Password page, Reset/Verify routes, and 404 page', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByText('Demo accounts:')).toBeVisible();

    // Invalid login
    await page.locator('#email').fill('student@demo.edu');
    await page.locator('#password').fill('WrongPass123');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText(/Invalid credentials|Invalid email or password/i)).toBeVisible({ timeout: 15000 });

    // Forgot password flow
    await page.getByRole('link', { name: /Forgot password/i }).click();
    await expect(page).toHaveURL(/\/forgot-password/);
    await expect(page.getByRole('heading', { name: 'Forgot password' })).toBeVisible({ timeout: 15000 });
    const fpEmail = page.locator('#email');
    await fpEmail.click();
    await fpEmail.fill('student@demo.edu');
    await page.getByRole('button', { name: /Send reset link/i }).click();
    await expect(page.getByText(/Check your email for the reset link/i)).toBeVisible({ timeout: 15000 });

    // Back to login
    await page.getByRole('button', { name: /Back to login/i }).click();
    await expect(page).toHaveURL(/\/login/);

    // Reset password & verify email routes exist cleanly
    await page.goto('/reset-password?token=dummy-token');
    await expect(page.getByRole('heading', { name: 'Reset Password' })).toBeVisible();
    await page.goto('/verify-email');
    await expect(page.getByRole('heading', { name: 'Email Verification' })).toBeVisible();

    // 404 route check
    await page.goto('/non-existent-route-xyz');
    await expect(page.getByText('404')).toBeVisible();
    await expect(page.getByText('Page not found')).toBeVisible();
  });

  test('2. Mess Operator Role: Menu Management (Create/Add Dish/Publish), Gate Scanner, Scorecard', async ({ page }) => {
    const pageErrors: string[] = [];
    const scorecardErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.url().includes('/scorecard') && res.status() >= 400) {
        scorecardErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    await loginAs(page, 'operator@demo.edu', 'Operator@123');

    // Menu Management
    await page.getByRole('link', { name: 'Menu Management' }).click();
    await expect(page).toHaveURL(/\/menu-management/);
    await expect(page.getByText('Main Dining Hall')).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByRole('button', { name: "Create Today's Menu" }).or(page.getByRole('button', { name: 'Add Dish' }).first())
    ).toBeVisible({ timeout: 15000 });

    const createBtn = page.getByRole('button', { name: "Create Today's Menu" });
    if (await createBtn.isVisible().catch(() => false)) {
      await createBtn.click();
      await expect(page.getByRole('button', { name: 'Add Dish' }).first()).toBeVisible({ timeout: 15000 });
    }

    const publishBtn = page.getByRole('button', { name: 'Publish Menu' });
    if (await publishBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await publishBtn.click();
      await expect(page.getByText(/Menu published/i)).toBeVisible({ timeout: 15000 });
    }

    // Add dish button & form test
    const addDishBtn = page.getByRole('button', { name: 'Add Dish' }).first();
    await expect(addDishBtn).toBeVisible({ timeout: 10000 });
    await addDishBtn.click();
    await page.getByPlaceholder('Dish name').fill('Paneer Tikka');
    await page.getByRole('button', { name: 'Save Dish' }).click();
    await expect(page.getByText('Paneer Tikka').first()).toBeVisible({ timeout: 15000 });

    // Gate Scanner
    await page.getByRole('link', { name: 'Gate Scanner' }).click();
    await expect(page).toHaveURL(/\/attendance-scan/);
    const rollInput = page.getByPlaceholder('e.g. CS2024001');
    await rollInput.click();
    await rollInput.fill('CS2024001');
    await page.getByRole('button', { name: /Verify & Log Attendance/i }).click();
    await expect(page.getByRole('heading', { name: 'Amit Kumar' })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Total Enrolled Students')).toBeVisible();

    // Contractor Scorecard (must return 200 now!)
    await page.getByRole('link', { name: 'Contractor Scorecard' }).click();
    await expect(page).toHaveURL(/\/scorecard/);
    await expect(page.getByText('Fresh Foods Catering')).toBeVisible({ timeout: 15000 });
    expect(scorecardErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('3. Student Role: Full E2E Feature Walkthrough, Real QR Pass & RBAC Checks', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await loginAs(page, 'student@demo.edu', 'Student@123');

    // Dashboard cards
    await expect(page.getByText("Today's Rating")).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Total Feedback')).toBeVisible();

    // Digital Pass Modal in Header (Real QR image + Meal selector + Copy Token)
    await page.getByRole('button', { name: /Digital Pass/i }).click();
    await expect(page.getByText('Digital Meal Pass')).toBeVisible();
    await expect(page.getByText(/Roll #: CS2024001/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByAltText(/Meal Pass QR for CS2024001/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Copy Token/i })).toBeVisible();
    await page.getByRole('button', { name: 'Close Digital Pass' }).click();

    // Menu page & navigation
    await page.getByRole('link', { name: 'Menu', exact: true }).click();
    await expect(page).toHaveURL(/\/menu$/);
    await expect(page.getByText('Daily Menu')).toBeVisible();

    // Rate Meal page (should show meals OR clean empty state, NEVER infinite skeleton)
    await page.getByRole('link', { name: 'Rate Meal' }).click();
    await expect(page).toHaveURL(/\/rate/);
    await expect(page.getByText("Rate Today's Meal")).toBeVisible();

    // Skip Meal page (should show history list too)
    await page.getByRole('link', { name: 'Skip Meal' }).click();
    await expect(page).toHaveURL(/\/skip-meal/);
    await expect(page.getByText('My Skip Requests')).toBeVisible({ timeout: 15000 });

    // Complaints page
    await page.getByRole('link', { name: 'Complaints' }).click();
    await expect(page).toHaveURL(/\/complaints/);
    await page.getByRole('button', { name: /File Complaint/i }).click();
    await expect(page.locator('#title')).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();

    // Suggestions, Polls, Announcements
    await page.getByRole('link', { name: 'Suggestions' }).click();
    await expect(page).toHaveURL(/\/suggestions/);
    await expect(page.getByRole('button', { name: /Submit Suggestion/i })).toBeVisible();

    await page.getByRole('link', { name: 'Polls' }).click();
    await expect(page).toHaveURL(/\/polls/);

    await page.getByRole('link', { name: 'Announcements' }).click();
    await expect(page).toHaveURL(/\/announcements/);

    // Global Search & Notifications & Settings Theme Toggle & Header Titles
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page).toHaveURL(/\/search/);
    await expect(page.getByRole('banner').getByRole('heading', { name: 'Search' })).toBeVisible();
    await page.locator('#search').fill('zzzznotfound999');
    await page.locator('#search').press('Enter');
    await expect(page.getByText('No results found')).toBeVisible({ timeout: 15000 });

    await page.getByRole('button', { name: 'Notifications' }).click();
    await expect(page).toHaveURL(/\/notifications/);
    await expect(page.getByRole('banner').getByRole('heading', { name: 'Notifications' })).toBeVisible();

    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page).toHaveURL(/\/settings/);
    await expect(page.getByRole('banner').getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(page.getByText('Demo University')).toBeVisible({ timeout: 10000 });
    const themeBtn = page.getByRole('button', { name: /Switch to (dark|light)/i });
    await themeBtn.click();
    await themeBtn.click();

    // RBAC direct URL check for student
    for (const restricted of ['/colleges', '/students', '/audit-logs', '/onboarding', '/reports', '/analytics']) {
      await page.goto(restricted);
      await expect(page).toHaveURL(/\/dashboard/);
    }

    await page.getByRole('button', { name: 'Logout' }).click();
    await expect(page).toHaveURL(/\/login/);
    expect(pageErrors).toEqual([]);
  });

  test('4. College Admin / Warden: Analytics, Reports (CSV/PDF/Excel), Students, Hostels, Polls/Ann Create', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await loginAs(page, 'admin@demo.edu', 'Admin@123');

    await page.getByRole('link', { name: 'Analytics' }).click();
    await expect(page).toHaveURL(/\/analytics/);
    await expect(page.getByText('Rating Trends')).toBeVisible();

    await page.getByRole('link', { name: 'Reports' }).click();
    await expect(page).toHaveURL(/\/reports/);
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'CSV' }).first().click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('.csv');
    await expect(page.getByRole('button', { name: 'PDF' }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Excel' }).first()).toBeVisible();

    await page.getByRole('link', { name: 'Students' }).click();
    await expect(page).toHaveURL(/\/students/);
    await expect(page.getByText('Amit Kumar')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('CS2024001')).toBeVisible();

    await page.getByRole('link', { name: 'Hostels' }).click();
    await expect(page).toHaveURL(/\/hostels/);
    await expect(page.getByText('Boys Hostel A')).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('button', { name: /Add Hostel/i })).toBeVisible();

    await page.getByRole('link', { name: 'Polls' }).click();
    await expect(page).toHaveURL(/\/polls/);
    await expect(page.getByRole('button', { name: /Create Poll/i })).toBeVisible();

    await page.getByRole('link', { name: 'Announcements' }).click();
    await expect(page).toHaveURL(/\/announcements/);
    await expect(page.getByRole('button', { name: /New Announcement/i })).toBeVisible();

    await page.getByRole('link', { name: 'Complaints' }).click();
    await expect(page).toHaveURL(/\/complaints/);
    const resolveReplyBtn = page.getByRole('button', { name: 'Resolve / Reply' }).first();
    if (await resolveReplyBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await resolveReplyBtn.click();
      await page.getByPlaceholder('Optional resolution note...').fill('Issue verified and fixed');
      await page.getByRole('button', { name: 'Mark Resolved' }).click();
      await expect(page.getByText('Issue verified and fixed').first()).toBeVisible({ timeout: 15000 });
    }

    await page.getByRole('link', { name: 'Audit Logs' }).click();
    await expect(page).toHaveURL(/\/audit-logs/);
    expect(pageErrors).toEqual([]);
  });

  test('5. Super Admin Role: Platform Overview, Analytics, Colleges, Onboarding Validation', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await loginAs(page, 'superadmin@cdip.io', 'SuperAdmin@123');

    await expect(page.getByText('Platform Overview')).toBeVisible({ timeout: 15000 });

    await page.getByRole('link', { name: 'Analytics' }).click();
    await expect(page).toHaveURL(/\/analytics/);
    await expect(page.getByText('Platform Analytics')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Active Colleges')).toBeVisible();

    await page.getByRole('link', { name: 'Colleges' }).click();
    await expect(page).toHaveURL(/\/colleges/);
    await expect(page.getByText('Demo University')).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('button', { name: /Add College/i })).toBeVisible();

    await page.getByRole('link', { name: 'Onboarding' }).click();
    await expect(page).toHaveURL(/\/onboarding/);
    await page.getByRole('button', { name: 'Launch College' }).click();
    await expect(page.getByText(/College name must be at least 2 characters/i)).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
