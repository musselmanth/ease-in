#!/bin/sh
# Rebuilds the PNG icons from the SVGs. Needs rsvg-convert (brew install librsvg).
set -e
out=public/icons
rsvg-convert -w 192 $out/icon.svg -o $out/icon-192.png
rsvg-convert -w 512 $out/icon.svg -o $out/icon-512.png
rsvg-convert -w 512 scripts/icon-square.svg -o $out/icon-maskable-512.png
rsvg-convert -w 180 scripts/icon-square.svg -o $out/apple-touch-icon.png
rsvg-convert -w 96 scripts/badge.svg -o $out/badge.png
