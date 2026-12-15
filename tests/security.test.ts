import {test,expect} from 'vitest'
import {decision,ipOf,otp,seal,unseal} from '../server/security'
test('IP et expiration',()=>{
 expect(ipOf('::ffff:127.0.0.1')).toBe('127.0.0.1')
 expect(()=>ipOf('bad')).toThrow()
 const l={scriptId:2,version:'1',status:'Active'}
 expect(decision(l,2,'1',true)).toBe('OK')
 expect(decision(l,2,'2',true)).not.toBe('OK')
 expect(decision(l,2,'1',false)).not.toBe('OK')
 expect(decision({...l,expiresAt:new Date(0)},2,'1',true)).not.toBe('OK')
 expect(decision({...l,status:'Révoquée'},2,'1',true)).not.toBe('OK')
})
test('TOTP et intégrité',()=>{
 expect(otp(Buffer.from('12345678901234567890').toString('hex'),59000)).toBe('287082')
 process.env.MASTER_KEY='01'.repeat(32)
 const data=seal(Buffer.from('code'))
 expect(unseal(data).toString()).toBe('code')
 data[12]^=1
 expect(()=>unseal(data)).toThrow()
})
