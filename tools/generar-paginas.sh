#!/usr/bin/env bash
# index.html es la única fuente. Este script genera las copias de cada ruta
# (para GitHub Pages) cambiando solo la ruta y las rutas relativas del manifiesto e iconos.
set -euo pipefail
cd "$(dirname "$0")/.."
gen(){ # ruta carpeta base
  mkdir -p "$2"
  sed -e "2s|.*|<html lang=\"es\" data-route=\"$1\" data-base=\"$3\">|" \
      -e "s|href=\"\./manifest.webmanifest\"|href=\"$3manifest.webmanifest\"|" \
      -e "s|href=\"\./icons/|href=\"$3icons/|g" index.html > "$2/index.html"
}
gen plazos plazos ../
gen plazos-cotizacion plazos/cotizacion ../../
gen plazos-beneficios plazos/beneficios ../../
gen basica basica ../
gen examen examen ../
gen tribunal tribunal ../
# Nueva versión de la caché del service worker cada vez que cambia la app,
# para que todas las páginas guardadas sin conexión se renueven.
hash=$(cat index.html manifest.webmanifest | sha256sum | cut -c1-10)
sed -i "s|^const VERSION = '[^']*';|const VERSION = 'calc-$hash';|" sw.js
