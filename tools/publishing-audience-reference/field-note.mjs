// Pure draft preparation for AI Field Note. No credentials, storage, provider calls,
// approvals or publishing. The caller must supply reviewed public text and source evidence.
const escapeHtml = (text) =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
const repoName = /^[A-Za-z0-9_-]{1,100}$/;
const commitSha = /^[a-f0-9]{40}$/;
const isoUtc = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const invalid = () => {
  throw new Error("invalid_field_note");
};

export function prepareFieldNote(note, { allowedRepos, now = Date.now() } = {}) {
  if (
    !note ||
    typeof note.title !== "string" ||
    typeof note.text !== "string" ||
    !note.title.trim() ||
    note.title.length > 150 ||
    /[\r\n\u0000-\u001f\u007f]/.test(note.title) ||
    !note.text.trim() ||
    note.text.length > 20000 ||
    !Array.isArray(allowedRepos) ||
    !Number.isSafeInteger(now) ||
    now < 0
  )
    invalid();
  const source = note.source;
  if (
    !source ||
    typeof source.repo !== "string" ||
    !repoName.test(source.repo) ||
    !allowedRepos.includes(source.repo) ||
    typeof source.sha !== "string" ||
    !commitSha.test(source.sha) ||
    typeof source.observedAt !== "string" ||
    !isoUtc.test(source.observedAt)
  )
    invalid();
  const observed = Date.parse(source.observedAt);
  if (
    !Number.isFinite(observed) ||
    new Date(observed).toISOString() !== source.observedAt.replace(/(?<!\.\d{3})Z$/, ".000Z") ||
    observed > now ||
    now - observed > 86400000
  )
    invalid();
  const href = `https://github.com/jussray/${source.repo}/commit/${source.sha}`;
  return {
    status: "draft",
    edition: {
      title: note.title.trim(),
      html:
        "<p>Juss &amp; Co. — AI Field Note</p><p>" +
        escapeHtml(note.text.trim()).replace(/\r\n|\r|\n/g, "<br>") +
        `</p><p>Source reference: <a href="${href}">${source.sha}</a>. ` +
        `Reported observation: ${new Date(observed).toISOString()}. ` +
        "Source activity is not proof of deployment, launch or revenue. Draft — review before sharing.</p>",
    },
  };
}
