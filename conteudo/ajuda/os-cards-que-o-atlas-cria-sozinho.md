---
titulo: Os cards que o Atlas cria sozinho
resumo: Os cards de renovação, de absenteísmo e de manutenção, que andam sozinhos.
modulo: gestao-demandas
telas: [/modulos/gestao-demandas]
ordem: 6
icone: automatico
---
## O que são

Além das demandas abertas pelas pessoas, o quadro recebe cards que o próprio Atlas cria, a partir de outros módulos. Eles servem para que o trabalho desses módulos apareça junto com as outras demandas da unidade.

Esses cards andam sozinhos: o módulo de origem decide quando eles mudam de coluna. Por isso, pelo quadro, ninguém muda a coluna, edita o card nem troca os responsáveis, nem quem administra a rede. O trabalho é feito no módulo de origem, e o clique no card leva direto para lá.

![Card de renovação arrastado para Concluído: o Atlas avisa que a demanda é controlada automaticamente e o card volta; o clique abre o lote na Legalização](/ajuda/os-cards-que-o-atlas-cria-sozinho.webp)

Se você arrastar um deles, o Atlas avisa "Esta demanda é controlada automaticamente e não aceita mudança de status manual." e o card volta para o lugar.

## Renovação de documento (Legalização)

![Card Renovação em lote de Calibração de Equipamentos, com a unidade, o prazo e o responsável](/ajuda/os-cards-que-o-atlas-cria-sozinho-renovacao.webp)

- **Quando aparece**: quando alguém começa a renovação de um documento, se a regra do documento pede o card (opção ligada por padrão).
- **Título**: "Renovação -- " e o nome do documento, ou "Renovação em lote -- " com o número de itens.
- **Onde**: na aba **Unidades**, com a unidade do documento, prioridade **Média**.
- **Como anda**: vai para **Em Andamento** quando a renovação começa, continua lá com o protocolo e vai para **Concluído** quando a renovação termina. Se o documento é desativado, o card vai para a **Lixeira**.
- **O prazo do card** é a data em que a renovação começou. Por isso, a partir do dia seguinte, ele aparece como atrasado e entra na contagem de **Atrasadas**. O prazo que importa é o do documento, na Legalização.
- **Ao clicar**: abre o documento (ou o lote) na Legalização, onde a renovação é feita (veja "Como renovar um documento").

## Absenteísmo crítico (Gestão RH)

![Card de absenteísmo crítico no quadro, com prioridade Alta, o nome do colaborador, o período e a responsável](/ajuda/como-tratar-um-card-de-absenteismo-critico-card.webp)

- **Quando aparece**: quando um colaborador passa do limite da faixa crítica de absenteísmo no período avaliado.
- **Título**: "Absenteísmo crítico", o nome do colaborador e o período.
- **Onde**: na aba **Unidades** do quadro (em Operações Especiais, na aba **OPEX**), com prioridade **Alta** e prazo de 3 dias úteis. O responsável é a coordenação da unidade (em Operações Especiais, o Ponto focal) ou, se a unidade não tiver coordenação, o Admin da rede. É **confidencial**: só os responsáveis e quem administra a rede veem.
- **Como anda**: é concluído quando o responsável registra o tratamento no Gestão RH, ou sozinho, se uma nova importação mostrar que o colaborador saiu da faixa crítica ou se ele for desligado.
- **Ao clicar**: abre o colaborador no Painel de Absenteísmo, já no período e no alerta. É lá que a coordenação conversa com o RH e anexa o documento da ação tomada, como uma carta de advertência (veja "Como tratar um card de absenteísmo crítico").

## Não conformidade (Gestão de Manutenção)

- **Quando aparece**: quando um item é registrado como não conforme numa ronda, ou quando alguém registra um problema fora da ronda. As não conformidades da mesma ronda entram num card só, que lista a sala, o equipamento, o item e a descrição de cada uma. O que foi corrigido na hora (**Já corrigi**) não entra.
- **Título**: "Manutenção · Não conformidades da ronda de" e a data, ou "Manutenção · Corretiva:" e o começo da descrição, no problema fora da ronda.
- **Onde**: na aba **Unidades**, com a unidade da ronda, o setor Manutenção, prioridade **Média** e prazo de 5 dias úteis. Os responsáveis são a coordenação da unidade (a principal) e a equipe de Arquitetura.
- **Como anda**: acompanha as ocorrências. Fica no **Backlog** enquanto todas estão abertas, vai para **Em Andamento** quando alguma começa a ser tratada e para **Concluído** quando todas estão concluídas ou canceladas. Uma ocorrência nova na mesma ronda reabre o card.
- **O que dá para fazer na demanda**: comentar e anexar. Quem gere a manutenção da unidade também pode adiar o prazo, ali ou na tela de Ocorrências.
- **Ao clicar**: abre as ocorrências da ronda (ou a ocorrência, no problema fora da ronda) no Gestão de Manutenção, onde elas são tratadas (veja "Como tratar uma ocorrência").

## Quem aparece como solicitante

- No card de renovação, quem pediu é quem iniciou a renovação, que também é o responsável.
- No card de absenteísmo crítico, quem pediu é o próprio Atlas, que aparece como **Atlas (automático)**.
- No card de manutenção, quem pediu é quem registrou a primeira não conformidade. Se foi um prestador terceirizado, aparece **Atlas (automático)**.
