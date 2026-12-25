class DriveDetailsPage {
  constructor(page) {
    this.page = page;
  }

  registerButton() {
    return this.page.getByRole('button', { name: /register for drive/i });
  }

  async register() {
    await this.registerButton().click();
  }
}

module.exports = { DriveDetailsPage };
