# RhythmWay • v0.13

*Find your rhythm. Your way.*

Uma ferramenta pessoal, simples e multiplataforma para reservar tempo na agenda e acompanhar hábitos. Uma atividade pode repetir todos os dias, de segunda a sexta ou apenas em dias selecionados, com hora, duração e lembrete.

**Piloto web:** https://diegooverride.github.io/routine/ — versão v0.13, pronta para testes de uso. Os builds Android/iOS foram exportados, mas a instalação, integração com calendário e notificações ainda precisam de validação em dispositivos físicos.

## O que faz

- Define nome, dias da semana, horário, duração e alerta.
- Calcula a próxima ocorrência futura; não cria uma rotina com início no passado.
- **Android/iOS:** solicita permissão do calendário do dispositivo, permite selecionar uma agenda editável (Google, iCloud ou local, conforme configurado) e cria eventos recorrentes com alarme. No Android, cada dia selecionado pode formar uma série semanal separada.
- **Web:** salva a rotina no navegador e permite baixar um arquivo iCalendar (.ics) com recorrência e VALARM. Importe o arquivo no Google Calendar ou Apple Calendar, escolhendo a agenda de destino. O horário é local; revise o lembrete no calendário após importar. Não há sincronização automática via OAuth nesta versão.
- Agenda em cinco modos (Lista, Dia, 3 dias, Semana e Mês); check-in manual e reversível; edição local com preservação do histórico e exclusão com escolha de manter ou apagar os registros. Editar/remover uma rotina não altera automaticamente uma série externa.
- Progresso mensal com contagens e taxa parcial, distribuição, colunas semanais, tendência em três meses e dicas locais. Exportação PNG do gráfico selecionado na **web**, sem nomes ou IDs das rotinas. A exportação de imagem no aplicativo nativo ainda não está disponível.
- Rotinas e histórico ficam no navegador/dispositivo, sem login, sincronização, backup remoto ou servidor. Limpar os dados do navegador, trocar de dispositivo ou usar outro perfil pode perder ou isolar o histórico. Não há API paga ou telemetria; a integração futura de IA está desativada.

## Histórico de evolução

A v0.8 separa Agenda e Progresso na navegação principal, mantém os cinco modos de calendário dentro de Agenda, compacta os cartões e melhora a rolagem do editor em viewports reduzidos pelo teclado. O painel mensal fica separado, com sua própria navegação. Não há mudanças no armazenamento das rotinas ou check-ins.

A v0.7 inclui marcação manual de ocorrências como feitas e desfazer, sem login, IA ou serviços externos. A visão Progresso apresenta rotinas distintas, ocorrências planejadas, concluídas, em aberto, sem registro em dias encerrados e ainda programadas no mês. A taxa registrada parcial usa as ocorrências cujo horário já chegou mais as conclusões antecipadas no dia; horários futuros não entram no denominador. Ausência de marcação não significa falha. Rotinas que atravessam a meia-noite permanecem em aberto até o fim previsto. O histórico fica em `rotinas:tracking:v1`; registros antigos sem data inicial recebem uma âncora de acompanhamento no primeiro uso, sem inventar passado. Ao remover, o usuário escolhe manter o histórico anterior e a conclusão de hoje (se registrada), ou apagar o histórico local daquela rotina. A remoção não apaga séries na agenda externa. Nenhum título ou dado de conclusão é enviado a outro serviço.

