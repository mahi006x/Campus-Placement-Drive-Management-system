class AssistantPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('/assistant');
  }

  async ask(question) {
    await this.page.locator('textarea').fill(question);
    await this.page.getByRole('button', { name: /^send$/i }).click();
  }
}

module.exports = { AssistantPage };
