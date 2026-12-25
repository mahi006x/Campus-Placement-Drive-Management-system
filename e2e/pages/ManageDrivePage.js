class ManageDrivePage {
  constructor(page) {
    this.page = page;
  }

  async gotoCreate() {
    await this.page.goto('/admin/create');
  }

  async createDrive({ companyName, role, packageLPA, driveDate, seatsAvailable, description, minCGPA, maxBacklogs, branches }) {
    await this.page.locator('input[name="companyName"]').fill(companyName);
    await this.page.locator('input[name="role"]').fill(role);
    await this.page.locator('input[name="packageLPA"]').fill(String(packageLPA));
    await this.page.locator('input[name="driveDate"]').fill(driveDate);
    await this.page.locator('input[name="seatsAvailable"]').fill(String(seatsAvailable));
    await this.page.locator('textarea[name="description"]').fill(description);
    await this.page.locator('input[name="minCGPA"]').fill(String(minCGPA));
    await this.page.locator('input[name="maxBacklogs"]').fill(String(maxBacklogs));

    for (const branch of branches) {
      await this.page.locator('div.cursor-pointer', { hasText: new RegExp(`^${branch}$`) }).click();
    }

    await this.page.getByRole('button', { name: /schedule drive/i }).click();
  }
}

module.exports = { ManageDrivePage };
