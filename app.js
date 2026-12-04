/* Megay Attendance - frontend. Set API_URL to the deployed Apps Script web app URL. */
const API_URL = "https://script.google.com/macros/s/AKfycbw6ZL8XJc0tpeXm202UZ133VuE7bHPtlbHBszsB9npQJYxuqkHDQ52ZiOesBCKSYjkK/exec";
const $ = id => document.getElementById(id);
const state = {token:"",profile:null,office:null,location:null,records:[],photoData:"",installPrompt:null};
const fmtTime = v => v ? new Date(v).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit"}) : "—";
const fmtDate = v => v ? new Date(v).toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"}) : "—";
const todayISO = () => {const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
function msg(id,text,type=""){const el=$(id);el.textContent=text;el.className="message "+type}
function toast(t){$("toast").textContent=t;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2800)}
function setOnline(){const ok=navigator.onLine;$("networkStatus").textContent=ok?"Terhubung":"Offline";$("networkStatus").className="status-pill "+(ok?"":"bad")}
window.addEventListener("online",setOnline);window.addEventListener("offline",setOnline);setOnline();
async function api(action,payload={}) {
  if(API_URL.includes("PASTE_YOUR")) throw new Error("API belum dikonfigurasi. Isi API_URL pada app.js dengan URL Web App Apps Script.");
  let response;
  try { response=await fetch(API_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action,...payload}),redirect:"follow"}); }
  catch(err){ throw new Error("Koneksi ke Google Apps Script gagal (kemungkinan URL, jaringan, redirect, atau CORS). Periksa URL /exec dan deployment. Detail: "+err.message); }
  if(!response.ok) throw new Error("Server merespons HTTP "+response.status);
  let data; try { data=await response.json(); } catch(e) { throw new Error("Respons API bukan JSON. Pastikan URL /exec benar, deployment aktif, dan tidak diarahkan ke halaman login Google."); }
  if(!data.ok)throw new Error(data.message||"Permintaan gagal.");return data;
}
function showApp(){ $("loginView").classList.add("hidden");$("appView").classList.remove("hidden");$("employeeName").textContent=state.profile.name;$("employeeMeta").textContent=`${state.profile.employeeId} · ${state.profile.department||"Karyawan"}`;$("officeName").textContent=state.office.name;$("officeAddress").textContent=state.office.address||"Alamat belum diatur";$("officeRadius").textContent=state.office.radius+" meter";$("photoArea").classList.toggle("hidden",!state.office.photoEnabled);$("companyName").textContent=(state.office.companyName||"MEGAY ATTENDANCE").toUpperCase();refreshToday();loadDashboard();}
function showLogin(){state.token="";state.profile=null;state.office=null;$("appView").classList.add("hidden");$("loginView").classList.remove("hidden");}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();msg("loginMessage","Memverifikasi akun…");const email=$("email").value.trim().toLowerCase(),pin=$("pin").value;try{const r=await api("login",{email,pin});state.token=r.token;state.profile=r.profile;state.office=r.office;sessionStorage.setItem("megayAttendanceToken",state.token);showApp();msg("loginMessage","");}catch(err){msg("loginMessage",err.message,"error");}});
$("logoutBtn").onclick=()=>{sessionStorage.removeItem("megayAttendanceToken");showLogin();};
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));b.classList.add("active");document.querySelectorAll(".tab-content").forEach(x=>x.classList.add("hidden"));$(b.dataset.tab+"Tab").classList.remove("hidden");if(b.dataset.tab==="history")loadHistory();});
function refreshToday(){const now=new Date();$("liveClock").textContent=now.toLocaleTimeString("id-ID");$("liveDate").textContent=now.toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"});$("todayLabel").textContent=now.toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).toUpperCase();}
setInterval(refreshToday,1000);$("year").textContent=new Date().getFullYear();
function getGPS(){return new Promise((resolve,reject)=>{if(!navigator.geolocation)return reject(new Error("Browser tidak mendukung GPS."));navigator.geolocation.getCurrentPosition(p=>resolve({lat:p.coords.latitude,lng:p.coords.longitude,accuracy:p.coords.accuracy}),e=>reject(new Error(({1:"Izin lokasi ditolak. Aktifkan izin lokasi browser.",2:"Lokasi tidak ditemukan. Periksa GPS.",3:"Waktu mendapatkan lokasi habis. Coba lagi."})[e.code]||e.message)),{enableHighAccuracy:true,timeout:20000,maximumAge:0});});}
$("checkLocationBtn").onclick=async()=>{ $("locationTitle").textContent="Mengambil koordinat GPS…";$("locationDetail").textContent="Mohon tunggu.";try{state.location=await getGPS();const r=await api("checkLocation",{token:state.token,lat:state.location.lat,lng:state.location.lng,accuracy:state.location.accuracy});state.location.distance=r.distance;const valid=r.allowed;$("locationBadge").textContent=valid?"Dalam radius":"Di luar radius";$("locationBadge").className="status-pill "+(valid?"":"bad");$("locationTitle").textContent=valid?"Lokasi valid":"Lokasi di luar area kerja";$("locationDetail").textContent=`Jarak ${Math.round(r.distance)} m · Akurasi GPS ±${Math.round(state.location.accuracy)} m · Batas ${state.office.radius} m`;$("clockInBtn").disabled=!valid||!!state.todayIn;$("clockOutBtn").disabled=!valid||!state.todayIn||!!state.todayOut;}catch(e){$("locationTitle").textContent="Gagal memeriksa lokasi";$("locationDetail").textContent=e.message;$("locationBadge").textContent="GPS bermasalah";$("locationBadge").className="status-pill bad";}};
$("takePhoto").onchange=()=>{$("selfie").click();};
$("photoBtn").onclick=()=>{$("selfie").click();};
$("selfie").onchange=async()=>{const f=$("selfie").files[0];if(!f)return;if(f.size>5*1024*1024){toast("Ukuran foto maksimal 5 MB.");return;}const data=await new Promise((res,rej)=>{const rd=new FileReader();rd.onload=()=>res(rd.result);rd.onerror=rej;rd.readAsDataURL(f);});state.photoData=data;$("photoName").textContent=f.name;};
async function submitAttendance(type){const btn=type==="IN"?$("clockInBtn"):$("clockOutBtn");btn.disabled=true;msg("attendanceMessage","Mengirim presensi…");try{if(!state.location)throw new Error("Periksa GPS terlebih dahulu.");const r=await api("attendance",{token:state.token,type,lat:state.location.lat,lng:state.location.lng,accuracy:state.location.accuracy,photo:state.photoData||""});msg("attendanceMessage",r.message||"Presensi berhasil disimpan.","success");state.photoData="";$("selfie").value="";$("photoName").textContent="Belum ada foto";await loadDashboard();await loadHistory();toast("Presensi berhasil disimpan.");}catch(e){msg("attendanceMessage",e.message,"error");btn.disabled=false;}}
$("clockInBtn").onclick=()=>submitAttendance("IN");$("clockOutBtn").onclick=()=>submitAttendance("OUT");
function renderRows(records,target,withDuration=false){const body=$(target);if(!records.length){body.innerHTML=`<tr><td colspan="${withDuration?5:4}">Tidak ada data pada periode ini.</td></tr>`;return;}body.innerHTML=records.map(r=>`<tr><td>${fmtDate(r.date)}</td><td>${fmtTime(r.clockIn)}</td><td>${fmtTime(r.clockOut)}</td>${withDuration?`<td>${r.duration||"—"}</td>`:""}<td><span class="status-pill">${r.status||"Hadir"}</span></td></tr>`).join("");}
async function loadDashboard(){try{const r=await api("mySummary",{token:state.token});state.records=r.records||[];$("statPresent").textContent=r.stats.present||0;$("statLate").textContent=r.stats.late||0;$("statLeave").textContent=r.stats.leave||0;$("statEvents").textContent=r.stats.events||0;renderRows(state.records.slice(0,10),"dashboardRows");const t=state.records.find(x=>x.date===todayISO());state.todayIn=t?.clockIn||"";state.todayOut=t?.clockOut||"";$("todayIn").textContent=fmtTime(state.todayIn);$("todayOut").textContent=fmtTime(state.todayOut);$("todayState").textContent=t?(t.clockOut?"Selesai":"Sedang bekerja"):"Belum hadir";$("clockInBtn").disabled=!!state.todayIn;$("clockOutBtn").disabled=!state.todayIn||!!state.todayOut;}catch(e){toast(e.message);}}
async function loadHistory(){const from=$("dateFrom").value||todayISO().slice(0,7)+"-01",to=$("dateTo").value||todayISO();try{const r=await api("myRecords",{token:state.token,from,to});state.records=r.records||[];renderRows(state.records,"historyRows",true);msg("historyMessage",`${state.records.length} hari tercatat.`);}catch(e){msg("historyMessage",e.message,"error");}}
$("filterBtn").onclick=loadHistory;$("refreshDashboard").onclick=loadDashboard;
$("csvBtn").onclick=()=>{if(!state.records.length){toast("Tidak ada data untuk diunduh.");return;}const rows=[["Tanggal","Clock In","Clock Out","Durasi","Status"],...state.records.map(r=>[r.date,fmtTime(r.clockIn),fmtTime(r.clockOut),r.duration||"",r.status||"Hadir"])];const csv=rows.map(row=>row.map(x=>'"'+String(x??"").replaceAll('"','""')+'"').join(",")).join("\r\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));a.download="rekap-presensi.csv";a.click();URL.revokeObjectURL(a.href);};
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();state.installPrompt=e;$("installBtn").classList.remove("hidden");});$("installBtn").onclick=async()=>{if(!state.installPrompt)return;state.installPrompt.prompt();await state.installPrompt.userChoice;state.installPrompt=null;$("installBtn").classList.add("hidden");};
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));

