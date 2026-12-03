import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';

export const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

export async function addFiles(page: Page, ...names: string[]) {
  await page.getByTestId('file-input').first().setInputFiles(names.map(fixture));
}

export async function openSample(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ver com um extrato de exemplo' }).click();
  await expect(page.getByRole('heading', { name: 'Suas assinaturas e tarifas custam' })).toBeVisible();
}

/** Baixa o arquivo que o clique gera e devolve o texto, com as linhas dobradas do .ics desfeitas. */
export async function downloadText(page: Page, click: () => Promise<void>) {
  const [file] = await Promise.all([page.waitForEvent('download'), click()]);
  const text = readFileSync(await file.path(), 'utf8');
  return { name: file.suggestedFilename(), text: text.replace(/\r\n /g, '') };
}
