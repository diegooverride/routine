import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
test('cria rotina recorrente, exporta sem duplicar e exibe status real', async({page},info)=>{
  const press=async(name:string)=>{const target=page.getByRole('button',{name,exact:true}); if(info.project.name==='mobile')await target.tap();else await target.click();};
  await page.goto('/');
  await expect(page.getByText('RhythmWay',{exact:true})).toBeVisible();
  await expect(page.getByText('Find your rhythm. Your way.',{exact:true})).toBeVisible();
  await expect(page.getByLabel('Símbolo RhythmWay no rodapé',{exact:true})).toBeVisible();
  await expect(page.getByText('Minhas rotinas')).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Atividade'})).toHaveCount(0);
  await expect(page.getByText('Seu primeiro passo começa aqui.')).toBeVisible();
  await press('+ Nova rotina');
  await press('Salvar rotina');
  await expect(page.getByText('Dê um nome para a atividade.')).toBeVisible();
  await page.getByRole('textbox',{name:'Atividade'}).fill('Ler um livro');
  await press('Dias específicos');
  await press('Terça');
  await press('Quinta');
  await page.getByRole('textbox',{name:'Horário'}).fill('1900');
  await expect(page.getByRole('textbox',{name:'Horário'})).toHaveValue('19:00');
  await press('30 min');
  await press('10 min antes');
  await press('Salvar rotina');
  await expect(page.getByText('Salva no aparelho · falta adicionar à agenda')).toBeVisible();
  await expect(page.getByRole('button',{name:'+ Nova rotina'})).toBeVisible();
  await press('Opções de Ler um livro');
  const [download]=await Promise.all([page.waitForEvent('download'),press('Adicionar à minha agenda (.ics)')]);
  expect(download.suggestedFilename()).toBe('rotina-ler-um-livro.ics');
  const contents=await readFile((await download.path())!,'utf8');
  expect(contents).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR');
  expect(contents).toContain('TRIGGER:-PT10M');
  await expect(page.getByText('Arquivo preparado · importação não confirmada')).toBeVisible();
  const [again]=await Promise.all([page.waitForEvent('download'),press('Baixar .ics novamente')]);
  expect(again.suggestedFilename()).toBe('rotina-ler-um-livro.ics');
  await expect(page.getByRole('heading',{name:'Ler um livro',exact:true})).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('heading',{name:'Ler um livro',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'+ Nova rotina'})).toBeVisible();
  await press('+ Nova rotina');
  await expect(page.getByRole('textbox',{name:'Atividade'})).toBeVisible();
});

test('sugestões editáveis, duração personalizada e cancelamento seguro', async({page},info)=>{
  const press=async(name:string)=>{const target=page.getByRole('button',{name,exact:true});if(info.project.name==='mobile')await target.tap();else await target.click();};
  await page.goto('/');
  await expect(page.getByText('Seu ritmo, hoje.')).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Atividade'})).toHaveCount(0);
  await press('Usar sugestão: Movimento');
  await expect(page.getByRole('dialog',{name:'Nova rotina'})).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Atividade'})).toHaveValue('Fazer exercícios');
  await expect(page.getByRole('button',{name:'20 min',exact:true})).toHaveAttribute('aria-pressed','true');
  await press('Cancelar criação');
  await expect(page.getByRole('textbox',{name:'Atividade'})).toHaveCount(0);
  await expect(page.getByText('Seu primeiro passo começa aqui.')).toBeVisible();
  await press('Usar sugestão: Idiomas');
  await expect(page.getByRole('textbox',{name:'Atividade'})).toHaveValue('Praticar Duolingo');
  await press('Outra');
  const custom=page.getByRole('textbox',{name:'Duração personalizada (minutos)'});
  for (const raw of ['', '0', '2.5', '1441']){
    await custom.fill(raw);
    await press('Salvar rotina');
    await expect(page.getByText('Informe uma duração inteira de 1 a 1440 minutos.')).toBeVisible();
    await expect(custom).toBeVisible();
  }
  await press('45 min');
  await expect(custom).toHaveCount(0);
  await press('Outra');
  await expect(custom).toHaveValue('45');
  await custom.fill('25');
  await expect(page.getByText(/PRIMEIRA OCORRÊNCIA/)).toBeVisible();
  await expect(page.getByText(/· 25 min$/)).toBeVisible();
  await press('Salvar rotina');
  await expect(page.getByRole('textbox',{name:'Atividade'})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Praticar Duolingo',exact:true})).toBeVisible();
  await expect(page.getByText('Todos os dias · 25 min')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('textbox',{name:'Atividade'})).toHaveCount(0);
  await expect(page.getByText('Todos os dias · 25 min')).toBeVisible();
  await press('Opções de Praticar Duolingo');
  const [download]=await Promise.all([page.waitForEvent('download'),press('Adicionar à minha agenda (.ics)')]);
  const contents=await readFile((await download.path())!,'utf8');
  expect(contents).toMatch(/DTSTART:\d{8}T190000/);
  expect(contents).toMatch(/DTEND:\d{8}T192500/);
  expect(contents).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA,SU');
});
test('preserva registros anteriores e mantém todas as rotinas visíveis', async({page},info)=>{
  const press=async(name:string)=>{const target=page.getByRole('button',{name,exact:true});if(info.project.name==='mobile')await target.tap();else await target.click();};
  await page.goto('/');
  await page.evaluate(()=>{
    const today=new Date().getDay(), tomorrow=(today+1)%7;
    localStorage.setItem('rotinas:v1',JSON.stringify([
      {id:'v03-first',title:'Rotina anterior hoje',days:[today],time:'08:00',duration:30,reminder:5,exported:true},
      {id:'v03-other',title:'Rotina anterior depois',days:[tomorrow],time:'09:00',duration:45,reminder:10,exported:false}
    ]));
  });
  await page.reload();
  await expect(page.getByRole('heading',{name:'Hoje',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Próximos dias',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Rotina anterior hoje',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Rotina anterior depois',exact:true})).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Atividade'})).toHaveCount(0);
  await press('Opções de Rotina anterior hoje');
  await expect(page.getByRole('button',{name:'Baixar .ics novamente',exact:true})).toBeVisible();
  await press('Opções de Rotina anterior hoje');
  await press('Opções de Rotina anterior depois');
  await press('Remover do RhythmWay');
  await press('Cancelar remoção');
  await expect(page.getByRole('heading',{name:'Rotina anterior depois',exact:true})).toBeVisible();
  await press('Remover do RhythmWay');
  await press('Remover e manter histórico');
  await expect(page.getByRole('heading',{name:'Rotina anterior depois',exact:true})).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading',{name:'Rotina anterior hoje',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Rotina anterior depois',exact:true})).toHaveCount(0);
});

