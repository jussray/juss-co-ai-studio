const HUB='cybersecurity.jussco.company', PROOF='proofprint.jussco.company';
export async function fingerprint(bytes){if(!(bytes instanceof Uint8Array))throw new TypeError('Expected Uint8Array');if(bytes.byteLength>1000000)throw new RangeError('Maximum 1,000,000 bytes per file');return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');}
function tokens(bytes){try{return new Set(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes).match(/[\p{L}\p{N}_]+|[^\p{L}\p{N}_\p{White_Space}\u001c-\u001f]/gu)||[]);}catch{return null;}}
export async function compare(source,candidate){
 if(source.byteLength>1000000||candidate.byteLength>1000000)throw new RangeError('Maximum 1,000,000 bytes per file');
 const [a,b]=await Promise.all([fingerprint(source),fingerprint(candidate)]);
 const left=tokens(source),right=tokens(candidate);let similarity=null;
 if(left&&right){const union=new Set([...left,...right]);if(union.size)similarity=[...left].filter(t=>right.has(t)).length/union.size;}
 return {schema:'proofprint.comparison.v1',source_sha256:a,candidate_sha256:b,result:source.byteLength===candidate.byteLength&&source.every((v,i)=>v===candidate[i])?'EXACT_BYTES':'DIFFERENT_BYTES',token_similarity:similarity,ownership_verified:false,can_authorize:false};
}
const proof='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ProofPrint | Juss &amp; Co</title><link rel="stylesheet" href="/style.css"></head><body class="proof"><small>JUSS &amp; CO</small><h1>ProofPrint</h1><p>Compare two files you own or have permission to inspect. Files stay in this browser. This is not proof of authorship, infringement or legal ownership.</p><form id="compare"><label>Original file<input required type="file" id="source"></label><label>Candidate file<input required type="file" id="candidate"></label><button type="submit">Compare locally</button><p>Maximum 1 MB each. Similarity is a coarse clue, not a verdict.</p></form><pre id="result" aria-live="polite"></pre><footer><a href="https://cybersecurity.jussco.company">Cybersecurity OS</a></footer><script src="/app.js" defer></script></body></html>';
const js=[fingerprint,tokens,compare].map(fn=>fn.toString()).join('\n')+"\nconst form=document.getElementById('compare'),out=document.getElementById('result');form.addEventListener('submit',async e=>{e.preventDefault();out.textContent='';try{const a=document.getElementById('source').files[0],b=document.getElementById('candidate').files[0];if(!a||!b||a.size>1000000||b.size>1000000)throw new Error('Choose two files of at most 1 MB each.');out.textContent=JSON.stringify(await compare(new Uint8Array(await a.arrayBuffer()),new Uint8Array(await b.arrayBuffer())),null,2);}catch(e){out.textContent=e.message;}});";
const headers={'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",'x-content-type-options':'nosniff','referrer-policy':'no-referrer','cache-control':'no-store','permissions-policy':'camera=(), microphone=(), geolocation=()'};
export function createWorker(html){
 const match=html.match(/<style>([\s\S]*?)<\/style>/);
 if(!match)throw Error('Missing hub CSS');
 const css=match[1],hub=html.replace(match[0],'<link rel="stylesheet" href="/style.css">');
 return {async fetch(request){const u=new URL(request.url);const res=(body,status=200,type='text/plain; charset=utf-8',extra={})=>new Response(request.method==='HEAD'?null:body,{status,headers:{...headers,'content-type':type,...extra}});
 if(![HUB,PROOF].includes(u.hostname))return res('Not found',404);
 if(!['GET','HEAD'].includes(request.method))return res('Method not allowed',405,'text/plain; charset=utf-8',{allow:'GET, HEAD'});
 if(u.pathname==='/style.css')return res(css,200,'text/css; charset=utf-8');
 if(u.hostname===PROOF&&u.pathname==='/app.js')return res(js,200,'text/javascript; charset=utf-8');
 if(u.pathname==='/')return res(u.hostname===HUB?hub:proof,200,'text/html; charset=utf-8');
 return res('Not found',404);
 }};
}
