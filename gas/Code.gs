/** BIP Manager API entry point. All privileged work stays server-side. */
function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    assertAccess_();
    const data = route_(String(req.action || ''), req.payload || {});
    return json_({ok:true,data:data});
  } catch (err) {
    return json_({ok:false,error:String(err && err.message || err)});
  }
}
function doGet() { return json_({ok:true,data:{app:'BIP Manager API',status:'online'}}); }
function route_(a,p) {
  switch(a) {
    case 'dashboard': return dashboard_();
    case 'articles.list': return listArticles_(p);
    case 'articles.get': return getArticle_(p.recordId);
    case 'articles.create': return createArticle_(p);
    case 'articles.update': return updateArticle_(p);
    case 'articles.delete': return deleteArticle_(p.recordId);
    case 'report.preview': return previewReport_(p);
    case 'report.generate': return generateReport_(p);
    case 'history.reports': return history_('Report_History',p.limit);
    case 'history.backups': return history_('Backup_History',p.limit);
    case 'history.logs': return logs_(p);
    case 'backup.create': return createBackup_();
    default: throw new Error('Aksi API tidak dikenal: '+a);
  }
}
function setup() {
  const ss=ss_(); ss.setSpreadsheetTimeZone('Asia/Jakarta');
  ['Data','Publications','Input','Activity_Log','Report_History','Backup_History','Settings'].forEach(n=>{if(!ss.getSheetByName(n)) throw new Error('Sheet wajib tidak ditemukan: '+n);});
  return 'BIP Manager siap';
}
function assertAccess_() {
  const props=PropertiesService.getScriptProperties();
  const policy=(setting_('ACCESS_POLICY')||'OWNER_ONLY').toUpperCase();
  if(policy!=='OWNER_ONLY') throw new Error('ACCESS_POLICY tidak didukung; gunakan OWNER_ONLY.');
  const email=(Session.getEffectiveUser().getEmail()||'').toLowerCase();
  const owner=(props.getProperty('OWNER_EMAIL')||'').toLowerCase();
  const allowed=(props.getProperty('AUTHORIZED_EMAILS')||setting_('AUTHORIZED_EMAILS')||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean);
  if(!email || (!owner && !allowed.length) || (email!==owner && allowed.indexOf(email)<0)) throw new Error('Akses ditolak. Identitas akun tidak tersedia atau belum diotorisasi.');
}
function ss_(){const id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');if(!id)throw new Error('Script Property SPREADSHEET_ID belum diisi.');return SpreadsheetApp.openById(id);}
function sh_(n){const s=ss_().getSheetByName(n);if(!s)throw new Error('Sheet tidak ditemukan: '+n);return s;}
function headers_(s){return s.getRange(1,1,1,s.getLastColumn()).getValues()[0].map(x=>String(x||'').trim());}
function rows_(name){const s=sh_(name),h=headers_(s),v=s.getDataRange().getValues();return v.slice(1).map((r,i)=>{const o={_row:i+2};h.forEach((k,j)=>{if(k)o[k]=r[j];});return o;});}
function normId_(x){return String(x||'').replace(/-/g,'').toUpperCase().trim();}
function dateStr_(x){if(!x)return '';if(Object.prototype.toString.call(x)==='[object Date]'&&!isNaN(x))return Utilities.formatDate(x,'Asia/Jakarta','yyyy-MM-dd');const s=String(x);return /^\d{4}-\d{2}-\d{2}/.test(s)?s.slice(0,10):'';}
function isoNow_(){return Utilities.formatDate(new Date(),'Asia/Jakarta',"yyyy-MM-dd'T'HH:mm:ss");}
function activeData_(){return rows_('Data').filter(r=>String(r.Article_ID||'').trim() && Number(r.Is_Deleted||0)===0 && r.Code!== 'Total By Status');}
function publicationMap_(){const m={};rows_('Publications').filter(r=>r.Article_ID).forEach(r=>{const k=normId_(r.Article_ID),t=dateStr_(r.Updated_At)||String(r.Updated_At||'');if(!m[k]||t>m[k]._updated)m[k]={Publication_Status:r.Publication_Status||'',Volume:r.Volume||'',Issue:r.Issue||'',Publication_URL:r.Publication_URL||'',_updated:t};});return m;}
function combined_(){const pm=publicationMap_();return activeData_().map(r=>Object.assign({recordId:r.Record_ID||'',no:r.No||'',code:String(r.Code||''),title:r.Title||'',status:r.Status||'',workDate:dateStr_(r.Work_Date),notes:r.Notes||'',articleId:r.Article_ID||'',identityCheck:r.Identity_Check||''},pm[normId_(r.Article_ID)]||{Publication_Status:'',Volume:'',Issue:'',Publication_URL:''}));}
function statusCounts_(a){const out={Review:0,Revisi:0,'Ubah Template':0,'Make Article/Skripsi':0,'Article New':0};a.forEach(x=>{if(out[x.status]!==undefined)out[x.status]++;});return out;}
function dashboard_(){const a=combined_(),published=a.filter(x=>String(x.Publication_Status).toLowerCase()==='published');const dates={};a.forEach(x=>{if(x.workDate)dates[x.workDate]=(dates[x.workDate]||0)+1;});return {kpi:{active:a.length,published:published.length,publishedMissingUrl:published.filter(x=>!x.Publication_URL).length},byStatus:statusCounts_(a),byWorkDate:Object.keys(dates).sort().map(k=>({date:k,count:dates[k]})),publication:{published:published.length,unpublished:a.length-published.length}};}
function filtered_(p){let a=combined_();const q=String(p.q||'').toLowerCase().trim();if(q)a=a.filter(x=>[x.code,x.title,x.articleId].some(v=>String(v||'').toLowerCase().includes(q)));if(p.status)a=a.filter(x=>x.status===p.status);if(p.dateFrom)a=a.filter(x=>x.workDate && x.workDate>=p.dateFrom);if(p.dateTo)a=a.filter(x=>x.workDate && x.workDate<=p.dateTo);if(p.publicationStatus==='Published')a=a.filter(x=>x.Publication_Status==='Published');if(p.publicationStatus==='Unpublished')a=a.filter(x=>x.Publication_Status!=='Published');if(p.volume)a=a.filter(x=>String(x.Volume)===String(p.volume));if(p.issue)a=a.filter(x=>String(x.Issue)===String(p.issue));if(p.includeUnpublished===false)a=a.filter(x=>x.Publication_Status==='Published');return a;}
function listArticles_(p){const a=filtered_(p),page=Math.max(1,Number(p.page||1)),size=Math.min(200,Math.max(1,Number(p.pageSize||50)));return {rows:a.slice((page-1)*size,page*size),total:a.length,page:page,pageSize:size};}
function getArticle_(id){const x=combined_().find(r=>r.recordId===id);if(!x)throw new Error('Artikel tidak ditemukan.');return x;}
function actor_(){return Session.getEffectiveUser().getEmail()||'unknown';}
function log_(action,before,after,details){append_('Activity_Log',{Log_ID:uid_('LOG'),Timestamp:new Date(),Actor:actor_(),Action:action,Record_ID:(after||before||{}).Record_ID||(after||before||{}).recordId||'',Article_ID:(after||before||{}).Article_ID||(after||before||{}).articleId||'',Before_JSON:before?JSON.stringify(before):'',After_JSON:after?JSON.stringify(after):'',Details:details||''});}
function uid_(p){return p+'-'+Utilities.getUuid();}
function append_(sheet,obj){const s=sh_(sheet);let h=headers_(s);Object.keys(obj).forEach(k=>{if(h.indexOf(k)<0){s.getRange(1,h.length+1).setValue(k);h.push(k);}});s.appendRow(h.map(k=>obj[k]===undefined?'':obj[k]));}
function createArticle_(p){const code=String(p.code||'').trim(),title=String(p.title||'').trim(),status=String(p.status||'').trim();if(!code||!title||!status)throw new Error('Code, Title, dan Status wajib diisi.');const dup=activeData_().some(r=>String(r.Code).trim().toLowerCase()===code.toLowerCase()&&String(r.Title).trim().replace(/\s+/g,' ').toLowerCase()===title.replace(/\s+/g,' ').toLowerCase()&&String(r.Status)===status);if(dup)throw new Error('Duplikasi artikel aktif ditolak (Code + Title + Status).');const s=sh_('Data'),h=headers_(s),id=uid_('REC'),aid=uid_('ART'),o={No:activeData_().length+1,Code:code,Title:title,Status:status,Record_ID:id,Work_Date:p.workDate||'',Created_At:new Date(),Updated_At:new Date(),Is_Deleted:0,Notes:p.notes||'',Article_ID:aid,Identity_Check:'CHECK_TITLE'};s.appendRow(h.map(k=>o[k]===undefined?'':o[k]));log_('ARTICLE_CREATED',null,o, '');return getArticle_(id);}
function updateArticle_(p){const s=sh_('Data'),h=headers_(s),all=rows_('Data'),r=all.find(x=>x.Record_ID===p.recordId);if(!r||Number(r.Is_Deleted||0)!==0)throw new Error('Artikel aktif tidak ditemukan.');const before=Object.assign({},r),updates={Status:p.status,Work_Date:p.workDate,Notes:p.notes,Updated_At:new Date()};Object.keys(updates).forEach(k=>{if(updates[k]!==undefined){const c=h.indexOf(k);if(c>=0)s.getRange(r._row,c+1).setValue(updates[k]);}});log_('ARTICLE_UPDATED',before,Object.assign({},before,updates),'');return getArticle_(p.recordId);}
function deleteArticle_(id){const s=sh_('Data'),h=headers_(s),r=rows_('Data').find(x=>x.Record_ID===id);if(!r||Number(r.Is_Deleted||0)!==0)throw new Error('Artikel aktif tidak ditemukan.');const before=Object.assign({},r),now=new Date();s.getRange(r._row,h.indexOf('Is_Deleted')+1).setValue(1);s.getRange(r._row,h.indexOf('Deleted_At')+1).setValue(now);s.getRange(r._row,h.indexOf('Updated_At')+1).setValue(now);log_('ARTICLE_SOFT_DELETED',before,{Record_ID:id,Is_Deleted:1},'');return {recordId:id,isDeleted:true};}
function previewReport_(p){const a=filtered_(p);return {rows:a,recordCount:a.length,byStatus:statusCounts_(a),filters:p};}
function esc_(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function generateReport_(p){if((p.format||'pdf')!=='pdf')throw new Error('MVP saat ini mendukung PDF.');const d=previewReport_(p),rid=uid_('RPT'),stamp=Utilities.formatDate(new Date(),'Asia/Jakarta','yyyyMMdd_HHmmss'),name='BIP_Report_'+stamp+'_'+rid.slice(-8)+'.pdf';const cols=['No','Code','Title','Status','Work_Date','Notes','Identity_Check','Publication_Status','Volume','Issue','Publication_URL'];let html='<html><head><meta charset="utf-8"><style>@page{size:A4 landscape;margin:12mm}body{font:9px Arial;color:#172033}h1{font-size:18px;margin:0}p{margin:4px 0}.meta{margin:12px 0}.kpi{padding:8px;background:#eef2f7}table{width:100%;border-collapse:collapse;margin-top:10px}th,td{border:1px solid #aab4c2;padding:4px;vertical-align:top;overflow-wrap:anywhere}th{background:#e8edf4}td:nth-child(3){width:22%}footer{margin-top:12px;font-size:8px}</style></head><body><h1>BIP Manager — Buletin Ilmiah Pendidikan</h1><p>Laporan manajemen editorial</p><div class="meta">Filter: '+esc_(JSON.stringify(p))+'<br>Waktu cetak: '+esc_(isoNow_())+' WIB<br>Report_ID: '+esc_(rid)+'</div><div class="kpi">Total artikel aktif terfilter: <b>'+d.recordCount+'</b> | '+esc_(JSON.stringify(d.byStatus))+'</div><table><thead><tr>'+cols.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+d.rows.map((r,i)=>'<tr>'+[i+1,r.code,r.title,r.status,r.workDate,r.notes,r.identityCheck,r.Publication_Status,r.Volume,r.Issue,r.Publication_URL].map(v=>'<td>'+esc_(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table><footer>Zona waktu Asia/Jakarta. Data terhapus secara soft delete (Is_Deleted=1) tidak disertakan. Penandatangan: '+esc_(setting_('REPORT_SIGNATORY')||'')+'<br>Halaman dibuat oleh BIP Manager.</footer></body></html>';const blob=HtmlService.createHtmlOutput(html).getBlob().getAs(MimeType.PDF).setName(name);const folderId=PropertiesService.getScriptProperties().getProperty('REPORT_FOLDER_ID')||setting_('REPORT_FOLDER_ID');if(!folderId)throw new Error('REPORT_FOLDER_ID belum dikonfigurasi.');const file=DriveApp.getFolderById(folderId).createFile(blob);append_('Report_History',{Report_ID:rid,Generated_At:new Date(),Actor:actor_(),Report_Type:'filtered',Date_From:p.dateFrom||'',Date_To:p.dateTo||'',Status_Filter:p.status||'',Format:'pdf',Record_Count:d.recordCount,Drive_File_ID:file.getId(),File_Name:name,File_URL:file.getUrl(),Volume_Filter:p.volume||'',Issue_Filter:p.issue||''});log_('REPORT_GENERATED',null,{Report_ID:rid,Drive_File_ID:file.getId()},'count='+d.recordCount);return {reportId:rid,fileName:name,fileUrl:file.getUrl(),driveFileId:file.getId(),recordCount:d.recordCount};}
function history_(n,limit){return rows_(n).filter(r=>Object.keys(r).some(k=>r[k]!==''&&r[k]!==null)).slice(-Math.min(200,Number(limit||50))).reverse();}
function logs_(p){let a=history_('Activity_Log',Math.min(1000,Number(p.limit||200)));if(p.actor)a=a.filter(x=>String(x.Actor).toLowerCase().includes(String(p.actor).toLowerCase()));if(p.action)a=a.filter(x=>String(x.Action).toLowerCase().includes(String(p.action).toLowerCase()));if(p.id)a=a.filter(x=>[x.Record_ID,x.Article_ID,x.Log_ID].some(v=>String(v||'').includes(p.id)));return a;}
function createBackup_(){const folderId=PropertiesService.getScriptProperties().getProperty('BACKUP_FOLDER_ID')||setting_('BACKUP_FOLDER_ID');if(!folderId)throw new Error('BACKUP_FOLDER_ID belum dikonfigurasi.');const ss=ss_(),name='BIP_Backup_'+Utilities.formatDate(new Date(),'Asia/Jakarta','yyyyMMdd_HHmmss');const f=DriveApp.getFileById(ss.getId()).makeCopy(name,DriveApp.getFolderById(folderId));const count=activeData_().length,obj={Backup_ID:uid_('BAK'),Created_At:new Date(),Actor:actor_(),Backup_Type:'MANUAL',Record_Count:count,Drive_File_ID:f.getId(),File_Name:name,File_URL:f.getUrl(),Notes:'Manual backup'};append_('Backup_History',obj);log_('BACKUP_CREATED',null,obj,'');return obj;}
function setting_(key){const r=rows_('Settings').find(x=>String(x.Key)===key);return r?r.Value:'';}
function json_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);}
