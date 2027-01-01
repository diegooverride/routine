import type {ChartSpec} from './chartData';
import {CHART_COLORS,trendPoints,trendSegments} from './chartData';
/** Browser-only canvas rendering. It accepts only the aggregate chart, not the routines or identifiers. */
export function chartCanvas(spec:ChartSpec):HTMLCanvasElement {
  const canvas=document.createElement('canvas');
  const width=1080,height=spec.mode==='distribution'?720:Math.max(1040,790+spec.rows.length*75);
  canvas.width=width;canvas.height=height;
  const c=canvas.getContext('2d');if(!c)throw new Error('Este navegador não permite criar a imagem.');
  c.fillStyle='#FFFFFF';c.fillRect(0,0,width,height);
  c.fillStyle='#051624';c.font='bold 31px system-ui, sans-serif';c.fillText('RhythmWay',48,58);
  c.fillStyle='#00786D';c.font='20px system-ui, sans-serif';c.fillText('Find your rhythm. Your way.',48,86);
  c.fillStyle='#051624';c.font='bold 44px system-ui, sans-serif';c.fillText(spec.title,48,153);
  c.fillStyle='#52636F';c.font='26px system-ui, sans-serif';c.fillText(spec.period,48,191);
  const roundRect=(x:number,y:number,w:number,h:number,r:number)=>{
    r=Math.min(r,w/2,h/2);c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();
  };
  const wrap=(text:string,x:number,y:number,maxWidth:number,lineHeight:number)=>{
    let row='';for(const word of text.split(' ')){const test=row?row+' '+word:word;if(c!.measureText(test).width>maxWidth&&row){c!.fillText(row,x,y);y+=lineHeight;row=word;}else row=test;}if(row)c!.fillText(row,x,y);return y+lineHeight;
  };
  c.font='23px system-ui, sans-serif';const textBottom=wrap(spec.description,48,231,width-96,31);
  let lx=48,ly=textBottom+18;
  c.font='bold 22px system-ui, sans-serif';
  for(const item of spec.legend){const label=item.label+(item.count!==undefined?' · '+item.count:'');const itemW=36+c.measureText(label).width+28;if(lx+itemW>width-48){lx=48;ly+=36;}c.fillStyle=item.color;roundRect(lx,ly-19,22,22,6);c.fill();c.fillStyle='#051624';c.fillText(label,lx+31,ly);lx+=itemW;}
  if(spec.mode==='distribution'){
    const row=spec.rows[0],y=ly+76; c.font='bold 32px system-ui, sans-serif';c.fillStyle='#051624';c.fillText(row.label+' · '+row.value,48,y);
    const barY=y+23,barW=984;c.fillStyle=CHART_COLORS.empty;roundRect(48,barY,barW,42,21);c.fill();c.save();roundRect(48,barY,barW,42,21);c.clip();
    let x=48;for(const part of row.parts){const w=row.denominator?barW*part.count/row.denominator:0;if(w){c.fillStyle=part.color;c.fillRect(x,barY,w,42);x+=w;}}c.restore();
    c.fillStyle='#52636F';c.font='24px system-ui, sans-serif';wrap(row.note,48,barY+84,984,32);
  }else{
    const top=ly+65,barHeight=220,base=top+barHeight,plotX=116,plotWidth=916,slot=plotWidth/spec.rows.length,barWidth=Math.min(75,slot*.55);
    c.fillStyle='#F5FAF9';roundRect(48,top-40,984,barHeight+88,24);c.fill();
    for(const value of [100,50,0]){const y=top+barHeight*(1-value/100);c.fillStyle='#DDE8EA';c.fillRect(plotX,y,plotWidth,2);c.fillStyle='#52636F';c.font='18px system-ui, sans-serif';c.textAlign='left';c.fillText(value+'%',58,y+6);}
    if(spec.mode==='trend'){
      const points=trendPoints(spec.rows,plotWidth,barHeight);
      c.strokeStyle=CHART_COLORS.completed;c.lineWidth=5;c.lineCap='round';
      for(const line of trendSegments(points)){c.beginPath();c.moveTo(plotX+line.x1,top+line.y1);c.lineTo(plotX+line.x2,top+line.y2);c.stroke();}
      for(const point of points){if(point.y===null)continue;c.fillStyle=CHART_COLORS.completed;c.beginPath();c.arc(plotX+point.x,top+point.y,10,0,Math.PI*2);c.fill();c.strokeStyle='#FFFFFF';c.lineWidth=3;c.stroke();}
    }
    for(const [i,row] of spec.rows.entries()){
      const x=plotX+slot*i+(slot-barWidth)/2;
      if(spec.mode==='weeks'&&row.denominator){
        c.fillStyle=CHART_COLORS.empty;roundRect(x,top,barWidth,barHeight,16);c.fill();c.save();roundRect(x,top,barWidth,barHeight,16);c.clip();
        let bottom=base;for(const part of row.parts){const h=barHeight*part.count/row.denominator;if(h){bottom-=h;c.fillStyle=part.color;c.fillRect(x,bottom,barWidth,h);}}c.restore();
      }
      c.fillStyle='#051624';c.font='bold 21px system-ui, sans-serif';c.textAlign='center';c.fillText(row.value.replace(' feitas',''),x+barWidth/2,top-13);
      c.font='19px system-ui, sans-serif';c.fillText(row.label.replace(' · parcial','*'),x+barWidth/2,base+31);
    }
    c.textAlign='left';let y=base+76;
    if(spec.rows.some(row=>row.label.includes('parcial'))){c.fillStyle='#52636F';c.font='20px system-ui, sans-serif';c.fillText('* Período atual, até agora.',48,y);y+=32;}
    c.font='22px system-ui, sans-serif';
    for(const row of spec.rows){c.fillStyle='#051624';c.font='bold 20px system-ui, sans-serif';c.fillText(row.label+' · '+row.value,48,y);
      c.fillStyle='#52636F';c.font='20px system-ui, sans-serif';y=wrap(row.note,48,y+25,984,25)+10;}
  }
  c.fillStyle='#52636F';c.font='19px system-ui, sans-serif';c.fillText('Dados locais agregados · sem nomes de atividades · RhythmWay',48,height-34);
  return canvas;
}
export function downloadChart(spec:ChartSpec):void{
  const canvas=chartCanvas(spec),url=canvas.toDataURL('image/png');
  if(!url.startsWith('data:image/png;base64,'))throw new Error('Não foi possível gerar a imagem PNG.');
  const anchor=document.createElement('a');anchor.href=url;anchor.download='rhythmway-progresso-'+spec.fileMonth+'-'+spec.mode+'.png';
  document.body.appendChild(anchor);try{anchor.click();}finally{anchor.remove();}
}
