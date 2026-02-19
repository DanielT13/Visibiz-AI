const fs = require('fs');
const path = 'app/(dashboard)/dashboard/campaigns/page.tsx';
let content = fs.readFileSync(path, 'utf8');

// Fix the STATUS_CONFIG icons
content = content.replace(
  /scheduled: \{ label: 'Programmée', color: 'bg-blue-100 text-blue-700', icon: '[^']+' \}/,
  "scheduled: { label: 'Programmée', color: 'bg-blue-100 text-blue-700', icon: '⏰' }"
);

content = content.replace(
  /failed: \{ label: 'Échouée', color: 'bg-red-100 text-red-700', icon: '[^']+' \}/,
  "failed: { label: 'Échouée', color: 'bg-red-100 text-red-700', icon: '❌' }"
);

fs.writeFileSync(path, content, 'utf8');
console.log('Fixed icons in campaigns page');
