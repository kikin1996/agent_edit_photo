# AI agent – úpravy realitních fotek

Sada skriptů pro dokončení realitních fotek: retuš drobností, výměna barev u dronových fotek, ohraničení pozemku ve firemní barvě a hromadné zmenšení. Kde nestačí lokální retuš, použije se generativní AI (Higgsfield, Nano Banana 2.1) přes masku na výřezu a výsledek se vloží zpět do původní fotky.

Fotky samotné se do repozitáře **nenahrávají** (viz `.gitignore`).

## Požadavky

- [ffmpeg](https://ffmpeg.org/) (dekódování, filtry, export JPEG)
- Node.js 18+ (pixelové operace nad raw RGB24, bez dalších balíčků)
- Windows PowerShell 5.1 (zmenšení s ponecháním EXIF)

Práce s pixely jde přes surová data:

```bash
ffmpeg -i foto.jpg -f rawvideo -pix_fmt rgb24 foto.raw          # JPEG -> raw
ffmpeg -f rawvideo -pix_fmt rgb24 -s 6000x4000 -i out.raw \
       -qmin 1 -qmax 1 -q:v 1 -pix_fmt yuvj444p out.jpg          # raw -> JPEG (max. kvalita)
```

> Bez `-qmin 1 -qmax 1` ffmpeg kvalitu JPEG omezí a soubor vyjde zhruba třikrát menší.

## Skripty

| Skript | Co dělá |
| --- | --- |
| `scripts/retouch.js` | Lokální retuš bez AI. `cloneFill` = klonování textury s posunem a korekcí jasu podle okraje. `wallFill` = hladké vymalování plochy (zeď) interpolací z okolí, s jemným šumem. Souřadnice polygonů jsou zatím přímo v kódu pro konkrétní fotku. |
| `scripts/polygon-mask.js` | Vytvoří masku (bílá = upravit) z polygonů pro AI inpainting. |
| `scripts/tone-match.js` | Po AI inpaintingu srovná barvy a jas vygenerované části s okolím (rozdíl na okraji masky se interpoluje dovnitř). |
| `scripts/property-outline.js` | Dronová fotka: okolí černobíle, pozemek barevně, hranice ve firemní zelené. Čára se schovává za budovy (garáž, přístřešek) kvůli 3D dojmu. Rohy pozemku a polygony budov jsou v kódu. |
| `scripts/drone-vibrance.sh` | Živější barvy a kontrast pro ploché dronové fotky (`strong` / `soft`). |
| `scripts/resize.ps1` | Zmenší delší stranu na 3400 px (menší fotky nezvětšuje), JPEG kvalita 95, zachová EXIF. Přepisuje soubory na místě. |

## Postup AI inpaintingu (odstranění předmětů, aut)

1. Vyříznout oblast kolem předmětu (např. 2400×1600) – AI pracuje jen s výřezem, zbytek fotky zůstane originál.
2. `polygon-mask.js` → maska s okrajem ~25–30 px kolem předmětu i stínu.
3. Higgsfield `nano_banana_2_1`, `is_inpaint: true`, role `image_references` + `mask`, rozlišení 4k.
4. Výsledek zmenšit zpět na velikost výřezu (`scale=…:flags=lanczos`).
5. `tone-match.js <dir> <W> <H>` – sjednotí tón s okolím.
6. Vložit zpět s rozmazanou maskou:

```bash
ffmpeg -i original.jpg -i ai_fix.png -i mask.png -filter_complex \
  "[2]format=gray,gblur=sigma=6[m];[1]format=rgb24[a];[a][m]alphamerge[p];[0][p]overlay=X:Y:format=auto" \
  -qmin 1 -qmax 1 -q:v 1 -pix_fmt yuvj444p vysledek.jpg
```

Celé přegenerování fotky (např. vyklizení šatny) funguje taky, ale AI může pozměnit detaily (rozmístění tyčí apod.) a vrací nižší rozlišení.

## Barvy MM Reality

- hlavní zelená `#004137` (logo, nejčastější barva v CSS webu)
- akcentní zelená `#54bd06`

## Pravidla

- Originály se nepřepisují – výstupy jdou do složky `AI upraveno` (výjimkou je hromadné zmenšení, kde přepis výslovně chceme).
- Fotky klientů nepatří do repozitáře.
