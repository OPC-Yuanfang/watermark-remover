// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>;
// the platform ships no stylesheet of its own, so the site's look is this
// recipe and the styles its engineer writes. Rules that fetch, execute or
// cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#10141f;--surface:#1a2233;--text:#f2f5f8;--text-quiet:#a9b4c4;--accent:#e84855;--accent-ink:#10141f;--secondary:#9ad1c7;--edge:#33405c;--radius:14px;--radius-inner:10px;--font-display:'Schibsted Grotesk',sans-serif;--font-body:'Public Sans',sans-serif}body{background:var(--background);color:var(--text);font-family:var(--font-body);line-height:1.6}h1,h2,h3{font-family:var(--font-display);letter-spacing:-0.02em}a:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.reveal-edge{background:var(--accent)}@media (prefers-reduced-motion:reduce){*{animation-duration:0.01ms!important;transition-duration:0.01ms!important}}";
