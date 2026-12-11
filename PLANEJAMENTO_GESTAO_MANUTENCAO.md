# Planejamento Técnico — Frontend
## Plataforma Web de Operações · Módulo Gestão de Manutenção (MP004)

**Stack:** Next.js 15 · React · TypeScript · Tailwind · shadcn/ui (mesmo projeto dos outros módulos)
**Repositório:** `QualidadeGestaoBRMED/operacoes-web-frontend`
**Cronograma:** P2 a P7 de 12/11 a 27/11/2026 · homologação no celular até 04/12 · piloto na unidade Rio de Janeiro, Centro, de 07 a 09/12/2026
**Fonte:** `Plano de Ação - Gestão de Manutenção.md` (raiz do repositório da Plataforma) §4/§6/§8, SRS `docs/Gestão de Manutenção/SRS - Gestão de Manutenção.md` §3.1 (Telas previstas, Modais, Regras de Interface), contrato de API em `backend/docs/PLANEJAMENTO_GESTAO_MANUTENCAO.md` e diagrama de navegação `docs/Gestão de Manutenção/diagramas/fluxo_navegacao_gestao_manutencao.mmd`.

> **Visual: as telas reais do Atlas mandam.** O módulo não tem mockups; a SRS define conteúdo e regras, e o desenho segue as telas existentes: submenu e abas no topo como Legalização e Gestão RH, tabelas com borda e cabeçalho cinza em maiúsculas, ordenação por coluna (`CabecalhoOrdenavel`), modal com abas como o do colaborador da Gestão RH.

> **Primeiro para o celular.** Ronda, Inspeção da Sala e a página aberta pelo QR Code são usadas em campo: tela cheia, botões grandes, sem modo offline. As demais telas seguem o padrão responsivo do Atlas.

> **Não existe cargo de Gestor de Manutenção** (decisão de 09/11/2026, Plano de Ação §4; a SRS não muda). Onde a SRS diz "Gestor", vale **quem gere a manutenção da unidade**: coordenador por padrão, Admin Operações ou quem recebeu a permissão de gestão. **O frontend não decide isso pelo perfil**: a API devolve o que a pessoa pode fazer (ex.: `pode_gerir` por unidade, `alcance` do módulo em `/api/plataforma/modulos/`), e a tela só mostra ou esconde. Catálogo, Parâmetros de Manutenção e prestadores são só do Admin.

### Situação por issue

