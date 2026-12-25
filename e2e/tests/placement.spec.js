const { test, expect } = require('@playwright/test');
const { resetE2eDatabase } = require('../support/reset');
const { LoginPage } = require('../pages/LoginPage');
const { StudentDashboardPage } = require('../pages/StudentDashboardPage');
const { DriveDetailsPage } = require('../pages/DriveDetailsPage');
const { MyApplicationsPage } = require('../pages/MyApplicationsPage');
const { AdminDashboardPage } = require('../pages/AdminDashboardPage');
const { ManageDrivePage } = require('../pages/ManageDrivePage');
const { AssistantPage } = require('../pages/AssistantPage');

test.describe('Campus Placement Drive Management System', () => {
  test.beforeEach(async () => {
    await resetE2eDatabase();
  });

  test('1. Aarav registers for Google, sees it in My Applications, and seats drop 5 to 4', async ({ page }) => {
    const login = new LoginPage(page);
    const dashboard = new StudentDashboardPage(page);
    const details = new DriveDetailsPage(page);
    const apps = new MyApplicationsPage(page);

    await login.loginAsStudent('aarav@college.edu', 'student123');
    await expect(page).toHaveURL(/\/dashboard/);

    const googleCard = dashboard.driveCard('Google');
    await expect(googleCard).toContainText('Eligible');
    await expect(googleCard).toContainText('5 Seats');

    await dashboard.openDrive('Google');
    await details.register();
    await expect(page.getByText(/Successfully registered/i)).toBeVisible();
    await expect(page.getByText(/4 Seats Available/i)).toBeVisible();

    await apps.goto();
    await expect(page.getByText('Google')).toBeVisible();

    await dashboard.goto();
    await expect(dashboard.driveCard('Google')).toContainText('4 Seats');
  });

  test('2. Kabir sees ineligible drives and registration is blocked with reasons', async ({ page }) => {
    const login = new LoginPage(page);
    const dashboard = new StudentDashboardPage(page);

    await login.loginAsStudent('kabir@college.edu', 'student123');
    await expect(page).toHaveURL(/\/dashboard/);

    const googleCard = dashboard.driveCard('Google');
    await expect(googleCard).toContainText('Ineligible');

    await dashboard.openDrive('Google');
    await expect(page.getByText(/You do not meet the eligibility requirements/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /ineligible to register/i })).toBeDisabled();
  });

  test('3. Cognizant GenC Elevate shows Full / No Seats', async ({ page }) => {
    const login = new LoginPage(page);
    const dashboard = new StudentDashboardPage(page);

    await login.loginAsStudent('aarav@college.edu', 'student123');
    await expect(page).toHaveURL(/\/dashboard/);

    const cognizantCard = dashboard.driveCard('Cognizant GenC Elevate');
    await expect(cognizantCard).toContainText('Full / No Seats');
  });

  test('4. Admin creates a drive and student sees it on the dashboard', async ({ page }) => {
    const login = new LoginPage(page);
    const manage = new ManageDrivePage(page);
    const dashboard = new StudentDashboardPage(page);

    await login.loginAsAdmin('admin@college.edu', 'admin123');
    await expect(page).toHaveURL(/\/admin/);

    await manage.gotoCreate();
    const futureDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16);
    await manage.createDrive({
      companyName: 'E2E TestCorp',
      role: 'Platform Engineer',
      packageLPA: 14.5,
      driveDate: futureDate,
      seatsAvailable: 12,
      description: 'Created during Playwright E2E test.',
      minCGPA: 7.0,
      maxBacklogs: 1,
      branches: ['CSE', 'ECE'],
    });
    await expect(page.getByText(/Placement drive created successfully/i)).toBeVisible();

    await page.getByRole('button', { name: /logout/i }).click();
    await login.loginAsStudent('aarav@college.edu', 'student123');
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(dashboard.driveCard('E2E TestCorp')).toBeVisible();
  });

  test('5. Admin updates registration status to Shortlisted and student sees it', async ({ page }) => {
    const login = new LoginPage(page);
    const dashboard = new StudentDashboardPage(page);
    const details = new DriveDetailsPage(page);
    const adminDash = new AdminDashboardPage(page);
    const apps = new MyApplicationsPage(page);

    await login.loginAsStudent('aarav@college.edu', 'student123');
    await expect(page).toHaveURL(/\/dashboard/);
    await dashboard.openDrive('Google');
    await expect(page).toHaveURL(/\/drive\//);
    await details.register();
    await expect(page.getByText(/Successfully registered/i)).toBeVisible();

    await page.getByRole('button', { name: /logout/i }).click();
    await login.loginAsAdmin('admin@college.edu', 'admin123');
    await expect(page).toHaveURL(/\/admin/);

    await adminDash.openRegistrationsFor('Google');
    const aaravRow = page.locator('tr', { hasText: 'Aarav Sharma' }).first();
    await aaravRow.locator('select').selectOption('Shortlisted');
    await expect(aaravRow.locator('select')).toHaveValue('Shortlisted');

    await page.getByRole('button', { name: /logout/i }).click();
    await login.loginAsStudent('aarav@college.edu', 'student123');
    await expect(page).toHaveURL(/\/dashboard/);
    await apps.goto();
    await expect(page.getByText('Shortlisted')).toBeVisible();
  });

  test('6. Role protection redirects student away from /admin and unauthenticated from /dashboard', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);

    const login = new LoginPage(page);
    await login.loginAsStudent('aarav@college.edu', 'student123');
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto('/admin');
    await expect(page).not.toHaveURL(/\/admin$/);
  });

  test('7. [UI test with mocked responses] Assistant chat renders answer and cited sources', async ({ page }) => {
    await page.route('**/api/assistant/ask', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          answer: 'Google requires a minimum CGPA of 8.5 [1].',
          sources: [
            { id: 1, title: 'Google - Software Engineer', sourceType: 'drive', sourceId: 'mock-id', score: 0.91 },
          ],
        }),
      });
    });

    const login = new LoginPage(page);
    const assistant = new AssistantPage(page);

    await login.loginAsStudent('aarav@college.edu', 'student123');
    await expect(page).toHaveURL(/\/dashboard/);
    await assistant.goto();
    await assistant.ask('What is the minimum CGPA for Google?');

    await expect(page.getByText(/Google requires a minimum CGPA of 8.5/i)).toBeVisible();
    await page.getByRole('button', { name: /sources \(1\)/i }).click();
    await expect(page.getByText(/Google - Software Engineer/i)).toBeVisible();
  });

  test('8. [UI test with mocked responses] Resume match badges and admin Match % column render and sort', async ({ page }) => {
    const login = new LoginPage(page);
    const dashboard = new StudentDashboardPage(page);
    const details = new DriveDetailsPage(page);
    const adminDash = new AdminDashboardPage(page);

    await page.route('**/api/matches/me', async (route) => {
      const apiDrivesRes = await page.request.get(`${process.env.E2E_API_URL || 'http://localhost:5000/api'}/drives`, {
        headers: { Authorization: route.request().headers().authorization || '' },
      });
      const drives = await apiDrivesRes.json();
      const payload = drives.map((d) => ({
        driveId: d._id,
        matchPercent: d.companyName === 'Google' ? 88 : 42,
        matchedSkills: ['java', 'python'],
        missingSkills: ['c++'],
        confidence: 'high',
      }));
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) });
    });

    await login.loginAsStudent('aarav@college.edu', 'student123');
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(dashboard.driveCard('Google')).toContainText('88% match');

    await dashboard.openDrive('Google');
    await details.register();
    await expect(page.getByText(/Successfully registered/i)).toBeVisible();

    await page.route('**/api/matches/drive/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            registrationId: 'mock-reg-1',
            userId: 'mock-u-1',
            name: 'Aarav Sharma',
            email: 'aarav@college.edu',
            branch: 'CSE',
            cgpa: 9.2,
            backlogs: 0,
            matchPercent: 88,
            matchedSkills: ['java'],
            missingSkills: ['c++'],
            confidence: 'high',
          },
        ]),
      });
    });

    await page.getByRole('button', { name: /logout/i }).click();
    await login.loginAsAdmin('admin@college.edu', 'admin123');
    await adminDash.openRegistrationsFor('Google');
    await expect(page.getByRole('columnheader', { name: 'Match %' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Sort: Match %/i })).toBeVisible();
  });
});