As dicas são sugestões locais e opcionais, não diagnóstico, previsão de comportamento ou recomendação personalizada por IA. Referências de design: [Harkin et al. (2016), monitoramento de progresso](https://pubmed.ncbi.nlm.nih.gov/26479070/); [Lally et al. (2010), repetição em contexto consistente e formação de hábitos](https://doi.org/10.1002/ejsp.674); [Gollwitzer & Sheeran (2006), planos se-então](https://doi.org/10.1016/S0065-2601(06)38002-1); [Breines & Chen (2012), autocompaixão e motivação](https://pubmed.ncbi.nlm.nih.gov/22645164/). Não é preciso seguir uma duração ou horário ideal; não há mudanças automáticas.

A v0.6 acrescenta visualizações Lista, Dia, 3 dias, Semana (domingo a sábado) e Mês. A agenda é uma projeção local das regras recorrentes, sem duplicar rotinas nem confirmar conclusão ou sincronização. Novas rotinas guardam a data da primeira ocorrência; registros anteriores sem data inicial são projetados a partir do dia atual, sem fabricar histórico. A lista mantém exportação e remoção do registro local, e a criação exibe as três opções de repetição em uma linha, com sete dias específicos em ordem domingo–sábado.

A v0.5 mantém cabeçalho e ação Nova rotina estáveis na mesma tela, centraliza o estado vazio e restringe a rolagem ao painel de rotinas em tamanhos normais. O editor abre como um painel inferior no celular; a página ainda pode rolar em telas muito pequenas ou com texto ampliado para manter todos os controles acessíveis.

A v0.4 reorganiza a tela inicial como um painel de rotinas: todas as rotinas salvas aparecem primeiro, agrupadas em Hoje e Próximos dias. O editor é aberto sob demanda pelo botão de nova rotina ou por uma sugestão que preenche apenas o rascunho. A duração oferece valores rápidos e a opção Outra, com 1–1440 minutos inteiros. A atualização mantém a mesma chave de armazenamento local, recorrência e exportação de calendário.

A v0.3 apresenta a identidade aprovada: símbolo W sinuoso ascendente, azul profundo, branco e ponta verde-água. Os vetores originais estão em `assets/brand/`. A atualização preserva as rotinas salvas e o comportamento anterior.

A v0.2 separa claramente salvar e importar, apresenta a próxima ocorrência, simplifica as opções de repetição e abre a lista de rotinas ao voltar ao app. O calendário é responsável por emitir o alerta e por editar ou eliminar a série. Nenhum serviço externo recebe dados do app. Na v0.2, acompanhamento de hábitos ainda não tinha sido implementado. A sincronização entre dispositivos, o compartilhamento social e o login continuam fora do piloto.

## Rodar

Requer Node.js LTS compatível com Expo SDK 58 (testado com Node 24).

```bash
npm ci
npm run web
```

Para Android/iOS com o módulo nativo de calendário, use uma development build (não depender do Expo Go):

```bash
npx expo run:android
# Em macOS com Xcode:
npx expo run:ios
```

iOS também pode ser compilado por EAS Build, conforme configuração e conta Apple do responsável. A integração utiliza o calendário do dispositivo e exige permissões; eventos Google/iCloud sincronizam por meio das contas configuradas no sistema. A entrega inclui código-fonte, não binários de loja.

## Qualidade

```bash
npm run typecheck
npm test
npm run build:web
npm run test:e2e
```

Instale o Chromium de teste com `npx playwright install chromium`, ou defina `CHROMIUM_PATH` para uma instalação local. Testes reais de integração com calendários Android/iOS dependem de um dispositivo/emulador autorizado e não são substituídos pelo build JavaScript.

## Decisões arquiteturais

- TypeScript + React Native + Expo: composição única da UI para web/Android/iOS.
- `src/routines.ts`: modelo, validação, cálculo de recorrência e exportação iCalendar, independente de UI.
- `src/calendar.ts`: adaptação de calendário nativo e exportação no navegador.
- `App.tsx`: tela única com formulário e lista local.
- AsyncStorage: persistência local.
- Não há autenticação, backend, banco remoto ou telemetria.

## Próximo passo (depois de validar o MVP)

Verificar em um Android e um iPhone com calendários de teste: leitura de 30 minutos seg–sex, exercício seg/qua/sex e Duolingo todos os dias. Durante o piloto web, validar criação e edição, consistência dos check-ins, importação .ics no Google Calendar/iCloud, taxa e gráficos, teclado e exportação PNG no iPhone e no Android. Acompanhar pelo menos sete dias de uso real antes de priorizar outras mudanças. Integração automática via OAuth, sincronização/backup, compartilhamento e IA remota são possibilidades futuras; não estão implementadas nem são necessárias para este piloto.

## Verificação desta entrega

- TypeScript: aprovado.
- 32 testes unitários aprovados (validação, recorrência, revisões de agenda, check-ins, métricas, arquivo iCalendar, modelos de gráficos e contrato de IA desativado).
- 32 testes web de ponta a ponta em viewport desktop e celular aprovados, incluindo criação, edição/exclusão, cinco modos de agenda, check-ins, progresso, reflow e downloads .ics/PNG. A simulação móvel não substitui o teclado/Safari de um iPhone físico.
- 16 testes de acompanhamento repetidos com fuso America/New_York, aprovados.
- Exportação de bundles JavaScript/Hermes: web, Android e iOS aprovadas. Isso não comprova instalação nativa ou disparo real de notificação, que devem ser verificados nos dispositivos.

## Hospedagem web para teste

A versão web é estática e não exige VPS. Na Vercel, importe este repositório e use o arquivo `vercel.json` (Node 24, `npm ci`, `npm run build:web`, saída `dist`). Para GitHub Pages, o branch `gh-pages` contém a exportação estática desta versão; ative Pages em Settings → Pages → Deploy from a branch → gh-pages → / (root). Para atualizar o build de Pages sob /routine, use `EXPO_PUBLIC_DEPLOY_BASE=/routine npm run build:web` e publique a exportação estática (incluindo .nojekyll). Não são necessários segredos nem banco de dados.

## Preparação opcional de IA — desativada

A interface `AdviceProvider.generate(input, signal?)` em `src/advice.ts` tem provider local determinístico, já usado pelas dicas, e adapter remoto opcional com transporte autenticado injetado. Nesta versão **não há login, backend, transporte ativo, chamadas ao provedor ou custo de IA**. O app funciona inteiramente com o provider local. O adapter falha fechado quando a flag ou URL não é válida, falta sessão ou consentimento explícito, o dispositivo está offline, ocorre timeout/cancelamento ou a resposta é inválida. Não há tentativas automáticas de repetição. O contrato remoto aceita apenas uma decisão estruturada entre ações permitidas; a mensagem é renderizada localmente, sem texto externo arbitrário.

- Cliente (.env.example): `EXPO_PUBLIC_INSIGHTS_AI_ENABLED=false` e `EXPO_PUBLIC_INSIGHTS_AI_URL=` são valores públicos, nunca segredos. Não colocar chaves, tokens ou credenciais no bundle ou em variáveis EXPO_PUBLIC.
- Futuro servidor (.env.example em `server/`): `AI_ENABLED=false`, `OPENAI_API_KEY=` (vazio), `AI_MODEL=gpt-6-luna` como placeholder configurável, sujeito à disponibilidade e decisão futura. Nenhum servidor está implementado ou publicado.
- Antes de ativar: implementar serviço HTTPS próprio, autenticação/autorização, opt-in revogável verificado no servidor, limites por conta e orçamento, política de retenção e logs sem dados sensíveis. O servidor deve validar novamente categoria genérica escolhida pelo usuário e campos numéricos agregados; nunca receber títulos, IDs de rotinas, notas, dados de agenda ou conteúdo bruto. A chave de provedor fica exclusivamente no servidor. Não aceitar chamadas anônimas nem confiar apenas na flag cliente.
- Os testes do adapter usam transporte mock; sem requisições reais ao provedor. A configuração pública sozinha não ativa IA sem a camada autenticada futura.


### v0.9 — editar rotinas sem reescrever o histórico
- Edite título, dias, horário, duração e lembrete pelo cartão (Detalhes → Editar rotina) ou pelo menu de uma ocorrência. Cancelar não grava. A rotina conserva seu ID e os check-ins por data.
- As revisões da programação ficam no mesmo registro local. Os dias passados e a ocorrência de hoje já iniciada ou marcada permanecem; a nova programação é aplicada às próximas ocorrências elegíveis. Antes de começar a atividade de hoje, é possível alterar sua programação para hoje.
- Editar/excluir não modifica eventos externos. A série antiga precisa ser atualizada/removida de forma manual antes de reimportar o arquivo .ics; nunca se confirma a importação automaticamente.
- A exclusão oferece manter ou apagar o histórico. Dicas adicionais reconhecem apenas alguns títulos simples de leitura, idiomas e movimento no próprio aparelho. Nada é enviado ao provedor remoto.


### v0.10 — melhorias de leitura no celular
- Seletor de calendário em lista vertical com ícone próprio para cada visão.
- Data e saudação antes da navegação Agenda/Progresso, com espaço consistente.
- Horários em uma linha sem cortar dígitos, com indicação separada da virada de dia.
- Marcar e desfazer conclusão em um controle quadrado no canto direito do cartão, com rótulo e estado acessíveis. A lógica de recorrência e o histórico não mudaram.


### v0.11 — ações unificadas e gráficos locais
- Todas as visualizações da agenda usam o mesmo menu de opções: edição, exportação .ics quando disponível, instruções, lembrete, próxima ocorrência e exclusão com escolha de histórico. Editar/excluir continua local e não modifica eventos externos.
- Controle de conclusão com área de toque de 48px e apenas um quadrado visível; navegação e CTA em formato de pílula.
- Gráfico semanal de ocorrências até agora (feitas, em aberto, sem registro), com futuras separadas; evolução dos três meses até o selecionado. Ambos usam a mesma contagem civil local dos totais, respeitam revisões/arquivamento e não atribuem 0% a meses sem denominador.


### v0.12 — cartões compactos e exportação de gráficos
- Check-in à esquerda, horário em uma linha, título e metadados centrais, reticências no canto direito com as mesmas ações da agenda.
- Resumo mensal compacto, três abas exclusivas: Distribuição (composição de todas as planejadas, inclusive futuras), Semanas (colunas empilhadas das elegíveis), Evolução (taxa dos três meses, com ausência indicada por —).
- Exporta PNG do gráfico selecionado no navegador, gerado localmente com Canvas (1080 px de largura, altura conforme gráfico), título, período, legenda, valores e identidade RhythmWay. Não contém nomes/IDs de atividades nem faz requisição externa. Downloads dependem do suporte do navegador. A exportação de imagens no app nativo não está implementada; use a versão web.


### v0.13 — gráficos mais leves
- Reticências do cartão ligeiramente elevadas sem reduzir alvo de toque.
- Distribuição e colunas semanais com formas arredondadas, legenda mais leve e escala visual de 0–100%. Evolução em linha com pontos proporcionais, sem ligar meses sem dados.
- A imagem PNG acompanha os estilos e valores do gráfico exibido; nenhum dado de rotina é enviado para fora do aparelho. Dicas e demais fluxos permanecem como antes.
