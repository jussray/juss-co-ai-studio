import {prepareFieldNote} from '../tools/publishing-audience-reference/field-note.mjs';
// Device-side format check only: selected repository is NOT a server-owned allowlist.
export function reviewDraft(input,now=Date.now()){
 try{
  const source={repo:input.repo,sha:input.sha,observedAt:input.observedAt};
  const result=prepareFieldNote({title:input.title,text:input.text,source},{allowedRepos:[source.repo],now});
  return {status:'DRAFT_FORMAT_VALID',title:result.edition.title,text:input.text.trim(),source,authority:'NONE',evidence:'UNVERIFIED'};
 }catch{return {status:'DRAFT_FORMAT_INVALID',authority:'NONE',evidence:'UNVERIFIED'};}
}
