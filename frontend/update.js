const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
  fs.readdirSync(dir).forEach(f => {
    let dirPath = path.join(dir, f);
    let isDirectory = fs.statSync(dirPath).isDirectory();
    isDirectory ? walkDir(dirPath, callback) : callback(path.join(dir, f));
  });
}

walkDir('./src', function(filePath) {
  if (filePath.endsWith('.tsx') || filePath.endsWith('.ts') || filePath.endsWith('.css')) {
    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;
    // Replace hex
    content = content.replace(/FA243C/g, 'FF2D55');
    content = content.replace(/fa243c/g, 'ff2d55');
    // Replace rgb commas
    content = content.replace(/250,36,60/g, '255,45,85');
    content = content.replace(/250, 36, 60/g, '255, 45, 85');
    // Replace space
    content = content.replace(/250 36 60/g, '255 45 85');
    
    // Replace fonts
    content = content.replace(/Space Grotesk/g, 'Plus Jakarta Sans');
    content = content.replace(/Space\+Grotesk:wght@400;500;600;700;800&family=/g, '');

    if (content !== original) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log('Updated', filePath);
    }
  }
});

let twConfig = fs.readFileSync('tailwind.config.ts', 'utf8');
let origTw = twConfig;
twConfig = twConfig.replace(/FA243C/gi, 'FF2D55');
twConfig = twConfig.replace(/Space Grotesk/g, 'Plus Jakarta Sans');
if (twConfig !== origTw) {
    fs.writeFileSync('tailwind.config.ts', twConfig, 'utf8');
    console.log('Updated tailwind.config.ts');
}
