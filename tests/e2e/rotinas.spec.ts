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
  await expect(page.getByRole('button',{name:'Baixar .ics novamente',exact:true})).toBeVisible();
  await press('Detalhes e opções de Rotina anterior depois');
  await press('Remover do RhythmWay');
  await press('Cancelar remoção');
  await expect(page.getByRole('heading',{name:'Rotina anterior depois',exact:true})).toBeVisible();
  await press('Remover do RhythmWay');
  await press('Confirmar remoção');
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
    const last=await page.getByRole('heading',{name:'Rotina 12',exact:true}).boundingBox();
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
