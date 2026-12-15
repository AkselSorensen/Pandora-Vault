// Page publique de vérification d’une attestation. La page n’envoie jamais le ZIP :
// l’empreinte SHA-256 est calculée dans le navigateur, puis seule cette empreinte part vers /api/verify.
const page=`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vérification · Pandora Shield</title>
<style>
:root{color-scheme:dark;--bg:#06070a;--panel:#0b0d12;--line:#1d2129;--text:#eef0f4;--muted:#a4aab6;--dim:#6f7685;--ok:#3ccf8e;--warn:#e6b34c;--bad:#ff6b73;--accent:#d1343f}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.55 "Segoe UI Variable","Segoe UI",system-ui,sans-serif}
main{width:min(92%,760px);margin:0 auto;padding:56px 0 80px}
.kicker{font:500 12px/1.4 Consolas,ui-monospace,monospace;text-transform:uppercase;letter-spacing:.14em;color:var(--accent)}
h1{font-size:34px;letter-spacing:-.03em;margin:14px 0 8px;font-weight:650}
p{color:var(--muted);margin:0}
.card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:24px;margin-top:20px}
.verdict{font-size:22px;font-weight:650;margin-top:6px}
.v-ok{color:var(--ok)}.v-warn{color:var(--warn)}.v-bad{color:var(--bad)}.v-dim{color:var(--dim)}
dl{display:grid;grid-template-columns:auto 1fr;gap:10px 20px;margin:18px 0 0;font-size:15px}
dt{color:var(--dim)}dd{margin:0;overflow-wrap:anywhere}
code{font:14px ui-monospace,Consolas,monospace}
ul{list-style:none;margin:16px 0 0;padding:0;font:14px/1.9 ui-monospace,Consolas,monospace}
li{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line);padding:6px 0}
button,.file{display:inline-flex;align-items:center;border:1px solid #333844;background:#11141b;color:var(--text);border-radius:999px;padding:10px 16px;font:600 14px system-ui;cursor:pointer}
input[type=file]{display:none}
.note{font-size:14px;margin-top:18px}
.legal{font-size:14px;line-height:1.6;color:var(--muted);margin-top:24px;border-top:1px solid var(--line);padding-top:18px}
</style>
</head>
<body>
<main>
<div class="kicker">Pandora Shield · attestation interne</div>
<h1>Vérifier une attestation</h1>
<p>Sélectionnez le fichier ZIP livré pour comparer son empreinte SHA-256 à celle de l’attestation. Le fichier reste sur votre appareil.</p>
<section class="card" aria-live="polite">
<div class="kicker" id="state">Vérification en cours</div>
<div class="verdict" id="verdict">…</div>
<dl id="details"></dl>
<ul id="checks"></ul>
</section>
<section class="card">
<div class="kicker">Comparer un fichier</div>
<p class="note">Aucun fichier n’est envoyé au serveur. Seule son empreinte est comparée.</p>
<label class="file" style="margin-top:14px">Choisir le ZIP<input id="zip" type="file" accept=".zip,application/zip"></label>
<dl id="hash"></dl>
</section>
<p class="legal">Pandora Shield atteste que le fichier identifié par cette empreinte SHA-256 a passé les contrôles indiqués à la date d’émission. Cette attestation couvre uniquement la version et les environnements mentionnés. Elle ne garantit ni l’absence de vulnérabilités ni l’impossibilité de contourner la protection.</p>
</main>
<script>
var LABELS={
 'valide':['Document valide','v-ok'],
 'remplacé':['Document remplacé par une attestation plus récente','v-warn'],
 'révoqué':['Document révoqué','v-bad'],
 'inconnu':['Document inconnu','v-dim'],
 'signature invalide':['Signature invalide','v-bad'],
 'fichier différent':['Fichier différent de celui attesté','v-bad'],
 'indisponible':['Vérification indisponible, réessayez plus tard','v-warn']
};
var RESULT={'Réussi':'v-ok','Échoué':'v-bad','Non testé':'v-dim'};
var id=decodeURIComponent(location.pathname.split('/').pop());
var stateEl=document.getElementById('state'),verdictEl=document.getElementById('verdict');
function el(tag,text,cls){var n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
function row(list,k,v){list.appendChild(el('dt',k));list.appendChild(el('dd',v))}
function render(d,fileMatch){
 var entry=LABELS[d.verdict]||LABELS['indisponible'];
 var v=d.verdict;
 var label=entry[0];
 if(v==='valide'&&fileMatch===true)label='Document valide · fichier identique';
 if(v==='valide'&&fileMatch===null)label='Document valide · fichier non comparé';
 stateEl.textContent='Résultat';
 verdictEl.textContent=label;
 verdictEl.className='verdict '+entry[1];
 var det=document.getElementById('details');det.textContent='';
 if(d.scriptVersion){row(det,'Version','v'+d.scriptVersion);row(det,'Moteur',d.engine);row(det,'Émise le',new Date(d.issuedAt).toLocaleString('fr-FR',{timeZone:'UTC',dateStyle:'long',timeStyle:'short'})+' UTC');row(det,'Clé de signature',d.keyId);row(det,'Identifiant',d.publicId)}
 var ul=document.getElementById('checks');ul.textContent='';
 (d.checks||[]).forEach(function(c){var li=el('li');li.appendChild(el('span',c.id));li.appendChild(el('span',c.result,RESULT[c.result]||'v-dim'));ul.appendChild(li)});
}
async function verify(zip){
 var body={publicId:id};if(zip)body.zipSha256=zip;
 try{
  var r=await fetch('/api/verify',{method:'POST',headers:{'Content-Type':'application/json','X-Shield':'1'},body:JSON.stringify(body)});
  var d=await r.json().catch(function(){return {}});
  if(!r.ok)return {verdict:'indisponible'};
  return d;
 }catch(e){return {verdict:'indisponible'}}
}
async function sha256(file){
 var h=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
 return Array.from(new Uint8Array(h)).map(function(b){return b.toString(16).padStart(2,'0')}).join('');
}
if(!/^[A-Za-z0-9_-]{24,40}$/.test(id)){
 stateEl.textContent='Identifiant invalide';verdictEl.textContent='Lien incorrect';verdictEl.className='verdict v-bad';
}else{
 verify(null).then(function(d){render(d,null)});
 document.getElementById('zip').addEventListener('change',async function(ev){
  var f=ev.target.files[0];if(!f)return;
  var hash=document.getElementById('hash');hash.textContent='';
  var zip=await sha256(f);
  row(hash,'Empreinte du fichier',zip);
  var d=await verify(zip);
  render(d,d.fileMatch===undefined?null:d.fileMatch);
 });
}
</script>
</body>
</html>`
export default defineEventHandler(e=>{
 setResponseHeaders(e,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'})
 return page
})
