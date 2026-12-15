import tailwindcss from '@tailwindcss/vite'
export default defineNuxtConfig({compatibilityDate:'2025-07-15',ssr:false,devtools:{enabled:false},css:['~/style.css'],vite:{plugins:[tailwindcss()]},app:{head:{title:'Pandora Shield',htmlAttrs:{lang:'fr'}}}})
