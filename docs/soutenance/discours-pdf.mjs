/**
 * Le discours de soutenance : un document à lire, une demi-page par diapositive.
 *
 * DEUX SORTIES POUR UN SEUL TEXTE. Le fichier `.tex` est la source demandée,
 * à compiler sur Overleaf comme le rapport. Le `.pdf` est écrit directement,
 * pour qu'il soit lisible sans attendre une compilation — ce qui n'a pas de
 * sens la veille d'une soutenance.
 *
 * Le moteur d'écriture est dans pdf.mjs, partagé avec le document des
 * questions du jury.
 */
import fs from 'node:fs';
import { Flux, construirePdf, couper, PAGE_L, PAGE_H, MARGE, COLONNE, NAVY, ROUGE, GRIS, FILET } from './pdf.mjs';


export function ecrireDiscours({ discours, minutes, pdf, tex }) {
  //  ------------------------------------------------------------- le PDF ---
  const pages = [];
  let flux = null;
  let bloc = 0;

  const HAUT = PAGE_H - MARGE;
  const HAUTEUR_BLOC = (PAGE_H - 2 * MARGE - 34) / 2;

  const nouvellePage = () => {
    flux = new Flux();
    flux.couleur(...NAVY).texte(MARGE, HAUT + 6, 'Discours de soutenance', { police: 'F2', corps: 10 });
    flux.couleur(...GRIS).texte(
      MARGE, HAUT - 8,
      `ecoles360.com  ·  ${Math.floor(minutes)} min ${String(Math.round((minutes % 1) * 60)).padStart(2, '0')} s  ·  ${discours.length} diapositives`,
      { corps: 8.5 },
    );
    flux.trait(MARGE, HAUT - 16, COLONNE, 0.8, ...FILET);
    pages.push(flux);
    bloc = 0;
  };

  nouvellePage();

  for (const entree of discours) {
    if (bloc === 2) nouvellePage();

    const sommet = HAUT - 34 - bloc * HAUTEUR_BLOC;
    let y = sommet;

    flux.trait(MARGE, y + 8, 26, 2.4, ...ROUGE);
    flux.couleur(...ROUGE).texte(
      MARGE + 34, y + 4,
      `DIAPOSITIVE ${String(entree.numero).padStart(2, '0')}${entree.section ? `  ·  ${entree.section.toUpperCase()}` : ''}`,
      { police: 'F2', corps: 8 },
    );

    y -= 18;
    for (const ligne of couper(entree.titre, COLONNE, 13.5, true)) {
      flux.couleur(...NAVY).texte(MARGE, y, ligne, { police: 'F2', corps: 13.5 });
      y -= 17;
    }

    const motsBloc = entree.texte.split(/\s+/).length;
    y -= 2;
    flux.couleur(...GRIS).texte(
      MARGE, y, `environ ${Math.round((motsBloc / 160) * 60)} secondes  ·  ${motsBloc} mots`,
      { police: 'F3', corps: 8.5 },
    );

    y -= 18;
    flux.couleur(0.1, 0.1, 0.1);
    for (const ligne of couper(entree.texte, COLONNE, 10.5)) {
      flux.texte(MARGE, y, ligne, { corps: 10.5 });
      y -= 15;
    }

    if (entree.aparte) {
      y -= 8;
      flux.trait(MARGE, y + 10, 3, -(15 * couper(entree.aparte, COLONNE - 16, 9.5).length) - 2, ...ROUGE);
      flux.couleur(...GRIS);
      for (const ligne of couper(entree.aparte, COLONNE - 16, 9.5)) {
        flux.texte(MARGE + 12, y, ligne, { police: 'F3', corps: 9.5 });
        y -= 13;
      }
    }

    bloc += 1;
  }

  pages.forEach((page, i) => {
    page.couleur(...GRIS).texte(PAGE_L - MARGE - 40, MARGE - 22, `${i + 1} / ${pages.length}`, { corps: 8.5 });
  });

  fs.writeFileSync(pdf, construirePdf(pages, 'Discours de soutenance · ecoles360.com'));

  //  ---------------------------------------------------------- la source ---
  const echapperTex = (texte) =>
    texte
      .replace(/\\/g, '\\textbackslash{}')
      .replace(/([&%$#_{}])/g, '\\$1')
      .replace(/~/g, '\\textasciitilde{}')
      .replace(/\^/g, '\\textasciicircum{}');

  const blocs = discours.map((entree) => {
    const mots = entree.texte.split(/\s+/).length;
    return (
      '\\begin{minipage}[t][0.46\\textheight][t]{\\linewidth}\n' +
      `\\noindent{\\color{rouge}\\bfseries\\small DIAPOSITIVE ${String(entree.numero).padStart(2, '0')}` +
      `${entree.section ? ` \\;·\\; ${echapperTex(entree.section.toUpperCase())}` : ''}}\\par\\vspace{4pt}\n` +
      `{\\color{navy}\\bfseries\\large ${echapperTex(entree.titre)}}\\par\\vspace{3pt}\n` +
      `{\\color{gris}\\itshape\\footnotesize environ ${Math.round((mots / 160) * 60)} secondes \\;·\\; ${mots} mots}` +
      '\\par\\vspace{8pt}\n' +
      `${echapperTex(entree.texte)}\n` +
      (entree.aparte
        ? `\\par\\vspace{8pt}{\\color{gris}\\itshape\\footnotesize ${echapperTex(entree.aparte)}}\n`
        : '') +
      '\\end{minipage}'
    );
  });

  const paires = [];
  for (let i = 0; i < blocs.length; i += 2) paires.push(blocs.slice(i, i + 2).join('\n\n\\vfill\n\n'));

  const source = `%==============================================================================
%  Discours de soutenance — une demi-page par diapositive
%
%  Compilation : pdflatex discours.tex
%  Produit par docs/soutenance/diapositives.mjs : ne pas corriger ici, mais
%  dans le discours de la diapositive, pour que les notes du .pptx et ce
%  document ne divergent jamais.
%==============================================================================

\\documentclass[11pt,a4paper]{article}

\\usepackage[T1]{fontenc}
\\usepackage[utf8]{inputenc}
\\usepackage[french]{babel}
\\usepackage[a4paper,margin=2cm,top=2.2cm,bottom=2cm]{geometry}
\\usepackage{xcolor}
\\usepackage{fancyhdr}
\\usepackage{setspace}

\\definecolor{navy}{HTML}{1D3557}
\\definecolor{rouge}{HTML}{E63946}
\\definecolor{gris}{HTML}{5A6472}

\\pagestyle{fancy}
\\fancyhf{}
\\fancyhead[L]{\\color{navy}\\bfseries\\small Discours de soutenance}
\\fancyhead[R]{\\color{gris}\\small ecoles360.com \\;·\\; ${Math.floor(minutes)}~min ${String(Math.round((minutes % 1) * 60)).padStart(2, '0')}~s}
\\fancyfoot[C]{\\color{gris}\\small\\thepage}
\\renewcommand{\\headrulewidth}{0.4pt}

\\setlength{\\parindent}{0pt}
\\onehalfspacing

\\begin{document}

${paires.join('\n\n\\clearpage\n\n')}

\\end{document}
`;

  fs.writeFileSync(tex, source, 'utf8');

  return { pages: pages.length, blocs: discours.length };
}
