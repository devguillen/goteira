# Post para o LinkedIn

> Sugestão de mídia: o `docs/demo.gif` (o total "impresso" em pontos vermelhos e as assinaturas sendo marcadas) ou a imagem `docs/total.png` como capa. No celular, `docs/celular-escuro.png` chama atenção no feed.

---

Quanto você paga de assinatura por ano?

Pouca gente sabe responder de cabeça. Netflix, Spotify, iCloud, academia, a "tarifa pacote" do banco, o seguro do cartão que entrou sem ninguém pedir: sozinha, nenhuma cobrança assusta. Somadas por ano, viram o preço de uma viagem.

E elas se escondem. No extrato, a Netflix aparece como `PG *NETFLIX.COM SAO PAULO BR` num banco e `Compra no débito - Netflix.com` no outro. O preço sobe R$ 5 sem aviso, o teste grátis vira cobrança e ninguém soma nada por ano. E os apps que prometem achar isso pedem a senha do banco.

Construí o **Goteira** para resolver isso.

Você solta o extrato do banco ou a fatura do cartão (OFX, CSV ou o PDF, até com senha) e ele mostra quanto as assinaturas custam por ano, o que subiu de preço, o que cobrou duas vezes, o que começou depois de um teste grátis e onde cancelar. Marca o que vai cortar, vê quanto sobra e leva os lembretes para o calendário.

O extrato não sai do seu computador. Não tem servidor, não tem login, e funciona sem internet.

Algumas coisas que me deram trabalho (e orgulho):

🔹 **Um leitor que descobre o formato sozinho.** Cada banco exporta de um jeito: separador diferente, cabeçalho no meio, valor em uma ou duas colunas, OFX antigo em Windows-1252. Em vez de um leitor por banco, o Goteira infere a estrutura do arquivo e lê até fatura em PDF de duas colunas.

🔹 **Saber o que é assinatura e o que não é.** O restaurante em que você pede todo sábado não é assinatura; a academia que cobra R$ 99,90 todo dia 10 é. O detector testa sete ritmos, tolera mês pulado, separa aumento de preço de variação do dólar e acha cobrança em dobro. No extrato de exemplo, com 650 lançamentos, são zero falsos positivos entre 337 compras do dia a dia.

🔹 **Privacidade que o navegador garante.** A política de segurança da página proíbe qualquer conexão com outro servidor, e um teste automatizado confirma que nada sai da página enquanto o extrato é lido.

🔹 **Um visual com história.** O relatório imita o formulário contínuo das impressoras matriciais: furos nas margens, faixa verde a cada linha e o total "impresso" em pontos vermelhos.

São 118 testes unitários, 16 testes no navegador (desktop, celular, offline e acessibilidade WCAG 2.1 AA nos temas claro e escuro) e 92 KB de JavaScript na primeira carga.

Stack: React, TypeScript, Vite, Tailwind, pdf.js, Vitest, Playwright e GitHub Actions.

🔗 Teste com o extrato de exemplo: https://devguillen.github.io/goteira/
💻 Código: https://github.com/devguillen/goteira

#react #typescript #webdev #frontend #opensource #financaspessoais