| Issue | Pacote | Situação |
| --- | --- | --- |
| STC-1031 Menu do módulo, tela Unidades e modal Detalhe da Unidade | P2 | ✅ Mergeada (PR #169) |
| STC-1032 Parâmetros de Manutenção: aba Catálogo | P2 | ✅ Mergeada (PR #171) |
| STC-1035 Tela Rondas e modais Nova ronda, Remarcar e Encerrar | P3 | ✅ Mergeada (PR #172) |
| STC-1089 Etiquetas "Sem responsável" e "Sem sala ativa" na tela Unidades | P3 | ✅ Mergeada (PR #173) |
| STC-1098 Página da unidade com Planta e Salas e o modo de editar a planta | Planta (STC-1096) | ✅ Mergeada (PR #174) |
| STC-1109 Sala na planta em polígono, planta inteira na tela e ronda em andamento | Planta (STC-1096) | ✅ Mergeada (PR #175) |
| STC-1111 Ordenar as salas da ronda e os equipamentos da sala | Planta (STC-1096) | ✅ Mergeada (PR #177) |
| STC-1038 Página da sala pelo QR Code, tela Ronda e Inspeção da Sala | P4 | ✅ Mergeada (PR #176) |
| STC-1118 Quantidade ao incluir equipamento na sala | P4 | ✅ Mergeada (PR #178) |
| STC-1039 Fotografia no celular e aba Controles da ronda | P4 | ✅ Mergeada (PR #179) |
| STC-1124 Expandir a planta, sala em destaque e planta nítida no zoom | Planta (STC-1122) | ✅ Mergeada (PR #180) |
| STC-1129 Esconder Nova ronda, tirar Geração das rondas e a categoria Equipamento clínico | Semanal de 18/11 (STC-1127) | ✅ Mergeada (PR #181) |
| STC-1133 Gestão de Manutenção dentro de Arquitetura no menu | Semanal de 18/11 | ✅ Mergeada (PR #182) |
| STC-1134 Adiar o prazo do card da Manutenção no Gestor de Demandas | P5 | ✅ Mergeada (PR #183) |
| STC-1043 Tela Ocorrências e modais Nova, Detalhe e Cancelar | P5 | ✅ Mergeada (PR #184) |
| STC-1119 Consulta da Inspeção da Sala compacta, com resumo das não conformidades | Melhoria | ✅ Mergeada (PR #186) |
| STC-1048 Cartões de indicadores, filtro de duração suspeita e aba Recorrência | P7 | ✅ Mergeada (PR #188) |
| STC-1152 Técnico registra um problema pela página da sala e pela tela inicial | Melhoria | ✅ Mergeada (PR #189) |
| STC-1147 Prioridade no Detalhe, ocorrências na ronda e no equipamento e foto obrigatória no Já corrigi | Melhoria | ✅ Mergeada (PR #191) |
| STC-1159 Card da Manutenção abre a origem e prazo do card em Ocorrências | Melhoria | ✅ Mergeada (PR #192) |
| STC-1045 Aba Prestadores e login do prestador pelo QR Code | P6 | ✅ Mergeada (PR #193) |
| STC-1155 Finalizar sem QR Code, salas que faltam e Rondas realizadas | Semanal de 25/11 | ✅ Mergeada (PR #194) |
| STC-1161 Ocorrências agrupadas por ronda | Melhoria | ✅ Mergeada (PR #195) |
| STC-1113 Nova sala e Editar sala em modal | Melhoria | ✅ Mergeada (PR #196) |
| STC-1114 Chamadas repetidas da sessão e das notificações a cada página | Melhoria | ✅ Mergeada (PR #197) |
| STC-1138 Conferência das salas lidas no envio da planta | Planta (STC-1135) | ✅ Mergeada (PR #199) |
| STC-1140 Sala marcada pelo nome na planta, no lugar da área desenhada | Planta (STC-1135) | ✅ Mergeada (PR #200) |
| STC-1177 Planta sem baixar de novo | Planta (STC-1135) | ✅ Mergeada (PR #201) |
| STC-1180 Modais sem fechar no envio e planta consultando a ronda só quando precisa | P8 | ✅ Mergeada (PR #203) |
| STC-1188 Inspeção sem o "Não se aplica" | P8 | ✅ Mergeada (PR #204) |
| STC-1184 Ajuda do módulo e dicas nas telas | P8 | ✅ Mergeada (PR #205) |
| STC-1210 Ajustes de design no celular | P8 | ✅ Mergeada (PR #206) |
| STC-1216 Página da ronda, sala finalizada e cartão de hoje no celular | P8 | ✅ Mergeada (PR #207) |
| STC-1226 Foto e observação no item Conforme | Semanal de 02/12 (STC-1218) | ✅ Mergeada (PR #208) |
| STC-1238 Foto do Conforme arquivada no Drive | Semanal de 02/12 (STC-1218) | ✅ Mergeada (PR #209) |
| STC-1241 "Fotos só pela câmera" em todas as fotos e QR Code também para finalizar a sala | Semanal de 02/12 (STC-1218) | ✅ Mergeada (PR #210) |
| STC-1227 Validação da ronda pelo coordenador | Semanal de 02/12 (STC-1218) | ✅ Mergeada (PR #211) |
| STC-1228 Ronda surpresa da gestão | Semanal de 02/12 (STC-1218) | ✅ Mergeada (PR #212) |
| STC-1230 Aba Concordância em Inspeções | Semanal de 02/12 (STC-1218) | ✅ Mergeada (PR #213) |
| STC-1231 Cabeçalho e entrada do prestador no padrão visual do Atlas | P8 | ✅ Mergeada (PR #214) |
| STC-1232 Nome escrito na planta coberto pela pílula da sala | Planta | ✅ Mergeada (PR #215) |
| STC-1050 Homologação no celular e piloto na unidade Rio de Janeiro, Centro | P8 | A fazer |
| STC-1259 Só a gestão encerra a ronda, com motivo; ronda concluída na última sala | Decisão de 09/12 | ✅ Mergeada (PR #216) |
| STC-1229 Orientação da foto em cada item do catálogo | Semanal de 02/12 (STC-1218) | ✅ Mergeada (PR #217) |
| STC-1261 Ajuda da Gestão de Manutenção atualizada para a entrega, com animações | Entrega de 09/12 | ✅ Mergeada |
| STC-1266 Botão de ronda surpresa para o setor Arquitetura | Entrega de 09/12 | ✅ Concluída na branch |
| STC-1270 Planta e salas seguem pode_cuidar_da_planta | Entrega de 09/12 | ✅ Concluída na branch |

---

## O que já está pronto e é reaproveitado

- Layout, NextAuth, `lib/api.ts`, `useAuth()`, `useUnidades()`, `useNotificacoes()`.
- **Entrada de módulo com subitens** em `config/modulos-futuros.ts` e página de Administração exibida como subitem (`/admin/permissoes/catalogo-legalizacao`, `/admin/permissoes/parametros-gestao-rh`). "Em breve" esconde o menu até `Modulo.status=ativo`; a rota direta abre a tela.
- **Clique no card do Kanban** redireciona para `demanda.origem_url` (`components/kanban/KanbanBoard.tsx`): o card espelho da ocorrência não exige código novo no Kanban.
- Ordenação de tabela (`lib/ordenacao.ts`, `CabecalhoOrdenavel`), filtros no padrão do Kanban e da Matriz, modal com abas e carga por aba (`components/gestao-rh/DetalheColaboradorModal.tsx`), upload de arquivo com envio direto ao R2 (anexos e evidências).
- **Tela de permissões individuais**: lista os recursos do módulo vindos do backend; a permissão `gestao-manutencao.gestao` aparece nela sem código novo (conferir no P1/P2).

---

## Estrutura de diretórios (prevista)

```
frontend/src/
├── config/modulos-futuros.ts                → "Gestão de Manutenção" com subitens Rondas, Ocorrências, Unidades (+ Parâmetros para Admin)
├── app/(app)/modulos/gestao-manutencao/
│   ├── page.tsx                             → Rondas
│   ├── ocorrencias/page.tsx                 → Ocorrências (aba Recorrência); ?ocorrencia=<id> abre o Detalhe (destino do card espelho)
│   ├── unidades/page.tsx                    → Unidades; ?unidade=<id> abre o Detalhe da Unidade
│   ├── ronda/[id]/page.tsx                  → Ronda (tela cheia no celular)
│   ├── inspecao/[id]/page.tsx               → Inspeção da Sala (execução ou consulta)
│   └── sala/[codigo]/page.tsx               → página aberta pelo QR Code ("Iniciar inspeção da sala"; sem sessão, "É da BR MED?")
├── app/(app)/admin/permissoes/parametros-manutencao/page.tsx  → abas Catálogo, Prestadores e Controles da ronda (só Admin)
├── components/gestao-manutencao/
│   ├── rondas/        → ListaRondas, CartoesRondasProfissional, ModalNovaRonda, ModalRemarcarRonda, ModalEncerrarRonda
│   ├── ronda/         → TelaRonda, ModalLiberarSemQR
│   ├── inspecao/      → InspecaoSala, ItemVerificacao (três respostas), AvisoOcorrenciaAberta
│   ├── ocorrencias/   → ListaOcorrencias, ModalNovaOcorrencia, DetalheOcorrencia, ModalCancelarOcorrencia, AbaRecorrencia
│   ├── unidades/      → TabelaUnidades, DetalheUnidadeModal (abas Salas e equipamentos · Perfil de manutenção)
│   ├── indicadores/   → CartoesIndicadores (P7)
│   └── CampoFotografia.tsx → câmera e galeria, até 5 fotos, redução no celular (1600 px, 1 MB)
├── components/admin/gestao-manutencao/ → AbaCatalogo, AbaPrestadores (senha mostrada uma vez), AbaControlesRonda
├── hooks/useRondas.ts · useInspecao.ts · useOcorrencias.ts · useUnidadesManutencao.ts · useParametrosManutencao.ts · usePrestadores.ts
├── lib/gestaoManutencao.ts                  → chamadas, rótulos de situação e status, redução de imagem
└── types/gestaoManutencao.ts
```

---

## Contrato de API (prefixo `api/modulos/gestao-manutencao/`)

Rotas e regras de acesso no `backend/docs/PLANEJAMENTO_GESTAO_MANUTENCAO.md` (P2 a P7). Pontos que o frontend precisa respeitar:

- **Ação disponível vem da API.** A página da sala pergunta a `salas/qr/{codigo}/` o que mostrar (iniciar, continuar, finalizar, ronda não programada, consultar, sem permissão); nunca decide sozinha.
- **Hora de início e de fim é a do servidor**: o toque em "Iniciar inspeção da sala" chama a API; a tela não envia horário.
- **Resposta salva a cada item** (`inspecoes-sala/{id}/respostas/`, PUT); queda de conexão não perde o que já foi enviado; reenvio substitui.
- **Marca de duração suspeita**: só aparece quando o campo vem na resposta (a API omite para o profissional e o prestador).
- **Botões de gestão** (incluir, editar, reemitir QR, etiquetas, perfil, remarcar, liberar sem QR, validar, cancelar) seguem o `pode_gerir` que vem da API.

---

## Pacote P2 — Cadastros (STC-1031, STC-1032) · 13/11

- **Menu do módulo** com subitens visíveis por alcance: profissional vê Rondas e Ocorrências; quem gere vê também Unidades; Admin vê Parâmetros de Manutenção.
- **Unidades**: tabela com modelo de atendimento, responsável, frequência, última e próxima ronda, ocorrências abertas e duração suspeita; atalhos para Rondas e Ocorrências filtradas pela unidade.
- **Detalhe da Unidade**: aba Salas e equipamentos (incluir, editar, desativar; equipamentos padrão sugeridos pelo tipo de sala; reemitir QR; gerar etiquetas da unidade ou da sala) e aba Perfil de manutenção (modelo, responsável, dias da semana ou a cada N dias).
- **Parâmetros de Manutenção › Catálogo** (só Admin): tipos de sala com equipamentos padrão; tipos de equipamento com categoria e itens de verificação; versão do conjunto de itens como a data da última alteração.

### Como ficou na STC-1031

- **Menu**: "Gestão de Manutenção" (ícone `Wrench`) em `config/modulos-futuros.ts`, com `nomeCurto` "Manutenção" na barra inferior do celular (campo novo e opcional em `ModuloFuturo`; os outros módulos seguem com o nome). Sem `Modulo.status=ativo` o menu mostra "em breve", como os outros módulos; a rota direta abre a tela. Subitens: **Rondas** (entrada do módulo, `/modulos/gestao-manutencao`) e **Unidades**, mais Parâmetros para o Admin da rede própria; Ocorrências (STC-1043) entra quando a tela existir. Unidades é só de quem gere alguma unidade (STC-1035). `layout.tsx` com `ExigeAcessoAoModulo codigo="gestao-manutencao"`; título na Topbar por `config/paginas.ts`.
- **Base**: `types/gestaoManutencao.ts`, `lib/gestaoManutencao.ts` (chamadas, rótulos, `textoDaFrequencia`, `ordenarUnidades`) e `hooks/useGestaoManutencao.ts` (unidades, detalhe com salvar perfil, salas, equipamentos da sala e catálogo para os formulários). Salvar o perfil troca o detalhe pela resposta e atualiza a lista.
- **Tela Unidades** (`unidades/page.tsx` → `PainelUnidades`, `TabelaUnidades`): unidade, modelo, responsável, frequência ("Seg e Qui", "A cada 3 dias", "Todos os dias"), última e próxima ronda, ocorrências abertas e, só para quem gere alguma unidade, duração suspeita. Unidade sem perfil mostra a etiqueta "Sem perfil" na coluna Modelo (mesmo estilo da etiqueta "Desligado" do Gestão RH) e "—" em Responsável e Frequência; desativada, a marca embaixo do nome. Todas as colunas ordenam (`CabecalhoOrdenavel`; a frequência pelas rondas por semana). Busca por unidade ou responsável, sem acento. No celular a página rola inteira, com a coluna da unidade congelada (`colunaFixa` do Gestão RH).
- **Atalhos para Rondas e Ocorrências filtradas pela unidade**: o de Rondas entrou na STC-1035 (linha e Detalhe da Unidade); o de Ocorrências fica para a STC-1043.
- **Detalhe da Unidade** (`DetalheUnidadeModal`, aberto por `?unidade=<id>`): mesmo molde do modal do colaborador (resumo na coluna da esquerda, que some no celular; abas montadas na primeira visita e mantidas). Sem perfil, quem gere abre na aba Perfil.
  - **Salas e equipamentos** (`AbaSalasEquipamentos`, `FormSala`, `EquipamentosDaSala`): salas ativas primeiro, em ordem de nome; cada sala abre os equipamentos por categoria. Sala nova sugere os equipamentos padrão do tipo, um por unidade da quantidade, que a pessoa tira, identifica ou completa. Editar muda nome e tipo (o tipo atual continua na lista mesmo desativado; trocar o tipo não mexe nos equipamentos). Equipamento: incluir, editar a identificação, desativar e reativar; o tipo não muda. Reemitir o QR Code pede confirmação (a etiqueta colada deixa de levar à sala). Etiquetas da unidade (salas ativas) ou da sala baixam o PDF da STC-1030.
  - **Perfil de manutenção** (`AbaPerfilManutencao`): modelo, responsável (usuários vinculados no fixo e no itinerante, prestadores que atendem a unidade no terceirizado; trocar entre os dois esvazia a escolha) e frequência (dias da semana ou a cada N dias). Envia o perfil inteiro, com o campo do outro tipo nulo. Sem opção, diz onde cadastrar.
  - **Quem não gere** (profissional) só consulta: sem botões e com o perfil em leitura. Unidade desativada fica só para consulta.
- **Conferido no navegador** (localhost, sessão montada como na suíte e2e) com Admin, coordenador de Niterói e profissional do setor MAN, no computador e no celular (390 px): perfil salvo, sala criada com os sugeridos, equipamentos por categoria, PDF de etiquetas baixado ("Etiquetas - Niterói.pdf") e nenhum botão para o profissional.
- **Ajustes de uso (11/11):**
  - Tela Unidades: seletor "Todas as unidades / Sem perfil / Com ocorrências abertas" ao lado da busca e o contador "N de M unidades ativas com perfil de manutenção", para achar o que falta configurar na implantação.
  - Aba Perfil: frase que explica a aba ("As rondas são geradas automaticamente a partir daqui"), prévia das próximas datas com dias da semana ("qui 12/11, sex 13/11..."; no intervalo, a explicação de como conta), atalho "Dias úteis" e "Salvar perfil" só com alguma mudança (salvar sem mudar gravaria outra linha de auditoria igual).
  - Aba Salas: Etiqueta e Editar à vista; Reemitir QR Code e Desativar sala no menu "⋯", longe de um clique por engano. Desativar sala ou equipamento mostra "Desfazer" no aviso. Sem sala, quem gere vê o convite "Cadastrar a primeira sala"; sem perfil, o aviso "sem ele, não há rondas" com o botão que leva à aba Perfil.
- **Ajustes visuais (11/11):**
  - Cartões de resumo no topo da tela Unidades, com o `CardIndicador` do Gestão RH (mesmo desenho dos cards do Mapa): "Sem perfil de manutenção" (unidades ativas, âmbar quando há), "Ocorrências abertas" (vermelho quando há) e, só para quem gere alguma unidade, "Duração suspeita". Clicar filtra a tabela, de novo volta para todas; o seletor de situação ganhou "Com duração suspeita" e substitui o contador de texto. "Sem perfil" passou a contar só unidades ativas, como o cartão.
  - Na tabela, zero e "—" em cinza claro; ocorrências abertas em etiqueta vermelha e duração suspeita em etiqueta âmbar quando maiores que zero. Responsável em até duas linhas, sem corte. Unidade desativada esmaecida e sempre no fim, em qualquer ordenação.
  - Tabela no mesmo molde das do Gestão RH e da Matriz: linhas de 58 px e moldura travada em linhas inteiras (`useAlturaSemLinhaCortada`), descontando o contador e o espaçamento que vêm abaixo dela (sem isso, a moldura passava do espaço, encolhia e cortava a última linha). O responsável em duas linhas usa `leading-tight` para caber nos 58 px. Conferido em 768, 900 e 1080 px de altura.
  - Aba Perfil: o modelo de atendimento virou três cartões com ícone e descrição (Fixo, Itinerante, Terceirizado; `radiogroup`), no lugar do seletor.
  - Equipamentos da sala: uma ação só por linha, o "⋯" com "Editar identificação" e "Desativar equipamento" (desativado mostra "Reativar"). No computador ele aparece no hover, no foco e com o menu aberto; no celular, sempre (mesmo padrão do filtro da linha nas Horas Extras). A linha ganha fundo no hover, e a lista começa alinhada com o nome da sala, depois da seta. Cada categoria tem ícone e quantidade ("Infraestrutura · 2"); a identificação aparece como etiqueta de código (patrimônio); e cada equipamento mostra "N itens de verificação", que abre o checklist ativo do tipo no catálogo (descrição e critério), para o coordenador ver o que a ronda vai cobrar sem sair da tela. O catálogo de tipos de equipamento é lido também por quem só consulta.
  - Rolagem: o modal vai até 88% da tela e só a área da aba rola, como o do colaborador. O cabeçalho da sala aberta fica preso no topo da área enquanto os equipamentos passam por baixo e sai com o fim da sala (`sticky -top-5`, compensando o `p-5` da aba). Conferido com 24 equipamentos numa sala.
  - Para quando as rondas existirem (anotado na STC-1038 e na STC-1043): situação de cada equipamento na última inspeção, selo de ocorrência aberta e resumo da última inspeção no cabeçalho da sala. "Incluir equipamento" é um botão só (`MenuIncluirEquipamento`), que abre os tipos ativos por categoria e já inclui ao escolher; vale também na Sala nova.
- **Análise de falhas:**
  - O tipo de sala continua listando um tipo de equipamento desativado no catálogo, e a API recusa esse equipamento numa sala nova. A sugestão o deixa de fora e avisa ("Cadeira está desativado no catálogo e ficou de fora"); o tipo de sala só é escolhido com os dois catálogos carregados.
  - O erro da API para um item de lista vem aninhado (`{"equipamentos": {"0": {"tipo_equipamento": [...]}}}`) e chegava como "Request failed with status code 400". `lib/erros.ts` passou a ler mensagens em qualquer nível, para todos os módulos.
  - Responsável que saiu das opções (mudou de unidade, foi desativado, prestador que deixou de atender): o campo começa vazio, com o aviso para escolher outro, em vez de aparecer em branco e o envio voltar com erro.
  - Salvar o perfil não espera a lista de unidades recarregar.
  - Perfil desativado (`ativo`, alterado só pelo Django Admin) aparece marcado na tabela e no modal.
- **Testes** (23 do módulo, mais o do erro aninhado em `lib/erros.test.ts`): `lib/gestaoManutencao.test.ts` (frequência e ordenação), `PainelUnidades.test.tsx`, `AbaPerfilManutencao.test.tsx` e `AbaSalasEquipamentos.test.tsx`. Suíte completa: 1712 passando; 2 falhas fora do escopo (`ProcessoRenovacaoModal` da Legalização, que falha também sem as mudanças da branch, e `PainelAbsenteismo` do Gestão RH, por tempo).

### Como ficou na STC-1032

- **Onde:** seção "Parâmetros de Manutenção" da Administração (`/admin/permissoes/parametros-manutencao`, mesmo mecanismo dos Parâmetros de Gestão RH: `PermissoesAdmin` no `layout.tsx` e `page.tsx` vazia). No menu, subitem "Parâmetros" dentro de Gestão de Manutenção (nome curto: o pai já diz o módulo); no celular, as abas "Unidades | Parâmetros" no topo.
- **Quem vê:** Admin que administra a rede própria (o módulo vale só para ela) e com o módulo ativo, como o subitem. O Admin só de Operações Especiais não tem a seção. Quem abre o endereço direto espera a lista de módulos chegar em vez de ir para Usuários.
- **Abas "Equipamentos e estrutura" e "Tipos de sala"** no lugar de uma aba "Catálogo" (SRS §3.1): as abas Prestadores (STC-1045) e Controles da ronda (STC-1039) entram ao lado. Tabelas no molde dos Tipos de documento da Legalização: busca sem acento, filtros de categoria e status (abre em "Ativos"), todas as colunas ordenam, ativos antes dos inativos sem ordenação escolhida; Desativar com "Desfazer" no aviso.
- **Tipos de equipamento:** categoria, quantidade de itens ("Nenhum item" em âmbar) e **versão dos itens**, a data de `itens_alterados_em` (STC-1084; a data do item mais recente não muda quando um item só é removido). O diálogo edita nome, categoria e o checklist (descrição obrigatória, critério opcional); itens existentes mantêm o `id`, e a API decide entre corrigir no lugar e criar versão nova. Só vai no envio o que mudou; "Salvar" desabilitado sem mudança.
- **Tipos de sala:** equipamentos padrão como etiquetas; o tipo de equipamento desativado aparece riscado. No diálogo, ele sai da lista com aviso, porque a API não aceita tipo desativado como padrão. "Incluir equipamento" reaproveita o `MenuIncluirEquipamento` da STC-1031, sem os já escolhidos.
- **Editor do checklist** compacto: cada item numa linha numerada, só com "O que verificar" (obrigatório). O critério de conformidade (opcional, quase sempre vazio) fica atrás do link "+ Critério de conformidade"; item que já tem critério abre com o campo. A dica no topo explica a diferença com um exemplo. O campo que acaba de aparecer (item novo ou critério) recebe o foco. Antes, cada item era um cartão com duas caixas do mesmo tamanho e sem rótulo.
- **Topo das abas sem título** (a aba logo acima já diz o que é), só com a frase de explicação; o aviso de versão saiu da página (fica no formulário de edição). Busca com "Buscar pelo nome".
- **Tipos de sala explicados como modelos:** a frase do topo diz que são modelos usados ao cadastrar as salas, com link para Unidades; a coluna e o formulário dizem "Sala nova já vem com"; sem tipos, a tela ensina o primeiro passo. Para depois do piloto: coluna "Salas" com quantas salas usam cada tipo (pede a contagem na API de tipos de sala).
- **Tipo de sala sem quantidade padrão** (decisão de 12/11, anotada na STC-1032): a quantidade varia por clínica, então o padrão lista só o que a sala nova traz, um de cada; a quantidade de cada sala é acertada no cadastro da sala. A tela grava `quantidade_padrao` = 1 (a API não muda); um padrão antigo com quantidade maior volta para 1 ao salvar. A dica do formulário orienta a cadastrar itens iguais conferidos juntos como um só ("Cadeiras"), para a ronda não repetir o checklist cadeira por cadeira.
- **Mesmos nomes nas duas abas:** botão "Novo equipamento ou estrutura" (o nome do diálogo que ele abre, ao lado de "Novo tipo de sala") e "Equipamentos e estrutura" também no tipo de sala, porque "Paredes e teto" entra ali como padrão.
- **Cadastro enxuto:** título "Novo equipamento ou estrutura" (o mesmo nome da aba); descrição visível só na edição, com a versão dos itens (no cadastro fica para o leitor de tela); exemplo do Nome que cabe no campo ("Ex.: Ar-condicionado"); o aviso de versão ("alterar um item já respondido cria um item novo") só na edição de tipo com itens; lista vazia com "Nenhum item ainda. Inclua o que o técnico confere na ronda."
- **Estrutura da sala** (exemplo da Nathalya na Semanal de 11/11: lasca na parede, mancha, espelho de tomada torto): parede, piso e teto entram no catálogo como tipos de equipamento da categoria Infraestrutura (ex.: "Paredes e teto"), padrão de todos os tipos de sala; o modelo e a API não mudam. Para não soar como só equipamento, a aba se chama "Equipamentos e estrutura", com a explicação e o exemplo no campo Nome, e o botão de incluir, na sala e no tipo de sala, "Incluir equipamento ou estrutura".
- **Ajustes visuais** (conferidos numa tela de 1674 px): a moldura das duas tabelas termina na última linha e só rola quando as linhas não cabem (sem `flex-1`; a Unidades já era assim, o Catálogo de Legalização ainda preenche a altura). "Desativar" logo ao lado do badge de status, em vez de na outra ponta da coluna larga. A quantidade de itens abre o checklist com o critério de cada item: o popover saiu de `EquipamentosDaSala` para `components/gestao-manutencao/ItensDeVerificacao.tsx`, com rótulo curto na tabela ("2 itens").
- **Cache:** gravar um tipo troca a linha na lista do SWR sem recarregar; renomear ou desativar um tipo de equipamento recarrega os tipos de sala, que trazem o nome. A tela Unidades usa as mesmas chaves e enxerga a mudança.
- **Formulários com `noValidate`:** o `min` do campo de quantidade barrava o envio antes da mensagem da tela.
- **Análise de falhas:**
  - "Desfazer" que falhava era engolido e o tipo ficava desativado sem aviso; agora mostra o erro.
  - Sem a lista de tipos de equipamento, o diálogo do tipo de sala ficava no esqueleto para sempre; agora mostra o erro.
  - Gravar com dado velho (outra pessoa mudou o checklist com o diálogo aberto) volta com erro da API; a lista recarrega para a próxima tentativa partir do que está gravado. O diálogo continua aberto com a edição.
  - Conferido sem mudança: a lista recarregando com o diálogo aberto não apaga a edição (o estado é do diálogo); o Admin Q&G, que administra as duas redes, vê a seção; nome repetido volta da API como "Já existe um tipo com este nome".
- **Testes:** `ParametrosManutencaoAdmin.test.tsx` (12, três de regressão da análise de falhas), três casos novos em `PermissoesAdmin.test.tsx` (rota própria esperando os módulos, módulo em breve, Admin só de OPEX) e `useNavegacao.manutencao.test.tsx` (3). Escopo (Administração, hooks, lib, módulo e layout): 1019 passando. ESLint e tsc sem erros.

## Pacote P3 — Rondas (STC-1035) · 16/11
**Status:** ✅ Mergeada

- Rondas para quem gere (lista das unidades que gere, com filtros) e para o profissional (rondas do dia e da semana em cartões para celular).
- Modais Nova ronda, Remarcar ronda e Encerrar ronda (lista as salas que ficarão Não inspecionada ou Interrompida).

Como ficou na STC-1035:

- **Menu por alcance:** `GET /modulos/` devolve o alcance da Manutenção (STC-1095): `completo` para quem gere alguma unidade e `proprios` para o profissional. `useNavegacao` tira Unidades de quem vê só os próprios, e `SoParaQuemGere` leva a Rondas quem abre `/unidades` sem gerir nenhuma. Sem o alcance na resposta, o menu inteiro.
- **Tela Rondas** (`rondas/PainelRondas`): `alcance === "completo"` mostra a lista de quem gere; senão, os cartões do profissional.
  - **Quem gere** (`TabelaRondas`): período De e Até no estilo do "Prazo até" da Matriz (abre em 7 dias para trás e 7 para frente, até 120 dias, inválido não vai para a API), unidade pela URL (`?unidade=`, o atalho de Unidades), responsável e situação no cliente; "Limpar filtros". Todas as colunas ordenam. Linha de hoje com fundo leve e a tabela rola até ela ao abrir (ordem padrão, só no computador). Embaixo da data: dia da semana, "Fora da programação", "Não programada" e "Remarcada" (data original na dica). Embaixo da situação, o horário ("desde 08:12", "08:12 às 09:05"). Salas "2 de 5" depois de iniciada. Ações no menu ⋯: Remarcar (Prevista e Não realizada, quem gere) e Encerrar ronda (Em andamento, responsável ou quem gere).
  - **Cartões** (contam o que a unidade e o responsável escolhidos deixam ver): Rondas de hoje (em andamento e previstas; clicar mostra só as de hoje), Não realizadas e Realizadas parcialmente (clicar filtra pela situação). Os indicadores do P7 entram ao lado ou no lugar.
  - **Profissional** (`CartoesRondasProfissional`): as próprias rondas de hoje e dos próximos seis dias, em cartões; "Encerrar ronda" na que está em andamento.
- **Nova ronda:** unidade (só as ativas que a pessoa gere; com uma só, já vem escolhida), data de hoje em diante e responsável (o do perfil, se ainda vale). Avisa quando a unidade já tem ronda no dia (não bloqueia) e quando a ronda criada fica fora do período ou dos filtros. Responsável desligado até escolher a unidade.
- **Remarcar:** manda só o que mudou. Não realizada ou ronda de dia passado exige data nova; Não realizada de hoje exige data diferente. O responsável atual aparece mesmo se saiu da unidade.
- **Encerrar:** busca o detalhe, lista as salas que ficam Não inspecionada e Interrompida e diz como a ronda fica (`situacaoAoEncerrar`, a mesma regra da API). Ronda que mudou com a tela aberta avisa e não deixa encerrar.
- **"Hoje" das rondas** (`hojeDasRondas`): a data de São Paulo, como a API, não a do navegador.
- **Recusa da API** em criar, remarcar ou encerrar recarrega as listas e o detalhe junto com a mensagem.
- **Atalho em Unidades:** link "Rondas" em cada linha e "Ver as rondas" no Detalhe da Unidade (só no computador, onde a coluna do resumo aparece).
- **Análise de falhas:** responsável do perfil que não vale mais vinha escolhido e a API recusava; "hoje" pelo relógio do navegador; ronda que mudou com a tela aberta deixava a lista velha; Não realizada de hoje remarcada para hoje sem explicação; rótulos do responsável falavam em "profissional" (a API lista qualquer pessoa vinculada à unidade); filtros em uma coluna no celular. Todos corrigidos, com regressão.
- **Code review do bot** (13/11, sobre `8bf50aa`):
  - Unidade da URL com o filtro em branco: enquanto a lista de unidades carrega (ou se ela falhar), o filtro mostra o nome que vem nas rondas; com a lista carregada e a unidade fora dela, o filtro sai, com aviso.
  - Falha ao conferir as rondas do dia na Nova ronda passou a avisar ("Não foi possível conferir…"), sem bloquear.
  - Semana do profissional e "hoje" de quem gere acompanham a virada do dia com a tela aberta (`useHojeDasRondas`: confere a cada minuto e ao voltar para a aba).
  - Sem ação: cartões de hoje, Não realizadas e Parciais, apontados como antecipação do P7. Decisão de 13/11 com o Felipe: são contagens operacionais, não os indicadores do P7, que entram ao lado ou no lugar.
- **Segundo code review do bot** (13/11, sobre `542d280`):
  - Cartões do profissional sem aviso quando a atualização falha com a lista na tela: agora mostram "Não foi possível atualizar as suas rondas…" com "Tentar novamente", como a lista de quem gere.
  - Encerrar com o detalhe do cache: o botão espera a resposta da API (`useRonda().validando`), para a prévia das salas não estar velha.
  - Sem ação: visão de gestor por um instante (o layout do módulo só monta a tela depois que a lista de módulos chega; sem alcance só na falha ou com backend anterior, o comportamento combinado) e `aria-pressed` dos cartões (o `CardIndicador` já expõe; o teste passou a conferir).
- **Anotado em outras issues:** clicar na linha ou no cartão abre a tela Ronda e marca de duração suspeita na linha (STC-1038); ocorrências da ronda na linha (STC-1043); aviso de unidade sem sala ativa na Nova ronda (STC-1089); planta interativa da unidade (STC-1096, backlog, protótipo na branch local `rascunho-planta-unidade`).
- **Testes:** `PainelRondas.test.tsx` (12), `ModaisRonda.test.tsx` (17), `useNavegacao.manutencao.test.tsx` (6), regras e datas em `gestaoManutencao.test.ts` e o atalho em `PainelUnidades.test.tsx`.

### Unidade que parou de receber rondas (STC-1089)

- `responsavel_valido` e `tem_sala_ativa` da lista de unidades (STC-1088). `motivosSemRondas` (lib) só os considera em unidade ativa com perfil ativo; sem perfil, perfil desativado ou unidade desativada, a tela já mostra o motivo.
- **Tabela:** etiqueta "Sem responsável" embaixo do nome do responsável (o nome numa linha, para caber nos 58 px) e "Sem sala ativa" embaixo do nome da unidade, no estilo da "Sem perfil", com dica.
- **Cartão "Sem rondas"** (legenda "N sem responsável · N sem sala ativa"), que filtra; no seletor, "Sem rondas (responsável ou sala)", "Sem responsável" e "Sem sala ativa".
- **Detalhe da Unidade:** quem gere abre na aba Perfil quando o responsável não vale mais, como sem perfil. Na aba Salas, com salas cadastradas e nenhuma ativa, o aviso "Nenhuma sala ativa: a unidade não recebe rondas até ter uma" (pela lista da aba, que muda na hora ao reativar).
- **Nova ronda:** unidade sem sala ativa avisa que a ronda ficaria Não realizada no fim do dia, sem bloquear.
- Cadastrar, desativar ou reativar sala atualiza a lista de Unidades e o detalhe em segundo plano.
- **Testes:** etiquetas e prioridade (sem perfil, perfil desativado) e cartão e seletor em `PainelUnidades.test.tsx`; aba inicial em `DetalheUnidadeModal.test.tsx` (3, novo); aviso da aba Salas em `AbaSalasEquipamentos.test.tsx`; aviso da Nova ronda em `ModaisRonda.test.tsx`; regra em `gestaoManutencao.test.ts`.

## Planta interativa da unidade (STC-1096, STC-1098, STC-1109) · antes do piloto

Decidido em 16/11/2026 tratar a planta como entrega do módulo, antes do piloto de 07/12 (fora da SRS aprovada; regras padrão a confirmar com a Nathalya, na STC-1096). Backend na STC-1097: `plantas/?unidade=` e, em `salas/`, `planta`, `area`, `situacao` e `ultima_inspecao`.

### Como ficou na STC-1098

- **Página da unidade** (`/modulos/gestao-manutencao/unidades/{id}`, `unidade/PaginaUnidade.tsx`), no lugar do modal Detalhe da Unidade (removido, com o teste dele): cabeçalho com o resumo (modelo, responsável, frequência, última e próxima ronda, ocorrências e duração suspeita para quem gere), botões **Perfil de manutenção** (modal com `AbaPerfilManutencao`) e **Ver as rondas**, e as abas **Planta** e **Salas e equipamentos** (`AbaSalasEquipamentos`, sem mudança). Abre na Planta quando a unidade tem planta, senão em Salas.
- **Aviso do perfil** (o que a STC-1089 fazia abrindo o modal na aba Perfil): para quem gere, sem perfil ou com o responsável que não vale mais, uma faixa âmbar com **Abrir o perfil**.
- **Entrada pela tela Unidades:** a linha leva à página (`router.push`); quem vê uma unidade só é levado direto a ela, e o link antigo `?unidade=<id>` também. Na página, o "← Unidades" só aparece para quem vê mais de uma (senão voltaria e seria levado de novo). O menu marca Unidades pelo prefixo.
- **Lista e Planta no topo de Unidades** (decisão de 16/11, `unidades/ToggleListaPlanta.tsx`), como Mapa e Lista da Legalização: duas rotas ligadas por links com cara de seletor. **Lista** é a tabela (`/unidades`); **Planta** (`/unidades/planta?unidade=`, `planta/PainelPlantaDasUnidades.tsx`) mostra a planta de uma unidade por vez, escolhida no seletor (unidades ativas em ordem de nome), com "Abrir a unidade →". Sem unidade na URL, abre a última vista neste navegador (`localStorage`) ou a primeira; quem vê uma unidade só vai direto para a página dela, nos dois caminhos. No painel da sala, "Ver em Salas e equipamentos" leva à página da unidade com `?aba=salas`.
- **Visão Planta** (`planta/VisaoPlanta.tsx`): a imagem da planta com as salas por cima em posição relativa (`left/top/width/height` em %); cor pela `situacao` (vermelho, âmbar, verde, cinza, em `SeloSituacaoDaSala.tsx`) com legenda; seletor de andar só com mais de uma planta; zoom de 100% a 300% com rolagem na moldura (o toque arrasta no celular). Clicar na sala abre o painel (`PainelDaSala.tsx`, Sheet: por baixo no celular, à direita no computador) com a situação, a última inspeção finalizada (data, duração, resultado por equipamento e ocorrências abertas, pela rota da inspeção) ou, sem inspeção, os equipamentos cadastrados; **Ver em Salas e equipamentos** troca de aba.
- **Editar planta** (só quem gere): enviar a planta de um andar (`ModalEnviarPlanta.tsx`, PDF, PNG ou JPG, nome sugerido "Térreo" e depois "1º andar"...), renomear e remover o andar (confirmação explica que as salas saem da planta e a área fica no histórico); **Marcar** a sala fora da planta e arrastar sobre a imagem (`areaEntrePontos`: qualquer direção, presa à imagem, quatro casas com a borda nunca passando de 1); **Redesenhar** e **Tirar da planta**; Esc cancela o desenho.
- **Envio da planta** (`enviarPlanta`): `enviarArquivo` ganhou `opcoes.noPreparar` (a unidade, que o preparar da planta exige) e `opcoes.naConfirmacao` (a confirmação chama o andar de `nome_do_andar`), sem mudar os outros chamadores.
- **Sala nova:** depois de criar, a lista de salas é buscada de novo, porque a resposta da criação vem sem a cor.
- **Análise de falhas:**
  - **Trocar de aba descartava o que estava aberto:** a aba escondida era desmontada, e a sala nova em cadastro ou o andar e o zoom da planta se perdiam. As duas abas ficam montadas (`forceMount` com `hidden`), como no modal antigo.
  - **Aviso do perfil repetido:** com as duas abas montadas, o aviso da aba Salas aparecia junto com o do cabeçalho; a página não passa mais `onIrParaPerfil` à aba, e o aviso fica só no cabeçalho.
  - **Envio da planta:** o modal não fecha no meio do envio (Esc e clique fora ignorados até terminar).
  - **Desenho no celular:** um toque interrompido pelo sistema (`pointercancel`) solta o arraste em vez de deixá-lo preso.
  - **Painel da sala:** equipamento sem item Não conforme aparece como "Sem não conformidade" (inclui itens Não se aplica), não "Conforme".
  - **Revisão do modal de envio** (16/11): formato (PDF, PNG ou JPG; DWG e DXF com a orientação do PDF), limite de 35 MB e andar repetido (sem diferença de maiúscula, como o backend) são conferidos na escolha, com a mensagem no campo e o Enviar desabilitado, em vez de só depois de subir o arquivo inteiro. O cabeçalho ficou "Uma planta por andar."; formatos, limite e a dica do AutoCAD foram para baixo do campo Arquivo.
  - **Imagem da planta bloqueada pela CSP** (achado ao testar no :3000, com a STC-1100 no backend): o `img-src` só liberava `'self'` e o Google, então a planta vinda do R2 (produção) e do backend (dev) não carregava. O `img-src` agora libera o caminho exato do bucket (o mesmo de `connect-src` e `frame-src`) ou, sem R2 (dev, E2E), a origem do backend, validada por formato estrito (`csp.ts`, `origemDoBackend`). Com bucket, o backend nunca entra. Servir pela função da Vercel foi descartado: limite de 4,5 MB na resposta.
  - **Revisão do painel Editar planta** (16/11): instrução no topo ("Escolha uma sala e arraste sobre a planta..."); "Nenhuma sala marcada ainda." na coluna Nesta planta vazia; unidade sem sala cadastrada diz para cadastrar, sem as colunas (antes dizia "Todas as salas estão marcadas"); o andar aberto ("Andar: Térreo") com **Renomear andar** e **Remover planta** num menu "⋯", como "Desativar sala", e "Enviar planta de outro andar" à parte, por ser da unidade.
  - **Segunda análise de falhas** (16/11, sobre o que entrou depois da primeira): na Planta das unidades, a falha ao carregar a unidade escolhida deixava o esqueleto de carregamento para sempre; agora mostra o erro e "Tentar novamente". O seletor de unidade é sempre controlado (`""` até a unidade chegar), sem o aviso do React de trocar de não controlado para controlado. Conferido sem mudança: a barra Lista e Planta não muda a altura da tabela de Unidades (a moldura é medida a partir do topo da tabela); unidade da URL desativada ou fora do alcance cai na última vista ou na primeira; o "?aba=" só vale ao abrir a página.
  - Fica como está: o "← Unidades" da página da unidade volta à Lista, mesmo vindo da Planta.
  - **Code review do bot:**
    - Corrigido: falha ao carregar as salas deixava a planta sem salas e sem aviso (e o modo edição dizia "Nenhuma sala cadastrada"); agora há aviso com "Tentar novamente", e o modo edição espera as salas. No painel da sala sem inspeção, a busca dos equipamentos ganhou esqueleto e mensagem de erro. O modal de envio fica numa posição só da árvore (segundo filho do fragmento, com ou sem planta): enviar a primeira planta não o desmonta no meio do fechamento.
    - Sem ação: marcar a sala só pelo ponteiro (sem teclado) fica para a STC-1109, que reescreve o desenho em polígono, com a alternativa por teclado no escopo; o "uma unidade só" conta também as desativadas de propósito, porque a Lista é onde a unidade desativada continua consultável; o envio usa `nome` no multipart e `nome_do_andar` na confirmação direta, como o backend (STC-1097: `NovaPlantaSerializer` e `ConfirmarEnvioPlantaSerializer`).
  - **Segunda rodada do bot:** com as salas em erro, o painel de edição mostrava carregando para sempre; agora diz que as salas não carregaram (o aviso acima da planta oferece tentar de novo). A imagem da planta ganhou estado de erro (`onError`: assinatura vencida, bucket fora da CSP, rede), com "Tentar novamente", que busca as plantas de novo e traz a URL assinada nova. Sem ação: o modo se chama "Editar planta", com "Marcar" e "Concluir edição", e não "Vincular cômodos" como no texto da issue; os rótulos foram definidos na revisão das telas com o responsável do projeto.
  - **Terceira rodada do bot:** "Tentar novamente" da imagem não fazia nada quando a URL não mudava (sem R2, ou falha passageira com a assinatura ainda válida); agora limpa a falha e monta a imagem de novo (`key` com um contador), além de buscar as plantas. Sem ação: a aba se chama "Salas e equipamentos", e não "Lista", porque a tela Unidades já tem o seletor Lista (a tabela de unidades), e dois "Lista" com sentidos diferentes confundiriam (decisão de 16/11).
  - **Quarta rodada do bot:** a CSP avisa no console, uma vez por processo, quando descarta um `NEXT_PUBLIC_API_URL` fora do formato (antes a imagem só falhava na tela, sem pista). Sem ação, conferido no backend: a resposta do PATCH de `salas/{id}/` já traz `situacao` e `ultima_inspecao` (o DRF devolve o mesmo objeto da consulta anotada de `get_object`, limpando só o cache de prefetch); `ocorrencias_abertas` da inspeção vem de `ocorrencias_abertas_da_sala`, ou seja, todas as abertas da sala, inclusive as de fora da ronda.
  - **Quinta rodada do bot:** o painel afirmava "ocorrência registrada fora de uma ronda" também enquanto a inspeção carregava ou quando ela falhava; agora só quando a sala não tem inspeção finalizada. Em aberto (pergunta do bot): o zoom é por botões (100% a 300%) com arraste pela rolagem; zoom por pinça não foi feito.
  - **Sexta rodada do bot:** `?unidade=` de uma unidade desativada ou fora do alcance trocava em silêncio; agora um aviso diz que a unidade do endereço não está disponível e qual é mostrada.
  - Ocorrências da sala sem inspeção finalizada: o painel só diz que há ocorrência aberta, sem a lista, porque hoje a lista vem do detalhe da inspeção. A lista por sala chega com as rotas de ocorrências do P5 (STC-1040, STC-1043).
  - Marcar a sala com zoom acima de 100% no celular: durante o desenho, o arraste do dedo desenha e não rola a moldura (só dá para marcar a parte visível); a STC-1109 reescreve o desenho, com a pinça.
  - Fica como está: "Ver em Salas e equipamentos" troca de aba sem abrir a sala na lista.
- **Testes:** `planta/VisaoPlanta.test.tsx` (8: cor e painel, troca de andar, um andar sem seletor, marcar arrastando, tirar da planta, sem planta para quem gere e para quem só vê, sem Editar para quem só vê), `planta/PainelPlantaDasUnidades.test.tsx` (3: unidade da URL com Lista e Planta, última vista ou primeira, unidade única), `unidade/PaginaUnidade.test.tsx` (6: `?aba=salas`, troca de aba mantendo andar e zoom, resumo e aba inicial sem e com planta, aviso do perfil e do responsável só para quem gere), `PainelUnidades.test.tsx` (linha abre a página; `?unidade=` e unidade única redirecionam), `gestaoManutencao.test.ts` (área entre pontos, nome sugerido) e `uploadDireto.test.ts` (campos do preparar e da confirmação).

### Como ficou na STC-1109

- **Sala em polígono** (backend STC-1108: `area` = `{ pontos: [{x, y}, ...] }`, de 3 a 50 cantos): a geometria fica em `lib/poligono.ts` (retângulo do arraste em 4 cantos, área pela fórmula do laço, bordas cruzadas e o problema do contorno com as mesmas regras do backend, ponto dentro, lugar do nome dentro da sala mesmo em L ou em U, mover a área sem sair da imagem, tamanho que cabe). `areaEntrePontos` saiu.
- **Imagem da planta** em componente próprio (`planta/ImagemDaPlanta.tsx`): as salas são polígonos SVG (`viewBox` no tamanho da imagem, traço sem escala), pintados pela situação, desenhados da maior para a menor (a sala dentro de outra fica por cima e clicável). O clique vale só dentro da área.
- **Marcar:** clicar em cada canto e fechar no primeiro (14 px de folga no mouse, 24 px no toque) ou com Enter; arrastar antes do primeiro canto marca um retângulo; Backspace desfaz; Esc cancela; contorno inválido avisa na planta e não é enviado. Pelo teclado, a camada recebe o foco: setas levam o cursor (1%, Shift 5%), Enter marca e Enter de novo, sem mover, fecha.
- **Ajustar** (Editar planta): arrastar um canto move só ele, arrastar o meio move a área, salvando ao soltar; pelo teclado, Tab passa pelos cantos e as setas os movem, salvando depois de uma pausa (passar para outra sala salva a anterior na hora). Erro do backend volta à forma salva.
- **Planta inteira na tela:** em 100% a planta cabe no espaço livre (pela largura ou pela altura), centralizada, com 8 px de folga para as bolinhas dos cantos; o que passa da folga é cortado (`overflow-clip`), sem rolagem na moldura. Medida antes da pintura (sem o frame no tamanho antigo); nada na linha depende do tamanho da planta (sem ciclo de atualização). Zoom de 10 em 10% (100% a 300%), pinça com dois dedos no celular (contínua, presa ao ponto entre os dedos, que também arrastam) e arraste com o mouse; a moldura não seleciona texto, que brigava com o arraste.
- **Ronda em andamento:** faixa "Ronda em andamento · N de M salas · desde HH:MM" e, em cada sala, o selo da ronda (Em inspeção, Finalizada, Pendente) por cima da cor, atualizando a cada 20 s com a aba visível (`useRondasDoDia` e `useRonda` com `atualizarACada`).
- **"!" na sala âmbar** (decidido em 17/11, no lugar do "?"), em SVG centrado no nome da sala e no quadradinho da legenda. Legenda no padrão do Mapa de Conformidade ("Legenda:", rótulos curtos, quadradinhos com a cara da sala). Dica "Clique numa sala para ver os detalhes." fora do Editar planta.
- **Editar planta:** a lista das salas virou um cartão ao lado da planta (embaixo no celular), da altura da planta, com topo fixo (título, instrução e busca a partir de 8 salas, sem acento), seções com título preso ao rolar, "Marcar" em Fora da planta e menu "⋯" (Redesenhar, Tirar da planta) em Nesta planta; apontar uma sala destaca a área dela. O andar, renomear e remover num bloco só, à vista ("Andar: [Térreo │ ✎ │ 🗑]").
- **Unidades** (decidido em 17/11): a **Planta** é a visão padrão (`/unidades`); a **Lista** passou para `/unidades/lista`; `/unidades/planta` redireciona. A visão Planta mostra a página da unidade inteira abaixo do seletor (resumo, perfil, rondas e abas), sem o "Abrir a unidade".
- **Aba Salas e equipamentos:** a sala mostra a situação e o andar da planta ("Consultório · Térreo" ou "Fora da planta", só se a unidade tem planta); a lista de equipamentos ficou mais estreita. Salas fechadas, contador e busca ficaram para a STC-1111; o modal de Nova sala, para a STC-1113.
- **Análise de falhas:** botão direito marcava canto; folga do primeiro canto pequena no toque; ajuste pelo teclado em duas salas seguidas perdia a primeira; fração de pixel abria rolagem em 100%; clique engolido depois de arrastar soltando fora da janela; destaque da sala preso ao redesenhar ou tirar da planta (o React não avisa a perda de foco de elemento removido). Conferido no dev server: o redirecionamento de `/unidades/planta`.
- **Code review do bot:**
  - Corrigido: ajustar um canto pelo teclado derrubava o foco quando a sala passava a vizinha em área (a ordem do desenho troca e os cantos, em listas aninhadas por sala, eram remontados); os cantos agora são uma lista só, na ordem das salas. A faixa da ronda confere os dois números antes de mostrar "N de M salas".
  - Sem ação: falha na consulta da ronda não mostra aviso. O SWR mantém o último dado numa falha da consulta periódica; só a primeira consulta falhando deixa a planta sem a faixa, que é informação de apoio (a tela Rondas é a fonte do andamento).
- **Testes:** `lib/poligono.test.ts` (6), `planta/VisaoPlanta.test.tsx` (marcar por cantos e em L, fechar, contorno cruzado, teclado, ajuste por arraste e teclado, duas salas, botão direito e toque, sala dentro de outra, planta cabendo, zoom de 10%, ronda em andamento, "!", busca, menu e destaque, dica), `planta/PainelPlantaDasUnidades.test.tsx` (página da unidade abaixo do seletor, rotas novas), `unidades/AbaSalasEquipamentos.test.tsx` (situação e andar da sala), `unidades/PainelUnidades.test.tsx` e `unidade/PaginaUnidade.test.tsx` (rotas e zoom).

## Pacote P4 — Ronda no celular (STC-1038, STC-1039) · 19/11 (ponto de controle)

- **Página da sala** (`/modulos/gestao-manutencao/sala/{codigo}`): botão "Iniciar inspeção da sala"; sem sessão, leva ao login e volta à sala (o "É da BR MED?" entra no P6).
- **Tela Ronda**: salas com Pendente, Em inspeção, Finalizada, Interrompida, Não inspecionada; "Encerrar ronda"; salas liberadas sem QR iniciadas e finalizadas por aqui; modal Liberar sem QR para quem gere.
- **Inspeção da Sala**: modo execução (equipamentos por categoria, três respostas, aviso de ocorrência aberta, pede a leitura do QR para finalizar) e modo consulta (última inspeção e ocorrências abertas).
- **CampoFotografia**: câmera e galeria (só câmera com o controle ligado), até 5 fotos, redução no celular antes do envio; foto obrigatória no início libera os itens só depois do envio.
- **Parâmetros › Controles da ronda** (só Admin): três chaves, tempo mínimo por sala, parâmetros da conclusão e horizonte das rondas.
- Validação manual em Android e iPhone com QR impresso já neste pacote, não só no P8.

### Como ficou na STC-1111

Roteiro sugerido da ronda (backend na STC-1110; resumo da sala na STC-1116), mais a lista de salas compacta.

- **Aba Salas e equipamentos:** salas fechadas, na ordem do roteiro, com o número da posição (o mesmo da planta) e o resumo na linha ("Consultório · Térreo · 4 equipamentos · 5 itens"); as desativadas vêm no fim, fora do roteiro. Contador no topo ("12 salas · 2 desativadas"); busca pelo nome, sem acento, a partir de 8 salas. No celular, as ações da sala descem para a linha de baixo e a situação vai para baixo do nome.
- **Reordenar** (`ListaReordenavel`, `@dnd-kit/sortable`): quem gere arrasta a sala pela alça, ou move com as setas para cima e para baixo com a alça em foco; o leitor de tela ouve a posição nova (avisos do arraste em português). A lista muda na hora e volta à do servidor se a gravação falhar. Com a busca preenchida, a alça some ("Limpe a busca para mudar a ordem das salas"). Quem só vê a unidade não vê a alça.
- **Equipamentos:** na ordem salva (antes, pelo nome), reordenados dentro da categoria, que a Inspeção da Sala mantém agrupada (decidido em 17/11); o servidor recebe todos os ativos na sequência das categorias.
- **Planta:** o número da sala no roteiro ao lado do nome, contando as salas de outros andares e as fora da planta.
- **Tela Ronda:** "Próxima sala" na primeira pendente do roteiro, só para quem faz a ronda de hoje.
- **Análise de falhas:**
  - Achado na da STC-1116: o resumo da sala ficava com o número antigo depois de incluir, desativar ou reativar um equipamento; a lista de salas agora é buscada de novo nesses casos.
  - Movimentos seguidos: a resposta atrasada de um movimento anterior devolvia a lista a uma ordem antiga; só a resposta do último pedido vale (`useReordenacao`), e a falha de um pedido já superado não avisa.
  - Sala e equipamento desativados estavam na lista arrastável e contavam nas posições ("posição 2 de 3" com duas ativas); agora ficam numa lista fixa embaixo.
  - Ordem recusada porque a lista mudou em outra tela mostrava os ids do servidor; agora diz que a lista mudou e busca de novo.
  - No celular, o cabeçalho da sala espremia o nome até sumir (visto na captura de tela).
  - Conferido: as quatro categorias são as mesmas no backend, as listas aninhadas (salas e equipamentos) não disputam o arraste, e as setas na alça não rolam a página.
- **Testes:** `ListaReordenavel.test.tsx` (teclado com aviso, arraste com o ponteiro, sem permissão), `unidades/AbaSalasEquipamentos.test.tsx` (lista compacta e resumo, reordenar salas, quem só vê, busca sem acento, equipamentos dentro da categoria, resumo atualizado ao desativar equipamento, resposta atrasada, desativada fora das posições, aviso da lista que mudou), `planta/VisaoPlanta.test.tsx` (número no roteiro), `rondas/PaginaRonda.test.tsx` (próxima sala).

### Ajustes da semanal de 18/11 (STC-1129)

Decididos com a Nathalya na semanal (issue mãe STC-1127; backend na STC-1128).

- **Nova ronda escondida:** as rondas seguem os dias fixos do perfil de cada unidade, e a ação corretiva pontual é a ocorrência avulsa. O botão depende de `MOSTRAR_NOVA_RONDA` (`PainelRondas.tsx`); o modal e a chamada continuam prontos.
- **Geração das rondas fora da tela:** a aba Controles da ronda não mostra mais o horizonte, e ele nunca vai no envio (`mudancas` sem `horizonte_rondas_dias`). Continua no backend, em 30 dias.
- **Sem a categoria Equipamento clínico:** saiu do tipo `CategoriaEquipamento`, dos rótulos, da ordem dos grupos e dos ícones.
- **Testes:** os da aba Controles da ronda (horizonte fora da tela e fora do envio; a recusa do servidor agora no tempo mínimo) e o da tela Rondas (botão escondido).

### Menu dentro de Arquitetura (STC-1133)

Semanal de 18/11: a Gestão de Manutenção passa a ser submenu de "Arquitetura", em dois níveis (Arquitetura › Gestão de Manutenção › Rondas, Unidades, Parâmetros).

- `ModuloFuturo.grupo` (`config/modulos-futuros.ts`): a Manutenção tem `grupo: "Arquitetura"`. A Sidebar junta os módulos do mesmo grupo num item que só abre e fecha (`SidebarGrupo`), com o ícone do módulo de mesmo nome da lista; esse módulo deixa de aparecer como "em breve" enquanto algum do grupo estiver liberado (`useNavegacao`). Sem a Manutenção liberada, Arquitetura continua "em breve".
- O grupo abre sozinho numa tela da Manutenção, inclusive nos Parâmetros (rota fora de `/modulos`). Dentro do grupo, o módulo vai sem ícone, com a seta e o recuo mais estreitos, como os subitens, para "Gestão de Manutenção" caber inteiro. Análise de falhas: na primeira versão o texto cabia com folga zero (cortaria em outra renderização de fonte); agora são 153 px de texto em 171 px de espaço, e cabe mesmo com o texto 2% mais largo (medido no navegador).
- O celular não muda: a barra inferior continua com "Manutenção" e as abas Rondas, Unidades e Parâmetros.
- Testes (`Sidebar.test.tsx`, 4): abrir os dois níveis, abrir sozinho na tela de Unidades e nos Parâmetros, e Arquitetura "em breve" sem a Manutenção.

### Como ficou na STC-1140 (sala marcada pelo nome na planta)

A sala na planta passa a ser o nome dela, destacado (`Sala.rotulo`, da conferência da STC-1138 ou do toque da STC-1176). Tudo em `planta/ImagemDaPlanta.tsx`, que serve à planta da unidade e à ronda em andamento.

- **Sala marcada pelo nome** (`SalaPeloNome`): uma pílula sobre o nome escrito na planta, com o nome da sala em texto legível (11 px, tamanho fixo na tela, como o rótulo da área), na cor da situação (fundo opaco, `PILULA_DA_SITUACAO`: a sala com problema salta aos olhos, a sem inspeção fica branca). `rotulosDasSalas` decide o texto com a planta no tamanho da tela: numa linha quando há espaço; nas salas estreitas das fileiras, quebrado nas palavras em até 3 linhas na metade do caminho até a vizinha da mesma faixa, com a palavra longa abreviada com ponto e ao menos 4 letras ("EXAM. / COMP. / 01"; "CLÍ." não vale); sem espaço para isso, um ponto colorido de 12 px com borda forte na cor da situação (`PONTO_DA_SITUACAO`), visível mesmo sobre o traço da planta. Com o mouse em cima (ou o foco), a sala cresce um pouco (a bolinha 15%, a pílula 5%, em 120 ms), fica por cima das vizinhas e ganha um halo translúcido na cor da situação (`ANEL_DA_SITUACAO`); o azul fica só para a sala em destaque no Editar planta e para o foco do teclado. Desempenho do mouse sobre a planta: andando dentro da mesma sala, só o balão se move (`moverBalao`), sem re-renderizar a planta; trocando de sala, só as duas pílulas re-renderizam (`SalaPeloNome` memorizada, eventos estáveis por sala em `interacaoDaSala`), e o layout dos rótulos é memorizado pelo tamanho da planta na tela. Uma passada final garante que nenhuma pílula toque outra (a de nome maior vira ponto). No piloto (Centro), a 100% as salas isoladas mostram o nome e as fileiras de exame ficam no ponto; a 150%, as 56 salas da área principal mostram o nome. O "!" do não conforme e o selo da ronda, logo acima.
- **Número no roteiro (STC-1111) só com a ronda em andamento,** na planta inteira (salas pelo nome e por área): fora da ronda ele não diz nada a quem olha a planta e tomava o lugar do nome (decisão de 01/12). Continua no painel da sala.
- **Área de toque** (`AreaDeToqueDaSala`): invisível, centrada no nome, no mínimo 24 px com o mouse e 40 px no toque, numa camada **abaixo de todos os destaques**: tocar num destaque acerta sempre a sala dele, e a folga em volta fica com a sala mais perto. Na primeira versão, os 40 px eram o próprio destaque e, numa planta cheia (o Passeio 42, com 65 salas), os quadrados cobriam a planta e um tapava o outro.
- **Marcar à mão** (Editar planta): escolher a sala ("Marcar" ou "Marcar de novo") e tocar no nome dela na planta (`camada-do-toque`); a rota da STC-1176 leva o toque ao nome escrito mais perto (planta em PDF) ou fica no ponto (imagem). Depois de marcar, a lista de salas é buscada de novo (a resposta vem sem a cor). O fim de uma pinça não marca; Esc cancela.
- **Sai a ferramenta de desenhar a área:** sem desenhar cantos, arrastar retângulo, ajustar cantos ou mover a área (o componente `CamadaDeMarcacao` e o ajuste pelo teclado saíram). As salas marcadas antes por área continuam no polígono, clicáveis, até serem marcadas de novo; "Tirar da planta" segue igual.
- **Análise de falhas:**
  - **Sem caminho pelo teclado, e o Enter mandava um ponto inválido:** a camada do toque é um botão, e o Enter disparava um clique sem posição (fora da planta, 400 no backend). Agora o foco na camada mostra a mira no centro da parte à vista; as setas a movem (1%, com Shift 5%) e o Enter marca no ponto da mira. Acionada sem posição (leitor de tela, ou foco que não mostrou a mira), a camada mostra a mira no primeiro acionamento e marca nela no seguinte; a posição da mira é anunciada numa região `role="status"`.
  - **Toque nas fileiras densas (análise de 02/12):** no celular a 100%, as bolinhas das salas de exame ficam a poucos pixels umas das outras, e as áreas de toque de 40 px se sobrepõem. O toque na folga ficava com a sala desenhada por último. Agora a área abre a sala com o nome mais perto do ponto tocado (`tocarArea`); tocar a própria bolinha ou pílula continua abrindo ela.
  - **Code review (PR #200):** marcação que falha (nenhum nome perto do toque) avisa e continua marcando a mesma sala, em vez de voltar à escolha da sala (só se a edição continua aberta e nenhuma outra sala foi escolhida). Sala com `rotulo` e área antiga mostra só a pílula, sem o polígono (o backend já zera a área ao marcar pelo nome; a proteção é para dado antigo). A resposta de `marcar-na-planta` já traz a `situacao`: saiu a busca da lista de novo depois de marcar.
  - **Mira do teclado aparecendo no clique do mouse:** o clique também dá foco à camada do toque, e a mira surgia solta no meio da planta e voltava na marcação seguinte (visto no teste de 01/12, marcando a AUDIOMETRIA 01, que ficou certa sobre o nome). Agora a mira só aparece com o foco do teclado (`:focus-visible`) e recomeça a cada sala marcada.
  - **Tab da planta expandida caindo no destaque em edição:** o destaque em edição fica `disabled`, fora do foco.
  - **Toque na borda fora de 0 a 1:** o ponto é limitado à planta antes de ir ao backend.
  - **Conferência das salas (STC-1138) travando ao rolar a lista:** com o mouse parado e a lista rolando, cada linha que passava sob o cursor trocava o destaque, e cada troca animava o zoom da prévia, em fila. Pedido de 01/12: o destaque passa a ser por clique. Clicar no nome (ou chegar nele pelo teclado) dá o zoom na prévia, e ele fica até outro nome ser escolhido; passar o mouse não muda nada, e a linha mostra o cursor de clicável. O zoom anima em 180 ms.
  - **"Esta unidade já tem a planta" depois do envio:** enquanto lia as salas, o formulário continuava aberto e a planta recém-enviada já estava na lista de plantas: contava como o andar repetido dela mesma. A checagem vale só antes de enviar.
  - **Planta expandida quebrando no zoom ("Maximum update depth exceeded"):** achado no teste da STC-1140 em 01/12, mas já existia na `main` (expandir e zoom, STC-1124). A moldura era medida pelo espaço de dentro (`clientWidth`): a barra de rolagem que aparece no zoom encolhia o espaço, a planta era recalculada menor, a barra sumia e a medida voltava, sem parar. Agora pelo tamanho da caixa (`offsetWidth`), que a barra não muda. Reproduzido com barras de rolagem de verdade (o Chromium do Playwright as esconde por padrão): quebrava a 150% em 1917 × 935, na `main` e na branch; corrigido, vai de 110% a 300% sem erro em 1917 × 935 e 1366 × 768.
  - Conferido: arrastar a planta e o fim de uma pinça não marcam; a área de toque não existe em edição; a sala pelo nome entra em "Nesta planta" e no destaque pela lista; a marcada de novo fica só com o nome (o backend limpa a área).
- **Conferido no localhost (01/12)** com o Passeio 42 e as 65 salas da conferência, no computador e no celular (Pixel 7): os 65 destaques sobre os nomes, a planta legível; no celular, com zoom de 300%, tocar no DML abre o painel do DML.
- **Testes** (`VisaoPlanta.test.tsx`): marcar com um toque (a rota e o aviso), toque recusado (continua marcando a mesma sala; não reabre se a edição foi concluída no meio), acionada sem posição (mira e anúncio), sala com rótulo e área antiga, Esc cancela, o atalho da sala nova (STC-1113), sala pelo nome na cor da situação abrindo o painel e com a área de toque abaixo do destaque, a folga em volta do nome pequeno abrindo a sala, número no roteiro e selo da ronda, editando tracejada e sem clique (e apagada ao marcar de novo), o foco do teclado com o balão, a mira do teclado (setas e Enter), o toque na borda limitado à planta e o destaque desabilitado em edição. Saíram os testes do desenho e do ajuste da área.

### Como ficou na STC-1138 (conferência das salas lidas no envio da planta)

Envio da planta em etapas, no mesmo modal (`planta/ModalEnviarPlanta.tsx`); a conferência em `planta/ConferenciaDasSalas.tsx`. Rotas da STC-1136: `plantas/{id}/salas-lidas/` (GET e POST).

- **PDF:** depois do envio, a conferência abre no modal largo. À esquerda, a prévia da planta com cada nome lido marcado (verde: ligado a uma sala; âmbar: sala nova; cinza: ignorado); clicar num nome da lista (ou chegar nele pelo teclado) dá zoom nele na prévia e faz ele piscar. À direita:
  - **Nomes ligados a salas:** já com a sala sugerida; dá para trocar a sala ou ignorar o nome;
  - **Nomes novos:** marcar para criar, com o nome (o texto da planta, editável) e o tipo da sala; "Criar todas" e "Tipo para todas" para o primeiro envio. Na unidade sem salas, os nomes novos já vêm marcados; nas outras, desmarcados. O nome repetido diz de qual sala é o mesmo nome;
  - **Salas sem nome na planta:** para marcar à mão depois, com as já marcadas nesta planta indicadas.
- Não salva com a mesma sala em dois nomes, sala nova sem tipo ou sem nome; o botão diz quantas salas vão ser salvas. Salvar confirma, atualiza a lista de salas e a unidade, e avisa quantas ficaram marcadas e quantas faltam marcar à mão.
- **Cancelar envio** remove a planta recém-enviada (critério "cancelar no meio não salva planta nenhuma"). Na conferência, o Esc, o clique fora e o X não fecham: a planta já está gravada.
- **Imagem (PNG e JPG), ou falha ao ler as salas:** a etapa diz que as salas são marcadas à mão, com "Marcar as salas" (abre o Editar planta) ou "Depois".
- **PDF recusado pelo padrão (STC-1164):** a mensagem do motivo e "Como preparar a planta para o Atlas", com as regras do padrão; só nas três recusas do padrão (página só, sem texto, detalhe ou imagem demais), não em outro erro do envio. O guia de uma página citado na STC-1135 ainda não existe; as regras ficam no próprio modal.
- **Conferido no localhost (01/12)** com o PDF do Passeio 42 na unidade de teste (Copa, Consultório 1 e Recepção cadastradas): 2 nomes ligados (Recepção, Copa) e 63 novos; o destaque com zoom acha o nome na prévia; cancelar removeu a planta.
- **Análise de falhas:**
  - **Sala sugerida em branco no seletor:** as opções vinham só da lista de salas da página, que pode não ter chegado ou estar desatualizada. Agora entram também as salas sugeridas pelo backend.
  - **"Enviada como imagem" num PDF:** o PDF cuja leitura de nomes falhou caía na etapa da marcação à mão com essa frase. Agora: "Esta planta não tem nomes de sala para ler (imagem ou PDF sem texto)".
  - **"0 salas marcadas" ao salvar sem escolher nada:** agora "Planta enviada sem marcar salas.", e nada vai ao backend.
  - **Zoom preso depois do teclado:** o foco ligava o destaque e nada o desligava; o foco saindo da linha volta a prévia à planta inteira.
  - **Prévia pelo SVG:** o arquivo mais pesado (4 a 7 MB no Passeio 42) e sem troca para o PNG se falhasse. A prévia usa o PNG, que cobre o zoom de 4 vezes.
  - Conferido sem mudança: cancelar na unidade sem planta volta à tela vazia; erro ao salvar ou ao cancelar fica na conferência; o Esc de um seletor aberto fecha só o seletor; tipos de sala desativados ficam de fora; o texto visível não usa travessão.
  - Fica de fora: conferir de novo uma planta já enviada (hoje, só reenviando o PDF). Se fizer falta, um "Conferir salas" no Editar planta, numa issue à parte.
- **Code review do bot:**
  - Corrigido: o "Como preparar a planta" aparecia em qualquer erro com PDF (rede, tamanho); os tipos de sala não tinham carregando nem erro (agora "Carregando os tipos de sala…" e a falha com "Tentar de novo"); a prévia ignorava o "menos movimento" do sistema (zoom e piscada só com `motion-safe:`).
  - Corrigido (segunda rodada): o modal fechava durante a leitura das salas, depois do envio. Com "Cancelar", X e Esc liberados, quem fechasse ali via a conferência da planta anterior na próxima abertura. Agora o envio só termina depois da leitura, com "Lendo as salas da planta…", e o modal não fecha nesse meio. As três recusas do padrão, como o backend escreve hoje, têm teste (o bloco "Como preparar" depende do texto: o backend não devolve um código).
  - Sem ação: o link para o guia (o guia ainda não existe; as regras ficam no modal até ele existir) e o cancelar por remoção da planta (decisão da STC-1136: fechar a aba no meio deixa a planta sem salas conferidas, como a planta em imagem, e quem gere a remove).
- **Depende da STC-1140 para ir ao ar (feita):** a sala confirmada fica marcada pelo nome (`rotulo`) e sem a área; até a STC-1140, a planta da unidade não desenha a sala marcada pelo nome. As duas chegam ao usuário juntas.
- **Testes:** `ConferenciaDasSalas.test.tsx` (14) e `ModalEnviarPlanta.test.tsx` (14): sugestões e escolhas de partida, ignorar, a mesma sala em dois nomes, unidade sem salas com o tipo para todas, sala nova sem nome, destaque com zoom e o foco saindo da lista, sala sugerida antes da lista chegar, prévia pelo PNG, cancelar; PDF conferido e salvo, salvar sem escolher nada, cancelar remove a planta, Esc não fecha, imagem e falha na leitura vão para a marcação à mão, recusa com o padrão. `VisaoPlanta.test.tsx`: o envio de imagem passa pela etapa da marcação à mão.

### Como ficou na STC-1124

Ajustes depois de usar a planta com Niterói (18/11), na issue mãe STC-1122; o backend da planta em vetor é a STC-1123.

- **Página rolando junto (bug da STC-1111):** o aviso ao leitor de tela da `ListaReordenavel` é `sr-only` (posição absoluta) e não tinha bloco posicionado em volta dentro da área de rolagem: ficava preso à janela, no ponto em que a lista termina. Com a Recepção de Niterói (9 equipamentos) aberta, a página tinha 1021 px numa tela de 923 e descia junto. A lista e o aviso ficam num `div.relative`; medido no navegador: 923 de 923.
- **Sala em destaque:** fora da edição, a sala sob o mouse ganha o preenchimento mais forte da cor dela (`COR_DA_SITUACAO[].destaque`) e borda de 3 px, o rótulo ganha fundo branco e contorno, e um balão junto do ponteiro mostra o nome, a situação e "Clique para ver os detalhes" (perto da borda direita ou de baixo, abre para o outro lado). No foco do teclado, o mesmo destaque, com o balão sob o rótulo e "Enter para ver os detalhes". O toque não destaca: abre a sala direto. O balão é só visual (o polígono já tem o `aria-label`).
- **Expandir:** botão "Expandir" ao lado do zoom (nome acessível "Expandir a planta", porque o menu lateral já tem "Expandir Legalização"). A própria tela da planta passa a cobrir a janela (`fixed inset-0`), com o mesmo andar, zoom, edição e painel da sala; a planta mede o espaço novo e se ajusta, centralizada na altura (no celular, a planta deitada não fica colada no topo; com zoom, as margens automáticas viram zero e nada fica fora do alcance). Recolhe pelo botão e pelo Esc, que não recolhe quando há outra coisa aberta por cima (painel da sala, modais, marcação em curso).
- **Planta em vetor:** `PlantaUnidade.svg` (opcional, STC-1123). Com ele, um `<img>` do SVG fica por cima da imagem, no mesmo tamanho; se não carregar, fica a imagem, sem aviso. Como imagem, o SVG não executa nada.
- **Aviso de planta pequena:** `PlantaUnidade.aviso` no retorno do envio (STC-1123) vira um aviso de 10 s.
- **Análise de falhas (antes do push):**
  - **Foco escapando da planta expandida:** 12 Shift+Tab levavam ao menu lateral, escondido atrás. Expandida, a tela é `role="dialog"` com `aria-modal` e o Tab circula dentro dela; com o painel da sala ou um modal por cima, o foco fica com ele.
  - **Vetor escondendo a planta enquanto carrega:** o `<img>` do SVG (com fundo branco) fica invisível até o `load`.
  - **Balão trocando no clique:** o clique dá foco ao polígono e o balão pulava para o do teclado; com o mouse já sobre a sala, o foco mantém o balão do ponteiro.
  - **Remover a última planta expandida:** a próxima abria expandida; agora recolhe.
  - **Balão cortado em janela estreita:** o lado em que ele abre (`ladoDoBalao`) passou a ser decidido pelo espaço em px até a borda, não por 70% da largura.
- **Code review (PR #180):** no celular, tocar na sala também dá foco a ela (o `mousedown` de compatibilidade vem depois do `pointerup`), e o foco ligava o balão do teclado por um instante. O polígono guarda o tipo do último ponteiro pressionado (limpo no clique e no cancelamento); foco depois de toque ou caneta não liga o balão.
- **Testes:** `ListaReordenavel.test.tsx` (aviso preso à lista) e 14 em `VisaoPlanta.test.tsx` (destaque pelo mouse e pelo teclado, sem destaque no toque e na edição, expandir e Esc com o painel aberto, recolher pelo botão, Tab preso na expandida, balão no clique, foco do toque sem balão, vetor só depois de carregado e falha dele, remover a última planta expandida, lado do balão, aviso no envio). Conferido no navegador em 1920 × 923 e 390 × 844.

### Como ficou na STC-1039

- **`CampoFotografia`**, o mesmo no início da sala, na não conformidade e na conclusão (estes dois entram no P5): "Tirar foto" abre a câmera (`capture`) e "Escolher da galeria" abre os arquivos; com "Fotos só pela câmera", a galeria some (é o que a web permite: o site não impede de todo a escolha de outro arquivo). Até 5 fotos por registro (SRS §3.1), com miniatura, "Tirar a foto N" e o contador "2 de 5"; o que passa do limite ou não é imagem fica de fora, com aviso. Quem usa decide quando enviar.
- **Redução no celular** (`lib/reduzirFoto.ts`, SRS §6.1): a imagem é aberta já na orientação certa, redesenhada com no máximo 1600 px no lado maior e salva em JPEG, baixando a qualidade (e, se preciso, o tamanho) até 1 MB. Sem biblioteca nova. Navegador que não abre a imagem fica com o arquivo original; o servidor confere tipo e tamanho.
- **Foto de início:** uma foto só (SRS §3.1: "uma fotografia da sala"), pelo campo, enviada assim que escolhida; respeita o "só câmera" que valia no início da inspeção (`controles`). Envio recusado avisa e deixa tirar de novo. A foto enviada aparece na Inspeção da Sala ("Ver a foto de início"), abrindo inteira, como pede a SRS para quem gere.
- **Aba Controles da ronda** (Parâmetros de Manutenção, só o Admin da rede): duração suspeita com o tempo mínimo em minutos (a API guarda segundos), foto obrigatória no início, fotos só pela câmera, foto obrigatória e validação na conclusão, horizonte das rondas em dias. Na largura toda, como os Parâmetros da Gestão RH: no computador, os controles da ronda à esquerda e a conclusão e o horizonte à direita. Mesmo comportamento da Régua de férias: salva só o que mudou, Cancelar volta, limites conferidos antes de enviar, recusa do servidor no campo. No celular, a barra das três abas rola sozinha, sem levar a página.
- **Code review do bot:** ao abrir a aba Controles da ronda, "Parâmetros de Manutenção não encontrados." piscava entre os dados chegarem e o formulário montar (agora é carregamento; o erro só aparece com a busca falhando); a duração suspeita que o servidor não manda (para quem não gere unidade) não vai mais no envio, e a linha dela some da aba. Segunda rodada: a falha ao preparar a foto (celular sem memória em `drawImage`/`toBlob`) escapava sem aviso e a foto sumia; agora a redução trata qualquer falha, o campo avisa "Não foi possível preparar a foto. Tente de novo.", a foto não reduzida fora de JPG e PNG (HEIC) é recusada já no aparelho com o motivo, e a JPG ou PNG grande que não reduziu segue com o aviso de que o envio pode demorar. Terceira rodada: ligar e desligar a duração suspeita mexendo no tempo no meio deixava o Salvar ativo e mostrava "salvos" com um envio vazio; agora "mudou" é calculado pelo que de fato iria no envio.
- **Consulta da Inspeção da Sala** (ampliado em 18/11, revisão da tela): o cabeçalho diz quem faz a inspeção e há quanto tempo ela está em andamento ("por Profissional Manutenção · em inspeção há 1 h 03 min", atualizado a cada minuto, sem destaque de "parada" até a Nathalya definir o limite); quem consulta uma sala em andamento vê "0 de 5 itens respondidos" e "Consulta: a inspeção é respondida pelo responsável, no celular."; a foto de início ganhou contexto ("Como a sala estava ao começar"). A lista compacta e o resumo das não conformidades ficaram para a STC-1119, depois do P5.
- **Análise de falhas:** as prévias do campo de fotos sumiam quando ele abria já com fotos e montava duas vezes (StrictMode, e reabrir um registro no P5); agora o endereço de cada prévia é criado e liberado no mesmo efeito. Com a duração suspeita desligada, um tempo mínimo inválido (campo desativado) travava o Salvar; agora não é conferido nem enviado. Tempo que não dá minutos exatos (100 s) aparecia como dízima; agora com duas casas (1,67), que volta a 100 s. A validar no P8: foto de câmera muito grande (48 MP ou mais) num Android simples e a orientação da foto em iPhone antigo.
- **Conferido no navegador** (Pixel 7, 4G simulado): uma imagem de ruído de 11 MB e 4032 × 3024 (pior caso, quase não comprime) chegou ao servidor com 1600 × 1200 e 991 KB; da escolha até liberar os itens, 4,1 s. Validação em Android e iPhone com QR Code impresso fica para a homologação (P8).
- **Testes:** `lib/reduzirFoto.test.ts` (tamanho e lado, qualidade e tamanho até caber, imagem pequena, navegador que não abre), `CampoFotografia.test.tsx` (até 5 com aviso, tirar da lista, só imagens, só câmera), `inspecao/PaginaInspecao.test.tsx` (foto de início pelo campo, só câmera e envio recusado, foto na inspeção), `admin/gestao-manutencao/ParametrosManutencaoAdmin.test.tsx` (aba: só o que mudou, Cancelar, limites, tempo desativado, recusa do servidor, tempo inválido com a duração desligada, tempo com duas casas); `CampoFotografia.test.tsx` também cobre a prévia aberta já com fotos em StrictMode.

### Como ficou na STC-1118

Decidido em 17/11/2026: cada equipamento conferido um a um continua sendo uma linha (uma unidade física, com a sua identificação); itens iguais conferidos juntos (ex.: Cadeiras) continuam como um equipamento só. Para o cadastro da implantação não ser clique a clique, o "Incluir equipamento ou estrutura" da sala pede a quantidade.

- **"Quantos?"** (`MenuIncluirEquipamento` com `comQuantidade`): escolhido o tipo, aparece a linha "Ar-condicionado · Quantos? [1] Incluir · Cancelar", com o foco no número já selecionado; Enter inclui, Esc cancela; fora de 1 a 20, "De 1 a 20 por vez." e o Incluir desativado. Sem `<form>` próprio, porque o menu fica também dentro do formulário da Nova sala (o Enter não envia a sala).
- **Nova sala:** a quantidade vira uma linha por unidade, cada uma com a Identificação (opcional).
- **Sala já criada:** com 1, a inclusão de sempre; com mais, um pedido só (`criarEquipamentos`, STC-1117), aviso "3 Ar-condicionado incluídos." e o resumo da sala atualizado.
- **Tipo de sala** (Parâmetros): sem "Quantos?"; escolher já inclui, como antes, porque o tipo de sala lista cada tipo uma vez.
- **Desativados escondidos** (pedido de 17/11): a sala mostra só os equipamentos ativos, e a categoria conta só eles; embaixo, "1 desativado · mostrar" abre os desativados (com o Reativar) e "Ocultar os desativados" fecha.
- **Iguais numerados** (`nomesDosEquipamentos`, pedido de 17/11): mais de um do mesmo tipo sem identificação aparece numerado na ordem da sala ("Ar-condicionado 1", "Ar-condicionado 2"), na aba Salas e na Inspeção da Sala, para os dois falarem do mesmo aparelho; só na tela, sem mudar o cadastro. Quem gere vê o aviso "2 Ar-condicionado sem identificação: preencha o patrimônio em Editar identificação…", porque a numeração muda se a ordem mudar e o patrimônio não.
- **Code review do bot:** corrigidos o texto do aviso de inclusão (igual ao da issue), o aviso "De 1 a 20 por vez." anunciado ao leitor de tela (`role="alert"`) e o Esc do "Quantos?" sem chegar a um modal em volta. Sem ação: a numeração dos iguais é a mesma nas duas telas, porque o backend devolve os equipamentos da inspeção na ordem da sala (`itens_da_sala`, por `ordem` e `id`), a mesma do `naOrdemDoRoteiro`; numa inspeção antiga, um equipamento incluído ou desativado depois muda a numeração da sala, e é por isso que o aviso pede o patrimônio.
- **Equipamento sem resposta na última inspeção** (achado no teste desta issue): um equipamento incluído depois de uma inspeção aparecia "Conforme" na aba Salas, porque "nenhum item Não conforme" era lido como Conforme. `situacaoNaInspecao` agora dá "Não inspecionado" ao equipamento sem nenhuma resposta; o backend (STC-1117) também passou a mostrar na inspeção encerrada só o que foi conferido nela.
- **Análise de falhas:** com a inclusão recusada, o "Quantos?" fechava e o tipo e o número se perdiam (agora continua aberto); escolher de novo o mesmo tipo com a linha aberta deixava o foco solto (agora volta ao campo); duas salas abertas repetiam o id do aviso de limite (agora `useId`). Conferido: o menu com "Quantos?" não fica dentro de modal (o Esc só fecha a linha), duplo Enter não inclui duas vezes, o limite de 20 é o mesmo do backend.
- **Testes:** `unidades/AbaSalasEquipamentos.test.tsx` (inclusão de várias na sala já criada com foco e resumo, quantidade fora do limite e Esc, Nova sala com uma linha por unidade sem enviar a sala, inclusão de um com o "Quantos?", inclusão recusada com o "Quantos?" aberto, foco ao escolher o mesmo tipo, desativados escondidos, iguais numerados e aviso só para quem gere), `inspecao/PaginaInspecao.test.tsx` (iguais numerados), `lib/gestaoManutencao.test.ts` (nomes, aviso e situação na última inspeção), `admin/gestao-manutencao/ParametrosManutencaoAdmin.test.tsx` (tipo de sala sem "Quantos?").

### Como ficou na STC-1038

- **Página da sala pelo QR Code:** mostra só a ação possível (iniciar, voltar à inspeção em andamento, finalizar, começar ronda não programada) ou, sem ação, o motivo (sem ronda de hoje, sala já feita, sala desativada) com os atalhos em botão. Estreita e centrada também no computador. Sem sessão, o login volta à sala (`callbackUrl`).
- **Inspeção da Sala** (`/inspecoes/{id}`): cada toque salva na hora; sem conexão, a resposta fica guardada no aparelho (`atlas.manutencao.respostas.{id}`) e é reenviada a cada 5 s e quando a conexão volta; recusa do servidor sai da fila com o motivo. Finalizar pelo QR Code envia antes o que estiver guardado no aparelho. Rodapé fixo com o que falta. No computador, alinhada à esquerda e com os equipamentos em duas colunas.
- **Foto de início:** uma foto pela câmera, que libera os itens; a STC-1039 troca pelo componente completo.
- **Tela Ronda** (`/rondas/{id}`): roteiro com a situação de cada sala, atualizado a cada 20 s; "Encerrar ronda" vira o botão principal com todas as salas feitas; "Liberar sem QR Code" no menu "⋯" da sala pendente, para quem gere; a sala liberada é iniciada pelo responsável na própria tela e finalizada na inspeção. No computador, salas em colunas (Nº, Sala, Horário, Duração, Situação).
- **Links:** a linha da tabela de Rondas e o cartão do profissional abrem a tela Ronda; a aba Salas e equipamentos mostra o resumo da última inspeção, com o selo por equipamento.
- **Alerta da Legalização** não abre na página da sala nem na Inspeção da Sala.
- **Anotado em outras issues:** marca de duração suspeita na lista de Rondas (STC-1048); chamadas repetidas da sessão e das notificações (STC-1114).
- **Análise de falhas:** resposta trocada sem conexão se perdia ao finalizar pelo QR Code; "Faltam 0 itens." com troca a caminho; toque duplo nos botões de iniciar; esqueleto da tela Ronda fora do alinhamento. Conferidos: retorno ao login pelo `callbackUrl`, busca do SWR ao voltar da câmera não desfaz a resposta gravada, permissões da tela Ronda.
- **Testes:** `hooks/useRespostasDaInspecao.test.tsx`, `inspecao/PaginaDaSala.test.tsx`, `inspecao/PaginaInspecao.test.tsx`, `rondas/PaginaRonda.test.tsx`, `rondas/PainelRondas.test.tsx` (links), `unidades/AbaSalasEquipamentos.test.tsx` (última inspeção), `legalizacao/AlertaPersistenteModal.test.tsx` (rotas sem alerta).

## Pacote P5 — Ocorrências (STC-1043) · 25/11

- Lista com filtros simultâneos (unidade, sala, categoria, status, classificação, responsável, período) e ordenação; "Nova ocorrência".
- Modal Nova Ocorrência: a partir do item não conforme (preenchido) ou avulsa; "Vincular à ocorrência aberta" ou "Nova ocorrência"; "Já corrigi" na correção imediata.
- Detalhe da Ocorrência: dados, fotos, tratativa, status, dados do terceiro, histórico, conclusão e validação; abre também pelo card espelho no Kanban (`origem_url`).
- Modal Cancelar ocorrência (justificativa obrigatória), para quem gere.

### Como ficou na STC-1134

- **Card da Manutenção no Gestor de Demandas:** o clique no Kanban abre o detalhe da demanda (e não a tela da ronda, como nos cards da Legalização e da Gestão RH), para o coordenador ver a lista de não conformidades. O link "Abrir na origem" no cabeçalho leva à ronda.
- **Prazo:** "Alterar prazo" no campo Prazo, para quem pode editar a demanda (Admin, quem criou e os responsáveis). Salvar envia só a data prevista, a exceção `origem_aceita_prazo` do backend (STC-1042).
- **Card travado:** sem Editar, Mudar status, responsáveis e arraste no Kanban; comentários e anexos seguem as exceções do card. Vale para qualquer card travado por outro módulo.
- **Descrição** com as quebras de linha, uma não conformidade por linha.

### Como ficou na STC-1043

- **Menu:** o item Inspeções reúne Rondas e Ocorrências em abas no topo da tela, como os Tipos de Gestão no Gestor de Demandas; cada aba mantém a própria rota (`/modulos/gestao-manutencao` e `/ocorrencias`). Quem gere tem Inspeções, Unidades e Parâmetros. O profissional tem só Inspeções, sem abas: vê as próprias rondas e registra o problema dentro da sala.
- **Lista:** filtros juntos (período, unidade, sala, categoria, status com "Em aberto", classificação, responsável), ordenação em todas as colunas. Abre em "Em aberto" (`?status=todos` mostra as encerradas também). Sem período, o backend devolve as abertas e as encerradas dos últimos 90 dias. A lista vazia sem filtro diz que não há ocorrência, sem mandar mudar os filtros. `?unidade=`, `?status=abertas` e `?ocorrencia=` vêm pela URL (atalho de Unidades e link do card no Gestor de Demandas).
- **Não conforme na inspeção:** a resposta grava como antes (inclusive sem conexão) e abre a Nova ocorrência com o item preenchido. Com problema aberto no mesmo equipamento, pergunta se é o mesmo (sem resposta marcada) e, se for, vincula a constatação a ele. O item Não conforme que ainda não abriu ocorrência (modal fechado, sem conexão) mostra "Registrar o problema", que reabre o registro.
- **Nova ocorrência fora de rota** pela tela Ocorrências (unidade, sala e equipamento opcionais) e pela Inspeção da Sala em consulta, já com a unidade e a sala.
- **Detalhe:** abas Dados e Histórico; Tratativa (status, classificação, responsável, prazo e terceiro, só o que mudou), Concluir, Validar (aprovar ou devolver com justificativa) e Cancelar, cada um só quando o backend libera.
- **Dois prazos, de propósito:** o card no Gestor de Demandas tem o prazo de 5 dias úteis para a coordenação tratar (adiável, STC-1134); a ocorrência tem a "Previsão de conclusão" do conserto, definida na tratativa. O card da ronda junta várias ocorrências, cada uma com a sua previsão, então os dois não se sincronizam. A confirmar na semanal de 25/11.
- **Fica para depois:** a prioridade (o backend não lista as prioridades; no detalhe, o campo só aparece quando definido), a contagem de ocorrências na lista de rondas e o selo no equipamento (dependem de contagem no backend), o link do card da ronda apontar para Ocorrências da ronda (filtro por ronda no backend) e o texto do backend que manda o profissional "tratar em Ocorrências", tela que ele não tem.


### Como ficou na STC-1119

- **Consulta da Inspeção da Sala compacta:** uma linha por item, com o resultado à direita, numa coluna só (sem o vão da grade de duas colunas). O nome do equipamento fica à esquerda no computador e acima dos itens no celular; "Sem resposta" vira um traço discreto. A execução (o técnico respondendo) não muda.
- **Resumo no topo** da inspeção finalizada ou interrompida: "N itens · N conformes · N não conformes · N não se aplica · N sem resposta" (as duas últimas só quando houver; a soma fecha com o total). Cada Não conforme leva ao item (que fica destacado) e, quando a ocorrência aberta nasceu dele, a "Ver ocorrência".
- **Ocorrência aberta no equipamento** (desta ronda ou de antes) aparece sob o nome dele, com link para a ocorrência.

### Como ficou na STC-1152 (técnico registra um problema)

Pedido da semanal de 11/11: a corretiva "muito fácil e didática", para o técnico registrar sozinho, e a pergunta "corretiva ou preventiva" ao ler o QR Code.

- **Página da sala (QR Code):** fora da inspeção em andamento, a página pergunta "O que você vai fazer nesta sala?". Num dia de ronda, "Iniciar inspeção da sala" vem primeiro e "Registrar um problema" em segundo, com o aviso de que registrar não inicia a sala. Sem ronda hoje, "Registrar um problema" vem primeiro e "Fazer a inspeção da sala" (que começa a ronda não programada) em segundo. Na consulta (sala já feita hoje, ou quem não tem ronda), "Registrar um problema" fica acima de "Ver a última inspeção". Sala desativada e quem não vê a unidade não têm o botão.
- **Registrar um problema** abre o formulário de nova ocorrência fora de rota com a unidade e a sala preenchidas (descrição, como resolver, fotos e "Já corrigi"). Quem lê o QR atua na unidade (a leitura de quem não vê é "sem permissão"), que é quem o backend deixa registrar fora de rota: sem mudança no backend.
- **Tela inicial do técnico:** "Registrar um problema" acima das rondas, para o que não tem QR Code (corredor, área externa), nas unidades dele, com a sala opcional.
- Na tela, nada de "corretiva", "preventiva" ou "avulsa": "Registrar um problema" e "Fazer a inspeção da sala".
- **Análise de falhas:** a página da sala busca as salas da unidade: sem ronda hoje, a leitura do QR não diz se a sala está ativa, e a lista diz (sala desativada fica sem o botão e com o aviso certo, em vez de o registro falhar com "Sala desativada"). Com a lista já carregada e o nome da sala mandado junto, o formulário abre com a sala preenchida na hora (antes, o campo ficava vazio por um ou dois segundos).
- **Code review:** enquanto a lista de salas não responde, a página não sabe se a sala está ativa. Antes, nesse intervalo, a sala desativada sem ronda mostrava "Você não tem ronda de hoje" e o "Registrar um problema", que levava à recusa "Sala desativada". Agora a página mostra um esqueleto no lugar da mensagem e do botão até a lista chegar. Se a lista falhar, a sala é tratada como ativa e o servidor recusa a desativada.
- **Code review, segunda rodada:**
  - **Unidades na tela inicial:** enquanto a lista de unidades carrega, o espaço do "Registrar um problema"; se ela falhar, o motivo e "Tentar novamente", em vez de o botão sumir sem explicação.
  - **Botão que pula:** na página da sala, enquanto a lista de salas carrega, o lugar do "Registrar um problema" fica reservado, para "Fazer a inspeção da sala" não descer debaixo do dedo quando ele chega.
  - **Sem ação:** `consultar` não chega a quem só vê a unidade (`atua_na_unidade` é `ve_unidade`, e a lista de unidades é a das visíveis, as mesmas em que a pessoa atua); `consultar` com ronda e sem inspeção da sala só acontece com a sala desativada (`resolver_qr`: `ronda_do_dia` só traz ronda em curso, e a sala ativa nesse caso dá `iniciar`); o item provisório da sala no formulário continua para a tela inicial e para a lista de salas que falha.
  - **Conferido em 390 px** (Playwright, técnico de teste): tela inicial e página da sala sem ronda, sem rolagem lateral.
- **Code review, terceira rodada:** a pergunta "O que você vai fazer nesta sala?" dá nome ao grupo dos dois botões (`role="group"` e `aria-labelledby`, como no `CampoFotografia`), para quem navega só pelos botões no leitor de tela.

### Como ficou na STC-1147

Pontos que a tela de Ocorrências deixou para depois, com o backend da STC-1146.

- **Prioridade:** na Tratativa, quem gere a unidade (`pode_definir_prioridade`) escolhe numa lista (`ocorrencias/prioridades/`, `usePrioridades`), com "Sem prioridade" para tirar. A lista só é buscada para quem pode escolher; a prioridade atual desativada no catálogo continua na lista. No Detalhe, o campo aparece sempre ("—" sem prioridade).
- **Ocorrências na ronda:** coluna "Ocorrências" na lista de rondas, ordenável: "N abertas" (e "N a validar", as que esperam validação) levando a Ocorrências filtradas pela ronda (`rotaDasOcorrenciasDaRonda`, o mesmo link do card no Gestor de Demandas). Sem ocorrência, "—".
- **Filtro por ronda em Ocorrências:** `?ronda=` busca as da ronda na API (`listarOcorrencias({ ronda })`, na chave do SWR), em todos os status por padrão (o card lista todas). O período dá lugar a um chip "Ronda de DD/MM/AAAA em Unidade" que tira o filtro; com a ronda, escolher "Em aberto" fica na URL. "Limpar filtros" tira a ronda também.
- **Selo no equipamento:** "N ocorrências abertas" na lista de equipamentos da sala, levando a Ocorrências filtradas pelo equipamento.
- **Contagens atualizadas:** registrar, atualizar, concluir, validar ou cancelar uma ocorrência atualiza também as listas de rondas, a ronda e os equipamentos (as contagens), além das ocorrências.
- **Foto obrigatória:** com `foto_conclusao_obrigatoria`, o "Já corrigi" da nova ocorrência e a Conclusão no Detalhe mostram "(obrigatória)" e um aviso, e o envio espera a foto, em vez de o técnico descobrir pela recusa. Na Conclusão, a foto do serviço já enviada conta.
- **Conferido no localhost** (gestor no computador, técnico em 390 px): coluna "1 aberta" na ronda de 24/11, chip da ronda com a concluída na lista, prioridade na Tratativa, selo "2 ocorrências abertas" no ar-condicionado e, no celular, o aviso da foto com "Registrar" desabilitado.
- **Análise de falhas:**
  - **Prioridades buscadas a cada ação:** a lista ficava sob a chave das ocorrências e era buscada de novo a cada ação; passou para a chave própria (`CHAVE_PRIORIDADES`).
  - **Chave escrita à mão:** as chaves das listas que contam ocorrências (rondas, ronda, equipamentos) e a das prioridades ficam em `hooks/chavesManutencao.ts`, importado pelos dois hooks (`useGestaoManutencao` já importa `useOcorrenciasManutencao`, e o caminho contrário faria um ciclo). Renomear uma não deixa as contagens paradas sem aviso.
  - **Chip enquanto a ronda carrega:** "Ronda escolhida", em vez de "Ronda de escolhida".
  - **Sem ação:** as regras da foto batem com o backend (Já corrigi exige a foto com o parâmetro; a Conclusão aceita a foto do serviço já enviada, não a de abertura); com os parâmetros ainda carregando, o envio sem foto é recusado pelo backend com "Envie a foto de conclusão."; os cartões de resumo seguem o período, não a ronda; o técnico que abre o link do card cai na lista da ronda, só com as unidades dele.
- **Code review (PR #191):**
  - **Cartões com a ronda:** com `?ronda=`, a lista é só da ronda, e os cartões (e a Recorrência) contavam o período. Ficam escondidos enquanto o filtro da ronda está ligado.
  - **Parâmetros carregando:** o "Já corrigi" e a Conclusão esperam os parâmetros; se a leitura falhar, seguem sem a trava e o servidor recusa o envio sem foto.
  - **Falha das prioridades:** aparece na Tratativa ("Não foi possível carregar as prioridades"), em vez de só "Sem prioridade".
  - O comentário de `AcoesDaRonda` voltou para cima dela.
  - **Sem ação:** o select da prioridade guarda o valor da abertura da Tratativa, como Status, Classificação e Responsável; o formulário fecha ao salvar, e a ocorrência mudada por outra pessoa com ele aberto é o mesmo caso dos outros campos.
- **Code review, segunda rodada:**
  - **Botão travado sem explicação:** enquanto os parâmetros carregam, o "Já corrigi" e a Conclusão dizem "Carregando as regras da foto…".
  - **Aviso anunciado:** o aviso da foto é uma região `role="status"` sempre montada (só some da tela, com `sr-only`, quando está vazia), para o leitor de tela anunciar a mudança.
  - **Sem ação:** a linha da STC-1048 na tabela de status está certa (PR #188, com as STC-1046 e STC-1148 do backend mergeadas nos PRs #197 e #198); a conferência em 390 px está registrada acima, nesta seção.
- **Testes:** `DetalheOcorrencia.test.tsx` (prioridade: escolher, tirar, desativada na lista, sem permissão sem busca; foto obrigatória na conclusão, com e sem foto já enviada), `ModalNovaOcorrencia.test.tsx` (aviso da foto no Já corrigi, ligado e desligado), `PainelOcorrencias.test.tsx` (ronda na busca e no chip, todos os status, tirar a ronda, Em aberto com a ronda), `PainelRondas.test.tsx` (coluna com link e "a validar", ordenação) e `AbaSalasEquipamentos.test.tsx` (selo com link) e `useOcorrenciasManutencao.test.tsx` (ação atualiza as contagens, não as prioridades). Gestão de Manutenção, hooks, lib, Kanban e Demanda: 1017 passando antes da análise; depois dela, Gestão de Manutenção, hooks e lib: 907. ESLint e tsc sem erros.

### Como ficou na STC-1159

Decidido em 26/11 (STC-1157): o card da Manutenção no Gestor de Demandas abre a tela de origem, como os da Legalização e do Gestão RH, e o prazo do card é alterado lá. Backend na STC-1158.

- **Clique no card:** `selecionarDemanda` (`KanbanBoard.tsx`) leva todo card com `origem_url` à origem; saiu a exceção da STC-1134 para o card que aceita mudar o prazo. O da ronda abre Ocorrências filtradas pela ronda; o da corretiva, o Detalhe da Ocorrência.
- **Prazo do card da ronda:** ao lado do chip da ronda em Ocorrências, "Prazo do card: DD/MM/AAAA", com "Alterar prazo" quando `card.pode_alterar_prazo` (quem gere a manutenção da unidade). Ao salvar, a ronda é buscada de novo.
- **Prazo do card no Detalhe da Ocorrência:** na Tratativa, "Prazo do card da ronda" (ocorrência da ronda) ou "Prazo do card" (corretiva), com "Alterar prazo" para quem pode; ao salvar, a ocorrência é buscada de novo. Sem card ("Já corrigi"), sem o campo.
- **`AlterarPrazoSection`** passou a receber `demandaId`, `prazo` e `onAlterado`, para servir ao detalhe do card e à tela de origem.
- **Conferido no localhost** (Admin Operações): o card "Não conformidades da ronda de 24/11/2026" no Kanban abriu `/ocorrencias?ronda=88`; o prazo foi alterado ali (01/12 para 04/12, "Prazo alterado.") e voltado depois; o Detalhe da corretiva mostra "Prazo do card 27/11/2026" com "Alterar prazo".
- **Testes:** `KanbanBoard.test.tsx` (card da Manutenção leva à origem, sem o detalhe), `AlterarPrazoSection.test.tsx` (aviso à tela de origem), `DetalheOcorrencia.test.tsx` (prazo do card da ronda e da corretiva, com e sem permissão, sem card) e `PainelOcorrencias.test.tsx` (prazo ao lado do chip, com e sem permissão). Gestão de Manutenção, Kanban, Demanda, hooks e lib: 1029 passando. ESLint e tsc sem erros.

### Como ficou na STC-1155 (ajustes da semanal de 25/11)

- **Finalizar sem QR Code:** com tudo respondido, a Inspeção da Sala mostra "Finalizar inspeção da sala" em toda sala, não só na liberada sem QR Code (o backend deixou de pedir o código na STC-1154; ele segue obrigatório para iniciar). A leitura do QR com tudo respondido continua finalizando, pela página da sala.
- **Salas que faltam:** depois de finalizar, pelo botão ou pela leitura, `SalaFinalizada` mostra "Falta 1 sala" / "Faltam N salas nesta ronda", em vermelho, com a próxima pendente do roteiro marcada como "Próxima". Se ela foi liberada sem QR Code, o botão "Iniciar {sala}" já começa a inspeção; senão, "Vá até {sala} e leia o QR Code da porta". Com todas feitas, avisa e "Ver a ronda" vira o botão principal (lá fica o Encerrar). A sala que acabou de fechar sai da conta mesmo com a ronda em cache. Na sessão do prestador, sem o "Ver a ronda".
- **Rondas realizadas:** na tela inicial do profissional, abaixo de Hoje e Próximos dias, as rondas dele dos últimos 30 dias (dias anteriores a hoje, Realizada, Realizada parcialmente ou ainda Em andamento à espera do fechamento do dia), da mais recente para a mais antiga. Cada cartão traz a data e, com pendência, um círculo vermelho com a quantidade e "N não conformidades para resolver" (as abertas menos as que esperam validação); sem pendência, "N esperando a validação" ou "Nada pendente".
- **Não conformidades na tela da ronda:** depois de a ronda começar, a seção "Não conformidades" lista as ocorrências dela (`?ronda=`), as pendentes primeiro, em vermelho, cada uma com "Concluir" (o mesmo `FormConclusao` do Detalhe da Ocorrência: serviço feito e foto, com a validação de quem gere quando ligada). Esperando validação e concluídas aparecem sem a ação. Quem gere tem o atalho "Abrir em Ocorrências". O card da ronda no Gestor de Demandas se atualiza pelo backend.
- **Conferido no localhost (iPhone 13, técnico de teste):** finalizar a Recepção sem ler o QR de novo, ver as duas salas que faltam com a próxima marcada, abrir a ronda de 24/11 pelas Rondas realizadas e concluir a não conformidade dela; o cartão passou a "Nada pendente".

### Como ficou na STC-1161 (ocorrências agrupadas por ronda)

- **"Por ronda" é a visão padrão da tela de Ocorrências** (pedido da Nathalya na semanal de 25/11), com os campos `ronda` e `prazo_do_card` da STC-1160. A alternância "Por ronda" / "Por ocorrência" fica ao lado do "Nova ocorrência" e vai para a URL (`?visao=`). O atalho do equipamento (`?equipamento=`, Recorrência) abre "Por ocorrência", que é a lista de antes.
- **`VisaoPorRonda`**: uma linha por ronda (data, unidade, "Ronda de {quem fez}", "N não conformidades", situação e prazo do card) e uma por ocorrência fora da ronda ("Fora da ronda · {descrição}", com o status e o prazo do card próprio). A situação da ronda vem das contagens da ronda inteira: "N em aberto" em vermelho (abertas menos as que esperam validação), "N falta validar" em violeta, ou "Tudo resolvido".
  - A linha da ronda abre e fecha (`aria-expanded`); dentro, as ocorrências dela que passaram nos filtros, com "Mostrando N de M pelos filtros." quando o filtro esconde parte. O clique abre o Detalhe, como antes; a ocorrência fora da ronda abre o Detalhe direto.
  - O link do card no Gestor de Demandas (`?ronda=`) abre com a ronda já aberta.
  - Ordenável por data, unidade, situação (quantas em aberto) e prazo; sem ordenação, a mais recente primeiro. Rodapé com "N rondas · N fora da ronda".
  - Prazo do card vencido, com algo ainda em aberto, em vermelho (e "vencido" para o leitor de tela).
  - As canceladas não entram no total da ronda (vem assim do backend): com o filtro que as mostra, o resumo acrescenta "· N cancelada(s)" e o "Mostrando N de M" compara só as não canceladas.
  - No celular, em cartões que abrem as ocorrências da ronda, sem rolagem lateral.
- Agrupamento e contagens em funções puras (`agruparPorRonda`, `pendenciasDaRonda`, `ordenarGrupos` em `lib/ocorrenciasManutencao.ts`).
- **Testes:** `ocorrenciasManutencao.test.ts` (agrupamento, contagens e ordenação) e "Por ronda (STC-1161)" em `PainelOcorrencias.test.tsx` (7). Os testes da lista por ocorrência abrem com `visao=ocorrencia`.
- **Conferido no localhost** como coordenador, no computador e no celular (iPhone 13), com a ronda de 24/11 de Niterói e uma ocorrência fora da ronda.

### Como ficou na STC-1113 (Nova sala e Editar sala em janela)

- **"Nova sala" e "Editar sala" abrem numa janela** (`ModalSala`, em `unidades/FormSala.tsx`), como "Nova ronda": a lista de salas continua atrás. A janela tem o título e uma linha de contexto em cima, a lista de equipamentos sugeridos rolando no meio e Cancelar e Cadastrar/Salvar fixos embaixo. O formulário recomeça a cada abertura, e o título não troca durante a animação de fechar. Salvando, a janela não fecha por nenhum caminho (sem o X, Esc e toque fora ignorados): fechar e cadastrar de novo com o primeiro pedido a caminho criaria a sala duas vezes (o nome não é único na unidade).
- **Nome e Tipo de sala lado a lado** no computador, com a mesma altura; um embaixo do outro no celular. Embaixo do Tipo, a ajuda: na sala nova, "os equipamentos padrão do tipo entram sugeridos e podem ser ajustados antes de cadastrar"; na edição, que trocar o tipo não muda os equipamentos.
- **Atalho "Marcar na planta":** com planta na unidade, o aviso "Sala cadastrada" oferece o botão (10 s na tela). Ele leva à aba Planta, já no Editar planta marcando a sala nova (`PaginaUnidade` guarda a sala e passa `salaParaMarcar` à `VisaoPlanta`). Sem planta, o aviso fica só com o texto; quem só vê a unidade não entra em edição.
- **Conferido no localhost** como coordenador de Niterói: janela, cadastro, aviso e planta marcando a sala nova (a sala de teste foi desativada depois).
- **Testes:** "Nova sala e Editar sala em janela (STC-1113)" em `AbaSalasEquipamentos.test.tsx` (5) e o atalho em `VisaoPlanta.test.tsx` (2).

## Pacote P6 — Prestador (STC-1045) · 26/11

- **Parâmetros › Prestadores** (só Admin): cadastro, unidades atendidas, gerar ou redefinir senha (mostrada uma vez, para o Admin repassar ao coordenador).
- **"É da BR MED?"** na página da sala sem sessão: Sim, login Google; Não, código e senha, termo no primeiro acesso, volta à sala. Mensagem clara de bloqueio após tentativas erradas.
- **Sessão do prestador** separada da sessão NextAuth, limitada às telas da ronda, sem menu do Atlas. Mecanismo definido junto com a STC-1044.

### Como ficou na STC-1045

- **Onde fica o cadastro:** pela decisão de 26/11 (STC-1044), o coordenador cadastra o prestador e gera a senha, então a aba saiu dos Parâmetros (só Admin) e foi para o **Detalhe da Unidade**, aba **Prestadores**, que aparece para quem gere a unidade (o Admin também a vê, unidade a unidade). Lista os prestadores ativos que atendem a unidade, ordenável por nome, contato, código, senha e situação; os desativados ficam atrás de "Mostrar desativados (n)". Lista vazia oferece "Cadastrar prestador".
  - **Responsável pela ronda:** o prestador só faz a ronda sendo o responsável do Perfil de manutenção. O responsável ganha o selo "Responsável pela ronda"; se nenhum prestador ativo da lista é o responsável, um aviso acima da tabela leva ao perfil ("Abrir o perfil").
  - **Novo prestador:** nome, CNPJ e contato (os dois opcionais; o CNPJ é formatado ao digitar e recusado com dígito verificador errado); entra atendendo a unidade, e o código de acesso vem do servidor. Ao cadastrar, já abre a geração da senha.
  - **Gerar senha:** mostrada uma vez, junto com o código, com "Copiar código e senha"; só o botão "Pronto" fecha a janela (o toque fora e o Esc não a perdem). Na coluna Senha, o prestador ativo sem senha tem o botão "Gerar senha" ali mesmo; com senha, "Gerada · ainda não entrou" ou "Gerada · já entrou" (termo aceito), ou "Bloqueada" com a dica de gerar outra para liberar.
  - **Ações:** editar os dados, gerar outra senha, desativar ou reativar (reativar pede uma senha nova) e tirar desta unidade. Desativar e tirar pedem confirmação; tirar da última unidade da pessoa avisa que ele sai da lista dela. As recusas do servidor (prestador de outra coordenação, responsável pelas rondas da unidade) aparecem como aviso, com o texto dele.
- **QR Code sem login:** o middleware leva `/modulos/gestao-manutencao/sala/{codigo}` sem sessão para `/prestador/entrar?sala={codigo}`, que pergunta "Você é da BR MED?": Sim, login Google e volta à sala; Não, código de acesso e senha (em maiúsculas), o termo de uso no primeiro acesso e a sala. Com a sessão do prestador ainda valendo, a pergunta é pulada e a próxima etiqueta abre direto.
- **Telas do prestador** (`/prestador/...`, fora do grupo `(app)`): cabeçalho "Atlas · Manutenção" com o nome e Sair, sem o menu. A sala e a inspeção são as mesmas telas do técnico (`PaginaDaSala`, `PaginaInspecao`) dentro de `ModoPrestador`, que tira o que a sessão dele não abre: a ronda, as ocorrências, o "Registrar um problema" fora da ronda e a lista de salas. Sala finalizada pede o QR Code da próxima.
- **Sessão:** `/api/prestador/entrar` guarda o token do backend num cookie httpOnly que vence com ele (fim do dia); `/api/prestador/[...path]` repassa só as rotas do módulo, com `Authorization: Prestador`, e apaga os cookies num 401. O `api.ts` usa esse proxy nas telas do prestador e, num 401, volta ao login na mesma sala, sem a renovação da sessão do Google.
- **Termo de uso** (três itens, texto provisório): uso só para as rondas das unidades que atende; não passar código e senha; o que registra fica com o nome dele. Validar o texto com Operações.
- **Conferido no localhost (iPhone 13):** QR sem login, pergunta, termo no primeiro acesso, sala, inspeção, finalização pela leitura do QR e Sair; com a sessão do prestador, a lista de rondas e o Gestor de Demandas dão 403. No computador, a aba Prestadores do coordenador e a senha gerada.
- **Não conformidade do prestador:** o modal de nova ocorrência não busca os parâmetros do módulo na sessão do prestador (o backend não os abre a ele); sem o aviso antecipado da foto do serviço obrigatória, o servidor recusa o envio com a mensagem dele.
- **Testes:** `AbaPrestadores.test.tsx`, `cnpj.test.ts`, `EntradaDoPrestador.test.tsx`, os dois proxies, `auth.prestador.test.ts`, `api.test.ts` e as telas da sala e da inspeção no modo prestador.

## Pacote P7 — Indicadores (STC-1048) · 27/11

- Cartões em Rondas para quem gere (cumprimento, salas não inspecionadas, duração suspeita) e cartões de resumo em Ocorrências.
- Filtro próprio de duração suspeita; aba Recorrência por unidade, sala e equipamento, ordenada pela quantidade.

### Como ficou na STC-1048

- **Rotas do backend:** `indicadores/` (STC-1046) para os cartões e `recorrencia/` (STC-1046) para a aba; a contagem `salas_duracao_suspeita` em cada ronda da lista vem da STC-1148. As duas buscas ficam sob a chave SWR das ocorrências: as ações na ocorrência e na ronda atualizam os cartões.
- **Rondas, para quem gere alguma unidade** (`pode_gerir` em alguma unidade da lista de unidades), três cartões depois dos que já existiam:
  - **Cumprimento:** percentual das rondas programadas e manuais já encerradas no período que foram realizadas por completo, com "N de N previstas realizadas". Vem dos indicadores, com o período e a unidade da tela; não segue o filtro de responsável (a rota não tem esse filtro), e a dica diz isso.
  - **Salas não inspecionadas:** não inspecionadas e interrompidas das rondas previstas encerradas, com o percentual de inspecionadas. Mesma origem e mesmo recorte do Cumprimento.
  - **Duração suspeita:** soma das salas marcadas nas rondas da lista, contada na própria lista para bater com as linhas filtradas (responsável e ronda em andamento inclusive). Clicar filtra, como os outros cartões.
  - Com seis cartões, a grade vai a seis colunas a partir de `xl`; quem não gere fica com os três de antes.
- **Filtro "Só com duração suspeita"** (caixa ao lado dos filtros, mesmo desenho do "Incluir desligados" do Absenteísmo), ligado ao mesmo estado do cartão; entra no "Limpar filtros". O filtro é feito na tela, como os outros da lista; o `?duracao_suspeita=true` da API fica disponível.
- **Marca na linha:** "N com duração suspeita" embaixo da contagem de salas, em âmbar. A API manda a contagem nula a quem não gere a unidade, então a marca, o cartão e a caixa não aparecem para o profissional nem para o prestador (testes por perfil).
- **Ocorrências, para todos os perfis:** cartões Em aberto (hoje, de qualquer data, com o tempo médio em aberto e a divisão por status na dica), Registradas (com as fora de rota), Concluídas (das registradas no período, com o tempo médio até a conclusão, sem o Já corrigi) e Mais recorrente (o equipamento com mais ocorrências). Seguem o período e a unidade da tela; sem período, os últimos 30 dias da API. Mais recorrente abre a Recorrência no mesmo período e unidade.
- **Análise de falhas:**
  - Com uma unidade escolhida que a pessoa não gere, a API não manda os números das rondas: Cumprimento e Salas não inspecionadas saem da tela (antes ficavam em "carregando..."). Na falha da busca, os dois mostram "não foi possível carregar".
  - Seis cartões numa linha só a partir de `2xl`, com o rótulo em duas linhas, como no Absenteísmo; com quatro (gere alguma unidade, mas não a escolhida), quatro por linha.
  - Na falha dos indicadores, nada de números da busca anterior: Rondas avisa no cartão e Ocorrências avisa no lugar dos cartões.
  - Mais recorrente só com 2 ocorrências ou mais no mesmo equipamento; abaixo disso, "nenhum equipamento repetido".
  - A dica de cada cartão de Ocorrências diz que ele segue o período e a unidade, e não os outros filtros.
- **Aba Recorrência:** terceira aba de Inspeções (`/ocorrencias/recorrencia`), com período (padrão, os últimos 30 dias; até 366), unidade (na URL) e categoria. Três tabelas, por unidade, por sala e por equipamento, na ordem da quantidade que vem da API; o cabeçalho reordena e o terceiro clique volta a essa ordem. Só consulta, sem alerta. O período da URL só abre a aba (vindo do cartão); trocar a unidade ou limpar os filtros o tira da URL.
- **Revisão de UX (Playwright no servidor local, 1920, 1366, 1024 e 390 px):**
  - Recorrência: a coluna de números tem largura fixa, que cabe "Ocorrências" com a seta (antes cortava em 1366 e no celular, e a tabela rolava de lado depois de ordenar). As tabelas crescem com as linhas e só rolam quando passam da altura da tela. Com período inválido, as tabelas ficam esmaecidas e o aviso diz que os números são do último período válido. A categoria cabe inteira.
  - Recorrência: cada linha abre Ocorrências no mesmo período, em todos os status, filtrada pela unidade, pela sala ou pelo equipamento (o nome é link, para o teclado). Ocorrências lê `data_de`, `data_ate`, `sala` e `equipamento` da URL; o equipamento não tem seletor e aparece como filtro removível.
  - Ocorrências: uma linha acima dos cartões diz o período e a unidade deles ("Resumo de 27/10/2026 a 25/11/2026 · todas as unidades"), porque o período da lista é outro. Concluídas só com "Já corrigi" diz "todas corrigidas na hora" (antes, "nenhuma no período" ao lado do número).
  - Rondas: cartões compactos (`compacto` no `CardIndicador`) e rótulo em duas linhas só a partir de `2xl` (`rotuloEmDuasLinhas="2xl"`); em 1366×768 a lista mostra uma ronda a mais sem rolar.
  - Recorrência só para quem gere alguma unidade (`SoParaQuemGere`), como a aba: o profissional e a Arquitetura voltam às próprias rondas. Segue a EFP (Etapa 7, análise de recorrência é do Gestor); a SRS fala em "todos os perfis" e precisa de ajuste.
  - **Análise de falhas da revisão de UX:**
    - Os filtros que a Recorrência manda (período, sala, categoria, equipamento) só abrem a lista: mudados na tela ou com "Limpar filtros", saem da URL, para não voltarem ao recarregar ou ao voltar à página.
    - Trocar a unidade ou a sala tira o filtro do equipamento (antes, a lista ficava vazia com o equipamento de outra unidade).
    - O atalho leva a categoria escolhida, e a lista avisa "Inclui as canceladas, que a Recorrência não conta" enquanto estiver em todos os status, para o número da Recorrência e o da lista não parecerem divergentes.
    - Conferido sem achado: 40 linhas por tabela rolam dentro da tabela, sem rolar a página.
  - **Code review (bot):** os cartões de Ocorrências ficam só para quem gere alguma unidade, como as abas e a Recorrência. O profissional e a Arquitetura chegam à página pelos links da sala e do e-mail e ficam só com a lista; antes, o "Mais recorrente" os levava à Recorrência, que os devolvia às Rondas, e a Arquitetura via os cartões zerados ao lado da lista cheia (os cartões seguem as unidades visíveis, e a leitura dela é de toda a rede). Desvio da SRS ("cartões de resumo" para todos os perfis), na linha da EFP: indicadores são do gestor.
  - **Code review (bot, 2ª rodada):** em Rondas, o cartão e a caixa de duração suspeita seguem a unidade escolhida, como Cumprimento e Salas: com uma unidade que a pessoa não gere, saem da tela (a API não manda a marca, e o cartão mostrava 0 e "nenhuma no período"), e um filtro já ligado deixa de valer.
  - **Code review (bot, 3ª rodada):** os cartões de Ocorrências reservam o espaço com esqueleto enquanto carregam (os filtros e a lista não pulam) e o aviso de erro tem "Tentar novamente". Sem ação: o período da Recorrência é montado ao abrir a tela, como em Rondas e Ocorrências; depois da meia-noite com a tela aberta, recarregar resolve.
  - **Code review (bot, 4ª rodada):** a categoria da URL de Ocorrências só vale se for uma categoria de verdade (`Object.hasOwn`; `in` aceitava "toString"). Na Recorrência, a falha da primeira busca mostra o aviso no lugar das tabelas e mantém os filtros na tela, para corrigir o que causou o erro (uma data inválida vinda da URL dá 400 no backend).
  - **Code review (bot, 5ª rodada):** ao trocar a unidade ou o período, os indicadores da busca anterior não aparecem enquanto a nova não volta (`useIndicadoresManutencao` devolve `carregando` em vez dos números velhos): Ocorrências mostra o esqueleto e Rondas "carregando..." em Cumprimento e Salas, sem rotular números da unidade anterior com o nome da nova. O esqueleto tem `role="status"` com texto para leitor de tela.
  - **Code review (bot, 6ª rodada):** na Recorrência, a falha depois de trocar um filtro também cai no aviso no lugar das tabelas (`useRecorrencia` não devolve a busca anterior na falha), sem números de outro filtro; o aviso "Não foi possível atualizar" deixou de existir. Sem ação: o salto de 3 para até 6 cartões em Rondas enquanto a lista de unidades não chega (sem ela, não se sabe se a pessoa gere alguma).

## Pacote P8 — Homologação e piloto (STC-1050) · 30/11 a 09/12

- Ronda completa em Android e iPhone com QR impresso, câmera e conexão móvel; os três controles ligados e desligados; acesso do prestador; medição manual da abertura da sala e do envio de fotos.
- Piloto na unidade Rio de Janeiro, Centro, com o coordenador, os profissionais e a Nathalya.

### Como ficou na STC-1177 (planta sem baixar de novo, revisão da STC-1135)
- `usePlantas` não busca a lista de novo na volta à aba nem na volta da conexão (`revalidateOnFocus` e `revalidateOnReconnect` desligados). As URLs da imagem e do SVG vêm assinadas do R2 e mudam a cada busca: cada volta ao Atlas no celular baixava a planta inteira de novo (cerca de 6 MB no Centro) e a camada nítida piscava. Abrir a tela de novo continua buscando, porque as URLs assinadas vencem em 1 hora. Envio, edição e remoção já atualizam a lista.
- **URL vencida** (análise de falhas): sem a busca na volta à aba, a tela aberta há mais de 1 hora ficava com URLs vencidas, e trocar de andar mostrava "Não foi possível mostrar a imagem". Agora a primeira falha de cada planta busca as URLs de novo sozinha, sem aviso, e monta a imagem de novo quando elas chegam (`usePlantas().recarregar` devolve a promessa). Só a segunda falha seguida mostra o aviso com "Tentar novamente"; a imagem que carrega libera a próxima renovação. Code review: o SVG, que vem do mesmo R2 com o mesmo prazo, também renova na primeira falha (se a imagem já não renovou) e, na falha seguida, deixa a planta só com a imagem; a busca das URLs que falha (sem rede) não vira erro solto, nem no "Tentar novamente" (`buscarUrlsDeNovo`). A marca de "já renovou" volta a zero a cada troca de andar: a falha antiga de uma planta não leva direto ao aviso na volta a ela.
- Testes: `useGestaoManutencao.intervalos.test.tsx` e, em `VisaoPlanta.test.tsx`, a renovação silenciosa, a nova renovação depois de carregar e o aviso só na segunda falha.

### Como ficou na STC-1180 (modais sem fechar no envio e planta consultando a ronda só quando precisa)
- **Modais sem fechar durante o envio:** Registrar problema, detalhe da ocorrência (tratativa, conclusão e validação), cancelar ocorrência, nova ronda, remarcar e encerrar ronda, liberar sala sem QR Code, novo e editar prestador e renomear andar. O formulário avisa o modal pelo `useAvisoDeEnvio` (`src/hooks/useAvisoDeEnvio.ts`), e o modal ignora Esc, toque fora e o X enquanto envia; o Voltar/Cancelar já ficava desabilitado. Sem isso, um envio com fotos que falhasse no 4G mostraria o erro num formulário já fechado, e o técnico acharia que deu certo. Terminado o envio, o modal volta a fechar; no erro, a mensagem aparece nele com o formulário preenchido.
- **Planta:** a lista de rondas do dia é buscada a cada 20 s só com ronda em andamento hoje (`intervaloDasRondasDoDia`); sem ela, a cada 2 minutos, para perceber a ronda que comece ou seja criada no dia. Antes, a cada 20 s o dia todo, com a planta aberta.
- **Nomes das salas na planta translúcidos** (sugestão do Tech Lead na Sprint Review de 02/12): a pílula fica com fundo e borda translúcidos, para a planta aparecer através dela; o texto fica com a cor cheia e a sala com problema continua saltando pela cor. Apontada (mouse, toque ou foco) ou em destaque, fica sólida (`PILULA_SOLIDA`).
- **Lista do Editar planta:** o cabeçalho fixo da seção ("Nesta planta") cobre a faixa de cima da rolagem, onde os nomes passavam por trás.
- Testes: modal de problema, conclusão da ocorrência e cadastro de prestador tentando fechar durante o envio (falham sem a trava), o intervalo da planta e o nome translúcido que fica sólido quando apontado.

### Como ficou na STC-1184 (Ajuda do módulo e dicas nas telas)
- **Ajuda:** 14 artigos novos do Gestão de Manutenção em `conteudo/ajuda/` (técnico, gestão, unidade e Parâmetros, este só para Admin); o (?) de cada tela do módulo abre pelo menos um. O card de manutenção e os avisos do módulo (sino, celular e os e-mails por ronda e por problema fora da ronda) entraram nos artigos gerais de cards automáticos e de notificações. A revisão dos outros módulos corrigiu 9 artigos (Admin da rede nos cards de RH sem coordenação, setor de apoio e Setor de Legalização nos avisos de vencimento, coordenação de outra unidade da rede como responsável). Fica de fora: a unidade fora da Legalização (decisão do Felipe, 03/12).
- **Inspeção legível até para quem não lê:** os três botões de resposta ficam na cor deles (verde, vermelho, cinza) antes do toque, com ícone maior; o item sem resposta tem um círculo pontilhado e o respondido, a marca na cor da resposta. O rodapé tem uma barra com um trecho por item (`BarraEmTrechos`), e "Ir para o próximo" rola até o primeiro item sem resposta e o destaca por um instante.
- **Demonstração:** na primeira inspeção do aparelho (depois da foto de início, se houver), a tela escurece e um recorte ilumina o elemento de verdade de cada passo, com a mão tocando e um balão curto: as respostas do primeiro item, o botão vermelho ("o que está errado e, se quiser, uma foto") e a barra do rodapé. Escolhido no lugar de desenhos num cartão (03/12): ocupa menos tela e ensina no botão real. Enquanto aberta, o resto da página fica `inert` (não dá para responder por engano); passo sem elemento na tela é pulado; Esc ou o X pulam. Fica marcada no `localStorage` e volta pelo "Como responder".
- **Dicas com ícone:** "Como resolver?" com um ícone por opção e a explicação da Correção imediata; "Já corrigi" num cartão à parte, com a chave e o aviso de que não vira card; "É o mesmo?" explica o Sim; a foto de início pede a sala inteira; o cartão da ronda tem a barra das salas e "Toque para abrir e resolver"; o Encerrar ronda mostra "Faltam N salas" em destaque e a barra com uma cor por sala; o perfil da unidade avisa que a nova frequência vale a partir de amanhã.
- Sem o botão de ouvir o item em voz alta (decisão do Felipe, 03/12).
- **Análise de falhas:**
  - A contagem do rodapé segue as respostas da tela, não a do servidor: sem conexão, a resposta guardada no aparelho já não conta como pendente, e o "Ir para o próximo" nunca aparece sem item para onde ir. Sem conexão e tudo respondido, fica só o aviso das respostas aguardando a conexão.
  - A demonstração em cartão ocupava cerca de 40% da altura do celular e ficava aberta enquanto a pessoa respondia; virou o destaque nos elementos reais, que só aparece por três toques.
  - Textos corrigidos: a Correção imediata é o que dá para resolver na hora (sem o "Já corrigi", ela também vira card); a dica do perfil fala só da frequência, porque a troca de responsável vale também para a ronda de hoje (o artigo da Ajuda dizia o contrário); o aviso do Encerrar ronda diz o efeito ("não podem mais ser feitas nesta ronda") em vez de um conselho, porque a gestão também encerra pela lista de rondas.
- Testes: barra e marca dos itens sem resposta, demonstração (primeira vez, passos, "Como responder", espera da foto) e o aviso das salas que faltam ao encerrar.
- **Code review:**
  - A demonstração leva o foco para o botão do balão ao abrir e o devolve a quem estava com ele ao fechar (o "Como responder", quando aberta por ele).
  - A contagem do rodapé ("Faltam N itens") é anunciada por uma região de status fora do botão; o texto visível continua no botão, como parte do nome dele.
  - Sem ação: as telas do prestador não têm o (?) porque ele não tem conta no Atlas e a Ajuda fica atrás do login; como ele entra está em "Prestadores da unidade", para quem passa o código e a senha. O destaque do item com `classList` funciona porque a classe do item é fixa.

### Como ficou na STC-1188 (inspeção sem o "Não se aplica")
- Par da STC-1187 (backend), decisão de 03/12/2026 antes do piloto: o "Não se aplica" virava a saída de quem não queria conferir o item. Na execução, cada item tem só **Conforme** e **Não conforme**, em duas colunas; a demonstração fala só de verde e vermelho.
- Inspeções já gravadas com "Não se aplica" continuam na consulta, no resumo e na marca cinza ao lado do item.
- Ajuda: o artigo da ronda orienta o item que não dá para conferir (equipamento fora da sala ou quebrado) a ser registrado como Não conforme com a descrição, até o Conforme ganhar foto e observação (sub-issues dos pedidos da Nathalya e da foto nos Conformes).
- Testes: execução só com os dois botões; a resposta guardada no aparelho de uma visita anterior passou a usar Conforme.
- Análise de falhas: numa inspeção em andamento no deploy, o item já respondido "Não se aplica" deixava os dois botões apagados, como se o outro estivesse escolhido. Agora nenhum fica apagado; o item mostra a marca cinza, segue contado como respondido e o técnico pode trocar para Conforme ou Não conforme.
- Ajuste no registro do problema: no "É o mesmo?", a descrição longa de um problema aberto passava da tela, na lista e no campo depois de escolhida (o campo esticava o modal). A lista fica na largura do campo, com a descrição em até 3 linhas; no campo, uma linha com reticências.

### Como ficou na STC-1210 (ajustes de design no celular)
- Sub-issue da STC-1209 (ajustes de design no celular). Maquetes e opções escolhidas em `docs/Gestão de Manutenção/Maquetes celular - Inspeções/`.
- **Ocorrências sem arrastar a página:** o " (vencido)" do prazo é `sr-only` (absolute) e, sem pai posicionado, ficava preso à página: no fim da lista, esticava a página além da tela e o celular arrastava o app inteiro. O `main` do `AppShell` e a lista do celular da `VisaoPorRonda` ficam `relative`, e o que é absolute nas telas se posiciona pela área que rola. Conferido em 21 telas, no computador e no celular: só textos `sr-only` mudaram de referência.
- **Linha reta entre os itens da inspeção:** o `li` do item não é mais arredondado (curvava a linha entre os itens); o `rounded-md` entra só no destaque do "Ir para o próximo" (`CLASSES_DO_DESTAQUE`).
- **Detalhe da ocorrência com a altura de Dados no Histórico:** ao trocar para o Histórico, o corpo das abas fica com a altura que tinha em Dados; o modal não encolhe nem estica e as abas não pulam de lugar, e o histórico longo rola dentro. Voltar a Dados ou trocar de ocorrência solta a altura. A altura só trava se for maior que zero; numa tela menor, o corpo encolhe junto com o modal.
- **Encerrar ronda (opção A):** o aviso separa a conta ("Faltam 65 salas: 1 em inspeção e 64 não iniciadas"; sem sala em inspeção, só "Faltam N salas"), e as salas em inspeção vêm primeiro, em cor de aviso e com "em inspeção desde HH:MM", porque são as que o encerramento corta no meio.
- Testes: o " (vencido)" preso na lista, o arredondamento só no destaque, a altura das abas travada no Histórico e solta em Dados, e a ordem e a conta do Encerrar ronda (com e sem sala em inspeção).
### Como ficou na STC-1216 (página da ronda, sala finalizada e cartão de hoje no celular)
- Sub-issue da STC-1209. Só no celular (`max-width: 639px`); no computador, as três telas ficam como estavam. Maquetes 06a, 06b, 07 e 08 em `docs/Gestão de Manutenção/Maquetes celular - Inspeções/`.
- **Componentes comuns** em `rondas/RoteiroDaRonda.tsx`: `ProgressoDaRonda` ("12 de 66 salas feitas · faltam 54", com a barra), `CaixaDoRoteiro` (caixa com `max-h-[45svh]` que abre rolada na linha `data-alvo` sem mexer na página, sem `overscroll-behavior`, com sombra no pé enquanto há mais salas) e `SalaDoRoteiro` (a que falta só com número e nome; a feita com ✓ e riscada; a em inspeção com a bolinha azul; selo só em inspeção, interrompida e não inspecionada).
- **Página da ronda:** progresso desde a ronda prevista, cartão "Agora" com a sala em inspeção e "Abrir" (antes de começar, o aviso de hoje), o roteiro na caixa aberta na primeira que falta, e o Encerrar e as não conformidades logo abaixo. A linha mantém abrir a inspeção, Liberar sem QR Code e Iniciar inspeção; a pendente não reage ao toque. A "Próxima sala" segue a primeira pendente do roteiro, só para quem faz a ronda.
- **Sala finalizada:** confirmação compacta ("[sala] finalizada · duração · hora"), cartão "Próxima sala" com a instrução do QR Code ou, na liberada, "Liberada sem QR Code" e o Iniciar dentro do cartão, o mesmo progresso e roteiro (a sala recém-finalizada conta como feita mesmo com o cache atrasado) e "Ver a ronda" abaixo da caixa. O prestador vê o roteiro, sem o "Ver a ronda". Sem sala faltando, continua como estava.
- **Cartão de hoje do profissional:** na ronda em andamento com salas faltando, o botão é "Continuar ronda ›" (abre a ronda); o Encerrar volta ao cartão com todas as salas feitas. O progresso usa o mesmo texto da página.
- Testes: página da ronda no celular (antes e durante a ronda), sala finalizada no celular (próxima pelo QR Code e liberada) e o "Continuar ronda" no cartão.

### Como ficou na STC-1226 (foto e observação no Conforme)
- Tocar em **Conforme** abre o modal **Conforme** (`ModalConforme`). A foto é obrigatória, pela câmera ou pela galeria conforme "Fotos só pela câmera". A observação é opcional, até 1000 caracteres. **Salvar** só libera com a foto.
- O Conforme vai direto ao servidor, em multipart (`responderConforme`). Ele não entra na fila do aparelho, porque a foto não fica guardada no `localStorage`. Sem conexão, o modal mostra o erro e o item continua sem resposta. O Não conforme segue gravando no toque, com a fila de antes.
- Gravado o Conforme, sai da fila o Não conforme do mesmo item ainda guardado no aparelho, para ele não chegar depois e desfazer o Conforme.
- Tocar de novo num Conforme reabre o modal com a foto e a observação enviadas. Sem foto nova, ficam as que estavam.
- Embaixo do item Conforme, na execução e na consulta, aparecem a miniatura (com "+N" se houver mais fotos) e a observação. As fotos só chegam para quem gere a unidade e para o responsável pela ronda. As inspeções antigas, sem foto, abrem como antes.
- No Não conforme da ronda, o campo passou de "Foto (opcional)" para "Foto". **Registrar** só libera com pelo menos uma foto. A ocorrência avulsa continua com foto opcional, e o vínculo a uma ocorrência aberta não pede foto.
- Ajuda: o item que não dá para conferir porque o equipamento não está na sala virou Conforme com foto e observação. A demonstração da inspeção diz que o verde pede a foto.
- Fica para a STC-1220: "Foto arquivada no Drive" com o link, quando a foto do Conforme for para o Drive.

### Como ficou na STC-1238 (foto do Conforme arquivada no Drive)
- Depois de 15 dias, a foto do Conforme vai para o Google Drive (STC-1220), e a leitura da inspeção traz o link em `fotos_no_drive`. No lugar da miniatura, o item mostra "Foto arquivada no Drive" (ou "Foto N arquivada no Drive", com mais de uma), e o link abre o Drive numa aba nova. O Drive não serve a imagem para dentro do Atlas.
- Vale na execução e na consulta (`FotoEObservacao`). Com fotos no Atlas e no Drive ao mesmo tempo, aparecem a miniatura e os links. A observação fica ao lado e desce quando não cabe no celular.
- Sem o campo (servidor anterior à STC-1220), o item abre como antes.
- O link abre para quem tem acesso à pasta "Fotos do Conforme" no Drive Compartilhado dos backups.
- O prestador terceirizado não vê o link: ele não tem acesso ao Drive da empresa, e o link só levaria a "acesso negado". A observação continua aparecendo para ele.

### Como ficou na STC-1241 ("Fotos só pela câmera" em todas as fotos e QR Code também para finalizar a sala)
- Com o controle ligado, nenhuma foto do módulo mostra "Escolher da galeria": início da sala, Conforme, não conformidade (foto do problema e do "Já corrigi") e conclusão na página da ocorrência.
- Na não conformidade da inspeção vale o controle gravado no início da sala (`inspecao.controles.fotos_so_camera`), como na foto de início. A ocorrência avulsa e a conclusão seguem o valor atual dos Parâmetros.
- O prestador terceirizado não lê os Parâmetros: na ronda, o controle chega pela inspeção; fora dela, ele segue com a galeria.
- Enquanto os Parâmetros carregam, a avulsa e a conclusão escondem a galeria; se a leitura falhar, ela volta.
- No texto do controle em Parâmetros, o Conforme entrou na lista das fotos.
- **QR Code também para finalizar a sala** (STC-1243): chave nova nos Controles da ronda, desligada por padrão. Valendo no início da sala, a inspeção com tudo respondido troca o botão Finalizar por "Tudo respondido. Leia o QR Code da porta para finalizar a sala."; a leitura abre a página da sala, que já finaliza com o código. A sala liberada sem QR Code continua com o botão.

### Como ficou na STC-1228 (ronda surpresa da gestão)
- Botão "Ronda surpresa" na tela de Rondas, para quem gere alguma unidade ativa. O modal pede a unidade (já vem a do filtro, ou a única) e a data, de hoje até 30 dias à frente, o horizonte padrão das rondas. Quem gere não lê os Parâmetros: se o horizonte mudar lá, o servidor recusa com a data certa.
- Para hoje, a ronda criada abre na página dela. Para outro dia, avisa "Ronda surpresa marcada para dd/mm/aaaa." e entra na lista como Prevista.
- Marcada fora do período ou do filtro exibido, o aviso diz isso, como na Nova ronda: a lista padrão vai só até 7 dias à frente.
- Se a pessoa tem a surpresa e outra ronda no mesmo dia, o QR Code abre a surpresa (STC-1250, backend).
- A surpresa aparece como "Surpresa" embaixo da data, na lista, e no cabeçalho da página da ronda.
- Remarcar a surpresa só enquanto Prevista, e só o dia: o campo do responsável some e a data vai até o mesmo limite.
- Na inspeção da surpresa, para quem gere a unidade, cada item mostra "Última ronda validada (dd/mm/aaaa): resultado", com "por divergência na validação" quando foi o caso. O item marcado Não conforme que estava Conforme lá ganha o selo "Não apontado antes", já no toque.

### Como ficou na STC-1248 (card para toda ronda encerrada)
- O backend passa a criar card para toda ronda encerrada, mesmo sem não conformidade, e o card leva à página da ronda.
- O `card` traz `ocorrencias`: a página da ronda só mostra "Ver ocorrências da ronda" quando o card tem pelo menos uma. O prazo do card e o "Alterar prazo" aparecem em todo card.

### Como ficou na STC-1227 (validação da ronda pelo coordenador)
- Ronda encerrada que o usuário pode validar (`pode_validar`) mostra o botão "Validar ronda", que abre `/rondas/{id}/validar`.
- As salas aparecem recolhidas; a inspeção de cada uma só é buscada ao abrir. Em cada item Conforme, "Discordo" abre o campo do motivo (até 1000 caracteres) e "Desfazer" tira a divergência.
- Rodapé fixo: "Concordar com tudo" sem divergência, ou "Enviar validação · N divergência(s)". O envio fica bloqueado enquanto houver motivo em branco e passa por uma confirmação; depois volta para a página da ronda.
- Cada divergência vira ocorrência de origem "Validação" no backend (STC-1221).
- Na página da ronda: "Validada por X em data e hora · N divergências". Quem não pode validar vê o aviso no lugar do formulário.
- No painel de Rondas, para quem gere a unidade escolhida: filtro "Só aguardando validação (N)" e a marca "Aguardando validação" embaixo da situação na tabela. A fila vem da API (`validacao=pendente`) com os últimos 120 dias, o máximo da lista, e não do período da tela: ronda antiga sem validar continua aparecendo.
- Se a validação for recusada (outra pessoa validou antes), a tela recarrega a ronda e mostra "Esta ronda já foi validada." no lugar do formulário.
- A fila de validação sem resposta não mostra número no filtro; se falhar com o filtro ligado, aparece o aviso com "Tentar novamente" no lugar de uma lista vazia.
- Depois do envio com sucesso, o formulário fica na tela até a navegação, sem passar pelo "já foi validada".
- Na validação, só o Conforme mostra foto e observação: a foto do Não conforme fica na ocorrência, não no item.
- Com card no Gestão de Demandas, a página da ronda mostra "Prazo do card: dd/mm/aaaa", "Alterar prazo" (para quem pode) e o link "Ver ocorrências da ronda". O card da ronda leva para essa página.
- "Alterar prazo" na página da ronda e nas Ocorrências abre um popover com o prazo atual, o campo do novo prazo e o aviso de que o card muda junto, sem empurrar a linha em que está.

### Como ficou na STC-1230 (aba Concordância em Inspeções)

- Quarta aba de Inspeções, depois de Recorrência: `/modulos/gestao-manutencao/concordancia`, só para quem gere alguma unidade (`SoParaQuemGere`, como a Recorrência). `AbasInspecoes` marca a aba pela rota. A faixa de abas rola de lado quando não cabe (celular de 360 px) e mantém a aba aberta à vista.
- Lê `rondas.concordancia` dos indicadores (`useIndicadoresManutencao`, STC-1224): período (padrão, os últimos 30 dias; até 366) e unidade na URL, só com as unidades que a pessoa gere. Sem nova rota no backend.
- Resumo numa linha ("94,4% de concordância · 14 rondas validadas · 412 itens conferidos · 23 divergências") e duas tabelas ordenáveis por coluna: por técnico ou prestador (o prestador com o selo "Prestador") e por unidade, com rondas, itens conferidos, divergências e concordância. Sem item conferido, o percentual vira "—" e vai para o fim na ordenação.
- Sem ronda validada no período: aviso no lugar das tabelas, nunca 0%. Unidade que a pessoa não gere (API sem `rondas`): aviso de que a concordância é só das unidades geridas. Falha da busca: aviso com Tentar novamente.
- Computador: as tabelas ficam uma embaixo da outra e lado a lado só a partir de `2xl`, porque com cinco colunas, lado a lado em 1366 px, o nome ficava em poucas letras. As duas dividem a altura que sobra da tela, cada uma com rolagem própria e o cabeçalho fixo; com poucas linhas, ficam do tamanho do conteúdo. Celular: só nome e concordância, com rondas e itens embaixo do nome e as divergências embaixo do percentual.
- Os campos de data e a validação do período saíram da Recorrência para `PeriodoDosIndicadores.tsx`, usado pelas duas abas.
- Análise de falhas: a quarta aba passava da largura em 360 px e ficava inacessível (faixa rolável com a aba aberta à vista); com rondas validadas e nenhum item conferido, o resumo diria "— de concordância" (passa a dizer "Sem itens conferidos").
- Testes: `PainelConcordancia.test.tsx` (período padrão, resumo e tabelas, ordenação pelo percentual, vazio sem 0%, unidade não gerida, celular com duas colunas, período inválido fora da API) e a aba em `AbasInspecoes.test.tsx`.

### Como ficou na STC-1231 (cabeçalho e entrada do prestador)

- Telas logadas do prestador (`/prestador/...`): o `CabecalhoDoPrestador` é a barra escura do topo do Atlas (`bg-sidebar`, 64 px), igual à das telas internas: "Gestão de Manutenção" à esquerda; à direita, as iniciais e "Olá, nome do prestador" (no celular, só as iniciais), com o "Sair" no menu que abre ao tocar.
- Telas de entrada (`/prestador/entrar`, "Você é da BR MED?" e "Entrar como prestador"): sem cabeçalho, na moldura da tela de login. No celular, "Atlas" e "Plataforma de Operações · BR MED" acima do conteúdo; no computador, também o painel com o logo BR MED e o degradê.
- O painel da marca saiu do login para `components/layout/PainelDaMarca.tsx`, usado pelas duas telas.
- Conteúdo e fluxo das telas do prestador não mudaram.

### Como ficou na STC-1232 (nome escrito na planta embaixo da pílula)

- Na sala marcada pelo nome, com o nome na pílula, uma máscara branca (`MascaraDoNomeNaPlanta`) cobre o rótulo escrito no PDF: o nome, o número no círculo e a linha da área (`rotulo_inteiro`, STC-1257), ou só o nome (`rotulo`) quando a sala não tem o rótulo inteiro. Fica numa camada abaixo da área de toque e da pílula, em % da planta, então acompanha o zoom.
- Sem máscara: na sala que ficou só com o ponto colorido (o nome impresso é o que identifica a sala), na marcada por área desenhada e na que está sendo marcada de novo em Editar planta.

### Como ficou na STC-1259 (só a gestão encerra a ronda)
- A ronda fecha sozinha ao finalizar a última sala (STC-1258). `podeEncerrar` passou a ser só Em andamento e `pode_gerir`: técnico e prestador não veem "Encerrar ronda" nos cartões de hoje, na lista de Rondas nem na página da ronda.
- Finalizada a última sala, `SalaFinalizada` mostra "Ronda concluída. Todas as salas foram feitas." no lugar de "Encerre a ronda na tela da ronda".
- Na confirmação de quem gere, com sala faltando, o campo "Por que as salas ficaram para trás?" é obrigatório (até 500 caracteres; espaços não contam) e vai para a API como `motivo`, que fica no histórico da ronda. Com todas as salas finalizadas, o campo não aparece.
- Na página da ronda encerrada, o último encerramento com justificativa aparece abaixo da situação: "Encerrada por {autor} em {data e hora} · {motivo}. {salas que faltaram}" (ou "Encerrada automaticamente no fim do dia"). A ronda remarcada depois de encerrada, ou refeita até a última sala, não mostra o motivo antigo.
- Vai ao ar junto com a STC-1258: com o backend antigo, a ronda não fecharia na última sala e o técnico ficaria sem o botão.

### Como ficou na STC-1229 (orientação da foto em cada item)
- Parâmetros, cadastro do tipo de equipamento: cada item ganha "Orientação da foto", aberta como o critério (botão "+ Orientação da foto" quando vazia). Vai no PATCH dos itens como `orientacao_foto`; mudar só ela não cria item novo (STC-1223).
- Inspeção (técnico e prestador): `OrientacaoDaFoto`, com o ícone da câmera, logo abaixo do critério do item. Sem orientação, nada aparece.
- Validação do coordenador: no item Conforme, o critério e a orientação aparecem abaixo do nome, antes da foto, para conferir se ela seguiu o padrão. O Não conforme não mostra, porque não tem foto para conferir.
- A consulta da inspeção finalizada não mostra a orientação: ali ninguém fotografa nem confere.

### Como ficou na STC-1261 (Ajuda atualizada para a entrega)
- Corrigidos: Como ver as suas rondas e Como fazer a ronda pelo QR Code (a ronda fecha na última sala, sem Encerrar para o técnico; foto obrigatória no Conforme; orientação da foto; QR de novo para finalizar, quando o controle está ligado nos Parâmetros), Como acompanhar as rondas (encerrar antes só pela gestão, com motivo; links para validação, ronda surpresa e Concordância) e Parâmetros de Manutenção (controle "QR Code também para finalizar a sala" e orientação da foto no item).
- Novos: Como validar uma ronda, Como fazer uma ronda surpresa e Como ler a Concordância.
- Animações em `public/ajuda/` (roteiro local `ferramentas/animacoes/manutencao-ajuda.mjs`, nomes anonimizados, sem gravar no banco: cada uma para antes do botão final): a validação com Discordo, o encerramento com motivo e a ronda surpresa.

### Como ficou na STC-1266 (ronda surpresa da Arquitetura)
- O botão "Ronda surpresa" em Rondas segue `pode_fazer_surpresa` da unidade, que o backend devolve para quem gere e para o setor Arquitetura (STC-1265). O resto das telas já segue `pode_gerir` e o alcance do menu: a Arquitetura vê o módulo inteiro sem os botões de gestão.

### Como ficou na STC-1270 (planta e salas da Arquitetura)
- A tela da planta (enviar, editar, marcar salas) segue `pode_cuidar_da_planta`, que o backend devolve para quem gere e para o setor Arquitetura (STC-1269).
- Na aba Salas e equipamentos, nova sala, editar, ordenar, desativar e reativar seguem `pode_cuidar_da_planta`; etiquetas, Reemitir QR Code e equipamentos continuam com `pode_gerir`.

### Como ficou na STC-1212 (filtros numa folha no celular)
- No celular, as Ocorrências mostram uma linha com o botão "Filtros" (com a quantidade de filtros aplicados; o período conta como um) e, na visão por ronda, o "Ordenar" ao lado. No computador, nada muda.
- O botão abre uma folha que sobe de baixo com período, Unidade, Sala, Categoria, Status, Classificação e Responsável. As escolhas são um rascunho: só valem em "Aplicar"; "Limpar" volta o rascunho ao padrão; fechar sem aplicar não muda a lista. Período ao contrário ou longo demais não deixa aplicar.
- O Status fica na folha até a STC-1211 trazer os botões de contagem, que o substituem no celular.
- O filtro por equipamento (atalho da Recorrência) e o da ronda (card do Gestor de Demandas) continuam à mostra, fora da folha.
- `FiltrosNoCelular` (em `src/components/`) é comum a todo o Atlas e não depende da Gestão de Manutenção. As outras telas entram uma por vez, cada uma no seu redesenho.

### Como ficou na STC-1211 (resumo em botões de contagem no celular)
- No celular, para quem vê os cartões, os 4 cartões das Ocorrências dão lugar a três botões: Em aberto, Registradas e Concluídas. A tela abre em Em aberto. No computador, nada muda.
- Os botões são o filtro de status do celular: Em aberto é o padrão, Registradas é "todos os status" e Concluídas é "concluída", todos guardados no `status` da URL. Registradas e Concluídas também recortam a lista pelo período do resumo (sem período escolhido, os últimos 30 dias).
- O número de cada botão é contado sobre a lista carregada, com os outros filtros da folha: é o que a lista mostra ao tocar nele. Sem filtros, bate com os cartões do computador.
- Embaixo, uma linha de contexto que começa pelo nome do botão escolhido, em negrito, com a métrica antes do período: "**Em aberto** · há 8 dias, em média", "**Registradas** nos últimos 30 dias · 3 fora de rota", "**Concluídas**, das 20 registradas · em 4 dias, em média" (das registradas no período, as já concluídas, como o cartão do computador). Com período escolhido na folha, as datas completas entram no lugar de "nos últimos 30 dias".
- O "Mais recorrente" virou uma faixa de fundo suave, sem borda ("3 vezes: Ar-condicionado · Consultório 1 · Ver ›"), que abre a Recorrência com o mesmo período e a mesma unidade. Sem equipamento repetido, a faixa some.
- O Status saiu da folha de filtros e da contagem do botão "Filtros". Volta para a folha quando não há botões: para quem não vê os cartões, com o filtro da ronda ou com erro ao buscar o resumo.
- Componentes comuns: `ResumoEmBotoes` e `AtalhoDoResumo` (`src/components/ResumoEmBotoes.tsx`), e o `CardIndicador`, que saiu da pasta da Gestão RH para `src/components/`.

### Como ficou na STC-1215 (Ocorrências em cartões nas duas visões no celular)
- No celular, a barra fica `[ Filtros ] [ Ordenar ] [ + Nova ]`. Logo abaixo dela, numa linha de largura total, fica o seletor de visão (Por ronda / Por ocorrência): é visualização, não filtro, então fica fora da folha e troca na hora. Aplicar a folha não muda a visão escolhida; vindo da Recorrência com um equipamento, a visão continua abrindo em "Por ocorrência". Na folha, o filtro de responsável se chama "Responsável pela ocorrência", porque em "Por ronda" o cartão mostra o responsável da ronda.
- Cartão por ronda: a unidade no título, com a situação ao lado; embaixo, "Ronda de 02/12/2026 qua · Maria Souza · 3 não conformidades"; o prazo em palavras ("Venceu há 3 dias", "Vence hoje", "Vence em 6 dias"), em vermelho só quando venceu e há algo em aberto, com "prazo dd/mm/aaaa" ao lado, menor. Sai a palavra "card". A ocorrência fora de ronda segue o mesmo molde, com a descrição numa linha própria.
- "Por ocorrência" deixa de ser a tabela de 920 px: um cartão por ocorrência, com o equipamento (ou a sala) e o status no título, a sala e a unidade, a descrição, e por último a classificação, a data de abertura e o responsável. Tocar abre o detalhe. O "Ordenar" ganha as opções das colunas da tabela.
- Datas dos cartões sempre com o ano; o dia de hoje aparece como "hoje".
- Componente comum `OrdenarNoCelular` (`src/components/`), usado pelas duas visões e pronto para as Rondas (STC-1214). No computador, nada muda.

### Como ficou na STC-1213 (Recorrência em uma lista no celular)
- No celular (até 639 px), a barra fica `[ Filtros ] [ Período ] [ ? ]`. A folha tem Unidade (na URL, como antes) e Categoria em pílulas, e só vale em "Aplicar". O período fica fora da folha, no lugar do "Ordenar": a lista já vem pela quantidade. Ele tem "Últimos 7/30/90 dias" e "Escolher datas", que mostra os campos De e Até. Um período que não é de um toque (vindo do "Mais recorrente", por exemplo) aparece em datas no botão ("01/11 a 20/11"), com os campos à vista. O parágrafo de explicação vai para o "?".
- Fichas Equipamento, Sala e Unidade (`ResumoEmBotoes`, com a de Equipamento mais larga), com a quantidade de itens de cada agrupamento. Abre em Equipamento. Trocar a ficha só troca o array que já veio da API, sem nova busca.
- Uma lista por vez, na ordem da API: nome, local, barra proporcional ao primeiro e "N vezes"; tocar abre as Ocorrências filtradas (`rotaDaLista`). Acima, "3 equipamentos tiveram mais de uma ocorrência". O que apareceu uma vez só fica recolhido no fim ("Uma vez só: 11 equipamentos · Ver").
- Sem ordenação por coluna no celular: é um ranking pela quantidade (exceção aceita na issue). Entre 640 e 1023 px e no computador, continuam as três tabelas.
- Componente novo `RecorrenciaNoCelular`.

### Como ficou na STC-1214 (Rondas com painel de cumprimento e cartões no celular)
- Painel "Rondas encerradas", com o período ao lado: o cumprimento em número grande ("50% cumpridas · 2 de 4 realizadas por completo"), a barra dividida em verde, laranja e vermelho, e três quadros (realizadas, parciais, não realizadas) que filtram a lista. A frase do pé muda com o quadro: sem quadro, "N salas ficaram sem inspeção nas parciais".
- **O painel conta só as rondas programadas e manuais** das unidades que a pessoa gere, como o Cumprimento da API (decidido em 10/12/2026). A conta é feita na lista, e o quadro filtra o mesmo recorte: o número dele bate com a lista ao tocar. A surpresa e a não programada ficam fora do painel e aparecem pela Situação da folha. Por isso o quadro "parcial" pode diferir do cartão "Realizadas parcialmente" do computador, que conta todas as origens. Com filtro de responsável, o percentual segue o filtro, e o do computador não.
- Quem não gere a unidade escolhida vê só os quadros, sem percentual, barra e salas, como o computador esconde Cumprimento e Salas.
- Filtros rápidos embaixo do painel, em pílulas: "Hoje N", "Duração suspeita N" (salas) e "A validar N" (STC-1227). São atalhos de filtro, não indicadores: o formato de pílula e o texto seguem as caixas do computador, e o detalhe ("1 em andamento", "salas em 1 ronda") fica para o leitor de tela. Uma pílula sem nada some, menos a que está ligada. Um filtro rápido por vez, entre quadros e pílulas; tocar de novo volta para todas. Uma linha divisória separa o resumo da lista e dos controles dela (decidido em 10/12/2026).
- Barra `[ Filtros ] [ Ordenar ] [ + Surpresa ]` (o botão da STC-1228 vai para a barra, decidido em 10/12/2026). Abaixo de 360 px, o botão fica só com o "+", e o rótulo do quadro "não realizada" quebra em duas linhas. A folha tem Período, Unidade, Responsável e Situação; as caixas "Só com duração suspeita" e "Só aguardando validação" viram as pílulas. A situação ligada por um quadro não conta no botão Filtros.
- Cartão por ronda: unidade, selo e menu ⋯; data completa com o dia da semana ("hoje" no dia), responsável, horário, origem fora da programação e "Remarcada"; salas, duração suspeita, ocorrências abertas e "Aguardando validação". A em andamento tem barra de progresso, as de hoje ficam marcadas na borda, e a não realizada que pode ser remarcada mostra "Remarcar" no cartão.
- Ordem padrão no celular, "Hoje primeiro": as de hoje, as que passaram (da mais recente para trás) e as que vêm. Componentes novos `ResumoDasRondasNoCelular` e `RondasEmCartoes`; `AcoesDaRonda` passa a ser exportado da tabela.

### Como ficou na STC-1217 (Ler QR Code dentro do Atlas)
- É uma adição: a câmera do próprio celular continua abrindo o link da etiqueta, como antes.
- No celular, o botão "Ler QR Code" aparece em três lugares, só para o responsável e só na ronda de hoje:
  - no cartão da ronda prevista de hoje, na tela inicial do técnico ("Para começar, leia o QR Code de qualquer sala.");
  - na página da ronda antes de começar e, em andamento sem sala aberta, no aviso "Para a próxima sala, leia o QR Code dela.";
  - abaixo do "Agora", como botão secundário, enquanto uma sala está em inspeção e ainda há salas por fazer.
- O botão abre a câmera traseira em tela cheia, com a mira. Ao ler a etiqueta de uma sala, vai direto para a página da sala dentro do Atlas aberto. Um QR Code que não é de sala mostra "Este QR Code não é de uma sala do Atlas" por 3 segundos, não abre nada e continua lendo.
- Enquanto a câmera está aberta, o resto da página fica fora do alcance (`inert`, como na demonstração da inspeção, pela função compartilhada `isolarDaPagina`). O foco começa em "Fechar", o Esc fecha, e ao fechar o foco volta ao botão "Ler QR Code".
- Vale só o caminho da sala (`/modulos/gestao-manutencao/sala/{código}`), qualquer que seja o domínio do link. O app sempre navega para o caminho interno, nunca para o endereço lido. Assim, a etiqueta impressa com o endereço de produção abre também numa prévia, e um link de fora com esse caminho só leva a uma página do próprio Atlas. Por isso não se compara a origem com a da página.
- Câmera bloqueada: um painel com o passo a passo para iPhone e Android, lembrando que dá para ler o QR Code com a câmera do próprio celular. Sem câmera ou fora do https (por exemplo, pelo IP da rede local), outro texto, com o mesmo lembrete. A biblioteca troca a permissão negada por "Camera not found.", então a tela pergunta ao navegador se a câmera foi negada.
- Biblioteca `qr-scanner` 1.4.2, carregada só quando a pessoa toca no botão (cerca de 16 kB gzip, com o leitor). Onde o navegador não tem leitor próprio (o Safari do iPhone), a leitura roda num worker criado de uma blob URL. Por isso a CSP ganhou `worker-src 'self' blob:`. Só a página cria essa URL, e script de fora continua barrado pelo nonce.

### Como ficou na STC-1272 (Concordância com as divergências primeiro no celular)
- No celular (até 639px), a aba Concordância troca as duas tabelas por uma lista por vez, no componente `ConcordanciaNoCelular`. O tablet continua com as tabelas encolhidas e o computador não muda.
- Topo numa linha, como na Recorrência: "Filtros" (com a unidade, que vale ao aplicar) e o seletor de período (últimos 7, 30 ou 90 dias, ou "Escolher datas", que mostra De e Até). Ficam antes do cartão porque mudam o número dele.
- Cartão com "Concordância · dd/mm a dd/mm", o percentual grande, uma barra e "N rondas · N itens · N divergências". A explicação da conta fica no "?" ("Como contamos"). Um separador divide o cartão da lista.
- "Por técnico | Por unidade" troca a lista. Primeiro vem quem teve divergência, pelo número de divergências e com a barra proporcional ao maior. Quem não teve fica recolhido em "Sem divergência: N · Ver".
- Tocar num cartão abre a aba Rondas no mesmo período (`data_de` e `data_ate`), com o responsável (`responsavel=usuario:7` ou `prestador:3`) ou a unidade. Com divergência, a URL leva `divergencia=1`, e a lista mostra só as rondas validadas com divergência, sem a surpresa, com a faixa "Só as rondas validadas com divergência · Ver todas". Sem divergência, abre todas as rondas do período. Mudar a unidade nas Rondas tira esses parâmetros da URL.

### Como ficou na STC-1275 (Parâmetros em cartões e Controles com barra de salvar no celular)
- No celular (até 639px), os Parâmetros de Manutenção saem sem "Administração" e sem o seletor de seção: chegam pelas abas do módulo, que já dizem onde a pessoa está. As outras seções da Administração seguem por Mais > Administração. O topo mostra "Gestão de Manutenção" também nessa rota (`config/paginas.ts`), no celular e no computador.
- Abas com nome curto no celular: Equipamentos, Tipos de sala, Controles.
- Equipamentos e Tipos de sala usam o componente comum `CatalogoNoCelular`: busca, "?" com a explicação de hoje e "+ Novo" numa linha, cartões por nome e os inativos recolhidos em "Inativos · N · Ver". Sem Filtros nem Ordenar (listas curtas, por nome). Em Equipamentos, fichas de categoria com contagem filtram a lista; o cartão diz a categoria e quantos itens de verificação. Em Tipos de sala, o cartão diz "Vem com N equipamentos" ou "Vem vazia".
- Tocar no cartão abre o formulário de hoje. No celular, o rodapé do formulário ganha "Desativar" ou "Ativar", que no computador fica na tabela.
- Controles no celular: seções "Na ronda" e "Na conclusão da ocorrência", sem os parágrafos de explicação, com descrições curtas. A chave mudada fica com borda e fundo azul-claro até salvar ou cancelar. Com algo mudado, uma barra presa ao pé da rolagem, logo acima do menu, mostra "N alterações", Cancelar e Salvar. O aviso ao salvar diz "Controles salvos. Valem para as próximas salas."
- O texto do "QR Code também para finalizar a sala" deixou de falar em "porta", também no computador.

### Como ficou na STC-1274 (Unidades em cartões, com as sem perfil visíveis, no celular)
- No celular (até 639px), `/unidades` mostra a lista, sem a Planta nem o seletor "Lista | Planta" (`TelaUnidades`). A tela só aparece depois de medir a largura, para a Planta não trocar o endereço por uma unidade no celular. Tablet e computador não mudam.
- Topo: quatro botões de contagem que filtram, em duas colunas: sem perfil, sem rondas, ocorrências abertas e duração suspeita. Tocar de novo volta para todas. "Sem rondas" e "Duração suspeita" só aparecem para quem gere alguma unidade.
- Depois de um separador, numa linha: "Filtros" (a Situação de hoje, inclusive "Sem responsável" e "Sem sala ativa", que não têm botão), a busca (pelo nome da unidade ou do responsável) e "Ordenar" (Nome, que é o padrão, Ocorrências e Última ronda, a mais antiga primeiro). O "Filtros" só conta a situação escolhida na folha; a de botão já aparece marcada no resumo.
- Cartões (`UnidadesEmCartoes`) sempre com as mesmas linhas: modelo · frequência · responsável; "Última ronda dd/mm · próxima dd/mm" (com o ano, se for de outro ano); e o que pede ação (ocorrências abertas em vermelho, salas com duração suspeita em âmbar). Etiquetas: Sem responsável, Sem sala ativa, Perfil desativado e Unidade desativada. Desativadas vão para o fim.
- As unidades ativas sem perfil vêm depois, abertas, no grupo "Sem perfil · N · não entram nas rondas". Para quem gere, cada uma tem "Cadastrar perfil ›", que abre a página da unidade com o perfil aberto (`?perfil=abrir`, `rotaDoPerfilDaUnidade`). Fechar o perfil tira o parâmetro do endereço.
- Tocar numa unidade abre a página dela. Quem vê uma unidade só continua indo direto para ela.

### Como ficou na STC-1276 (página da unidade sem a planta, com as pendências de cada sala, no celular)
- No celular (até 639px), a página da unidade não tem a planta: a aba Planta some e as plantas nem são buscadas (a imagem pode passar de 6 MB). Ficam as abas Salas e equipamentos e Prestadores. "Editar planta", arrastar a ordem da ronda e as etiquetas ficam no computador. Tablet e computador não mudam.
- Topo: "‹ Unidades", o nome e um ⋯ com Perfil de manutenção, Ver as rondas e Ver as ocorrências (todas as da unidade). Abaixo, as linhas do cartão da lista (perfil e rondas, `textoDoPerfil` e `textoDasRondas`). Sem data, as rondas não mostram "—": "Última ronda 04/12" quando o perfil não está ativo, "· sem próxima programada" com o perfil ativo, "Próxima ronda 08/12" sem última, "Nenhuma ronda ainda" sem nenhuma. Vale também para o cartão da lista de Unidades. Com o perfil desativado, a faixa "Perfil desativado: sem rondas programadas". O aviso de perfil (sem perfil ou responsável que não vale mais) continua.
- Aba Salas (`SalasNoCelular`): busca ("Buscar sala · N salas") e "+ Nova sala" numa linha; fichas Ocorrência, Não conforme, Duração suspeita e Sem inspeção 30d, com contagem, uma por vez (Duração suspeita só para quem gere). Primeiro as salas que pedem algo, pela pendência mais séria (ocorrência, das mais antigas, e sem data no fim; não conforme; duração suspeita; sem inspeção), depois "Em dia · N · Ver" e "Desativadas · N · Ver", recolhidos. Com busca, tudo aparece aberto.
- Cada cartão diz o tipo de pendência e há quanto tempo, numa linha (`pendenciasDaSala`, a partir de `pendencias` da STC-1273): "1 ocorrência aberta · há 9 dias", "2 ocorrências abertas · a mais antiga há 6 dias", "1 item não conforme · 04/12" (a contagem é de itens), "Inspeção de 1 min · Felipe Claudino · 04/12", "Sem inspeção desde 02/11" ou "Nunca inspecionada". O que é o problema (a descrição da ocorrência, o item não conforme) fica na folha. Outros tipos viram complemento: "+1 não conforme", "+duração suspeita". Texto em cinza escuro, a cor só num ponto antes dele (vermelho para ocorrência, âmbar para não conforme e duração, cinza para sem inspeção); os números das fichas também sem cor. Sem `pendencias` na resposta, só a situação da sala.
- Tocar abre uma folha de leitura que responde se a sala tem problema agora, em blocos com título: "N ocorrências abertas" (a descrição e, embaixo, "Maca · registrada em 01/12 (há 9 dias)"; tocar abre a ocorrência), a duração suspeita ou a falta de inspeção, "Última inspeção" ("04/12 às 08:46 · tudo conforme" ou "N equipamentos não conformes"; tocar abre a inspeção) e "Equipamentos (N)" pelo nome, marcando só o não conforme. Sem pendência, "Nada pendente". Se os equipamentos ou a última inspeção não carregam, "Não foi possível carregar..." com "Tentar novamente"; enquanto os equipamentos carregam, um skeleton. Sem chips, contagem de itens, alças nem ⋯. Um botão só, "Editar sala" (quem cuida das salas). Não há "Abrir a sala": a página da sala só abre pelo código do QR, que a lista não traz.
- "Editar sala" abre outra folha: "Nome e tipo" (a janela de hoje) e os equipamentos com a edição do computador (incluir, tirar, ordem).
- Aba Prestadores em cartões: nome, "Responsável pela ronda", contato com o telefone tocável (`tel:`, só com 8 dígitos ou mais e sem ser data), código para copiar, senha ("Gerar senha" quando falta) e o ⋯ com as ações de hoje. Texto curto no topo e "+ Novo prestador".
