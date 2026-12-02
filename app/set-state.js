// Small state helper for the review page.
// Run from Git Bash with MSYS_NO_PATHCONV=1 so "/_blob/..." is not rewritten into a Windows path.
//   node set-state.js approve <thumbUrl>      -> marks current as approved (keeps model, urls, job)
//   node set-state.js current <folder> <name> <model> <attempt> [originalUrl] [resultUrl] [jobId]
//   node set-state.js done                    -> nothing left to review
const fs = require('fs');
const path = require('path');
const f = path.join(__dirname, 'state.json');
const s = JSON.parse(fs.readFileSync(f, 'utf8'));
const [cmd, ...a] = process.argv.slice(2);
if (a.some(v => /^[A-Za-z]:[\\/].*_blob/.test(v))) throw new Error('blob url was rewritten by the shell: ' + a.join(' '));
if (cmd === 'approve') {
  const c = s.current;
  const q = s.queue.find(x => x.name === c.name && x.folder === c.folder);
  // optional 2nd arg: which version was approved (defaults to the one shown as current)
  const v = (c.versions || []).find(x => x.attempt === +(a[1] || c.attempt)) || c;
  Object.assign(q, { status: 'approved', model: v.model, attempt: v.attempt, thumbUrl: a[0] || '',
    originalUrl: c.originalUrl, resultUrl: v.resultUrl, job: v.job || '', versions: c.versions || [] });
} else if (cmd === 'current') {
  // a version with a resultUrl is added to (or replaces the same attempt in) the photo's version list
  const [folder, name, model, attempt, originalUrl = '', resultUrl = '', job = '', note = ''] = a;
  const prev = s.current && s.current.name === name && s.current.folder === folder ? s.current : null;
  const versions = prev && prev.versions ? prev.versions.filter(x => x.attempt !== +attempt) : [];
  if (resultUrl) versions.push({ attempt: +attempt, model, resultUrl, job, note });
  versions.sort((x, y) => x.attempt - y.attempt);
  const last = versions[versions.length - 1];
  s.current = resultUrl || !last
    ? { folder, name, model, attempt: +attempt, originalUrl: originalUrl || (prev && prev.originalUrl) || '', resultUrl, job, versions }
    // still generating: keep showing the latest finished version, mark the new attempt as pending
    : { folder, name, model: last.model, attempt: last.attempt, originalUrl: originalUrl || prev.originalUrl, resultUrl: last.resultUrl, job: last.job, versions, generating: +attempt };
} else if (cmd === 'done') {
  s.current = null;
}
fs.writeFileSync(f, JSON.stringify(s, null, 2));
require('./build.js');
