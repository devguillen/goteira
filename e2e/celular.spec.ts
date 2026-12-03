import { expect, test } from '@playwright/test';
import { addFiles, openSample } from './helpers';

test('no celular, nada vaza para os lados', async ({ page }) => {
  await openSample(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);

  // Os botões do topo viram só ícone, mas continuam com nome para leitor de tela.
  await expect(page.getByRole('button', { name: 'Mais um extrato' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Começar de novo' })).toBeVisible();
});

test('no celular, marcar uma assinatura mostra a economia na barra de baixo', async ({ page }) => {
  await openSample(page);
  await page.getByRole('checkbox', { name: 'Vou cancelar Smart Fit' }).check();
  const status = page.getByRole('status');
  await expect(status).toHaveText('Cancelando Smart Fit, sobram R$ 1.559 por ano.');
  await expect(status).toBeInViewport();
});

test('no celular, a fatura em PDF com senha também é lida', async ({ page }) => {
  await page.goto('/');
  await addFiles(page, 'faturas-cartao.pdf');
  await page.getByRole('dialog').getByLabel('Senha do PDF').fill('123');
  await page.getByRole('dialog').getByRole('button', { name: 'Abrir fatura' }).click();
  await expect(page.getByRole('heading', { name: 'Suas assinaturas e tarifas custam' })).toBeVisible();
  await page.getByRole('button', { name: 'Começar de novo' }).click();
  await expect(page.getByRole('heading', { name: 'Quanto pinga da sua conta todo mês?' })).toBeVisible();
});
