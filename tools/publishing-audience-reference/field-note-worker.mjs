// Candidate Wrangler entry point, alongside the existing private-runtime.mjs.
// Preserve the existing audience implementation and scheduled handler.
import audience from './private-runtime.mjs';
import { mountFieldNote } from './field-note-mount.mjs';
export default mountFieldNote(audience);
