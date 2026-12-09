---
titulo: Como acompanhar as rondas
resumo: A lista das rondas das unidades que você gere, com os indicadores, os filtros e o que fazer em cada uma.
modulo: gestao-manutencao
telas: [/modulos/gestao-manutencao, /modulos/gestao-manutencao/*]
ordem: 5
icone: lista
---
## Abrir as rondas

1. No menu, abra **Arquitetura**, depois **Gestão de Manutenção** e **Inspeções**.
2. A tela abre na aba **Rondas**. Ao lado ficam **Ocorrências**, **Recorrência** e **Concordância** (veja [Como ler a Concordância](/ajuda/como-ler-a-concordancia)).

Você vê as rondas das unidades em que gere a manutenção. As rondas são criadas sozinhas, pelo perfil de manutenção de cada unidade (veja [Como configurar a manutenção de uma unidade](/ajuda/como-configurar-a-manutencao-de-uma-unidade)).

## Os cartões no topo

- **Rondas de hoje**: em andamento e previstas para hoje.
- **Não realizadas**: rondas em que nenhuma sala foi iniciada no dia.
- **Realizadas parcialmente**: encerradas com sala Não inspecionada ou Interrompida.
- **Cumprimento**: quanto das rondas já encerradas no período foi feito por completo.
- **Salas não inspecionadas**: salas que ficaram para trás nas rondas encerradas.
- **Duração suspeita**: salas finalizadas em menos tempo que o mínimo combinado. Pode ser sinal de sala registrada sem a pessoa ter passado por ela.

Clique num cartão para filtrar a lista. Clique de novo para voltar a ver todas.

## Os filtros

- **De** e **Até**: o período. Abre com uma semana para trás e uma para frente, e vai até 120 dias.
- A unidade, o responsável e a situação.
- **Só com duração suspeita**: só as rondas com alguma sala marcada.
- **Limpar filtros** volta tudo ao padrão.

A linha de hoje fica destacada. Todas as colunas ordenam com um clique no título.

## O que cada linha mostra

- **Data**: com o dia da semana e, quando for o caso, **Remarcada**, **Não programada** (começada pelo técnico num dia sem ronda) ou **Fora da programação** (incluída à mão).
- **Situação**: **Prevista**, **Em andamento**, **Realizada**, **Realizada parcialmente** ou **Não realizada**, com o horário.
- **Salas**: quantas foram finalizadas e, em âmbar, quantas tiveram duração suspeita.
- **Ocorrências**: quantas estão abertas e quantas esperam a sua validação. Clique para abrir essas ocorrências.

Clique na linha para abrir a tela da ronda, com cada sala, o horário, a duração e a situação.

## Validar as rondas encerradas

A ronda que terminou espera você conferir o que o técnico registrou. As que estão esperando aparecem na lista para validar, e a tela da ronda mostra o botão **Validar ronda**. Veja [Como validar uma ronda](/ajuda/como-validar-uma-ronda).

## Ronda surpresa

Para conferir uma unidade fora da programação, a gestão faz a própria ronda, pelo botão **Ronda surpresa**. Veja [Como fazer uma ronda surpresa](/ajuda/como-fazer-uma-ronda-surpresa).

## Remarcar uma ronda

Vale para ronda **Prevista** ou **Não realizada**.

1. No fim da linha, clique no menu e em **Remarcar**.
2. Escolha a **Nova data** (ou mantenha a **Data**) e o **Responsável**.
3. Clique em **Remarcar**.

Ronda de um dia que já passou precisa de data nova, de hoje em diante.

## Encerrar uma ronda antes da última sala

A ronda fecha sozinha quando o técnico finaliza a última sala. Encerrar antes é exceção, só de quem gere a unidade, para quando uma sala não pode ser feita no dia (trancada, ocupada, em obra). Vale para ronda **Em andamento**.

1. No fim da linha, ou na tela da ronda, clique em **Encerrar ronda**.
2. Confira as salas que vão ficar **Não inspecionada** (nem começaram) e **Interrompida** (estavam em inspeção), e como a ronda vai ficar.
3. Em **Por que as salas ficaram para trás?**, escreva o motivo. Sem ele, o botão não funciona.
4. Clique em **Encerrar ronda**.

![Na tela da ronda, Encerrar ronda: o aviso das 17 salas que faltam, a lista das que ficam Não inspecionada e o motivo escrito antes de confirmar](/ajuda/como-acompanhar-as-rondas-encerrar.webp)

O motivo aparece na tela da ronda, abaixo da situação ("Encerrada por … · motivo"), e você vê ele de novo ao validar.

Se o dia terminar com a ronda aberta, o Atlas fecha sozinho logo depois da meia-noite, como **Realizada parcialmente**. A ronda prevista que não começou vira **Não realizada**.

## Liberar uma sala sem QR Code

Quando a etiqueta de uma sala sumiu ou estragou no dia da ronda:

1. Abra a ronda de hoje.
2. No menu da sala pendente, clique em **Liberar sem QR Code**.
3. Em **Justificativa**, conte o motivo. Ex.: etiqueta danificada, aguardando reimpressão.
4. Clique em **Liberar sala**.

O responsável passa a iniciar essa sala pela tela da ronda, sem ler a etiqueta. Fica registrado quem liberou e por quê. Imprima uma etiqueta nova depois (veja [Como cadastrar salas e equipamentos](/ajuda/como-cadastrar-salas-e-equipamentos)).
