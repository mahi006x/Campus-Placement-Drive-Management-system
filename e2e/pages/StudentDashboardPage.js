class StudentDashboardPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('/dashboard');
  }

  driveCard(companyName) {
    return this.page.locator('div.cursor-pointer', { hasText: companyName }).first();
  }

  async openDrive(companyName) {
    await this.driveCard(companyName).click();
  }
}

module.exports = { StudentDashboardPage };
