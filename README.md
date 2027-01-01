# RhythmWay • v0.6

*Find your rhythm. Your way.*

Uma ferramenta pessoal, simples e multiplataforma para reservar tempo na agenda. Uma atividade pode repetir todos os dias, de segunda a sexta ou apenas em dias selecionados, com hora, duração e lembrete.

## O que faz

- Define nome, dias da semana, horário, duração e alerta.
- Calcula a próxima ocorrência futura; não cria uma rotina com início no passado.
- **Android/iOS:** solicita permissão do calendário do dispositivo, permite selecionar uma agenda editável (Google, iCloud ou local, conforme configurado) e cria eventos recorrentes com alarme. No Android, cada dia selecionado pode formar uma série semanal separada.
- **Web:** salva a rotina no navegador e permite baixar um arquivo iCalendar (.ics) com recorrência e VALARM. Importe o arquivo no Google Calendar ou Apple Calendar, escolhendo a agenda de destino. O horário é local; revise o lembrete no calendário após importar. Não há sincronização automática via OAuth nesta versão.
- Guarda apenas os registros de rotinas localmente, sem login nem servidor. Remover um registro local não exclui uma série já criada na agenda.

A v0.6 acrescenta visualizações Lista, Dia, 3 dias, Semana (domingo a sábado) e Mês. A agenda é uma projeção local das regras recorrentes, sem duplicar rotinas nem confirmar conclusão ou sincronização. Novas rotinas guardam a data da primeira ocorrência; registros anteriores sem data inicial são projetados a partir do dia atual, sem fabricar histórico. A lista mantém exportação e remoção da série, e a criação exibe as três opções de repetição em uma linha, com sete dias específicos em ordem domingo–sábado.

A v0.5 mantém cabeçalho e ação Nova rotina estáveis na mesma tela, centraliza o estado vazio e restringe a rolagem ao painel de rotinas em tamanhos normais. O editor abre como um painel inferior no celular; a página ainda pode rolar em telas muito pequenas ou com texto ampliado para manter todos os controles acessíveis.

A v0.4 reorganiza a tela inicial como um painel de rotinas: todas as rotinas salvas aparecem primeiro, agrupadas em Hoje e Próximos dias. O editor é aberto sob demanda pelo botão de nova rotina ou por uma sugestão que preenche apenas o rascunho. A duração oferece valores rápidos e a opção Outra, com 1–1440 minutos inteiros. A atualização mantém a mesma chave de armazenamento local, recorrência e exportação de calendário.

A v0.3 apresenta a identidade aprovada: símbolo W sinuoso ascendente, azul profundo, branco e ponta verde-água. Os vetores originais estão em `assets/brand/`. A atualização preserva as rotinas salvas e o comportamento anterior.

A v0.2 separa claramente salvar e importar, apresenta a próxima ocorrência, simplifica as opções de repetição e abre a lista de rotinas ao voltar ao app. O calendário é responsável por emitir o alerta e por editar ou eliminar a série. Nenhum serviço externo recebe dados do app. Sincronização de registros entre dispositivos, acompanhamento de hábitos, compartilhamento e login estão fora do MVP.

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

Verificar em um Android e um iPhone com calendários de teste: leitura de 30 minutos seg–sex, exercício seg/qua/sex e Duolingo todos os dias. Depois decidir se precisamos integrar a web automaticamente por Google OAuth, editar séries no app ou sincronizar as rotinas entre dispositivos. Hábitos, métricas e compartilhamento ficam para uma evolução futura.

## Verificação desta entrega

- TypeScript: aprovado.
- Testes da lógica (validação, próxima ocorrência, arquivo iCalendar): aprovados.
- Testes web de ponta a ponta em viewport desktop e celular: aprovados (criação, recorrência, download e persistência).
- Exportação de bundles JavaScript/Hermes: web, Android e iOS aprovadas. Isso não comprova instalação nativa ou disparo real de notificação, que devem ser verificados nos dispositivos.

## Hospedagem web para teste

A versão web é estática e não exige VPS. Na Vercel, importe este repositório e use o arquivo `vercel.json` (Node 24, `npm ci`, `npm run build:web`, saída `dist`). Para GitHub Pages, o branch `gh-pages` contém a exportação estática desta versão; ative Pages em Settings → Pages → Deploy from a branch → gh-pages → / (root). Reexporte o build para atualizar essa hospedagem. Não são necessários segredos nem banco de dados.
