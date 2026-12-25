class AdminDashboardPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('/admin');
  }

  async openRegistrationsFor(companyName) {
    const row = this.page.locator('tr', { hasText: companyName }).first();
    await row.getByRole('link', { name: /applicants|registrations|view/i }).click();
  }
}

module.exports = { AdminDashboardPage };
