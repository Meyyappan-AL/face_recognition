document.addEventListener('DOMContentLoaded',()=>{
  const $=id=>document.getElementById(id);
  const esc=s=>(s??'').toString().replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const msg=(t,c='text-muted')=>{const e=$('sumMsg'); if(e){e.className='small mb-2 '+c; e.textContent=t;}};
  let selectedSemester=null,lastOverview=null,detailData={days:[],days_present:[],days_absent:[],overall:[],hours:[],od_ml:[]}, detailKind='days', detailRows=[];
  function fmtDate(iso){ if(!iso) return '-'; const d=new Date(iso+'T00:00:00'); if(isNaN(d)) return iso; return d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}); }
  function renderGoal(o){
    const el=$('goalResult'), targetEl=$('goalTarget'); if(!el||!targetEl) return;
    const target=Math.max(0,Math.min(100,Number(targetEl.value)||0));
    const attended=Number(o.present_periods||0)+Number(o.late_periods||0)+Number(o.od_periods||0)+Number(o.medical_periods||0);
    const total=Number(o.scheduled_periods||o.total_periods_marked||0);
    if(!target||!total){el.textContent='Not enough scheduled periods yet for a goal estimate.';return;}
    const pct=(attended*100/total);
    if(pct>=target){ const canMiss=Math.max(0,Math.floor(attended*100/target)-total); el.innerHTML=`You are at <strong>${pct.toFixed(2)}%</strong>. You can miss up to <strong>${canMiss}</strong> more counted period(s) and stay at/above <strong>${target}%</strong>.`; }
    else if(target>=100){ el.innerHTML=`You are at <strong>${pct.toFixed(2)}%</strong>. Attend all remaining counted periods to reach <strong>100%</strong>.`; }
    else { const need=Math.ceil((target*total-100*attended)/(100-target)); el.innerHTML=`You are at <strong>${pct.toFixed(2)}%</strong>. Attend the next <strong>${Math.max(0,need)}</strong> counted period(s) consecutively to reach <strong>${target}%</strong>.`; }
  }
  function renderDetailTable(){
    const isOd=detailKind==='od_ml';
    const isPeriod=detailKind==='overall' || detailKind==='hours';
    const isDay=detailKind==='days' || detailKind==='days_present' || detailKind==='days_absent';
    $('periodFilters').classList.toggle('d-none', !isPeriod);
    if(isOd){
      $('detailHead').innerHTML='<tr><th>Date</th><th>Periods</th><th>Status</th></tr>';
    } else if(isDay){
      $('detailHead').innerHTML='<tr><th>Date</th><th>Period</th><th>Status</th></tr>';
    } else {
      $('detailHead').innerHTML='<tr><th>Date</th><th>Period</th><th>Subject</th><th>Staff</th><th>Status</th></tr>';
    }
    let rows=[...detailRows];
    if(isPeriod){
      const st=$('detailStatus').value, pd=$('detailPeriod').value, q=($('detailSearch').value||'').toLowerCase().trim();
      if(st) rows=rows.filter(r=>String(r.status||'')===st);
      if(pd) rows=rows.filter(r=>String(r.period||'')===String(pd));
      if(q) rows=rows.filter(r=>`${r.subject||''} ${r.staff||''}`.toLowerCase().includes(q));
    }
    if($('detailCount')) $('detailCount').textContent=rows.length+' row(s)';
    const cols=isOd?3:(isDay?3:5);
    if(!rows.length){ $('detailBody').innerHTML=`<tr><td colspan="${cols}" class="text-muted small">No data available.</td></tr>`; return; }
    $('detailBody').innerHTML = rows.map(r=>{
      if(isOd) return `<tr><td>${esc(fmtDate(r.date)||r.date||'-')}</td><td>${esc(r.period??'-')}</td><td>${esc(r.status||'-')}</td></tr>`;
      if(isDay) return `<tr><td>${esc(fmtDate(r.date)||r.date||'-')}</td><td>${esc(r.period??'-')}</td><td>${esc(r.status||'-')}</td></tr>`;
      return `<tr><td>${esc(fmtDate(r.date)||r.date||'-')}</td><td>${esc(r.period??'-')}</td><td>${esc(r.subject||'-')}</td><td>${esc(r.staff||'-')}</td><td>${esc(r.status||'-')}</td></tr>`;
    }).join('');
  }
  function openDetail(kind){
    detailKind=kind;
    const titles={days:'Day-wise Details',days_present:'Present Days',days_absent:'Absent Days',overall:'Period-wise Details',hours:'Period-wise Details',od_ml:'OD / Late / Medical Leave (Day-wise)'};
    detailRows=(detailData&&detailData[kind])||[];
    $('detailTitle').textContent=titles[kind]||'Details';
    if($('detailStatus')) $('detailStatus').value='';
    if($('detailPeriod')) $('detailPeriod').value='';
    if($('detailSearch')) $('detailSearch').value='';
    renderDetailTable();
    bootstrap.Modal.getOrCreateInstance($('detailModal')).show();
  }
  document.addEventListener('click',e=>{const b=e.target.closest('.detail-btn'); if(!b) return; e.preventDefault(); openDetail(b.dataset.detail);});

  async function load(semesterId){
    const target=(semesterId===undefined?selectedSemester:semesterId); msg('Loading...');
    try{
      const sel=$('semSelect'), opt=sel?.selectedOptions?.[0];
      const semNo=opt?.getAttribute('data-sem-no')||'', batch=opt?.getAttribute('data-batch')||'';
      const params=new URLSearchParams(); if(semNo) params.set('sem_no',semNo); if(batch) params.set('batch_start_year',batch); if(!semNo && target) params.set('semester_id',target);
      const qs=params.toString()?('?'+params.toString()):'';
      const r=await fetch('/api/student/dashboard'+qs,{credentials:'same-origin'});
      const d=await r.json().catch(()=>({}));
      if(!r.ok||!d.ok){msg(d.error||'Failed to load.','text-danger'); return;}
      render(d); msg('');
    }catch(e){console.error(e); msg('Load error: '+(e.message||e),'text-danger');}
  }

  function render(d){
    const o=d.overview||{}; lastOverview=o; selectedSemester=o.semester_id||selectedSemester;
    const range=`${fmtDate(o.from)} - ${fmtDate(o.to)}${o.is_current?' (ongoing)':''}`;
    $('summaryRange').textContent=`${o.semester_label||'Semester'} | ${range}`;
    $('mWork').textContent=o.working_days_till_date ?? o.working_days ?? 0;
    $('mPresent').textContent=o.days_present ?? 0;
    $('mAbsent').textContent=o.days_absent ?? 0;
    $('mPct').textContent=(o.attendance_percentage ?? 0)+'%';
    $('mMarked').textContent=(Number(o.present_periods||0)+Number(o.late_periods||0)+Number(o.od_periods||0)+Number(o.medical_periods||0));
    $('mScheduled').textContent=o.scheduled_periods ?? 0;
    $('mOd').textContent=o.od_periods ?? 0;
    $('mLate').textContent=o.late_periods ?? 0;
    $('mMl').textContent=o.medical_periods ?? 0;
    $('mAbsentP').textContent=o.absent_periods ?? 0;
    $('mNotMarked').textContent=o.unmarked_periods ?? 0;
    $('mHour').textContent=`${o.total_periods_marked??0}/${o.scheduled_periods??0}`;
    const credited=Number(o.present_periods||0)+Number(o.late_periods||0)+Number(o.od_periods||0)+Number(o.medical_periods||0);
    $('overviewDetail').textContent=`Overall % = credited scheduled periods / total scheduled working periods. Credited=${credited} (Present ${o.present_periods??0}, Late ${o.late_periods??0}, OD ${o.od_periods??0}, Medical Leave ${o.medical_periods??0}). Not credited include Absent/N ${o.absent_periods??0} and Unmarked ${o.unmarked_periods??0}. Total scheduled periods: ${o.scheduled_periods??0}.`;
    const warn=$('pctWarning'); const pct=Number(o.attendance_percentage??0), threshold=Number(o.threshold??75);
    if((o.total_periods_marked||0)>0 && pct<threshold){ warn.classList.remove('d-none'); warn.innerHTML=`<strong>Attendance warning:</strong> ${pct}% is below required ${threshold}%.`; }
    else warn.classList.add('d-none');
    const targetEl=$('goalTarget'); if(targetEl && !targetEl.dataset.touched) targetEl.value=String(o.threshold??75);
    renderGoal(o);
    detailData=d.details || {days:[],days_present:[],days_absent:[],overall:[],hours:[],od_ml:[]};
    const sel=$('semSelect');
    if(sel){ const opts=d.semesters||[]; if(sel.dataset.sig!==JSON.stringify(opts.map(x=>x.id))){ sel.innerHTML=opts.map(x=>{const cur=x.is_current||x.status==='current'; return `<option value="${x.id}" data-sem-no="${x.sem_no||''}" data-batch="${x.batch_start_year||''}">${esc(x.label||('Sem '+(x.sem_no||'?')))}${cur?' (current)':''}</option>`;}).join(''); sel.dataset.sig=JSON.stringify(opts.map(x=>x.id)); } if(o.semester_id) sel.value=String(o.semester_id); }
  }

  $('refreshBtn')?.addEventListener('click',()=>load());
  $('semSelect')?.addEventListener('change',()=>load(null));
  $('goalTarget')?.addEventListener('input',()=>{ $('goalTarget').dataset.touched='1'; if(lastOverview) renderGoal(lastOverview); });
  ['detailStatus','detailPeriod','detailSearch'].forEach(id=>{ const el=$(id); if(!el) return; const evt=id==='detailSearch'?'input':'change'; el.addEventListener(evt,renderDetailTable); });
  load();
});
