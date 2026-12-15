<script setup lang="ts">
const theme=useTheme()
onMounted(()=>theme.init())
const emit=defineEmits<{access:[signup:boolean]}>()
// Scénarios illustratifs de la démo : le moteur réel décide côté serveur.
type Key='authorized'|'rogue'|'revoked'
type Line={text:string,color:string}
const scenarios:Record<Key,{host:string,badge:string,badgeClass:string,dot:string,script:string,ip:string,policy:string,alertClass:string,alert:string,logs:Line[]}>={
 authorized:{
  host:'srv-prod-01 · nanos world',badge:'Autorisé · ticket émis',badgeClass:'bg-emerald-50 text-emerald-700 border-emerald-200',dot:'bg-emerald-500',
  script:'core.lua (v1.0.0)',ip:'192.0.2.14',policy:'Licence active · IP listée',
  alertClass:'bg-emerald-50/70 border-emerald-200 text-emerald-900',
  alert:'Ticket signé valable 60 secondes. Les fonctions protégées démarrent, et le relais renouvelle le ticket toutes les 20 secondes.',
  logs:[
   {text:'$ relais : demande de ticket (core, version 1.0.0)',color:'text-zinc-200'},
   {text:'[1/4] Preuve HMAC validée · nonce unique',color:'text-zinc-400'},
   {text:'[2/4] Licence active · version autorisée',color:'text-blue-400'},
   {text:'[3/4] IP 192.0.2.14 présente dans la liste',color:'text-blue-400'},
   {text:'✔ Ticket Ed25519 émis · 60 s maximum',color:'text-emerald-400 font-semibold'}
  ]
 },
 rogue:{
  host:'srv-inconnu-02',badge:'Bloqué · aucun ticket',badgeClass:'bg-rose-50 text-rose-700 border-rose-200',dot:'bg-rose-500',
  script:'core.lua (v1.0.0)',ip:'185.220.101.44 (non listée)',policy:'IP absente de la liste',
  alertClass:'bg-rose-50/80 border-rose-200 text-rose-900',
  alert:'Aucune autorisation n’est délivrée : les fonctions protégées restent arrêtées. Le serveur de jeu continue de tourner.',
  logs:[
   {text:'$ relais : demande de ticket (core, version 1.0.0)',color:'text-zinc-200'},
   {text:'[1/4] Preuve HMAC validée · nonce unique',color:'text-zinc-400'},
   {text:'[2/4] Licence active · version autorisée',color:'text-blue-400'},
   {text:'[3/4] IP 185.220.101.44 absente de la liste',color:'text-amber-400'},
   {text:'✖ Aucun ticket émis · fonctions protégées arrêtées',color:'text-rose-400 font-semibold'}
  ]
 },
 revoked:{
  host:'srv-client-03 · garry’s mod',badge:'Bloqué · licence révoquée',badgeClass:'bg-amber-50 text-amber-800 border-amber-200',dot:'bg-amber-500',
  script:'core.lua (v1.0.0)',ip:'192.0.2.14',policy:'Licence révoquée',
  alertClass:'bg-amber-50/80 border-amber-200 text-amber-950',
  alert:'Le relais ne reçoit plus de ticket au prochain renouvellement. Les fonctions protégées s’arrêtent, sans toucher au reste du serveur.',
  logs:[
   {text:'$ relais : demande de ticket (core, version 1.0.0)',color:'text-zinc-200'},
   {text:'[1/4] Preuve HMAC validée · nonce unique',color:'text-zinc-400'},
   {text:'[2/4] Licence trouvée · statut : révoquée',color:'text-amber-400'},
   {text:'✖ Aucun ticket émis · fonctions protégées arrêtées',color:'text-rose-400 font-semibold'}
  ]
 }
}
const current=ref<Key>('authorized')
const shown=ref<Line[]>([])
let timers:ReturnType<typeof setTimeout>[]=[]
const sc=computed(()=>scenarios[current.value])
const publicStats=ref<{licencesActives:number,serveursAutorises:number}|null>(null)
fetch('/public-stats').then(r=>r.ok?r.json():null).then(v=>{publicStats.value=v}).catch(()=>{})
function runScenario(k:Key){
 current.value=k
 timers.forEach(clearTimeout);timers=[];shown.value=[]
 scenarios[k].logs.forEach((l,i)=>{timers.push(setTimeout(()=>{shown.value.push(l)},i*160))})
}
onMounted(()=>runScenario('authorized'))
onBeforeUnmount(()=>timers.forEach(clearTimeout))
const faqOpen=ref<number|null>(0)
const faq=[
 ['Comment fonctionne la vérification à chaque démarrage ?','Au lancement, le relais local demande un ticket au service Pandora avec une preuve HMAC et un nonce à usage unique. Le service contrôle la licence, la version, l’adresse IP de connexion et l’empreinte des fichiers, puis renvoie un ticket signé Ed25519 valable 60 secondes au maximum.'],
 ['Que se passe-t-il si le service est injoignable ?','Le dernier ticket ne peut pas prolonger sa propre validité. Quand il expire, les fonctions protégées s’arrêtent. Le serveur de jeu, lui, continue de tourner.'],
 ['Quels jeux sont concernés ?','Garry’s Mod et nanos world, côté serveur. Les deux intégrations sont en phase de test : l’équipe vérifie les besoins de chaque addon avant la livraison.'],
 ['Que devient mon code source ?','Les fichiers déposés sont chiffrés en base. Retirez les mots de passe et les clés privées avant tout envoi.'],
 ['Puis-je tester avant d’acheter ?','La démo de cette page illustre la décision, sans rien installer. Pour un addon réel, demandez un devis : l’équipe vous indique le périmètre et les étapes.'],
 ['Combien coûte une protection ?','Chaque protection est sur devis. Le tarif dépend du périmètre technique de votre addon et du nombre de serveurs autorisés.']
]
function jump(id:string){document.getElementById(id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
</script>

<template>
<div class="lp min-h-screen overflow-x-hidden bg-white font-sans text-zinc-950">

 <!-- En-tête -->
 <header class="sticky top-0 z-50 border-b border-zinc-200/80 bg-white/80 backdrop-blur-xl">
  <div class="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
   <a href="#haut" class="flex items-center gap-2.5" @click.prevent="jump('haut')">
    <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-950 text-white">
     <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4"/></svg>
    </span>
    <span class="font-display text-lg font-bold tracking-tight">Pandora Shield</span>
   </a>
   <nav class="hidden items-center gap-8 text-sm font-medium text-zinc-600 md:flex">
    <a href="#demo" class="transition-colors hover:text-zinc-950" @click.prevent="jump('demo')">Démo</a>
    <a href="#fonctionnement" class="transition-colors hover:text-zinc-950" @click.prevent="jump('fonctionnement')">Fonctionnement</a>
    <a href="#securite" class="transition-colors hover:text-zinc-950" @click.prevent="jump('securite')">Sécurité</a>
    <a href="#devis" class="transition-colors hover:text-zinc-950" @click.prevent="jump('devis')">Devis</a>
    <a href="#faq" class="transition-colors hover:text-zinc-950" @click.prevent="jump('faq')">FAQ</a>
   </nav>
   <div class="flex items-center gap-2.5">
    <button type="button" class="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 transition-all hover:bg-zinc-50" :aria-label="theme.dark.value?'Passer au thème clair':'Passer au thème sombre'" @click="theme.toggle()"><svg v-if="!theme.dark.value" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg><svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path stroke-linecap="round" d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>
   <button class="rounded-xl bg-zinc-100/80 px-3.5 py-2 text-sm font-medium text-zinc-700 transition-all hover:bg-zinc-200/70 hover:text-zinc-950" @click="emit('access',false)">Connexion</button>
    <button class="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-rose-600 active:scale-[0.98]" @click="emit('access',true)">Obtenir un devis</button>
   </div>
  </div>
 </header>

 <!-- Accueil -->
 <section id="haut" class="relative overflow-hidden border-b border-zinc-200/80 bg-arch-grid pb-20 pt-14 sm:pb-28 sm:pt-20">
  <div class="pointer-events-none absolute inset-x-0 -top-24 h-[480px] bg-linear-to-b from-rose-50/70 via-white/40 to-transparent"></div>
  <div class="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
   <div class="mx-auto max-w-4xl text-center">
    <div class="mb-8 inline-flex items-center gap-2.5 rounded-full border border-zinc-200/90 bg-white px-3.5 py-1.5 shadow-sm">
     <span class="text-xs font-semibold uppercase tracking-wide text-rose-600">Protection d’addons Lua</span>
     <span class="text-xs text-zinc-300">|</span>
     <span class="text-xs font-medium text-zinc-700 sm:text-sm">Garry’s Mod · nanos world</span>
    </div>
    <h1 class="font-display mb-6 text-4xl font-extrabold leading-[1.06] tracking-tight text-zinc-950 sm:text-6xl lg:text-[64px]">
     Votre script ne tourne que <br class="hidden sm:block" />
     <span class="relative inline-block">
      <span class="relative z-10 bg-linear-to-r from-rose-600 via-rose-500 to-orange-500 bg-clip-text text-transparent">là où vous l’autorisez.</span>
      <span class="absolute bottom-1.5 left-0 right-0 -z-0 h-3 rounded-sm bg-rose-100/80"></span>
     </span>
    </h1>
    <p class="mx-auto mb-10 max-w-2xl text-base leading-relaxed text-zinc-600 sm:text-xl">
     Licence, adresse IP de chaque serveur et intégrité des fichiers : Pandora Shield contrôle tout avant le démarrage de votre addon.
    </p>
    <div class="mb-12 flex flex-col items-center justify-center gap-3.5 sm:flex-row sm:gap-4">
     <button class="inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-rose-600 px-7 py-4 text-base font-semibold text-white shadow-glow transition-all hover:bg-rose-700 active:scale-[0.99] sm:w-auto" @click="emit('access',true)">
      <span>Protéger mon script</span>
      <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3"/></svg>
     </button>
     <a href="#demo" class="inline-flex w-full items-center justify-center gap-2.5 rounded-2xl border border-zinc-200/90 bg-white px-7 py-4 text-base font-semibold text-zinc-900 shadow-card transition-all hover:border-zinc-300 hover:bg-zinc-50 sm:w-auto" @click.prevent="jump('demo')">
      <span class="h-2 w-2 rounded-full bg-emerald-500"></span>
      <span>Voir la décision en direct</span>
     </a>
    </div>
    <div class="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-zinc-500 sm:text-sm">
     <span>Ticket signé valable 60 secondes au maximum</span>
     <span>Révocation prise en compte au renouvellement suivant</span>
     <span>Fichiers chiffrés en base</span>
    </div>
    <p v-if="publicStats" class="mt-8 text-xs text-zinc-500 sm:text-sm">{{ publicStats.licencesActives }} licences actives · {{ publicStats.serveursAutorises }} serveurs autorisés</p>
   </div>
  </div>
 </section>

 <!-- Démo -->
 <section id="demo" class="border-b border-zinc-200/80 bg-zinc-50/70 py-20 sm:py-28">
  <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
   <div class="mb-12 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
    <div>
     <div class="mb-3 inline-flex items-center gap-2 rounded-full border border-rose-200/80 bg-rose-50 px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-rose-600">● Décision en direct</div>
     <h2 class="font-display text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl lg:text-5xl">
      Un serveur demande à démarrer.<br />
      <span class="text-zinc-400">Voici ce que Pandora décide.</span>
     </h2>
    </div>
    <p class="max-w-md text-base text-zinc-600">Scénario illustratif : le moteur réel tourne sur nos serveurs. Choisissez un cas pour voir chaque contrôle.</p>
   </div>

   <div class="mb-6 grid grid-cols-1 gap-3.5 md:grid-cols-3">
    <button v-for="item in [{k:'authorized',label:'Scénario A · Serveur autorisé',sub:'IP listée, licence active'},{k:'rogue',label:'Scénario B · IP non listée',sub:'IP absente de la liste'},{k:'revoked',label:'Scénario C · Licence révoquée',sub:'Licence révoquée côté Pandora'}]" :key="item.k" class="cursor-pointer rounded-2xl border-2 bg-white p-4 text-left transition-all" :class="current===item.k?'border-zinc-950 shadow-card':'border-zinc-200 shadow-sm hover:border-zinc-300'" @click="runScenario(item.k as Key)">
     <div class="mb-1.5 text-sm font-semibold text-zinc-950 sm:text-base">{{ item.label }}</div>
     <div class="text-xs text-zinc-500">{{ item.sub }}</div>
    </button>
   </div>

   <div class="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
    <div class="flex flex-col justify-between rounded-3xl border border-zinc-800 bg-zinc-950 p-5 text-zinc-100 shadow-card-hover sm:p-7 lg:col-span-7">
     <div>
      <div class="mb-5 flex items-center justify-between border-b border-zinc-800/90 pb-4">
       <div class="flex items-center gap-2">
        <span class="h-3 w-3 rounded-full bg-rose-500/90"></span><span class="h-3 w-3 rounded-full bg-amber-400/90"></span><span class="h-3 w-3 rounded-full bg-emerald-500/90"></span>
        <span class="ml-2 font-mono text-xs text-zinc-400">relais pandora · v1</span>
       </div>
       <button class="cursor-pointer rounded-lg bg-zinc-800 px-3 py-1 font-mono text-xs text-zinc-200 transition-colors hover:bg-zinc-700" @click="runScenario(current)">Rejouer</button>
      </div>
      <div class="min-h-[210px] space-y-2.5 font-mono text-xs leading-relaxed sm:text-sm">
       <div v-for="(l,i) in shown" :key="i" :class="l.color">{{ l.text }}</div>
      </div>
     </div>
     <div class="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-4 font-mono text-xs text-zinc-400">
      <span>TLS · Ed25519 · ticket signé</span>
      <span>{{ sc.host }}</span>
     </div>
    </div>

    <div class="flex flex-col justify-between rounded-3xl border border-zinc-200/90 bg-white p-6 shadow-card sm:p-7 lg:col-span-5">
     <div>
      <div class="mb-6 flex items-center justify-between gap-3">
       <div>
        <span class="font-mono text-xs uppercase tracking-wider text-zinc-400">Verdict</span>
        <h3 class="font-display mt-0.5 text-xl font-bold text-zinc-950">{{ sc.host }}</h3>
       </div>
       <div class="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-xs font-bold" :class="sc.badgeClass">
        <span class="h-2 w-2 rounded-full" :class="sc.dot"></span>{{ sc.badge }}
       </div>
      </div>
      <div class="space-y-3 rounded-2xl border border-zinc-200/70 bg-zinc-50 p-4 text-sm">
       <div class="flex items-center justify-between"><span class="text-zinc-500">Script</span><span class="font-mono font-medium text-zinc-900">{{ sc.script }}</span></div>
       <div class="flex items-center justify-between"><span class="text-zinc-500">Adresse IP source</span><span class="font-mono font-medium text-zinc-900">{{ sc.ip }}</span></div>
       <div class="flex items-center justify-between"><span class="text-zinc-500">Contrôle appliqué</span><span class="font-mono font-medium text-zinc-900">{{ sc.policy }}</span></div>
      </div>
      <div class="mt-4 rounded-2xl border p-4 text-xs text-zinc-700 sm:text-sm" :class="sc.alertClass"><strong>Décision :</strong> {{ sc.alert }}</div>
     </div>
     <div class="mt-6 flex items-center justify-between gap-3 border-t border-zinc-100 pt-5">
      <span class="text-xs text-zinc-500">Vous voulez ce niveau de contrôle sur vos addons ?</span>
      <button class="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 sm:text-sm" @click="emit('access',true)">Protéger mes scripts →</button>
     </div>
    </div>
   </div>
  </div>
 </section>

 <!-- Fonctionnement -->
 <section id="fonctionnement" class="border-b border-zinc-200/80 bg-white py-20 sm:py-28">
  <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
   <div class="mb-14 max-w-3xl">
    <div class="mb-3 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-100 px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-zinc-700">Du dépôt au serveur</div>
    <h2 class="font-display mb-4 text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl lg:text-5xl">En trois étapes claires.</h2>
    <p class="text-base text-zinc-600 sm:text-lg">Vous gardez votre code et vos serveurs. Nous fournissons la version signée, la licence et le contrôle à chaque démarrage.</p>
   </div>
   <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
    <div class="flex flex-col justify-between rounded-3xl border border-zinc-200/90 bg-zinc-50/70 p-7 shadow-sm transition-all hover:border-zinc-300 hover:bg-white hover:shadow-card">
     <div>
      <div class="mb-6 flex items-center justify-between">
       <span class="rounded-lg border border-rose-200/80 bg-rose-50 px-2.5 py-1 font-mono text-xs font-bold text-rose-600">01 / DÉPÔT</span>
       <span class="font-mono text-xs text-zinc-400">Espace client</span>
      </div>
      <h3 class="font-display mb-2 text-xl font-bold text-zinc-950">Déposez votre script</h3>
      <p class="mb-6 text-sm leading-relaxed text-zinc-600">Indiquez le jeu, la version et les fonctions à protéger. Joignez vos fichiers Lua ou une archive ZIP.</p>
     </div>
     <div class="rounded-2xl border border-zinc-200/90 bg-white p-4 font-mono text-xs text-zinc-700 shadow-sm">
      <div>addon/core.lua <span class="float-right text-emerald-700">chiffré</span></div>
      <div class="mt-2">pandora.json <span class="float-right text-emerald-700">signé</span></div>
     </div>
    </div>
    <div class="flex flex-col justify-between rounded-3xl border border-zinc-200/90 bg-zinc-50/70 p-7 shadow-sm transition-all hover:border-zinc-300 hover:bg-white hover:shadow-card">
     <div>
      <div class="mb-6 flex items-center justify-between">
       <span class="rounded-lg border border-blue-200/80 bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-blue-600">02 / PÉRIMÈTRE</span>
       <span class="font-mono text-xs text-zinc-400">Avec l’équipe</span>
      </div>
      <h3 class="font-display mb-2 text-xl font-bold text-zinc-950">Validons le périmètre</h3>
      <p class="mb-6 text-sm leading-relaxed text-zinc-600">L’équipe examine votre addon et fixe ce qui est protégé : démarrage, événements, timers, et le prix.</p>
     </div>
     <div class="rounded-2xl border border-zinc-200/90 bg-white p-4 text-xs text-zinc-700 shadow-sm">
      <div class="flex items-center justify-between"><span>Démarrage du script</span><span class="font-semibold text-emerald-700">validé</span></div>
      <div class="mt-2 flex items-center justify-between"><span>Événements et timers</span><span class="font-semibold text-emerald-700">validé</span></div>
     </div>
    </div>
    <div class="flex flex-col justify-between rounded-3xl border border-zinc-200/90 bg-zinc-50/70 p-7 shadow-sm transition-all hover:border-zinc-300 hover:bg-white hover:shadow-card">
     <div>
      <div class="mb-6 flex items-center justify-between">
       <span class="rounded-lg border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold text-emerald-700">03 / SERVEURS</span>
       <span class="font-mono text-xs text-zinc-400">Autorisations</span>
      </div>
      <h3 class="font-display mb-2 text-xl font-bold text-zinc-950">Autorisez chaque serveur</h3>
      <p class="mb-6 text-sm leading-relaxed text-zinc-600">Vous demandez l’autorisation des adresses IP. Une adresse absente de la liste ne reçoit aucun ticket.</p>
     </div>
     <div class="space-y-2.5 rounded-2xl border border-zinc-200/90 bg-white p-4 font-mono text-xs shadow-sm">
      <div class="flex items-center justify-between rounded-xl bg-zinc-50 p-2"><span class="font-medium text-zinc-800">192.0.2.14</span><span class="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700">Autorisée</span></div>
      <div class="flex items-center justify-between rounded-xl bg-rose-50/60 p-2"><span class="font-medium text-zinc-800">185.220.101.44</span><span class="rounded-md border border-rose-200 bg-rose-100/80 px-2 py-0.5 text-rose-700">Non listée</span></div>
     </div>
    </div>
   </div>
  </div>
 </section>

 <!-- Sécurité -->
 <section id="securite" class="border-b border-zinc-200/80 bg-zinc-50/60 py-20 sm:py-28">
  <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
   <div class="mb-14 max-w-3xl">
    <div class="mb-3 inline-flex items-center gap-2 rounded-full border border-rose-200/80 bg-rose-50 px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-rose-600">Sécurité</div>
    <h2 class="font-display text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl lg:text-5xl">Votre addon ne tourne que là où vous l’autorisez.</h2>
   </div>
   <div class="mb-10 grid grid-cols-1 gap-6 md:grid-cols-3">
    <div class="rounded-3xl border border-zinc-200/90 bg-white p-7 shadow-card">
     <div class="font-mono text-xs font-bold text-rose-600">00</div>
     <h3 class="font-display mb-2.5 mt-4 text-xl font-bold text-zinc-950">Aucun serveur non autorisé</h3>
     <p class="text-sm leading-relaxed text-zinc-600">Une IP absente de votre liste ne reçoit jamais de ticket. La décision est enregistrée dans le journal.</p>
    </div>
    <div class="rounded-3xl border border-zinc-200/90 bg-white p-7 shadow-card">
     <div class="font-mono text-xs font-bold text-blue-600">01</div>
     <h3 class="font-display mb-2.5 mt-4 text-xl font-bold text-zinc-950">Chaque démarrage est contrôlé</h3>
     <p class="text-sm leading-relaxed text-zinc-600">Licence, version, empreinte des fichiers et adresse de connexion sont vérifiées. Les en-têtes envoyés par le client ne comptent pas.</p>
    </div>
    <div class="rounded-3xl border border-zinc-200/90 bg-white p-7 shadow-card">
     <div class="font-mono text-xs font-bold text-emerald-700">02</div>
     <h3 class="font-display mb-2.5 mt-4 text-xl font-bold text-zinc-950">Une révocation se voit vite</h3>
     <p class="text-sm leading-relaxed text-zinc-600">Un ticket dure 60 secondes au maximum et le relais le renouvelle toutes les 20 secondes. Une licence révoquée ne redémarre pas au-delà de cette fenêtre.</p>
    </div>
   </div>
   <div class="mb-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
    <div class="rounded-3xl border border-zinc-200/90 bg-white p-7 shadow-sm"><div class="font-display text-3xl font-extrabold text-zinc-950 sm:text-4xl">60 s</div><div class="mt-1 text-sm text-zinc-500">durée maximale d’un ticket signé</div></div>
    <div class="rounded-3xl border border-zinc-200/90 bg-white p-7 shadow-sm"><div class="font-display text-3xl font-extrabold text-zinc-950 sm:text-4xl">5 s</div><div class="mt-1 text-sm text-zinc-500">intervalle d’interrogation du relais local</div></div>
    <div class="rounded-3xl border border-zinc-200/90 bg-white p-7 shadow-sm"><div class="font-display text-3xl font-extrabold text-zinc-950 sm:text-4xl">20 s</div><div class="mt-1 text-sm text-zinc-500">renouvellement du ticket par le relais</div></div>
   </div>
   <div class="rounded-2xl border border-dashed border-zinc-300 bg-white p-6 text-sm text-zinc-600">
    <strong class="font-semibold text-zinc-950">Ce que Pandora ne promet pas.</strong>
    Le propriétaire de la machine peut modifier le Lua, le relais ou l’horloge. Pandora rend la distribution vérifiable et les autorisations contrôlées, sans garantie d’inviolabilité. Pour une logique réellement sensible, elle doit rester sur un service que vous contrôlez.
    <div class="mt-4"><a href="/exemple-certificat.pdf" target="_blank" rel="noopener" class="font-semibold text-rose-600 hover:text-rose-700">Voir un exemple de certificat</a> <span class="text-zinc-400">· document d’exemple, non valide</span></div>
   </div>
  </div>
 </section>

 <!-- Devis -->
 <section id="devis" class="border-b border-zinc-200/80 bg-white bg-dot-matrix py-20 sm:py-28">
  <div class="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
   <div class="mb-3 inline-flex items-center gap-2 rounded-full border border-rose-200/80 bg-rose-50 px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-rose-600">Sur devis</div>
   <h2 class="font-display mb-4 text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl lg:text-5xl">Décrivez votre addon. Nous vous répondons avec un périmètre.</h2>
   <p class="mx-auto mb-10 max-w-2xl text-base text-zinc-600 sm:text-lg">Le tarif dépend du périmètre technique de votre addon et du nombre de serveurs autorisés. Aucun prix n’est affiché sans étude préalable.</p>
   <div class="mx-auto grid max-w-3xl grid-cols-1 gap-4 text-left sm:grid-cols-3">
    <div class="rounded-2xl border border-zinc-200 bg-white p-5 shadow-card"><div class="text-sm font-semibold text-zinc-950">Périmètre</div><p class="mt-1 text-xs text-zinc-500">Ce qui est protégé : démarrage, événements, timers.</p></div>
    <div class="rounded-2xl border border-zinc-200 bg-white p-5 shadow-card"><div class="text-sm font-semibold text-zinc-950">Serveurs</div><p class="mt-1 text-xs text-zinc-500">Le nombre d’adresses autorisées par licence.</p></div>
    <div class="rounded-2xl border border-zinc-200 bg-white p-5 shadow-card"><div class="text-sm font-semibold text-zinc-950">Étapes</div><p class="mt-1 text-xs text-zinc-500">Les étapes et les dates convenues avec l’équipe.</p></div>
   </div>
   <button class="mt-10 inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-rose-600 px-7 py-4 text-base font-semibold text-white shadow-glow transition-all hover:bg-rose-700" @click="emit('access',true)">Demander un devis</button>
  </div>
 </section>

 <!-- FAQ -->
 <section id="faq" class="border-b border-zinc-200/80 bg-zinc-50/60 py-20 sm:py-28">
  <div class="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
   <div class="mb-12 text-center">
    <span class="font-mono text-xs font-semibold uppercase tracking-wider text-rose-600">FAQ</span>
    <h2 class="font-display mt-2 text-3xl font-extrabold text-zinc-950 sm:text-4xl">Questions fréquentes.</h2>
   </div>
   <div class="space-y-3.5">
    <div v-for="(item,i) in faq" :key="i" class="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-sm">
     <button class="flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-5 text-left" @click="faqOpen=faqOpen===i?null:i">
      <span class="font-display text-base font-bold text-zinc-950 sm:text-lg">{{ item[0] }}</span>
      <span class="text-xl text-zinc-400">{{ faqOpen===i?'−':'+' }}</span>
     </button>
     <div v-if="faqOpen===i" class="border-t border-zinc-100 px-6 pb-5 pt-4 text-sm leading-relaxed text-zinc-600 sm:text-base">{{ item[1] }}</div>
    </div>
   </div>
  </div>
 </section>

 <!-- Appel final et pied de page -->
 <section class="bg-white py-20">
  <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
   <div class="relative mb-16 overflow-hidden rounded-[32px] bg-zinc-950 p-8 text-center shadow-card-hover sm:p-14">
    <div class="relative mx-auto max-w-2xl">
     <span class="mb-4 inline-block rounded-full bg-white/10 px-3 py-1 font-mono text-xs font-semibold text-rose-300">Prêt à protéger votre addon ?</span>
     <h2 class="font-display mb-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">Un script ou un addon à protéger ?</h2>
     <p class="mb-8 text-base text-zinc-300 sm:text-lg">Décrivez votre projet. L’équipe vous répond avec un périmètre et un devis.</p>
     <div class="flex flex-col items-center justify-center gap-3.5 sm:flex-row">
      <button class="w-full cursor-pointer rounded-2xl bg-rose-600 px-7 py-4 text-base font-semibold text-white shadow-glow transition-all hover:bg-rose-500 sm:w-auto" @click="emit('access',true)">Demander mon devis</button>
      <a href="#demo" class="w-full rounded-2xl border border-white/15 bg-white/10 px-7 py-4 text-base font-semibold text-white transition-all hover:bg-white/15 sm:w-auto" @click.prevent="jump('demo')">Revoir la démo</a>
     </div>
    </div>
   </div>
   <footer class="flex flex-col items-center justify-between gap-4 border-t border-zinc-200 pt-8 text-sm text-zinc-500 sm:flex-row">
    <div class="flex items-center gap-2.5">
     <span class="font-display font-bold text-zinc-950">Pandora Shield</span>
     <span class="text-zinc-400">· protection d’addons Lua</span>
    </div>
    <div class="flex flex-wrap items-center justify-center gap-6">
     <a href="#demo" class="transition-colors hover:text-zinc-950" @click.prevent="jump('demo')">Démo</a>
     <a href="#fonctionnement" class="transition-colors hover:text-zinc-950" @click.prevent="jump('fonctionnement')">Fonctionnement</a>
     <a href="#securite" class="transition-colors hover:text-zinc-950" @click.prevent="jump('securite')">Sécurité</a>
     <a href="#faq" class="transition-colors hover:text-zinc-950" @click.prevent="jump('faq')">FAQ</a>
     <a href="/statut" class="transition-colors hover:text-zinc-950">Statut du service</a>
    </div>
   </footer>
  </div>
 </section>
</div>
</template>

<style scoped>
.bg-arch-grid{background-size:48px 48px;background-image:linear-gradient(to right,rgba(9,9,11,.035) 1px,transparent 1px),linear-gradient(to bottom,rgba(9,9,11,.035) 1px,transparent 1px)}
.bg-dot-matrix{background-image:radial-gradient(rgba(9,9,11,.09) 1px,transparent 1px);background-size:20px 20px}
</style>