// Commercial Edition v2.0 administrator workspace
function adminVisible(){
  const isAdmin=state.profile && String(state.profile.role).toUpperCase()==='ADMIN';
  $('adminTabButton').classList.toggle('hidden',!isAdmin);
  if(isAdmin) loadAdminWorkspace();
}
async function loadAdminWorkspace(){
  try{
    const [list,settings]=await Promise.all([api('adminListEmployees',{token:state.token}),api('adminSettings',{token:state.token})]);
    renderEmployees(list.employees||[]); fillAdminSettings(settings.settings||{});
  }catch(e){msg('employeeMessage',e.message,'error');}
}
function renderEmployees(items){
  const body=$('employeeRows');
  if(!items.length){body.innerHTML='<tr><td colspan="7">Belum ada karyawan.</td></tr>';return;}
  body.innerHTML=items.map(e=>`<tr><td>${escapeHtml(e.employeeId)}</td><td>${escapeHtml(e.name)}</td><td>${escapeHtml(e.email)}</td><td>${escapeHtml(e.department||'—')}</td><td>${escapeHtml(e.role)}</td><td>${e.active?'Aktif':'Nonaktif'}</td><td><button class="btn btn-outline btn-small" data-emp-id="${escapeHtml(e.employeeId)}" data-active="${e.active?'false':'true'}">${e.active?'Nonaktifkan':'Aktifkan'}</button></td></tr>`).join('');
  body.querySelectorAll('button[data-emp-id]').forEach(btn=>btn.addEventListener('click',async()=>{
    try{await api('adminSetActive',{token:state.token,employeeId:btn.dataset.empId,active:btn.dataset.active==='true'});toast('Status karyawan diperbarui.');await loadAdminWorkspace();}
    catch(e){toast(e.message);}
  }));
}
function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function fillAdminSettings(s){
  $('setCompany').value=s.COMPANY_NAME||'';$('setOffice').value=s.OFFICE_NAME||'';$('setAddress').value=s.OFFICE_ADDRESS||'';
  $('setLat').value=s.OFFICE_LAT||'';$('setLng').value=s.OFFICE_LNG||'';$('setRadius').value=s.OFFICE_RADIUS_M||150;
  $('setStart').value=s.WORK_START||'08:00';$('setTolerance').value=s.LATE_TOLERANCE_MIN||0;$('setAccuracy').value=s.MAX_GPS_ACCURACY_M||100;
  $('setPhoto').checked=String(s.PHOTO_ENABLED).toUpperCase()==='TRUE';
}
$('employeeForm').addEventListener('submit',async e=>{
  e.preventDefault();msg('employeeMessage','Menyimpan data…');
  try{
    const payload={token:state.token,employeeId:$('empId').value.trim(),name:$('empName').value.trim(),email:$('empEmail').value.trim(),department:$('empDepartment').value.trim(),role:$('empRole').value,pin:$('empPin').value};
    const r=await api('adminSaveEmployee',payload);msg('employeeMessage',r.message,'success');$('employeeForm').reset();await loadAdminWorkspace();
  }catch(err){msg('employeeMessage',err.message,'error');}
});
$('settingsForm').addEventListener('submit',async e=>{
  e.preventDefault();msg('settingsMessage','Menyimpan pengaturan…');
  try{
    const settings={COMPANY_NAME:$('setCompany').value.trim(),OFFICE_NAME:$('setOffice').value.trim(),OFFICE_ADDRESS:$('setAddress').value.trim(),OFFICE_LAT:$('setLat').value,OFFICE_LNG:$('setLng').value,OFFICE_RADIUS_M:$('setRadius').value,WORK_START:$('setStart').value,LATE_TOLERANCE_MIN:$('setTolerance').value,MAX_GPS_ACCURACY_M:$('setAccuracy').value,PHOTO_ENABLED:$('setPhoto').checked?'TRUE':'FALSE'};
    const r=await api('adminUpdateSettings',{token:state.token,settings});msg('settingsMessage',r.message,'success');
    const refreshed=await api('adminSettings',{token:state.token});fillAdminSettings(refreshed.settings||{});
  }catch(err){msg('settingsMessage',err.message,'error');}
});
$('refreshEmployees').onclick=loadAdminWorkspace;
const originalShowApp=showApp;
showApp=function(){originalShowApp();adminVisible();};
