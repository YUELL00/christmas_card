#!/bin/sh
# dev.html (the source page) → index.html, with all scripts and styles in one file each under build/<version>/.
# One file loads much faster on a phone, runs on older ones, and because its address changes with every
# version a phone can never mix old and new files. Run it after every change: sh build.sh
set -e
cd "$(dirname "$0")"
T=$(mktemp -d)
npx --yes esbuild@0.28.2 js/app/main.js --bundle --minify --format=iife --target=safari14.1,chrome87 --charset=utf8 --define:import.meta.url=__BUILD__ --outfile="$T/app.js" --log-level=warning
npx --yes esbuild@0.28.2 js/skins/relief-worker.js --bundle --minify --format=iife --target=safari14.1,chrome87 --outfile="$T/relief-worker.js" --log-level=warning
grep -o 'href="css/[^"]*"' dev.html | sed 's/href="\(.*\)"/\1/' | xargs cat | sed 's#\.\./assets/#../../assets/#g' > "$T/all.css"
npx --yes esbuild@0.28.2 "$T/all.css" --minify --target=safari14.1,chrome87 --charset=utf8 --outfile="$T/app.css" --log-level=warning
rm "$T/all.css"
V=$(cat "$T"/* | md5sum | cut -c1-8)
rm -rf build; mkdir -p "build/$V"; mv "$T"/* "build/$V/"
python3 - "$V" <<'P'
import re, sys
v = sys.argv[1]; s = open('dev.html', encoding='utf-8').read()
s = re.sub(r'(  <link rel="stylesheet" href="css/[^\n]*\n)+', f'  <link rel="stylesheet" href="build/{v}/app.css" />\n', s, count=1)
s = s.replace('<script type="module" src="js/app/main.js"></script>', f'<script>var __BUILD__ = new URL("build/{v}/app.js", document.baseURI).href;</script>\n  <script src="build/{v}/app.js" defer></script>')
open('index.html', 'w', encoding='utf-8').write(s)
P
echo "build/$V"
