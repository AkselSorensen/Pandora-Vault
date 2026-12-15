import {PrismaClient} from '@prisma/client'
const db=new PrismaClient()
console.log('Dossiers de test après redémarrage',await db.request.count())
console.log('Fichiers de test après redémarrage',await db.file.count())
await db.$disconnect()