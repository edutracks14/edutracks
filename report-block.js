/* v188/v189: Monthly and Termly report card + admin "Report Card Setup". v189: no wording, colour, level group or default is fixed in the drawing code any more. Calculations are unchanged. */
(function(){
  var EMBLEM=[embedded emblem];
  function emblemData(){ var v=String(getSetting('school_emblem','')||''); if(v==='none') return ''; if(/^data:image\/(png|jpeg|jpg);base64,/.test(v)) return v; return EMBLEM; }
  function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  /* v189-cfg-start */
  function up(s){ return String(s==null?'':s).trim().toUpperCase(); }
  function cfg(k,def){ try{ var v=JSON.parse(getSetting(k,'')); return (v&&typeof v==='object')?v:def; }catch(e){ return def; } }
  /* v189: every wording, colour, separator, default and level group of the Monthly/Termly card comes from this one table.
     The administrator changes any of it in Report Card Setup; only the differences are saved (setting report_card_cfg), so Reset returns to this table. */
  var RC_DEFAULTS={ flagFrame:[[0,161,222],[250,210,1],[32,96,61]],
    header1:'REPUBLIC OF RWANDA', header2:'MINISTRY OF EDUCATION',
    titleMonthly:'MONTHLY REPORT CARD', titleTermly:'TERM REPORT CARD', titleAnnual:'ANNUAL REPORT CARD',
    termFormat:'{n}{ord} Term', ordinals:['st','nd','rd','th'],
    unit:'%', empty:'-', rangeSep:'–', locSep:'-',
    defaultMax:100, defaultLevel:'P6',
    colors:{primary:'#0B2352',accent:'#BEE1F7',text:'#141414',line:'#3C3C3C',value:'#1E293B',note:'#3C465A',onPrimary:'#FFFFFF'},
    labels:{subjects:'SUBJECTS',max:'Max',m1:'M1',m2:'M2',m3:'M3',ex:'EX',tot:'TOT',avg:'Average',grade:'Grade',rank:'Rank',comments:'Comments',total:'Total',
      studentName:'Student Name:',born:'Born:',at:'at',cls:'Class:',id:'ID No.:',nStudent:'N. Student:',conduct:'Conduct:',
      rankLabel:'Rank:',lates:'Lates:',absences:'Absences:',observations:'Observations',teacherSig:'Teacher Signature',parentSig:'Parent Signature',
      schoolYear:'School Year:',logo1:'School',logo2:'Logo'},
    levelGroups:[
      {key:'LP',label:'Lower Primary (P1–P3)',prefix:'P',from:1,to:3,paths:false},
      {key:'UP',label:'Upper Primary (P4–P6)',prefix:'P',from:4,to:6,paths:false},
      {key:'LS',label:'Lower Secondary (S1–S3)',prefix:'S',from:1,to:3,paths:false},
      {key:'US',label:'Upper Secondary (S4–S6)',prefix:'S',from:4,to:6,paths:true}
    ]
  };
  var BOX={logo:[26,20],emblem:[26,25.8]};   /* size in mm of the logo box and the emblem box on the card */
  var RCC=null;                              /* configuration of the card being drawn */
  function compact(s){ return up(s).replace(/\s+/g,''); }
  function validGroups(v,d){
    if(!Array.isArray(v)) return d;
    var seen={}, out=[];
    v.forEach(function(g){
      if(!g) return;
      var key=String(g.key||'').replace(/[^A-Za-z0-9_]/g,''), pre=compact(g.prefix), f=parseInt(g.from,10), t=parseInt(g.to,10), lab=String(g.label||'').trim();
      if(key&&!seen[key]&&/^[A-Z]+$/.test(pre)&&f>=0&&t>=f&&lab){ seen[key]=1; out.push({key:key,label:lab,prefix:pre,from:f,to:t,paths:!!g.paths}); }
    });
    return out.length?out:d;
  }
  function rcCfg(){
    var o=cfg('report_card_cfg',{}), D=RC_DEFAULTS, out={};
    if(Array.isArray(o)) o={};
    Object.keys(D).forEach(function(k){
      var d=D[k], v=o[k];
      if(k==='levelGroups') out[k]=validGroups(v,d);
      else if(Array.isArray(d)) out[k]=(Array.isArray(v)&&v.length===d.length)?v.map(String):d;
      else if(d&&typeof d==='object'){
        out[k]={};
        Object.keys(d).forEach(function(s){
          var x=v&&typeof v==='object'?v[s]:undefined;
          if(k==='colors') out[k][s]=(typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x))?x:d[s];
          else out[k][s]=(typeof x==='string')?x:d[s];
        });
      }
      else if(typeof d==='number'){ var n=Number(v); out[k]=(v!=null&&v!==''&&n>0)?n:d; }
      else out[k]=(typeof v==='string')?v:d;
    });
    return out;
  }
  function rgb(h){ var n=parseInt(String(h).replace('#',''),16); return [n>>16&255,n>>8&255,n&255]; }
  function groups(){ return rcCfg().levelGroups; }
  function groupDef(k){ var g=groups(); for(var i=0;i<g.length;i++) if(g[i].key===k) return g[i]; return null; }
  function hasPaths(k){ var d=groupDef(k); return !!(d&&d.paths); }
  function groupOfName(nm){ var m=compact(nm).match(/^([A-Z]+)(\d+)/); if(!m) return null; var n=+m[2], g=groups(); for(var i=0;i<g.length;i++) if(g[i].prefix===m[1]&&n>=g[i].from&&n<=g[i].to) return g[i].key; return null; }
  function pathways(){ var a=cfg('report_max_paths',[]); return Array.isArray(a)?a.map(compact).filter(Boolean):[]; }
  function pathOf(nm){ var s=compact(nm).replace(/^[A-Z]+\d+/,''), best=''; pathways().forEach(function(p){ if(s.indexOf(p)>=0&&p.length>best.length) best=p; }); return best; }
  function maxKey(cls){ var g=groupOfName(cls); if(!g) return null; return hasPaths(g)?(g+'|'+pathOf(cls)):g; }
  function termLabel(t){
    var C=rcCfg(), m=String(t||'').match(/(\d)/); if(!m) return String(t||'');
    var n=+m[1], o=C.ordinals, ord=n===1?o[0]:n===2?o[1]:n===3?o[2]:o[3];
    return C.termFormat.replace('{n}',n).replace('{ord}',ord);
  }
  function monthLabel(c,L){ var m=String(c||'').match(/(\d)/); return (m&&L['m'+m[1]])||String(c||''); }
  window.__rcMaxFor=function(cls,subject){ var k=maxKey(cls); if(!k) return null; var o=cfg('report_max',{})[k]; var v=o?Number(o[up(subject)]):NaN; return v>0?v:null; };
  window.__rcCfg=rcCfg;
  /* v189-cfg-end */

  /* ---------- rank of each student in each subject, within the class (same averages the card already uses) ---------- */
  var rkCache={};
  function subjectRanks(cls,term,period){
    var key=[cls,term,period].join('|'), now=Date.now();
    if(rkCache[key]&&now-rkCache[key].t<20000) return rkCache[key].v;
    var sql='SELECT m.student_id AS sid, m.subject AS subject, AVG(m.score) AS score FROM '+(period?'marks':"(SELECT student_id,subject,term,academic_year,(COALESCE(AVG(CASE WHEN TRIM(period)='Month 1' THEN score END),0)+COALESCE(AVG(CASE WHEN TRIM(period)='Month 2' THEN score END),0)+COALESCE(AVG(CASE WHEN TRIM(period)='Month 3' THEN score END),0))/6.0+COALESCE(AVG(CASE WHEN TRIM(period)='Exam' THEN score END),0)/2.0 AS score FROM marks GROUP BY student_id,subject,term,academic_year)")+' m JOIN students s ON s.id=m.student_id WHERE s.class=?';
    var args=[cls];
    if(term&&term!=='All'){ sql+=' AND m.term=?'; args.push(term); }
    if(period){ sql+=' AND m.period=?'; args.push(period); }
    sql+=" AND __yrok(m.academic_year) GROUP BY m.student_id, m.subject";
    var by={}, out={};
    try{ queryAll(sql,args).forEach(function(r){ var k=up(r.subject); (by[k]=by[k]||[]).push({sid:r.sid,score:Number(r.score)}); }); }catch(e){ console.warn('[RC] rank query failed',e); }
    Object.keys(by).forEach(function(k){ out[k]={}; by[k].forEach(function(a){ out[k][a.sid]=1+by[k].filter(function(b){ return b.score>a.score; }).length; }); });
    rkCache[key]={t:now,v:out}; return out;
  }

  function fmt(x){ if(x==null||x===''||!isFinite(Number(x))) return (RCC||rcCfg()).empty; x=Number(x); return Number.isInteger(x)?String(x):x.toFixed(1); }

  /* annual-card-start */
  window.__rcSplit=function(list,rows){ return list.map(function(m){ var sp={}; [1,2,3].forEach(function(n){ var c=[],x=[]; (rows||[]).forEach(function(r){ if(up(r.subject)!==up(m.subject)||String(r.term||'').trim()!=='Term '+n||r.score==null||r.score==='') return; var v=Number(r.score); if(!isFinite(v)) return; var p=up(r.period); if(p==='EXAM') x.push(v); else if(/^MONTH/.test(p)) c.push(v); }); function av(a){ return a.length?a.reduce(function(q,w){return q+w;},0)/a.length:null; } sp[n]={cat:av(c),ex:av(x)}; }); var out={}; for(var k in m) out[k]=m[k]; out.split=sp; return out; }); };
  function drawAnnualBody(e,t,P,LB,TX,C,cnt){
    var n=t.student, s=window.__rcOrder(t.marks), d=t.position||{};
    function f(x){ return x==null?'':String(Math.round(x*10)/10); }
    function add(a,b){ return b==null?a:(a||0)+b; }
    function up2(x){ return String(x||'').trim().toUpperCase(); }
    var all=queryAll("SELECT m.student_id, m.subject, m.term, m.period, m.score FROM marks m JOIN students st ON st.id=m.student_id WHERE st.class=? AND __yrok(m.academic_year)",[n['class']])||[];
    var peers=queryAll("SELECT id, status FROM students WHERE class=?",[n['class']])||[]; peers=peers.filter(function(q){ return ["graduated","inactive"].indexOf(q.status)<0||q.id==n.id; });
    var box={}, subs={};
    all.forEach(function(r){
      if(r.score==null||r.score===''||!isFinite(Number(r.score))) return;
      var p=up2(r.period), tm=String(r.term||'').trim(); if(!/^Term [123]$/.test(tm)||!/^(MONTH [123]|EXAM)$/.test(p)) return;
      var su=up2(r.subject); subs[su]=r.subject;
      var k=r.student_id+'|'+su+'|'+tm.slice(5)+'|'+p; (box[k]=box[k]||[]).push(Number(r.score));
    });
    function mark(id,su,t,p){ var a=box[id+'|'+su+'|'+t+'|'+p]; return a?a.reduce(function(q,w){return q+w;},0)/a.length:0; }
    function cat(id,su,t){ return (mark(id,su,t,'MONTH 1')+mark(id,su,t,'MONTH 2')+mark(id,su,t,'MONTH 3'))/3; }
    function maxFor(name){ var v=window.__rcMaxFor(n['class'],name); return v!=null?v:(t.scale||C.defaultMax); }
    /* every subject marked in this class counts, so a missed subject is zero too */
    if(typeof currentRole==='undefined'||currentRole!=='teacher'){
      var have={}; s.forEach(function(m){ have[up2(m.subject)]=1; });
      s=s.concat(Object.keys(subs).filter(function(k){ return !have[k] && (typeof __subjAllowed!=='function'||__subjAllowed(subs[k],n['class'])); }).map(function(k){ return {subject:subs[k]}; }));
      s=window.__rcOrder(s);
    }
    var names=Object.keys(subs).filter(function(k){ return typeof __subjAllowed!=='function'||__subjAllowed(subs[k],n['class']); });
    function pct(id,terms){ var got=0,max=0; names.forEach(function(su){ var M=maxFor(subs[su]); terms.forEach(function(k){ got+=(cat(id,su,k)+mark(id,su,k,'EXAM'))*M/100; max+=2*M; }); }); return max?got*100/max:0; }
    function place(terms){ if(!names.length) return ''; var me=Math.round(pct(n.id,terms)*100), better=0; peers.forEach(function(q){ if(q.id!=n.id&&Math.round(pct(q.id,terms)*100)>me) better++; }); return (better+1)+' over '+peers.length; }
    var gm=0, G=[], per=[[0,0],[0,0],[0,0]], ag=[null,null,null], aGot=0, body=[];
    s.forEach(function(m){
      var M=maxFor(m.subject);
      var row=[up(m.subject),f(M),f(M),f(2*M)], ac=null, ax=null, got=0; gm+=M;
      [1,2,3].forEach(function(k,i){
        var c=cat(n.id,up2(m.subject),k)*M/100, x=mark(n.id,up2(m.subject),k,'EXAM')*M/100, tot=c+x, max=2*M;
        var U=up2(m.subject), hc=['MONTH 1','MONTH 2','MONTH 3'].some(function(p){ return box[n.id+'|'+U+'|'+k+'|'+p]; }), he=!!box[n.id+'|'+U+'|'+k+'|EXAM']; row.push(hc?f(c):'-',he?f(x):'-',(hc||he)?f(tot):'-'); ac=add(ac,c); ax=add(ax,x); got+=max; per[i][0]+=tot||0; per[i][1]+=max;
        G[i*3]=add(G[i*3],c); G[i*3+1]=add(G[i*3+1],x); G[i*3+2]=add(G[i*3+2],tot);
      });
      var at=add(add(null,ac),ax); ag[0]=add(ag[0],ac); ag[1]=add(ag[1],ax); ag[2]=add(ag[2],at); aGot+=got;
      var ya=row.slice(4,13), yc=[0,3,6].some(function(q){ return ya[q]!=='-'; }), ye=[1,4,7].some(function(q){ return ya[q]!=='-'; }); row.push(f(6*M),yc?f(ac):'-',ye?f(ax):'-',(yc||ye)?f(at):'-',(yc||ye)?f(at*100/got):'-'); body.push(row);
    });
    var tr=['GEN. TOTAL',f(gm),f(gm),f(2*gm)]; for(var i=0;i<9;i++) tr.push(f(G[i])); tr.push(f(6*gm),f(ag[0]),f(ag[1]),f(ag[2]),aGot?f(ag[2]*100/aGot):''); body.push(tr);
    function span(x,c){ return {content:x,colSpan:c,styles:{halign:'center'}}; }
    function foot(label,a,b){ body.push([label,span('',3),span(a[0],3),span(a[1],3),span(a[2],3),span(b,5)]); }
    foot('PERCENTAGE',per.map(function(p){ return p[1]?f(p[0]*100/p[1])+' %':''; }),aGot?f(ag[2]*100/aGot)+' %':'');
    foot('PLACE',[place([1]),place([2]),place([3])],place([1,2,3]));
    foot('DISCIPLINE (E, VG, G)',['','',''],''); foot("TEACHER'S SIGN.",['','',''],''); foot("PARENT'S SIGN.",['','',''],'');
    var rowH=Math.min(6.6,(284-32-100)/(s.length+8)), fs=rowH>=5.5?6.8:6, sub=[];
    for(var j=0;j<4;j++) sub.push('CAT','EX','TOT'); sub.push('MAX','CAT','EX','TOT','%');
    var cs={0:{cellWidth:33,halign:'left',fontStyle:'bold'}}; for(var q=1;q<=17;q++) cs[q]={cellWidth:9};
    e.autoTable({head:[[{content:C.labels.subjects,rowSpan:2},span('MAXIMUM',3),span('1st TERM',3),span('2nd TERM',3),span('3rd TERM',3),span('ANNUAL AVERAGE',5)],sub],body:body,startY:100,margin:{left:12,right:12},theme:'grid',
      styles:{fontSize:fs,cellPadding:.5,minCellHeight:rowH,lineColor:P,lineWidth:.2,textColor:TX,valign:'middle',halign:'center'},
      headStyles:{fillColor:LB,textColor:P,fontStyle:'bold',halign:'center',lineColor:P,lineWidth:.2,fontSize:6},
      columnStyles:cs,
      didParseCell:function(h){ if(h.section==='body'&&h.row.index===s.length){ h.cell.styles.fillColor=LB; h.cell.styles.fontStyle='bold'; } }});
    var T=e.lastAutoTable.finalY+3, H=284-T;
    e.setDrawColor(P[0],P[1],P[2]); e.setLineWidth(.3); e.rect(12,T,186,H); e.setTextColor(TX[0],TX[1],TX[2]); e.setFont(void 0,'bold'); e.setFontSize(10);
    e.text('Decision of Deliberation:',16,T+7); e.text("Head Teacher's Signature and Stamp",194,T+7,{align:'right'});
    e.setFont(void 0,'normal'); ['Promoted:','Repeated:'].forEach(function(l,i){ e.text(l,16,T+15+i*9); e.rect(46,T+10.5+i*9,14,6.5); }); /* automatic decision tick */ if(aGot){ var pm=(typeof passMark==='function')?passMark():50, ti=Math.round(ag[2]*1000/aGot)/10>=pm?0:1, ty=T+10.5+ti*9; e.setDrawColor(P[0],P[1],P[2]); e.setLineWidth(.8); e.rect(46,ty,14,6.5); e.setLineWidth(1.3); e.line(49.5,ty+3.4,52,ty+5.3); e.line(52,ty+5.3,56.5,ty+1.2); e.setLineWidth(.3); }
    e.setTextColor(0,0,0);
  }
  /* annual-card-end */
  /* one row per student, subject and term: (CAT + EX) / 2, missing = 0 */
  window.__tm=function(rows){ var g={}, out=[]; (rows||[]).forEach(function(r){ var p=String(r.period||'').trim(); if(!/^(Month [123]|Exam)$/.test(p)){ out.push(r); return; } if(r.score===null||r.score===''||!isFinite(Number(r.score))) return; var k=[r.student_id,String(r.subject).trim().toLowerCase(),String(r.term).trim(),r.academic_year].join('\u0001'); var o=g[k]=g[k]||{r:r,p:{}}; (o.p[p]=o.p[p]||[]).push(Number(r.score)); });
    Object.keys(g).forEach(function(k){ var o=g[k]; function a(p){ var v=o.p[p]; return v?v.reduce(function(x,y){return x+y;},0)/v.length:0; } var c={}; for(var f in o.r) c[f]=o.r[f]; c.period=''; c.score=(a('Month 1')+a('Month 2')+a('Month 3'))/6+a('Exam')/2; out.push(c); }); return out; };
  /* transcript subject order; anything else follows alphabetically */
  window.__rcOrder=function(list){ var K=[/^ENGLISH/,/^KINYARWANDA/,/^FRENCH/,/^MATH/,/^(SET\b|SCIENCE)/,/^(SOCIAL|SRS\b)/,/^(PHYSICAL|PES\b|P\.E|SPORT)/,/^CREATIVE/,/^NUMERACY/];
    function r(m){ var u=String(m.subject||'').trim().toUpperCase(); for(var i=0;i<K.length;i++) if(K[i].test(u)) return i; return K.length; }
    return (list||[]).slice().sort(function(a,b){ return r(a)-r(b)||String(a.subject).localeCompare(String(b.subject)); }); };
  function drawProBody(e,t,P,LB,TX,C,cnt){
    var n=t.student, s=window.__rcOrder(t.marks);
    function up2(x){ return String(x||'').trim().toUpperCase(); }
    var all=queryAll("SELECT m.student_id, m.subject, m.term, m.period, m.score FROM marks m JOIN students st ON st.id=m.student_id WHERE st.class=? AND __yrok(m.academic_year)",[n['class']])||[];
    var peers=queryAll("SELECT id, status FROM students WHERE class=?",[n['class']])||[]; peers=peers.filter(function(q){ return ["graduated","inactive"].indexOf(q.status)<0||q.id==n.id; });
    var box={}, subs={};
    all.forEach(function(r){
      if(r.score==null||r.score===''||!isFinite(Number(r.score))) return;
      var p=up2(r.period), tm=String(r.term||'').trim(); if(!/^Term [123]$/.test(tm)||!/^(MONTH [123]|EXAM)$/.test(p)) return;
      var su=up2(r.subject); subs[su]=r.subject;
      var k=r.student_id+'|'+su+'|'+tm.slice(5)+'|'+p; (box[k]=box[k]||[]).push(Number(r.score));
    });
    function mark(id,su,t,p){ var a=box[id+'|'+su+'|'+t+'|'+p]; return a?a.reduce(function(q,w){return q+w;},0)/a.length:0; }
    function cat(id,su,t){ return (mark(id,su,t,'MONTH 1')+mark(id,su,t,'MONTH 2')+mark(id,su,t,'MONTH 3'))/3; }
    function maxFor(name){ var v=window.__rcMaxFor(n['class'],name); return v!=null?v:(t.scale||C.defaultMax); }
    /* every subject marked in this class counts, so a missed subject is zero too */
    if(typeof currentRole==='undefined'||currentRole!=='teacher'){
      var have={}; s.forEach(function(m){ have[up2(m.subject)]=1; });
      s=s.concat(Object.keys(subs).filter(function(k){ return !have[k] && (typeof __subjAllowed!=='function'||__subjAllowed(subs[k],n['class'])); }).map(function(k){ return {subject:subs[k]}; }));
      s=window.__rcOrder(s);
    }
    var names=Object.keys(subs).filter(function(k){ return typeof __subjAllowed!=='function'||__subjAllowed(subs[k],n['class']); });
    function pct(id,terms){ var got=0,max=0; names.forEach(function(su){ var M=maxFor(subs[su]); terms.forEach(function(k){ got+=(cat(id,su,k)+mark(id,su,k,'EXAM'))*M/100; max+=2*M; }); }); return max?got*100/max:0; }
    function place(terms){ if(!names.length) return ''; var me=Math.round(pct(n.id,terms)*100), better=0; peers.forEach(function(q){ if(q.id!=n.id&&Math.round(pct(q.id,terms)*100)>me) better++; }); return (better+1)+' over '+peers.length; }
    var cur=Number(String(t.term||'').replace(/\D/g,''))||1, upto=[1,2,3].slice(0,cur);
    function f(x){ return String(Math.round(x*10)/10); }
    function gr(p){ return letterGrade(p).letter; }
    var body=[], sm=0, sc=0, sx=0, sa=0, sam=0;
    s.forEach(function(m){
      var U=up2(m.subject), M=maxFor(m.subject), c=cat(n.id,U,cur)*M/100, x=mark(n.id,U,cur,'EXAM')*M/100;
      var hc=['MONTH 1','MONTH 2','MONTH 3'].some(function(p){ return box[n.id+'|'+U+'|'+cur+'|'+p]; }), he=!!box[n.id+'|'+U+'|'+cur+'|EXAM'];
      var at=0; upto.forEach(function(k){ at+=(cat(n.id,U,k)+mark(n.id,U,k,'EXAM'))*M/100; });
      var am=2*M*upto.length, p=(c+x)*50/M, ap=at*100/am; sm+=M; sc+=c; sx+=x; sa+=at; sam+=am;
      body.push([U,f(M),f(M),f(2*M),hc?f(c):'-',he?f(x):'-',(hc||he)?f(c+x):'-',f(p)+'%',gr(p),f(at),f(am),f(ap)+'%',gr(ap)]);
    });
    var tp=sm?(sc+sx)*50/sm:0, yp=sam?sa*100/sam:0, rows=body.length;
    body.push(['TOTAL',f(sm),f(sm),f(2*sm),f(sc),f(sx),f(sc+sx),f(tp)+'%','',f(sa),f(sam),f(yp)+'%','']);
    function sp(x,k){ return {content:x,colSpan:k,styles:{halign:'center'}}; }
    function foot(l,a,b){ body.push([{content:l,colSpan:4,styles:{halign:'left'}},sp(a,5),sp(b,4)]); }
    foot('Percentage',f(tp)+'%',f(yp)+'%');
    foot('Position',place([cur]),place(upto));
    foot('Comment',String(teacherRemark(tp)||''),String(teacherRemark(yp)||''));
    foot("Class teacher's signature",'',''); foot("Parent's signature",'','');
    var rh=Math.min(6.2,(284-52-100)/(rows+9)), sub=['CAT\n50%','EX\n50%','TOT','CAT\n50%','EX\n50%','TOT','%','GR','TOT','MAX','%','GR'];
    var cs={0:{cellWidth:54,halign:'left',fontStyle:'bold'}}; for(var q=1;q<=12;q++) cs[q]={cellWidth:11};
    var base={theme:'grid',margin:{left:12,right:12},styles:{fontSize:7,cellPadding:.6,minCellHeight:rh,lineColor:P,lineWidth:.2,textColor:TX,halign:'center',valign:'middle'},headStyles:{fillColor:LB,textColor:P,fontStyle:'bold',halign:'center',lineColor:P,lineWidth:.2}};
    e.autoTable(Object.assign({},base,{startY:99,columnStyles:cs,head:[[{content:C.labels.subjects,rowSpan:2},sp('MAXIMUM',3),sp('Term '+cur,5),sp('Annual Total',4)],sub],body:body,
      didParseCell:function(h){ if(h.section==='body'&&h.row.index===rows){ h.cell.styles.fillColor=LB; h.cell.styles.fontStyle='bold'; } }}));
    var o=(typeof GRADE_SCALE_ORDER!=='undefined')?GRADE_SCALE_ORDER:[];
    if(o.length) e.autoTable(Object.assign({},base,{startY:e.lastAutoTable.finalY+2,body:[['Final grade'].concat(o.map(function(k){ return GRADE_SCALE_RANGES[k]||''; })),['Letter grade'].concat(o),['Grade value'].concat(o.map(function(k,j){ return String(o.length-1-j); }))],styles:Object.assign({},base.styles,{minCellHeight:4,cellPadding:.4})}));
    var T=e.lastAutoTable.finalY+2, H=Math.min(30,284-T);
    e.setDrawColor(P[0],P[1],P[2]); e.setLineWidth(.3); e.rect(12,T,186,H); e.setTextColor(TX[0],TX[1],TX[2]); e.setFontSize(8);
    e.setFont(void 0,'bold'); e.text('Final Decision',15,T+5); e.text('Abbreviations',62,T+5); e.text('HEADTEACHER',128,T+5); e.text('Signature and stamp',195,T+5,{align:'right'});
    e.setFont(void 0,'normal'); e.text(['CAT: average of Month 1, 2 and 3','EX: End of Term Exam','GR: Letter grade','TOT: Total   MAX: Maximum'],62,T+9.5); e.text('Name: ........................',128,T+11);
    e.setTextColor(0,0,0);
  }
  var oldDraw=window.drawReportCardPage;
  function drawNew(e,t){
    var n=t.student, s=window.__rcOrder(t.marks), a=t.total, r=t.avg, o=t.band, l=t.term, i=t.mode, c=t.period, d=t.position||{}, SC=t.scale||0;
    var C=rcCfg(); RCC=C; var L=C.labels, RG={}; Object.keys(C.colors).forEach(function(k){ RG[k]=rgb(C.colors[k]); });
    var P=RG.primary, LB=RG.accent, TX=RG.text, LN=RG.line, VL=RG.value, NT=RG.note, WH=RG.onPrimary, monthly=(i==='monthly');
    var bc=RC_DEFAULTS.flagFrame, E=bc[0], V=bc[1], F=bc[2];
    e.setLineWidth(1.4); e.setDrawColor(E[0],E[1],E[2]); e.rect(4,4,202,289);
    e.setLineWidth(1.4); e.setDrawColor(V[0],V[1],V[2]); e.rect(5.6,5.6,198.8,285.8);
    e.setLineWidth(1.4); e.setDrawColor(F[0],F[1],F[2]); e.rect(7.2,7.2,195.6,282.6);
    e.setLineWidth(.3);
    /* header */
    var logo=getSetting('school_logo','');
    var drewLogo=false;
    if(logo&&/^data:image\/(png|jpeg|jpg);base64,/.test(logo)){ try{ e.addImage(logo,/png/.test(logo.slice(0,20))?'PNG':'JPEG',13,11,BOX.logo[0],BOX.logo[1]); drewLogo=true; }catch(x){} }
    if(!drewLogo){ e.setDrawColor(P[0],P[1],P[2]); e.setLineWidth(.3); try{ e.setLineDashPattern([1.2,1.2],0); }catch(x){} e.roundedRect(13,11,BOX.logo[0],BOX.logo[1],2,2,'S'); try{ e.setLineDashPattern([],0); }catch(x){} e.setTextColor(P[0],P[1],P[2]); e.setFont(void 0,'bold'); e.setFontSize(9); e.text(L.logo1,26,19.5,{align:'center'}); e.text(L.logo2,26,24.5,{align:'center'}); }
    e.setTextColor(P[0],P[1],P[2]); e.setFont(void 0,'bold'); e.setFontSize(15); [[C.header1,19.5],[C.header2,27.5]].forEach(function(h){ if(!h[0]) return; var z=15; e.setFontSize(z); while(z>8&&e.getTextWidth(h[0])>118){ z-=.5; e.setFontSize(z); } e.text(h[0],105,h[1],{align:'center'}); });
    var em=emblemData(); if(em){ try{ e.addImage(em,/^data:image\/png/.test(em)?'PNG':'JPEG',172,9.5,BOX.emblem[0],BOX.emblem[1]); }catch(x){} }
    var code=String(getSetting('school_code','')||'').trim(), dist=up(schoolDistrict()), sect=up(schoolSector());
    e.setTextColor(TX[0],TX[1],TX[2]); e.setFont(void 0,'bold'); e.setFontSize(11); e.text(schoolName().toUpperCase(),13,38.5);
    e.setFontSize(10); var loc=[dist,sect].filter(Boolean).join(C.locSep); if(loc) e.text(loc,13,44);
    if(code) e.text(code,13,49.5);
    var yr=getSetting('active_academic_year','')||String((new Date).getFullYear());
    e.setFontSize(9.5); e.text(L.schoolYear+' '+yr,198,45,{align:'right'});
    e.setTextColor(P[0],P[1],P[2]); e.setFontSize(13); e.text(i==='annual'?'Annual':(monthly?(c+' · '):'')+termLabel(l),198,51.5,{align:'right'});
    e.setDrawColor(LB[0],LB[1],LB[2]); e.setLineWidth(.4); e.line(12,53.5,198,53.5);
    /* title bar */
    e.setFillColor(P[0],P[1],P[2]); e.roundedRect(12,56.5,186,10,2.5,2.5,'F');
    e.setTextColor(WH[0],WH[1],WH[2]); e.setFont(void 0,'bold'); e.setFontSize(16); e.text(i==='annual'?C.titleAnnual:monthly?C.titleMonthly:C.titleTermly,105,63.7,{align:'center'});
    /* student details */
    function field(label,lx,x1,x2,y,val,bold,navy){
      e.setFont(void 0,'bold'); e.setFontSize(10); e.setTextColor(TX[0],TX[1],TX[2]); e.text(label,lx,y);
      e.setDrawColor(LN[0],LN[1],LN[2]); e.setLineWidth(.25); e.line(x1,y+1.2,x2,y+1.2);
      if(val!=null&&val!==''){ e.setFont(void 0,bold?'bold':'normal'); e.setFontSize(10); if(navy) e.setTextColor(P[0],P[1],P[2]); else e.setTextColor(VL[0],VL[1],VL[2]); e.text(String(val),x1+1.5,y-.4); }
    }
    var cnt=d.total; if(cnt==null){ try{ cnt=queryAll('SELECT COUNT(*) AS c FROM students WHERE class=?',[n['class']])[0].c; }catch(x){ cnt=''; } }
    field(L.studentName,12,46,198,76,n.name,true,false);
    field(L.born,12,24,70,85); e.setFont(void 0,'bold'); e.setFontSize(10); e.setTextColor(TX[0],TX[1],TX[2]); e.text(L.at,74,85); e.setDrawColor(LN[0],LN[1],LN[2]); e.setLineWidth(.25); e.line(80,86.2,132,86.2);
    field(L.cls,138,151,198,85,n['class'],true,true);
    field(L.id,12,27,82,94,n.id,false,false);
    field(L.nStudent,88,112,148,94,cnt,false,false);
    field(L.conduct,154,172,198,94);
    if(i==='termly'&&window.__rcStyle==='pro'){ drawProBody(e,t,P,LB,TX,C,cnt); return; }
    if(i==='annual'){ drawAnnualBody(e,t,P,LB,TX,C,cnt); return; }
    /* table */
    var nSub=s.length, avail=(284-60)-100, rowH=Math.min(7.6,avail/(nSub+2));
    var fs=rowH>=6.8?9.5:rowH>=5.8?8.5:rowH>=5?7.5:6.5, pad=Math.max(.6,(rowH-fs*0.3528*1.18)/2);
    var ranks=subjectRanks(n['class'],(i==='annual'?'':l),monthly?c:'');
    var monthKey=monthly?monthLabel(c,L):'';
    var head,body=[],sums,cs;
    function maxOf(m){ var v=window.__rcMaxFor(n['class'],m.subject); return v!=null?v:(SC||C.defaultMax); }
    var totMax=0, sm=0,s1=0,s2=0,s3=0,sx=0,st=0;
    s.forEach(function(m){
      var mx=maxOf(m); totMax+=mx;
      var tot=(SC&&m.conv!=null)?Number(m.conv):Number(m.score);
      var rk=(ranks[up(m.subject)]||{})[n.id]; var g=letterGrade(m.score);
      if(monthly){
        body.push([up(m.subject),fmt(mx),fmt(m.score),g.letter,rk!=null?String(rk):C.empty,subjectComment(m.subject,m.score)]);
        s1+=Number(m.score)||0;
      } else {
        [['month1'],['month2'],['month3'],['exam']].forEach(function(k,ix){ var v=m[k[0]]; if(v!=null&&isFinite(Number(v))){ if(ix===0)s1+=+v; if(ix===1)s2+=+v; if(ix===2)s3+=+v; if(ix===3)sx+=+v; } });
        st+=tot;
        body.push([up(m.subject),fmt(mx),fmt(m.month1),fmt(m.month2),fmt(m.month3),fmt(m.exam),fmt(tot),Number(m.score).toFixed(1)+C.unit,g.letter,rk!=null?String(rk):C.empty,subjectComment(m.subject,m.score)]);
      }
    });
    if(monthly){
      head=[[L.subjects,L.max,monthKey,L.grade,L.rank,L.comments]];
      body.push([L.total,fmt(totMax),fmt(s1),'','','']);
      cs={0:{cellWidth:50,fontStyle:'bold'},1:{halign:'center',cellWidth:18},2:{halign:'center',cellWidth:18,fontStyle:'bold'},3:{halign:'center',cellWidth:18,fontStyle:'bold'},4:{halign:'center',cellWidth:16},5:{cellWidth:'auto'}};
    } else {
      head=[[L.subjects,L.max,L.m1,L.m2,L.m3,L.ex,L.tot,L.avg,L.grade,L.rank,L.comments]];
      body.push([L.total,fmt(totMax),fmt(s1),fmt(s2),fmt(s3),fmt(sx),fmt(st),Number(r).toFixed(1)+C.unit,'','','']);
      cs={0:{cellWidth:38,fontStyle:'bold'},1:{halign:'center',cellWidth:11},2:{halign:'center',cellWidth:10.5},3:{halign:'center',cellWidth:10.5},4:{halign:'center',cellWidth:10.5},5:{halign:'center',cellWidth:10.5},6:{halign:'center',cellWidth:13,fontStyle:'bold'},7:{halign:'center',cellWidth:16},8:{halign:'center',cellWidth:11.5,fontStyle:'bold'},9:{halign:'center',cellWidth:10},10:{cellWidth:'auto',fontSize:Math.min(fs,6.5)}};
    }
    var lastIx=body.length-1;
    e.autoTable({head:head,body:body,startY:100,margin:{left:12,right:12},theme:'grid',
      styles:{fontSize:fs,cellPadding:{top:pad,bottom:pad,left:1.2,right:1.2},lineColor:P,lineWidth:.2,textColor:TX,valign:'middle',overflow:'ellipsize'},
      headStyles:{fillColor:LB,textColor:P,fontStyle:'bold',halign:'center',lineColor:P,lineWidth:.2,fontSize:Math.min(fs,8.5),overflow:'visible'},
      columnStyles:cs,
      didParseCell:function(h){ if(h.section==='head'&&h.column.index===0) h.cell.styles.halign='left'; if(h.section==='body'&&h.row.index===lastIx){ h.cell.styles.fillColor=LB; h.cell.styles.fontStyle='bold'; h.cell.styles.textColor=P; h.cell.styles.overflow='visible'; h.cell.styles.fontSize=Math.min(fs,8); if(h.column.index===0) h.cell.styles.halign='center'; } }
    });
    var T=e.lastAutoTable.finalY;
    /* summary line */
    var M=(d.position!=null&&d.position!=='')?String(d.position):C.empty;
    var cw=[46,40,46,54];
    var cells=[[L.avg,Number(r).toFixed(1)+C.unit],[L.rankLabel,M],[L.lates,''],[L.absences,'']];
    e.setDrawColor(P[0],P[1],P[2]); e.setLineWidth(.3); e.roundedRect(12,T+1.5,186,8.5,2,2,'S');
    var x=12; cells.forEach(function(ce,ix){
      var w=186/4, half=w*0.5;
      e.setFillColor(LB[0],LB[1],LB[2]); if(ix===0){ e.rect(x+.3,T+1.8,half-.3,7.9,'F'); } else { e.rect(x,T+1.8,half,7.9,'F'); }
      e.setFont(void 0,'bold'); e.setFontSize(10); e.setTextColor(P[0],P[1],P[2]); e.text(ce[0],x+2.5,T+7.4);
      e.setTextColor(TX[0],TX[1],TX[2]); e.text(ce[1],x+half+w*0.25,T+7.4,{align:'center'});
      if(ix>0){ e.setDrawColor(P[0],P[1],P[2]); e.setLineWidth(.2); e.line(x,T+1.5,x,T+10); }
      x+=w;
    });
    T+=13.5;
    /* grade key */
    e.setDrawColor(P[0],P[1],P[2]); e.setLineWidth(.3); e.roundedRect(12,T,186,7.5,2,2,'S');
    var ord=(typeof GRADE_SCALE_ORDER!=='undefined'?GRADE_SCALE_ORDER:Object.keys(typeof GRADE_SCALE_RANGES!=='undefined'?GRADE_SCALE_RANGES:{})), gw=186/Math.max(1,ord.length);
    ord.forEach(function(L,ix){
      var rg=String((GRADE_SCALE_RANGES||{})[L]||'').split(/[–-]/).map(Number).filter(function(v){return isFinite(v);}).sort(function(p,q){return p-q;});
      var txt=rg.length?(rg[0]+C.rangeSep+rg[rg.length-1]):'';
      if(ix>0){ e.setLineWidth(.2); e.line(12+ix*gw,T,12+ix*gw,T+7.5); }
      e.setFont(void 0,'bold'); e.setFontSize(9.5); e.setTextColor(P[0],P[1],P[2]); e.text(L+' '+txt,12+ix*gw+gw/2,T+5,{align:'center'});
    });
    T+=11.5;
    /* observations + signatures */
    var bottom=284, H=Math.max(34,bottom-T);
    function box(x,y,w,hh,title,hb){ e.setFillColor(P[0],P[1],P[2]); e.roundedRect(x,y,w,hb,2,2,'F'); e.setTextColor(WH[0],WH[1],WH[2]); e.setFont(void 0,'bold'); e.setFontSize(11); e.text(title,x+w/2,y+hb*0.68,{align:'center'}); e.setDrawColor(P[0],P[1],P[2]); e.setLineWidth(.3); e.roundedRect(x,y+hb-2,w,hh-hb+2,2,2,'S'); }
    var obsW=100, sigW=84, sigX=12+obsW+2;
    box(12,T,obsW,H,L.observations,8.5);
    var sigH=(H-3)/2;
    box(sigX,T,sigW,sigH,L.teacherSig,8.5);
    box(sigX,T+sigH+3,sigW,sigH,L.parentSig,8.5);
    try{ var rem=teacherRemark(n.name,o); e.setFont(void 0,'italic'); e.setFontSize(8.5); e.setTextColor(NT[0],NT[1],NT[2]); e.text(e.splitTextToSize(rem,obsW-8),16,T+15); }catch(x){}
    e.setTextColor(0,0,0);
  }
  window.drawReportCardPage=function(e,t){ if(t&&(t.mode==='monthly'||t.mode==='termly'||t.mode==='annual')){ try{ return drawNew(e,t); }catch(x){ console.error('[RC] new template failed, using old one',x); } } return oldDraw.apply(this,arguments); };

  /* ---------- Admin: Report Card Setup ---------- */
  var st={g:'',path:''};
  var TEXT_FIELDS=[['header1','Top line 1 (country / authority)'],['header2','Top line 2 (ministry / department)'],['titleMonthly','Monthly card title'],['titleTermly','Termly card title'],
    ['termFormat','Term wording ({n} = number, {ord} = suffix)'],['unit','Average unit'],['empty','Sign for an empty cell'],['rangeSep','Grade range separator'],['locSep','District / sector separator'],['defaultLevel','Level used for subjects without a level']];
  var LABEL_NAMES=[['subjects','Subjects column'],['max','Max column'],['m1','Month 1 column'],['m2','Month 2 column'],['m3','Month 3 column'],['ex','Exam column'],['tot','Total column'],['avg','Average (column and summary)'],['grade','Grade column'],['rank','Rank column'],['comments','Comments column'],['total','Total row'],
    ['studentName','Student name'],['born','Born'],['at','Birth place word'],['cls','Class'],['id','ID number'],['nStudent','Class size'],['conduct','Conduct'],['rankLabel','Rank (summary)'],['lates','Lates'],['absences','Absences'],
    ['observations','Observations box'],['teacherSig','Teacher signature box'],['parentSig','Parent signature box'],['schoolYear','School year'],['logo1','Empty logo box, line 1'],['logo2','Empty logo box, line 2']];
  var COLOR_NAMES=[['primary','Main colour (title bar, lines, headings)'],['accent','Light fill (table header, summary)'],['text','Text'],['line','Field lines'],['value','Typed values'],['note','Remark text'],['onPrimary','Text on the main colour']];
  function gv(id){ var x=document.getElementById(id); return x?x.value:null; }
  function listSubjects(g,path){
    var rows=[]; try{ rows=queryAll('SELECT name, level FROM subjects ORDER BY name'); }catch(e){}
    var dl=rcCfg().defaultLevel, seen={}, out=[], all=[];
    rows.forEach(function(r){
      var nm=String(r.name||'').trim(); if(!nm) return; var k=up(nm); if(!seen[k]){ seen[k]=1; all.push(nm); }
      var lv=String(r.level||dl); if(groupOfName(lv)!==g) return;
      if(hasPaths(g)){ var pp=compact(lv).replace(/^[A-Z]+\d+/,''); if(path){ if(pp.indexOf(path)<0) return; } else if(pp&&pathways().some(function(p){return pp.indexOf(p)>=0;})) return; }
      if(out.indexOf(nm)<0&&!out.some(function(o){return up(o)===k;})) out.push(nm);
    });
    return out.length?out:all;
  }
  window.closeRcSetup=function(){ var m=document.getElementById('rcSetupModal'); if(m) m.remove(); };
  function curKey(){ return hasPaths(st.g)?(st.g+'|'+st.path):st.g; }
  function inp(id,v,extra){ return '<input id="'+id+'" class="form-control" value="'+esc(v)+'" style="margin:0;width:100%" '+(extra||'')+'>'; }
  function fld(label,html,w){ return '<div style="flex:1 1 '+(w||200)+'px;min-width:'+(w||200)+'px"><div style="font-size:12px;font-weight:700;margin-bottom:2px">'+esc(label)+'</div>'+html+'</div>'; }
  function sec(t){ return '<div style="font-weight:700;margin:18px 0 6px;border-top:1px solid #e2e8f0;padding-top:12px">'+t+'</div>'; }
  function render(){
    var box=document.getElementById('rcSetupBody'); if(!box) return;
    var C=rcCfg(), gs=C.levelGroups; if(!groupDef(st.g)) st.g=gs[0].key;
    var all=cfg('report_max',{}), cur=all[curKey()]||{}, subs=listSubjects(st.g,st.path), dm=C.defaultMax;
    Object.keys(cur).forEach(function(k){ if(!subs.some(function(s){return up(s)===k;})) subs.push(k); });
    var h='<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:10px"><div><div style="font-size:12px;font-weight:700">Level group</div><select id="rcsG" class="form-control" onchange="rcSetupPick()">'+gs.map(function(g){return '<option value="'+esc(g.key)+'"'+(g.key===st.g?' selected':'')+'>'+esc(g.label)+'</option>';}).join('')+'</select></div>';
    if(hasPaths(st.g)){
      var ps=pathways();
      h+='<div><div style="font-size:12px;font-weight:700">Pathway</div><select id="rcsP" class="form-control" onchange="rcSetupPick()"><option value="">(no pathway)</option>'+ps.map(function(p){return '<option value="'+esc(p)+'"'+(p===st.path?' selected':'')+'>'+esc(p)+'</option>';}).join('')+'</select></div>'+
        '<div><div style="font-size:12px;font-weight:700">Add pathway</div><div style="display:flex;gap:6px"><input id="rcsNewP" class="form-control" placeholder="Pathway text" style="width:110px"><button class="btn" type="button" onclick="rcSetupAddPath()">Add</button>'+(st.path?'<button class="btn red" type="button" onclick="rcSetupDelPath()">Remove</button>':'')+'</div></div>';
    }
    h+='</div>';
    if(hasPaths(st.g)) h+='<div style="font-size:12px;color:#555;margin-bottom:8px">A pathway is found when the class name contains the pathway text.</div>';
    h+='<div style="font-size:12px;color:#555;margin-bottom:6px">Type the Max for each subject. Empty = '+esc(dm)+'.</div><table style="width:100%;border-collapse:collapse;font-size:13px"><tbody>'+
      subs.map(function(sn){ var v=cur[up(sn)]; return '<tr style="border-top:1px solid #e2e8f0"><td style="padding:6px;font-weight:600">'+esc(sn)+'</td><td style="padding:6px;width:110px"><input class="form-control rcsMax" data-s="'+esc(up(sn))+'" type="number" min="1" step="any" placeholder="'+esc(dm)+'" value="'+(v>0?v:'')+'" style="margin:0"></td></tr>'; }).join('')+
      '</tbody></table><div style="display:flex;gap:6px;margin-top:8px"><input id="rcsNewS" class="form-control" placeholder="Add a subject name" style="flex:1"><button class="btn" type="button" onclick="rcSetupAddSubj()">Add subject</button></div>';
    /* level groups */
    h+=sec('Level groups')+'<div style="font-size:12px;color:#555;margin-bottom:6px">A class belongs to a group when its name starts with the letters, followed by a number from-to (for example letters S, from 4, to 6). Tick pathways when classes of the group have a pathway text.</div>'+
      '<div style="display:flex;gap:6px;font-size:11px;font-weight:700;color:#555"><div style="flex:2;min-width:150px">Group name</div><div style="width:60px">Letters</div><div style="width:64px">From</div><div style="width:64px">To</div></div>'+
      gs.map(function(g){ return '<div class="rcgRow" data-k="'+esc(g.key)+'" style="display:flex;gap:6px;align-items:center;margin-bottom:6px;flex-wrap:wrap"><input class="form-control rcgL" value="'+esc(g.label)+'" style="margin:0;flex:2;min-width:150px"><input class="form-control rcgP" value="'+esc(g.prefix)+'" style="margin:0;width:60px"><input class="form-control rcgF" type="number" min="0" value="'+g.from+'" style="margin:0;width:64px"><input class="form-control rcgT" type="number" min="0" value="'+g.to+'" style="margin:0;width:64px"><label style="font-size:12px"><input class="rcgX" type="checkbox"'+(g.paths?' checked':'')+'> pathways</label><button class="btn red" type="button" onclick="rcGroupDel(\''+g.key+'\')">Remove</button></div>'; }).join('')+
      '<button class="btn" type="button" onclick="rcGroupAdd()">Add level group</button>';
    /* school details */
    var emS=getSetting('school_emblem',''), emTxt=emS==='none'?'No emblem':(/^data:image\/(png|jpeg|jpg);base64,/.test(emS)?'Custom emblem':'Default emblem');
    h+=sec('School details on the report card')+'<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end"><div><div style="font-size:12px">School code</div><input id="rcsCode" class="form-control" value="'+esc(getSetting('school_code','')||'')+'" style="margin:0;width:180px"></div>'+
      '<div><div style="font-size:12px">School logo (optional)</div><input id="rcsLogo" type="file" accept="image/png,image/jpeg">'+(getSetting('school_logo','')?'<button class="btn red" type="button" onclick="rcSetupClearLogo()">Remove logo</button>':'')+'</div></div>'+
      '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-top:10px"><div><div style="font-size:12px">Emblem / coat of arms: '+emTxt+'</div><input id="rcsEmblem" type="file" accept="image/png,image/jpeg"></div><button class="btn" type="button" onclick="rcSetupEmblem(\'\')">Use default emblem</button><button class="btn red" type="button" onclick="rcSetupEmblem(\'none\')">No emblem</button></div>';
    /* wording */
    h+=sec('Card wording')+'<div style="font-size:12px;color:#555;margin-bottom:6px">Leave a top line empty to hide it. Long texts are made smaller to fit; very long labels may not fit their box.</div><div style="display:flex;gap:10px;flex-wrap:wrap">'+
      TEXT_FIELDS.map(function(f){ return fld(f[1],inp('rcc_'+f[0],C[f[0]])); }).join('')+
      fld('Term suffixes for 1, 2, 3 and others (separate with commas)',inp('rcc_ordinals',C.ordinals.join(',')))+
      fld('Max used when a subject has none',inp('rcc_defaultMax',C.defaultMax,'type="number" min="1" step="any"'))+'</div>'+
      '<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:600;font-size:13px">Column and label names</summary><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">'+
      LABEL_NAMES.map(function(f){ return fld(f[1],inp('rcl_'+f[0],C.labels[f[0]]),150); }).join('')+'</div></details>';
    /* colours */
    h+=sec('Card colours')+'<div style="display:flex;gap:12px;flex-wrap:wrap">'+
      COLOR_NAMES.map(function(f){ return '<label style="font-size:12px;display:flex;flex-direction:column;gap:2px;min-width:150px"><span style="font-weight:700">'+esc(f[1])+'</span><input id="rcn_'+f[0]+'" type="color" value="'+esc(C.colors[f[0]])+'" style="width:60px;height:30px;padding:0;border:1px solid #cbd5e1"></label>'; }).join('')+'</div>'+
      '<div style="margin-top:14px"><button class="btn red" type="button" onclick="rcSetupResetCard()">Reset wording, colours and level groups to the standard</button></div>';
    box.innerHTML=h;
  }
  function readInputs(){
    var all=cfg('report_max',{}), key=curKey(), o={};
    document.querySelectorAll('.rcsMax').forEach(function(i){ var v=Number(i.value); if(v>0) o[i.getAttribute('data-s')]=v; });
    if(Object.keys(o).length) all[key]=o; else delete all[key];
    return all;
  }
  /* reads the wording / colour / level-group inputs and keeps only what differs from RC_DEFAULTS */
  function readCard(){
    var D=RC_DEFAULTS, o={};
    if(!document.getElementById('rcc_header1')) return cfg('report_card_cfg',{});
    TEXT_FIELDS.forEach(function(f){ var v=gv('rcc_'+f[0]); if(v!==null&&v!==D[f[0]]) o[f[0]]=v; });
    var ord=gv('rcc_ordinals'); if(ord!==null){ var a=ord.split(',').map(function(s){return s.trim();}); if(a.length===D.ordinals.length&&a.join(',')!==D.ordinals.join(',')) o.ordinals=a; }
    var dm=Number(gv('rcc_defaultMax')); if(dm>0&&dm!==D.defaultMax) o.defaultMax=dm;
    var lb={}; LABEL_NAMES.forEach(function(f){ var v=gv('rcl_'+f[0]); if(v!==null&&v!==D.labels[f[0]]) lb[f[0]]=v; }); if(Object.keys(lb).length) o.labels=lb;
    var cl={}; COLOR_NAMES.forEach(function(f){ var v=gv('rcn_'+f[0]); if(v&&v.toLowerCase()!==D.colors[f[0]].toLowerCase()) cl[f[0]]=v; }); if(Object.keys(cl).length) o.colors=cl;
    var rows=document.querySelectorAll('.rcgRow');
    if(rows.length){
      var gl=[]; rows.forEach(function(r){ gl.push({key:r.getAttribute('data-k'),label:r.querySelector('.rcgL').value,prefix:r.querySelector('.rcgP').value,from:r.querySelector('.rcgF').value,to:r.querySelector('.rcgT').value,paths:r.querySelector('.rcgX').checked}); });
      var ok=validGroups(gl,null);
      if(!ok||ok.length!==gl.length){ var prev=cfg('report_card_cfg',{}).levelGroups; if(Array.isArray(prev)) o.levelGroups=prev; toast('A level group with a missing or invalid field was not saved'); }
      else if(JSON.stringify(ok)!==JSON.stringify(D.levelGroups)) o.levelGroups=ok;
    }
    return o;
  }
  function persistAll(){
    setSharedSetting('report_max',JSON.stringify(readInputs()));
    var o=readCard(); setSharedSetting('report_card_cfg',Object.keys(o).length?JSON.stringify(o):'');
    var code=gv('rcsCode'); if(code!==null) setSharedSetting('school_code',String(code).trim());
  }
  function loadFit(file,w,h,bg,type,ok,bad){
    var rd=new FileReader(); rd.onerror=bad;
    rd.onload=function(){ var im=new Image(); im.onerror=bad; im.onload=function(){
      var cv=document.createElement('canvas'); cv.width=w; cv.height=h; var cx=cv.getContext('2d');
      if(bg){ cx.fillStyle=bg; cx.fillRect(0,0,w,h); }
      var sc=Math.min(w/im.width,h/im.height), dw=im.width*sc, dh=im.height*sc; cx.drawImage(im,(w-dw)/2,(h-dh)/2,dw,dh);
      ok(cv.toDataURL(type,0.85));
    }; im.src=rd.result; };
    rd.readAsDataURL(file);
  }
  window.rcSetupPick=function(){ persistAll(); var g=document.getElementById('rcsG'); if(g) st.g=g.value; var p=document.getElementById('rcsP'); st.path=(hasPaths(st.g)&&p)?p.value:''; render(); };
  window.rcSetupAddPath=function(){ var v=compact(document.getElementById('rcsNewP').value); if(!v) return; var ps=pathways(); if(ps.indexOf(v)<0) ps.push(v); persistAll(); setSharedSetting('report_max_paths',JSON.stringify(ps)); st.path=v; render(); };
  window.rcSetupDelPath=function(){ if(!st.path||!confirm('Remove pathway '+st.path+' and its Max values?')) return; var ps=pathways().filter(function(p){return p!==st.path;}); var all=cfg('report_max',{}); delete all[st.g+'|'+st.path]; setSharedSetting('report_max',JSON.stringify(all)); setSharedSetting('report_max_paths',JSON.stringify(ps)); st.path=''; render(); };
  window.rcSetupAddSubj=function(){ var inp=document.getElementById('rcsNewS'), v=String(inp.value||'').trim(); if(!v) return; var all=readInputs(); var key=curKey(); all[key]=all[key]||{}; if(!(up(v) in all[key])) all[key][up(v)]=rcCfg().defaultMax; setSharedSetting('report_max',JSON.stringify(all)); render(); };
  window.rcGroupAdd=function(){
    persistAll(); var o=cfg('report_card_cfg',{}); if(Array.isArray(o)) o={};
    var gs=rcCfg().levelGroups.slice(); gs.push({key:'G'+Date.now().toString(36),label:'New group',prefix:gs[gs.length-1].prefix,from:1,to:1,paths:false});
    o.levelGroups=gs; setSharedSetting('report_card_cfg',JSON.stringify(o)); render();
  };
  window.rcGroupDel=function(k){
    var gs=rcCfg().levelGroups; if(gs.length<2){ toast('At least one level group is needed'); return; }
    if(!confirm('Remove this level group and its Max values?')) return;
    persistAll(); var o=cfg('report_card_cfg',{}); if(Array.isArray(o)) o={};
    o.levelGroups=rcCfg().levelGroups.filter(function(g){return g.key!==k;}); setSharedSetting('report_card_cfg',JSON.stringify(o));
    var all=cfg('report_max',{}); Object.keys(all).forEach(function(x){ if(x===k||x.indexOf(k+'|')===0) delete all[x]; }); setSharedSetting('report_max',JSON.stringify(all));
    if(st.g===k){ st.g=''; st.path=''; } render();
  };
  window.rcSetupResetCard=function(){ if(!confirm('Reset all card wording, colours and level groups to the standard? Max values, logo and emblem are kept.')) return; persistAll(); setSharedSetting('report_card_cfg',''); render(); toast('Card wording reset to the standard'); };
  window.rcSetupClearLogo=function(){ persistAll(); setSharedSetting('school_logo',''); render(); };
  window.rcSetupEmblem=function(v){ persistAll(); setSharedSetting('school_emblem',v); render(); };
  window.rcSetupSave=function(){
    if(currentRole!=='admin'){ toast('Only the admin can do this'); return; }
    persistAll();
    var jobs=[], fl=document.getElementById('rcsLogo'), fe=document.getElementById('rcsEmblem');
    var lw=300, lh=Math.round(lw*BOX.logo[1]/BOX.logo[0]), ew=300, eh=Math.round(ew*BOX.emblem[1]/BOX.emblem[0]);
    if(fl&&fl.files&&fl.files[0]) jobs.push({f:fl.files[0],k:'school_logo',w:lw,h:lh,bg:'#fff',t:'image/jpeg'});
    if(fe&&fe.files&&fe.files[0]) jobs.push({f:fe.files[0],k:'school_emblem',w:ew,h:eh,bg:null,t:'image/png'});
    function done(){ closeRcSetup(); toast('Report card setup saved'); }
    if(!jobs.length){ done(); return; }
    var left=jobs.length, failed=false;
    jobs.forEach(function(j){ loadFit(j.f,j.w,j.h,j.bg,j.t,function(url){ setSharedSetting(j.k,url); left--; if(!left&&!failed) done(); },function(){ if(!failed) toast('That image could not be read'); failed=true; }); });
  };
  window.openRcSetup=function(){
    if(currentRole!=='admin'){ toast('Only the admin can do this'); return; }
    closeRcSetup();
    var html='<div id="rcSetupModal" style="position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px"><div style="background:#fff;color:#111;border-radius:12px;max-width:700px;width:100%;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,.3)"><div style="padding:16px 20px 4px;font-size:18px;font-weight:700">Report Card Setup</div><div style="padding:0 20px 8px;font-size:12px;color:#555">Max per subject, level groups, school details, wording and colours of the Monthly and Termly report cards. Marks and averages are not changed.</div><div id="rcSetupBody" style="padding:0 20px;overflow:auto;flex:1"></div><div style="padding:14px 20px;display:flex;gap:10px;justify-content:flex-end;border-top:1px solid #e2e8f0"><button class="btn outline" onclick="closeRcSetup()">Cancel</button><button class="btn" onclick="rcSetupSave()">Save</button></div></div></div>';
    document.body.insertAdjacentHTML('beforeend',html); render();
  };
  function showBtn(){ try{ var on=(typeof currentRole!=='undefined'&&currentRole==='admin'); var b=document.getElementById('rcSetupBtn'); if(b) b.style.display=on?'':'none'; }catch(e){} }
  setInterval(showBtn,1000); showBtn();
})()