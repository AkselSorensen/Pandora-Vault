<script setup lang="ts">
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
const emit=defineEmits<{access:[signup:boolean]}>()
const root=ref<HTMLElement>()
const approved=ref(true)
const steps=[
 ['Déposez votre script','Indiquez le jeu, la version et les fonctions à protéger. Joignez vos fichiers Lua ou une archive ZIP depuis votre espace client.'],
 ['Échangez avec l’équipe','L’équipe examine votre addon et précise avec vous le périmètre et le prix de la protection. Les échanges restent dans votre dossier.'],
 ['Choisissez vos serveurs','Récupérez votre version signée et sa licence. Demandez ensuite l’autorisation des IP qui pourront exécuter votre addon.']
]
const faq=[
 ['Quels jeux sont concernés ?','Pandora Shield cible les scripts Lua côté serveur pour Garry’s Mod et nanos world. Les deux intégrations sont en phase de test. L’équipe vérifie les besoins de chaque addon avant la livraison.'],
 ['Que se passe-t-il si je change d’hébergeur ?','Dans Mes serveurs, sélectionnez la licence et indiquez la nouvelle IP de sortie. L’ancienne autorisation reste en place jusqu’à la validation du changement par l’équipe.'],
 ['Que devient mon code source ?','Les fichiers déposés sont chiffrés en base. Votre compte et les administrateurs chargés du traitement peuvent les télécharger. Retirez les mots de passe et les clés privées avant tout envoi.'],
 ['La protection fonctionne-t-elle hors ligne ?','Une connexion à Pandora est nécessaire. Le relais renouvelle une autorisation de courte durée. Si le service reste indisponible, les fonctions protégées s’arrêtent au plus tard à l’expiration de cette autorisation.'],
 ['Combien coûte une protection ?','Chaque protection est payante, sur devis. Le tarif dépend du périmètre technique de votre addon. Créez un compte pour présenter votre projet et demander un prix.']
]
let mm:ReturnType<typeof gsap.matchMedia>
onMounted(()=>{
 gsap.registerPlugin(ScrollTrigger)
 mm=gsap.matchMedia()
 mm.add('(prefers-reduced-motion: no-preference)',()=>{
  const el=root.value!
  const q=gsap.utils.selector(el)
  gsap.from(q('.enter'),{y:24,opacity:0,stagger:.09,duration:.85,ease:'power3.out',clearProps:'all'})
  gsap.fromTo(q('.range'),{scale:1.04},{scale:1.14,yPercent:9,ease:'none',scrollTrigger:{trigger:el.querySelector('.hero'),start:'top top',end:'bottom top',scrub:1}})
  for(const item of q('.reveal'))gsap.from(item,{opacity:0,y:30,duration:.7,ease:'power2.out',scrollTrigger:{trigger:item,start:'top 92%',once:true}})
  gsap.fromTo(q('.trace'),{strokeDashoffset:100},{strokeDashoffset:0,duration:1.6,ease:'power2.out',scrollTrigger:{trigger:el.querySelector('.demo'),start:'top 80%'}})
 })
})
onBeforeUnmount(()=>mm?.revert())
function jump(id:string){document.getElementById(id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
</script>
<template>
<div ref="root" class="landing">
<section id="haut" class="hero">
<div class="range"></div>
<div class="wrap top enter">
<a href="#haut" class="word" @click.prevent="jump('haut')"><svg viewBox="0 0 32 36" fill="none" stroke="currentColor" stroke-width="2.8"><path d="M16 2Q23 6 29 6V16Q29 27 16 34Q3 27 3 16V6Q10 6 16 2Z"/><path d="m10 17 4 4 8-9"/></svg>Pandora Shield</a>
<nav><a href="#protection" @click.prevent="jump('protection')">Protection</a><a href="#parcours" @click.prevent="jump('parcours')">Fonctionnement</a><a href="#questions" @click.prevent="jump('questions')">FAQ</a></nav>
<button class="login" @click="emit('access',false)">Connexion <span>↗</span></button>
</div>
<div class="wrap pitch">
<div class="kicker enter">Protection d’addons Lua</div>
<h1><span class="enter">Vos addons.</span><i class="enter">Vos règles.</i></h1>
<p class="enter">Choisissez les serveurs qui peuvent exécuter vos scripts. Pandora Shield vérifie la licence, l’adresse IP et l’intégrité des fichiers.</p>
<div class="links enter"><button class="red" @click="emit('access',true)">Protéger mon script <span>↗</span></button><a href="#protection" @click.prevent="jump('protection')">Voir la démo <span>↓</span></a></div>
</div>
<div class="wrap edge enter"><div class="games"><strong><b>g</b> Garry’s Mod</strong><strong><svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 1 24 7v12l-11 6-11-6V7ZM2 7l11 6 11-6M13 13v12M8 4l11 6v6"/></svg>nanos world</strong></div><a href="#protection" @click.prevent="jump('protection')">Découvrir <span>↓</span></a></div>
</section>
<section class="wrap duo reveal" id="protection">
<div><div class="kicker">Démo interactive</div><h2>Une licence.<br>Des accès précis.</h2><p>Un client change d’hébergeur ? Vous pouvez faire autoriser sa nouvelle adresse sans redistribuer le script. Testez ici les deux cas.</p></div>
<div class="demo" :class="{denied:!approved}">
<div class="switch"><button v-for="yes in [true,false]" :aria-pressed="approved===yes" @click="approved=yes">{{yes?'IP autorisée':'IP refusée'}}</button></div>
<svg viewBox="0 0 420 110" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
<path stroke="#454a56" d="M60 55h300"/><path class="trace" pathLength="100" stroke-dasharray="100" :d="approved?'M60 55h300':'M60 55h150'"/>
<g fill="#11151d"><rect x="10" y="27" width="56" height="56" rx="13"/><circle cx="210" cy="55" r="37"/><rect x="354" y="27" width="56" height="56" rx="13"/></g>
<path d="m33 47-8 8 8 8m10-16 8 8-8 8M210 34q9 5 17 5v13q0 15-17 24-17-9-17-24V39q8 0 17-5Z"/>
<path :d="approved?'m202 54 6 6 11-13':'m204 48 13 13m0-13-13 13'"/>
<path d="M368 42h28v10h-28zM368 58h28v10h-28zM373 47h3m-3 16h3"/></svg>
<div class="result" aria-live="polite"><strong>{{approved?'Exécution autorisée':'Exécution bloquée'}}</strong><small>{{approved?'192.0.2.14':'192.0.2.38'}} · Serveur de démonstration</small></div>
</div>
</section>
<section id="parcours" class="wrap block-section"><div class="kicker reveal">Fonctionnement</div><h2 class="reveal">Du dépôt au serveur.</h2><div class="steps"><div class="reveal" v-for="([title,body],i) in steps"><small>0{{i+1}}</small><h3>{{title}}</h3><p>{{body}}</p></div></div></section>
<section class="wrap duo reveal" id="questions"><div><div class="kicker">FAQ</div><h2>Questions<br>fréquentes.</h2></div><div><details v-for="[title,body] in faq"><summary>{{title}}</summary><p>{{body}}</p></details></div></section>
<div class="outro"><div class="wrap reveal"><h2>Votre prochain addon ?</h2><button class="red" @click="emit('access',true)">Demander un devis <span>↗</span></button></div></div>
<div class="wrap edge"><strong>Pandora Shield</strong><a href="#haut" @click.prevent="jump('haut')">Retour en haut ↑</a></div>
</div>
</template>
<style scoped>
.landing{background:#080b11;color:#fafafc;font:16px/1.5 "Segoe UI",Arial,sans-serif;overflow:clip;letter-spacing:-.02em}
.wrap{width:min(86%,1350px);margin:auto;position:relative}
.landing a,.landing button,.word,.games,.games strong,.links,.edge,.top,nav,.switch{display:flex;align-items:center}
.landing a,.landing button{color:inherit;text-decoration:none;background:none;border:0;padding:0;gap:12px;font:inherit;font-weight:600;transition:color .22s,background .22s,transform .22s}
.landing a:hover{color:#ff7376}
.hero{isolation:isolate;position:relative;display:flex;flex-direction:column;min-height:max(720px,100svh);overflow:hidden}
.range,.hero:after{position:absolute;inset:0;z-index:-1}
.range{background:url(/mountain.png) 61% 45%/cover}
.hero:after{content:"";background:linear-gradient(90deg,#050910df,transparent 71%),linear-gradient(0deg,#080b11,transparent 36%,transparent 80%,#06090e80)}
.top,.edge{justify-content:space-between;margin-block:0;height:100px;border-bottom:1px solid #ffffff24;font-size:15px}
.landing .word{font-size:23px;font-weight:700;letter-spacing:-.05em}
.word svg{width:33px;height:38px;color:#ff545a;filter:drop-shadow(0 0 10px #f3354770)}
nav{gap:clamp(22px,3vw,54px);color:#dadce3}
.landing .login{border:1px solid #ffffff47;padding:10px 20px;border-radius:8px;background:#0a0e1566}
.landing .login:hover{background:#ffffff20}
.landing button span,.links a span,.edge a span{font-size:21px;line-height:1;font-weight:400}
.pitch{padding:65px 0}
.kicker,.edge a,.steps small{font:600 12px/1.4 Consolas,monospace;text-transform:uppercase;letter-spacing:.15em}
.kicker{color:#ff797d;display:flex;align-items:center;gap:14px}
.kicker:before{content:"";width:34px;height:2px;background:#fc5257}
.landing h1,.landing h2,.landing h3{margin:0;display:block;font-weight:600;letter-spacing:-.065em;line-height:1.04}
.landing h1{font-size:clamp(78px,8.2vw,145px);margin:24px 0 30px}
h1 span,h1 i{display:block}
h1 i{font:italic 1.06em/.98 Georgia,serif;letter-spacing:-.065em;color:#ff5b60}
.landing p{color:#b4bac8;font-size:18px;line-height:1.65;margin:22px 0 0;font-weight:400;max-width:48ch}
.pitch p{font-size:clamp(18px,1.35vw,23px);color:#d2d6e0;max-width:46ch}
.links{gap:32px;margin-top:35px}
.landing .red{background:#e53c47;border-radius:8px;padding:17px 25px;gap:24px;color:white;box-shadow:0 6px 36px #df15312b}
.landing .red:hover{background:#fa4a53;transform:translateY(-3px)}
.edge{border:0;border-top:1px solid #ffffff24;color:#c1c6d1}
.games{gap:40px}.games strong{gap:10px;font-size:19px;letter-spacing:-.04em}
.games b{background:#d2d5df;color:#090c12;display:grid;place-items:center;width:25px;height:25px;font:700 21px/1 Arial;border-radius:4px;padding-bottom:4px}
.games svg{width:26px;height:26px}
.duo,.block-section{padding:clamp(80px,10vw,170px) 0;border-bottom:1px solid #ffffff1f}
.duo{display:grid;grid-template-columns:1fr 1fr;gap:9%;align-items:center}
.landing h2{font-size:clamp(44px,4.7vw,80px);margin:22px 0 0}
.demo{background:radial-gradient(ellipse at center,#1a2530,#0e121b 75%);padding:clamp(20px,3.8vw,60px);border:1px solid #262f3c;border-radius:18px;--tone:#88ebc5}
.denied{--tone:#ff686d;background:radial-gradient(ellipse at center,#33171f,#100f17 75%)}
.switch{border-radius:8px;background:#080b11;padding:4px}
.switch button{flex:1;justify-content:center;border-radius:6px;padding:10px 4px;color:#a6acba}
.switch [aria-pressed=true]{background:#252b37;color:#fff}
.demo svg{width:100%;height:auto;color:var(--tone);margin:32px 0}
.result{text-align:center}.result strong{color:var(--tone);font-size:24px}.result small{display:block;margin-top:6px;color:#c2c7d2}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:5%;margin-top:60px}
.steps>div{border-top:1px solid #ffffff38;padding-top:22px}
.steps small{color:#ff666c}.landing h3{font-size:clamp(23px,2vw,32px);letter-spacing:-.04em;margin-top:30px}
.steps p,details p{font-size:16px;margin-top:14px}
#questions{align-items:start}details{border-bottom:1px solid #ffffff29;padding:22px 0}
summary{display:flex;justify-content:space-between;align-items:center;gap:20px;cursor:pointer;font-size:19px;font-weight:600}
summary:after{content:"+";font:24px Arial;color:#ff676d}details[open] summary:after{content:"−"}
.outro{background:linear-gradient(#080b11,#080b1166,#080b11),url(/mountain.png) center 36%/cover;padding:120px 0;text-align:center}
.outro button{margin:32px auto 0}
@media(max-width:850px){nav{display:none}.duo,.steps{grid-template-columns:1fr;gap:36px}.hero{min-height:max(650px,100svh)}.pitch{padding:54px 0}.landing h1{font-size:clamp(52px,14vw,94px)}.range{background-position:68% 50%}.hero:after{background:linear-gradient(0deg,#080b11,#05091199 55%,#05091120)}.edge,.top{height:80px}.landing .word{font-size:18px;gap:7px}.word svg{width:25px}.landing .login{padding:9px 13px;font-size:14px}.links{gap:20px;font-size:15px}.landing .red{gap:10px;padding:15px 18px}.games{gap:23px}.games strong{font-size:16px}.hero .edge a{display:none}.pitch p{font-size:17px}.kicker{font-size:11px}.wrap{width:89%}.steps{margin-top:38px}.outro{padding:70px 0}}
@media(max-width:410px){.links{gap:15px;font-size:14px}.landing .login span{display:none}.landing .red{padding:14px}.links a{gap:4px}.switch button{font-size:14px}.games{gap:16px}}
</style>