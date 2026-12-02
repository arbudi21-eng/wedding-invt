const fs=require('fs');
const s=fs.readFileSync('designs/29-open-invitation.html','utf8');
const i=s.indexOf('const tr=');
const chunk=s.slice(i,i+520);
const j=chunk.indexOf('split(');
console.log('chunk:',JSON.stringify(chunk));
console.log('split segment:',JSON.stringify(chunk.slice(j,j+24)));
console.log('codes:',[...chunk.slice(j,j+24)].map(c=>c.charCodeAt(0)).join(','));
