<div align="center">

<img src="public/favicon.svg" width="72" alt="" />

# Goteira

**As assinaturas que pingam do seu extrato, somadas por ano.**

Solte o extrato do banco ou a fatura do cartão e veja o que se repete: assinaturas, tarifas, seguros e parcelas.
Quanto isso custa por ano, o que subiu de preço, o que cobrou duas vezes e onde cancelar.
O arquivo é lido no navegador e não sai do seu computador.

[**Abrir o Goteira**](https://devguillen.github.io/goteira/) ·
[![CI](https://github.com/devguillen/goteira/actions/workflows/ci.yml/badge.svg)](https://github.com/devguillen/goteira/actions/workflows/ci.yml) ·
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-1459b5)

<img src="docs/demo.gif" width="820" alt="O extrato de exemplo é aberto: o total de R$ 6.549 por ano aparece em pontos vermelhos de impressora, seguido dos achados (Spotify cobrado duas vezes, Netflix 12,5% mais cara, cinco streamings ao mesmo tempo) e do relatório zebrado; marcar Netflix, Max e Globoplay mostra que sobram R$ 1.196 por ano." />

</div>

---

## O problema

R$ 21,90 aqui, R$ 9,90 ali, R$ 54,90 de "tarifa pacote" no dia 1º. Sozinha, nenhuma cobrança assusta. Somadas por ano, viram o preço de uma viagem.

Elas se escondem bem: o nome no extrato é `PG *NETFLIX.COM SAO PAULO BR` num banco e `Compra no débito - Netflix.com` no outro, a assinatura sobe R$ 5 sem aviso, o teste grátis vira cobrança, o seguro do cartão entra sem ninguém pedir. E os apps que prometem achar isso pedem a senha do banco ou o acesso ao Open Finance.

## O que o Goteira faz

- **Lê o que o banco entrega**: OFX (inclusive o OFX antigo, sem tags de fechamento, em Windows-1252), CSV de qualquer banco (Nubank, Inter, Bradesco, Itaú...) e o PDF da fatura, até em duas colunas e com senha.
- **Reconhece quem cobrou** em 60 serviços brasileiros, mesmo com intermediário de pagamento, número de pedido e cidade no meio do nome.
- **Separa assinatura de gasto do dia a dia**: o restaurante em que você pede todo sábado não vira assinatura; a academia do bairro que cobra R$ 99,90 todo dia 10 vira.
- **Soma por ano**, separando o que dá para cortar (assinaturas e tarifas) do que não dá (luz, água, telefone) e dos Pix que se repetem (aluguel, diarista).
- **Aponta o que merece atenção**: cobrança em dobro, aumento de preço, assinatura nova que pode ter vindo de um teste grátis, tarifas do banco, streaming demais e cobranças pequenas que ninguém repara.
- **Diz como cancelar**: link oficial para cancelar quando existe, e a regra do Banco Central que obriga todo banco a oferecer os serviços essenciais sem tarifa (Resolução CMN 3.919).
- **Mostra quanto sobra** marcando o que você vai cancelar, e gera **lembretes no calendário** (.ics) dois dias antes da próxima cobrança.
- **Funciona sem internet** depois da primeira visita e pode ser instalado como app.

<p align="center">
  <img src="docs/total.png" width="49%" alt="Total por ano em pontos de impressora e a lista do que merece atenção" />
  <img src="docs/relatorio.png" width="49%" alt="Relatório zebrado com um pingo por cobrança, Netflix e Max marcadas para cancelar" />
</p>

## Números

Medidos no build de produção:

| | |
|---|---|
| JavaScript da primeira carga | **92 KB** (gzip). O leitor de PDF só é baixado quando alguém escolhe um PDF |
| Extrato do Nubank (CSV) + extrato do Itaú (OFX) até o relatório | **131 ms** |
| Extrato de exemplo com 13 meses e 650 lançamentos | 15 assinaturas, 3 contas, 2 Pix, 2 parcelas, **zero falsos positivos** entre 337 compras do dia a dia (mercado, iFood, Uber, farmácia) |
| Requisições de rede enquanto lê o extrato | **0** (verificado em teste) |
| Testes | 118 unitários e 16 no navegador, incluindo WCAG 2.1 AA nos temas claro e escuro |

## Como funciona por dentro

```
arquivo ─▶ formato ─▶ lançamentos ─▶ quem cobrou ─▶ séries ─▶ achados
            OFX        dia (UTC)      normaliza      ritmo      totais
            CSV        centavos       catálogo       valor      alertas
            PDF        sinal          parcelas       degraus    calendário
```

Tudo é TypeScript puro em `src/core`, sem dependência de navegador, e testado com Vitest. A interface só monta a tela.

## Decisões técnicas

### 1. Descobrir a estrutura do CSV em vez de ter um leitor por banco

Cada banco exporta de um jeito: separador `;` ou `,`, linhas de cabeçalho antes da tabela, data em `03/12/2026` ou `2026-12-03`, valor em uma coluna ou em duas (débito e crédito), descrição dividida entre "Histórico" e "Descrição". Em vez de um leitor por banco, o Goteira **infere a estrutura**: escolhe o separador que dá o número de colunas mais constante, acha a linha de cabeçalho, confere cada coluna pelo conteúdo (90% das linhas precisam ser datas ou valores válidos) e funciona até sem cabeçalho.

Fatura de cartão traz as compras como valores positivos. Se mais de 70% dos lançamentos são positivos e não há coluna de saldo, os sinais são invertidos, e a tela avisa e deixa desfazer.

O texto é lido como UTF-8 estrito e, se falhar, como Windows-1252: é assim que `ASSOCIAÇÃO` não vira `ASSOCIA��O`.

### 2. Recorrência é ritmo, valor e paciência

Para cada "quem cobrou", o detector tenta sete ritmos (semanal a anual) e **encaixa** as cobranças em cada um:

- uma cobrança que chega antes da hora fica de fora (vira duplicata se tiver o mesmo valor) em vez de quebrar a série;
- um mês sem cobrança conta como intervalo duplo, com peso menor;
- pelo menos metade dos intervalos precisa ser simples, senão "quinzenal com meses pulados" explicaria qualquer assinatura mensal;
- o valor precisa ser estável, mas **degraus que se mantêm** (39,90 → 44,90 → 44,90) são aumento de preço, e oscilação de câmbio (ChatGPT cobrado em dólar) não é;
- conta de luz e de água passam com valor variável, pela mediana;
- estabelecimento desconhecido precisa de 3 cobranças regulares; serviço conhecido, de 2.

Quando um mesmo lugar tem duas assinaturas (a Apple cobra iCloud e Apple Music separados, às vezes no mesmo dia), as cobranças são separadas por faixa de valor e cada faixa vira uma série.

### 3. Nome de estabelecimento é sujo

`PG *NETFLIX.COM SAO PAULO BR`, `EBANX*SPOTIFY`, `PAGTO ELETRON COBRANCA SKY`, `Transferência enviada pelo Pix - JOANA PEREIRA - •••.456.789-•• - NU PAGAMENTOS`. O normalizador tira o tipo de lançamento, o intermediário de pagamento (PagSeguro, Mercado Pago, EBANX, dLocal, PayPal...), números de pedido, datas, cidade e país. Os acentos são recuperados da descrição original ("JOAO" volta a ser "João"). Parcelas (`03/10`, `PARC 02 DE 06`) vão para a aba de parcelas, com quanto falta pagar, exceto anuidade e seguro "parcelados", que se renovam todo ano.

### 4. PDF sem linhas

PDF não tem linhas, tem trechos de texto soltos com coordenadas. O Goteira agrupa os trechos pela altura na página e, quando um trecho começa com uma data depois de um espaço grande, abre uma linha nova: é assim que faturas em **duas colunas** são lidas. O ano das datas `05/11` sai da data completa mais recente do documento (o vencimento), e compras de dezembro numa fatura de janeiro ficam no ano anterior.

### 5. Privacidade que dá para verificar

Não há servidor. No build publicado, a política de segurança da página (`connect-src 'self'`) faz o **próprio navegador bloquear** qualquer tentativa de enviar dados para outro endereço. Um teste confirma que nenhuma requisição sai da página enquanto o extrato é lido e que um `fetch` para fora é bloqueado. Nada é guardado: fechar a aba apaga tudo.

### 6. O formulário contínuo

O visual imita o relatório impresso em formulário contínuo: furos de tração nas margens, picote entre as seções e uma faixa verde a cada linha. O total sai em **Doto**, uma fonte de pontos, e é "impresso" da esquerda para a direita. A cor segue a fita de duas cores das impressoras matriciais: preto para o normal, vermelho para o que pede atenção. Cada cobrança vira um pingo na linha do tempo, e a cobrança em dobro é o pingo vermelho.

### 7. Acessibilidade

Abas com setas, Home e End; diálogo nativo com foco preso; o valor em pontos tem texto alternativo; a economia é anunciada para leitor de tela; contraste AA nos dois temas, verificado com axe; animação desligada para quem pede menos movimento.

## Stack

React 19, TypeScript, Vite, Tailwind CSS 4, pdf.js (sob demanda), vite-plugin-pwa, Vitest, Playwright e axe-core. Nenhuma biblioteca de CSV, OFX, datas ou dinheiro: os leitores são escritos para o que os bancos brasileiros exportam.

## Rodando na sua máquina

```bash
git clone https://github.com/devguillen/goteira.git
cd goteira
npm install
npm run dev
```

```bash
npm test               # testes unitários
npm run test:e2e       # testes no navegador (build + preview)
npm run lint
npm run typecheck
npm run fixtures       # regenera os extratos de teste (precisa do qpdf)
```

Para os testes no navegador com o Chrome da máquina: `PW_CHROME_PATH=/caminho/do/chrome npm run test:e2e`.

## Estrutura

```
src/
  core/              lógica pura, sem navegador
    parse/           OFX, CSV, PDF em linhas e montagem das linhas do PDF
    money, dates     centavos inteiros e datas como dias UTC
    encoding         UTF-8 estrito com volta para Windows-1252
    catalog          60 serviços brasileiros, categorias, links e dicas
    merchant         quem cobrou, parcelas e Pix
    recurrence       séries, ritmos, aumentos e duplicatas
    insights         totais e achados
    merge            vários extratos sem contar duas vezes
    ics              lembretes no calendário
    sample           extrato de exemplo determinístico
  engine/            leitura do arquivo e do PDF (pdf.js sob demanda)
  ui/                telas e componentes
e2e/                 testes no navegador e extratos de teste
scripts/             fixtures, ícones e imagens do README
```

## Licença

[MIT](LICENSE). Feito por Gabriel C. Guillen.

---

### In English

**Goteira** ("leak", as in a dripping roof) finds the subscriptions, bank fees and recurring charges hidden in a Brazilian bank statement or credit card bill (OFX, CSV or PDF, password-protected included), shows what they cost per year, flags duplicate charges, price increases and forgotten trials, and links to the official cancel pages. Everything runs in the browser; a Content-Security-Policy makes the browser itself block any request to another server.
