// Injects app/state.json into the review template -> app/review.html
const fs = require('fs');
const path = require('path');
const dir = __dirname;
const state = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
const json = JSON.stringify(state).replace(/</g, '\\u003c');
const tpl = fs.readFileSync(path.join(dir, 'review.template.html'), 'utf8');
fs.writeFileSync(path.join(dir, 'review.html'), tpl.replace('/*STATE*/', json));
console.log('review.html built');
