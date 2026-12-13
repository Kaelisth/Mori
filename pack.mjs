import {createPackageWithOptions,listPackage,extractFile} from '@electron/asar'
import crypto from 'node:crypto'
import fs from 'node:fs'
const target='pkg/Mori/resources/app.asar'
await createPackageWithOptions('app',target,{unpack:'**/media/*.{ogg,flac}'})
for(let file of ['package.json','main.cjs','preload.cjs','local.cjs','ui.js','media/2.flac','media/art.png','node_modules/music-metadata/lib/index.js']){
 if(!fs.readFileSync('app/'+file).equals(extractFile(target,file)))throw Error(file)
}
console.log('asar',listPackage(target).length,crypto.createHash('sha256').update(fs.readFileSync(target)).digest('hex'))
