import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { addFiles, openSample } from './helpers';

test('o extrato não sai do navegador: nenhuma requisição para fora durante a leitura', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');

  const requests: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith('blob:') && !r.url().startsWith('data:')) requests.push(`${r.method()} ${r.url()}`);
  });

  await addFiles(page, 'nubank-conta.csv', 'itau-extrato.ofx', 'faturas-cartao.pdf');
  await page.getByRole('dialog').getByLabel('Senha do PDF').fill('123');
  await page.getByRole('dialog').getByRole('button', { name: 'Abrir fatura' }).click();
  await expect(page.getByRole('heading', { name: 'Suas assinaturas e tarifas custam' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Vou cancelar Netflix' }).check();

  // O que aparece são só partes do próprio app (o leitor de PDF), baixadas sob demanda do mesmo endereço.
  expect(requests.filter((r) => !r.includes('://localhost:4173/'))).toEqual([]);
  expect(requests.filter((r) => !r.startsWith('GET '))).toEqual([]);
});

test('a política de segurança da página proíbe falar com outro servidor', async ({ page }) => {
  await page.goto('/');
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain("connect-src 'self'");
  expect(csp).toContain("form-action 'none'");

  // Mesmo que algum código tentasse, o navegador bloquearia.
  const blocked = await page.evaluate(async () => {
    try {
      await fetch('https://example.com/coleta', { method: 'POST', body: 'extrato' });
      return false;
    } catch {
      return true;
    }
  });
  expect(blocked).toBe(true);
});

test('funciona sem internet depois da primeira visita, inclusive a fatura em PDF', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.waitForLoadState('networkidle');

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Quanto pinga da sua conta todo mês?' })).toBeVisible();
  await addFiles(page, 'faturas-cartao.pdf');
  await page.getByRole('dialog').getByLabel('Senha do PDF').fill('123');
  await page.getByRole('dialog').getByRole('button', { name: 'Abrir fatura' }).click();
  await expect(page.getByRole('heading', { name: 'Suas assinaturas e tarifas custam' })).toBeVisible();
});

async function violations(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`sem problemas de acessibilidade (WCAG 2.1 AA), tema ${colorScheme === 'light' ? 'claro' : 'escuro'}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/');
    expect(await violations(page)).toEqual([]);

    await page.getByRole('button', { name: 'Ver com um extrato de exemplo' }).click();
    await page.getByRole('checkbox', { name: 'Vou cancelar Netflix' }).check();
    await page.getByRole('button', { name: 'Spotify', exact: true }).click();
    expect(await violations(page)).toEqual([]);

    await page.getByRole('tab', { name: /Parcelas/ }).click();
    expect(await violations(page)).toEqual([]);
  });
}

test('o exemplo abre sem erros no console', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await openSample(page);
  expect(errors).toEqual([]);
});
