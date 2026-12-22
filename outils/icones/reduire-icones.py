#!/usr/bin/env python3
"""Icônes réduites à celles que le site utilise (21/12/2026, vitesse sur téléphone).

Lit les noms « fa-… » et les codes d'icônes posés directement dans index.html, confidentialite.html, js/ et css/,
puis fabrique dans vendor/icones-getready/ :
  - icones.css : la feuille de Font Awesome Free 6.4.0, avec seulement les règles des icônes utilisées ;
  - icones-pleines.woff2 et icones-contour.woff2 : les polices réduites à ces icônes ;
  - icones.json : la liste (le test tests/icones-reduites.test.mjs la compare au code).

Licence : les polices de Font Awesome Free sont sous SIL OFL 1.1 avec le nom réservé « Font Awesome » ; une police
réduite est une version modifiée, elle s'appelle donc « GetReady Icones » (dans la police et dans la feuille).

À relancer après l'ajout d'une icône (le test échoue sinon). Il faut fonttools et brotli (PyPI, licence MIT),
installés à part, hors du projet :
    python3 -m venv /tmp/outils-police && /tmp/outils-police/bin/pip install fonttools==4.69.1 brotli==1.2.1
    /tmp/outils-police/bin/python outils/icones/reduire-icones.py
"""
import io
import json
import re
import shutil
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont, newTable, woff2

RACINE = Path(__file__).resolve().parents[2]
SOURCE = RACINE / 'vendor/fontawesome-free-6.4.0'
SORTIE = RACINE / 'vendor/icones-getready'
FAMILLE = 'GetReady Icones'
POLICES = {'fa-solid-900.woff2': ('icones-pleines.woff2', 'Solid', 900), 'fa-regular-400.woff2': ('icones-contour.woff2', 'Regular', 400)}


def sources_du_site():
    fichiers = [RACINE / 'index.html', RACINE / 'confidentialite.html']
    fichiers += sorted((RACINE / 'js').rglob('*.js')) + sorted((RACINE / 'css').glob('*.css'))
    return '\n'.join(f.read_text(encoding='utf-8') for f in fichiers)


def regles(css):
    """Découpe une feuille (minifiée) en règles de premier niveau : (en-tête, corps)."""
    sortie, i = [], 0
    while i < len(css):
        debut = css.find('{', i)
        if debut < 0:
            break
        profondeur, j = 1, debut + 1
        while profondeur:
            profondeur += {'{': 1, '}': -1}.get(css[j], 0)
            j += 1
        sortie.append((css[i:debut].strip(), css[debut + 1:j - 1]))
        i = j
    return sortie


