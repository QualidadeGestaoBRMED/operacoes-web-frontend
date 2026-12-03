---
titulo: Como configurar a manutenção de uma unidade
resumo: A lista de unidades, o que falta configurar em cada uma e o perfil de manutenção, que define quem faz as rondas e em quais dias.
modulo: gestao-manutencao
telas: [/modulos/gestao-manutencao/unidades/lista, /modulos/gestao-manutencao/unidades/*]
ordem: 9
icone: parametros
---
## Abrir as unidades

1. No menu, abra **Arquitetura**, depois **Gestão de Manutenção** e **Unidades**.
2. A tela abre na **Planta**. Para ver todas as unidades numa tabela, clique em **Lista**, no alto.

A tela é de quem gere a manutenção de alguma unidade: a coordenação, por padrão.

## O que falta configurar

Na **Lista**, os cartões no topo apontam o que pede atenção:

- **Sem perfil de manutenção**: sem perfil, a unidade não tem rondas.
- **Sem rondas**: unidades com perfil que pararam de receber rondas, por falta de responsável ou de sala ativa.
- **Ocorrências abertas**
- **Duração suspeita**: inspeções mais curtas que o tempo mínimo por sala.

Clique num cartão para filtrar a tabela. O seletor ao lado da busca filtra do mesmo jeito, e **Buscar unidade** procura pelo nome da unidade ou do responsável.

Na tabela, as etiquetas **Sem perfil**, **Sem responsável** e **Sem sala ativa** mostram onde está o problema. Clique na linha para abrir a unidade.

## A página da unidade

No alto ficam o modelo, o responsável, a frequência, a última e a próxima ronda e as ocorrências abertas. Embaixo, as abas:

- **Planta**: veja [Como ler a planta da unidade](/ajuda/como-ler-a-planta-da-unidade).
- **Salas e equipamentos**: veja [Como cadastrar salas e equipamentos](/ajuda/como-cadastrar-salas-e-equipamentos).
- **Prestadores**: veja [Prestadores da unidade](/ajuda/prestadores-da-unidade).

**Ver as rondas** abre a lista de rondas só desta unidade.

## O perfil de manutenção

É o perfil que cria as rondas da unidade, sozinho.

1. Na página da unidade, clique em **Perfil de manutenção**.
2. Em **Modelo de atendimento**, escolha:
   - **Fixo**: profissional de manutenção da própria unidade.
   - **Itinerante**: profissional que atende mais de uma unidade.
   - **Terceirizado**: prestador de serviço contratado.
3. Em **Responsável pelas rondas**, escolha quem faz as rondas. No Terceirizado, a lista traz os prestadores que atendem a unidade.
4. Em **Frequência das rondas**, escolha:
   - **Dias fixos da semana**: marque os dias, ou use **Dias úteis** para marcar de segunda a sexta.
   - **A cada N dias**: informe o intervalo.
5. Confira as **Próximas rondas** que a tela mostra.
6. Clique em **Cadastrar perfil** (ou **Salvar perfil**, se já existir).

O perfil novo ou alterado gera as rondas a partir de amanhã: a ronda de hoje continua. A troca de responsável vale também para as rondas que ainda não começaram, inclusive a de hoje. Na de hoje, o novo responsável é avisado na hora.

Se o responsável sair da unidade, a página mostra um aviso com **Abrir o perfil**, para escolher outro. Sem responsável ou sem sala ativa, a unidade para de receber rondas.
