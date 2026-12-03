---
titulo: Como cadastrar um tipo de documento
resumo: Inclua um tipo de documento no catálogo da Legalização.
modulo: legalizacao
telas: [/admin/permissoes/catalogo-legalizacao]
ordem: 7
icone: novo-tipo
---
## O que é um tipo de documento

O tipo de documento é o modelo: o nome, a categoria e o que ele exige (validade, protocolo, evidência). Cada rede tem o seu catálogo: o da rede própria e o de Operações Especiais. Um tipo das duas redes aparece nos dois. Depois de cadastrar o tipo, cada unidade recebe o documento dela em **Cadastrar documento** (veja "Como cadastrar um documento"). Cadastrar o tipo não cria documento em nenhuma unidade.

Quem pode cadastrar e editar tipos: o Setor de Legalização, em qualquer rede, e quem administra a rede, nos tipos dela. Quem acompanha as duas redes escolhe o catálogo no seletor de rede, no alto da tela.

## Cadastrar

![Clique em Novo tipo de documento, preenchimento do nome, do código, da categoria, da área responsável e do Usado em, e o tipo aparecendo no catálogo com As duas redes](/ajuda/como-cadastrar-um-tipo-de-documento.webp)

1. No menu, abra **Legalização** e, dentro dela, **Catálogo de Legalização**.
2. Clique em **Novo tipo de documento**, acima da tabela **Tipos de documento**.
3. Preencha:
   - **Nome**: como o documento aparece em todas as telas (ex.: Licença Sanitária).
   - **Código**: um código interno, só com letras minúsculas, números e hífen (ex.: licenca-sanitaria). Não aparece para quem usa o catálogo e não pode ser mudado depois.
   - **Categoria**: em qual coluna do Mapa o documento entra (Regularização e licenciamento, Registros técnicos, Capacitação, Infraestrutura e sanitário, Equipamentos, Programas obrigatórios ou Resíduos).
   - **Área responsável**: quem cuida do documento, a **Legalização** ou a **coordenação da unidade** (em Operações Especiais, o **Ponto focal**).
   - **Usado em**: a rede do tipo, **Rede própria**, **Operações Especiais** ou **As duas redes**. Só aparecem as redes em que você pode cadastrar.
   - **Setor de apoio**: opcional. Pessoas desse setor também podem ser escolhidas como responsáveis pelos documentos deste tipo.
   - **Avisar no vencimento também o setor de apoio e o setor Legalização**: já vem marcado. Com ele, o alerta de vencimento chega também às pessoas do setor de apoio e, nos tipos em que a área responsável é a Legalização, ao Setor de Legalização. O setor de apoio passa a ver e comentar os documentos deste tipo em todas as unidades. Sem ele, o alerta vai só para os responsáveis do documento.
4. Em **Exigências**, marque o que o documento precisa ter: **Exige validade** e **Exige evidência** já vêm marcados; marque **Exige protocolo** se a renovação sempre passa por um órgão.
5. Marque **Permite múltiplas instâncias** quando a unidade tem vários documentos do mesmo tipo, um para cada item (ex.: a calibração de cada equipamento). Isso libera o cadastro em lote.
6. Clique em **Cadastrar tipo de documento**. Aparece o aviso "Tipo de documento cadastrado." e o tipo entra na tabela, como **Ativo**.

A antecedência do alerta (padrão de 60 dias) não fica neste formulário. Para mudar a de um tipo, fale com a administração do Atlas.

## Editar, ver o histórico e desativar

Na tabela **Tipos de documento**, em cada linha:

- **Editar**: muda o nome, a categoria, a área, a rede (**Usado em**), o setor de apoio, o aviso no vencimento e as exigências. O código não muda. Um tipo que já tem documentos numa rede não pode deixar de valer para ela.
- **Histórico**: mostra quem mudou o quê e quando.
- **Desativar**: o tipo deixa de aparecer no cadastro de documentos. Os documentos que já existem continuam. Para voltar, use **Ativar**.

Use os filtros **Categoria** e **Status**, acima da tabela, para encontrar um tipo.
