/* Despiece técnico interactivo (v1 · 2026-11-25) · port del módulo del mockup INGPRO.
 * Lo carga compras.js cuando el producto trae "despiece" en el campo tablas (Strapi):
 *   "despiece": { "src": "/data/despiece-doosan-p126ti.json", "motor": "Doosan P126TI",
 *                 "manual": "Manual P126TI", "titulo": {es,en}, "lead": {es,en},
 *                 "fuente": {es,en}, "fuente_nota": {es,en}, "referencia": true }
 * Datos (src): { figures:[{fig,title,pdf_page,table_page,uid,image}], parts:[{fig,figure_title,find_no,level,
 *   part_no,part_name,row_id,figure_uid,system,table_page}], systems:[...], stats:{...} }
 */
(function () {
  var TPL = "<section class=\"ingpro-exploded ingpro-exploded--real ingpro-exploded--professional ingpro-exploded--lightglass\" id=\"ingproExplodedModule\">\n  \n  <div class=\"ip-pro-shell\">\n    <div class=\"ip-pro-hero\">\n      <div>\n        <div class=\"ip-pro-eyebrow\"><span class=\"ip-pro-pill\" style=\"background:#ff6a00;color:#fff;border-color:#ff6a00\">Vista de referencia</span><span class=\"ip-pro-pill\">Exploded view real</span><span class=\"ip-pro-pill\">RFQ ready</span></div>\n        <h3>{{TITULO}} <span>{{TITULO2}}</span></h3>\n        <p class=\"ip-pro-lead\">{{LEAD}} <a href=\"#\" data-adv style=\"font-weight:800\">{{ASESOR}}</a>.</p>\n        <div class=\"ip-pro-actions\"><a class=\"ip-pro-btn primary\" href=\"#\" data-rfq-jump>{{BTN_RFQ}}</a><a class=\"ip-pro-btn\" href=\"#\" data-table-jump>{{BTN_TABLA}}</a></div>\n      </div>\n      <div class=\"ip-pro-source\"><small>Fuente</small><strong>{{FUENTE}}</strong><p>{{FUENTE_NOTA}}</p></div>\n    </div>\n\n    <div class=\"ip-pro-kpis\" aria-label=\"Resumen de repuestos extraídos\">\n      <div class=\"ip-pro-kpi\"><span>Figuras</span><strong>{{N_FIG}}</strong><em>vistas explotadas</em></div>\n      <div class=\"ip-pro-kpi\"><span>Repuestos</span><strong>{{N_PARTS}}</strong><em>filas indexadas</em></div>\n      <div class=\"ip-pro-kpi\"><span>Part Numbers</span><strong>{{N_PN}}</strong><em>códigos únicos</em></div>\n      <div class=\"ip-pro-kpi\"><span>Sistemas</span><strong>{{N_SYS}}</strong><em>familias mecánicas</em></div>\n      <div class=\"ip-pro-kpi\"><span>Trazabilidad</span><strong>PDF</strong><em>página y figura</em></div>\n    </div>\n\n    <div class=\"ip-pro-command\" role=\"search\">\n      <div class=\"ip-pro-field\"><label>Búsqueda inteligente</label><input id=\"ipSearch\" type=\"search\" placeholder=\"Buscar por parte, código, figura, sistema...\"></div>\n      <div class=\"ip-pro-field\"><label>Sistema</label><select id=\"ipSystem\"><option value=\"all\">Todos los sistemas</option></select></div>\n      <div class=\"ip-pro-field\"><label>Figura</label><select id=\"ipFigure\"></select></div>\n      <div class=\"ip-pro-field\"><label>Orden</label><select id=\"ipSort\"><option value=\"figure\">Por figura</option><option value=\"part\">Por número de parte</option><option value=\"name\">Por nombre</option></select></div>\n    </div>\n    <div class=\"ip-pro-system-strip\" id=\"ipSystemStrip\" aria-label=\"Navegación por sistemas\"></div>\n\n    <div class=\"ip-pro-board\">\n      <aside class=\"ip-pro-panel\">\n        <div class=\"ip-pro-panel-head\"><h4>Índice visual</h4><span id=\"ipResultSummary\">0 figuras</span></div>\n        <div class=\"ip-pro-figures\" id=\"ipFigureMap\"></div>\n      </aside>\n      <section class=\"ip-pro-panel ip-pro-viewer-shell\">\n        <div class=\"ip-pro-panel-head\"><h4 id=\"ipImageTitle\">Vista explotada</h4><span id=\"ipImageMeta\">Manual OEM</span></div>\n        <div class=\"ip-pro-viewer\">\n          <div class=\"ip-pro-viewer-badge\" id=\"ipImageBadge\">FIG</div>\n          <div class=\"ip-pro-toolbar\">\n            <button class=\"ip-pro-tool\" id=\"ipPrevFigure\" type=\"button\">‹</button>\n            <button class=\"ip-pro-tool\" id=\"ipZoomOut\" type=\"button\">−</button>\n            <button class=\"ip-pro-tool\" id=\"ipZoomReset\" type=\"button\">100%</button>\n            <button class=\"ip-pro-tool\" id=\"ipZoomIn\" type=\"button\">+</button>\n            <button class=\"ip-pro-tool\" id=\"ipNextFigure\" type=\"button\">›</button>\n          </div>\n          <img id=\"ipExplodedImage\" src=\"\" alt=\"\">\n        </div>\n        <div class=\"ip-pro-path\" id=\"ipPartPath\">Manual > Sistema > Figura > Repuesto</div>\n      </section>\n      <aside class=\"ip-pro-panel\">\n        <div class=\"ip-pro-panel-head\"><h4>Repuesto seleccionado</h4><span id=\"ipCount\">0 items</span></div>\n        <div class=\"ip-pro-detail-body\">\n          <div class=\"ip-pro-selected\" id=\"ipDetail\"></div>\n          <div class=\"ip-pro-rfq\">\n            <input type=\"number\" min=\"1\" value=\"1\" aria-label=\"Cantidad para cotizar\">\n            <button type=\"button\" id=\"ipRfq\">Agregar a RFQ técnica</button>\n          </div>\n          <div class=\"ip-pro-mini-list\" id=\"ipItems\"></div>\n        </div>\n      </aside>\n    </div>\n\n    <div class=\"ip-pro-panel ip-pro-table-panel\" id=\"ipPartsTable\">\n      <div class=\"ip-pro-table-tools\"><div><strong>Tabla maestra de repuestos</strong><br><span id=\"ipTableCount\">0 repuestos visibles</span></div><div style=\"color:#66758f;font-size:12px;font-weight:700;\">Datos listos para inventario y cotización</div></div>\n      <div class=\"ip-pro-table-wrap\">\n        <table class=\"ip-pro-table\">\n          <thead><tr><th>Figura</th><th>Sistema</th><th>Find</th><th>Nivel</th><th>Part Number</th><th>Descripción</th><th>Fuente</th></tr></thead>\n          <tbody id=\"ipIndexRows\"></tbody>\n        </table>\n      </div>\n    </div>\n  </div>\n</section>";

  function txt(v, en) {
    if (v == null) return "";
    if (typeof v === "object") return String((en ? v.en : v.es) || v.es || v.en || "");
    return String(v);
  }

  /* Acepta datos completos o simples: parts [{fig, figure_title, image, find_no, part_no, part_name, system, level}]
     (mismo formato que "repuestos" en Strapi). Arma figuras, sistemas y totales si faltan. */
  function normalize(raw, EN) {
    raw = raw || {};
    if (EN) {
      raw = Object.assign({}, raw, {
        figures: (raw.figures || raw.figuras || []).map(function (f) { return f && f.title_en ? Object.assign({}, f, { title: f.title_en, system: f.system_en || f.system }) : f; }),
        parts: (raw.parts || raw.repuestos || []).map(function (q) { return q && q.part_name_en ? Object.assign({}, q, { part_name: q.part_name_en, system: q.system_en || q.system, figure_title: q.figure_title_en || q.figure_title }) : q; }),
        systems: raw.systems_en || raw.systems
      });
    }
    var parts = (raw.parts || raw.repuestos || []).filter(Boolean).map(function (p, i) { return Object.assign({}, p); });
    var figs = (raw.figures || raw.figuras || []).map(function (f) { return Object.assign({}, f); });
    var byFig = {};
    figs.forEach(function (f) { f.fig = String(f.fig == null ? "" : f.fig); f.title = f.title || f.titulo || ""; f.uid = f.uid || ("F-" + f.fig); byFig[f.fig] = f; });
    parts.forEach(function (p, i) {
      p.fig = String(p.fig == null ? (p.figure || "") : p.fig);
      p.part_no = p.part_no || p.partNo || p.codigo || "";
      p.part_name = p.part_name || p.partName || p.nombre || "";
      p.figure_title = p.figure_title || p.figureTitle || "";
      if (p.find_no == null && p.findNo != null) p.find_no = p.findNo;
      if (p.row_id == null && p.id != null) p.row_id = String(p.id);
      if (!byFig[p.fig]) { var nf = { fig: p.fig, title: p.figure_title || "", image: p.image || "", uid: "F-" + p.fig }; byFig[p.fig] = nf; figs.push(nf); }
      var f = byFig[p.fig];
      if (!f.image && p.image) f.image = p.image;
      if (!f.title && p.figure_title) f.title = p.figure_title;
      p.figure_uid = p.figure_uid || f.uid;
      p.figure_title = p.figure_title || f.title;
      p.system = p.system || p.sistema || f.title || "General";
      p.row_id = p.row_id || ("PT-" + String(i + 1).padStart(4, "0"));
      p.level = p.level == null ? "" : p.level;
      p.find_no = p.find_no == null ? "" : String(p.find_no);
    });
    var systems = raw.systems || Array.from(new Set(parts.map(function (p) { return p.system; }))).sort();
    var stats = raw.stats || { figures: figs.length, parts: parts.length,
      part_numbers: new Set(parts.map(function (p) { return p.part_no; }).filter(Boolean)).size, systems: systems.length, source_pages: figs.length };
    var PHI = function (t) { return "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480"><rect width="640" height="480" fill="#f4f7fc"/><rect x="20" y="20" width="600" height="440" rx="18" fill="none" stroke="#c9d6ea" stroke-dasharray="8 8"/><text x="320" y="225" text-anchor="middle" font-family="Segoe UI,Arial" font-size="22" font-weight="700" fill="#073b7a">' + String(t || "").replace(/[<&]/g, "") + '</text><text x="320" y="262" text-anchor="middle" font-family="Segoe UI,Arial" font-size="16" fill="#64748b">Sin ilustración · vea la lista de partes</text></svg>'); };
    figs.forEach(function (f) { if (!f.image) f.image = PHI(f.title); });
    return { figures: figs, parts: parts, systems: systems, stats: stats, tipo: raw.tipo || "", model: raw.model || "", esn: raw.esn || "", cpl: raw.cpl || "", grupo: raw.grupo || "", overview: raw.overview || "" };
  }

  function mount(container, DATA, cfg) {
    cfg = cfg || {};
    DATA = normalize(DATA, !!cfg.en);
    var EN = !!cfg.en;
    var MOTOR = cfg.motor || "";
    var CUM = DATA.tipo === "cummins";
    if (CUM) { MOTOR = MOTOR || ("Cummins " + DATA.model); cfg = Object.assign({}, cfg, { referencia: false }); }
    var MANUAL = cfg.manual || (CUM ? "Catálogo Cummins " + DATA.model : MOTOR ? "Manual " + MOTOR : (EN ? "Parts list" : "Lista de repuestos"));
    var LBL = CUM ? { fig: EN ? "Option " : "Opción ", src: "Cummins", srcp: "Cummins", lvl: EN ? "Qty" : "Cantidad", fnd: "Ref.", figw: EN ? "Option" : "Opción" }
                  : { fig: "Fig ", src: EN ? "PDF manual" : "Manual PDF", srcp: "PDF p.", lvl: EN ? "Level" : "Nivel", fnd: "Find No.", figw: EN ? "Figure" : "Figura" };
    cfg.__lbl = LBL; cfg.__cum = CUM;
    var esc0 = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); };
    var pn = new Set(DATA.parts.map(function (p) { return p.part_no; }).filter(Boolean)).size;
    var map = {
      "{{TITULO}}": esc0(txt(cfg.titulo, EN) || (EN ? "Engine technical breakdown" : "Despiece técnico de motor")),
      "{{TITULO2}}": esc0(txt(cfg.titulo2, EN) || (cfg.referencia ? (EN ? "· reference view" : "· vista de referencia") : "")),
      "{{LEAD}}": esc0(txt(cfg.lead, EN) || (cfg.referencia
        ? (EN ? "Use this breakdown to identify the part and its system. The part numbers belong to the reference engine; for your exact engine send us the serial number or" : "Use este despiece para identificar la pieza y su sistema. Los números de parte son del motor de referencia; para su motor exacto envíenos el número de serie o")
        : (EN ? "Find the part by figure or system and add it to your quote. If you are unsure," : "Ubique la pieza por figura o sistema y agréguela a su cotización. Si tiene dudas,"))),
      "{{ASESOR}}": EN ? "talk to an advisor" : "hable con un asesor",
      "{{FUENTE}}": esc0(txt(cfg.fuente, EN) || (MOTOR ? "Parts Manual · " + MOTOR : (cfg.manual || (EN ? "Spare parts list" : "Lista de repuestos")))),
      "{{FUENTE_NOTA}}": esc0(txt(cfg.fuente_nota, EN) || (EN ? "Figures and part numbers taken from the OEM parts manual." : "Figuras y números de parte tomados del manual de partes del fabricante.")),
      "{{BTN_RFQ}}": EN ? "Request a spare part" : "Solicitar repuesto",
      "{{BTN_TABLA}}": EN ? "View master table" : "Ver tabla maestra",
      "{{N_FIG}}": String(DATA.figures.length),
      "{{N_PARTS}}": String(DATA.parts.length),
      "{{N_PN}}": String(pn),
      "{{N_SYS}}": String(DATA.systems.length)
    };
    var html = TPL;
    Object.keys(map).forEach(function (k) { html = html.split(k).join(map[k]); });
    if (!DATA.figures.some(function (f) { return f.pdf_page; })) html = html.replace("<strong>PDF</strong><em>página y figura</em>", "<strong>Fig.</strong><em>" + (EN ? "figure and system" : "figura y sistema") + "</em>");
    if (!cfg.referencia) html = html.replace(/<span class="ip-pro-pill"[^>]*>Vista de referencia<\/span>/, "");
    if (CUM) {
      var st = DATA.stats, e0 = esc0;
      var esnTxt = "ESN " + DATA.esn + (DATA.cpl ? " · CPL " + DATA.cpl : "");
      html = html.replace(/<div class="ip-pro-eyebrow">[\s\S]*?<\/div>/, '<div class="ip-pro-eyebrow"><span class="ip-pro-pill" style="background:#0757c9;color:#fff;border-color:#0757c9">' + (EN ? "Cummins parts catalog" : "Catálogo Cummins") + '</span><span class="ip-pro-pill">' + e0(esnTxt) + '</span><span class="ip-pro-pill">RFQ ready</span></div>');
      html = html.replace(/<h3>[\s\S]*?<\/h3>/, "<h3>" + (EN ? "Engine breakdown" : "Despiece de motor") + " <span>· Cummins " + e0(DATA.model) + "</span></h3>");
      var leadC = txt(cfg.lead, EN) || (EN
        ? "Cummins parts catalog for the " + DATA.model + " engine, looked up with ESN " + DATA.esn + (DATA.cpl ? " (CPL " + DATA.cpl + ")" : "") + (DATA.grupo ? " of an INGPRO " + DATA.grupo + " set" : "") + ". Browse by system and option, find the part number and add it to your request. Numbers apply to engines with the same option list; confirm with your engine ESN or"
        : "Catálogo de partes Cummins del motor " + DATA.model + ", consultado con el ESN " + DATA.esn + (DATA.cpl ? " (CPL " + DATA.cpl + ")" : "") + (DATA.grupo ? " de un grupo INGPRO " + DATA.grupo : "") + ". Navegue por sistema y opción, localice el número de parte y agréguelo a su solicitud. Los números aplican a motores con la misma lista de opciones; confirme con el ESN de su motor o");
      html = html.replace(/<p class="ip-pro-lead">[\s\S]*?<a /, '<p class="ip-pro-lead">' + e0(leadC) + " <a ");
      html = html.replace(/<div class="ip-pro-source">[\s\S]*?<\/div>/, '<div class="ip-pro-source"><small>' + (EN ? "Source" : "Fuente") + "</small><strong>" + (EN ? "Cummins parts catalog · " : "Catálogo de partes Cummins · ") + e0(esnTxt) + "</strong><p>" + (EN
        ? "Exploded views and parts lists by option from the official Cummins catalog (parts.cummins.com), engine " + e0(DATA.model) + ". INGPRO confirms availability and supersessions when quoting."
        : "Vistas explotadas y listas de partes por opción del catálogo oficial de Cummins (parts.cummins.com), motor " + e0(DATA.model) + ". INGPRO confirma disponibilidad y sustituciones al cotizar.") + "</p></div>");
      var K = function (a, b, c) { return '<div class="ip-pro-kpi"><span>' + a + "</span><strong>" + b + "</strong><em>" + c + "</em></div>"; };
      html = html.replace(/(<div class="ip-pro-kpis"[^>]*>)[\s\S]*?(\n    <\/div>)/, "$1" + (EN
        ? K("Options", st.figures, "catalog groups") + K("Parts", st.parts, "indexed lines") + K("Part Numbers", st.part_numbers, "unique codes") + K("Systems", st.systems, "engine families") + K("Illustrations", st.img != null ? st.img : DATA.figures.length, "exploded views")
        : K("Opciones", st.figures, "grupos del catálogo") + K("Repuestos", st.parts, "líneas indexadas") + K("Part Numbers", st.part_numbers, "códigos únicos") + K("Sistemas", st.systems, "familias del motor") + K("Ilustraciones", st.img != null ? st.img : DATA.figures.length, "vistas explotadas")) + "$2");
      html = html.replace(/<thead><tr>[\s\S]*?<\/tr><\/thead>/, "<thead><tr>" + (EN ? ["Option", "System", "Ref.", "Qty", "Part Number", "Description", "Source"] : ["Opción", "Sistema", "Ref.", "Cant.", "Part Number", "Descripción", "Fuente"]).map(function (t) { return "<th>" + t + "</th>"; }).join("") + "</tr></thead>");
    }
    container.innerHTML = html;
    var root = container.querySelector("#ingproExplodedModule");
    var jump = function (sel) { var el = root.querySelector(sel); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); };
    root.querySelectorAll("[data-table-jump]").forEach(function (a) { a.addEventListener("click", function (e) { e.preventDefault(); jump("#ipPartsTable"); }); });
    root.querySelectorAll("[data-rfq-jump]").forEach(function (a) { a.addEventListener("click", function (e) { e.preventDefault(); jump(".ip-pro-board"); }); });
    root.querySelectorAll("[data-adv]").forEach(function (a) { a.addEventListener("click", function (e) { e.preventDefault(); var c = document.querySelector(".contact-section"); if (c) c.scrollIntoView({ behavior: "smooth" }); }); });
    run(root, DATA, cfg, MOTOR, MANUAL);
    if (EN) englishUi(root);
    return root;
  }

  function run(root, DATA, cfg, MOTOR, MANUAL) {
  const figures=DATA.figures;
  const parts=DATA.parts;
  const systems=DATA.systems;
  const stats=DATA.stats;
  const els={
    search:root.querySelector('#ipSearch'), system:root.querySelector('#ipSystem'), figure:root.querySelector('#ipFigure'), sort:root.querySelector('#ipSort'),
    strip:root.querySelector('#ipSystemStrip'), map:root.querySelector('#ipFigureMap'), img:root.querySelector('#ipExplodedImage'), badge:root.querySelector('#ipImageBadge'),
    imageTitle:root.querySelector('#ipImageTitle'), imageMeta:root.querySelector('#ipImageMeta'), path:root.querySelector('#ipPartPath'), count:root.querySelector('#ipCount'),
    items:root.querySelector('#ipItems'), detail:root.querySelector('#ipDetail'), rows:root.querySelector('#ipIndexRows'), tableCount:root.querySelector('#ipTableCount'), summary:root.querySelector('#ipResultSummary'),
    prev:root.querySelector('#ipPrevFigure'), next:root.querySelector('#ipNextFigure'), zoomIn:root.querySelector('#ipZoomIn'), zoomOut:root.querySelector('#ipZoomOut'), zoomReset:root.querySelector('#ipZoomReset')
  };
  const L=cfg.__lbl||{fig:'Fig ',src:'Manual PDF',srcp:'PDF p.',lvl:'Nivel',fnd:'Find No.',figw:'Figura'};
  const overviewImage=DATA.overview||figures[0].image;
  let state={ system:'all', figure:'all', q:'', sort:'figure', selectedPart:null, zoom:1 };
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm=v=>String(v??'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  const byUid=uid=>figures.find(f=>f.uid===uid)||figures[0];
  function init(){
    systems.forEach(s=>els.system.insertAdjacentHTML('beforeend',`<option value="${esc(s)}">${esc(s)}</option>`));
    els.figure.insertAdjacentHTML('beforeend','<option value="all">Vista general / todas las figuras</option>');
    figures.forEach(f=>els.figure.insertAdjacentHTML('beforeend',`<option value="${esc(f.uid)}">${L.fig}${esc(f.fig)} - ${esc(f.title)}</option>`));
    render();
  }
  function filteredFigures(){
    return figures.filter(f=>{
      const related=parts.filter(p=>p.figure_uid===f.uid);
      if(state.system!=='all' && !related.some(p=>p.system===state.system)) return false;
      if(!state.q) return true;
      const hay=[f.fig,f.title,f.system,related.map(p=>[p.part_no,p.part_name,p.find_no,p.system].join(' ')).join(' ')].join(' ');
      return norm(hay).includes(norm(state.q));
    });
  }
  function filteredParts(){
    let list=parts.filter(p=>{
      if(state.system!=='all' && p.system!==state.system) return false;
      if(state.figure && state.figure!=='all' && p.figure_uid!==state.figure) return false;
      if(!state.q) return true;
      return norm([p.fig,p.figure_title,p.find_no,p.level,p.part_no,p.part_name,p.system].join(' ')).includes(norm(state.q));
    });
    if(state.sort==='part') list.sort((a,b)=>String(a.part_no).localeCompare(String(b.part_no)));
    if(state.sort==='name') list.sort((a,b)=>String(a.part_name).localeCompare(String(b.part_name)));
    if(state.sort==='figure') list.sort((a,b)=>String(a.fig).localeCompare(String(b.fig)) || String(a.find_no).localeCompare(String(b.find_no),undefined,{numeric:true}));
    return list;
  }
  function renderSystems(){
    const countFor=s=>parts.filter(p=>s==='all'||p.system===s).length;
    els.strip.innerHTML=`<button class="ip-system-chip ${state.system==='all'?'active':''}" data-system="all">Todos los sistemas · ${parts.length}</button>` + systems.map(s=>`<button class="ip-system-chip ${state.system===s?'active':''}" data-system="${esc(s)}">${esc(s)} · ${countFor(s)}</button>`).join('');
    els.strip.querySelectorAll('[data-system]').forEach(btn=>btn.addEventListener('click',()=>{ state.system=btn.dataset.system; els.system.value=state.system; const figs=filteredFigures(); state.figure='all'; els.figure.value=state.figure; state.selectedPart=null; render(); }));
  }
  function renderMap(){
    const figs=filteredFigures();
    els.summary.textContent=`${figs.length} figuras`;
    els.map.innerHTML=figs.map(f=>{
      const count=parts.filter(p=>p.figure_uid===f.uid).length;
      return `<button type="button" class="ip-figure-card ${f.uid===state.figure?'active':''}" data-figure="${esc(f.uid)}"><img src="${esc(f.image)}" alt="${L.fig}${esc(f.fig)}"><span><strong>${esc(f.title)}</strong><small style="display:block">${L.fig}${esc(f.fig)}</small><small>${f.pdf_page?`Página PDF ${esc(f.pdf_page)} · `:''}${count} repuestos</small></span></button>`;
    }).join('') || '<p style="padding:16px;color:#66758f">No hay figuras con estos filtros.</p>';
    els.map.querySelectorAll('[data-figure]').forEach(btn=>btn.addEventListener('click',()=>{ state.figure=btn.dataset.figure; els.figure.value=state.figure; state.selectedPart=null; render(); }));
  }
  function renderViewer(){
    if(state.figure==='all'){
      els.img.src=overviewImage;
      els.img.alt='Vista general · '+MOTOR;
      els.badge.textContent='GENERAL';
      els.imageTitle.textContent='Vista general del motor '+MOTOR;
      const globalList=filteredParts();
      els.imageMeta.textContent=`${globalList.length} repuestos · ${figures.length} figuras reales disponibles`;
      els.path.textContent=`${esc(MANUAL)} > ${state.system==='all'?'Todos los sistemas':state.system} > Todas las figuras > ${globalList.length} repuestos indexados`;
      state.selectedPart=null;
      applyZoom();
      return;
    }
    const f=byUid(state.figure);
    if(!f) return;
    els.img.src=f.image; els.img.alt=`Vista explotada ${L.fig}${f.fig} - ${f.title}`;
    els.badge.textContent=`${L.fig.trim().toUpperCase()} ${f.fig}`;
    els.imageTitle.textContent=f.title;
    els.imageMeta.textContent=f.pdf_page?`PDF página ${f.pdf_page}${f.table_page?` · Tabla página ${f.table_page}`:''}`:`${L.fig}${f.fig}`;
    const part=state.selectedPart || filteredParts()[0] || parts.find(p=>p.figure_uid===f.uid);
    if(part) state.selectedPart=part;
    els.path.textContent=part ? `${esc(MANUAL)} > ${part.system} > ${L.fig}${part.fig} > ${part.part_no || 'Sin part number'}` : `${esc(MANUAL)} > ${f.title}`;
    applyZoom();
  }
  function eqLink(pn){
    const m=cfg.__eq && cfg.__eq[String(pn||'').trim()];
    if(!m||!m.url) return '';
    return `<a class="ip-bx" href="${esc(m.url)}" style="display:inline-flex;gap:6px;align-items:center;margin:8px 0 2px;padding:6px 12px;border-radius:999px;background:#fff4ec;border:1px solid #ff6a00;color:#c2410c;font-weight:800;font-size:12.5px;text-decoration:none">Equivalente Baldwin ${esc(m.codigo)} →</a>`;
  }
  function renderDetail(){
    const f=state.figure==='all' ? null : byUid(state.figure);
    const list=(state.figure==='all' ? filteredParts() : parts.filter(p=>p.figure_uid===state.figure)).slice(0,80);
    const part=state.figure==='all' ? null : (state.selectedPart || list[0]);
    els.count.textContent=`${state.figure==='all' ? filteredParts().length : list.length} items`;
    if(state.figure==='all') { const globalList=filteredParts(); els.detail.innerHTML=`<span class="label">Vista global</span><h5>${state.system==='all'?'Todos los sistemas':state.system} del ${esc(MOTOR)}</h5><code>${globalList.length} repuestos</code><div class="ip-pro-meta"><div><span>${cfg.__cum?'Opciones':'Figuras'}</span><strong>${figures.length}</strong></div><div><span>Sistemas</span><strong>${state.system==='all'?systems.length:1}</strong></div><div><span>Part Numbers</span><strong>${new Set(globalList.map(p=>p.part_no).filter(Boolean)).size}</strong></div><div><span>Fuente</span><strong>${L.src}</strong></div></div>`; els.items.innerHTML=list.map(p=>`<div class="ip-mini-part" data-row="${esc(p.row_id)}"><strong>${L.fig}${esc(p.fig)} · ${esc(p.part_no || 'Sin número')}</strong><small>${esc(p.part_name)}</small></div>`).join(''); els.items.querySelectorAll('[data-row]').forEach(item=>item.addEventListener('click',()=>{ state.selectedPart=parts.find(p=>p.row_id===item.dataset.row); state.figure=state.selectedPart.figure_uid; els.figure.value=state.figure; render(); })); return; }
    if(!part) { els.detail.innerHTML='<p>No hay repuestos asociados.</p>'; els.items.innerHTML=''; return; }
    state.selectedPart=part;
    els.detail.innerHTML=`<span class="label">Repuesto localizado</span><h5>${esc(part.part_name || 'Repuesto sin descripción')}</h5><code>${esc(part.part_no || 'Sin número')}</code>${eqLink(part.part_no)}<div class="ip-pro-meta"><div><span>${L.fnd}</span><strong>${esc(part.find_no || '-')}</strong></div><div><span>${L.lvl}</span><strong>${esc(part.level || '-')}</strong></div><div><span>${L.figw}</span><strong>${esc(part.fig || f.fig)}</strong></div><div><span>Fuente</span><strong>${cfg.__cum?L.src:`PDF p.${esc(part.table_page || f.table_page)}`}</strong></div></div>`;
    els.items.innerHTML=list.map(p=>`<div class="ip-mini-part ${p.row_id===part.row_id?'active':''}" data-row="${esc(p.row_id)}"><strong>${esc(p.find_no)} · ${esc(p.part_no || 'Sin número')}</strong><small>${esc(p.part_name)}</small></div>`).join('');
    els.items.querySelectorAll('[data-row]').forEach(item=>item.addEventListener('click',()=>{ state.selectedPart=parts.find(p=>p.row_id===item.dataset.row); renderDetail(); renderViewer(); }));
  }
  function renderRows(){
    const list=filteredParts();
    const visible=list;
    els.tableCount.textContent=`${visible.length} de ${list.length} repuestos visibles`;
    els.rows.innerHTML=visible.map(p=>`<tr data-row="${esc(p.row_id)}"><td><span class="ip-pro-code">${esc(p.fig)}</span></td><td>${esc(p.system)}</td><td>${esc(p.find_no)}</td><td>${esc(p.level)}</td><td><strong>${esc(p.part_no || '-')}</strong></td><td>${esc(p.part_name)}</td><td>${cfg.__cum?L.src:(p.table_page?`PDF p.${esc(p.table_page)}`:'—')}</td></tr>`).join('');
    els.rows.querySelectorAll('tr[data-row]').forEach(row=>row.addEventListener('click',()=>{ const p=parts.find(x=>x.row_id===row.dataset.row); if(p){ state.selectedPart=p; state.figure=p.figure_uid; els.figure.value=state.figure; state.zoom=1.35; render(); } }));
  }
  function applyZoom(){ els.img.style.transform=`scale(${state.zoom})`; els.zoomReset.textContent=Math.round(state.zoom*100)+'%'; }
  function moveFigure(delta){
    const figs=filteredFigures(); if(!figs.length) return;
    let idx=figs.findIndex(f=>f.uid===state.figure); if(idx<0) idx=0;
    idx=(idx+delta+figs.length)%figs.length;
    state.figure=figs[idx].uid; els.figure.value=state.figure; state.selectedPart=null; state.zoom=1.35; render();
  }
  function render(){ renderSystems(); renderMap(); renderViewer(); renderDetail(); renderRows(); }
  els.search.addEventListener('input',()=>{ state.q=els.search.value.trim(); const figs=filteredFigures(); if(!figs.some(f=>f.uid===state.figure)) state.figure='all'; els.figure.value=state.figure; state.selectedPart=null; render(); });
  els.system.addEventListener('change',()=>{ state.system=els.system.value; const figs=filteredFigures(); state.figure='all'; els.figure.value=state.figure; state.selectedPart=null; render(); });
  els.figure.addEventListener('change',()=>{ state.figure=els.figure.value; state.selectedPart=null; state.zoom=state.figure==='all'?1:1.35; render(); });
  els.sort.addEventListener('change',()=>{ state.sort=els.sort.value; renderRows(); });
  els.prev.addEventListener('click',()=>moveFigure(-1)); els.next.addEventListener('click',()=>moveFigure(1));
  els.zoomIn.addEventListener('click',()=>{ state.zoom=Math.min(2.4, +(state.zoom+.15).toFixed(2)); applyZoom(); });
  els.zoomOut.addEventListener('click',()=>{ state.zoom=Math.max(.65, +(state.zoom-.15).toFixed(2)); applyZoom(); });
  els.zoomReset.addEventListener('click',()=>{ state.zoom=1; applyZoom(); });
  root.querySelector('#ipRfq').addEventListener('click',()=>{ const p=state.selectedPart || filteredParts()[0]; const q=+(root.querySelector('.ip-pro-rfq input').value||1)||1; if(p && typeof window.ingproAddPartToCart==='function') window.ingproAddPartToCart(p, q, cfg); });
  init();
  }


  /* Textos de la interfaz en inglés (página EN). */
  var EN_RULES = [
    [/Todos los sistemas del /g, "All systems · "], [/Vista general del motor /g, "Engine overview "], [/Todas las figuras/g, "All figures"],
    [/repuestos indexados/g, "indexed parts"], [/^(.+) del (Cummins .+|Doosan .+)$/, "$1 · $2"],
    [/Vista general \/ todas las figuras/g, "Overview / all figures"], [/Vista general · /g, "Overview · "],
    [/Búsqueda inteligente/g, "Smart search"], [/Todos los sistemas/g, "All systems"], [/Por número de parte/g, "By part number"],
    [/Por figura/g, "By figure"], [/Por nombre/g, "By name"], [/Índice visual/g, "Visual index"], [/Vista explotada/g, "Exploded view"],
    [/Repuesto seleccionado/g, "Selected part"], [/Repuesto localizado/g, "Part located"], [/Vista global/g, "Global view"],
    [/Agregar a RFQ técnica/g, "Add to technical RFQ"], [/Tabla maestra de repuestos/g, "Master parts table"],
    [/Datos listos para inventario y cotización/g, "Data ready for inventory and quoting"],
    [/No hay figuras con estos filtros\./g, "No figures match these filters."], [/No hay repuestos asociados\./g, "No related parts."],
    [/Repuesto sin descripción/g, "Part without description"], [/Sin part number/g, "No part number"], [/Sin número/g, "No number"],
    [/(\d+) de (\d+) repuestos visibles/g, "$1 of $2 parts visible"], [/(\d+) repuestos visibles/g, "$1 parts visible"],
    [/(\d+) repuestos/g, "$1 parts"], [/(\d+) figuras reales disponibles/g, "$1 real figures available"], [/(\d+) figuras/g, "$1 figures"],
    [/Página PDF /g, "PDF page "], [/PDF página /g, "PDF page "], [/Tabla página /g, "Table page "], [/Manual OEM/g, "OEM manual"],
    [/^Descripción$/, "Description"], [/^Fuente$/, "Source"], [/^Nivel$/, "Level"], [/^Sistemas$/, "Systems"], [/^Sistema$/, "System"],
    [/^Figuras$/, "Figures"], [/^Figura$/, "Figure"], [/^Repuestos$/, "Parts"], [/^Trazabilidad$/, "Traceability"], [/^Orden$/, "Sort"],
    [/^Opciones$/, "Options"], [/^Cantidad$/, "Quantity"], [/^Cant\.$/, "Qty"], [/^Opción$/, "Option"], [/^Ilustraciones$/, "Illustrations"],
    [/vistas explotadas/g, "exploded views"], [/filas indexadas/g, "indexed rows"], [/líneas indexadas/g, "indexed lines"],
    [/códigos únicos/g, "unique codes"], [/familias mecánicas/g, "mechanical families"], [/familias del motor/g, "engine families"],
    [/grupos del catálogo/g, "catalog groups"], [/página y figura/g, "page and figure"], [/figura y sistema/g, "figure and system"],
    [/Vista de referencia/g, "Reference view"], [/Catálogo Cummins /g, "Cummins catalog "], [/Lista de repuestos/g, "Parts list"],
    [/^Fig\.$/, "Fig."], [/Equivalente Baldwin /g, "Baldwin equivalent "]
  ];
  function enText(t) {
    var o = t;
    for (var i = 0; i < EN_RULES.length; i++) o = o.replace(EN_RULES[i][0], EN_RULES[i][1]);
    return o;
  }
  function englishUi(root) {
    var busy = false;
    function walk(node) {
      if (node.nodeType === 3) {
        var t = node.nodeValue, lead = t.match(/^\s*/)[0], trail = t.match(/\s*$/)[0], core = t.trim();
        if (core) { var n = enText(core); if (n !== core) node.nodeValue = lead + n + trail; }
        return;
      }
      if (node.nodeType !== 1 || node.tagName === "SCRIPT" || node.tagName === "STYLE") return;
      for (var c = node.firstChild; c; c = c.nextSibling) walk(c);
    }
    function run2() { if (busy) return; busy = true; try { walk(root); } finally { busy = false; } }
    var s = root.querySelector("#ipSearch"); if (s) s.placeholder = "Search by part, code, figure, system...";
    var q = root.querySelector(".ip-pro-rfq input"); if (q) q.setAttribute("aria-label", "Quantity to quote");
    run2();
    try {
      var mo = new MutationObserver(function () { if (!busy) { busy = true; setTimeout(function () { busy = false; run2(); }, 0); } });
      mo.observe(root, { childList: true, subtree: true });
    } catch (_) {}
  }

  window.ingproDespiece = { mount: mount };
})();
