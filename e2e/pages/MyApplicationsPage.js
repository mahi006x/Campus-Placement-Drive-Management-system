class MyApplicationsPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('/my-registrations');
  }
}

module.exports = { MyApplicationsPage };
