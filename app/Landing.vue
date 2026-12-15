<script setup lang="ts">
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
const emit=defineEmits<{access:[signup:boolean]}>()
const root=ref<HTMLElement>()
const approved=ref(true)
const publicStats=ref<{licencesActives:number,serveursAutorises:number}|null>(null)
fetch('/public-stats').then(r=>r.ok?r.json():null).then(v=>{publicStats.value=v}).catch(()=>{})
const steps=[
 ['Déposez votre script','Indiquez le jeu, la version et les fonctions à protéger. Joignez vos fichiers Lua ou une archive ZIP depuis votre espace client.'],
 ['Échangez avec l’équipe','L’équipe examine votre addon et précise avec vous le périmètre et le prix. Les échanges restent dans votre dossier.'],
 ['Autorisez vos serveurs','Récupérez la version signée et la licence, puis demandez l’autorisation des adresses IP qui pourront exécuter votre addon.']
]
const faq=[
 ['Quels jeux sont concernés ?','Garry’s Mod et nanos world, côté serveur. Les deux intégrations sont en phase de test. L’équipe vérifie les besoins de chaque addon avant la livraison.'],
 ['Que se passe-t-il si je change d’hébergeur ?','Dans Mes serveurs, indiquez la nouvelle IP de sortie. L’ancienne autorisation reste en place jusqu’à la validation du changement par l’équipe.'],
 ['Que devient mon code source ?','Les fichiers déposés sont chiffrés en base. Votre compte et les administrateurs chargés du traitement peuvent les télécharger. Retirez les mots de passe et les clés privées avant tout envoi.'],
 ['La protection fonctionne-t-elle hors ligne ?','Une connexion à Pandora est nécessaire. Le relais renouvelle un ticket de courte durée (60 secondes au maximum). Si le service reste indisponible, les fonctions protégées s’arrêtent à l’expiration de ce ticket.'],
 ['Combien coûte une protection ?','Chaque protection est payante, sur devis. Le tarif dépend du périmètre technique de votre addon.']
]
// Démo : décision étape par étape. Moteur, IP testée, licence, demande d’ajout d’IP et rotation de clé.
const scenario=ref<'ok'|'ip'|'revoked'>('ok')
const engine=ref<'nanos'|'gmod'>('nanos')
const requested=ref(false)
const validated=ref(false)
const rotated=ref(false)
watch(scenario,()=>{requested.value=false;validated.value=false})
const isIp=computed(()=>scenario.value==='ip')
const ok=computed(()=>scenario.value==='ok'||(isIp.value&&validated.value))
const testIp=computed(()=>isIp.value?'192.0.2.38':'192.0.2.14')
const scriptFile=computed(()=>engine.value==='nanos'?'Server/Index.lua':'lua/autorun/server/pandora_42.lua')
const engineName=computed(()=>engine.value==='nanos'?'nanos world':'Garry’s Mod')
const keyShown=computed(()=>rotated.value?'PDS-••••-7b02de':'PDS-••••-a3f9c1')
const decisionTitle=computed(()=>{
 if(ok.value)return isIp.value?'Exécution autorisée · IP validée':'Exécution autorisée'
 return scenario.value==='ip'?'Exécution bloquée · IP non autorisée':'Exécution bloquée · licence révoquée'
})
const decisionText=computed(()=>{
 if(ok.value&&isIp.value)return 'L’équipe a validé 192.0.2.38. Au prochain contrôle, le relais obtient un ticket pour cette adresse et le script démarre.'
 if(ok.value)return 'Le ticket lie le nonce, la licence, le script, la version et l’IP. Les fonctions protégées démarrent, et le relais renouvelle le ticket toutes les 20 secondes.'
 if(isIp.value)return 'L’adresse 192.0.2.38 n’est pas autorisée pour cette licence. Aucun ticket n’est émis : seules les fonctions protégées s’arrêtent, le serveur de jeu continue de tourner.'
 return 'La licence a été révoquée. Le relais ne reçoit plus de ticket au prochain renouvellement, et les fonctions protégées s’arrêtent.'
})
const checks=computed(()=>{
 const list=[
  {text:'Relais local joignable · 127.0.0.1',pass:true},
  {text:'Clé de licence et preuve HMAC validées',pass:true},
  {text:'Script et version autorisés',pass:true},
  {text:'Licence active et non révoquée',pass:scenario.value!=='revoked'},
  {text:'IP source '+testIp.value+' présente dans la liste',pass:!isIp.value||validated.value},
  {text:'Ticket Ed25519 émis · 60 s maximum',pass:ok.value}
 ]
 const fail=list.findIndex(c=>!c.pass)
 return list.map((c,i)=>({
  text:fail>=0&&i>fail?c.text+' · non exécuté':c.text,
  glyph:fail<0||i<fail?'✓':i===fail?'✕':'—',
  tone:fail<0||i<fail?'ok':i===fail?'bad':'dim'
 }))
})
const journal=computed(()=>{
 const lines=[
  {t:'10:41:12',line:'192.0.2.14 · v2.4.1 · démarrage autorisé',tone:'ok'},
  {t:'10:41:32',line:'192.0.2.14 · ticket renouvelé (20 s)',tone:'dim'}
 ]
 if(isIp.value&&requested.value)lines.push({t:'10:42:20',line:'192.0.2.38 · demande d’ajout reçue',tone:'dim'})
 if(isIp.value&&validated.value)lines.push({t:'10:42:40',line:'192.0.2.38 · autorisation validée par l’équipe',tone:'ok'})
 if(ok.value)lines.push({t:'10:43:00',line:testIp.value+' · v2.4.1 · ticket émis',tone:'ok'})
 else if(isIp.value)lines.push({t:'10:43:00',line:'192.0.2.38 · v2.4.1 · IP non autorisée',tone:'bad'})
 else lines.push({t:'10:43:00',line:'192.0.2.14 · v2.4.1 · licence révoquée',tone:'bad'})
 return lines
})
function sendRequest(){requested.value=true}
function validate(){validated.value=true}
function rotate(){rotated.value=true}
let mm:ReturnType<typeof gsap.matchMedia>
onMounted(()=>{
 gsap.registerPlugin(ScrollTrigger)
 mm=gsap.matchMedia()
 mm.add('(prefers-reduced-motion: no-preference)',()=>{
  const q=gsap.utils.selector(root.value!)
  gsap.from(q('.enter'),{y:16,opacity:0,stagger:.07,duration:.6,ease:'power2.out',clearProps:'all'})
  for(const item of q('.reveal'))gsap.from(item,{opacity:0,y:20,duration:.6,ease:'power2.out',scrollTrigger:{trigger:item,start:'top 92%',once:true}})
 })
})
onBeforeUnmount(()=>mm?.revert())
function jump(id:string){document.getElementById(id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
</script>
<template>
<div ref="root" class="landing">
<div class="top enter">
 <a href="#haut" class="word" @click.prevent="jump('haut')"><svg viewBox="0 0 32 36" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M16 2Q23 6 29 6V16Q29 27 16 34Q3 27 3 16V6Q10 6 16 2Z"/><path d="m10 17 4 4 8-9"/></svg>Pandora Shield</a>
 <nav><a href="#protection" @click.prevent="jump('protection')">Démo</a><a href="#parcours" @click.prevent="jump('parcours')">Fonctionnement</a><a href="#questions" @click.prevent="jump('questions')">FAQ</a></nav>
 <button class="login" @click="emit('access',false)">Connexion</button>
</div>

<section id="haut" class="hero wrap">
 <div class="kicker enter">Protection d’addons Lua</div>
 <h1 class="enter">Votre script ne tourne que là où vous l’autorisez.</h1>
 <p class="lead enter">Licence, adresse IP de chaque serveur, intégrité des fichiers : Pandora Shield contrôle tout avant le démarrage de votre addon.</p>
 <div class="links enter">
  <button class="red" @click="emit('access',true)">Protéger mon script</button>
  <a href="#protection" @click.prevent="jump('protection')">Voir la démo</a>
 </div>
 <p class="games enter">Garry’s Mod · nanos world</p>
 <p v-if="publicStats" class="games enter">{{publicStats.licencesActives}} licences actives · {{publicStats.serveursAutorises}} serveurs autorisés</p>
</section>

<section class="wrap block-section reveal" id="protection">
 <div class="kicker">Démo · ce qui se passe au démarrage</div>
 <h2>Un serveur demande à démarrer. Voici la décision.</h2>
 <div class="toolbar">
  <div class="switch" role="group" aria-label="Moteur">
   <button :aria-pressed="engine==='nanos'" @click="engine='nanos'">nanos world</button>
   <button :aria-pressed="engine==='gmod'" @click="engine='gmod'">Garry’s Mod</button>
  </div>
  <div class="switch" role="group" aria-label="Simulation">
   <button :aria-pressed="scenario==='ok'" @click="scenario='ok'">IP autorisée</button>
   <button :aria-pressed="scenario==='ip'" @click="scenario='ip'">IP refusée</button>
   <button :aria-pressed="scenario==='revoked'" @click="scenario='revoked'">Licence révoquée</button>
  </div>
 </div>
 <div class="demo-grid">
  <div class="console">
   <div class="console-head"><div><strong>Serveur de jeu · {{engineName}}</strong><small>IP source {{testIp}} · {{scriptFile}} · Core v2.4.1</small></div></div>
   <ul class="checks">
    <li v-for="(c,i) in checks" :key="i" :class="c.tone"><span class="glyph">{{ c.glyph }}</span><span>{{ c.text }}</span></li>
   </ul>
   <div class="decision" :class="ok?'ok':'bad'" aria-live="polite">
    <div class="kicker-small">Décision</div>
    <strong>{{ decisionTitle }}</strong>
    <p>{{ decisionText }}</p>
   </div>
   <div v-if="isIp" class="request">
    <div class="kicker-small">Demande d’ajout de 192.0.2.38</div>
    <div class="track">
     <span :class="{done:requested}">1 · Demande envoyée</span>
     <span :class="{done:validated}">2 · Validée par l’équipe</span>
     <span :class="{done:ok}">3 · Ticket émis</span>
    </div>
    <div class="actions">
     <button class="ghost" :disabled="requested" @click="sendRequest">Envoyer la demande</button>
     <button class="ghost" :disabled="!requested||validated" @click="validate">Valider (côté équipe)</button>
    </div>
   </div>
   <div v-if="!ok" class="player" aria-label="Vue joueur">
    <div class="player-text"><strong>Fonctions protégées arrêtées</strong><small>Sécurisé par Pandora Shield · le serveur de jeu reste en ligne</small></div>
   </div>
  </div>
  <div class="side">
   <div class="panel">
    <div class="kicker-small">Relais local et script</div>
    <ul class="relay">
     <li><span>Ticket</span><b>{{ ok ? 'valide · 60 s max' : 'aucun ticket' }}</b></li>
     <li><span>Renouvellement du relais</span><b>toutes les 20 s</b></li>
     <li><span>Lua · interrogation</span><b>toutes les 5 s</b></li>
     <li><span>Décision Lua</span><b :class="ok?'good':'bad'">{{ ok ? 'démarrage autorisé' : 'fonctions arrêtées' }}</b></li>
    </ul>
   </div>
   <div class="panel">
    <div class="kicker-small">Journal des décisions</div>
    <ul class="log">
     <li v-for="(l,i) in journal" :key="i" :class="l.tone"><span>{{ l.t }}</span>{{ l.line }}</li>
    </ul>
   </div>
   <div class="panel">
    <div class="kicker-small">Autorisations · licence #142</div>
    <div class="row" :class="{hit:testIp==='192.0.2.14'}"><div><code>192.0.2.14</code><small>Serveur de démonstration</small></div><span :class="scenario==='revoked'?'bad':'ok'">{{ scenario==='revoked'?'Révoquée':'Active' }}</span></div>
    <div class="row"><div><code>203.0.113.52</code><small>Serveur de production</small></div><span :class="scenario==='revoked'?'bad':'ok'">{{ scenario==='revoked'?'Révoquée':'Active' }}</span></div>
    <div class="row" :class="{hit:isIp}"><div><code>192.0.2.38</code><small>{{ validated ? 'Validée par l’équipe' : 'Non listée' }}</small></div><span :class="validated?'ok':'dim'">{{ validated ? 'Autorisée' : 'Non autorisée' }}</span></div>
    <p>Une IP absente de cette liste ne reçoit jamais de ticket. Ajouter une adresse passe par une demande, validée par l’équipe.</p>
   </div>
   <div class="panel">
    <div class="kicker-small">Clé de licence</div>
    <code class="key">{{ keyShown }}</code>
    <p>{{ rotated ? 'L’ancienne clé est rejetée au prochain contrôle.' : 'Une rotation invalide immédiatement la clé précédente.' }}</p>
    <button class="ghost" :disabled="rotated" @click="rotate">Renouveler la clé</button>
   </div>
  </div>
 </div>
 
<div class="figures">
  <div><strong>60 s</strong><small>durée maximale d’un ticket signé</small></div>
  <div><strong>5 s</strong><small>intervalle d’interrogation du relais local</small></div>
  <div><strong>20 s</strong><small>renouvellement du ticket par le relais</small></div>
 </div>
</section>

<section id="fonctions" class="wrap block-section">
 <div class="kicker reveal">Fonctions</div>
 <h2 class="reveal">Ce que Pandora Shield contrôle, pour chaque addon.</h2>
 <div class="feature-grid">
  <article class="feature reveal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/></svg><h3>Autorisation par IP</h3><p>Seules les adresses validées par l’équipe reçoivent un ticket. Une IP absente ne démarre jamais le script.</p></article>
  <article class="feature reveal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/></svg><h3>Licence et rotation de clé</h3><p>Une licence par script. Renouvelez la clé à tout moment : l’ancienne est rejetée au prochain contrôle.</p></article>
  <article class="feature reveal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/></svg><h3>Intégrité des fichiers</h3><p>Chaque fichier livré est signé. La modification d’un seul octet bloque le démarrage.</p></article>
  <article class="feature reveal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/></svg><h3>Journal des décisions</h3><p>Chaque démarrage accepté ou refusé est enregistré, avec son motif et l’adresse observée.</p></article>
  <article class="feature reveal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z"/><circle cx="12" cy="11" r="2"/></svg><h3>Attestation par version <small>en préparation</small></h3><p>Un certificat par version livrée, avec son empreinte SHA-256, à vérifier publiquement.</p></article>
  <article class="feature reveal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/></svg><h3>Vue joueur</h3><p>Un message clair s’affiche quand les fonctions protégées sont arrêtées. Le serveur de jeu reste en ligne.</p></article>
 </div>
<p class="example-link"><a href="/exemple-certificat.pdf" target="_blank" rel="noopener">Voir un exemple de certificat</a> · document d’exemple, non valide</p>
</section>

<section id="parcours" class="wrap block-section">
 <div class="kicker reveal">Méthode</div>
 <h2 class="reveal">Du dépôt au serveur, en trois étapes claires.</h2>
 <div class="steps">
  <article class="step reveal">
   <div class="step-top"><small>01</small><span class="tag">Votre espace client</span></div>
   <h3>Déposez votre script</h3>
   <p>Indiquez le jeu, la version et les fonctions à protéger. Joignez vos fichiers Lua ou une archive ZIP.</p>
   <div class="mock" aria-hidden="true">
    <div class="file"><span>addon/core.lua</span><b class="pill ok">chiffré</b></div>
    <div class="file"><span>pandora.json</span><b class="pill ok">signé</b></div>
    <div class="file"><span>licence #142</span><b class="pill">prête</b></div>
   </div>
  </article>
  <article class="step reveal">
   <div class="step-top"><small>02</small><span class="tag">Équipe Pandora</span></div>
   <h3>Validons le périmètre ensemble</h3>
   <p>L’équipe examine votre addon, précise le périmètre et le prix de la protection. Les échanges restent dans votre dossier.</p>
   <div class="mock" aria-hidden="true">
    <div class="bubble">Périmètre : démarrage, événements, timers.</div>
    <div class="bubble mine">Parfait, on valide.</div>
    <div class="bubble">Devis envoyé · protection validée ✓</div>
   </div>
  </article>
  <article class="step reveal">
   <div class="step-top"><small>03</small><span class="tag">Vos serveurs</span></div>
   <h3>Autorisez chaque serveur</h3>
   <p>Récupérez la version signée et la licence. Demandez l’autorisation des IP qui pourront exécuter votre addon.</p>
   <div class="mock" aria-hidden="true">
    <div class="file"><span>192.0.2.14</span><b class="pill ok">autorisée</b></div>
    <div class="file"><span>203.0.113.52</span><b class="pill ok">autorisée</b></div>
    <div class="file"><span>198.51.100.9</span><b class="pill">en attente</b></div>
   </div>
  </article>
 </div>
</section>

<section class="wrap block-section">
 <div class="kicker reveal">Pourquoi Pandora Shield</div>
 <h2 class="reveal">Votre addon reste chez vous, même quand il tourne ailleurs.</h2>
 <div class="pillars">
  <div class="pillar reveal"><div class="pillar-n">0</div><h3>Aucun serveur non autorisé</h3><p>Une IP absente de votre liste ne reçoit jamais de ticket. Le script ne démarre pas, et la décision est enregistrée.</p></div>
  <div class="pillar reveal"><div class="pillar-n">1</div><h3>Chaque démarrage est contrôlé</h3><p>Licence, version, empreinte des fichiers et adresse de connexion sont vérifiées avant l’autorisation. Les en-têtes envoyés par le client ne comptent pas.</p></div>
  <div class="pillar reveal"><div class="pillar-n">2</div><h3>Une révocation se voit vite</h3><p>Un ticket dure 60 secondes au maximum et le relais le renouvelle toutes les 20 secondes. Une licence révoquée ne redémarre pas au-delà de cette fenêtre.</p></div>
 </div>
 <div class="limits reveal">
  <strong>Ce que Pandora ne promet pas</strong>
  <p>Le propriétaire de la machine peut modifier le Lua, le relais ou l’horloge. Pandora Shield rend la distribution vérifiable et les autorisations contrôlées : ce n’est pas une garantie d’inviolabilité. Pour une logique réellement sensible, elle doit rester sur un service que vous contrôlez.</p>
 </div>
</section>

<section id="controles" class="wrap block-section">
 <div class="kicker reveal">En chiffres</div>
 <div class="figures">
  <div class="reveal"><strong>60 s</strong><small>durée maximale d’un ticket signé</small></div>
  <div class="reveal"><strong>5 s</strong><small>intervalle d’interrogation du relais local</small></div>
  <div class="reveal"><strong>20 s</strong><small>renouvellement du ticket par le relais</small></div>
 </div>
</section>

<section class="wrap duo reveal" id="questions">
 <div><div class="kicker">FAQ</div><h2>Questions fréquentes.</h2></div>
 <div><details v-for="[title,body] in faq" :key="title"><summary>{{title}}</summary><p>{{body}}</p></details></div>
</section>

<section class="outro">
 <div class="wrap reveal">
  <h2>Un addon à protéger ?</h2>
  <p>Décrivez votre projet. L’équipe vous répond avec un périmètre et un devis.</p>
  <button class="red" @click="emit('access',true)">Demander un devis</button>
 </div>
</section>

<footer class="wrap foot">
 <strong>Pandora Shield</strong>
 <a href="#haut" @click.prevent="jump('haut')">Retour en haut</a>
</footer>
</div>
</template>
<style scoped>
.landing{--bg:#06070a;--panel:#0b0d12;--line:#1d2129;--line-2:#2c323d;--text:#eef0f4;--muted:#a4aab6;--dim:#6f7685;--accent:#d1343f;--accent-hover:#e0505a;--ok:#3ccf8e;--bad:#ff6b73;background:var(--bg);color:var(--text);font:16px/1.55 "Segoe UI Variable","Segoe UI",system-ui,sans-serif;overflow:clip;min-height:100vh}
.wrap{width:min(88%,1180px);margin-inline:auto}
.landing a,.landing button{color:inherit;text-decoration:none;font:inherit;cursor:pointer}
.landing a:hover{color:#fff}
.landing h1,.landing h2,.landing h3{margin:0;font-weight:650;letter-spacing:-.035em;line-height:1.05;display:block}
.landing h1{font-size:clamp(42px,6vw,88px);margin-top:26px;max-width:16ch}
.landing h2{font-size:clamp(32px,4vw,56px);margin-top:18px;max-width:22ch}
.landing h3{font-size:1.4rem;margin-top:40px;letter-spacing:-.02em}
.landing p{color:var(--muted);margin:0;max-width:60ch}
.landing strong{display:inline;font-size:inherit;margin:0;line-height:inherit}
.landing small{display:block;color:var(--dim);font-size:.85rem;margin-top:2px}
.landing code{font-family:"JetBrains Mono",ui-monospace,monospace;font-size:15px;color:var(--text)}

.top{display:flex;align-items:center;justify-content:space-between;gap:1.5rem;height:72px;padding-inline:6%;border-bottom:1px solid var(--line)}
.word{display:flex;align-items:center;gap:.6rem;font-size:1.1rem;font-weight:650;letter-spacing:-.02em}
.word svg{width:24px;height:27px;color:var(--accent)}
nav{display:flex;gap:clamp(18px,2.6vw,36px);color:var(--dim);font-size:.95rem}
.login{border:1px solid var(--line-2);padding:.55rem 1.05rem;border-radius:999px;background:#0c0e13;color:var(--text);font-weight:550}
.login:hover{background:#1a1e26}

.kicker{color:var(--accent);font:500 12px/1.4 "JetBrains Mono",ui-monospace,monospace;text-transform:uppercase;letter-spacing:.14em;display:flex;align-items:center;gap:12px}
.kicker:before{content:"";width:28px;height:1px;background:var(--accent)}
.kicker-small{color:var(--dim);font:500 12px/1.4 "JetBrains Mono",ui-monospace,monospace;text-transform:uppercase;letter-spacing:.14em}
.hero{padding:clamp(72px,10vw,140px) 0 clamp(48px,6vw,80px)}
.lead{font-size:clamp(17px,1.4vw,20px);margin-top:24px;max-width:50ch;color:#b5bbc6}
.links{display:flex;align-items:center;gap:28px;margin-top:36px;flex-wrap:wrap}
.links a{color:#d6dae2;font-weight:550;border:1px solid var(--line-2);border-radius:999px;padding:15px 24px}
.landing .red{background:var(--accent);color:#fff;border:1px solid var(--accent);border-radius:999px;padding:.9rem 1.5rem;font-weight:600}
.landing .red:hover{background:var(--accent-hover);border-color:var(--accent-hover)}
.landing .games{margin-top:56px;font:500 12px/1.4 "JetBrains Mono",ui-monospace,monospace;text-transform:uppercase;letter-spacing:.14em;color:var(--dim)}

.duo,.block-section{padding:clamp(72px,9vw,120px) 0;border-top:1px solid var(--line)}
.duo{display:grid;grid-template-columns:1fr 1fr;gap:8%;align-items:start}

.demo-grid{display:grid;grid-template-columns:1.15fr 1fr;gap:20px;margin-top:44px;align-items:stretch}
.console,.panel{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:22px;box-sizing:border-box}
.console-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;padding-bottom:18px;border-bottom:1px solid var(--line)}
.switch{display:flex;gap:4px;background:#06070a;border:1px solid var(--line);border-radius:999px;padding:4px}
.switch button{border:0;background:transparent;border-radius:999px;padding:.45rem .85rem;color:#8a93a3;font-weight:550;font-size:14px}
.switch [aria-pressed=true]{background:#1d222c;color:#fff}
.checks{list-style:none;margin:18px 0 0;padding:0;font:14px/1.9 "JetBrains Mono",ui-monospace,monospace;color:#c4c9d3}
.checks li{display:flex;gap:14px}
.checks .glyph{width:18px;text-align:center;flex-shrink:0}
.checks .ok .glyph{color:var(--ok)}
.checks .bad,.checks .bad .glyph{color:var(--bad)}
.checks .dim{color:#5b6372}
.decision{margin-top:18px;padding:18px 20px;border-radius:12px;border:1px solid}
.decision.ok{background:#0f1a15;border-color:#1d3a2b}
.decision.bad{background:#1a1014;border-color:#3a1f26}
.decision strong{display:block;font-size:19px;margin-top:6px}
.decision.ok strong{color:var(--ok)}
.decision.bad strong{color:var(--bad)}
.decision p{margin-top:8px;font-size:15px}
.panel strong{display:block;font-size:17px;margin-top:10px}
.panel .row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 16px;margin-top:12px;border:1px solid var(--line);border-radius:12px}
.panel .row.hit{border-color:var(--accent);background:#11161d}
.panel .row small{margin-top:2px}
.panel .ok{color:var(--ok);font:500 12px "JetBrains Mono",monospace;text-transform:uppercase}
.panel .bad{color:var(--bad);font:500 12px "JetBrains Mono",monospace;text-transform:uppercase}
.panel .dim{color:#8a93a3;font:500 12px "JetBrains Mono",monospace;text-transform:uppercase}
.panel p{margin-top:18px;font-size:14px;line-height:1.6;color:#8a93a3}

.figures{display:flex;gap:16px;flex-wrap:wrap;margin-top:20px}
.figures>div{flex:1 1 200px;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:22px}
.figures strong{font-size:40px;font-weight:650;letter-spacing:-.04em}
.figures small{font-size:15px;color:var(--muted);margin-top:6px}

.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:52px}
.step{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:26px;display:flex;flex-direction:column;min-height:460px;box-sizing:border-box}
.step-top{display:flex;justify-content:space-between;align-items:center}
.step-top small{margin:0;color:var(--accent);font:500 13px/1 "JetBrains Mono",monospace;letter-spacing:.1em}
.tag{font:500 11px/1 "JetBrains Mono",monospace;text-transform:uppercase;letter-spacing:.1em;color:var(--dim);border:1px solid var(--line-2);border-radius:999px;padding:6px 10px}
.step h3{font-size:1.45rem;margin-top:26px}
.step p{margin-top:12px;font-size:.97rem}
.mock{margin-top:auto;display:flex;flex-direction:column;gap:8px;padding-top:24px}
.file{display:flex;justify-content:space-between;align-items:center;gap:10px;background:#06070a;border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:14px/1.3 "JetBrains Mono",ui-monospace,monospace;color:#c4c9d3}
.file span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.pill{font:500 11px/1 "JetBrains Mono",monospace;text-transform:uppercase;letter-spacing:.08em;color:#8a93a3;border:1px solid var(--line-2);border-radius:999px;padding:5px 9px;white-space:nowrap}
.pill.ok{color:var(--ok);border-color:#1d3a2b;background:#0f1a15}
.bubble{align-self:flex-start;max-width:88%;background:#11151c;border:1px solid var(--line);border-radius:12px 12px 12px 4px;padding:10px 13px;font-size:14px;color:#c4c9d3}
.bubble.mine{align-self:flex-end;background:#1d222c;border-radius:12px 12px 4px 12px}
.pillars{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:52px}
.pillar{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:28px;box-sizing:border-box}
.pillar-n{font:500 13px/1 "JetBrains Mono",monospace;color:var(--accent);letter-spacing:.1em}
.pillar h3{font-size:1.35rem;margin-top:44px}
.pillar p{margin-top:12px;font-size:.97rem}
.limits{margin-top:20px;background:transparent;border:1px dashed var(--line-2);border-radius:16px;padding:24px 28px}
.limits strong{display:block;font-size:1rem;color:#eef0f4}
.limits p{margin-top:8px;font-size:.95rem;max-width:90ch}
details{border-bottom:1px solid var(--line);padding:20px 0}
summary{display:flex;justify-content:space-between;align-items:center;gap:20px;cursor:pointer;font-size:1.05rem;font-weight:600;list-style:none}
summary::-webkit-details-marker{display:none}
summary:after{content:"+";font-size:1.3rem;color:var(--accent)}
details[open] summary:after{content:"−"}
details p{margin-top:12px;font-size:.97rem}
.duo h2{font-size:clamp(30px,3.4vw,46px)}
.outro{border-top:1px solid var(--line);padding:clamp(72px,9vw,120px) 0;text-align:center}
.outro h2{margin:0 auto;font-size:clamp(36px,5vw,64px)}
.outro p{margin:16px auto 0}
.outro button{margin-top:30px}
.foot{display:flex;justify-content:space-between;align-items:center;height:72px;border-top:1px solid var(--line);color:var(--dim);font-size:.92rem}
.foot strong{color:var(--text);font-weight:600}

.feature-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:48px}
@media(max-width:900px){
 nav{display:none}
 .feature-grid{grid-template-columns:1fr}
 .demo-grid,.duo,.steps{grid-template-columns:1fr;gap:28px}
 .steps{margin-top:36px}
 .top{height:64px}
 .hero{padding-top:56px}
}
.toolbar{display:flex;gap:12px;flex-wrap:wrap;justify-content:space-between;margin-top:36px}
.toolbar .switch{flex-wrap:wrap}
.switch button{white-space:nowrap}
.console .checks{margin-top:0}
.request{margin-top:16px;border:1px solid var(--line);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:12px}
.track{display:flex;flex-direction:column;gap:6px;font:13px/1.4 "JetBrains Mono",monospace;color:#5b6372}
.track .done{color:var(--ok)}
.actions{display:flex;gap:8px;flex-wrap:wrap}
.ghost{border:1px solid var(--line-2);background:#11141b;color:#eef0f4;border-radius:999px;padding:8px 14px;font-weight:550;font-size:14px}
.ghost:disabled{opacity:.4;cursor:default}
.ghost:not(:disabled):hover{background:#1a1e26}
.player{margin-top:16px;position:relative;border-radius:14px;overflow:hidden;min-height:150px;display:flex;align-items:flex-end;border:1px solid #3a1f26;background:#100a0d url(/mountain.png) center 40%/cover}
.player:before{content:"";position:absolute;inset:0;background:#0b0608c7}
.player-text{position:relative;padding:18px;display:flex;flex-direction:column;gap:4px}
.player-text strong{color:#ffb4b8;font-size:18px}
.player-text small{color:#c9b3b7;font-size:13px}
.side{display:flex;flex-direction:column;gap:14px}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:20px;box-sizing:border-box}
.panel p{margin-top:12px;font-size:14px;line-height:1.6;color:#8a93a3}
.relay{list-style:none;margin:14px 0 0;padding:0;display:flex;flex-direction:column;gap:10px;font-size:14px}
.relay li{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line);padding-bottom:8px}
.relay span{color:var(--muted)}
.relay b{font-weight:550;color:#eef0f4}
.relay .good{color:var(--ok)}
.relay .bad{color:var(--bad)}
.log{list-style:none;margin:14px 0 0;padding:0;font:13px/1.6 "JetBrains Mono",monospace;color:#c4c9d3}
.log li span{color:#5b6372;margin-right:10px}
.log .ok{color:var(--ok)}
.log .bad{color:var(--bad)}
.log .dim{color:#8a93a3}
.key{display:block;margin-top:12px;font-size:16px}
.panel .ghost{margin-top:12px}
.feature{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:24px;box-sizing:border-box}
.feature svg{width:28px;height:28px;color:var(--accent)}
.feature h3{font-size:1.15rem;margin-top:18px}
.feature h3 small{display:inline;margin:0 0 0 8px;font:500 11px/1 "JetBrains Mono",monospace;text-transform:uppercase;color:var(--dim);border:1px solid var(--line-2);border-radius:999px;padding:4px 8px;letter-spacing:.06em}
.feature p{margin-top:10px;font-size:.95rem}
.example-link{margin-top:24px;color:var(--muted);font-size:.95rem}
.example-link a{color:var(--accent);font-weight:600}
@media(max-width:410px){.links{gap:16px}.landing .red{padding:.75rem 1rem}}
</style>
