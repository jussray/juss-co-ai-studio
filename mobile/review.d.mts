export type DraftInput={title:string;text:string;repo:string;sha:string;observedAt:string};
export function reviewDraft(input:DraftInput,now?:number):{status:'DRAFT_FORMAT_VALID';title:string;text:string;source:{repo:string;sha:string;observedAt:string};authority:'NONE';evidence:'UNVERIFIED'}|{status:'DRAFT_FORMAT_INVALID';authority:'NONE';evidence:'UNVERIFIED'};