def main():
    complet = (SOURCE / 'css/all.min.css').read_text(encoding='utf-8')
    licence = re.match(r'/\*![\s\S]*?\*/', complet).group(0)
    source = sources_du_site()

    # Classe d'icône → code, pour les 2 452 icônes (alias compris).
    codes = {}
    for entete, corps in regles(complet):
        m = re.fullmatch(r'content:"\\([0-9a-f]+)"', corps)
        if m and all(re.fullmatch(r'\.fa-[a-z0-9-]+:before', s) for s in entete.split(',')):
            for s in entete.split(','):
                codes[s[1:-len(':before')]] = m.group(1)
    utilisees = sorted({n for n in re.findall(r'fa-[a-z0-9]+(?:-[a-z0-9]+)*', source) if n in codes})
    directs = {f'{ord(c):x}' for c in source if 0xF000 <= ord(c) <= 0xF8FF}
    directs |= set(re.findall(r'\\(f[0-9a-f]{3})\b', source))
    points = sorted({codes[n] for n in utilisees} | directs)

    # Feuille réduite.
    garde = []
    for entete, corps in regles(complet):
        selecteurs = entete.split(',')
        if re.fullmatch(r'content:"\\[0-9a-f]+"', corps) and all(re.fullmatch(r'\.fa-[a-z0-9-]+:before', s) for s in selecteurs):
            selecteurs = [s for s in selecteurs if s[1:-len(':before')] in utilisees]
            if selecteurs:
                garde.append(f'{",".join(selecteurs)}{{{corps}}}')
            continue
        if entete == '@font-face':
            police = re.search(r'url\(\.\./webfonts/([a-z0-9-]+\.woff2)\)', corps)
            if not police or police.group(1) not in POLICES or 'FontAwesome' in corps:
                continue  # marques, compatibilité v4, ancien nom « FontAwesome » : jamais utilisés
            fichier, _, poids = POLICES[police.group(1)]
            cle = (fichier, poids)
            if cle in {g for g in getattr(main, 'faces', set())}:
                continue  # les familles « 5 Free » et « 6 Free » pointent vers la même police
            main.faces = getattr(main, 'faces', set()) | {cle}
            garde.append(f'@font-face{{font-family:"{FAMILLE}";font-style:normal;font-weight:{poids};font-display:block;src:url(./{fichier}) format("woff2")}}')
            continue
        if 'Brands' in corps or entete.startswith('.fa-brands') or entete.startswith('.fab'):
            if re.search(r'Brands', corps) and not re.search(r'Free', corps):
                continue
        corps = re.sub(r'"Font Awesome [56] Free"', f'"{FAMILLE}"', corps)
        garde.append(f'{entete}{{{corps}}}')
    feuille = licence + '\n/* Réduite par outils/icones/reduire-icones.py : seulement les icônes utilisées par GetReady ; police renommée « ' + FAMILLE + ' » (SIL OFL 1.1, nom réservé « Font Awesome »). */\n' + ''.join(garde) + '\n'
    assert 'Font Awesome 6 Free' not in feuille and 'Font Awesome 5 Free' not in feuille and 'webfonts/' not in feuille

    if SORTIE.exists():
        shutil.rmtree(SORTIE)
    SORTIE.mkdir(parents=True)
    (SORTIE / 'icones.css').write_text(feuille, encoding='utf-8')
    shutil.copy(SOURCE / 'LICENSE.txt', SORTIE / 'LICENSE.txt')

    # Polices réduites et renommées.
    for original, (fichier, style, _) in POLICES.items():
        # Lu en passant par une copie TrueType : la lecture directe du woff2 de Font Awesome échoue avec fonttools.
        brut = io.BytesIO()
        woff2.decompress(io.BytesIO((SOURCE / 'webfonts' / original).read_bytes()), brut)
        brut.seek(0)
        # Cadres des icônes gardés tels quels : recalculés, ils décalaient 19 icônes d'un quart de pixel dans Chrome.
        police = TTFont(brut, recalcBBoxes=False)
        # La table « loca » de la police contour a une entrée de bourrage en trop (alignement) : on la retire.
        loca = police.reader['loca']
        taille = (police['maxp'].numGlyphs + 1) * (4 if police['head'].indexToLocFormat else 2)
        if len(loca) > taille:
            propre = newTable('loca')
            propre.decompile(loca[:taille], police)
            police['loca'] = propre
        options = subset.Options()
        options.flavor = 'woff2'
        options.layout_features = []
        options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 16, 17]
        options.notdef_outline = True
        reducteur = subset.Subsetter(options)
        reducteur.populate(unicodes=[int(p, 16) for p in points])
        reducteur.subset(police)
        noms = police['name']
        for enregistrement in list(noms.names):
            if enregistrement.nameID in (1, 16):
                noms.setName(FAMILLE, enregistrement.nameID, enregistrement.platformID, enregistrement.platEncID, enregistrement.langID)
            elif enregistrement.nameID in (3, 4):
                noms.setName(f'{FAMILLE} {style}', enregistrement.nameID, enregistrement.platformID, enregistrement.platEncID, enregistrement.langID)
            elif enregistrement.nameID == 6:
                noms.setName(f'GetReadyIcones-{style}', 6, enregistrement.platformID, enregistrement.platEncID, enregistrement.langID)
        restant = ' '.join(str(r) for r in noms.names if r.nameID in (1, 3, 4, 6, 16))
        assert 'Font Awesome' not in restant and 'FontAwesome' not in restant, restant
        police.flavor = 'woff2'
        police.save(SORTIE / fichier)

    (SORTIE / 'icones.json').write_text(json.dumps({'source': 'Font Awesome Free 6.4.0', 'famille': FAMILLE, 'icones': utilisees, 'codesDirects': sorted(directs), 'points': points}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    tailles = {f.name: f.stat().st_size for f in sorted(SORTIE.iterdir())}
    print(f'{len(utilisees)} icônes, {len(points)} codes ; {tailles}')


if __name__ == '__main__':
    main()
