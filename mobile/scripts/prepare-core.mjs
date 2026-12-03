import {mkdirSync,copyFileSync} from 'node:fs';
const root=new URL('../generated/',import.meta.url);
mkdirSync(root,{recursive:true});
copyFileSync(new URL('../../tools/publishing-audience-reference/field-note.mjs',import.meta.url),new URL('field-note.mjs',root));
