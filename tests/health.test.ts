import {test,expect} from 'vitest'
import {serverHealth} from '../server/health'
const now=new Date('2026-12-15T12:00:00Z')
test('un serveur jamais vu est signalé comme tel',()=>{
 expect(serverHealth(null,now)).toEqual({label:'Jamais vu',tone:''})
})
test('une validation de moins d’une heure donne Actif',()=>{
 expect(serverHealth(new Date('2026-12-15T11:30:00Z'),now).label).toBe('Actif')
})
test('une validation de 1 à 24 heures donne Récent',()=>{
 expect(serverHealth(new Date('2026-12-15T02:00:00Z'),now).label).toBe('Récent')
})
test('une validation de plus de 24 heures donne Silencieux',()=>{
 expect(serverHealth(new Date('2026-12-13T12:00:00Z'),now).tone).toBe('red')
})
test('une date dans le futur reste Actif',()=>{
 expect(serverHealth(new Date('2026-12-15T13:00:00Z'),now).label).toBe('Actif')
})
