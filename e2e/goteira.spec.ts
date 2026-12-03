import { expect, test } from '@playwright/test';
import { addFiles, downloadText, openSample } from './helpers';

test('extrato de exemplo: total por ano, achados e relatório', async ({ page }) => {
  await openSample(page);
  await expect(page.getByText(/^R\$ [\d.]+ por ano$/)).toBeAttached();

  const alerts = page.getByRole('region', { name: 'O que merece atenção' });
  await expect(alerts.getByRole('heading', { level: 3 })).toHaveText([
    /^Spotify cobrou duas vezes em /,
    /^Paramount\+ começou a cobrar em /,
    'Netflix subiu 12,5%',
    /por ano em tarifas, anuidade e seguros do banco$/,
    '5 streamings de vídeo ao mesmo tempo',
    /^4 cobranças pequenas somam /,
  ]);

  const report = page.getByRole('region', { name: 'Tudo que se repete' });
  await expect(report.getByRole('tab', { name: /Assinaturas e tarifas/ })).toHaveAttribute('aria-selected', 'true');
  await expect(report.getByRole('tabpanel').getByRole('listitem')).toHaveCount(15);
  await report.getByRole('tab', { name: /Já pararam/ }).click();
  await expect(report.getByRole('tabpanel')).toContainText('Disney+');
  await report.getByRole('tab', { name: /Parcelas/ }).click();
  await expect(report.getByRole('tabpanel')).toContainText('Parcela 4 de 10');
});

test('lê CSV do Nubank, OFX do Itaú e faturas em PDF com senha, tudo junto', async ({ page }) => {
  await page.goto('/');
  await addFiles(page, 'nubank-conta.csv', 'itau-extrato.ofx', 'faturas-cartao.pdf');

  const dialog = page.getByRole('dialog', { name: 'Esta fatura tem senha' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Senha do PDF').fill('000');
  await dialog.getByRole('button', { name: 'Abrir fatura' }).click();
  await expect(page.getByRole('dialog').getByText('Senha incorreta. Tente de novo.')).toBeVisible();
  await page.getByRole('dialog').getByLabel('Senha do PDF').fill('123');
  await page.getByRole('dialog').getByRole('button', { name: 'Abrir fatura' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const files = page.getByRole('region', { name: 'Arquivos lidos' });
  await expect(files).toContainText('91 lançamentos, CSV');
  await expect(files).toContainText('24 lançamentos, OFX');
  await expect(files).toContainText('48 lançamentos, PDF');
  await expect(files).toContainText('Lido como fatura de cartão');

  const alerts = page.getByRole('region', { name: 'O que merece atenção' });
  await expect(alerts).toContainText('Spotify cobrou duas vezes em setembro de 2026');
  await expect(alerts).toContainText('Netflix subiu 12,5%');
  await expect(alerts).toContainText('3 streamings de vídeo ao mesmo tempo');

  const report = page.getByRole('region', { name: 'Tudo que se repete' });
  for (const name of ['Netflix', 'Disney+', 'Amazon Prime', 'Smart Fit', 'Associação dos Moradores', 'Tarifa do pacote de serviços']) {
    await expect(report.getByRole('button', { name, exact: true })).toBeVisible();
  }
  await report.getByRole('tab', { name: /Parcelas/ }).click();
  await expect(report.getByRole('tabpanel')).toContainText('Magazine Luiza');
});

test('marcar o que vai cancelar mostra quanto sobra e gera os lembretes no calendário', async ({ page }) => {
  await openSample(page);
  const status = page.getByRole('status');
  await expect(status).toHaveText('Marque o que você vai cancelar para ver quanto sobra.');

  await page.getByRole('checkbox', { name: 'Vou cancelar Netflix' }).check();
  await expect(status).toHaveText('Cancelando Netflix, sobram R$ 539 por ano.');
  await page.getByRole('checkbox', { name: 'Vou cancelar Max' }).check();
  await expect(status).toHaveText('Cancelando 2 cobranças, sobram R$ 898 por ano.');

  const { name, text } = await downloadText(page, () => page.getByRole('button', { name: 'Lembretes para cancelar' }).click());
  expect(name).toBe('goteira-cancelar.ics');
  expect(text).toMatch(/^BEGIN:VCALENDAR\r\n/);
  expect(text).toMatch(/SUMMARY:Cancelar Netflix antes de \d+ de [a-z]+\./);
  expect(text).toContain('URL:https://www.netflix.com/cancelplan');
  expect(text).toMatch(/SUMMARY:Cancelar Max antes de/);
  expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
});

test('"Ver as cobranças" abre o histórico da cobrança certa', async ({ page }) => {
  await openSample(page);
  await page.getByRole('region', { name: 'O que merece atenção' }).getByRole('button', { name: 'Ver as cobranças' }).first().click();
  const spotify = page.getByRole('button', { name: 'Spotify', exact: true });
  await expect(spotify).toHaveAttribute('aria-expanded', 'true');
  await expect(spotify).toBeFocused();
  await expect(page.getByRole('table', { name: 'Cobranças de Spotify' })).toContainText('EBANX*SPOTIFY');
  await expect(page.getByRole('link', { name: /Cancelar ou mudar o plano/ })).toHaveAttribute('href', 'https://www.spotify.com/account/subscription/');
});

test('abas do relatório funcionam pelo teclado', async ({ page }) => {
  await openSample(page);
  const first = page.getByRole('tab', { name: /Assinaturas e tarifas/ });
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /Contas da casa/ })).toBeFocused();
  await expect(page.getByRole('tab', { name: /Contas da casa/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toContainText('Conta de luz');
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: /Já pararam/ })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(first).toBeFocused();
});

test('planilha do Excel recebe uma mensagem que diz o que fazer', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('file-input').setInputFiles({
    name: 'extrato.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00, 0x08, 0x00, 0x00, 0x00, 0x21, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]),
  });
  await expect(page.getByRole('region', { name: 'Arquivos lidos' })).toContainText(
    'Planilha do Excel ainda não é lida: no banco, escolha exportar em CSV ou OFX.',
  );
});

test('inverter entradas e saídas de um arquivo refaz a análise', async ({ page }) => {
  await page.goto('/');
  await addFiles(page, 'nubank-conta.csv');
  await expect(page.getByRole('heading', { name: 'Suas assinaturas e tarifas custam' })).toBeVisible();
  await page.getByLabel('Inverter entradas e saídas deste arquivo').check();
  await expect(page.getByRole('heading', { name: 'Nenhuma assinatura encontrada' })).toBeVisible();
});