test('painel vazio cabe em uma tela e apenas a lista longa rola',async({page},info)=>{
  const sizes=info.project.name==='mobile'?[[360,640],[390,844]]:[[1280,900]];
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    await page.goto('/');
    await page.evaluate(()=>localStorage.removeItem('rotinas:v1'));
    await page.reload();
    const panel=page.getByTestId('routine-scroll');
    await expect(page.getByTestId('dashboard-viewport')).toBeVisible();
    await expect(page.getByTestId('empty-state')).toBeVisible();
    await expect(page.getByRole('button',{name:'+ Nova rotina',exact:true})).toBeVisible();
    await expect(page.getByRole('button',{name:'Usar sugestão: Idiomas',exact:true})).toBeVisible();
    const emptyMetrics=await panel.evaluate(e=>({client:e.clientHeight,scroll:e.scrollHeight}));
    expect(emptyMetrics.scroll).toBeLessThanOrEqual(emptyMetrics.client+2);
    const fixed=async()=>page.evaluate(()=>({viewport:innerHeight,doc:document.documentElement.scrollHeight,
      header:document.querySelector('[data-testid="dashboard-header"]')?.getBoundingClientRect().top,
      footer:document.querySelector('[data-testid="dashboard-footer"]')?.getBoundingClientRect().bottom,
      pageY:scrollY}));
    const before=await fixed();
    expect(before.doc).toBeLessThanOrEqual(before.viewport+1);
    expect(before.footer).toBeLessThanOrEqual(before.viewport+1);
    await page.evaluate(()=>{
      const day=new Date().getDay();
      localStorage.setItem('rotinas:v1',JSON.stringify(Array.from({length:12},(_,i)=>({
        id:'layout-'+i,title:'Rotina '+(i+1),days:[day],time:String(i+7).padStart(2,'0')+':00',duration:30,reminder:5,exported:false
      }))));
    });
    await page.reload();
    await expect(page.getByRole('heading',{name:'Rotina 1',exact:true})).toBeVisible();
    const populated=await panel.evaluate(e=>({client:e.clientHeight,scroll:e.scrollHeight}));
    expect(populated.scroll).toBeGreaterThan(populated.client+100);
    const start=await fixed();
    await panel.evaluate(e=>{e.scrollTop=e.scrollHeight;});
    await expect.poll(()=>panel.evaluate(e=>e.scrollTop)).toBeGreaterThan(100);
    const after=await fixed();
    expect(after.header).toBeCloseTo(start.header!,0);
    expect(after.footer).toBeCloseTo(start.footer!,0);
    expect(after.pageY).toBe(0);
    expect(after.doc).toBeLessThanOrEqual(after.viewport+1);
    const last=await page.getByRole('button',{name:'Opções de Rotina 12',exact:true}).boundingBox();
    const box=await panel.boundingBox();
    expect(last!.y).toBeGreaterThanOrEqual(box!.y-1);
    expect(last!.y+last!.height).toBeLessThanOrEqual(box!.y+box!.height+1);
    const create=page.getByRole('button',{name:'+ Nova rotina',exact:true});
    await create.click();
    const sheet=page.getByTestId('routine-editor-sheet');
    await expect(sheet).toBeVisible();
    const sheetBox=await sheet.boundingBox();
    if(info.project.name==='mobile'){
      expect(sheetBox!.y).toBeGreaterThan(0);
      expect(sheetBox!.y+sheetBox!.height).toBeCloseTo(height,0);
    }
    const save=page.getByRole('button',{name:'Salvar rotina',exact:true});
    await expect(save).toBeVisible();
    const saveBox=await save.boundingBox();
    expect(saveBox!.y+saveBox!.height).toBeLessThanOrEqual(height+1);
    if(info.project.name==='desktop'){
      for(let i=0;i<28;i++){await page.keyboard.press('Tab');expect(await page.evaluate(()=>!!document.activeElement?.closest('[role="dialog"]'))).toBeTruthy();}
      await page.keyboard.press('Escape');
      await expect(sheet).toHaveCount(0);
      await expect(create).toBeFocused();
    }else{
      await page.getByRole('button',{name:'Cancelar criação',exact:true}).tap();
      await expect(sheet).toHaveCount(0);
    }
  }
});
test('tela pequena mantém rolagem acessível e ação alcançável',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto('/');
  const fallback=page.getByTestId('dashboard-fallback');
  await expect(fallback).toBeVisible();
  await expect(page.getByTestId('empty-state')).toBeVisible();
  const create=page.getByRole('button',{name:'+ Nova rotina',exact:true});
  await create.scrollIntoViewIfNeeded();
  await create.click();
  await expect(page.getByRole('dialog',{name:'Nova rotina'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Salvar rotina',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Cancelar criação',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Nova rotina'})).toHaveCount(0);
});

test('agenda alterna cinco visões, navega períodos e não duplica registros',async({page},info)=>{
  await page.clock.setFixedTime(new Date('2027-01-01T12:00:00Z'));
  if(info.project.name==='mobile')await page.setViewportSize({width:360,height:640});
  const press=async(name:string)=>{const b=page.getByRole('button',{name,exact:true});if(info.project.name==='mobile')await b.tap();else await b.click();};
  const choose=async(label:string)=>{if(label==='Progresso'){await page.getByRole('button',{name:'Progresso',exact:true}).click();return;} await page.getByRole('button',{name:'Agenda',exact:true}).click();const toggle=page.getByTestId('routine-view-toggle');if(await toggle.getAttribute('aria-label')==='Visualização atual: '+label)return;await toggle.click();await page.getByTestId('routine-view-options').getByRole('button',{name:label,exact:true}).click();};
  const count=()=>page.getByTestId('agenda-occurrence').count();
  await page.goto('/');
  await page.evaluate(()=>localStorage.setItem('rotinas:v1',JSON.stringify([
    {id:'daily',title:'Idiomas diários',days:[0,1,2,3,4,5,6],time:'07:00',duration:15,reminder:5,startsOn:'2026-12-30'},
    {id:'legacy',title:'Leitura legado',days:[1,2,3,4,5],time:'08:00',duration:30,reminder:5,exported:true},
    {id:'weekend',title:'Caminhada fim de semana',days:[0,6],time:'09:00',duration:25,reminder:5,startsOn:'2027-01-02'},
    {id:'future',title:'Rotina noturna',days:[1],time:'22:30',duration:105,reminder:10,startsOn:'2027-01-04'}
  ])));
  await page.reload();
  await expect(page.getByTestId('routine-view-toggle')).toHaveAccessibleName('Visualização atual: Lista');
  await expect(page.getByLabel('4 rotinas cadastradas',{exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Leitura legado',exact:true})).toBeVisible();
  await choose('Dia');await expect(page.getByTestId('agenda-day')).toHaveCount(1);
  await expect.poll(count).toBe(2);
  await expect(page.locator('[data-testid^="completion-"]')).toHaveCount(2);
  await press('Período anterior');
  await expect.poll(count).toBe(1);
  await expect(page.getByRole('heading',{name:'Leitura legado',exact:true})).toHaveCount(0);
  await press('Período anterior');await press('Período anterior');
  await expect.poll(count).toBe(0);
  await expect(page.getByText('Sem projeções registradas nesta data.')).toBeVisible();
  await press('Ir para hoje');await expect.poll(count).toBe(2);
  await press('Próximo período');await expect.poll(count).toBe(2);
  await expect(page.getByTestId('agenda-occurrence').getByRole('heading',{name:'Caminhada fim de semana',exact:true})).toHaveCount(1);
  await press('Ir para hoje');await choose('3 dias');await expect(page.getByTestId('agenda-day')).toHaveCount(3);await expect.poll(count).toBe(6);
  await choose('Semana');await expect(page.getByTestId('agenda-day')).toHaveCount(7);await expect.poll(count).toBe(6);
  await press('Próximo período');await expect(page.getByTestId('agenda-occurrence').getByRole('heading',{name:'Rotina noturna',exact:true})).toHaveCount(1);
  await expect(page.getByText('até 00:15',{exact:true})).toBeVisible();
  await press('Ir para hoje');await choose('Mês');
  await expect(page.getByTestId('month-grid')).toBeVisible();
  await expect(page.getByTestId('calendar-date-2027-01-01')).toHaveAttribute('aria-pressed','true');
  await expect(page.getByTestId('calendar-date-2027-01-02')).toHaveAccessibleName(/2 ocorrências previstas/);
  await page.getByTestId('calendar-date-2027-01-02').click();
  await expect(page.getByTestId('calendar-date-2027-01-02')).toHaveAttribute('aria-pressed','true');
  await expect.poll(count).toBe(2);
  await press('Próximo período');await expect(page.getByTestId('calendar-period')).toContainText(/fevereiro/i);
  await press('Período anterior');await expect(page.getByTestId('calendar-date-2027-01-02')).toHaveAttribute('aria-pressed','true');
  await press('Ir para hoje');await expect(page.getByTestId('calendar-date-2027-01-01')).toHaveAttribute('aria-pressed','true');
  await choose('Lista');
  await expect(page.getByRole('heading',{name:'Rotina noturna',exact:true})).toBeVisible();
  await expect(page.getByLabel('4 rotinas cadastradas',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('rotinas:v1')!).length)).toBe(4);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth+1));
  await page.reload();await expect(page.getByTestId('routine-view-toggle')).toHaveAccessibleName('Visualização atual: Lista');
});
test('repetição mantém três ações na linha e sete dias de domingo a sábado',async({page},info)=>{
  await page.clock.setFixedTime(new Date('2027-01-01T12:00:00Z'));
  if(info.project.name==='mobile')await page.setViewportSize({width:360,height:640});
  await page.goto('/');
  await page.getByRole('button',{name:'+ Nova rotina',exact:true}).click();
  const repeat=page.getByTestId('repeat-options');
  const positions=await repeat.getByRole('button').evaluateAll(buttons=>buttons.map(b=>({top:b.getBoundingClientRect().top,width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height})));
  expect(positions).toHaveLength(3);
  expect(Math.max(...positions.map(b=>b.top))-Math.min(...positions.map(b=>b.top))).toBeLessThan(2);
  for(const b of positions)expect(b.height).toBeGreaterThanOrEqual(48);
  await page.getByRole('button',{name:'Dias específicos',exact:true}).click();
  const days=page.getByTestId('specific-days');
  const controls=await days.getByRole('button').evaluateAll(buttons=>buttons.map(b=>({name:b.getAttribute('aria-label'),width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height})));
  expect(controls.map(b=>b.name)).toEqual(['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado']);
  for(const b of controls){expect(b.width).toBeGreaterThanOrEqual(43.5);expect(b.height).toBeGreaterThanOrEqual(48);}
  for(const name of ['Segunda','Terça','Quarta','Quinta','Sexta'])await days.getByRole('button',{name,exact:true}).click();
  await days.getByRole('button',{name:'Domingo',exact:true}).click();
  await days.getByRole('button',{name:'Sábado',exact:true}).click();
  await expect(days.getByRole('button',{name:'Domingo',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('textbox',{name:'Atividade'}).fill('Fim de semana');
  await page.getByRole('button',{name:'Outra',exact:true}).click();
  await page.getByRole('textbox',{name:'Duração personalizada (minutos)'}).fill('25');
  await page.getByRole('button',{name:'Salvar rotina',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Fim de semana',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('rotinas:v1')!)[0].startsOn)).toBe('2027-01-02');
  await page.getByRole('button',{name:'Opções de Fim de semana',exact:true}).click();
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Adicionar à minha agenda (.ics)',exact:true}).click()]);
  const content=await readFile((await download.path())!,'utf8');
  expect(content).toContain('RRULE:FREQ=WEEKLY;BYDAY=SA,SU');
  expect(content).toMatch(/DTEND:\d{8}T082500/);
});

test('check-ins locais são reversíveis, persistem e alimentam progresso mensal real',async({page},info)=>{
  await page.clock.setFixedTime(new Date('2027-01-03T15:00:00Z'));
  if(info.project.name==='mobile')await page.setViewportSize({width:360,height:640});
  const choose=async(label:string)=>{if(label==='Progresso'){await page.getByRole('button',{name:'Progresso',exact:true}).click();return;} await page.getByRole('button',{name:'Agenda',exact:true}).click();const toggle=page.getByTestId('routine-view-toggle');if(await toggle.getAttribute('aria-label')==='Visualização atual: '+label)return;await toggle.click();await page.getByTestId('routine-view-options').getByRole('button',{name:label,exact:true}).click();};
  const metric=async(id:string,value:string)=>expect(page.getByTestId('progress-'+id)).toHaveText(value);
  await page.goto('/');
  await page.evaluate(()=>localStorage.setItem('rotinas:v1',JSON.stringify([
    {id:'daily',title:'Leitura diária',days:[0,1,2,3,4,5,6],time:'08:00',duration:30,reminder:5,startsOn:'2027-01-01'},
    {id:'late',title:'Estudo noturno',days:[0,1,2,3,4,5,6],time:'22:30',duration:30,reminder:5,startsOn:'2027-01-01'}
  ])));
  await page.reload();
  const todayDaily=page.getByTestId('completion-daily-2027-01-03'),todayLate=page.getByTestId('completion-late-2027-01-03');
  await expect(todayDaily).toHaveAttribute('aria-pressed','false');
  await todayDaily.click();await expect(todayDaily).toHaveAttribute('aria-pressed','true');
  await todayLate.click();await expect(todayLate).toHaveAttribute('aria-pressed','true');
  await choose('Progresso');await metric('planned-routines','2');await metric('planned','62');await metric('completed','2');
  await metric('open','0');await metric('unrecorded','4');await metric('future','56');await metric('rate','33%');
  await page.getByRole('button',{name:'Dispensar dica',exact:true}).click();
  await expect(page.getByText('Uma ideia para seu ritmo',{exact:true})).toHaveCount(0);
  await choose('Lista');await todayLate.click();await expect(todayLate).toHaveAttribute('aria-pressed','false');
  await choose('Dia');await page.getByRole('button',{name:'Período anterior',exact:true}).click();
  const yesterday=page.getByTestId('completion-daily-2027-01-02');
  await yesterday.click();await expect(yesterday).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Ir para hoje',exact:true}).click();
  await page.getByRole('button',{name:'Próximo período',exact:true}).click();
  await expect(page.locator('[data-testid^="completion-"]')).toHaveCount(0);
  await page.reload();await expect(todayDaily).toHaveAttribute('aria-pressed','true');
  await expect(todayLate).toHaveAttribute('aria-pressed','false');
  await choose('Progresso');await metric('completed','2');await metric('unrecorded','3');await metric('future','57');await metric('rate','40%');
  await page.getByRole('button',{name:'Período anterior',exact:true}).click();await expect(page.getByText('Nenhuma rotina prevista neste mês.',{exact:true})).toBeVisible();await metric('rate','—');
  await page.getByRole('button',{name:'Ir para este mês',exact:true}).click();
  await page.getByRole('button',{name:'Próximo período',exact:true}).click();await metric('future','56');await metric('rate','—');
  await page.getByRole('button',{name:'Ir para este mês',exact:true}).click();
  await choose('Lista');
  await page.getByRole('button',{name:'Opções de Leitura diária',exact:true}).click();
  await page.getByRole('button',{name:'Remover do RhythmWay',exact:true}).click();
  await page.getByRole('button',{name:'Remover e manter histórico',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Leitura diária',exact:true})).toHaveCount(0);
  await choose('Progresso');await metric('planned','34');await metric('completed','2');await metric('unrecorded','3');
  await expect(page.getByText(/histórico de 1 rotina removida está incluído/)).toBeVisible();
  await choose('Lista');await todayLate.click();await expect(todayLate).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Opções de Estudo noturno',exact:true}).click();
  await page.getByRole('button',{name:'Remover do RhythmWay',exact:true}).click();
  await page.getByRole('button',{name:'Remover e apagar histórico',exact:true}).click();
  await expect(page.getByTestId('empty-state')).toBeVisible();
  await page.reload();await choose('Progresso');await metric('planned','3');await metric('completed','2');await metric('unrecorded','1');await metric('future','0');await metric('rate','67%');
  const stored=await page.evaluate(()=>({routines:JSON.parse(localStorage.getItem('rotinas:v1')!),tracking:JSON.parse(localStorage.getItem('rotinas:tracking:v1')!)}));
  expect(stored.routines).toHaveLength(0);expect(Object.keys(stored.tracking.completed).sort()).toEqual(['daily@2027-01-02','daily@2027-01-03']);expect(stored.tracking.archives).toHaveLength(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth+1));
});
test('âncora local de registros legados persiste entre dias sem inventar histórico',async({page})=>{
  await page.clock.setFixedTime(new Date('2027-01-10T15:00:00Z'));
  await page.goto('/');
  await page.evaluate(()=>localStorage.setItem('rotinas:v1',JSON.stringify([{id:'legacy-tracking',title:'Rotina antiga',days:[0,1,2,3,4,5,6],time:'08:00',duration:30,reminder:5}])));
  await page.reload();await page.getByTestId('completion-legacy-tracking-2027-01-10').click();
  await expect(page.getByTestId('completion-legacy-tracking-2027-01-10')).toHaveAttribute('aria-pressed','true');
  await page.clock.setFixedTime(new Date('2027-01-12T15:00:00Z'));await page.reload();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('rotinas:tracking:v1')!).anchors['legacy-tracking'])).toBe('2027-01-10');
  await page.getByRole('button',{name:'Progresso',exact:true}).click();
  await expect(page.getByTestId('progress-planned')).toHaveText('22');
  await expect(page.getByTestId('progress-completed')).toHaveText('1');
  await expect(page.getByTestId('progress-open')).toHaveText('1');
  await expect(page.getByTestId('progress-unrecorded')).toHaveText('1');
  await expect(page.getByTestId('progress-rate')).toHaveText('33%');
});

test('Agenda e Progresso têm navegação independente',async({page},info)=>{
  await page.clock.setFixedTime(new Date('2027-01-03T15:00:00Z'));
  if(info.project.name==='mobile')await page.setViewportSize({width:360,height:640});
  await page.goto('/');
  const agenda=page.getByRole('button',{name:'Agenda',exact:true}),progress=page.getByRole('button',{name:'Progresso',exact:true});
  await expect(agenda).toHaveAttribute('aria-pressed','true');
  const toggle=page.getByTestId('routine-view-toggle');
  await toggle.click();await expect(page.getByTestId('routine-view-options').getByRole('button')).toHaveCount(5);
  await page.getByTestId('routine-view-options').getByRole('button',{name:'Semana',exact:true}).click();
  await page.getByRole('button',{name:'Próximo período',exact:true}).click();
  const period=await page.getByTestId('calendar-period').innerText();
  await progress.click();await expect(progress).toHaveAttribute('aria-pressed','true');await expect(toggle).toHaveCount(0);
  await expect(page.getByText('Progresso mensal',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Próximo período',exact:true}).click();
  const progressPeriod=await page.getByTestId('calendar-period').innerText();
  await agenda.click();await expect(toggle).toHaveAccessibleName('Visualização atual: Semana');
  await expect(page.getByTestId('calendar-period')).toHaveText(period);
  await progress.click();await expect(page.getByTestId('calendar-period')).toHaveText(progressPeriod);
  await agenda.click();await toggle.click();await page.keyboard.press('Escape');
  await expect(page.getByTestId('routine-view-options')).toHaveCount(0);
});

test('editor preserva foco e salva com altura reduzida pelo teclado',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/');
  await page.getByRole('button',{name:'+ Nova rotina',exact:true}).click();
  const title=page.getByRole('textbox',{name:'Atividade'});
  await title.fill('Rotina com teclado');
  await page.setViewportSize({width:390,height:440});
  await expect(title).toBeFocused();await expect(title).toHaveValue('Rotina com teclado');
  await page.setViewportSize({width:390,height:320});
  await expect(title).toBeFocused();
  const body=page.getByTestId('routine-editor-scroll');
  const save=body.getByRole('button',{name:'Salvar rotina',exact:true});
  await expect(save).toHaveCount(1);
  await body.getByRole('button',{name:'Outra',exact:true}).click();
  const custom=page.getByRole('textbox',{name:'Duração personalizada (minutos)'});
  await expect(custom).toHaveAttribute('inputmode','numeric');
  await custom.fill('0');await save.click();
  await expect(page.getByText('Informe uma duração inteira de 1 a 1440 minutos.')).toBeVisible();
  await custom.fill('25');await save.click();
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByRole('heading',{name:'Rotina com teclado',exact:true})).toBeVisible();
  await expect(page.getByText(/25 min$/)).toBeVisible();
});

test('editar rotina mantém histórico, identidade, aviso externo e novas ocorrências',async({page},info)=>{
  await page.clock.setFixedTime(new Date('2027-01-03T15:00:00Z'));
  if(info.project.name==='mobile')await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.evaluate(()=>localStorage.setItem('rotinas:v1',JSON.stringify([{id:'editme',title:'Leitura anterior',days:[0,1,2,3,4,5,6],time:'08:00',duration:30,reminder:5,startsOn:'2027-01-01',exported:true}])));
  await page.reload();
  const completion=page.getByTestId('completion-editme-2027-01-03');
  await completion.click();
  const details=()=>page.getByRole('button',{name:'Opções de Leitura anterior',exact:true});
  await details().click();await page.getByRole('button',{name:'Editar rotina',exact:true}).click();
  const editor=page.getByRole('dialog',{name:'Editar rotina'}),title=page.getByRole('textbox',{name:'Atividade'});
  await expect(editor).toBeVisible();await expect(title).toHaveValue('Leitura anterior');
  await expect(page.getByRole('textbox',{name:'Horário'})).toHaveValue('08:00');
  await title.fill('Rascunho');await page.getByRole('button',{name:'Cancelar edição'}).click();
  await expect(completion).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Editar rotina',exact:true}).click();
  await title.fill('Leitura revisada');await page.getByRole('button',{name:'Segunda a sexta',exact:true}).click();
  await page.getByRole('textbox',{name:'Horário'}).fill('0930');
  await page.getByRole('button',{name:'Outra',exact:true}).click();
  await page.getByRole('textbox',{name:'Duração personalizada (minutos)'}).fill('25');
  await page.getByRole('button',{name:'10 min antes',exact:true}).click();
  await page.getByRole('button',{name:'Salvar alterações',exact:true}).click();
  await expect(completion).toHaveAttribute('aria-pressed','true');
  await expect(page.getByText('Agenda anterior não atualizada',{exact:true})).toBeVisible();
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Baixar .ics atualizado',exact:true}).click()]);
  const contents=await readFile((await download.path())!,'utf8');
  expect(contents).toContain('UID:editme@rotinas.local');expect(contents).toContain('DTSTART:20270104T093000');
  expect(contents).toContain('DTEND:20270104T095500');expect(contents).toContain('TRIGGER:-PT10M');
  await page.reload();await expect(completion).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('rotinas:v1')!).map((r:any)=>[r.id,r.title,r.revisions.length]))).toEqual([['editme','Leitura revisada',1]]);
  await page.getByRole('button',{name:'Progresso',exact:true}).click();
  await expect(page.getByTestId('progress-completed')).toHaveText('1');await expect(page.getByTestId('progress-unrecorded')).toHaveText('2');
  await page.getByRole('button',{name:'Agenda',exact:true}).click();await page.getByTestId('routine-view-toggle').click();
  await page.getByTestId('routine-view-options').getByRole('button',{name:'Dia',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Leitura anterior',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Próximo período',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Leitura revisada',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Opções de Leitura revisada',exact:true}).click();
  await page.getByRole('button',{name:'Editar rotina',exact:true}).click();
  await expect(title).toHaveValue('Leitura revisada');
  await expect(page.getByRole('textbox',{name:'Duração personalizada (minutos)'})).toHaveValue('25');
  await page.getByRole('button',{name:'Cancelar edição'}).click();
  await page.getByRole('button',{name:'Remover do RhythmWay',exact:true}).click();
  await page.getByRole('button',{name:'Remover e manter histórico',exact:true}).click();
  await expect(page.getByText('Nenhuma rotina cadastrada.',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Progresso',exact:true}).click();
  await expect(page.getByTestId('progress-planned')).toHaveText('3');
  await expect(page.getByTestId('progress-completed')).toHaveText('1');
});

test('ícones no menu vertical, horário inteiro e check quadrado no canto',async({page},info)=>{
  await page.clock.setFixedTime(new Date('2027-01-03T15:00:00Z'));
  for(const [width,height] of info.project.name==='mobile'?[[320,568],[360,640],[390,844]]:[[1360,900]]){
    await page.setViewportSize({width,height});await page.goto('/');
    await page.evaluate(()=>localStorage.setItem('rotinas:v1',JSON.stringify(['08:20','23:59','00:00'].map((time,i)=>({id:'clock'+i,title:'Rotina '+time,days:[0,1,2,3,4,5,6],time,duration:25,reminder:5,startsOn:'2027-01-01'})))));
    await page.reload();await expect(page.getByRole('heading',{name:'Rotina 08:20',exact:true})).toBeVisible();
    const headline=await page.getByRole('heading',{name:'Seu ritmo, hoje.',exact:true}).boundingBox();
    const nav=await page.getByTestId('main-navigation').boundingBox();
    expect(nav!.y).toBeGreaterThan(headline!.y+headline!.height-1);
    const verifyTimes=async(prefix:string)=>{
      for(const field of ['start','end']){
        for(const item of await page.getByTestId(prefix+'-'+field+'-time').all()){
          const result=await item.evaluate(e=>{const range=document.createRange();range.selectNodeContents(e);const rects=[...range.getClientRects()];return {lines:new Set(rects.map(r=>Math.round(r.top))).size,client:e.clientWidth,scroll:e.scrollWidth,textWidth:range.getBoundingClientRect().width,text:e.textContent};});
          expect(result.lines).toBe(1);expect(result.scroll).toBeLessThanOrEqual(result.client+1);expect(result.textWidth).toBeLessThanOrEqual(result.client+1);
        }
      }
    };
    await verifyTimes('routine');
    const check=page.getByTestId('completion-clock0-2027-01-03');
    const card=page.getByTestId('routine-card-clock0');
    const [cb,rb]=await Promise.all([check.boundingBox(),card.boundingBox()]);
    expect(cb!.width).toBeGreaterThanOrEqual(44);expect(cb!.height).toBeGreaterThanOrEqual(44);expect(cb!.width).toBeCloseTo(cb!.height,0);
    expect(cb!.x-rb!.x).toBeLessThan(20);expect(cb!.y-rb!.y).toBeLessThan(20);const optionBox=await card.getByRole('button',{name:'Opções de Rotina 08:20',exact:true}).boundingBox();expect(optionBox!.width).toBeGreaterThanOrEqual(44);expect(rb!.x+rb!.width-(optionBox!.x+optionBox!.width)).toBeLessThan(20);
    const was=await check.getAttribute('aria-pressed');await check.click();await expect(check).toHaveAttribute('aria-pressed',was==='true'?'false':'true');
    await page.reload();await expect(check).toHaveAttribute('aria-pressed',was==='true'?'false':'true');
    const toggle=page.getByTestId('routine-view-toggle');await toggle.click();
    const menu=page.getByTestId('routine-view-options');
    const options=menu.getByRole('button');await expect(options).toHaveCount(5);
    const boxes=await Promise.all((await options.all()).map(o=>o.boundingBox()));
    for(let i=1;i<boxes.length;i++){expect(boxes[i]!.y).toBeGreaterThanOrEqual(boxes[i-1]!.y+boxes[i-1]!.height);expect(boxes[i]!.x).toBeCloseTo(boxes[0]!.x,0);expect(boxes[i]!.width).toBeCloseTo(boxes[0]!.width,0);}
    for(const key of ['list','day','three','week','month'])await expect(menu.getByTestId('agenda-view-icon-'+key)).toBeVisible();
    await menu.getByRole('button',{name:'Dia',exact:true}).click();await verifyTimes('agenda');
    await page.getByRole('button',{name:'Próximo período',exact:true}).click();await expect(page.locator('[data-testid^="completion-"]')).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  }
});

test('menu unificado e gráficos reais nas cinco visualizações',async({page},info)=>{
  await page.clock.setFixedTime(new Date('2027-01-03T15:00:00Z'));
  if(info.project.name==='mobile')await page.setViewportSize({width:360,height:640});
  await page.goto('/');
  await page.evaluate(()=>localStorage.setItem('rotinas:v1',JSON.stringify([{id:'shared',title:'Leitura diária',days:[0,1,2,3,4,5,6],time:'08:20',duration:25,reminder:5,startsOn:'2027-01-01'}])));
  await page.reload();
  await page.getByTestId('completion-shared-2027-01-03').click();
  const trigger=page.getByRole('button',{name:'Opções de Leitura diária',exact:true});
  const labels=['Editar rotina','Adicionar à minha agenda (.ics)','Como importar','Remover do RhythmWay'];
  for(const mode of ['Lista','Dia','3 dias','Semana','Mês']){
    if(mode!=='Lista'){await page.getByTestId('routine-view-toggle').click();await page.getByTestId('routine-view-options').getByRole('button',{name:mode,exact:true}).click();}
    await trigger.first().click();
    const options=page.getByTestId('routine-options-shared').first();
    for(const label of labels)await expect(options.getByRole('button',{name:label,exact:true})).toBeVisible();
    await expect(options.getByText('Lembrete: 5 min antes',{exact:true})).toBeVisible();
    await expect(options.getByText(/Próxima ocorrência:/)).toBeVisible();
    expect(await options.getByRole('button').count()).toBe(labels.length);
    await trigger.first().click();
  }
  await page.getByRole('button',{name:'Progresso',exact:true}).click();
  await expect(page.getByTestId('progress-completed')).toHaveText('1');
  await page.getByRole('button',{name:'Semanas',exact:true}).click();
  const weeks=page.getByTestId('weekly-progress-chart'),trend=page.getByTestId('monthly-trend-chart');
  await expect(weeks).toContainText('01–02');await expect(weeks).toContainText('03–09 · parcial');
  await expect(weeks.getByTestId('week-2027-01-03')).toContainText('1/1 feitas');
  await page.getByRole('button',{name:'Evolução',exact:true}).click();
  await expect(weeks).toHaveCount(0);
  await expect(trend.getByTestId('trend-2026-12')).toContainText('—');
  await expect(trend.getByTestId('trend-2027-01')).toContainText('33%');
  await expect(trend.getByTestId('trend-2027-01')).toContainText('1 de 3 ocorrências até agora');
  await expect(page.getByTestId('trend-line-point')).toHaveCount(1);
  await expect(page.getByTestId('trend-line-segment')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth+1));
});

test('exporta apenas o gráfico selecionado como PNG local real',async({page},info)=>{
  await page.clock.setFixedTime(new Date('2027-01-03T15:00:00Z'));
  if(info.project.name==='mobile')await page.setViewportSize({width:390,height:844});
  const external:string[]=[];page.on('request',request=>{if(/^https?:/.test(request.url())&&!request.url().includes('127.0.0.1'))external.push(request.url());});
  await page.goto('/');
  await page.evaluate(()=>localStorage.setItem('rotinas:v1',JSON.stringify([{id:'secret-id',title:'Atividade privada',days:[0,1,2,3,4,5,6],time:'08:20',duration:25,reminder:5,startsOn:'2027-01-01'}])));
  await page.reload();await page.getByTestId('completion-secret-id-2027-01-03').click();
  await page.getByRole('button',{name:'Progresso',exact:true}).click();
  await expect(page.getByTestId('progress-rate')).toHaveText('33%');
  const before=await page.evaluate(()=>[localStorage.getItem('rotinas:v1'),localStorage.getItem('rotinas:tracking:v1')]);
  for(const [label,key,testId] of [['Distribuição','distribution','distribution-chart'],['Semanas','weeks','weekly-progress-chart'],['Evolução','trend','monthly-trend-chart']]){
    await page.getByRole('button',{name:label,exact:true}).click();await expect(page.getByTestId(testId)).toBeVisible();
    const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Exportar gráfico como PNG',exact:true}).click()]);
    expect(download.suggestedFilename()).toBe('rhythmway-progresso-2027-01-'+key+'.png');
    const buffer=await readFile((await download.path())!);
    expect(buffer.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');expect(buffer.readUInt32BE(16)).toBe(1080);
    expect(buffer.readUInt32BE(20)).toBeGreaterThanOrEqual(720);expect(buffer.length).toBeGreaterThan(5000);
    await expect(page.getByText('Imagem preparada para download.',{exact:true})).toBeVisible();
  }
  expect(await page.evaluate(()=>[localStorage.getItem('rotinas:v1'),localStorage.getItem('rotinas:tracking:v1')])).toEqual(before);
  expect(external).toEqual([]);
  await page.getByRole('button',{name:'Período anterior',exact:true}).click();
  await expect(page.getByTestId('progress-rate')).toHaveText('—');
  await page.getByRole('button',{name:'Distribuição',exact:true}).click();
  await expect(page.getByTestId('distribution-chart')).toContainText('Nenhuma ocorrência planejada.');
  const [empty]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Exportar gráfico como PNG',exact:true}).click()]);
  expect(empty.suggestedFilename()).toBe('rhythmway-progresso-2026-12-distribution.png');
});

test('linha da evolução distingue zero real de ausência de dados e exporta seus pontos',async({page},info)=>{
  await page.clock.setFixedTime(new Date('2027-01-03T15:00:00Z'));
  if(info.project.name==='mobile')await page.setViewportSize({width:360,height:640});
  await page.goto('/');
  await page.evaluate(()=>localStorage.setItem('rotinas:v1',JSON.stringify([{id:'trend',title:'Leitura',days:[0,1,2,3,4,5,6],time:'08:20',duration:25,reminder:5,startsOn:'2026-11-01'}])));
  await page.reload();await page.getByTestId('completion-trend-2027-01-03').click();
  await page.getByRole('button',{name:'Progresso',exact:true}).click();await page.getByRole('button',{name:'Evolução',exact:true}).click();
  await expect(page.getByTestId('trend-line-point')).toHaveCount(3);
  await expect(page.getByTestId('trend-line-segment')).toHaveCount(2);
  await expect(page.getByTestId('trend-2026-11')).toContainText('0%');
  await expect(page.getByTestId('trend-2027-01')).toContainText('33%');
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Exportar gráfico como PNG',exact:true}).click()]);
  const png=await readFile((await download.path())!);
  expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
  await page.getByRole('button',{name:'Período anterior',exact:true}).click();
  await page.getByRole('button',{name:'Período anterior',exact:true}).click();
  await expect(page.getByTestId('trend-line-point')).toHaveCount(1);
  await expect(page.getByTestId('trend-line-segment')).toHaveCount(0);
  await expect(page.getByTestId('trend-2026-11')).toContainText('0%');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth+1));
});
