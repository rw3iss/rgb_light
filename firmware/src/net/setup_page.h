// Built-in status / Wi-Fi setup page served at GET /.
#pragma once

static const char SETUP_PAGE_HTML[] = R"HTML(<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AquaLight</title>
<style>
body{font-family:system-ui,sans-serif;background:#04121c;color:#d8eef7;margin:0;padding:1.2rem;max-width:30rem}
h1{font-size:1.4rem;color:#5fd3f3;margin:0 0 .8rem}
section{background:#0b2433;border-radius:.6rem;padding:.9rem;margin-bottom:1rem}
dt{opacity:.7;font-size:.8rem}dd{margin:0 0 .5rem}
label{display:block;font-size:.85rem;margin:.6rem 0 .2rem}
input,button{width:100%;box-sizing:border-box;padding:.55rem;border-radius:.4rem;border:1px solid #2c5568;background:#06192a;color:inherit;font-size:1rem}
button{background:#1f86a8;border:0;margin-top:.8rem;cursor:pointer}
#msg{margin-top:.6rem;min-height:1.2rem}
</style></head><body>
<h1>AquaLight</h1>
<section><dl id="info"><dd>Loading…</dd></dl></section>
<section>
<b>Wi-Fi setup</b>
<form id="wifi">
<label for="ssid">Network name (SSID)</label><input id="ssid" maxlength="32" required autocomplete="off">
<label for="pass">Password</label><input id="pass" type="password" maxlength="64" autocomplete="off">
<button type="submit">Save and reboot</button>
</form>
<div id="msg"></div>
</section>
<section><button id="identify" type="button">Identify (blink all strips)</button></section>
<script>
const $=id=>document.getElementById(id);
async function load(){
 try{
  const [i,t]=await Promise.all([fetch('/api/info').then(r=>r.json()),fetch('/api/time').then(r=>r.json())]);
  const rows=[['Name',i.name],['ID',i.id],['Host',i.host+'.local'],['IP',i.ip],['Firmware',i.fw],
   ['Driver modules',i.modules.filter(m=>m.present).length+' ('+i.channels+' channels)'],
   ['Time',t.valid?new Date(t.epoch*1000).toLocaleString()+' ('+t.source+')':'not set']];
  $('info').innerHTML=rows.map(([k,v])=>'<dt>'+k+'</dt><dd>'+String(v).replace(/</g,'&lt;')+'</dd>').join('');
 }catch(e){$('info').textContent='Status unavailable';}
}
$('wifi').onsubmit=async e=>{
 e.preventDefault();
 const r=await fetch('/api/wifi',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({ssid:$('ssid').value,pass:$('pass').value})});
 const j=await r.json().catch(()=>({}));
 $('msg').textContent=r.ok?'Saved. The controller reboots and joins "'+$('ssid').value+'".':'Error: '+(j.error||r.status);
};
$('identify').onclick=()=>fetch('/api/identify',{method:'POST'});
load();setInterval(load,5000);
</script></body></html>)HTML";
