import { expect, test } from '@playwright/test';

const apiPort = process.env['COMMERCE_API_PORT'] ?? '5080';

test('storefront shell loads and the API health call returns 200', async ({ page }) => {
  const healthResponse = page.waitForResponse(`http://127.0.0.1:${apiPort}/health`);
  await page.goto('/');
  const response = await healthResponse;

  expect(response.status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Commerce Storefront' })).toBeVisible();
  await expect(page.getByTestId('api-status')).toHaveText(/Healthy/);
});
