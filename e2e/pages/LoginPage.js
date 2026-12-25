class LoginPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('/login');
  }

  async loginAsStudent(email, password) {
    await this.goto();
    await this.page.getByRole('button', { name: /student/i }).first().click();
    await this.page.locator('input[type="email"]').fill(email);
    await this.page.locator('input[type="password"]').fill(password);
    await this.page.locator('button[type="submit"]').click();
  }

  async loginAsAdmin(email, password) {
    await this.goto();
    await this.page.getByRole('button', { name: /admin/i }).first().click();
    await this.page.locator('input[type="email"]').fill(email);
    await this.page.locator('input[type="password"]').fill(password);
    await this.page.locator('button[type="submit"]').click();
  }
}

module.exports = { LoginPage };
