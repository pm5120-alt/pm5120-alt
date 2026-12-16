'use strict';
const el=id=>document.getElementById(id);
const titles=['Size and rating','Install hierarchy','Update calendar','Install streams','Category clusters','Free vs paid'];
const details=[
'Each hexagon shows mean installs. Pink marks games. Diamonds flag within-category IQR outliers in size, rating or installs. Bars count apps.',
'Global only · Country unavailable. Select a segment to drill down and its centre to return. Gold edges mark over 1M installs. Darker teal means a higher review-weighted rating.',
'Only four categories qualify. Cells sum install snapshots by last update, not monthly downloads. ▲ marks growth over 20%. The violet diamond forecasts the next cohort from the last three months.',
'Install snapshots grouped by update month. Band thickness is volume. Hover a flag count for categories. Red marks growth over 25% with Z above 2 against the preceding three months. Growth uses signed lines.',
'January activity counts apps. Choose a weighting profile and cell labels. Colour always shows Z-score. ▲ and ▼ mark the three highest and lowest scores. Hover for weights. Scroll sideways on small screens.',
'Percentiles share one reference across the five categories and overall groups. Scores average all six axes. MB measures scale. Estimated revenue is price × installs, excluding ads and fees.'];
let summary,fmt,current=[],tab='overview',generation=0;
const num=n=>n.toLocaleString('en-US');
async function read(file){const response=await fetch(file,{cache:'no-cache'});if(!response.ok)throw Error(file);return response.json()}
function failure(e){el('error').textContent='Could not load this view. Refresh the page to retry. '+e.message}
function plot(target,fig,big=false){
 const layout={margin:{t:big?65:20,l:big?55:32,r:big?35:22,b:big?85:48},font:{family:'Segoe UI, Arial',color:'#35506a',size:12},colorway:['#16877f','#5874c3','#de9a45','#9767ba'],hoverlabel:{bgcolor:'#142f48',font:{color:'white'}},legend:{orientation:'h',y:-.19},xaxis:{automargin:true,gridcolor:'#edf2f6'},yaxis:{automargin:true,gridcolor:'#edf2f6'},...fig.layout};
 return Plotly.newPlot(target,structuredClone(fig.data),structuredClone(layout),{responsive:true,displayModeBar:false,scrollZoom:false});
}
function card(title,desc,big=false){
 const node=document.createElement('article');node.className='card'+(big?' big':'');
 node.innerHTML='<div class="head"><h2></h2></div><p></p><div class="scroller"><div class="plot"></div></div>';
 node.querySelector('h2').textContent=title;node.querySelector('p').textContent=desc;return node;
}
async function render(){
 const epoch=++generation,root=el('workspace');
 root.querySelectorAll('.js-plotly-plot').forEach(p=>Plotly.purge(p));root.replaceChildren();
 document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',b.id===tab));
 if(tab==='overview'){
  root.innerHTML='<div id="grid"></div>';
  const captions=['Unique rated apps · top ten by count','Share of retained apps','Number of apps at each star rating','Valid classified review rows','Sum of reported install thresholds','Apps grouped by last update year','Install threshold × listed price','Most frequent genre combinations','One point per calendar month','Minimum, quartiles and maximum'];
  Object.entries(summary.course).forEach(([name,fig],i)=>{let node=card(name,captions[i]);el('grid').append(node);plot(node.querySelector('.plot'),fig).catch(failure)});
 }else if(tab==='methods'){
  const q=summary.audit;
  root.innerHTML='<article class="card notes"><h2>From source rows to unique apps</h2><p>'+num(q["source apps"])+' app rows · '+num(q["invalid or unrated"])+' invalid or unrated rows removed · '+num(q["duplicate rows removed"])+' duplicates resolved by reviews, latest date and source order. '+num(q.missing_size)+' sizes are unknown. Size filters omit them.</p><h2>Reviews and ratings</h2><p>Mean subjectivity is available for '+q.linked+' apps. Reviews are grouped by exact app name before joining. Weighted stars use Σ(rating × reviews) / Σreviews. Engagement is 100 × reviews / installs.</p><h2>What the dates mean</h2><p>Country and download histories are unavailable. Months group lifetime install thresholds by last update. An empty cohort contributes zero. Growth from zero is undefined. January counts describe activity, not update frequency.</p><h2>Scoring</h2><p>Clusters use Euclidean distance and average linkage on six population Z-scores. Smaller files receive a scoring advantage. Radar scores use equal weights and average tied percentile ranks. Estimated revenue excludes advertising, fees and refunds.</p></article>';
 }else{
  if(!current.length)root.innerHTML='<article class="card"><h2>No scheduled views are open</h2><p>Check the daily IST schedule below. The overview remains available.</p></article>';
  for(const n of current){
   const item=await read(n+'.json');if(epoch!==generation)return;
   const keys=Object.keys(item.charts),node=card(titles[n-1],num(item.count)+' eligible apps · '+details[n-1],true);
   root.append(node);node.dataset.task=n;
   if(!keys.length){node.querySelector('.plot').textContent='No qualifying records.';continue}
   const target=node.querySelector('.plot');if([1,3,4,5,6].includes(n))target.classList.add('wide');
   if(keys.length>1){
    const select=document.createElement('select');select.setAttribute('aria-label',titles[n-1]+' view');
    keys.forEach(k=>select.add(new Option(k,k)));node.querySelector('.head').append(select);
    select.onchange=()=>plot(target,item.charts[select.value],true).catch(failure);
   }
   await plot(target,item.charts[keys[0]],true);
  }
 }
}
function tick(initial=false){
 const time=fmt.format(new Date());el('clock').textContent=time+' IST';
 const h=Number(time.slice(0,2)),visible=summary.hours[h];
 if(initial||String(visible)!==String(current)){
  current=visible;
  el('advanced').textContent='Scheduled analysis ('+current.length+')';
  el('slots').innerHTML=[6,5,4,1,2,3].map(n=>{
   const live=current.includes(n),[start,end]=summary.windows[n-1];
   return '<div class="slot '+(live?'live':'')+'"><div><b>'+titles[n-1]+'</b><span>'+start+':00 – '+end+':00</span></div>'+(live?'● Open':'Closed')+'</div>'}).join('');
  if(initial||tab==='advanced')render().catch(failure);
 }
}
read('summary.json').then(s=>{
 summary=s;const q=s.audit;
 fmt=new Intl.DateTimeFormat('en-GB',{timeZone:s.zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 el('stats').innerHTML=[['Rated apps',num(q.unique),'After deduplication'],['Categories',q.categories,'Across all app types'],['Mean rating',q.rating+' / 5','Unweighted app mean'],['Reported installs',(q['before join installs']/1e9).toFixed(2)+'B','Sum of lower bounds']].map(([a,b,c])=>'<div class="stat"><div>'+a+'</div><strong>'+b+'</strong><span>'+c+'</span></div>').join('');
 document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{tab=b.id;render().catch(failure)});
 tick(true);setInterval(()=>tick(),1000);document.addEventListener('visibilitychange',()=>tick());
}).catch(failure);
