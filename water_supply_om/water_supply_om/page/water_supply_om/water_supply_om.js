// Water Supply O&M — the whole screen (sidebar, top bar, every module) is this one page.
// Markup and styles are scoped to .wom-app, so nothing here reaches the login page or any other app.
// Data comes from water_supply_om.service.bootstrap(); every change is sent back through service.sync().

(function () {
const API_BASE = "water_supply_om.service_v14."; // v14: a typed water quality test clears the lab report copy of that day. v12: v11, and every row carries its own record id so any list can offer Delete. v11: the backend check read from the page's own roles
// (so an operator role made later is not refused - user, 04-12-2026); the lab, pump and Excel modules below go the same way
const WOM_CSS = `/* Frappe's own chrome is hidden only while this page is open (body.wom-active) and its markup exists. */
body.wom-active:has(.wom-app) .navbar,body.wom-active:has(.wom-app) .page-head,body.wom-active:has(.wom-app) .layout-side-section,
body.wom-active:has(.wom-app) .body-sidebar-container{display:none!important}
body.wom-active:has(.wom-app) .page-container,body.wom-active:has(.wom-app) .layout-main-section-wrapper,body.wom-active:has(.wom-app) .layout-main-section,
body.wom-active:has(.wom-app) .page-body,body.wom-active:has(.wom-app) .page-wrapper,body.wom-active:has(.wom-app) .layout-main,
body.wom-active:has(.wom-app) .page-content{margin:0!important;padding:0!important;max-width:none!important;width:100%!important}
.wom-app .wom-state{padding:60px 24px;text-align:center;color:var(--muted)}
/* The app layer: fixed over the whole window (below Frappe's dialogs), with its own scroll. */
.wom-app.wom-shell{position:fixed;inset:0;z-index:1000;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch}
.wom-app.wom-shell[hidden]{display:none!important}
.wom-app .wom-date-chip{display:inline-flex;align-items:center;gap:6px;padding:2px 4px 2px 10px;cursor:pointer}
.wom-app .wom-date-chip input{border:0;background:transparent;font:inherit;color:inherit;padding:1px 4px;width:auto;min-height:0}
body.wom-active:has(.wom-shell:not([hidden])){overflow:hidden}
/* The desk's Bootstrap also styles .nav, .row, .card, .modal and .toast; undo what this page does not want. */
.wom-app .nav{display:block;flex-wrap:nowrap;padding-left:0;margin-bottom:0}
.wom-app .row{margin-left:0;margin-right:0;flex-wrap:nowrap}
.wom-app .card{display:block;min-width:0;word-wrap:normal}
.wom-app .modal{position:relative;top:auto;left:auto;z-index:auto;display:block;height:auto;outline:0}
.wom-app .toast{flex-basis:auto;border:0;-webkit-backdrop-filter:none;backdrop-filter:none}
.wom-app .t.wrap th{white-space:normal;min-width:84px;max-width:170px;vertical-align:bottom}
.wom-app input[type=checkbox],.wom-app .t input[type=checkbox]{-webkit-appearance:auto;appearance:auto;background:none;border:0;box-shadow:none;width:18px;height:18px;min-height:0;padding:0;margin:0;accent-color:var(--brand);vertical-align:middle}
.wom-app input[type=checkbox]:checked{background:none}
.wom-app{
  --bg:#f3f6f9;--panel:#fff;--ink:#142235;--muted:#667a90;--line:#e1e8ef;--soft:#f6f9fc;
  --brand:#0b6fa4;--brand-ink:#fff;--brand-soft:#e6f2f9;--teal:#1aa39a;
  --nav:#0c2a40;--nav-ink:#b9cfdf;--nav-active:#16415f;
  --ok:#127a55;--ok-soft:#e3f5ec;--warn:#9a5a00;--warn-soft:#fff1d6;--bad:#b4282f;--bad-soft:#fde8e9;
  --shadow:0 1px 2px rgba(16,34,53,.05),0 4px 14px rgba(16,34,53,.05);
}
@media(prefers-color-scheme:dark){html:not([data-theme="light"]) .wom-app{
  --bg:#0d1620;--panel:#142130;--ink:#e6eef6;--muted:#90a4b8;--line:#243548;--soft:#101c29;
  --brand:#4fb0e3;--brand-ink:#04202f;--brand-soft:#12354a;--teal:#43d0c4;
  --nav:#091520;--nav-ink:#9fb6c9;--nav-active:#15324a;
  --ok:#4cc995;--ok-soft:#123a2c;--warn:#f0b04a;--warn-soft:#3b2b0f;--bad:#ff8a90;--bad-soft:#401a1d;--shadow:none;color-scheme:dark}
}
html[data-theme="dark"] .wom-app{
  --bg:#0d1620;--panel:#142130;--ink:#e6eef6;--muted:#90a4b8;--line:#243548;--soft:#101c29;
  --brand:#4fb0e3;--brand-ink:#04202f;--brand-soft:#12354a;--teal:#43d0c4;
  --nav:#091520;--nav-ink:#9fb6c9;--nav-active:#15324a;
  --ok:#4cc995;--ok-soft:#123a2c;--warn:#f0b04a;--warn-soft:#3b2b0f;--bad:#ff8a90;--bad-soft:#401a1d;--shadow:none;color-scheme:dark}
.wom-app,.wom-app *{box-sizing:border-box}
.wom-app [hidden]{display:none!important}
.wom-app{margin:0;background:var(--bg);color:var(--ink);font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
.wom-app h1,.wom-app h2,.wom-app h3{margin:0;line-height:1.25}
.wom-app button{font:inherit;cursor:pointer}
.wom-app .app{display:flex}
/* sidebar */
.wom-app .side{width:252px;background:var(--nav);color:var(--nav-ink);position:fixed;inset:0 auto 0 0;overflow:auto;padding:calc(18px + env(safe-area-inset-top,0px)) 12px 24px calc(12px + env(safe-area-inset-left,0px));z-index:30;transition:transform .2s}
.wom-app .brand{display:flex;gap:11px;align-items:center;padding:4px 8px 14px;border-bottom:1px solid rgba(255,255,255,.1)}
.wom-app .logo{width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#1597d6,#0b6fa4);display:grid;place-items:center;color:#fff;flex:none}
.wom-app .logo svg{width:21px;height:21px}
.wom-app .brand b{display:block;color:#fff;font-size:14px;line-height:1.2}
.wom-app .brand small{font-size:11px;opacity:.75}
.wom-app .grp{font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;opacity:.6;padding:16px 10px 6px;font-weight:700}
.wom-app .nav a{display:flex;align-items:center;gap:11px;padding:9px 10px;border-radius:9px;color:inherit;text-decoration:none;font-size:13.5px}
.wom-app .nav a:hover{background:rgba(255,255,255,.07);color:#fff}
.wom-app .nav a.on{background:var(--nav-active);color:#fff;box-shadow:inset 3px 0 #4fb0e3}
.wom-app .nav svg{width:17px;height:17px;flex:none}
.wom-app .nav .par{display:flex;align-items:center;gap:11px;padding:9px 10px 5px;font-size:13.5px}
.wom-app .nav .par.on{color:#fff}
.wom-app .nav a.sub{position:relative;padding:7px 10px 7px 38px;font-size:13px}
.wom-app .nav a.sub::before{content:'';position:absolute;left:18px;top:0;bottom:0;border-left:1px solid rgba(255,255,255,.16)}
.wom-app .nav a.sub .dot{width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.5;flex:none}
.wom-app .nav a.sub.on .dot{opacity:1}
.wom-app .wpart{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:14px}
.wom-app .wpart a.b{text-decoration:none}
.wom-app .wpart a.b.cur{outline:2px solid var(--brand);outline-offset:1px}
.wom-app .nav .cnt{margin-left:auto;font-size:11px;background:#d9534f;color:#fff;padding:0 7px;border-radius:99px;font-weight:700}
.wom-app .scrim{display:none}
/* main */
.wom-app .main{margin-left:252px;flex:1;min-width:0;padding:22px max(28px,env(safe-area-inset-right,0px)) 70px max(28px,env(safe-area-inset-left,0px));max-width:1560px}
.wom-app .top{display:flex;align-items:center;gap:14px;margin-bottom:18px}
.wom-app .top h1{font-size:23px;letter-spacing:-.3px}
.wom-app .crumb{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;font-weight:600}
.wom-app .top-r{margin-left:auto;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:flex-end}
.wom-app .burger{display:none;border:1px solid var(--line);background:var(--panel);color:var(--ink);border-radius:9px;width:40px;height:40px}
.wom-app .chip{font-size:12px;padding:5px 11px;border-radius:99px;background:var(--warn-soft);color:var(--warn);font-weight:600}
.wom-app .strip{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 16px;font-size:12.5px;color:var(--muted)}
.wom-app .strip .src{flex:1;min-width:240px}
/* cards & layout */
.wom-app .card{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:18px 20px;box-shadow:var(--shadow);margin-bottom:16px}
.wom-app .card>h3{font-size:15px;margin-bottom:12px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.wom-app .card>h3 .sp{margin-left:auto}
.wom-app .cols2{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:16px;align-items:start}
.wom-app .row{display:grid;gap:14px;margin-bottom:16px}
.wom-app .k4{grid-template-columns:repeat(4,minmax(0,1fr))}
.wom-app .k3{grid-template-columns:repeat(3,minmax(0,1fr))}
.wom-app .k2{grid-template-columns:repeat(2,minmax(0,1fr))}
.wom-app .kpi{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:15px 17px;box-shadow:var(--shadow)}
.wom-app .kpi .l{font-size:12px;color:var(--muted);font-weight:600}
.wom-app .kpi .v{font-size:25px;font-weight:750;letter-spacing:-.5px;margin-top:2px}
.wom-app .kpi .v small{font-size:13px;color:var(--muted);font-weight:600;margin-left:3px}
.wom-app .kpi .s{font-size:12px;color:var(--muted);margin-top:2px}
/* forms */
.wom-app .fgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px 16px}
.wom-app .fgrid .full{grid-column:1/-1}
.wom-app .fgrid .sec{grid-column:1/-1;font-size:11.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--brand);border-top:1px dashed var(--line);padding-top:12px;margin-top:2px}
.wom-app .fld label{display:flex;gap:6px;align-items:center;font-size:12px;font-weight:650;color:var(--muted);margin-bottom:4px}
.wom-app .fld .req{color:var(--bad);font-style:normal}
.wom-app .fld .auto{font-size:10px;background:var(--brand-soft);color:var(--brand);border-radius:5px;padding:0 5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
.wom-app .tbox{display:inline-flex;align-items:center;gap:6px}
.wom-app .tbox select{min-width:76px;text-align:center}
.wom-app .tbox b{opacity:.55;font-weight:700}
.wom-app input,.wom-app select,.wom-app textarea{width:100%;font:inherit;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:8px 10px;min-height:38px}
.wom-app textarea{min-height:68px;resize:vertical}
.wom-app input:focus,.wom-app select:focus,.wom-app textarea:focus{outline:2px solid color-mix(in srgb,var(--brand) 45%,transparent);border-color:var(--brand)}
.wom-app input[readonly]{background:var(--soft);color:var(--muted)}
.wom-app input.calc{background:var(--brand-soft);color:var(--brand);font-weight:700}
.wom-app .err{border-color:var(--bad)!important;outline:2px solid color-mix(in srgb,var(--bad) 30%,transparent)}
.wom-app .help{font-size:11.5px;color:var(--muted);margin-top:3px}
.wom-app input[type=checkbox]{width:18px;height:18px;min-height:0;padding:0;accent-color:var(--brand)}
/* buttons */
.wom-app .btn{display:inline-flex;gap:7px;align-items:center;justify-content:center;border:1px solid var(--line);background:var(--panel);color:var(--ink);padding:8px 14px;border-radius:9px;font-weight:600;font-size:13px;min-height:38px}
.wom-app .btn:hover{border-color:var(--brand);color:var(--brand)}
.wom-app .btn svg{width:16px;height:16px}
.wom-app .btn.pri{background:var(--brand);color:var(--brand-ink);border-color:var(--brand)}
.wom-app .btn.pri:hover{filter:brightness(1.08);color:var(--brand-ink)}
.wom-app .btn.arm{background:var(--bad-soft);color:var(--bad);border-color:var(--bad)}
.wom-app .btn.sm{padding:4px 10px;min-height:30px;font-size:12px}
.wom-app .btn.ghost{background:transparent}
.wom-app .btn:disabled{opacity:.45;cursor:not-allowed}
.wom-app .btnrow{display:flex;gap:9px;flex-wrap:wrap;margin:12px 0}
/* the two buttons at the end of a register row: side by side, with air between them */
.wom-app .cact{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.wom-app .nw{white-space:nowrap}
/* a row you can click to read the whole complaint */
.wom-app tr.clk{cursor:pointer}
.wom-app tr.clk:hover>td{background:rgba(127,127,127,.09)}
.wom-app .actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:16px;padding-top:14px;border-top:1px solid var(--line)}
.wom-app .actions .note{margin-left:auto;font-size:12px;color:var(--muted)}
/* badges */
.wom-app .b{display:inline-block;padding:1px 9px;border-radius:99px;font-size:11.5px;font-weight:650;white-space:nowrap}
.wom-app .b.ok{background:var(--ok-soft);color:var(--ok)}
.wom-app .b.warn{background:var(--warn-soft);color:var(--warn)}
.wom-app .b.bad{background:var(--bad-soft);color:var(--bad)}
.wom-app .b.info{background:var(--brand-soft);color:var(--brand)}
.wom-app .b.mute{background:var(--soft);color:var(--muted);border:1px solid var(--line)}
/* tables */
.wom-app .tw{overflow:auto;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
.wom-app table.t{width:100%;border-collapse:collapse;font-size:13px}
.wom-app .t th{background:var(--soft);text-align:left;font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.05em;white-space:nowrap;position:sticky;top:0;z-index:1}
.wom-app .t th,.wom-app .t td{padding:8px 11px;border-bottom:1px solid var(--line);vertical-align:middle}
.wom-app .t tr:last-child td{border-bottom:0}
.wom-app .t td.n,.wom-app .t th.n{text-align:right;font-variant-numeric:tabular-nums}
.wom-app .pu-gap{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.wom-app .pu-gap b{white-space:nowrap}
.wom-app .pu-gap .g{flex:1 1 auto;min-width:160px}
.wom-app .gap-list{display:flex;flex-direction:column;gap:8px}
.wom-app .gap-row{display:flex;align-items:baseline;gap:10px;padding:8px 12px;border:1px solid var(--line);border-radius:8px}
.wom-app .gap-row b{flex:1 1 auto}
.wom-app .gap-row span{color:var(--muted);white-space:nowrap}
.wom-app .rowact{display:inline-flex;gap:6px;align-items:center}
.wom-app .t th.so{cursor:pointer;user-select:none}
.wom-app .t th.so:hover{color:var(--ink)}
.wom-app .t th.so .ar{margin-left:4px;opacity:.6;font-size:12px}
.wom-app .t.rc th,.wom-app .t.rc td,.wom-app .t.rc td.n,.wom-app .t.rc th.n{text-align:center}
.wom-app .pager select.pg-size{width:auto;height:32px;min-height:0;padding:0 8px;margin-left:8px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--ink);font-size:12.5px}
.wom-app .t tr.tot td{font-weight:700;background:var(--soft)}
.wom-app .t input,.wom-app .t select{min-height:32px;padding:4px 8px;font-size:13px}
.wom-app .t input[type=number]{text-align:right}
.wom-app .t .x{border:0;background:none;color:var(--muted);font-size:18px;line-height:1;padding:2px 7px;border-radius:6px}
.wom-app .t .x:hover{background:var(--bad-soft);color:var(--bad)}
.wom-app .maxh{max-height:520px}
.wom-app .t th .hn{display:block;margin-top:6px;font-weight:500;text-transform:none;letter-spacing:0;opacity:.8}
.wom-app .t td.hl-y{background:var(--warn-soft);color:var(--warn);font-weight:650}
.wom-app .t td.hl-r{background:var(--bad-soft);color:var(--bad);font-weight:650}
.wom-app .empty{padding:26px;text-align:center;color:var(--muted)}
/* photo + AI */
.wom-app .photo{position:relative;border:2px dashed var(--line);border-radius:12px;min-height:170px;display:grid;place-items:center;overflow:hidden;background:var(--soft);text-align:center}
.wom-app .photo img{display:block;max-width:100%;max-height:250px}
.wom-app .ph-empty{color:var(--muted);padding:20px;font-size:13px}
.wom-app .ph-empty svg{width:34px;height:34px;margin-bottom:6px;opacity:.7}
.wom-app .scanline{position:absolute;left:0;right:0;height:3px;background:linear-gradient(90deg,transparent,#4fb0e3,transparent);box-shadow:0 0 14px #4fb0e3;animation:scan 1.1s linear infinite}
@keyframes scan{0%{top:0}100%{top:100%}}
.wom-app .ai{margin:10px 0;border:1px solid var(--line);border-left:4px solid var(--brand);background:var(--brand-soft);border-radius:10px;padding:10px 13px;font-size:13px}
.wom-app .ai .big{font-size:22px;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:.5px}
.wom-app .hint{margin-top:8px;font-size:12.5px;padding:8px 11px;border-radius:8px}
.wom-app .hint.warn{background:var(--warn-soft);color:var(--warn)}
.wom-app .hint.bad{background:var(--bad-soft);color:var(--bad)}
.wom-app .hint.ok{background:var(--ok-soft);color:var(--ok)}
.wom-app .hint.info{background:var(--brand-soft);color:var(--brand)}
/* chain */
.wom-app .chain{display:flex;flex-wrap:wrap;gap:0;align-items:stretch}
.wom-app .node{flex:1;min-width:118px;border:1px solid var(--line);background:var(--soft);border-radius:12px;padding:11px 13px;position:relative}
.wom-app .node .nl{font-size:11px;color:var(--muted);font-weight:700;text-transform:uppercase;letter-spacing:.06em}
.wom-app .node .nv{font-size:20px;font-weight:750;margin-top:2px}
.wom-app .node .ns{font-size:12px;color:var(--muted)}
.wom-app .arrow{flex:none;width:26px;display:grid;place-items:center;color:var(--muted);font-size:18px}
/* chart */
.wom-app .chart{width:100%;height:auto}
.wom-app .chart .grid{stroke:var(--line);stroke-width:1}
.wom-app .chart .ax{fill:var(--muted);font-size:10.5px}
.wom-app .chart .b1{fill:var(--brand)}
.wom-app .chart .b2{fill:var(--teal)}
.wom-app .legend{display:flex;gap:14px;font-size:12px;color:var(--muted);margin-top:4px}
.wom-app .legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px}
/* checklist */
.wom-app .chk{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--line)}
.wom-app .chk:last-child{border-bottom:0}
.wom-app .chk .dot{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:13px;flex:none;font-weight:800}
.wom-app .chk .dot.ok{background:var(--ok-soft);color:var(--ok)}
.wom-app .chk .dot.pend{background:var(--warn-soft);color:var(--warn)}
.wom-app .chk a{margin-left:auto;font-size:12.5px;color:var(--brand);text-decoration:none;font-weight:650}
/* tabs, chips */
.wom-app .tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}
.wom-app .tab{border:1px solid var(--line);background:var(--panel);color:var(--muted);border-radius:99px;padding:5px 14px;font-size:13px;font-weight:600}
.wom-app .tab.on{background:var(--brand);color:var(--brand-ink);border-color:var(--brand)}
.wom-app .toolbar{display:flex;gap:10px;align-items:end;flex-wrap:wrap;margin-bottom:14px}
.wom-app .toolbar .fld{min-width:150px}
.wom-app .kv{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 16px;font-size:13px}
.wom-app .kv div:nth-child(odd){color:var(--muted)}
.wom-app .kv div:nth-child(even){text-align:right;font-weight:650;font-variant-numeric:tabular-nums}
.wom-app .flowline{font-size:13px;color:var(--muted)}
.wom-app .mono{font-family:ui-monospace,Consolas,monospace}
.wom-app details.dd summary{cursor:pointer;color:var(--brand);font-weight:600;font-size:12.5px}
.wom-app .toast{position:fixed;right:max(20px,env(safe-area-inset-right,0px));bottom:max(20px,env(safe-area-inset-bottom,0px));background:#12293d;color:#fff;border-radius:11px;padding:12px 18px;font-size:13.5px;box-shadow:0 10px 30px rgba(0,0,0,.3);z-index:99;max-width:360px;opacity:0;transform:translateY(10px);pointer-events:none;transition:.2s}
.wom-app .toast.show{opacity:1;transform:none}
.wom-app .toast.bad{background:#8a1f26}
.wom-app .eq{font-family:ui-monospace,Consolas,monospace;font-size:12px;color:var(--muted)}
.wom-app .formula{font-family:ui-monospace,Consolas,monospace;font-size:13px;background:var(--soft);border:1px solid var(--line);border-radius:8px;padding:8px 12px;margin-bottom:10px}
.wom-app .t td.c,.wom-app .t th.c{text-align:center}
.wom-app .t.hours td,.wom-app .t.hours th{padding:4px 8px;text-align:center}
.wom-app .t.hours td:first-child{text-align:left;white-space:nowrap}
.wom-app .fgrid.g4{grid-template-columns:repeat(4,minmax(0,1fr))}
.wom-app .wqpair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 28px}
.wom-app .wqpair .fgrid{grid-template-columns:1fr}
.wom-app .wqpair>div+div{border-left:1px solid var(--line);padding-left:28px}
.wom-app .wqpair .sec{font-size:11.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--brand);border-top:1px dashed var(--line);padding-top:12px;margin:2px 0 12px}
@media(max-width:800px){.wom-app .wqpair{grid-template-columns:1fr}
.wom-app .wqpair>div+div{border-left:0;padding-left:0;margin-top:16px}
}
.wom-app .seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:4px;margin-bottom:16px}
.wom-app .seg .tab{border:0;background:transparent;border-radius:9px;padding:8px 10px;color:var(--muted);font-weight:650}
.wom-app .seg .tab.on{background:var(--panel);color:var(--ink);box-shadow:0 1px 3px rgba(16,34,53,.14)}
.wom-app .fld .auto.today,.wom-app label .auto.today{background:var(--ok-soft);color:var(--ok)}
.wom-app .modal-bg{position:fixed;inset:0;background:rgba(8,20,32,.5);display:grid;place-items:center;z-index:60;padding:16px max(16px,env(safe-area-inset-right,0px)) 16px max(16px,env(safe-area-inset-left,0px))}
.wom-app .modal{background:var(--panel);color:var(--ink);border:1px solid var(--line);border-radius:16px;width:100%;max-width:560px;max-height:90vh;overflow:auto;padding:20px 22px;box-shadow:0 20px 60px rgba(0,0,0,.35)}
.wom-app .modal .fgrid{grid-template-columns:1fr 1fr}
.wom-app .cn{padding:4px 0;font-size:13px;border-bottom:1px dashed var(--line)}
.wom-app .cn:last-child{border-bottom:0}
@media(max-width:520px){.wom-app .modal .fgrid{grid-template-columns:1fr}
}
@media(max-width:1100px){.wom-app .k4{grid-template-columns:repeat(2,minmax(0,1fr))}
.wom-app .cols2{grid-template-columns:1fr}
.wom-app .fgrid.g4{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:600px){.wom-app .fgrid.g4{grid-template-columns:1fr}
}
@media(max-width:900px){.wom-app .side{transform:translateX(-100%)}
.wom-app .side.open{transform:none;box-shadow:0 0 40px rgba(0,0,0,.4)}
.wom-app .scrim.show{display:block;position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:25}
.wom-app .main{margin-left:0;padding:16px max(16px,env(safe-area-inset-right,0px)) 70px max(16px,env(safe-area-inset-left,0px))}
.wom-app .burger{display:block}
.wom-app .top h1{font-size:19px}
.wom-app .chip{display:none}
.wom-app .fgrid{grid-template-columns:1fr}
.wom-app .k3{grid-template-columns:1fr 1fr}
}
@media(max-width:520px){.wom-app .k4,.wom-app .k3,.wom-app .k2{grid-template-columns:1fr}
.wom-app .arrow{display:none}
.wom-app .chain{gap:8px}
.wom-app .card{padding:15px}
}
@media print{.wom-app .side,.wom-app .top-r,.wom-app .burger,.wom-app .no-print,.wom-app .toast{display:none!important}
.wom-app .main{margin:0;padding:0}
.wom-app{background:#fff;color:#000}
.wom-app .card{box-shadow:none}
}

.wom-app{--bg:#F3F4F7;--panel:#FFFFFF;--ink:#1A2030;--ink2:#586273;--muted:#8A93A3;--line:#E7E9EE;--line2:#DCDFE6;--soft:#FAFAFC;--hover:rgba(92,77,230,.045);
  --brand:#5C4DE6;--brand-deep:#4A3CD0;--brand-ink:#fff;--brand-soft:rgba(92,77,230,.10);--teal:#0E9C8B;--teal-soft:rgba(14,156,139,.12);
  --nav:#FFFFFF;--nav-ink:#586273;--nav-active:rgba(92,77,230,.10);
  --ok:#15916A;--ok-soft:rgba(21,145,106,.10);--warn:#B0741A;--warn-soft:rgba(176,116,26,.11);--bad:#C8475E;--bad-soft:rgba(200,71,94,.09);
  --shadow:0 6px 26px rgba(22,28,46,.07);--pop:0 10px 34px rgba(22,28,46,.10);--inset:inset 0 1px 0 rgba(255,255,255,.6);--glow:0 6px 18px rgba(109,94,246,.40);
  --grad-line:linear-gradient(90deg,rgba(92,77,230,.6) 0%,rgba(79,159,216,.6) 55%,rgba(14,156,139,.6) 100%);
  --ambient:radial-gradient(120% 64% at 50% -16%,rgba(92,77,230,.06),transparent 60%),radial-gradient(80% 50% at 88% 6%,rgba(14,156,139,.045),transparent 55%);
  --font:'Geist','Geist Variable',system-ui,-apple-system,'Segoe UI',sans-serif;--mono:'JetBrains Mono',ui-monospace,'SF Mono',Menlo,monospace;
  --spring:cubic-bezier(.22,1,.36,1);--ease:cubic-bezier(.4,0,.2,1)}
@media(prefers-color-scheme:dark){html:not([data-theme="light"]) .wom-app{--bg:#0A0D13;--panel:#161A25;--ink:#E8EAF1;--ink2:#9AA3B7;--muted:#9AA3B7;--line:#232938;--line2:#2C3344;--soft:#141926;--hover:rgba(109,94,246,.06);
  --brand:#6D5EF6;--brand-deep:#5B4DE0;--brand-ink:#fff;--brand-soft:rgba(109,94,246,.14);--teal:#2DD4BF;--teal-soft:rgba(45,212,191,.14);--nav:#11151E;--nav-ink:#9AA3B7;--nav-active:rgba(109,94,246,.14);
  --ok:#34D39A;--ok-soft:rgba(52,211,154,.10);--warn:#E0A85C;--warn-soft:rgba(224,168,92,.11);--bad:#E8738A;--bad-soft:rgba(232,115,138,.10);
  --shadow:0 18px 50px rgba(0,0,0,.42);--pop:0 14px 40px rgba(0,0,0,.40);--inset:inset 0 1px 0 rgba(255,255,255,.045);
  --grad-line:linear-gradient(90deg,rgba(109,94,246,.6) 0%,rgba(79,159,216,.6) 55%,rgba(45,212,191,.6) 100%);
  --ambient:radial-gradient(120% 70% at 50% -12%,rgba(109,94,246,.16),transparent 60%),radial-gradient(90% 60% at 88% 8%,rgba(45,212,191,.07),transparent 55%)}}
html[data-theme="dark"] .wom-app{--bg:#0A0D13;--panel:#161A25;--ink:#E8EAF1;--ink2:#9AA3B7;--muted:#9AA3B7;--line:#232938;--line2:#2C3344;--soft:#141926;--hover:rgba(109,94,246,.06);
  --brand:#6D5EF6;--brand-deep:#5B4DE0;--brand-ink:#fff;--brand-soft:rgba(109,94,246,.14);--teal:#2DD4BF;--teal-soft:rgba(45,212,191,.14);--nav:#11151E;--nav-ink:#9AA3B7;--nav-active:rgba(109,94,246,.14);
  --ok:#34D39A;--ok-soft:rgba(52,211,154,.10);--warn:#E0A85C;--warn-soft:rgba(224,168,92,.11);--bad:#E8738A;--bad-soft:rgba(232,115,138,.10);
  --shadow:0 18px 50px rgba(0,0,0,.42);--pop:0 14px 40px rgba(0,0,0,.40);--inset:inset 0 1px 0 rgba(255,255,255,.045);
  --grad-line:linear-gradient(90deg,rgba(109,94,246,.6) 0%,rgba(79,159,216,.6) 55%,rgba(45,212,191,.6) 100%);
  --ambient:radial-gradient(120% 70% at 50% -12%,rgba(109,94,246,.16),transparent 60%),radial-gradient(90% 60% at 88% 8%,rgba(45,212,191,.07),transparent 55%)}
.wom-app{font-family:var(--font);background:var(--ambient),var(--bg)}
.wom-app :focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.wom-app ::selection{background:var(--brand-soft)}
/* shell: light sidebar */
.wom-app .side{background:var(--nav);color:var(--nav-ink);border-right:1px solid var(--line)}
.wom-app .brand{border-bottom-color:var(--line)}
.wom-app .brand b{color:var(--ink);font-weight:600;letter-spacing:-.01em}
.wom-app .brand small{color:var(--muted);opacity:1}
.wom-app .logo{background:linear-gradient(150deg,var(--brand),var(--brand-deep));box-shadow:var(--glow)}
.wom-app .grp{font-size:11px;font-weight:600;letter-spacing:.08em;color:var(--muted);opacity:1}
.wom-app .nav a{border-radius:12px;font-weight:500;color:var(--ink2);transition:background .18s var(--ease),color .18s var(--ease),transform .25s var(--spring)}
.wom-app .nav a:hover{background:var(--brand-soft);color:var(--ink);transform:translateX(3px)}
.wom-app .nav a.on{background:var(--nav-active);color:var(--brand);font-weight:600;box-shadow:none}
.wom-app .nav .par{color:var(--ink2);font-weight:500}
.wom-app .nav .par.on{color:var(--brand)}
.wom-app .nav a.sub::before{border-left-color:var(--line2)}
.wom-app .nav .cnt{background:var(--bad)}
/* header */
.wom-app .top h1{font-size:22px;font-weight:600;letter-spacing:-.025em}
.wom-app .crumb{font-size:11px;font-weight:600;letter-spacing:.08em;color:var(--muted)}
.wom-app .chip{background:var(--brand-soft);color:var(--brand);font-weight:500}
.wom-app .burger{border-radius:12px;border-color:var(--line2);background:var(--panel);box-shadow:var(--inset)}
/* cards: hairline, ambient shadow, lit top edge, gradient hairline on top */
.wom-app .card{border-radius:16px;border-color:var(--line);background:var(--grad-line) top/100% 2px no-repeat,var(--panel);box-shadow:var(--shadow),var(--inset)}
.wom-app .card>h3{font-weight:600;letter-spacing:-.01em}
.wom-app .kpi{border-radius:16px;border-color:var(--line);box-shadow:var(--shadow),var(--inset);transition:transform .25s var(--spring),border-color .18s var(--ease)}
.wom-app .kpi .l{font-weight:500;color:var(--ink2)}
.wom-app .kpi .v{font-family:var(--mono);font-variant-numeric:tabular-nums;font-weight:600;letter-spacing:-.02em;color:var(--teal)}
.wom-app .kpi .v small{font-family:var(--font);font-weight:500}
.wom-app .node{border-radius:14px;border-color:var(--line);background:var(--panel)}
.wom-app .node .nv{font-family:var(--mono);font-weight:600;color:var(--teal)}
/* forms: 12px inputs, iris focus ring */
.wom-app .fld label{font-weight:600;color:var(--muted)}
.wom-app .fgrid .sec,.wom-app .wqpair .sec{font-weight:600;color:var(--brand);border-top-color:var(--line)}
.wom-app input,.wom-app select,.wom-app textarea{border-radius:12px;border-color:var(--line2);background:var(--panel);box-shadow:var(--inset);font-weight:450;transition:border-color .25s var(--ease),box-shadow .25s var(--ease)}
.wom-app input:focus,.wom-app select:focus,.wom-app textarea:focus{outline:0;border-color:var(--brand);box-shadow:0 0 0 3px var(--brand-soft)}
.wom-app input[readonly]{background:var(--bg)}
.wom-app input.calc{background:var(--brand-soft);color:var(--brand);font-family:var(--mono);font-weight:600}
.wom-app .t input,.wom-app .t select{border-radius:10px}
.wom-app .fld .auto{border-radius:999px;padding:0 7px}
/* buttons: pills; primary = iris gradient with glow */
.wom-app .btn{border-radius:999px;font-weight:500;min-height:40px;padding:8px 16px;border-color:var(--line2);background:var(--panel);box-shadow:var(--inset);color:var(--ink);transition:all .25s var(--spring)}
.wom-app .btn:hover:not(:disabled){transform:translateY(-1px);border-color:var(--brand);color:var(--brand)}
.wom-app .btn.pri{background:linear-gradient(150deg,var(--brand),var(--brand-deep));border-color:transparent;color:#fff;box-shadow:var(--glow),inset 0 1px 0 rgba(255,255,255,.22)}
.wom-app .btn.pri:hover:not(:disabled){filter:none;color:#fff}
.wom-app .btn.arm{background:var(--bad-soft);color:var(--bad);border-color:transparent}
.wom-app .btn.sm{min-height:32px;padding:0 14px}
.wom-app .btn.ghost{background:var(--panel)}
.wom-app .tab{border-color:var(--line2);font-weight:500;transition:all .25s var(--spring)}
.wom-app .tab.on{background:linear-gradient(150deg,var(--brand),var(--brand-deep));border-color:transparent;color:#fff;box-shadow:var(--glow)}
.wom-app .seg{background:var(--panel);border-color:var(--line);box-shadow:var(--inset)}
.wom-app .seg .tab{border-radius:10px;font-weight:500}
.wom-app .seg .tab.on{background:linear-gradient(150deg,var(--brand),var(--brand-deep));color:#fff;box-shadow:var(--glow)}
.wom-app details.dd summary,.wom-app .chk a{color:var(--brand)}
/* status tags: dot + tinted pill */
.wom-app .b{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:500;line-height:1.2;padding:3px 9px;border-radius:999px}
.wom-app .b::before{content:"";width:5px;height:5px;border-radius:50%;background:currentColor;flex:none}
.wom-app .b.mute{background:rgba(138,147,163,.12);color:var(--ink2);border:0}
.wom-app .b.info{background:var(--brand-soft);color:var(--brand)}
/* tables */
.wom-app .tw{border-radius:14px;border-color:var(--line);background:var(--panel)}
.wom-app .t th{font-size:11px;font-weight:600;letter-spacing:.08em;color:var(--muted);background:var(--soft);border-bottom-color:var(--line)}
.wom-app .t td{border-bottom-color:var(--line)}
.wom-app .t td:first-child{white-space:nowrap}
.wom-app .t tbody tr:hover td:not(.hl-y):not(.hl-r){background:var(--hover)}
.wom-app .t td.n{font-family:var(--mono);font-size:12.5px;font-variant-numeric:tabular-nums}
.wom-app .t tr.tot td{background:var(--soft);font-weight:600}
.wom-app .kv div:nth-child(even){font-family:var(--mono);font-weight:500;color:var(--teal)}
.wom-app .mono,.wom-app .eq,.wom-app .formula{font-family:var(--mono)}
/* filters above the recent lists */
.wom-app .rf{margin-bottom:12px}
.wom-app .rf .fld{min-width:140px}
/* pager */
.wom-app .pager{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap;margin-top:12px}
.wom-app .pager .pg-info{margin-right:auto;font-size:12px;color:var(--muted);font-family:var(--mono)}
.wom-app .pager .pg{min-width:34px;height:34px;padding:0 10px;border:1px solid var(--line2);border-radius:10px;background:var(--panel);color:var(--ink);font-family:var(--mono);font-size:12.5px;font-weight:500;box-shadow:var(--inset);transition:all .25s var(--spring)}
.wom-app .pager .pg:hover:not(:disabled):not(.on){border-color:var(--brand);color:var(--brand)}
.wom-app .pager .pg.on{background:linear-gradient(150deg,var(--brand),var(--brand-deep));border-color:transparent;color:#fff;box-shadow:var(--glow)}
.wom-app .pager .pg:disabled{opacity:.4;cursor:not-allowed}
.wom-app .pager .pg-gap{color:var(--muted);padding:0 2px}
/* hints, modal, toast */
.wom-app .hint{border-radius:10px}
.wom-app .ai{border-radius:12px;border-left-color:var(--brand)}
.wom-app .photo{border-color:var(--line2);background:var(--bg);border-radius:14px}
.wom-app .modal-bg{background:rgba(10,13,19,.46);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
.wom-app .modal{border-radius:18px;border-color:var(--line);box-shadow:var(--pop),var(--inset)}
.wom-app .toast{background:#1A2030;border-radius:12px;font-weight:500}
.wom-app .toast.bad{background:#C8475E}
.wom-app .chart .b1{fill:var(--brand)}
.wom-app .chart .b2{fill:var(--teal)}
.wom-app ::-webkit-scrollbar{width:10px;height:10px}
.wom-app ::-webkit-scrollbar-thumb{background:var(--line2);border-radius:10px;border:2px solid transparent;background-clip:content-box}
@media(max-width:900px){.wom-app .side.open{box-shadow:var(--pop)}}
@media(prefers-reduced-motion:reduce){.wom-app *,.wom-app *::before{transition:none!important;animation:none!important}}
@media print{.wom-app{background:#fff}.wom-app .card,.wom-app .kpi{box-shadow:none;background:#fff}}

/* searchable dropdowns: a long <select> opens a filter panel instead of the native list */
.wom-app .wom-ss{position:fixed;z-index:200;display:flex;flex-direction:column;min-width:200px;max-width:min(92vw,440px);background:var(--panel);border:1px solid var(--line);border-radius:14px;box-shadow:var(--pop);overflow:hidden}
.wom-app .wom-ss-q{border:0;border-bottom:1px solid var(--line);border-radius:0;box-shadow:none;min-height:40px;padding:8px 12px;font:inherit;font-size:13.5px;background:var(--panel);color:var(--ink);width:100%}
.wom-app .wom-ss-q:focus{outline:0;border-color:var(--line);box-shadow:none}
.wom-app .wom-ss-list{overflow-y:auto;max-height:268px;padding:6px}
.wom-app .wom-ss-o{padding:8px 10px;border-radius:10px;font-size:13.5px;color:var(--ink);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wom-app .wom-ss-o b{color:var(--brand);font-weight:600}
.wom-app .wom-ss-o.on{background:var(--hover)}
.wom-app .wom-ss-o.cur{background:var(--brand-soft);color:var(--brand);font-weight:500}
.wom-app .wom-ss-none{padding:14px 10px;font-size:13px;color:var(--muted);text-align:center}

/* sidebar: a group with sub pages (WTP) is a dropdown; its pages show only while it is open */
.wom-app .nav .par{width:100%;margin:0;padding:9px 10px;border:0;border-radius:12px;background:none;font:inherit;font-size:13.5px;font-weight:500;color:var(--ink2);text-align:left;cursor:pointer;transition:background .18s var(--ease),color .18s var(--ease)}
.wom-app .nav .par:hover{background:var(--brand-soft);color:var(--ink)}
.wom-app .nav .par.on,.wom-app .nav .par.on:hover{color:var(--brand)}
.wom-app .nav .par>svg:last-child{margin-left:auto;width:15px;height:15px;opacity:.6;transition:transform .2s var(--ease)}
.wom-app .nav .par.open>svg:last-child{transform:rotate(180deg)}
.wom-app .nav a.sub.shut{display:none}

/* bill PDF pop-up: the months are a dropdown of checkboxes */
.wom-app .wom-md-b{display:flex;align-items:center;gap:8px;width:100%;min-height:38px;padding:8px 10px;border:1px solid var(--line2);border-radius:12px;background:var(--panel);box-shadow:var(--inset);font:inherit;font-size:14px;font-weight:450;color:var(--ink);text-align:left;cursor:pointer;transition:border-color .25s var(--ease),box-shadow .25s var(--ease)}
.wom-app .wom-md-b:focus-visible,.wom-app .wom-md-b[aria-expanded="true"]{outline:0;border-color:var(--brand);box-shadow:0 0 0 3px var(--brand-soft)}
.wom-app .wom-md-b span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wom-app .wom-md-b span.none{color:var(--muted)}
.wom-app .wom-md-b svg{flex:none;width:15px;height:15px;opacity:.6;transition:transform .2s var(--ease)}
.wom-app .wom-md-b[aria-expanded="true"] svg{transform:rotate(180deg)}
.wom-app .wom-md-p{position:fixed;z-index:200;display:flex;flex-direction:column;background:var(--panel);border:1px solid var(--line);border-radius:14px;box-shadow:var(--pop);overflow:hidden}
.wom-app .wom-md-p[hidden]{display:none}
.wom-app .wom-md-p #bPms{overflow-y:auto;max-height:240px;padding:2px 6px 6px}
.wom-app .wom-md-o{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;font-size:13.5px;color:var(--ink);cursor:pointer}
.wom-app .wom-md-o:hover{background:var(--hover)}
.wom-app .wom-md-all{margin:6px 6px 2px;font-weight:600}
.wom-app .wom-md-all[hidden]{display:none}
/* pump running: pump tiles, running = green */
.wom-app .pu-now{display:flex;align-items:center;gap:8px;margin-bottom:12px}
.wom-app .pu-now::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor;flex:none}
.wom-app .pu-off{background:var(--soft);color:var(--muted)}
.wom-app .pu-grid{display:grid;grid-template-columns:repeat(var(--pu-n),minmax(0,1fr));gap:12px 10px;align-items:end}
.wom-app .pu-grid>.pu-tile,.wom-app .pu-grid>.pu-kw{align-self:stretch}
.wom-app .pu-grid>.pu-c1{grid-column:1}
.wom-app .pu-kw{display:flex;flex-direction:column;justify-content:center;gap:3px;padding:14px 16px;border-radius:14px;background:var(--brand-soft);color:var(--brand)}
.wom-app .pu-kw small{font-size:12px;font-weight:500}
.wom-app .pu-kw b{font-size:17px;font-weight:600}
.wom-app .pu-kw.bad{background:var(--bad-soft);color:var(--bad)}
@media(max-width:760px){.wom-app .pu-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.wom-app .pu-grid>.pu-c1{grid-column:auto}}
.wom-app .pu-tile{position:relative;display:flex;flex-direction:column;gap:3px;padding:14px 16px;border:1.5px solid var(--line2);border-radius:14px;background:var(--panel);cursor:pointer;user-select:none;transition:border-color .15s var(--ease),background .15s var(--ease)}
.wom-app .pu-tile:hover{border-color:var(--ok)}
.wom-app .pu-tile input{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}
.wom-app .pu-tile b{font-size:17px;font-weight:600;color:var(--ink)}
.wom-app .pu-tile span{font-size:12.5px;color:var(--muted)}
.wom-app .pu-tile i{position:absolute;top:12px;right:12px;font-style:normal;font-size:11px;font-weight:600;color:var(--muted)}
/* running = solid deep green; ticked to start = same green with a dashed ring; unticked to stop = solid deep red (text in the page colour: white on light, dark on dark) */
.wom-app .pu-tile.on{border-color:transparent;background:var(--ok);background:color-mix(in srgb,var(--ok) 85%,#000);box-shadow:0 6px 16px rgba(21,145,106,.30)}
.wom-app .pu-tile.on b,.wom-app .pu-tile.on span,.wom-app .pu-tile.on i{color:var(--panel)}
.wom-app .pu-tile.on span{opacity:.9}

.wom-app .pu-tile.chg:not(.on){border-color:transparent;background:var(--bad);background:color-mix(in srgb,var(--bad) 85%,#000);box-shadow:0 6px 16px rgba(200,71,94,.30)}
.wom-app .pu-tile.chg:not(.on) b,.wom-app .pu-tile.chg:not(.on) span,.wom-app .pu-tile.chg:not(.on) i{color:var(--panel)}
.wom-app .pu-tile:has(input:focus-visible){outline:2px solid var(--brand);outline-offset:2px}
.wom-app .pu-tile.dis{opacity:.4;cursor:not-allowed}
.wom-app .pu-tile.dis:hover{border-color:var(--line2)}
/* five cards in a row */
.wom-app .k5{grid-template-columns:repeat(5,minmax(0,1fr))}
@media(max-width:1300px){.wom-app .k5{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:800px){.wom-app .k5{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:520px){.wom-app .k5{grid-template-columns:1fr}}
/* a card that opens a list */
.wom-app .kpi[data-open]{cursor:pointer}
.wom-app .kpi[data-open]:hover,.wom-app .kpi[data-open]:focus-visible{border-color:var(--brand)}
.wom-app .kpi[data-open] .l::after{content:" →";color:var(--brand)}
/* a table that wraps to the page width (no side scroll on a computer) */
.wom-app .t.fit{width:100%}
.wom-app .t.fit th,.wom-app .t.fit td{white-space:normal;overflow-wrap:anywhere;padding:9px 7px;font-size:12.5px;vertical-align:top}
.wom-app .t.fit th{font-size:10.5px;letter-spacing:.04em}
.wom-app .t.fit td:first-child{white-space:normal}
`;
const WOM_HTML = `<div class="app">
  <aside class="side" id="side">
    <div class="brand"><div class="logo" id="logo"></div><div><b>Water Supply O&amp;M</b><small id="womProj"></small></div></div>
    <nav class="nav" id="nav"></nav>
  </aside>
  <div class="scrim" id="scrim"></div>
  <main class="main">
    <header class="top">
      <button class="burger" id="burger" aria-label="Menu">☰</button>
      <div><div class="crumb" id="crumb"></div><h1 id="title"></h1></div>
      <div class="top-r"><span class="chip" id="womUser"></span><a class="btn sm ghost" href="/app">Desk</a></div>
    </header>
    <section id="view"></section>
  </main>
</div>
<div class="toast" id="toast" role="status"></div>`;

function womApp(ROOT,BOOT,API){
'use strict';
/* ============ utilities ============ */
const $=(s,r=ROOT)=>r.querySelector(s), $$=(s,r=ROOT)=>Array.from(r.querySelectorAll(s));
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N=v=>{const x=parseFloat(v);return isFinite(x)?x:0};
const has=v=>v!==''&&v!=null&&isFinite(parseFloat(v));
const fmt=(n,d=0)=>isFinite(n)?Number(n).toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
/* A figure in a box reads the way it reads in the list: 1,36,17,801. The box keeps the commas, the
   save takes them out, so only digits ever reach the server. The decimals a figure already has are
   kept as they are - 0.992 stays 0.992, 11170.87 stays 11,170.87 - nothing is rounded away. */
const numTxt=v=>{const t=String(v==null?'':v).replace(/,/g,'').trim();
  if(t===''||!isFinite(t))return t;
  return fmt(Number(t),Math.min((t.split('.')[1]||'').length,6))};
const numRaw=v=>String(v==null?'':v).replace(/,/g,'').trim();
/* Tidy the commas when he leaves the box, never while he is still typing in it. */
function numBind(root,keys){(keys||[]).forEach(k=>{const e=$('[data-k="'+k+'"]',root);
  if(e)e.addEventListener('blur',()=>{e.value=numTxt(e.value)})})}
const numOut=(vals,keys)=>{const o=Object.assign({},vals);(keys||[]).forEach(k=>{if(k in o)o[k]=numRaw(o[k])});return o};
const inr=(n,d=0)=>'₹'+fmt(n,d);
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const a=s.split('-').map(Number);return new Date(a[0],a[1]-1,a[2])};
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return iso(d)};
const diffDays=(a,b)=>Math.round((parse(b)-parse(a))/86400000);
const TODAY=iso(new Date());
let ENTRY_DATE=TODAY;
// back-dating follows WOM Settings “Back-dated entry allowed (days)”, the same rule the phone app uses:
// below zero means no limit, 0 means today only, and a manager is never limited
const backDays=()=>{const v=SET_F.back_entry_days;return has(v)?N(v):-1};
const backMin=()=>{const d=backDays();return BOOT.can_manage||d<0?'':addDays(TODAY,-d)};
const canBackDate=()=>!!BOOT.can_manage||backDays()!==0;
const dateInput=id=>'<input type="date" class="wom-entry-date"'+(id?' id="'+id+'"':'')+' value="'+ENTRY_DATE+'" max="'+TODAY+'"'+(backMin()?' min="'+backMin()+'"':'')+(canBackDate()?'':' readonly')+' aria-label="Entry date">';
const dateChip=()=>canBackDate()?'<label class="b '+(ENTRY_DATE===TODAY?'ok':'warn')+' wom-date-chip">'+(ENTRY_DATE===TODAY?'Date':'Back date')+' '+dateInput()+'</label>':'<span class="b ok">Current date · '+dmy(TODAY)+'</span>';
const dayWord=d=>d===TODAY?'today':dmy(d);
const dmy=s=>{if(!s)return '—';const a=s.split('-');return a[2]+'-'+a[1]+'-'+a[0]};
const mk=s=>s.slice(0,7);
const daysIn=ym=>{const a=ym.split('-').map(Number);return new Date(a[0],a[1],0).getDate()};
const monthName=ym=>{const a=ym.split('-').map(Number);return new Date(a[0],a[1]-1,1).toLocaleString('en-GB',{month:'short',year:'numeric'})};
const sum=(a,f)=>a.reduce((s,x)=>s+(f?f(x):x),0);
const sortBy=(arr,k)=>arr.slice().sort((a,b)=>a[k]<b[k]?-1:a[k]>b[k]?1:0);
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const ICONS={
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  layers:'<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
  drop:'<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
  filter:'<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  box:'<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
  pin:'<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  gauge:'<circle cx="12" cy="12" r="10"/><path d="M12 12l4-4"/><path d="M7 16h.01M12 6v.01M17 16h.01"/>',
  press:'<path d="M3.34 19a10 10 0 1 1 17.32 0"/><path d="M12 14l4-4"/>',
  zap:'<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  chat:'<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  card:'<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>',
  bars:'<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  camera:'<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  chev:'<polyline points="6 9 12 15 18 9"/>'
};
const ic=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONS[n]||'')+'</svg>';
let toastT;
function toast(m,bad){const t=$('#toast');t.textContent=m;t.className='toast show'+(bad?' bad':'');clearTimeout(toastT);toastT=setTimeout(()=>t.className='toast',3400)}

/* ============ contract constants (from the PDF and the site discussions) ============ */
const C=Object.assign({},Object.fromEntries(Object.entries(BOOT.settings||{}).filter(e=>e[1]!=null)));
// settings read from the Setup form list, so a new WOM Settings field reaches the page without a server change
const SET_F=Object.fromEntries([].concat.apply([],(BOOT.settings_form||[]).map(s=>s.fields)).map(x=>[x.f,x.value]));
if(has(SET_F.complaint_deduction_percent))C.compPct=N(SET_F.complaint_deduction_percent);

/* ============ master data ============ */
/* zone-wise flow chain, meters and village list from "FM Mapping.xlsx" (sheet Nov 2025) */
const FM=BOOT.fm;
const normName=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
const titleCase=s=>String(s||'').replace(/\s+/g,' ').trim().replace(/\b([a-z])/g,(m,c)=>c.toUpperCase());
const GP_OF=BOOT.gp||{};
const ZONES=FM.zones;                       // 21 zones: {z, name}
const NODES=FM.nodes;                       // chain nodes: {id, lv, zone, village, meter, minus:[{id, t:'kl'|'sup'}]}
const NODE_BY={};NODES.forEach(n=>NODE_BY[n.id]=n);
const METER_ZONE={};NODES.forEach(n=>{if(METER_ZONE[n.meter]==null)METER_ZONE[n.meter]=n.zone});
const NET=FM.meters.map(m=>Object.assign({},m,{zone:METER_ZONE[m.key],exKL:(m.end-m.start)*m.mf})); // 50 bulk + 16 OHT + 40 village meters
const NET_BY={},NET_IX={};NET.forEach((m,i)=>{NET_BY[m.key]=m;NET_IX[m.key]=i});
// a chain meter that is not active in the master (not in use) gives 0 KL
const OFF_M=new Set(NODES.map(n=>n.meter).filter(k=>k&&!NET_BY[k]));
const mShortK=k=>NET_BY[k]?mShort(NET_BY[k]):k;
const mLabel=m=>m.kind==='bwm'?'No. '+m.no+' ('+m.loc+')':m.kind==='oht'?m.key+' ('+m.loc+')':m.label;
const mShort=m=>m.kind==='bwm'?'No. '+m.no:m.kind==='oht'?m.key:m.label;
const VILLAGES=FM.villages.map((v,i)=>({id:'V'+pad(i+1),sr:v.sr,name:titleCase(v.name),key:normName(v.name),gp:GP_OF[normName(v.name)]||'—',block:v.block||'',hsc:v.hsc,pop:v.census,pc:v.coverage,exKL:v.exKL,
  zones:Array.from(new Set(NODES.filter(n=>normName(n.village)===normName(v.name)).map(n=>n.zone)))}));
// supplied to a village = its meter's KL − the meters after it (as written in the sheet); village KL = sum over every place it appears
function chainCalc(kl){const s={};
  const sup=id=>{if(id in s)return s[id];const n=NODE_BY[id];if(!n)return 0;const own=OFF_M.has(n.meter)?0:kl[n.meter];if(own==null)return (s[id]=null);let t=own;
    for(const x of n.minus){const m=NODE_BY[x.id];if(!m)continue;const val=x.t==='kl'?(OFF_M.has(m.meter)?0:kl[m.meter]):sup(x.id);if(val==null)return (s[id]=null);t-=val}return (s[id]=t)};
  NODES.forEach(n=>sup(n.id));const vk={};NODES.forEach(n=>{const k=normName(n.village);if(!(k in vk))vk[k]=0;vk[k]=vk[k]==null||s[n.id]==null?null:vk[k]+s[n.id]});return {sup:s,vk}}
const EXCEL_KL={};NET.forEach(m=>EXCEL_KL[m.key]=m.exKL);
const FM_DAY=(function(){const r=chainCalc(EXCEL_KL);return sum(VILLAGES,v=>r.vk[v.key]||0)/FM.days})(); // KL per day in the sheet
const PRESENT_POP_ALL=sum(VILLAGES,v=>v.hsc*5);
const RAW_METERS=BOOT.raw_meters;
const RAWN=()=>RAW_METERS.length+' meter'+(RAW_METERS.length===1?'':'s');
const CW_METERS=BOOT.cw_meters;
const CHEM_DEFAULT=BOOT.db.chems;
let CHEMS=CHEM_DEFAULT; // replaced by the saved chemical master (db.chems) once data is loaded
const vById=id=>VILLAGES.find(v=>v.id===id);
// a complaint's village: from the village list, or (a village outside the 78, Sr. 79 onwards) the name the server sends with it
const cVil=c=>vById(c.vid)||{name:c.vname||'—',gp:c.vgp||'—',block:c.vblock||'',out:1};
const vByName=n=>{n=String(n||'').toLowerCase().replace(/\s+/g,'');return VILLAGES.find(v=>v.name.toLowerCase().replace(/\s+/g,'')===n)};
const PRESENT_POP=PRESENT_POP_ALL;

/* ============ quality rules (demo thresholds — confirm against the contract) ============ */
const LIM=k=>has(C[k])?N(C[k]):null; // a limit from WOM Settings; an empty one is not checked
const rng=(a,b)=>[a,b].filter(x=>x!=null).join('–');
function judgeWQ(x,isRaw){ // WTP water quality against the limits in WOM Settings
  x=x||{};if(!has(x.ph)&&!has(x.tu)&&!has(x.cl))return {level:'mute',text:'—'};
  const iss=[];let level='ok';const bad=t=>{iss.push(t);level='bad'},warn=t=>{iss.push(t);if(level==='ok')level='warn'};
  const p0=LIM(isRaw?'rawPhMin':'clearPhMin'),p1=LIM(isRaw?'rawPhMax':'clearPhMax');
  if(has(x.ph)&&((p0!=null&&N(x.ph)<p0)||(p1!=null&&N(x.ph)>p1)))(isRaw?warn:bad)((isRaw?'raw water ':'')+'pH outside '+rng(p0,p1));
  if(!isRaw){const tw=LIM('tuWarn'),tm=LIM('tuMax'),c0=LIM('clMin'),c1=LIM('clMax');
    if(has(x.tu)){if(tm!=null&&N(x.tu)>tm)bad('turbidity above '+tm+' NTU');else if(tw!=null&&N(x.tu)>tw)warn('turbidity above '+tw+' NTU')}
    if(has(x.cl)){if(c0!=null&&N(x.cl)<c0)bad('chlorine below '+c0+' ppm — alarm');else if(c1!=null&&N(x.cl)>c1)warn('chlorine above '+c1+' ppm')}}
  return iss.length?{level,text:iss.join('; ')}:{level:isRaw?'info':'ok',text:isRaw?'Raw water recorded':'Within limits'}}
function judgeC(cl,p){ // consumer tap: residual chlorine (WOM Settings) and pressure
  const iss=[];let level='ok';const c0=LIM('tapClMin'),c1=LIM('tapClMax');
  if(has(cl)){if(c0!=null&&N(cl)<c0){iss.push('chlorine below '+c0+' ppm');level='bad'}else if(c1!=null&&N(cl)>c1){iss.push('chlorine above '+c1+' ppm');level='warn'}}
  if(has(p)&&N(p)<db.cfg.pl){iss.push('pressure below '+db.cfg.pl+' m');level='bad'}
  return {level,text:iss.length?iss.join('; '):'OK'}}
const clLowTap=cl=>has(cl)&&LIM('tapClMin')!=null&&N(cl)<LIM('tapClMin');
const clRemark=cl=>clLowTap(cl)?'Residual chlorine below '+LIM('tapClMin')+' ppm':'Found ok as per IS 10500-2012';
/* ============ demo data (up to yesterday; today is left for entry) ============ */
/* ============ data: loaded from the server; save() sends back only what changed ============ */
let db=BOOT.db;db.wq=db.wq||[];db.pbill=db.pbill||{};db.ctest=db.ctest||[];
// records that are only ever added (each save is a new record); the server answers with their names
const SY_NEW={stock:e=>({date:e.date,chem:e.chem,type:e.type,qty:e.qty,ref:e.ref,remarks:e.remarks}),wq:e=>({date:e.date,time:e.time,r:e.r,c:e.c,by:e.by,remarks:e.remarks}),
  ctest:e=>({date:e.date,time:e.time,village:e.village,by:e.by,remarks:e.remarks,rows:e.rows})};
const SY={snap:null,busy:Promise.resolve()};
function snapOf(){const o={},put=(c,k,v)=>o[c].set(k,JSON.stringify(v));
  ['raw','wtp','power','complaints','chems','flow','sheets','pbill','cfg'].forEach(c=>o[c]=new Map());
  db.raw.forEach(e=>put('raw',e.date+'|'+e.meter,e));
  db.wtp.forEach(e=>put('wtp',e.date,e));
  db.power.forEach(e=>put('power',e.date+'|'+e.site,e));
  db.complaints.forEach(e=>put('complaints',e.id,e));
  db.chems.forEach(e=>put('chems',e.id,e));
  Object.keys(db.flow).forEach(d=>Object.keys(db.flow[d]).forEach(k=>put('flow',d+'|'+k,db.flow[d][k])));
  Object.keys(db.sheets).forEach(k=>put('sheets',k,db.sheets[k]));
  Object.keys(db.pbill).forEach(k=>put('pbill',k,db.pbill[k]));
  put('cfg','cfg',db.cfg);return o}
const SY_REC={
  raw:k=>db.raw.find(e=>e.date+'|'+e.meter===k),
  wtp:k=>db.wtp.find(e=>e.date===k),
  power:k=>db.power.find(e=>e.date+'|'+e.site===k),
  complaints:k=>db.complaints.find(e=>e.id===k),
  chems:k=>db.chems.find(e=>e.id===k),
  flow:k=>{const i=k.indexOf('|'),d=k.slice(0,i),m=k.slice(i+1);return Object.assign({date:d,key:m},db.flow[d][m])},
  sheets:k=>db.sheets[k],
  pbill:k=>Object.assign({ym:k},db.pbill[k])};
function save(){const now=snapOf(),ch={};let n=0;
  Object.keys(now).forEach(c=>{const keys=[];now[c].forEach((j,k)=>{if(SY.snap[c].get(k)!==j)keys.push(k)});
    if(keys.length){ch[c]=c==='cfg'?db.cfg:keys.map(SY_REC[c]);n+=keys.length}});
  Object.keys(SY_NEW).forEach(c=>{const st=db[c].filter(e=>!e.name&&!e._sent);if(!st.length)return;
    st.forEach(e=>{e._cid=e._cid||Math.random().toString(36).slice(2);e._sent=1});ch[c]=st.map(e=>Object.assign(SY_NEW[c](e),{_cid:e._cid}));n+=st.length});
  if(!n)return;SY.snap=now;
  SY.busy=SY.busy.then(()=>API.call('sync',{changes:JSON.stringify(ch)}))
    .then(r=>{Object.keys(SY_NEW).forEach(c=>(r&&r[c]||[]).forEach(x=>{const e=db[c].find(s=>s._cid===x.cid);if(e){e.name=x.name;delete e._cid;delete e._sent}}))})
    .catch(()=>{toast('Not saved on the server — the screen reloads with the saved data.',1);setTimeout(()=>API.reload&&API.reload(),1500)})}
SY.snap=snapOf();
CHEMS=db.chems;

/* ============ analysis helpers (mirror the PDF annexures) ============ */
const dayKL=(list,date)=>sum(list.filter(e=>e.date===date),e=>N(e.kl));
function latestDate(){const ds=db.raw.map(e=>e.date).sort();return ds.length?ds[ds.length-1]:addDays(TODAY,-1)}
function monthsWithData(){const s=new Set(db.raw.map(e=>mk(e.date)));let d=mk(TODAY)+'-01';for(let i=0;i<12;i++){s.add(mk(d));d=mk(addDays(d,-1))+'-01'}return Array.from(s).sort()}
function prevRaw(mid,date){const a=sortBy(db.raw.filter(e=>e.meter===mid&&e.date<date),'date');return a.length?a[a.length-1].curr:null}
function avgRaw(n){const ds=Array.from(new Set(db.raw.map(e=>e.date))).sort().slice(-n);return ds.length?sum(ds,d=>dayKL(db.raw,d))/ds.length:0}
function avgMeter(mid,n){const a=sortBy(db.raw.filter(e=>e.meter===mid),'date').slice(-n);return a.length?sum(a,e=>e.kl)/a.length:0}
function prevCW(mid,date){const a=sortBy(db.wtp.filter(e=>e.meter===mid&&e.date<date&&has(e.end)),'date');return a.length?a[a.length-1].end:null}
function lastReading(mid,before){let best=null;const ds=Object.keys(db.flow).filter(d=>d<before).sort().reverse();for(const d of ds){const x=db.flow[d][mid];if(x){best={d,v:x.e,from:'daily'};break}}
  Object.values(db.sheets||{}).forEach(s=>{const x=s.r[mid];if(x&&has(x.e)&&s.t<before&&(!best||s.t>=best.d))best={d:s.t,v:x.e,from:'sheet'}});return best}
function prevFlow(mid,date){const x=lastReading(mid,date);return x?x.v:null}
const lossPct=(raw,clear)=>raw>0&&clear!=null?(raw-clear)/raw*100:null;
const _chain={};let _chainVer=0;
function chainChanged(){_chainVer++}
function dayChain(date){const k=date+'|'+_chainVer;if(_chain[k])return _chain[k];const fl=db.flow[date]||{},kl={};
  NET.forEach(m=>{const x=fl[m.key];kl[m.key]=x?(x.e-x.s)*m.mf:null});const r=chainCalc(kl);r.kl=kl;return (_chain[k]=r)}
function villageKL(vid,date){const v=vById(vid),r=dayChain(date),x=r.vk[v.key];return x===undefined?null:x}
function monthData(ym){
  const inM=e=>mk(e.date)===ym;
  const raw=db.raw.filter(inM),wtp=sortBy(db.wtp.filter(e=>inM(e)&&N(e.kl)>0),'date'),pw=db.power.filter(inM);
  const o={ym,raw,wtp,pw,rawKL:sum(raw,e=>e.kl),wtpKL:sum(wtp,e=>e.kl),kwh:sum(pw,e=>e.kwh),
    wtpStart:wtp.length?wtp[0].start:0,wtpEnd:wtp.length?wtp[wtp.length-1].end:0,
    rawDays:new Set(raw.map(e=>e.date)).size,wdays:wtp.length,vd:{},vkl:{},vpf:{}};
  Object.keys(db.flow).filter(d=>mk(d)===ym).forEach(d=>VILLAGES.forEach(v=>{const k=villageKL(v.id,d);if(k!=null&&k>0){o.vd[v.id]=(o.vd[v.id]||0)+1;o.vkl[v.id]=(o.vkl[v.id]||0)+k}}));
  const pf={};db.ctest.filter(inM).forEach(t=>(t.rows||[]).forEach((x,i)=>{const vm=vByName(x.village||t.village);if(vm&&has(x.p)&&N(x.p)<db.cfg.pl)(pf[vm.id]=pf[vm.id]||new Set()).add(normName(x.name)||t.date+'|'+i)}));
  Object.keys(pf).forEach(k=>o.vpf[k]=pf[k].size);
  o.ohtKL=sum(Object.values(o.vkl));o.ohtSrc='daily';
  return o}
// round to paise the way the bill sheet does (cols 7, 9 and 11 are rounded before the next step)
const r2=x=>Math.round(+(x*100).toPrecision(12))/100;
// Annexure O4 columns for one month (c4…c12 = PDF column numbers); b replaces the saved electricity bill while it is being typed
function powerMonth(ym,md,b){md=md||monthData(ym);b=b||(db.pbill||{})[ym]||null;
  const days=md.wdays,c4=md.rawKL/1000,c5=md.ohtKL/1000,c6=Math.min(c4,c5),c7=r2((C.kwhPerMLD||0)*c6),c8=r2(Math.min(b?N(b.fixed):0,(C.fixedKwhDay||0)*days)),c9=r2(c7+c8),
    c10=b?N(b.kwh):md.kwh,c11=r2(Math.max(0,c10-c9)),rate=b&&N(b.rate)?N(b.rate):db.cfg.unit,c12=c11*rate,sur=b?N(b.sur):0,pf=b?N(b.pf):0,other=b?N(b.other):0;
  return {b,days,c4,c5,c6,c7,c8,c9,c10,c11,rate,c12,sur,pf,other,total:c12+sur+pf+other}}
// intake EMF start / end of a month (summed over the intake meters)
const intakeSE=ym=>{let s=0,e=0;RAW_METERS.forEach(m=>{const a=sortBy(db.raw.filter(x=>x.meter===m.id&&mk(x.date)===ym),'date');if(a.length){s+=N(a[0].prev);e+=N(a[a.length-1].curr)}});return {s,e}};
// UFW remark: the days of the month with no intake reading
function missingRemark(ym){const last=ym===mk(TODAY)?+TODAY.slice(8):daysIn(ym),miss=[],rg=[];
  for(let d=1;d<=last;d++){const ds=ym+'-'+pad(d);if(!db.raw.some(e=>e.date===ds))miss.push(ds)}
  miss.forEach(d=>{const r=rg[rg.length-1];if(r&&addDays(r[1],1)===d)r[1]=d;else rg.push([d,d])});
  return miss.length?'Intake reading not entered for '+miss.length+' day'+(miss.length>1?'s':'')+' ('+rg.map(r=>r[0]===r[1]?dmy(r[0]):dmy(r[0])+' to '+dmy(r[1])).join(', ')+')':''}
function villageRows(ym,md,cpct){
  const dim=daysIn(ym),pct=has(cpct)?N(cpct):LIM('compPct'),evs={};db.complaints.forEach(c=>{if(c.res&&mk(c.res)===ym&&events(c))evs[c.vid]=(evs[c.vid]||0)+1});  // a complaint belongs to the month it was resolved in
  return VILLAGES.map(v=>{const days=md.vd[v.id]||0,elig=days>0&&LIM('minCoverage')!=null&&v.pc>=LIM('minCoverage'),amt=elig?C.monthlyOM*(days/dim)*(v.pop/C.totalPop)*(v.pc/100):0,kl=md.vkl[v.id]||0,present=v.hsc*5;
    return {v,days,pc:v.pc,elig,present,minKL:present*C.lpcdMin/1000,kl,lpcd:days?kl*1000/present/days:0,pf:md.vpf[v.id]||0,amt,pAmt:amt&&v.hsc?Math.round((md.vpf[v.id]||0)/(v.hsc*5)*amt):0,ev:evs[v.id]||0,cAmt:amt&&pct?Math.round(Math.min(amt,(evs[v.id]||0)*amt*pct/100)):0}})}
const guarKwh=(rawKL,wtpKL)=>C.kwhPerMLD*Math.min(rawKL,wtpKL)/1000;
function core(i){ // pure bill maths — same formulas as the PDF (Annexures O2, O4, 1)
  const o={},allow=i.allow==null?C.ufwAllow:i.allow;o.lpcd=i.presentPop&&i.days?i.rawKL*1000/i.presentPop/i.days:0;
  // UFW % (Annexure O2 col. 10) = (raw water drawn − water filled in all OHT incl. bulk supply) ÷ raw water drawn × 100, to 2 decimals as printed
  // (a month with no flow-meter reading has no OHT figure: UFW is not worked out, so nothing is deducted for it)
  o.ufwPct=i.rawKL>0&&i.ohtKL>0?r2(Math.max(0,(i.rawKL-i.ohtKL)/i.rawKL*100)):0;o.ufwAfter=Math.max(0,r2(o.ufwPct-allow));o.ufwAmt=i.gross*o.ufwAfter/100;
  o.guar=guarKwh(i.rawKL,i.ohtKL!=null?i.ohtKL:i.wtpKL)+(i.fixedKwh||0);o.excess=Math.max(0,i.actualKwh-o.guar);o.powerAmt=o.excess*i.rate+(i.pfAdj||0);
  o.net=i.gross-i.slbm-o.ufwAmt-o.powerAmt;o.gstAmt=o.net*C.gst/100;o.payable=o.net+o.gstAmt;return o}
const events=c=>c.type!=='G'?0:(diffDays(c.recv,c.res||TODAY)>C.slaDays?1:0);
const isOpen=c=>c.status==='Open'||c.status==='Assigned';
const overdueOpen=()=>db.complaints.filter(c=>isOpen(c)&&events(c)).length;
// WTP chemical stock: receipts from Chemical Stock, consumption from WTP Daily Entry → Chemical dosing
function consumed(chem,date){return sum(db.wtp.filter(w=>w.date===date),w=>sum((w.dosing||[]).filter(x=>x.chem===chem),x=>N(x.qty)))}
function ledger(chem){const c=CHEMS.find(x=>x.id===chem),ds=new Set();
  db.wtp.forEach(w=>{if((w.dosing||[]).some(x=>x.chem===chem&&N(x.qty)))ds.add(w.date)});db.stock.forEach(s=>{if(s.chem===chem)ds.add(s.date)});
  let bal=c.open;return Array.from(ds).sort().map(d=>{const rec=sum(db.stock.filter(s=>s.chem===chem&&s.date===d),s=>s.type==='Adjustment (−)'?-N(s.qty):N(s.qty)),con=consumed(chem,d),o=bal;bal=o+rec-con;return {date:d,open:o,rec,con,close:bal}})}
const stockNow=chem=>{const l=ledger(chem);return l.length?l[l.length-1].close:CHEMS.find(x=>x.id===chem).open};
function useAvg(chem){const ds=Array.from(new Set(db.wtp.map(w=>w.date))).sort().slice(-7);return ds.length?sum(ds,d=>consumed(chem,d))/ds.length:0}

/* ============ UI primitives ============ */
const badge=(t,c)=>'<span class="b '+(c||'mute')+'">'+esc(t)+'</span>';
/* The source shown under a complaint ID, squeezed onto one line: a source of two or more words
   becomes its letters - CM Helpline -> CMHL, Village visit -> VLVS - while a one-word source
   (Phone) is left as it is. The full wording stays in the tooltip. Nothing is listed here: the
   short form is worked out from whatever the source says. */
const srcShort=v=>{const t=String(v||'').trim();if(!t||t.indexOf(' ')<0)return t;
  return t.split(/\s+/).map(w=>{const c=w.replace(/[^A-Za-z]/g,'');if(!c)return '';
    if(c===c.toUpperCase())return c;                                  // CM, PHED - kept whole
    const rest=c.slice(1).replace(/[aeiou]/gi,'');                    // first letter, then the first consonant after it
    return (c[0]+(rest[0]||'')).toUpperCase()}).join('')};
// rows a page in every list (10 / 25 / 50 / 100, chosen under a list and remembered); page:0 = not paged
const PG_SIZES=[10,25,50,100];let PG=(()=>{try{const n=+localStorage.getItem('wom.pg');return PG_SIZES.indexOf(n)>=0?n:10}catch(e){return 10}})();
const pgSticky=r=>!!r&&(r._tot||r.tot||/\btot\b/.test(r._cls||''));  // total rows stay on every page
// rows → <tbody> rows with data-pg (rows of a form with inputs are not paged)
function pgRows(rows,rowHTML,on){const body=rows.map(r=>rowHTML(r,'')),size=on&&!/<(input|select|textarea)\b/.test(body.join(''))?PG:0;let k=0;
  const html=rows.map((r,i)=>{if(!size||pgSticky(r))return body[i];const j=k++;return rowHTML(r,' data-pg="'+Math.floor(j/size)+'"'+(j>=size?' hidden':''))}).join('');
  return {html,pager:size&&k>PG_SIZES[0]?pagerHTML(0,Math.ceil(k/size),k,size):''}}
function table(cols,rows,opt){opt=opt||{};
  // opt.ord names the filter bar above this list. The first column's heading is the switch:
  // one click turns the rows round, and the small arrow says which way they are running.
  const ordDesc=!opt.ord||rfDesc(opt.ord);
  if(opt.ord&&!ordDesc)rows=rows.slice().reverse();
  // the serial number always runs 1, 2, 3 down the page, whichever way the rows are turned
  if(opt.ord)rows.forEach((r,i)=>{if(r&&r._n!=null)r._n=i+1});
  if(!rows.length)return '<div class="empty">'+(opt.empty||'No records yet')+'</div>';
  // c.w sets that column's width; r._attr hangs attributes on the row (a row you can click)
  const b=pgRows(rows,(r,a)=>'<tr class="'+(r._cls||'')+'"'+a+(r._attr||'')+'>'+cols.map(c=>'<td class="'+(c.n?'n':'')+(c.cls?' '+c.cls(r):'')+'">'+c.f(r)+'</td>').join('')+'</tr>',opt.page!==0);
  return '<div class="tw'+(opt.max?' maxh':'')+'"><table class="t"><thead><tr>'+cols.map((c,ci)=>{const so=!!opt.ord&&ci===0;
    return '<th class="'+(c.n?'n':'')+(so?' so':'')+'"'+(c.w?' style="width:'+c.w+'"':'')+(so?' data-ord="'+opt.ord+'" title="Click to turn the list round"':'')+'>'+(c.hh||esc(c.h))+(so?' <span class="ar">'+(ordDesc?'\u2193':'\u2191')+'</span>':'')+'</th>'}).join('')+'</tr></thead><tbody>'+b.html+'</tbody></table></div>'+b.pager}
// pager under a paged table: first, last and the pages around the current one
// filters above the recent lists: date from / to (by default the 1st of this month to today) and up to two list-specific selects (x, y); a change redraws the list
function rfBar(id,sels,q){return '<div class="toolbar rf" id="'+id+'"><div class="fld"><label>From</label><input type="date" data-rf="from" max="'+TODAY+'" value="'+TODAY.slice(0,8)+'01"></div><div class="fld"><label>To</label><input type="date" data-rf="to" max="'+TODAY+'" value="'+TODAY+'"></div>'+
  (sels||[]).map((x,i)=>'<div class="fld"><label>'+esc(x.l)+'</label><select data-rf="'+(i?'y':'x')+'"><option value="">All</option>'+x.o.map(o=>'<option value="'+esc(o.v)+'">'+esc(o.l)+'</option>').join('')+'</select></div>').join('')+
  (q?'<div class="fld" style="min-width:230px;flex:1 1 230px"><label for="'+id+'Q">Search</label><input type="search" id="'+id+'Q" data-rf="q" placeholder="'+esc(typeof q==='string'?q:'Name, phone, ID, village\u2026')+'" autocomplete="off"></div>':'')+
  '<div class="fld"><button class="btn sm" type="button" data-rf="clear">Clear</button></div></div>'}
/* One box that looks through the whole row. Every word typed must turn up somewhere in it, in any
   order, so "ram simra" finds Ram of Simra Bhata. Case and spacing do not matter. */
const rfQ=id=>String(rfv(id,'q')||'').toLowerCase().split(/\s+/).filter(Boolean);
const rfHit=(words,hay)=>{if(!words.length)return true;hay=String(hay).toLowerCase();return words.every(w=>hay.indexOf(w)>=0)};
const rfv=(id,k)=>{const e=$('#'+id+' [data-rf="'+k+'"]');return e?e.value:''};
// Which way every list runs. Newest first until the man clicks a first column's heading, and
// the choice is kept for his next visit. RUNS holds each list's own redraw, so a click on one
// heading asks that one list to paint itself again and leaves the rest alone.
let ORD=(function(){try{return localStorage.getItem('wom.ord')==='asc'?'asc':'desc'}catch(e){return 'desc'}})();
const RUNS={};
const rfDesc=()=>ORD!=='asc';
function ordFlip(id){ORD=ORD==='asc'?'desc':'asc';try{localStorage.setItem('wom.ord',ORD)}catch(e){}
  const r=RUNS[id];if(r)r()}
// no From / To date = no data
const rfNoDates=id=>!rfv(id,'from')||!rfv(id,'to');
const rfEmpty=id=>rfNoDates(id)?'Pick the From and To dates':'Nothing matches the filter';
function rfRows(id,arr,dateOf,pred){if(rfNoDates(id))return [];let f=rfv(id,'from'),t=rfv(id,'to');if(f>t)[f,t]=[t,f];return arr.filter(e=>{const d=dateOf(e);return d>=f&&d<=t&&(!pred||pred(e))})}
function rfBind(id,run){const el=$('#'+id);if(!el)return;RUNS[id]=run;
  el.addEventListener('change',()=>run());
  // the search box filters while he types, a breath after the last letter
  let qt=null;el.addEventListener('input',e=>{if(!e.target.dataset||e.target.dataset.rf!=='q')return;
    clearTimeout(qt);qt=setTimeout(run,180)});
  el.addEventListener('click',e=>{if(e.target.dataset.rf!=='clear')return;$$('input[data-rf],select[data-rf]',el).forEach(x=>x.value='');run()})}
function pagerHTML(p,n,total,size){const nums=[];for(let i=0;i<n;i++){if(i===0||i===n-1||Math.abs(i-p)<=1)nums.push(i);else if(nums[nums.length-1]!=='…')nums.push('…')}
  return '<div class="pager" data-n="'+n+'" data-total="'+total+'" data-size="'+size+'"><span class="pg-info">'+(p*size+1)+'–'+Math.min(total,(p+1)*size)+' of '+total+'</span>'+
    '<button class="pg" type="button" data-go="'+(p-1)+'"'+(p?'':' disabled')+' aria-label="Previous page">‹</button>'+
    nums.map(i=>i==='…'?'<span class="pg-gap">…</span>':'<button class="pg'+(i===p?' on':'')+'" type="button" data-go="'+i+'"'+(i===p?' aria-current="page"':'')+'>'+(i+1)+'</button>').join('')+
    '<button class="pg" type="button" data-go="'+(p+1)+'"'+(p<n-1?'':' disabled')+' aria-label="Next page">›</button>'+
    '<select class="pg-size" aria-label="Rows per page">'+PG_SIZES.map(z=>'<option value="'+z+'"'+(z===size?' selected':'')+'>'+z+' / page</option>').join('')+'</select></div>'}
ROOT.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.pager button[data-go]');if(!b||b.disabled)return;
  const pg=b.closest('.pager'),tw=pg.previousElementSibling,p=+b.dataset.go,n=+pg.dataset.n;if(!tw||p<0||p>=n)return;
  $$('tbody tr[data-pg]',tw).forEach(tr=>tr.hidden=+tr.dataset.pg!==p);pg.outerHTML=pagerHTML(p,n,+pg.dataset.total,+pg.dataset.size)});
ROOT.addEventListener('change',e=>{const sel=e.target.closest&&e.target.closest('.pager select.pg-size');if(!sel)return;
  const pg=sel.closest('.pager'),tw=pg.previousElementSibling,size=+sel.value;if(!tw||PG_SIZES.indexOf(size)<0)return;PG=size;try{localStorage.setItem('wom.pg',String(size))}catch(x){}
  const trs=$$('tbody tr[data-pg]',tw);trs.forEach((tr,i)=>{tr.dataset.pg=Math.floor(i/size);tr.hidden=i>=size});pg.outerHTML=pagerHTML(0,Math.ceil(trs.length/size),trs.length,size)});
function arrTable(head,rows,opt){opt=opt||{};
  if(!rows.length)return '<div class="empty">No data for this selection</div>';
  const isNum=s=>typeof s==='number'||/^[\d,.\-₹% ]+$/.test(String(s));
  const b=pgRows(rows,(r,a)=>'<tr class="'+(r._tot?'tot':'')+'"'+a+'>'+r.map(c=>'<td class="'+(isNum(c)?'n':'')+'">'+(c&&c.html?c.html:esc(c))+'</td>').join('')+'</tr>',opt.page!==0);
  return '<div class="tw maxh"><table class="t"><thead><tr>'+head.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+b.html+'</tbody></table></div>'+b.pager}
// A time box: two dropdowns instead of the browser's clock picker. On a phone the wheel is a far
// bigger target for a finger, and because the hours run 00-23 there is no AM/PM half to leave on
// the wrong side - 11 in the morning can no longer be saved as 11 at night (user, 26-12-2026).
// The hidden input holds "HH:MM" and is what the rest of the page reads and writes, so nothing
// that used the old input had to change.
const TB_H=[],TB_M=[];
for(let i=0;i<24;i++)TB_H.push(('0'+i).slice(-2));
for(let i=0;i<60;i++)TB_M.push(('0'+i).slice(-2));
// "7:05", "07:05" and "07:05:00" all mean the same moment; a stored Time can arrive in any
// of those shapes, so take them all and hand back "HH:MM". Anything else gives an empty box.
const tbVal=v=>{const m=String(v==null?'':v).trim().match(/^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?$/);
  return m&&+m[1]<24?('0'+m[1]).slice(-2)+':'+m[2]:''};
function timeBox(attr,v,labelId,aria){v=tbVal(v);
  const o=(a,sel)=>'<option value=""'+(sel?'':' selected')+'>--</option>'+a.map(x=>'<option value="'+x+'"'+(x===sel?' selected':'')+'>'+x+'</option>').join('');
  const lab=aria?esc(aria)+' \u2014 ':'';
  return '<span class="tbox"><select class="tb-h"'+(labelId?' id="'+labelId+'"':'')+' aria-label="'+lab+'Hour">'+o(TB_H,v.slice(0,2))+'</select>'+
    '<b>:</b><select class="tb-m" aria-label="'+lab+'Minute">'+o(TB_M,v.slice(3,5))+'</select>'+
    '<input type="hidden" '+attr+' value="'+v+'"></span>'}
// a dropdown moved: write the hidden input, then tell whatever is listening that it changed
ROOT.addEventListener('change',e=>{const el=e.target;
  if(!el.classList||!(el.classList.contains('tb-h')||el.classList.contains('tb-m')))return;
  const b=el.closest('.tbox');if(!b)return;
  const hid=b.querySelector('input'),h=b.querySelector('.tb-h').value,m=b.querySelector('.tb-m').value;
  hid.value=h&&m?h+':'+m:'';
  hid.dispatchEvent(new Event('change',{bubbles:true}))});
// putting a time into a box from the code; the dropdowns follow
function tbSet(hid,v){if(!hid)return;v=tbVal(v);hid.value=v;
  const b=hid.closest&&hid.closest('.tbox');if(!b)return;
  b.querySelector('.tb-h').value=v.slice(0,2);b.querySelector('.tb-m').value=v.slice(3,5)}
// a click on a sortable heading turns that one list round
ROOT.addEventListener('click',e=>{const th=e.target&&e.target.closest&&e.target.closest('th[data-ord]');
  if(th)ordFlip(th.dataset.ord)});
function fieldHTML(f,val){
  if(f.sec)return '<div class="sec">'+esc(f.sec)+'</div>';
  const id='f_'+f.k,v=val==null?'':val;let c;
  if(f.t==='select')c='<select id="'+id+'" data-k="'+f.k+'">'+(f.blank===false?'':'<option value="">Select…</option>')+f.o.map(o=>{const ov=typeof o==='object'?o.v:o,ol=typeof o==='object'?o.l:o;return '<option value="'+esc(ov)+'"'+(String(ov)===String(v)?' selected':'')+'>'+esc(ol)+'</option>'}).join('')+'</select>';
  else if(f.t==='textarea')c='<textarea id="'+id+'" data-k="'+f.k+'" placeholder="'+esc(f.ph||'')+'">'+esc(v)+'</textarea>';
  else if(f.t==='calc')c='<input id="'+id+'" data-k="'+f.k+'" class="calc" readonly tabindex="-1" value="'+esc(v)+'" placeholder="Auto">';
  else if(f.t==='time')c=timeBox('data-k="'+f.k+'"',v,id,f.l);
  else c='<input id="'+id+'" data-k="'+f.k+'" type="'+(f.t||'text')+'"'+(f.step?' step="'+f.step+'"':'')+(f.min!=null?' min="'+f.min+'"':'')+(f.ro||f.lock?' readonly':'')+' value="'+esc(v)+'" placeholder="'+esc(f.ph||'')+'"'+(f.list?' list="'+f.list+'"':'')+'>';
  return '<div class="fld '+(f.w||'')+'"><label for="'+id+'">'+esc(f.l)+(f.req?' <i class="req">*</i>':'')+(f.t==='calc'?'<span class="auto">auto</span>':'')+(f.ro?'<span class="auto">fetched</span>':'')+(f.lock?'<span class="auto today">today only</span>':'')+'</label>'+c+(f.help?'<div class="help">'+f.help+'</div>':'')+'</div>'}
function mountForm(root,fields,init,hook){
  root.innerHTML='<div class="fgrid">'+fields.map(f=>fieldHTML(f,init&&init[f.k])).join('')+'</div>';
  const el=k=>$('[data-k="'+k+'"]',root);
  const api={refresh:()=>{if(hook)hook(api,null)},get:k=>el(k)?el(k).value:'',
    set:(k,v)=>{const e=el(k);if(!e)return;if(e.closest&&e.closest('.tbox'))tbSet(e,v);else e.value=v==null?'':v},
    vals:()=>{const o={};$$('[data-k]',root).forEach(e=>o[e.dataset.k]=e.value);return o},
    check:()=>{let ok=true;fields.forEach(f=>{if(f.req){const e=el(f.k),bad=!e.value;e.classList.toggle('err',bad);if(bad)ok=false}});return ok}};
  const run=ev=>{if(hook)hook(api,ev&&ev.target&&ev.target.dataset?ev.target.dataset.k:null);if(ev&&ev.target&&ev.target.classList)ev.target.classList.remove('err')};
  root.addEventListener('input',run);root.addEventListener('change',run);
  if(hook)hook(api,null);return api}
function head(id){return ''}
const todayNote='';
// The clock, and the time a dated entry opens with: what is already saved for that day, else the
// clock when the entry is for today, else blank - a back-dated entry must not be stamped with the
// time of day it happens to be typed. Left blank at save, the clock is used, as it always was.
const hmNow=()=>new Date().toTimeString().slice(0,5);
// The time the entry screens open at, as the office set it in WOM Settings ("Time the entry
// screens open with"). Nothing set there, or something that is not a time, falls back to the
// clock, so the screens keep working whatever is typed in the setup.
const defHM=()=>{const m=String(SET_F.default_entry_time||'').trim().match(/^(\d{1,2}):(\d{2})$/);
  return m&&+m[1]<24&&+m[2]<60?('0'+m[1]).slice(-2)+':'+m[2]:hmNow()};
const entryHM=(d,saved)=>saved||defHM();
function hint(el,msg,cls){el.innerHTML=msg?'<div class="hint '+cls+'">'+msg+'</div>':''}
function kpi(l,v,s,u){return '<div class="kpi"><div class="l">'+l+'</div><div class="v">'+v+(u?'<small>'+u+'</small>':'')+'</div><div class="s">'+(s||'&nbsp;')+'</div></div>'}
const ymOK=s=>/^\d{4}-(0[1-9]|1[0-2])$/.test(s||'')&&s<=mk(TODAY);
const monthInput=(id,sel)=>'<input type="month" id="'+id+'" value="'+sel+'" max="'+mk(TODAY)+'" placeholder="YYYY-MM" style="width:170px">';
function monthOptions(sel){return monthsWithData().map(m=>'<option value="'+m+'"'+(m===sel?' selected':'')+'>'+monthName(m)+'</option>').join('')}
function zoneOptions(sel){return ZONES.map(z=>{const n=Array.from(new Set(NODES.filter(x=>x.zone===z.z&&NET_BY[x.meter]).map(x=>x.meter))).length;return '<option value="'+z.z+'"'+(z.z===sel?' selected':'')+'>Zone '+z.z+' · '+esc(z.name)+' ('+n+' meters)</option>'}).join('')}
const vlist=()=>'<datalist id="vlist">'+VILLAGES.map(x=>'<option value="'+esc(x.name)+'">').join('')+'</datalist>';
// Inside the Android app (1.0.2 and later; also when this page sits in the app's Bill & Reports screen) there is no print
// window and no browser download: the app's WomNative plugin opens Android's print screen (Save as PDF) and saves Excel files.
const appNative=()=>{let C=null;try{C=(window.parent!==window&&window.parent.Capacitor)||window.Capacitor}catch(e){C=window.Capacitor}
  return C&&C.isNativePlatform&&C.isNativePlatform()&&C.isPluginAvailable&&C.isPluginAvailable('WomNative')?C.Plugins.WomNative:null};
// the app before 1.0.2 also opens this page inside itself, but cannot save files: say so instead of failing quietly
const oldApp=()=>{let C=null;try{C=(window.parent!==window&&window.parent.Capacitor)||window.Capacitor}catch(e){C=window.Capacitor}
  return !!(C&&C.isNativePlatform&&C.isNativePlatform())&&!appNative()};
const OLD_APP_MSG='Update the Water Supply O&M app (home screen → Download the update) to save PDFs and Excel files on the phone.';
// a print window: the browser's own, or in the app a stand-in that hands the finished page to the app's print screen
function popWin(){const NV=appNative();if(!NV&&oldApp())return {document:{open(){},write(){},close(){toast(OLD_APP_MSG,1)}},close(){},focus(){}};
  if(!NV)return window.open('','_blank');let buf='',done=false;
  const send=()=>{if(done)return;done=true;const t=document.createElement('textarea');t.innerHTML=(/<title>([^<]*)<\/title>/i.exec(buf)||[])[1]||'';
    const pg=((/@page\s*\{\s*size\s*:\s*([^;}]*)/i.exec(buf)||[])[1]||'').trim();
    Promise.resolve(NV.printHtml({html:buf,title:t.value,page:pg,base:location.origin+'/'})).catch(er=>toast((er&&er.message)||'The print screen could not be opened.',1))};
  return {document:{open(){buf=''},write(x){buf+=x},close:send},close(){done=true},focus(){}}}
// an Excel file (base64): a browser download, or in the app saved to the phone's Downloads and opened
function saveXlsx(b64,name){const NV=appNative(),mime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if(NV){Promise.resolve(NV.saveFile({data:b64||'',name:name+'.xlsx',mime})).then(r=>toast('Excel saved in '+((r&&r.where)||'Downloads')+(r&&r.opened?'':' — no app on this phone opens .xlsx')))
    .catch(er=>toast((er&&er.message)||'Excel could not be saved — try again.',1));return}
  if(oldApp()){toast(OLD_APP_MSG,1);return}
  const bin=atob(b64||''),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([u],{type:mime}));a.download=name+'.xlsx';
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);toast('Excel downloaded')}
function downloadXlsx(title,head,rows,pre){
  const q=v=>{v=v&&v.html?String(v.html).replace(/<[^>]+>/g,''):v;if(typeof v==='number')return v;const s=String(v==null?'':v).trim(),t=s.replace(/^₹/,'').replace(/,/g,'').replace(/%$/,'');
    return /^-?\d+(\.\d+)?$/.test(t)&&!/^0\d/.test(t)?+t:s};
  const data=(pre?pre.concat([[]]):[]).concat([head],rows).map(r=>r.map(q)),name=String(title||'Report').replace(/[\\/:*?"<>|]+/g,' ').trim();
  API.xlsx({title:name,rows:JSON.stringify(data)}).then(b64=>saveXlsx(b64,name)).catch(()=>toast('Excel download failed — try again.',1))}
function copyTable(head,rows){ // tab-separated, pastes straight into Excel
  const q=v=>{v=v&&v.html?String(v.html).replace(/<[^>]+>/g,''):v;return String(v==null?'':v).replace(/[\t\r\n]+/g,' ')};
  const txt=[head].concat(rows).map(r=>r.map(q).join('\t')).join('\n');
  const fallback=()=>{const t=document.createElement('textarea');t.value=txt;t.style.cssText='position:fixed;opacity:0';document.body.appendChild(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}t.remove();return ok};
  const done=ok=>toast(ok?'Table copied — paste it into Excel':'Copy was blocked by the browser',!ok);
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(()=>done(true),()=>done(fallback()));else done(fallback())}
function barChart(){
  const end=latestDate(),ds=[];for(let i=13;i>=0;i--)ds.push(addDays(end,-i));
  const data=ds.map(d=>[dayKL(db.raw,d),dayKL(db.wtp,d)]),max=Math.max.apply(null,[].concat.apply([],data).concat([1]))*1.08;
  const W=700,H=190,pl=44,pb=26,bw=(W-pl)/ds.length,ph=H-pb-10;let s='<svg viewBox="0 0 '+W+' '+H+'" class="chart" role="img" aria-label="Daily intake water and clear water for the last 14 days">';
  for(let g=0;g<=4;g++){const y=10+ph*g/4;s+='<line x1="'+pl+'" x2="'+W+'" y1="'+y+'" y2="'+y+'" class="grid"/><text x="'+(pl-6)+'" y="'+(y+4)+'" class="ax" text-anchor="end">'+Math.round(max*(1-g/4)/1000)+'k</text>'}
  data.forEach((p,i)=>{const x=pl+i*bw+bw*.12,w=bw*.38;[0,1].forEach(j=>{const h=ph*p[j]/max;s+='<rect x="'+(x+j*w)+'" y="'+(H-pb-h)+'" width="'+(w-1.5)+'" height="'+h+'" rx="2" class="'+(j?'b2':'b1')+'"><title>'+dmy(ds[i])+' · '+(j?'Clear water':'Intake water')+': '+fmt(p[j])+' KL</title></rect>'});
    if(i%2===0)s+='<text x="'+(pl+i*bw+bw/2)+'" y="'+(H-8)+'" class="ax" text-anchor="middle">'+ds[i].slice(8)+'</text>'});
  return s+'</svg>'}
function meterImg(value,label){
  const c=document.createElement('canvas');c.width=520;c.height=250;const x=c.getContext('2d');
  x.fillStyle='#1b2733';x.fillRect(0,0,520,250);x.fillStyle='#2f4358';x.fillRect(16,16,488,218);
  x.fillStyle='#a8dba8';x.fillRect(44,76,432,84);x.strokeStyle='#0d1b2a';x.lineWidth=4;x.strokeRect(44,76,432,84);
  x.fillStyle='#10301a';x.font='700 43px "Courier New",monospace';x.textAlign='center';x.textBaseline='middle';
  x.fillText(String(value).padStart(8,'0').split('').join(' '),260,120);
  x.fillStyle='#cfe3f3';x.font='600 17px Arial';x.textAlign='left';x.fillText(label,46,50);x.textAlign='right';x.fillText('KL',474,190);
  x.fillStyle='#8fb0cc';x.font='13px Arial';x.textAlign='left';x.fillText('SAMPLE IMAGE — generated by the prototype',46,214);
  return c.toDataURL('image/png')}

/* ============ Dashboard ============ */
/* Which Dashboard figures a man may see: only the ones worked out from entries he may make himself.
   A System Manager, a Water Supply OM Manager or a Water Supply OM User sees them all - the same rule
   the phone app uses (user, 04-12-2026). */
const DASH_DT={intake:'WOM Intake Reading',wtp:'WOM WTP Entry',wq:'WOM Water Quality Test',
  flow:'WOM Flow Reading',pressure:'WOM Pressure Check',complaint:'WOM Complaint',power:'WOM Power Reading'};
const DASH_FULL=(function(){const R=(window.frappe&&frappe.user_roles)||[];
  return ['System Manager','Water Supply OM Manager','Water Supply OM User'].some(function(r){return R.indexOf(r)>=0})})();
const canMake=function(k){const C=(window.frappe&&frappe.boot&&frappe.boot.user&&frappe.boot.user.can_create)||[];
  return C.indexOf(DASH_DT[k])>=0};
// a card is shown when the man may make every kind of entry it is worked out from
const see=function(){const ks=[].slice.call(arguments);return DASH_FULL||ks.every(canMake)};
const dashAny=function(){return ['intake','wtp','flow','power','complaint'].some(function(k){return see(k)})};

function pDash(v){
  const rd=latestDate(),md=monthData(mk(rd)),NV=VILLAGES.length;
  const raw=dayKL(db.raw,rd),wtp=dayKL(db.wtp,rd),kwh=sum(db.power.filter(e=>e.date===rd),e=>e.kwh),guar=guarKwh(raw,wtp),loss=lossPct(raw,wtp)||0;
  const lpcd=md.rawKL*1000/PRESENT_POP/Math.max(1,md.rawDays);
  const open=db.complaints.filter(isOpen),late=overdueOpen();
  const dc=dayChain(rd),vk=VILLAGES.map(x=>villageKL(x.id,rd)),served=vk.filter(k=>k!=null&&k>0).length,vtot=sum(vk.filter(k=>k!=null));
  const roots=Array.from(new Set(NODES.filter(n=>n.lv===1).map(n=>n.meter))),zin=roots.every(k=>dc.kl[k]!=null)?sum(roots,k=>dc.kl[k]):null;
  const since=addDays(TODAY,-7);
  const clLow=db.wq.filter(x=>x.date>since&&x.c&&has(x.c.cl)&&LIM('clMin')!=null&&N(x.c.cl)<LIM('clMin')).length;
  const lossDays=db.wtp.filter(w=>w.date>since&&N(w.kl)>0&&lossPct(w.raw,w.kl)>C.treatAllow).length,reo=CHEMS.filter(c=>stockNow(c.id)<c.reorder).length;
  const t=TODAY,cnt=o=>o?Object.keys(o).length:0,nraw=db.raw.filter(e=>e.date===t).length,w=db.wtp.find(x=>x.date===t),qq=w&&w.q||{};
  const nTests=db.wq.filter(x=>x.date===t).length,qDone=nTests>0;
  const items=[['Intake water readings ('+nraw+'/'+RAW_METERS.length+')',nraw>=RAW_METERS.length,'intake','intake'],['WTP · water quality ('+nTests+' test'+(nTests===1?'':'s')+')',qDone,'wtpq','wq'],['WTP · clear water reading',!!(w&&N(w.kl)>0),'wtpq','wtp'],['WTP · chemical dosing',!!(w&&w.dosing&&w.dosing.length),'wtpc','wtp'],
    ['Flow meter readings ('+cnt(db.flow[t])+'/'+NET.length+')',cnt(db.flow[t])>=NET.length,'flow','flow'],['Power meter reading',db.power.some(e=>e.date===t),'power','power']].filter(function(i){return see(i[3])});  // only the entries this man makes himself
  // every figure below is shown only to a man who makes the entries it is worked out from
  const k1=[see('intake')?kpi('Intake water ('+RAWN()+')',fmt(raw),dmy(rd),'KL'):'',
    see('wtp')?kpi('Clear water (WTP)',fmt(wtp),raw?'Treatment loss '+(loss>C.treatAllow?'<b style="color:var(--bad)">'+fmt(loss,1)+'%</b>':fmt(loss,1)+'%')+' · allowed '+C.treatAllow+'%':'','KL'):'',
    see('flow')?kpi('Supply per head (MTD)',fmt(lpcd,0),'Benchmark '+C.ufwBase+' LPCD · minimum '+C.lpcdMin,'LPCD'):'',
    see('power')?kpi('Power vs guaranteed',fmt(kwh),'Guaranteed '+fmt(guar)+' kWh → '+(kwh>guar?'<b style="color:var(--bad)">excess '+fmt(kwh-guar)+'</b>':'<b style="color:var(--ok)">within limit</b>'),'kWh'):''].join('');
  const k2=[see('flow')?kpi('Villages supplied',served+'<small>/ '+NV+'</small>',dmy(rd)):'',
    see('flow')?kpi('Water to villages',fmt(vtot),dmy(rd),'KL'):'',
    see('complaint')?kpi('Open complaints',open.length,late?'<b style="color:var(--bad)">'+late+' beyond 48 hours</b>':'none overdue'):'',
    see('wtp','wq')?kpi('Alerts · last 7 days',clLow+lossDays+reo,clLow+' chlorine < '+LIM('clMin')+' ppm · '+lossDays+' loss > '+C.treatAllow+'% · '+reo+' stock to re-order'):''].join('');
  const chain=!see('intake','wtp','flow')?'':'<div class="card"><h3>Water chain — '+dmy(rd)+'</h3><div class="chain">'+
     '<div class="node"><div class="nl">Intake water</div><div class="nv">'+fmt(raw)+'</div><div class="ns">KL · '+RAWN()+'</div></div><div class="arrow">→</div>'+
     '<div class="node"><div class="nl">WTP</div><div class="nv">'+fmt(wtp)+'</div><div class="ns">KL</div></div><div class="arrow">→</div>'+
     '<div class="node"><div class="nl">'+ZONES.length+' zones</div><div class="nv">'+(zin==null?'—':fmt(zin))+'</div><div class="ns">KL</div></div><div class="arrow">→</div>'+
     '<div class="node"><div class="nl">'+NV+' villages</div><div class="nv">'+fmt(vtot)+'</div><div class="ns">KL · '+served+' got water</div></div></div>'+
     (zin&&wtp?'<div class="hint info">Clear water sent to the zones: <b>'+fmt(zin)+' of '+fmt(wtp)+' KL</b> — transmission loss '+fmt(wtp-zin)+' KL ('+fmt((wtp-zin)/wtp*100,1)+'%).</div>':'')+'</div>';
  const chart=!see('intake','wtp')?'':'<div class="card"><h3>Intake vs clear water — last 14 days</h3>'+barChart()+'<div class="legend"><span><i style="background:var(--brand)"></i>Intake water ('+RAWN()+')</span><span><i style="background:var(--teal)"></i>Clear water (WTP)</span></div></div>';
  const today=!items.length?'':'<div class="card"><h3>Today’s site entries <span class="sp b mute">'+dmy(t)+'</span></h3>'+items.map(i=>'<div class="chk"><span class="dot '+(i[1]?'ok':'pend')+'">'+(i[1]?'✓':'!')+'</span><span>'+i[0]+'</span><a href="#'+i[2]+'">'+(i[1]?'View':'Enter')+' →</a></div>').join('')+'</div>';
  const cmp=!see('complaint')?'':'<div class="card"><h3>Open complaints <a class="sp btn sm" href="#complaint">All</a></h3>'+(open.length?table([{h:'ID',f:c=>esc(c.id)},{h:'Village',f:c=>esc(cVil(c).name)},{h:'Age',f:c=>{const a=diffDays(c.recv,TODAY),tx=a+(a===1?' day':' days');return events(c)?badge(tx+' · overdue','bad'):badge(tx,'ok')}}],open.slice(0,6)):'<div class="empty">No open complaints</div>')+'</div>';
  const left=chain+chart,right=today+cmp;
  v.innerHTML=(k1?'<div class="row k4">'+k1+'</div>':'')+(k2?'<div class="row k4">'+k2+'</div>':'')+
   (left||right?'<div class="cols2"><div>'+left+'</div><div>'+right+'</div></div>':'')+
   (k1||k2||left||right?'':'<div class="card"><div class="empty">Your user makes its own entries only — there are no figures here for it. Open your entry page from the menu on the left.</div></div>')}

/* ============ Masters: add, change and remove ============
   One editable grid per master (zones, villages, meters), served by masters_v1. The grid holds every
   row as it stands plus one blank row at the end, and Save sends the lot, so nothing typed is lost
   when one row is wrong. A row is removed only once nothing points at it; the server says what does.
   A village may name a zone and a meter as it is created: then its flow-chain row is made in the same
   call, because a village that is not on the chain never shows any water. */
// masters_v1.options(): every master row as the database holds it, fetched when a grid is first opened
let MOPT={};
const mgLoad=()=>API.mast('options').then(o=>{MOPT=o||{};return MOPT});
const mgEsc=v=>esc(String(v==null?'':v));
function mgCell(c,r){
  const v=r[c.k]==null?'':r[c.k];
  if(c.newOnly&&r._id)return '<span class="help">—</span>';
  if(c.t==='select')return '<select data-k="'+c.k+'" aria-label="'+mgEsc(c.h)+'"><option value=""></option>'+
    c.o().map(o=>'<option value="'+mgEsc(o.v)+'"'+(String(o.v)===String(v)?' selected':'')+'>'+mgEsc(o.l)+'</option>').join('')+'</select>';
  if(c.t==='check')return '<input type="checkbox" data-k="'+c.k+'"'+(v?' checked':'')+' aria-label="'+mgEsc(c.h)+'">';
  if(c.t==='minus')return '<input type="hidden" data-k="'+c.k+'" value="'+mgEsc(JSON.stringify(v||[]))+'">'+
    '<span class="mg-min">'+mgMinusText(v)+'</span> <button class="btn sm" data-mgmin="1" type="button">Change</button>';
  return '<input data-k="'+c.k+'" type="'+(c.t||'text')+'"'+(c.t==='number'?' step="'+(c.step||'1')+'" min="'+(c.min==null?0:c.min)+'"':'')+
    ' value="'+mgEsc(v)+'" placeholder="'+mgEsc(c.ph||'')+'" style="width:'+(c.w||130)+'px" aria-label="'+mgEsc(c.h)+'"'+(c.list?' list="'+c.list+'"':'')+'>';}
const mgRowHTML=(sp,r,i)=>'<tr data-mg="'+i+'" data-id="'+mgEsc(r._id||'')+'">'+sp.cols.map(c=>'<td'+(c.n?' class="n"':'')+'>'+mgCell(c,r)+'</td>').join('')+
  '<td>'+(r._id?'<button class="btn sm" data-mgdel="'+mgEsc(r._id)+'" type="button">Remove</button>':'<span class="help">new</span>')+'</td></tr>';
function mgHTML(sp){const rows=sp.rows();
  return '<div class="card"><div class="toolbar" style="align-items:center;margin-bottom:8px"><h3 style="margin:0">'+mgEsc(sp.title)+'</h3>'+
    '<button class="btn sm" id="mgAdd" type="button" style="margin-left:auto">+ Add row</button></div>'+
    (sp.note?'<div class="hint info" style="margin-bottom:10px">'+sp.note+'</div>':'')+(sp.box?sp.box():'')+
    '<datalist id="mgVil">'+(MOPT.villages||[]).map(n=>'<option value="'+mgEsc(n)+'">').join('')+'</datalist>'+
    '<div class="tw maxh"><table class="t"><thead><tr>'+sp.cols.map(c=>'<th'+(c.n?' class="n"':'')+'>'+mgEsc(c.h)+'</th>').join('')+'<th></th></tr></thead><tbody id="mgBody">'+
    rows.concat([Object.assign({_id:''},sp.blank())]).map((r,i)=>mgRowHTML(sp,r,i)).join('')+'</tbody></table></div>'+
    '<div class="actions"><button class="btn pri" id="mgSave" type="button">Save</button><button class="btn" id="mgDone" type="button">Close</button></div></div>';}
// every row of the grid as the server wants it; a blank new row is left out
function mgRead(sp){const out=[];
  $$('#mgBody tr[data-mg]').forEach(tr=>{const r={_id:tr.dataset.id||''};
    $$('[data-k]',tr).forEach(e=>r[e.dataset.k]=e.type==='checkbox'?(e.checked?1:0):e.value.trim());
    if(!r._id&&!String(r[sp.key]||'').trim())return;   // the blank row at the end: nothing typed, nothing sent
    out.push(r)});
  return out;}
// the message Frappe puts in the failed call, without its markup
function mgErr(e){let m='';try{m=(e&&e._server_messages)?JSON.parse(e._server_messages).map(x=>{try{return JSON.parse(x).message}catch(q){return x}}).join(' '):''}catch(q){m=''}
  return String(m||(e&&e.message)||'').replace(/<[^>]+>/g,'').trim();}
function mgWire(sp,tab){
  const redraw=msg=>{toast(msg);API.next=['masters',tab];API.reload&&API.reload()};
  $('#mgAdd').onclick=()=>{const n=$$('#mgBody tr[data-mg]').length;
    $('#mgBody').insertAdjacentHTML('beforeend',mgRowHTML(sp,Object.assign({_id:''},sp.blank()),n));
    const e=$('#mgBody tr:last-child [data-k]');if(e)e.focus()};
  $('#mgDone').onclick=()=>{API.next=['masters',tab];API.reload&&API.reload()};
  $('#mgSave').onclick=()=>{const b=$('#mgSave'),rows=mgRead(sp);
    if(!rows.length){toast('Nothing to save.');return}
    const bad=sp.check?sp.check(rows):'';if(bad){toast(bad,1);return}
    b.disabled=true;b.textContent='Saving…';
    API.mast(sp.api,{rows:JSON.stringify(rows.map(sp.pack))})
      .then(r=>{const made=(r&&r.created||[]).length,ch=(r&&r.renamed||[]).length,sv=((r&&r.saved)||[]).length,un=(r&&r.unchanged)||0;
        /* a row the grid sent back unchanged is no longer written (masters_v2), so say so instead of a bare 'Saved' */
        redraw(made?made+' added · saved':ch?'Saved — the flow chain was renamed too':(!sv&&un)?'Nothing was changed, so nothing was written':'Saved'+(un?' · '+un+' row'+(un===1?'':'s')+' left as they were':''))})
      .catch(e=>{b.disabled=false;b.textContent='Save';toast(mgErr(e)||'Not saved — check the rows.',1)})};
  if($('#mnClose')){$('#mnClose').onclick=()=>{$('#mnBox').hidden=true};
    $('#mgBody').addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('[data-mgmin]');
      if(b)mgMinusOpen(b.closest('tr'))})}
  $('#mgBody').addEventListener('click',ev=>{const b=ev.target.closest&&ev.target.closest('[data-mgdel]');if(!b)return;
    const name=b.dataset.mgdel;b.disabled=true;
    API.mast('used_by',{doctype:sp.dt,name:name}).then(r=>{const u=(r&&r.used)||[];
      if(u.length){b.disabled=false;toast(name+' is still used by '+u.join(' · ')+'.',1);return}
      if(!confirm(name+' will be removed. Carry on?')){b.disabled=false;return}
      return API.mast('remove',{doctype:sp.dt,name:name}).then(()=>redraw(name+' removed'))})
      .catch(e=>{b.disabled=false;toast(mgErr(e)||'It could not be removed.',1)})});}
const mgZoneOpts=()=>(MOPT.zones||[]).map(z=>({v:z.id,l:'Zone '+z.no+' · '+z.name}));
const mgMeterLabel=m=>m.key+(m.label?' · '+m.label:'')+(m.loc?' · '+m.loc:'')+(m.active?'':' · not in use');
const mgMeterOpts=()=>(MOPT.meter_rows||[]).filter(m=>m.active).map(m=>({v:m.key,l:mgMeterLabel(m)}));
// the chain lists every meter, active or not: a chain row may sit on one that is out of use (R49L3 does; it reads 0 KL)
const mgMeterAll=()=>(MOPT.meter_rows||[]).map(m=>({v:m.key,l:mgMeterLabel(m)}));
const MGRID={
  zones:{title:'Zones',api:'save_zones',dt:'WOM Zone',key:'name',
    note:'A zone is named after its number, so changing the number renames it — its meters and flow-chain rows follow by themselves.',
    cols:[{k:'no',h:'Zone no.',t:'number',w:90,n:1},{k:'name',h:'Zone name',w:260}],
    rows:()=>(MOPT.zones||[]).map(z=>({_id:z.id,no:z.no,name:z.name})),
    blank:()=>({no:Math.max.apply(null,[0].concat((MOPT.zones||[]).map(z=>z.no)))+1,name:''}),
    check:rs=>{const n=rs.map(r=>String(r.no));return n.some((x,i)=>n.indexOf(x)!==i)?'Two rows have the same zone number.':
      rs.some(r=>!r.name)?'Every zone needs a name.':''},
    pack:r=>({old:r._id,no:r.no,name:r.name})},
  villages:{title:'Villages',api:'save_villages',dt:'WOM Village',key:'name',
    note:'Zone and meter are asked only for a <b>new</b> village: they put it straight on the flow chain, so it shows water from day one. The chain of a village that is already there is on the <b>Flow chain</b> tab.',
    cols:[{k:'sr',h:'Sr.',t:'number',w:70,n:1},{k:'name',h:'Village',w:170},{k:'gp',h:'Gram panchayat',w:150},{k:'block',h:'Block',w:120},
      {k:'hsc',h:'HSC',t:'number',w:80,n:1},{k:'pop',h:'Census pop.',t:'number',w:110,n:1},{k:'pc',h:'Coverage %',t:'number',step:'any',w:100,n:1},
      {k:'active',h:'Active',t:'check'},{k:'zone',h:'Zone (new only)',t:'select',o:mgZoneOpts,newOnly:1},{k:'meter',h:'Meter (new only)',t:'select',o:mgMeterOpts,newOnly:1}],
    rows:()=>(MOPT.village_rows||[]).map(v=>({_id:v.name,sr:v.sr,name:v.name,gp:v.gp,block:v.block,hsc:v.hsc,pop:v.pop,pc:v.pc,active:v.active})),
    blank:()=>({sr:Math.max.apply(null,[0].concat((MOPT.village_rows||[]).map(v=>v.sr)))+1,name:'',gp:'',block:'',hsc:0,pop:0,pc:100,active:1,zone:'',meter:''}),
    check:rs=>{const n=rs.map(r=>normName(r.name));return n.some((x,i)=>n.indexOf(x)!==i)?'Two rows have the same village name.':
      rs.some(r=>!r._id&&((r.zone&&!r.meter)||(!r.zone&&r.meter)))?'A new village needs both a zone and a meter, or neither.':''},
    pack:r=>({old:r._id,name:r.name,sr:r.sr,gp:r.gp,block:r.block,hsc:r.hsc,pop:r.pop,pc:r.pc,active:r.active,zone:r.zone,meter:r.meter})},
  meters:{title:'Flow meters',api:'save_meters',dt:'WOM Flow Meter',key:'key',
    note:'The key is the meter’s name on the flow chain — changing it carries the chain across by itself. A meter that is not active reads 0 KL everywhere.',
    cols:[{k:'key',h:'Key',w:110},{k:'type',h:'Type',t:'select',o:()=>(MOPT.meter_types||[]).map(t=>({v:t,l:t}))},
      {k:'label',h:'Label',w:150},{k:'no',h:'No.',t:'number',w:70,n:1},{k:'zone',h:'Zone',t:'select',o:mgZoneOpts},
      {k:'mf',h:'MF',t:'number',step:'any',min:0,w:80,n:1},{k:'loc',h:'Location',w:150},{k:'dia',h:'Dia',w:70},{k:'serial',h:'Serial no.',w:120},
      {k:'sort',h:'Sort',t:'number',w:70,n:1},{k:'active',h:'Active',t:'check'}],
    rows:()=>(MOPT.meter_rows||[]).map(m=>({_id:m.key,key:m.key,type:m.type,label:m.label,no:m.no,zone:m.zone,mf:m.mf,loc:m.loc,dia:m.dia,serial:m.serial,sort:m.sort,active:m.active})),
    blank:()=>({key:'',type:'Village Meter',label:'',no:0,zone:'',mf:1,loc:'',dia:'',serial:'',sort:(MOPT.meter_rows||[]).length+1,active:1}),
    check:rs=>{const k=rs.map(r=>String(r.key).toLowerCase());return k.some((x,i)=>k.indexOf(x)!==i)?'Two rows have the same meter key.':
      rs.some(r=>!r.type)?'Every meter needs a type.':rs.some(r=>!(+r.mf>0))?'The multiplying factor must be more than zero.':''},
    // coverage, coordinates and kind are not on the grid, so they are carried over untouched
    pack:r=>{const was=(MOPT.meter_rows||[]).find(m=>m.key===r._id)||{};
      return {old:r._id,key:r.key,type:r.type,label:r.label,no:r.no,zone:r.zone,mf:r.mf,loc:r.loc,dia:r.dia,serial:r.serial,
        sort:r.sort,active:r.active,cover:was.cover||'',coord:was.coord||'',kind:was.kind||''}}},
  chain:{title:'Flow chain',api:'save_chain',dt:'WOM Flow Chain Node',key:'village',box:()=>MG_MINUS_BOX,
    note:'One row = one village and the meter its water is read from. <b>Supplied</b> of a row is that meter minus whatever is subtracted — so a wrong subtraction is what makes a village read minus. A new row is numbered by itself; leave the row name alone unless you mean to change it.',
    cols:[{k:'zone',h:'Zone',t:'select',o:mgZoneOpts},{k:'id',h:'Row',w:80},{k:'lv',h:'Level',t:'number',w:70,n:1},
      {k:'village',h:'Village',w:160,list:'mgVil'},{k:'meter',h:'Meter',t:'select',o:mgMeterAll},
      {k:'sort',h:'Order',t:'number',w:80,n:1},{k:'minus',h:'Subtract',t:'minus'}],
    rows:()=>(MOPT.nodes||[]).map(n=>({_id:n.id,zone:n.zone,id:n.id,lv:n.lv,village:titleCase(n.village),meter:n.meter,sort:n.sort,minus:n.minus||[]})),
    blank:()=>({zone:'',id:'',lv:1,village:'',meter:'',sort:Math.max.apply(null,[0].concat((MOPT.nodes||[]).map(n=>n.sort)))+1,minus:[]}),
    check:rs=>{const id=rs.map(r=>r.id).filter(Boolean);return id.some((x,i)=>id.indexOf(x)!==i)?'Two rows have the same row name.':
      rs.some(r=>!r.zone)?'Every row needs a zone.':rs.some(r=>!r.meter)?'Every row needs a meter.':
      rs.some(r=>!r.village)?'Every row needs a village.':''},
    pack:r=>({old:r._id,id:r.id,zone:r.zone,lv:r.lv,village:r.village,meter:r.meter,sort:r.sort,
      minus:JSON.parse(r.minus||'[]')})}};
/* ---- Flow chain: the subtract list ------------------------------------------------------
   "Supplied of this row = its own meter minus the rows ticked here." Getting it wrong is what
   makes a village read minus, so the picker spells out what each tick does and never lets a row
   subtract itself. Meter KL takes that meter's own reading; Supplied of node takes what is left
   of that row after its own subtractions. */
const mgNodeLabel=id=>{const n=(MOPT.nodes||[]).find(x=>x.id===id);if(!n)return id;
  return id+' · '+titleCase(n.village)+' · '+(n.meter||'—')};
const mgMinusText=mn=>!mn||!mn.length?'<span class="help">nothing subtracted</span>'
  :mn.map(x=>mgEsc(x.id)+(x.t==='sup'?' <span class="help">(supplied)</span>':'')).join(', ');
function mgMinusOpen(tr){
  const cur=JSON.parse(tr.querySelector('[data-k="minus"]').value||'[]'),me=tr.dataset.id||'',
    zone=(tr.querySelector('[data-k="zone"]')||{}).value||'',
    pick=id=>cur.find(x=>x.id===id),
    all=(MOPT.nodes||[]).filter(n=>n.id!==me),
    mine=all.filter(n=>n.zone===zone),rest=all.filter(n=>n.zone!==zone),
    row=n=>'<tr><td><input type="checkbox" data-mn="'+mgEsc(n.id)+'"'+(pick(n.id)?' checked':'')+' aria-label="'+mgEsc(n.id)+'"></td>'+
      '<td><b>'+mgEsc(n.id)+'</b></td><td>'+mgEsc(titleCase(n.village))+'</td><td>'+mgEsc(n.meter||'—')+'</td><td>'+mgEsc(n.zone)+'</td>'+
      '<td><select data-mt="'+mgEsc(n.id)+'" aria-label="How to subtract '+mgEsc(n.id)+'"><option value="kl"'+(pick(n.id)&&pick(n.id).t==='kl'?' selected':'')+'>Meter KL</option>'+
      '<option value="sup"'+(pick(n.id)&&pick(n.id).t==='sup'?' selected':'')+'>Supplied of node</option></select></td></tr>';
  $('#mnBody').innerHTML=(mine.length?'<tr><td colspan="6" class="help" style="padding-top:8px"><b>'+mgEsc(zone||'this zone')+'</b></td></tr>'+mine.map(row).join(''):'')+
    (rest.length?'<tr><td colspan="6" class="help" style="padding-top:12px">Other zones</td></tr>'+rest.map(row).join(''):'');
  $('#mnFor').textContent=(tr.dataset.id||'the new row')+' · '+((tr.querySelector('[data-k="village"]')||{}).value||'');
  $('#mnOk').onclick=()=>{const out=[];
    $$('#mnBody [data-mn]').forEach(c=>{if(c.checked)out.push({id:c.dataset.mn,t:($('[data-mt="'+c.dataset.mn+'"]')||{}).value||'kl'})});
    tr.querySelector('[data-k="minus"]').value=JSON.stringify(out);
    tr.querySelector('.mg-min').innerHTML=mgMinusText(out);
    $('#mnBox').hidden=true};
  $('#mnBox').hidden=false;$('#mnClose').focus()}
const MG_MINUS_BOX='<div class="modal-bg" id="mnBox" hidden><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mnT" style="max-width:780px">'+
  '<div class="toolbar" style="align-items:center;margin-bottom:4px"><h3 id="mnT" style="margin:0">What is subtracted</h3>'+
  '<button class="x" id="mnClose" type="button" aria-label="Close" style="margin-left:auto;font-size:22px">×</button></div>'+
  '<div class="help" style="margin-bottom:10px">Supplied of <b id="mnFor"></b> = its own meter − everything ticked below. '+
  '<b>Meter KL</b> takes that row’s own meter reading; <b>Supplied of node</b> takes what is left of that row after its own subtractions.</div>'+
  '<div class="tw maxh"><table class="t"><thead><tr><th></th><th>Row</th><th>Village</th><th>Meter</th><th>Zone</th><th>How</th></tr></thead><tbody id="mnBody"></tbody></table></div>'+
  '<div class="actions"><button class="btn pri" id="mnOk" type="button">Use these</button></div></div></div>';

const MG_NAME={zones:'zones',villages:'villages',meters:'meters',chain:'the flow chain'};

/* ============ Masters ============ */
function chainNodeHTML(n,kl,sup){ // one line of the chain: village · meter · supplied = own − after
  const m=NET_BY[n.meter],kv=k=>OFF_M.has(k)?0:kl[k],own=kl?kv(n.meter):null,parts=n.minus.map(x=>{const o=NODE_BY[x.id];if(!o)return '';return x.t==='kl'?esc(mShortK(o.meter)):'supplied of '+esc(titleCase(o.village))});
  return '<div class="cn" style="padding-left:'+((n.lv-1)*22+4)+'px">'+(n.lv>1?'<span class="help">↳ </span>':'')+'<b>'+esc(titleCase(n.village))+'</b> <span class="help">· '+(m?esc(mLabel(m))+(m.mf!==1?' · MF ×'+m.mf:''):esc(n.meter)+' · not in use (0 KL)')+'</span>'+
    (kl?' <span class="mono">'+fmt(own)+(parts.length?' − '+n.minus.map(x=>{const o=NODE_BY[x.id];return o?fmt(x.t==='kl'?kv(o.meter):sup[x.id]):''}).join(' − '):'')+' = <b>'+fmt(sup[n.id])+' KL</b></span>':'<span class="help"> — supplied = '+esc(mShortK(n.meter))+(parts.length?' − '+parts.join(' − '):'')+'</span>')+'</div>'}
// Y (KWH/day/MLD) = approved variable guarantee F ÷ intermediate demand X, from the two settings fields
const yOf=(F,X)=>N(X)?N(F)/N(X):null;
// the power guarantee section (X, F, fixed, unit rate) is shown in Masters → Power, next to the electricity meters
const isPow=s=>s.fields.some(x=>x.f==='demand_mld');
function settingsHTML(pick,noBtn){const can=!!BOOT.can_manage,SF=(BOOT.settings_form||[]).filter(pick);
  const one=x=>{const id='sf_'+x.f,v=x.value==null?'':x.value;
    if(!can)return '<div>'+esc(x.label)+'</div><div>'+(x.type==='Check'?(v?'Yes':'No'):esc(String(v)))+'</div>';
    let c;if(x.type==='Select')c='<select id="'+id+'" data-sf="'+x.f+'">'+String(x.options).split('\n').map(o=>'<option'+(o===String(v)?' selected':'')+'>'+esc(o)+'</option>').join('')+'</select>';
    else if(x.type==='Check')c='<input type="checkbox" id="'+id+'" data-sf="'+x.f+'"'+(v?' checked':'')+'>';
    else if(x.type==='Small Text')c='<textarea id="'+id+'" data-sf="'+x.f+'">'+esc(v)+'</textarea>';
    else c='<input id="'+id+'" data-sf="'+x.f+'" type="'+(['Float','Currency','Int','Percent'].indexOf(x.type)>=0?'number" step="any':'text')+'" value="'+esc(String(v))+'">';
    return '<div class="fld"><label for="'+id+'">'+esc(x.label)+'</label>'+c+'</div>'};
  const yRow=s=>{const F=s.fields.find(x=>x.f==='approved_kwh_day'),X=s.fields.find(x=>x.f==='demand_mld');if(!F||!X)return '';const y=yOf(F.value,X.value),t='Power consumption per day per MLD (KWH/Day/MLD) Variable (Y = F ÷ X)';
    return can?'<div class="fld"><label for="sfY">'+t+'</label><input id="sfY" class="calc" readonly tabindex="-1" value="'+(y==null?'':fmt(y,2))+'"></div>':'<div>'+t+'</div><div><b>'+(y==null?'—':fmt(y,2))+'</b></div>'};
  return SF.map(s=>'<div class="card"><h3>'+esc(s.label)+'</h3>'+(can?'<div class="fgrid">':'<div class="kv">')+s.fields.map(one).join('')+yRow(s)+'</div></div>').join('')+
    (can&&!noBtn?'<div class="actions"><button class="btn pri" id="sfSave" type="button">Save settings</button></div>':'')}
function powerMetersHTML(){const L=BOOT.power_meter_list||[];
  if(!BOOT.can_manage)return '<div class="card"><h3>Electricity meters / sites</h3>'+table([{h:'Electricity meter / site',f:p=>'<b>'+esc(p.name)+'</b>'},{h:'Consumer no.',f:p=>esc(p.cno||'\u2014')},{h:'Multiplying factor (MF)',n:1,f:p=>fmt(p.mf,2)},{h:'Active',f:p=>p.active?'Yes':'No'}],L)+'</div>';
  const row=(p,i)=>'<tr data-pm="'+i+'"><td>'+(p?'<b>'+esc(p.name)+'</b>':'<input data-pk="name" placeholder="New meter / site" aria-label="New meter / site">')+'</td>'+
    '<td><input data-pk="cno" value="'+esc(p?p.cno||'':'')+'" placeholder="as on the bill" style="width:140px" aria-label="Consumer number"></td>'+
    '<td><input type="number" step="1" data-pk="sort" value="'+(p?p.sort:L.length+1)+'" style="width:80px" aria-label="Sort order"></td>'+
    '<td><input type="number" step="any" min="0" data-pk="mf" value="'+(p?p.mf:1)+'" style="width:110px" aria-label="Multiplying factor"></td><td><input type="checkbox" data-pk="active"'+(!p||p.active?' checked':'')+' aria-label="Active"></td></tr>';
  return '<div class="card"><h3>Electricity meters / sites</h3><div class="tw"><table class="t"><thead><tr><th>Electricity meter / site</th><th>Consumer no.</th><th>Sort</th><th>Multiplying factor (MF)</th><th>Active</th></tr></thead><tbody>'+L.map(row).join('')+row(null,'new')+'</tbody></table></div>'+
    '<div class="actions"><button class="btn pri" id="pmSave" type="button">Save</button></div></div>'}
// Setup saves: the Power tab has one Save for its settings card and the meters, so nothing typed is lost on reload
function wireSetup(tab){if(!BOOT.can_manage)return;
  const SF=[].concat.apply([],(BOOT.settings_form||[]).map(s=>s.fields)),val=e=>e.type==='checkbox'?(e.checked?1:0):e.value;
  const changed=()=>{const ch={};SF.forEach(x=>{const e=$('#sf_'+x.f);if(!e)return;const v=val(e),o=x.value==null?'':x.value;if(String(v)!==String(x.type==='Check'?(o?1:0):o))ch[x.f]=v});return ch};
  const saveSF=ch=>Object.keys(ch).length?API.call('save_settings',{values:JSON.stringify(ch)}):Promise.resolve();
  const done=msg=>{toast(msg);API.next=['masters',tab];API.reload&&API.reload()};
  const upY=()=>{const y=$('#sfY');if(y)y.value=(v=>v==null?'':fmt(v,2))(yOf(($('#sf_approved_kwh_day')||{}).value,($('#sf_demand_mld')||{}).value))};
  $$('[data-sf]').forEach(e=>e.addEventListener('input',upY));
  if($('#sfSave'))$('#sfSave').onclick=()=>{const ch=changed();if(!Object.keys(ch).length){toast('Nothing changed.');return}
    saveSF(ch).then(()=>done('Settings saved')).catch(()=>toast('Settings were not saved.',1))};
  if($('#pmSave'))$('#pmSave').onclick=()=>{const L=BOOT.power_meter_list||[],rows=[];
    $$('[data-pm]').forEach(tr=>{const g=k=>$('[data-pk="'+k+'"]',tr),p=tr.dataset.pm==='new'?null:L[+tr.dataset.pm],name=p?p.name:(g('name').value||'').trim();if(!name)return;
      rows.push({name,cno:(g('cno')?g('cno').value:'').trim(),sort:N(g('sort').value),mf:N(g('mf').value)||1,active:g('active').checked?1:0})});
    saveSF(changed()).then(()=>API.call('save_power_meters',{rows:JSON.stringify(rows)})).then(()=>done('Power settings and meters saved')).catch(()=>toast('Not saved — try again.',1))}}
function pMasters(v){
  let tab=(API.next||[])[1]||'project',q='',edit=false;API.next=null;
  const tabs=[['project','Project settings'],['zones','Zones ('+ZONES.length+')'],['villages','Villages ('+VILLAGES.length+')'],['chain','Flow chain'],['meters','Meters ('+(NET.length+RAW_METERS.length+CW_METERS.length)+')'],['chems','Chemicals ('+CHEMS.length+')'],['pmeters','Power']];
  const kindName={bwm:'Bulk water meter',oht:'OHT meter',vm:'Village meter'};
  const draw=()=>{
    let body='';
    if(tab==='project')body='<div class="cols2"><div>'+settingsHTML(s=>!isPow(s))+'</div><div class="card"><h3>Network</h3><div class="kv">'+[['Intake meters',RAW_METERS.length],['Clear-water meters (WTP)',CW_METERS.length],['Zones',ZONES.length],
        ['Bulk water meters',NET.filter(m=>m.kind==='bwm').length],['OHT meters',NET.filter(m=>m.kind==='oht').length],['Village meters',NET.filter(m=>m.kind==='vm').length],['Villages',VILLAGES.length],
        ['HSC · census population',fmt(sum(VILLAGES,x=>x.hsc))+' · '+fmt(sum(VILLAGES,x=>x.pop))]].map(x=>'<div>'+x[0]+'</div><div>'+x[1]+'</div>').join('')+'</div></div></div>';
    else if(tab==='pmeters')body=settingsHTML(isPow,true)+powerMetersHTML();
    else if(tab==='zones')body=table([{h:'Zone',f:z=>'<b>'+z.z+'</b>'},{h:'Name',f:z=>esc(z.name)},{h:'First meter(s)',f:z=>NODES.filter(n=>n.zone===z.z&&n.lv===1).map(n=>esc(mShortK(n.meter))).join(', ')},{h:'Meters',n:1,f:z=>Array.from(new Set(NODES.filter(n=>n.zone===z.z&&NET_BY[n.meter]).map(n=>n.meter))).length},{h:'Villages supplied',f:z=>esc(Array.from(new Set(NODES.filter(n=>n.zone===z.z).map(n=>titleCase(n.village)))).join(', '))}],ZONES.filter(z=>(z.z+' '+z.name).toLowerCase().includes(q)));
    else if(tab==='villages')body=table([{h:'Sr.',f:x=>x.sr},{h:'Village',f:x=>'<b>'+esc(x.name)+'</b>'},{h:'Gram panchayat',f:x=>esc(x.gp)},{h:'Zone',f:x=>x.zones.join(', ')||'—'},{h:'HSC',n:1,f:x=>fmt(x.hsc)},{h:'Census pop. (2011)',n:1,f:x=>fmt(x.pop)},{h:'Present pop. (HSC×5)',n:1,f:x=>fmt(x.hsc*5)},{h:'Need KL/day @70',n:1,f:x=>fmt(x.hsc*5*C.lpcdMin/1000,1)}],VILLAGES.filter(x=>(x.name+x.gp).toLowerCase().includes(q)),{max:1});
    else if(tab==='chain'){
      body=
        ZONES.filter(z=>(z.z+' '+z.name+' '+NODES.filter(n=>n.zone===z.z).map(n=>n.village).join(' ')).toLowerCase().includes(q)).map(z=>'<div class="card" style="padding:12px 16px;margin-bottom:10px"><h3 style="font-size:14px;margin-bottom:6px">Zone '+z.z+' · '+esc(z.name)+'</h3>'+NODES.filter(n=>n.zone===z.z).map(n=>chainNodeHTML(n)).join('')+'</div>').join('')}
    else if(tab==='meters')body=table([{h:'Meter',f:m=>'<b>'+esc(m.label)+'</b>'},{h:'Type',f:m=>badge(m.type,m.type==='Intake'||m.type.indexOf('Clear')===0?'info':'mute')},{h:'Dia',f:m=>esc(m.dia||'—')},{h:'Serial no.',f:m=>'<span class="mono">'+esc(m.serial||'—')+'</span>'},{h:'Location',f:m=>esc(m.loc||'—')},{h:'Coverage',f:m=>'<span class="help">'+esc(m.cover||'—')+'</span>'},{h:'MF',n:1,f:m=>m.mf&&m.mf!==1?badge('×'+m.mf,'warn'):'1'},{h:'Zone',f:m=>m.zone||'—'}],
      RAW_METERS.map(m=>({label:m.id,type:'Intake',dia:'',serial:'',loc:m.name,cover:m.kind,mf:1,zone:''})).concat(CW_METERS.map(m=>({label:m.id,type:'Clear water (WTP)',loc:m.name,mf:1,zone:''}))).concat(NET.map(m=>({label:m.kind==='bwm'?'No. '+m.no:m.label,type:kindName[m.kind],dia:m.dia,serial:m.serial,loc:m.loc,cover:m.cover,mf:m.mf,zone:m.zone})))
      .filter(m=>(m.label+m.type+(m.loc||'')+(m.serial||'')+(m.cover||'')).toLowerCase().includes(q)),{max:1});
    else body='<div class="hint info" style="margin-bottom:12px">Chemicals dosed at the WTP. A new chemical can be added from <b>WTP Daily Entry → Chemical Dosing → + Add chemical</b>; it is saved here and gets its own stock.</div>'+table([{h:'Chemical',f:c=>'<b>'+esc(c.id)+'</b>'},{h:'Unit',f:c=>esc(c.uom)},{h:'Purpose',f:c=>esc(c.use||'—')},{h:'Usual dose (ppm)',f:c=>esc(c.typ||'—')},{h:'Re-order level',n:1,f:c=>c.reorder?fmt(c.reorder)+' '+esc(c.uom):'—'},{h:'Stock now',n:1,f:c=>'<b>'+fmt(stockNow(c.id))+' '+esc(c.uom)+'</b>'}],CHEMS);
    if(BOOT.can_manage&&MGRID[tab]&&!edit)body='<div class="toolbar" style="margin-bottom:10px"><button class="btn sm" id="mgOpen" type="button">Add / change '+MG_NAME[tab]+'</button></div>'+body;
    if(edit&&MGRID[tab])body=mgHTML(MGRID[tab]);
    $('#mBody').innerHTML=body;
    if(edit&&MGRID[tab])mgWire(MGRID[tab],tab);
    if($('#mgOpen'))$('#mgOpen').onclick=()=>{const b=$('#mgOpen');b.disabled=true;b.textContent='Loading\u2026';
      mgLoad().then(()=>{edit=true;draw()}).catch(()=>{b.disabled=false;b.textContent='Add / change '+MG_NAME[tab];toast('The masters could not be loaded \u2014 try again.',1)})};
    wireSetup(tab);$$('.tab',v).forEach(b=>b.classList.toggle('on',b.dataset.t===tab));$('#mSearch').hidden=['project','chems','pmeters'].indexOf(tab)>=0};
  v.innerHTML=
    '<div class="toolbar"><div class="tabs" style="margin:0">'+tabs.map(t=>'<button class="tab" data-t="'+t[0]+'" type="button">'+t[1]+'</button>').join('')+'</div><div class="fld" style="margin-left:auto"><input id="mSearch" placeholder="Search…" aria-label="Search"></div></div><div id="mBody"></div>';
  $$('.tab',v).forEach(b=>b.onclick=()=>{tab=b.dataset.t;q='';edit=false;$('#mSearch').value='';draw()});
  $('#mSearch').oninput=e=>{q=e.target.value.toLowerCase();draw()};draw()}

/* ============ Intake: photo + reading, recorded by, remarks ============ */
// Tesseract.js is loaded from the CDN on the first photo; the workers are kept for the session
let OCR_L=null,OCR_W=null,OCR_S=null;
const ocrLib=()=>OCR_L=OCR_L||new Promise((ok,no)=>{if(window.Tesseract)return ok(window.Tesseract);const s=document.createElement('script');
    s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.onload=()=>ok(window.Tesseract);s.onerror=()=>{OCR_L=null;no()};document.head.appendChild(s)});
// ordinary text: numbers anywhere on the photo (analog counters, printed digits)
const ocrWorker=()=>OCR_W=OCR_W||ocrLib().then(T=>T.createWorker('eng')).then(w=>w.setParameters({tessedit_char_whitelist:'0123456789.,',tessedit_pageseg_mode:'11'}).then(()=>w))
  .catch(e=>{OCR_W=null;throw e});
// seven-segment LCD digits: the free "7seg" model of Shreeshrii/tessdata_ssd (Apache-2.0), one text line at a time
const segWorker=()=>OCR_S=OCR_S||ocrLib().then(T=>T.createWorker('7seg',1,{langPath:'https://cdn.jsdelivr.net/gh/Shreeshrii/tessdata_ssd@e493a10a4bf81632506cf24ba99d83854afff9f6',gzip:false}))
  .then(w=>w.setParameters({tessedit_char_whitelist:'0123456789.',tessedit_pageseg_mode:'7'}).then(()=>w)).catch(e=>{OCR_S=null;throw e});
const ocrLoad=f=>new Promise((ok,no)=>{const im=new Image();im.onload=()=>{URL.revokeObjectURL(im.src);ok(im)};im.onerror=no;im.src=URL.createObjectURL(f)});
// the photo in grey with its contrast stretched, at most max px (Tesseract misses very large or low-contrast digits)
const ocrCanvas=(im,max)=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
  const x=c.getContext('2d');x.drawImage(im,0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height),p=d.data;let lo=255,hi=0;
  for(let i=0;i<p.length;i+=4){const v=.299*p[i]+.587*p[i+1]+.114*p[i+2];p[i]=v;if(v<lo)lo=v;if(v>hi)hi=v}
  for(let i=0;i<p.length;i+=4){const v=(p[i]-lo)*255/Math.max(1,hi-lo);p[i]=p[i+1]=p[i+2]=v}x.putImageData(d,0,0);return c};
// a lit display on the photo: an LCD with a green / blue backlight (dark digits) or glowing LED digits (red, green or blue on dark);
// its box in photo pixels and whether the digits are the bright part (inv), or null
function lcdBox(im){const k=Math.min(1,600/Math.max(im.width,im.height)),w=Math.round(im.width*k),h=Math.round(im.height*k),c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d');x.drawImage(im,0,0,w,h);const p=x.getImageData(0,0,w,h).data;let best=null;
  [(r,g,b)=>g>130&&g-r>35&&g-b>35,(r,g,b)=>b>130&&b-r>35&&b-g>10,(r,g,b)=>r>150&&r-g>70&&r-b>60].forEach(lit=>{const m=new Uint8Array(w*h);let n=0;
    for(let i=0;i<w*h;i++)if(lit(p[i*4],p[i*4+1],p[i*4+2])){m[i]=1;n++}
    if(n<w*h*0.0015)return;
    const rows=[];for(let y=0;y<h;y++){let s=0;for(let xx=0;xx<w;xx++)s+=m[y*w+xx];rows.push(s)}
    const mr=Math.max(...rows),pk=rows.indexOf(mr);let y0=pk,y1=pk;while(y0>0&&rows[y0-1]>=mr*0.1)y0--;while(y1<h-1&&rows[y1+1]>=mr*0.1)y1++;
    const xs=[];for(let xx=0;xx<w;xx++){let s=0;for(let y=y0;y<=y1;y++)s+=m[y*w+xx];if(s>=2)xs.push(xx)}if(!xs.length)return;
    const x0=xs[0],bw=xs[xs.length-1]-x0+1,bh=y1-y0+1;if(bw<bh*1.3||bw>bh*12||bh<h*0.025||bw*bh<w*h*0.004)return;
    let inBox=0;for(let y=y0;y<=y1;y++)for(let xx=x0;xx<x0+bw;xx++)inBox+=m[y*w+xx];
    if(!best||n>best.n)best={n,inv:inBox<bw*bh*0.35,x:x0/k,y:y0/k,w:bw/k,h:bh/k}});
  if(!best)return null;const px=best.inv?0.08:0.03,py=best.inv?0.3:0.06,bx=Math.max(0,best.x-best.w*px),by=Math.max(0,best.y-best.h*py);
  return {inv:best.inv,x:bx,y:by,w:Math.min(im.width-bx,best.w*(1+2*px)),h:Math.min(im.height-by,best.h*(1+2*py))}}
// the LCD cut out at about H px high, black-and-white against the local average (glare-proof), hollow segments filled by d px;
// one white-padded canvas per text line, tallest first
function lcdLines(im,b,H,C,d){const sc=Math.max(1,H/b.h),w=Math.round(b.w*sc),h=Math.round(b.h*sc),c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(im,b.x,b.y,b.w,b.h,0,0,w,h);const p=x.getImageData(0,0,w,h).data,g=new Float32Array(w*h);
  for(let i=0;i<w*h;i++)g[i]=b.inv?255-Math.max(p[i*4],p[i*4+1],p[i*4+2]):.299*p[i*4]+.587*p[i*4+1]+.114*p[i*4+2]; // glowing digits: turned dark
  const I=new Float64Array((w+1)*(h+1));for(let y=0;y<h;y++){let s=0;for(let xx=0;xx<w;xx++){s+=g[y*w+xx];I[(y+1)*(w+1)+xx+1]=I[y*(w+1)+xx+1]+s}}
  const r=Math.round(h/4);let m=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){const x0=Math.max(0,xx-r),x1=Math.min(w-1,xx+r),y0=Math.max(0,y-r),y1=Math.min(h-1,y+r);
    const s=I[(y1+1)*(w+1)+x1+1]-I[y0*(w+1)+x1+1]-I[(y1+1)*(w+1)+x0]+I[y0*(w+1)+x0];m[y*w+xx]=g[y*w+xx]<s/((x1-x0+1)*(y1-y0+1))-C?1:0}
  for(let k=0;k<d;k++){const n=new Uint8Array(w*h);for(let y=1;y<h-1;y++)for(let xx=1;xx<w-1;xx++){const i=y*w+xx;n[i]=m[i]|m[i-1]|m[i+1]|m[i-w]|m[i+w]}m=n}
  // the display frame would join the text lines: drop long, thin black shapes (a frame is a hollow outline; digits are dense)
  const seen=new Uint8Array(w*h);for(let i0=0;i0<w*h;i0++){if(!m[i0]||seen[i0])continue;
    const st=[i0],cmp=[];seen[i0]=1;let ax=w,bx=0,ay=h,by=0;
    while(st.length){const i=st.pop(),px=i%w,py=(i-px)/w;cmp.push(i);ax=Math.min(ax,px);bx=Math.max(bx,px);ay=Math.min(ay,py);by=Math.max(by,py);
      [i-1,i+1,i-w,i+w].forEach(j=>{if(j>=0&&j<w*h&&!seen[j]&&m[j]&&Math.abs((j%w)-px)<=1){seen[j]=1;st.push(j)}})}
    if((bx-ax>w*0.5||by-ay>h*0.85)&&cmp.length<(bx-ax+1)*(by-ay+1)*0.15)cmp.forEach(i=>m[i]=0)}
  const rows=[];for(let y=0;y<h;y++){let s=0;for(let xx=0;xx<w;xx++)s+=m[y*w+xx];rows.push(s)}
  const bands=[];let cur=null;rows.forEach((v,i)=>{if(v>w*0.02){if(!cur)cur=[i,i];else cur[1]=i}else if(cur){bands.push(cur);cur=null}});if(cur)bands.push(cur);
  const tall=Math.max(0,...bands.map(t=>t[1]-t[0]));
  return bands.filter(t=>t[1]-t[0]>=tall*0.3).sort((a,b2)=>(b2[1]-b2[0])-(a[1]-a[0])).map(t=>{const bh=t[1]-t[0]+1,o=document.createElement('canvas');o.width=w+60;o.height=bh+60;
    const ox=o.getContext('2d');ox.fillStyle='#fff';ox.fillRect(0,0,o.width,o.height);const od=ox.getImageData(0,0,o.width,o.height);
    for(let y=0;y<bh;y++)for(let xx=0;xx<w;xx++)if(m[(y+t[0])*w+xx]){const j=((y+30)*o.width+xx+30)*4;od.data[j]=od.data[j+1]=od.data[j+2]=0}
    ox.putImageData(od,0,0);
    // the shapes on the line, merged by overlapping columns: tall groups are digits, a small blob at the bottom between them is the decimal point
    const cs=[],sn=new Uint8Array(w*bh);for(let i0=0;i0<w*bh;i0++){if(!m[i0+t[0]*w]||sn[i0])continue;const st=[i0];sn[i0]=1;let a0=w,a1=0,b0=bh,b1=0,n=0;
      while(st.length){const i=st.pop(),px=i%w,py=(i-px)/w;n++;a0=Math.min(a0,px);a1=Math.max(a1,px);b0=Math.min(b0,py);b1=Math.max(b1,py);
        [i-1,i+1,i-w,i+w].forEach(j=>{if(j>=0&&j<w*bh&&!sn[j]&&m[j+t[0]*w]&&Math.abs((j%w)-px)<=1){sn[j]=1;st.push(j)}})}
      if(n>3)cs.push({x0:a0,x1:a1,y0:b0,y1:b1})}
    // a decimal point: a small, roughly square blob at the bottom (kept apart even when it touches the digit before it)
    const isDot=c=>{const cw=c.x1-c.x0+1,ch=c.y1-c.y0+1;return ch<=bh*0.25&&cw<=bh*0.3&&c.y1>=bh*0.7&&cw<=2*ch&&ch<=2*cw};
    const gs=[];cs.filter(c=>!isDot(c)).sort((a,b2)=>a.x0-b2.x0).forEach(c=>{const g=gs[gs.length-1];if(g&&c.x0<=g.x1){g.x1=Math.max(g.x1,c.x1);g.y0=Math.min(g.y0,c.y0);g.y1=Math.max(g.y1,c.y1)}else gs.push(Object.assign({},c))});
    const dg=gs.filter(g=>g.y1-g.y0>=bh*0.6),mid=g=>(g.x0+g.x1)/2,dt=dg.length?cs.filter(isDot).find(c=>mid(c)>mid(dg[0])&&mid(c)<mid(dg[dg.length-1])):null;
    o.nd=dg.length;o.dp=dt?dg.filter(g=>mid(g)<mid(dt)).length:-1;return o})}
// LCD numbers: every line read in four versions; a whole-number part read at least twice counts; a decimal point seen on the line
// (Tesseract often drops it) counts when half the versions agree, decimals read by Tesseract only when three in four agree
function lcdRead(im,deep){const b=lcdBox(im);if(!b)return Promise.resolve([]);
  const V=[[150,15,1],[240,15,0],[240,8,1],[240,15,1]].concat(deep?[[320,15,1],[320,10,0],[200,20,1],[180,12,2]]:[]);
  return segWorker().then(w=>{const votes={};let q=Promise.resolve();
    V.forEach(v=>{q=q.then(()=>lcdLines(im,b,v[0],v[1],v[2]).reduce((p,c,li)=>p.then(()=>w.recognize(c).then(r=>{
      const mm=(r.data&&r.data.text||'').replace(/\s+/g,'').match(/(\d{3,})(?:\.(\d+))?/);if(!mm)return;
      const o=votes[li+'|'+mm[1]]=votes[li+'|'+mm[1]]||{line:li,int:mm[1],n:0,dec:{},geo:{}};o.n++;if(mm[2]){if(!(c.nd&&mm[1].length>=c.nd))o.dec[mm[2]]=(o.dec[mm[2]]||0)+1}
      else if(c.dp>0&&c.dp<mm[1].length&&mm[1].length===c.nd)o.geo[c.dp]=(o.geo[c.dp]||0)+1})),Promise.resolve()))});
    return q.then(()=>Object.values(votes).filter(o=>o.n>=2).map(o=>{const d=Object.entries(o.dec).sort((a,b2)=>b2[1]-a[1])[0],g=Object.entries(o.geo).sort((a,b2)=>b2[1]-a[1])[0];
      return {line:o.line,n:o.n,val:Number(g&&g[1]>=Math.ceil(V.length/2)?o.int.slice(0,+g[0])+'.'+o.int.slice(+g[0]):o.int+(d&&d[1]>=Math.ceil(V.length*0.75)?'.'+d[0]:''))}}).sort((a,b2)=>a.line-b2.line||b2.n-a.n))})}
// a cut-out that is mostly dark has bright digits (white on black wheels): they are turned dark before reading
function cutDark(im,b){const w=Math.max(1,Math.round(b.w)),h=Math.max(1,Math.round(b.h)),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
  x.drawImage(im,b.x,b.y,b.w,b.h,0,0,w,h);const p=x.getImageData(0,0,w,h).data;let s=0;for(let i=0;i<w*h;i++)s+=.299*p[i*4]+.587*p[i*4+1]+.114*p[i*4+2];return s/(w*h)<110}
// red wheels at the right end of a counter are fractions (tenths and less): the cut-out stops before them
function cutRed(im,b){const w=Math.max(1,Math.round(b.w)),h=Math.max(1,Math.round(b.h)),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
  x.drawImage(im,b.x,b.y,b.w,b.h,0,0,w,h);const p=x.getImageData(0,0,w,h).data,red=[];
  for(let xx=0;xx<w;xx++){let n=0;for(let y=0;y<h;y++){const i=(y*w+xx)*4;if(p[i]>60&&p[i]>p[i+1]*1.8&&p[i]>p[i+2]*1.6&&p[i]-p[i+1]>35)n++}red.push(n/h)}
  let r=w-1;while(r>0&&red[r]<0.25)r--;if(r<w*0.5)return Object.assign({},b);
  let l=r;for(;;){while(l>0&&red[l]>=0.25)l--;let g=l;while(g>0&&red[g]<0.25&&l-g<w*0.04)g--;if(g>0&&red[g]>=0.25){l=g;continue}break}
  return l>w*0.3?Object.assign({},b,{w:l*b.w/w}):Object.assign({},b)}
// the digits of a cut-out (a counter window, or a box drawn on the photo): lines as for an LCD, the first line read by the
// seven-segment and the ordinary model on grey and black-and-white pictures; the number read most often (three times or more) wins
let OCR_E=null;
const lineWorker=()=>OCR_E=OCR_E||ocrLib().then(T=>T.createWorker('eng')).then(w=>w.setParameters({tessedit_char_whitelist:'0123456789.',tessedit_pageseg_mode:'7'}).then(()=>w))
  .catch(e=>{OCR_E=null;throw e});
function cutPic(im,r,H,inv,bin){const sc=H/r.h,w=Math.round(r.w*sc),h=Math.round(r.h*sc),c=document.createElement('canvas');c.width=w+40;c.height=h+40;const x=c.getContext('2d');
  x.fillStyle=inv?'#000':'#fff';x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality='high';x.drawImage(im,r.x,r.y,r.w,r.h,20,20,w,h);
  const d=x.getImageData(0,0,c.width,c.height),p=d.data;let lo=255,hi=0;for(let i=0;i<p.length;i+=4){let v=.299*p[i]+.587*p[i+1]+.114*p[i+2];if(inv)v=255-v;p[i]=v;if(v<lo)lo=v;if(v>hi)hi=v}
  for(let i=0;i<p.length;i+=4){let v=(p[i]-lo)*255/Math.max(1,hi-lo);if(bin)v=v<128?0:255;p[i]=p[i+1]=p[i+2]=v}x.putImageData(d,0,0);c.dp=-1;return c}
function cutRead(im,b0){const b=cutRed(im,b0);b.inv=cutDark(im,b);const pics=[];
  [60,100].forEach(H=>[b.inv,!b.inv].forEach(inv=>[false,true].forEach(bin=>pics.push(cutPic(im,b,H,inv,bin)))));
  [[120,15,1],[200,15,0]].forEach(v=>{const c=lcdLines(im,b,v[0],v[1],v[2])[0];if(c)pics.push(c)});
  return Promise.all([segWorker(),lineWorker()]).then(ws=>{const votes={};let q=Promise.resolve();
    pics.forEach(c=>{q=q.then(()=>{
      return ws.reduce((p,w)=>p.then(()=>w.recognize(c).then(r=>{const mm=(r.data&&r.data.text||'').replace(/\s+/g,'').match(/(\d{3,})(?:\.(\d+))?/);if(!mm)return;
        const o=votes[mm[1]]=votes[mm[1]]||{int:mm[1],n:0,geo:{}};o.n++;if(!mm[2]&&c.dp>0&&c.dp<mm[1].length&&mm[1].length===c.nd)o.geo[c.dp]=(o.geo[c.dp]||0)+1})),Promise.resolve())})});
    return q.then(()=>{const all=Object.values(votes).sort((a,b2)=>b2.n-a.n||b2.int.length-a.int.length),o=all[0];if(!o||o.n<3||(all[1]&&all[1].n>=o.n))return null;
      const g=Object.entries(o.geo).sort((a,b2)=>b2[1]-a[1])[0];return Number(g&&g[1]>=2?o.int.slice(0,+g[0])+'.'+o.int.slice(+g[0]):o.int)})})}
// a mechanical counter on the photo, found from its red fraction wheel: the window to its left (about seven wheels) holds the digits
function counterBox(im){const k=Math.min(1,800/Math.max(im.width,im.height)),w=Math.round(im.width*k),h=Math.round(im.height*k),c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d');x.drawImage(im,0,0,w,h);const p=x.getImageData(0,0,w,h).data,m=new Uint8Array(w*h),sn=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++){const R=p[i*4],G=p[i*4+1],B=p[i*4+2];if(R>60&&R>G*1.8&&R>B*1.6&&R-G>35)m[i]=1}
  let best=null;for(let i0=0;i0<w*h;i0++){if(!m[i0]||sn[i0])continue;const st=[i0];sn[i0]=1;let a0=w,a1=0,b0=h,b1=0,n=0;
    while(st.length){const i=st.pop(),px=i%w,py=(i-px)/w;n++;a0=Math.min(a0,px);a1=Math.max(a1,px);b0=Math.min(b0,py);b1=Math.max(b1,py);
      [i-1,i+1,i-w,i+w].forEach(j=>{if(j>=0&&j<w*h&&!sn[j]&&m[j]&&Math.abs((j%w)-px)<=1){sn[j]=1;st.push(j)}})}
    const cw=a1-a0+1,ch=b1-b0+1;if(ch<cw*0.9||ch>cw*3||cw*ch<w*h*0.0003||cw*ch>w*h*0.03||n<cw*ch*0.35)continue;
    if(!best||cw*ch>best.cw*best.ch)best={x0:a0,y0:b0,cw,ch}}
  if(!best)return null;const left=Math.max(0,best.x0-best.cw*7),top=Math.max(0,best.y0-best.ch*0.15),bottom=Math.min(h,best.y0+best.ch*1.15);
  return {x:left/k,y:top/k,w:(best.x0+best.cw-left)/k,h:(bottom-top)/k}}
// the reading on a meter photo: LCD / LED lines first (seven-segment model), then a mechanical counter found by its red wheel,
// else every number on the photo (ordinary model);
// with a previous reading, the number at or above it and nearest to the usual draw is taken
function ocrMeter(f,prev,avg,deep){return ocrLoad(f).then(im=>lcdRead(im,deep).catch(()=>[]).then(L=>{
  if(L.length){const ok=prev!=null?L.filter(o=>o.val>=prev).sort((a,b2)=>Math.abs(a.val-prev-(avg||0))-Math.abs(b2.val-prev-(avg||0))):[];return (ok[0]||L[0]).val}
  // a counter read that does not fit the previous reading and the usual draw gives way to the whole-photo read when that one fits
  const fits=v=>v!=null&&(prev==null||(v>=prev&&!(avg>0&&v>prev+avg*5))),cb=counterBox(im);
  return (cb?cutRead(im,cb).catch(()=>null):Promise.resolve(null)).then(v=>fits(v)?v:
    ocrWorker().then(w=>(deep?[1600,1200,800,600]:[1600,800]).map(n=>ocrCanvas(im,n)).reduce((p,c)=>p.then(t=>w.recognize(c).then(r=>t+' '+(r.data&&r.data.text||''))),Promise.resolve('')))
    .then(t=>{const e=ocrPick(t,prev,avg);return fits(e)||v==null?e:v}))}))}
// the meter reading among the numbers on the photo: at or above the previous reading and nearest to the usual draw.
// Analog meters also show red wheels (fractions) after the counter, so each number is tried with its last 1–3 digits dropped too.
function ocrPick(text,prev,avg){const raw=(text.match(/\d[\d,]*(?:\.\d+)?/g)||[]).map(x=>x.replace(/,/g,'')).filter(x=>x.replace('.','').length>=3),c=[];
  raw.forEach(x=>{const i=x.split('.')[0];c.push(Number(x));for(let d=1;d<=3&&i.length-d>=3;d++)c.push(Number(i.slice(0,-d)))});
  if(prev!=null){const ok=c.filter(n=>n>=prev).sort((a,b)=>Math.abs(a-prev-(avg||0))-Math.abs(b-prev-(avg||0)));if(ok.length)return ok[0]}
  return raw.length?Number(raw.slice().sort((a,b)=>b.replace('.','').length-a.replace('.','').length)[0]):null}
function pIntake(v){
  const D=ENTRY_DATE,st={sample:null,src:'Manual'};
  const nextPending=()=>{const m=RAW_METERS.find(x=>!db.raw.some(e=>e.date===D&&e.meter===x.id));return m?m.id:RAW_METERS[0].id};
  let sel=nextPending();
  v.innerHTML=head('intake')+'<div class="cols2"><div><div class="card"><h3>Intake water meter reading <span class="sp">'+dateChip()+'</span></h3>'+
     '<div class="tabs" id="inMeters" role="tablist" aria-label="Intake meter"></div>'+
     '<div class="photo"><div class="ph-empty" id="phE">'+ic('camera')+'<div>Meter photo</div></div><img id="phI" alt="Meter photo" hidden><div class="scanline" id="scan" hidden></div></div>'+
     '<div class="btnrow"><label class="btn">'+ic('camera')+' Take / upload photo<input type="file" id="phF" accept="image/*" capture="environment" hidden></label><button class="btn" id="phAgain" type="button" hidden>↻ Scan again</button></div><div id="aiBox"></div>'+
     '<div id="inForm" style="margin-top:6px"></div><div id="inInfo"></div>'+
     '<div class="actions"><button class="btn pri" id="inSave" type="button">Save reading</button><button class="btn ghost" id="inClr" type="button">Clear</button></div>'+todayNote+'</div></div>'+
   '<div><div class="card"><h3>Readings · '+dmy(D)+'</h3><div id="rawStatus"></div></div><div class="card"><h3>Month to date</h3><div class="kv" id="rawMtd"></div></div></div></div>'+
   '<div class="card"><h3>Recent readings</h3>'+rfBar('rawF')+'<div id="rawList"></div></div>';
  function chips(){$('#inMeters').innerHTML=RAW_METERS.map(m=>{const done=db.raw.some(e=>e.date===D&&e.meter===m.id);return '<button class="tab'+(m.id===sel?' on':'')+'" data-m="'+m.id+'" type="button" role="tab" aria-selected="'+(m.id===sel)+'">'+m.id+(done?' ✓':'')+' <span class="help" style="color:inherit;opacity:.75">'+(m.kind.indexOf('Digital')===0?'digital':'analog')+'</span></button>'}).join('')}
  function status(){
    $('#rawStatus').innerHTML=RAW_METERS.map(m=>{const e=db.raw.find(x=>x.date===D&&x.meter===m.id);return '<div class="chk"><span class="dot '+(e?'ok':'pend')+'">'+(e?'✓':'!')+'</span><span><b class="mono">'+m.id+'</b> <span class="help">'+esc(m.kind)+'</span></span><span style="margin-left:auto;font-weight:650">'+(e?fmt(e.kl)+' KL':'pending')+'</span></div>'}).join('')+
      '<div class="chk"><span class="dot" aria-hidden="true"></span><b>Total intake water</b><b style="margin-left:auto">'+fmt(dayKL(db.raw,D))+' KL</b></div>';
    const ym=mk(D),md=monthData(ym);
    $('#rawMtd').innerHTML='<div>Month</div><div>'+monthName(ym)+'</div><div>Days recorded</div><div>'+md.rawDays+'</div><div>Total intake water</div><div>'+fmt(md.rawKL/1000,2)+' ML</div><div>Daily average</div><div>'+fmt(md.rawDays?md.rawKL/md.rawDays:0)+' KL</div>'+
      RAW_METERS.map(m=>'<div>'+m.id+'</div><div>'+fmt(sum(md.raw.filter(e=>e.meter===m.id),e=>e.kl))+' KL</div>').join('')}
  const rawTime=m=>entryHM(D,(db.raw.find(e=>e.date===D&&e.meter===m)||{}).time);
  const form=mountForm($('#inForm'),[{k:'curr',l:'Meter reading (KL)',t:'number',req:1,step:'any',ph:'Read from the photo, or type it'},{k:'time',l:'Reading time',t:'time'},{k:'by',l:'Recorded by',t:'text'},{k:'remarks',l:'Remarks',t:'textarea',w:'full'}],{by:frappe.session.user_fullname||'',time:rawTime(sel)},(f,k)=>{if(k==='curr')st.src='Manual';info()});
  function info(){const prev=prevRaw(sel,D),cur=($('[data-k="curr"]',$('#inForm'))||{}).value||'',avg=avgMeter(sel,7),h=$('#inInfo');
    if(prev==null){hint(h,'First reading for '+sel+' — water drawn starts from the next reading.','info');return}
    if(!has(cur)){hint(h,'Previous reading of '+sel+': <b>'+fmt(prev)+' KL</b>'+(db.raw.some(e=>e.date===D&&e.meter===sel)?' · today’s reading is already saved — saving again replaces it.':''),'info');return}
    const kl=N(cur)-prev;
    if(kl<0)hint(h,'Reading is <b>lower</b> than the previous one ('+fmt(prev)+' KL). Check the photo; if the meter was replaced, tell the admin.','bad');
    else if(avg&&Math.abs(kl-avg)/avg>.3)hint(h,'Water drawn: <b>'+fmt(kl)+' KL</b> — unusual for '+sel+' (7-day average '+fmt(avg)+' KL). Please re-check the photo.','warn');
    else hint(h,'Previous '+fmt(prev)+' KL → water drawn today <b>'+fmt(kl)+' KL</b> · normal for '+sel+'.','ok')}
  const img=$('#phI'),setImg=src=>{img.src=src;img.hidden=false;$('#phE').hidden=true;$('#aiBox').innerHTML=''};
  const resetPhoto=()=>{st.sample=null;st.photo=null;st.up=null;st.file=null;$('#phAgain').hidden=true;img.hidden=true;$('#phE').hidden=false;$('#aiBox').innerHTML=''};
  $('#inMeters').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b)return;sel=b.dataset.m;form.set('curr','');form.set('time',rawTime(sel));st.src='Manual';resetPhoto();chips();info()});
  // numbers on the photo; the one at or above the previous reading and nearest to the usual daily draw is taken
  const useBtn=v=>' <button class="btn sm" type="button" data-use="'+esc(String(v))+'">Use '+esc(String(v))+'</button>';
  $('#aiBox').addEventListener('click',e=>{const u=e.target.dataset&&e.target.dataset.use;if(u==null)return;form.set('curr',u);st.src='Photo';info();
    hint($('#aiBox'),'Using <b>'+esc(u)+'</b> from the photo — check it against the photo before saving.','ok')});
  const ocrRead=(f,up,deep)=>{const box=$('#aiBox');hint(box,'Reading the number from the photo…','info');
    return ocrMeter(f,prevRaw(sel,D),avgMeter(sel,7),deep).then(best=>{if(st.up===up)ocrShow(best)})
      .catch(()=>{if(st.up===up)hint(box,'The photo could not be read — type the reading.','warn')})};
  // the number read: put in the box when it fits the previous reading and the usual draw, else shown with a Use button
  const ocrShow=best=>{const box=$('#aiBox');
      if(best==null){hint(box,'No number could be read from the photo — type the reading.','warn');return}
      const pv=prevRaw(sel,D),av=avgMeter(sel,7);if(pv!=null&&(best<pv||(av>0&&best>pv+av*5))){hint(box,'The photo shows <b>'+esc(String(best))+'</b>, '+(best<pv?'lower than the previous reading ('+fmt(pv)+' KL)':'far above the expected reading (about '+fmt(pv+av)+' KL)')+' — not filled in. Check the photo, or'+useBtn(best),'warn');return}
      const typed=form.get('curr');if(!has(typed)){form.set('curr',String(best));st.src='Photo';info()}
      hint(box,'Read <b>'+esc(String(best))+'</b> from the photo'+(has(typed)&&N(typed)!==best?' · you typed '+esc(typed)+useBtn(best):' — check it against the photo before saving.'),'ok')};
  const aiRead=(u,up,f)=>{const m=RAW_METERS.find(x=>x.id===sel)||{},scan=$('#scan'),box=$('#aiBox');scan.hidden=false;
    API.readMeter({file_url:u,meter:[m.id,m.name].filter(Boolean).join(' · ')+' (reading in KL)'}).then(r=>{if(st.up!==up)return;if(!r||(!r.ok&&!r.msg))return ocrRead(f,up);
      if(!r.ok){hint(box,esc(r.msg),'warn');return}
      const val=String(r.reading),typed=form.get('curr'),kwh=/kwh/i.test(r.unit||'');
      if(!has(typed)&&!kwh){form.set('curr',val);st.src='Photo';info()}
      hint(box,'AI read <b>'+esc(val)+'</b>'+(r.unit?' '+esc(r.unit):'')+' from the photo'+(has(typed)&&N(typed)!==N(val)?' · you typed '+esc(typed):'')+' — check it before saving.'+(kwh?' This looks like an electricity meter (kWh), not '+esc(m.id||'the intake meter')+'.':''),kwh?'warn':'ok')})
      .catch(()=>st.up===up?ocrRead(f,up):null).finally(()=>{if(st.up===up)scan.hidden=true})};
  $('#phF').onchange=e=>{const f=e.target.files[0];if(!f)return;if(st.src==='Photo'){form.set('curr','');info()}st.file=f;$('#phAgain').hidden=false;st.sample=null;setImg(URL.createObjectURL(f));st.photo=null;const up=st.up=API.upload(f).then(u=>{if(st.up===up){st.photo=u;aiRead(u,up,f)}}).catch(()=>{if(st.up===up){st.up=null;toast('Photo upload failed — take it again.',1)}})};
  $('#phAgain').onclick=()=>{if(!st.file)return;if(st.src==='Photo'){form.set('curr','');info()}const b=$('#phAgain');b.disabled=true;Promise.resolve(ocrRead(st.file,st.up,true)).finally(()=>{b.disabled=false})};
  const list=()=>{$('#rawList').innerHTML=table([{h:'Date',f:e=>dmy(e.date)},{h:'Time',f:e=>e.time||'—'},{h:'Meter',f:e=>'<b class="mono">'+e.meter+'</b>'},{h:'Reading (KL)',n:1,f:e=>fmt(e.curr)},{h:'Drawn (KL)',n:1,f:e=>'<b>'+fmt(e.kl)+'</b>'},
      {h:'Source',f:e=>e.photo?'<a href="'+esc(e.photo)+'" target="_blank" rel="noopener">'+badge('Photo','ok')+'</a>':badge(e.src,e.src==='Photo'?'ok':'mute')},{h:'Recorded by',f:e=>esc(e.by)},{h:'Remarks',f:e=>esc(e.remarks)||'—'}].concat((CAN_DEL||CAN_EDIT)?[{h:'',f:e=>actCell('WOM Intake Reading',e.name,'rdel')}]:[]),rfRows('rawF',db.raw,e=>e.date).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:a.meter<b.meter?-1:1),{page:10,ord:'rawF',empty:rfEmpty('rawF')});bindDel($('#rawList'),'rdel','WOM Intake Reading','intake','The next reading of this meter keeps the figures it was saved with \u2014 check it after deleting.<br>The History page will still show who made this entry.')};
  $('#inSave').onclick=()=>{if(st.up&&!st.photo){toast('The photo is still uploading — save again in a moment.',1);return}if(!form.check()){toast('Enter the meter reading — from the photo or typed.',1);return}
    const x=form.vals(),prev=prevRaw(sel,D),curr=N(x.curr);
    if(prev!=null&&curr<prev){toast('Reading is lower than the previous one ('+fmt(prev)+' KL). Check the photo.',1);return}
    const nxR=sortBy(db.raw.filter(e=>e.meter===sel&&e.date>D),'date')[0];if(nxR&&curr>N(nxR.curr)){toast('Reading is higher than the next saved reading ('+fmt(nxR.curr)+' KL on '+dmy(nxR.date)+').',1);return}
    const kl=prev==null?0:curr-prev,now=x.time||defHM(),saved=sel;
    db.raw=db.raw.filter(e=>!(e.date===D&&e.meter===saved));
    db.raw.push({date:D,time:now,meter:saved,prev:prev==null?curr:prev,curr,kl,src:st.photo?'Photo':'Manual',by:x.by,remarks:x.remarks,photo:st.photo||''});
    const nx=sortBy(db.raw.filter(e=>e.meter===saved&&e.date>D),'date')[0];if(nx){nx.prev=curr;nx.kl=N(nx.curr)-curr}
    db.wtp.forEach(w=>{if(w.date===D||(nx&&w.date===nx.date))w.raw=dayKL(db.raw,w.date)});save();
    const left=RAW_METERS.filter(m=>!db.raw.some(e=>e.date===D&&e.meter===m.id)).length;
    toast(saved+' saved — '+fmt(kl)+' KL'+(left?' · '+left+' meter'+(left===1?'':'s')+' left for today':' · all '+RAWN()+' done, total '+fmt(dayKL(db.raw,D))+' KL'));
    sel=nextPending();form.set('curr','');form.set('time',rawTime(sel));form.set('remarks','');st.src='Manual';resetPhoto();chips();status();info();list()};
  $('#inClr').onclick=()=>{form.set('curr','');form.set('remarks','');st.src='Manual';resetPhoto();info()};
  chips();status();info();rfBind('rawF',list);list()}

/* ============ WTP: two sub-modules in the menu (water quality with the clear water meter, chemical dosing) ============ */
const wtpDay=d=>{const w=db.wtp.find(x=>x.date===d);return {raw:w&&N(w.raw)?N(w.raw):dayKL(db.raw,d),kl:w&&N(w.kl)?N(w.kl):null}};
const lossCell=(raw,kl)=>{const l=kl!=null?lossPct(raw,kl):null;return l==null?'—':l>C.treatAlarm?badge(fmt(l,1)+'%','bad'):l>C.treatAllow?badge(fmt(l,1)+'%','warn'):fmt(l,1)+'%'};
const WATER_COLS=[{h:'Intake (KL)',n:1,f:e=>{const x=wtpDay(e.date);return x.raw?fmt(x.raw):'—'}},{h:'Clear (KL)',n:1,f:e=>{const x=wtpDay(e.date);return x.kl!=null?'<b>'+fmt(x.kl)+'</b>':'—'}},
  {h:'Loss (KL)',n:1,f:e=>{const x=wtpDay(e.date);return x.kl!=null&&x.raw?fmt(x.raw-x.kl):'—'}},{h:'Loss',n:1,f:e=>{const x=wtpDay(e.date);return lossCell(x.raw,x.kl)}}];
function pWtp(v,part){
  const tab=part,D=ENTRY_DATE;let wq=null,wm=null;
  const PARTS=[['wq','wtpq','Water Quality'],['chem','wtpc','Chemical Dosing']],me=PARTS.find(p=>p[0]===part);
  const rec=()=>db.wtp.find(w=>w.date===D)||null,r0=rec()||{},q0=r0.q||{},qr=q0.r||{},qc=q0.c||{};
  // raw water flow is fetched from Intake Water; the clear water meter reading is typed on the water quality page
  const rawToday=RAW_METERS.map(m=>db.raw.find(e=>e.date===D&&e.meter===m.id)).filter(Boolean),
    rawTxt=rawToday.length?fmt(sum(rawToday,e=>N(e.kl)))+' KL · reading '+rawToday.map(e=>(RAW_METERS.length>1?e.meter+' ':'')+fmt(e.curr)+(N(e.prev)===N(e.curr)?' (first reading)':'')).join(', ')+(rawToday.length<RAW_METERS.length?' · '+rawToday.length+' of '+RAWN():''):'Not entered yet in Intake Water',
    rawHelp='From Intake Water'+(rawToday.length?': '+rawToday.map(e=>e.meter+' '+fmt(e.kl)).join(' · '):' ('+RAW_METERS.map(m=>m.id).join(', ')+')');
  v.innerHTML=head(me[1])+'<div class="card"><div class="toolbar" style="margin-bottom:12px;align-items:center"><div><h3 style="font-size:16px;margin:0">'+me[2]+'</h3></div><span style="margin-left:auto">'+dateChip()+'</span></div>'+
    '<div class="wpart" id="wTabs" aria-label="Today’s WTP entries"></div>'+
    '<div data-sec="wq"><div id="wqWhen"></div><div class="wqpair"><div><div class="sec">Raw water</div><div id="wqR"></div></div><div><div class="sec">Clear water</div><div id="wqC"></div></div></div><div id="wmHint" style="margin-top:12px"></div><div id="wqHint"></div></div>'+
    '<div data-sec="meter" hidden><div id="wmForm"></div></div>'+
    '<div data-sec="chem" hidden><div class="toolbar" style="margin-bottom:10px;align-items:center"><b style="font-size:13px">Stock in the WTP store</b><div id="wStock" style="display:flex;gap:6px;flex-wrap:wrap"></div><button class="btn pri sm" id="wDoseAdd" type="button" style="margin-left:auto">+ Add chemical</button></div>'+
      '<div class="tw"><table class="t"><thead><tr><th>Chemical</th><th class="n">Stock available</th><th class="n">Used today</th><th class="n">Dose (ppm)</th><th>Check</th><th class="n">Stock after save</th><th></th></tr></thead><tbody id="wDose"></tbody></table></div>'+
      '</div>'+
    '<div class="actions"><button class="btn pri" id="wSave" type="button">Save '+me[2].toLowerCase()+'</button><span class="note" id="wSum"></span></div>'+todayNote+'</div>'+
    '<div class="card"><h3>'+(part==='wq'?'Recent tests':'Recent days')+'</h3>'+rfBar('wF',part==='wq'?[{l:'Result',o:[{v:'att',l:'Needs attention'},{v:'ok',l:'Within limits'}]}]:[{l:'Chemical',o:CHEMS.map(c=>({v:c.id,l:c.id}))}])+'<div id="wList"></div></div>'+
    '<div class="modal-bg" id="mAdd" hidden><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mAddT">'+
      '<div class="toolbar" style="margin-bottom:10px;align-items:center"><h3 id="mAddT" style="margin:0">Add chemical</h3><button class="x" id="mClose" type="button" aria-label="Close" style="margin-left:auto;font-size:22px">×</button></div>'+
      '<div class="seg" id="mMode" style="grid-template-columns:1fr 1fr"><button class="tab on" data-m="old" type="button">Existing chemical</button><button class="tab" data-m="new" type="button">New chemical</button></div>'+
      '<div id="mOld"><div class="fld"><label for="mChem">Chemical</label><select id="mChem"></select></div></div>'+
      '<div id="mNew" hidden><div class="fgrid"><div class="fld"><label for="mName">Chemical name <i class="req">*</i></label><input id="mName" placeholder="e.g. Bleaching powder"></div><div class="fld"><label for="mUom">Unit</label><select id="mUom"><option>kg</option><option>L</option></select></div>'+
        '<div class="fld"><label for="mOpen">Opening stock</label><input id="mOpen" type="number" step="any" min="0" placeholder="0"></div><div class="fld"><label for="mUse">Purpose</label><input id="mUse" placeholder="e.g. Disinfection backup"></div></div></div>'+
      '<div class="fgrid" style="margin-top:14px"><div class="fld"><label for="mUsed">Used today</label><input id="mUsed" type="number" step="any" min="0" placeholder="Qty"></div><div class="fld"><label for="mRecv">New stock received today</label><input id="mRecv" type="number" step="any" min="0" placeholder="Optional"></div></div>'+
      '<div id="mInfo"></div><div class="actions"><button class="btn pri" id="mOk" type="button">Add</button><button class="btn ghost" id="mCancel" type="button">Cancel</button></div></div></div>';
  // ---- water quality: raw and clear side by side (pH / turbidity / chlorine); raw flow fetched, clear water meter typed here
  const gv=k=>{const e=$('[data-k="'+k+'"]',v);return e?e.value:''};
  function judge(){const a=judgeWQ({ph:gv('r_ph'),tu:gv('r_tu'),cl:gv('r_cl')},true),b=judgeWQ({ph:gv('c_ph'),tu:gv('c_tu'),cl:gv('c_cl')},false);
    $('#wqHint').innerHTML=(a.level==='warn'||a.level==='bad'?'<div class="hint '+a.level+'">Raw water: '+esc(a.text)+'</div>':'')+(b.level==='warn'||b.level==='bad'?'<div class="hint '+b.level+'">Clear water: '+esc(b.text)+'</div>':'');drawTabs()}
  const wqR=mountForm($('#wqR'),[{k:'r_ph',l:'pH',t:'number',step:'0.01',min:0,ph:'Enter pH'},{k:'r_tu',l:'Turbidity (NTU)',t:'number',step:'any',min:0,ph:'Enter turbidity'},{k:'r_cl',l:'Chlorine (ppm)',t:'number',step:'0.01',min:0,ph:'Enter chlorine'},{k:'r_flow',l:'Raw water flow today',t:'text',ro:1}],
    {r_flow:rawTxt},judge);
  const wqC=mountForm($('#wqC'),[{k:'c_ph',l:'pH',t:'number',step:'0.01',min:0,ph:'Enter pH'},{k:'c_tu',l:'Turbidity (NTU)',t:'number',step:'any',min:0,ph:'Enter turbidity'},{k:'c_cl',l:'Chlorine (ppm)',t:'number',step:'0.01',min:0,ph:'Enter chlorine'},
      {k:'c_rd',l:'Clear water meter reading (KL)',t:'number',step:'any',ph:'End reading'}],
    {c_rd:r0.end},(f,k)=>{if(k==='c_rd'&&wm){wm.set('end',f.get('c_rd'));wm.refresh()}judge()});
  const wqT=mountForm($('#wqWhen'),[{k:'t',l:'Test time',t:'time'}],{t:entryHM(D,'')});
  wq={vals:()=>Object.assign({},wqR.vals(),wqC.vals())};
  // ---- clear water meter (not shown on its own any more): works out start, today's KL and the loss against intake
  wm=mountForm($('#wmForm'),[{k:'meter',l:'Clear water flow meter',t:'select',o:CW_METERS.map(m=>({v:m.id,l:m.id+' · '+m.name})),req:1},{k:'time',l:'Reading time',t:'time'},
      {k:'start',l:'Start reading (KL)',t:'number',ro:1,step:'any'},{k:'end',l:'End reading (KL)',t:'number',step:'any',ph:'0.00'},
      {k:'kl',l:'Clear water today (KL)',t:'calc'},{k:'raw',l:'Intake water today (KL)',t:'number',ro:1,step:'any'},
      {k:'loss',l:'Loss (intake − clear)',t:'calc',help:'Allowed up to '+C.treatAllow+'%; above '+C.treatAlarm+'% raises an alarm.'},{k:'remarks',l:'Remarks',t:'textarea',w:'full'}],
    {meter:r0.meter||CW_METERS[0].id,time:entryHM(D,r0.time),end:r0.end},(f,k)=>{
      if(k==='meter'||k===null){const p=r0.meter===f.get('meter')&&has(r0.start)?r0.start:prevCW(f.get('meter'),D);f.set('start',p==null?'':p);const r=dayKL(db.raw,D);f.set('raw',r||'')}
      const e=f.get('end'),s=f.get('start'),kl=has(e)&&has(s)?N(e)-N(s):null;f.set('kl',kl==null?'':kl);
      const raw=N(f.get('raw')),loss=kl!=null?lossPct(raw,kl):null;f.set('loss',loss==null?'':loss.toFixed(1)+' %');
      const ch=$('[data-k="c_rd"]',v),chH=ch&&ch.parentNode.querySelector('.help');
      if(chH)chH.textContent=(has(s)?'Start '+fmt(s)+' ('+f.get('meter')+', last saved reading)':'No earlier reading for '+f.get('meter'))+(kl!=null?' → clear water today '+fmt(kl)+' KL':'');
      const h=$('#wmHint');
      if(kl!=null&&kl<0)hint(h,'End reading is lower than start — please check.','bad');
      else if(kl!=null&&!raw)hint(h,'','info');
      else if(loss!=null&&loss<0)hint(h,'Clear water is more than intake water — one of the meters is wrong.','bad');
      else if(loss!=null&&loss>C.treatAlarm)hint(h,'<b>Alarm:</b> loss is <b>'+loss.toFixed(1)+'%</b>, above '+C.treatAlarm+'%. Check backwash water, leaks or the meters.','bad');
      else if(loss!=null&&loss>C.treatAllow)hint(h,'Loss <b>'+loss.toFixed(1)+'%</b> is above the '+C.treatAllow+'% allowance.','warn');
      else if(loss!=null)hint(h,'Intake '+fmt(raw)+' KL · clear '+fmt(kl)+' KL · loss '+loss.toFixed(1)+'% — within the '+C.treatAllow+'% allowance.','ok');
      else hint(h,'','info');
      updDose()});
  // ---- chemical dosing: rows per chemical; the popup picks any chemical (or creates one) and can add received stock
  function clearKL(){return N(($('[data-k="kl"]',$('#wmForm'))||{}).value)}
  function oldQty(c){return sum(((rec()||{}).dosing||[]).filter(d=>d.chem===c),d=>N(d.qty))}
  function doseRow(chem,qty){const c=CHEMS.find(x=>x.id===chem)||{uom:''};return '<tr class="dr" data-c="'+esc(chem)+'"><td><b>'+esc(chem)+'</b>'+''+'</td><td class="n d-av"></td><td class="n"><input class="d-q" type="number" step="any" min="0" style="width:120px" placeholder="Qty" value="'+(qty==null?'':qty)+'" aria-label="'+esc(chem)+' used today"> <span class="help">'+esc(c.uom)+'</span></td><td class="n d-ppm">—</td><td class="d-chk"></td><td class="n d-stk"></td><td><button class="x d-del" type="button" title="Remove from today’s list">×</button></td></tr>'}
  const rowOf=chem=>$$('#wDose .dr').find(tr=>tr.dataset.c===chem);
  function stockChips(){$('#wStock').innerHTML=CHEMS.map(c=>{const n=stockNow(c.id);return badge(c.id+': '+fmt(n)+' '+c.uom,c.reorder&&n<c.reorder?'bad':'mute')}).join('')}
  function updDose(){const tb=$('#wDose');if(!tb)return;const k=clearKL();
    $$('.dr',tb).forEach(tr=>{const c=CHEMS.find(x=>x.id===tr.dataset.c);if(!c)return;const q=$('.d-q',tr).value,avail=stockNow(c.id)+oldQty(c.id),after=avail-N(q);
      $('.d-av',tr).textContent=fmt(avail)+' '+c.uom;
      if(has(q)&&k>0){const p=N(q)*1000/k;$('.d-ppm',tr).textContent=fmt(p,2);$('.d-chk',tr).innerHTML=c.max>c.min&&c.max<1e6?(p<c.min||p>c.max?badge('outside '+c.min+'–'+c.max,'warn'):badge('usual '+(c.typ||''),'ok')):'<span class="help">no target set</span>'}
      else{$('.d-ppm',tr).textContent='—';$('.d-chk',tr).innerHTML=has(q)?'':''}
      $('.d-stk',tr).innerHTML=(after<0?'<b style="color:var(--bad)">':'<b>')+fmt(after)+' '+c.uom+'</b>'});drawTabs()}
  function resetDose(){const r=rec()||{};const rows=CHEMS.map(c=>{const d=(r.dosing||[]).find(x=>x.chem===c.id);return doseRow(c.id,d?d.qty:null)});
    $('#wDose').innerHTML=rows.join('');stockChips();updDose()}
  $('#wDose').addEventListener('input',updDose);
  $('#wDose').addEventListener('click',e=>{if(e.target.classList.contains('d-del')){e.target.closest('tr').remove();updDose()}});
  // ---- popup
  let mode='old';const M=$('#mAdd');
  const mChem=()=>mode==='new'?null:CHEMS.find(c=>c.id===$('#mChem').value);
  function mInfo(){const c=mChem(),used=N($('#mUsed').value),recv=N($('#mRecv').value);
    if(mode==='new'){const nm=$('#mName').value.trim(),u=$('#mUom').value,op=N($('#mOpen').value);hint($('#mInfo'),nm?'<b>'+esc(nm)+'</b>: opening '+fmt(op)+(recv?' + received '+fmt(recv):'')+(used?' − used today '+fmt(used):'')+' = <b>'+fmt(op+recv-used)+' '+u+'</b>':'Enter the new chemical’s name.',op+recv-used<0?'bad':'info');return}
    if(!c){hint($('#mInfo'),'','info');return}const row=rowOf(c.id),inRow=row?N($('.d-q',row).value):0,avail=stockNow(c.id)+oldQty(c.id),after=avail+recv-(used||inRow);
    hint($('#mInfo'),'Stock now <b>'+fmt(avail)+' '+c.uom+'</b>'+(recv?' + received '+fmt(recv):'')+' − used today '+fmt(used||inRow)+' = <b>'+fmt(after)+' '+c.uom+'</b> after saving',after<0?'bad':'info')}
  function setMode(m){mode=m;$$('#mMode .tab').forEach(b=>b.classList.toggle('on',b.dataset.m===m));$('#mOld').hidden=m!=='old';$('#mNew').hidden=m!=='new';mInfo();(m==='new'?$('#mName'):$('#mUsed')).focus()}
  function openAdd(){$('#mChem').innerHTML=CHEMS.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.id)+' — stock '+fmt(stockNow(c.id))+' '+esc(c.uom)+'</option>').join('');
    ['mUsed','mRecv','mName','mOpen','mUse'].forEach(id=>$('#'+id).value='');M.hidden=false;setMode('old')}
  const closeAdd=()=>{M.hidden=true;$('#wDoseAdd').focus()};
  $('#wDoseAdd').onclick=openAdd;$('#mClose').onclick=closeAdd;$('#mCancel').onclick=closeAdd;
  M.addEventListener('click',e=>{if(e.target===M)closeAdd()});M.addEventListener('keydown',e=>{if(e.key==='Escape')closeAdd()});
  $('#mMode').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(b)setMode(b.dataset.m)});
  ['mChem','mUsed','mRecv','mName','mOpen','mUom'].forEach(id=>{$('#'+id).addEventListener('input',mInfo);$('#'+id).addEventListener('change',mInfo)});
  $('#mOk').onclick=()=>{const used=N($('#mUsed').value),recv=N($('#mRecv').value);let c=mChem(),msg=[];
    if(mode==='new'){const nm=$('#mName').value.trim();if(!nm){toast('Enter the chemical name.',1);$('#mName').focus();return}
      if(CHEMS.some(x=>x.id.toLowerCase()===nm.toLowerCase())){toast(nm+' is already in the chemical master — choose it under Existing chemical.',1);return}
      const op=N($('#mOpen').value);if(op+recv-used<0){toast('Used today is more than the stock of '+nm+'.',1);return}
      c={id:nm,uom:$('#mUom').value,use:$('#mUse').value.trim(),min:0,max:1e9,typ:'',reorder:0,open:op};CHEMS.push(c);save();msg.push(nm+' added to the chemical master')}
    else{if(!c){toast('Choose a chemical.',1);return}if(!used&&!recv){toast('Enter the quantity used today or the new stock received.',1);$('#mUsed').focus();return}
      if(stockNow(c.id)+oldQty(c.id)+recv-used<0){toast('Used today is more than the available '+c.id+' stock.',1);return}}
    if(recv>0){db.stock.push({date:D,chem:c.id,type:'Receipt',qty:recv,ref:'Received at WTP',remarks:'Added from WTP dosing'});save();msg.push(fmt(recv)+' '+c.uom+' added to '+c.id+' stock')}
    let row=rowOf(c.id);if(!row){$('#wDose').insertAdjacentHTML('beforeend',doseRow(c.id,null));row=rowOf(c.id)}
    if(used>0){$('.d-q',row).value=used;msg.push(fmt(used)+' '+c.uom+' '+c.id+' used today — saved with the WTP entry')}
    M.hidden=true;stockChips();updDose();toast(msg.join(' · ')||'Done')};
  // ---- today’s status of the two WTP entries, save
  function filled(){if(!wq||!wm)return {};const a=wq.vals(),b=wm.vals();return {wq:['r_ph','r_tu','r_cl','c_ph','c_tu','c_cl'].some(x=>has(a[x])),meter:has(b.end),chem:$$('#wDose .d-q').some(i=>N(i.value)>0)}}
  function drawTabs(){const el=$('#wTabs');if(!el||!wq||!wm)return;const f=filled(),r=rec()||{},nT=db.wq.filter(x=>x.date===D).length,sv={wq:nT>0||N(r.kl)>0,chem:!!(r.dosing&&r.dosing.length)};
    el.innerHTML=''+PARTS.map(p=>'<a href="#'+p[1]+'" class="b '+(sv[p[0]]?'ok':'mute')+(p[0]===tab?' cur':'')+'"'+(p[0]===tab?' aria-current="page"':'')+'>'+p[2]+(p[0]==='wq'&&nT?' · '+nT+' test'+(nT===1?'':'s')+' '+dayWord(D):sv[p[0]]?' ✓ saved':' · not yet')+'</a>').join('');
    $$('[data-sec]',v).forEach(s=>s.hidden=s.dataset.sec!==tab);
    $('#wSum').textContent=tab==='wq'?(f.meter&&clearKL()?fmt(clearKL())+' KL clear water':''):tab==='chem'?(f.chem?$$('#wDose .d-q').filter(i=>N(i.value)>0).length+' chemicals':''):''}
  const wqv=(a,p)=>({ph:has(a[p+'ph'])?N(a[p+'ph']):null,tu:has(a[p+'tu'])?N(a[p+'tu']):null,cl:has(a[p+'cl'])?N(a[p+'cl']):null});
  function list(){const qs=x=>x?[x.ph,x.tu,x.cl].map(y=>has(y)?y:'—').join(' · '):'—';
    if(tab==='wq'){$('#wList').innerHTML=table([{h:'Date',f:e=>dmy(e.date)},{h:'Time',f:e=>esc(e.time||'')},{h:'Raw pH · NTU · Cl',f:e=>qs(e.r)},
      {h:'Clear pH · NTU · Cl',f:e=>{const j=judgeWQ(e.c,false);return badge(qs(e.c),j.level==='mute'?'mute':j.level)}},...WATER_COLS,{h:'Recorded by',f:e=>esc(e.by||'')}].concat((CAN_DEL||CAN_EDIT)?[{h:'',f:e=>actCell('WOM Water Quality Test',e.name,'qdel')}]:[]),
      rfRows('wF',db.wq,e=>e.date,e=>{const x=rfv('wF','x'),l=judgeWQ(e.c,false).level;return !x||(x==='att'?l==='warn'||l==='bad':l==='ok')}).sort((a,b)=>(b.date+' '+(b.time||'')).localeCompare(a.date+' '+(a.time||''))),{page:10,ord:'wF',empty:rfEmpty('wF')});bindDel($('#wList'),'qdel','WOM Water Quality Test','wtpq');return}
    $('#wList').innerHTML=table([{h:'Date',f:e=>dmy(e.date)},{h:'Intake (KL)',n:1,f:e=>fmt(e.raw)},{h:'Clear (KL)',n:1,f:e=>N(e.kl)?'<b>'+fmt(e.kl)+'</b>':'—'},
      {h:'Loss (KL)',n:1,f:e=>N(e.kl)&&N(e.raw)?fmt(N(e.raw)-N(e.kl)):'—'},{h:'Loss',n:1,f:e=>{const l=N(e.kl)?lossPct(e.raw,e.kl):null;return l==null?'—':l>C.treatAlarm?badge(fmt(l,1)+'%','bad'):l>C.treatAllow?badge(fmt(l,1)+'%','warn'):fmt(l,1)+'%'}},
      {h:'Chemicals used · ppm',f:e=>(e.dosing||[]).map(d=>{const c=CHEMS.find(x=>x.id===d.chem);return esc(d.chem)+' '+fmt(d.qty)+' '+(c?c.uom:'')+(N(e.kl)?' <span class="help">('+fmt(d.qty*1000/e.kl,1)+')</span>':'')}).join(' · ')||'—'}].concat((CAN_DEL||CAN_EDIT)?[{h:'',f:e=>actCell('WOM WTP Entry',e.name,'wdel')}]:[]),sortBy(rfRows('wF',db.wtp,e=>e.date,e=>{const x=rfv('wF','x');return !x||(e.dosing||[]).some(d=>d.chem===x&&N(d.qty)>0)}),'date').reverse(),{page:10,ord:'wF',empty:rfEmpty('wF')});bindDel($('#wList'),'wdel','WOM WTP Entry','wtpc','A day\u2019s whole WTP entry goes \u2014 the clear water reading, the water quality values and the chemicals dosed.<br>The History page will still show who made it.')}
  $('#wSave').onclick=()=>{const f=filled(),a=wq.vals(),b=wm.vals(),r0=rec(),mNew=f.meter&&!(r0&&has(r0.end)&&N(r0.end)===N(b.end));let dosing=null,test=null;
    if(tab==='wq'){if(!f.wq&&!mNew){toast('Enter the test values.',1);return}
      if(mNew&&has(b.start)&&N(b.end)<N(b.start)){toast('Clear water meter reading is lower than the last reading ('+fmt(b.start)+').',1);$('[data-k="c_rd"]',v).focus();return}
      const nxW=mNew&&sortBy(db.wtp.filter(w=>w.date>D&&has(w.end)&&w.meter===b.meter),'date')[0];if(nxW&&N(b.end)>N(nxW.end)){toast('Clear water meter reading is higher than the next saved reading ('+fmt(nxW.end)+' on '+dmy(nxW.date)+').',1);return}}
    if(tab==='chem'){const agg={};$$('#wDose .dr').forEach(tr=>{const q=N($('.d-q',tr).value);if(q>0){const id=tr.dataset.c;agg[id]=(agg[id]||0)+q}});
      dosing=Object.keys(agg).map(id=>({chem:id,qty:agg[id]}));if(!dosing.length&&!((rec()||{}).dosing||[]).length){toast('Enter the quantity used for at least one chemical.',1);return}
      const short=dosing.find(x=>stockNow(x.chem)+oldQty(x.chem)-x.qty<0);
      if(short){toast('Not enough '+short.chem+' in the WTP store ('+fmt(stockNow(short.chem)+oldQty(short.chem))+'). Add a receipt in Chemical Stock first.',1);return}}
    const old=rec()||{date:D},r=Object.assign({},old,{date:D,by:frappe.session.user_fullname||'Lab in-charge',raw:dayKL(db.raw,D)});
    if(tab==='wq'&&f.wq){test={date:D,time:wqT.get('t')||defHM(),r:wqv(a,'r_'),c:wqv(a,'c_'),by:frappe.session.user_fullname||'',remarks:''};db.wq.push(test)}
    if(tab==='wq'&&mNew)Object.assign(r,{meter:b.meter,time:b.time||defHM(),start:has(b.start)?N(b.start):N(b.end),end:N(b.end),kl:has(b.start)?N(b.end)-N(b.start):0});
    if(tab==='chem')r.dosing=dosing;
    if(tab!=='wq'||mNew){db.wtp=db.wtp.filter(w=>w.date!==D);db.wtp.push(r)}
    if(tab==='wq'&&mNew){const nx=sortBy(db.wtp.filter(w=>w.date>D&&has(w.end)&&w.meter===r.meter),'date')[0];if(nx){nx.start=r.end;nx.kl=N(nx.end)-N(r.end)}}save();
    const l=N(r.kl)?lossPct(r.raw,r.kl):null,cl=test?test.c.cl:null,clBad=tab==='wq'&&has(cl)&&LIM('clMin')!=null&&cl<LIM('clMin'),lBad=tab==='wq'&&mNew&&l!=null&&l>C.treatAlarm;
    toast(tab==='wq'?(test?'Test saved at '+test.time:'Clear water meter saved')+(mNew?' — '+fmt(r.kl)+' KL clear water':'')+(lBad?' · loss alarm '+fmt(l,1)+'%':'')+(clBad?' · chlorine alarm':''):'Chemical dosing saved — '+dosing.length+' chemical'+(dosing.length===1?'':'s')+' deducted from stock',clBad||lBad);
    if(test){['r_ph','r_tu','r_cl','c_ph','c_tu','c_cl'].forEach(k=>{const e=$('[data-k="'+k+'"]',v);if(e)e.value=''});wqT.set('t',entryHM(D,''));judge()}
    wm.refresh();resetDose();list();drawTabs()};
  resetDose();drawTabs();rfBind('wF',list);list()}

/* ============ Chemical stock (WTP store) ============ */
function pStock(v){
  let sel=CHEMS[0].id;
  v.innerHTML=head('stock')+'<div class="row" id="skCards" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))"></div>'+
    '<div class="card"><h3>Stock received</h3><div id="skForm"></div><div id="skHint"></div><div class="actions"><button class="btn pri" id="skSave" type="button">Save stock entry</button></div></div>'+
    
    '<div class="card"><h3>Stock ledger</h3><div class="tabs" id="skTabs"></div><div id="skLed"></div></div>';
  const form=mountForm($('#skForm'),[{k:'date',l:'Date',t:'date',req:1},{k:'chem',l:'Chemical',t:'select',o:CHEMS.map(c=>c.id),blank:false,req:1},{k:'qty',l:'Quantity received',t:'number',step:'any',min:0,req:1},{k:'remarks',l:'Remarks',t:'textarea',w:'full'}],{date:TODAY,chem:CHEMS[0].id},(f)=>{
    const c=CHEMS.find(x=>x.id===f.get('chem'))||CHEMS[0],now=stockNow(c.id),q=N(f.get('qty')),after=now+q;
    hint($('#skHint'),'Current '+esc(c.id)+' stock: <b>'+fmt(now)+' '+c.uom+'</b>'+(q?' → after this entry <b>'+fmt(after)+' '+c.uom+'</b>':''),after<0?'bad':'info')});
  const draw=()=>{
    $('#skCards').innerHTML=CHEMS.map(c=>{const now=stockNow(c.id),avg=useAvg(c.id);return kpi(esc(c.id),fmt(now),'~'+fmt(avg)+' '+c.uom+'/day · '+(avg?fmt(now/avg,0)+' days left':'—')+' '+(c.reorder&&now<c.reorder?badge('re-order','bad'):badge('ok','ok')),c.uom)}).join('');
    $('#skTabs').innerHTML=CHEMS.map(c=>'<button class="tab'+(c.id===sel?' on':'')+'" data-c="'+esc(c.id)+'" type="button">'+esc(c.id)+'</button>').join('');
    $$('#skTabs .tab').forEach(b=>b.onclick=()=>{sel=b.dataset.c;draw()});
    const u=(CHEMS.find(c=>c.id===sel)||{}).uom||'kg';
    /* a ledger row is a day. Delete is offered only where that day holds exactly one stock entry of
       ours to remove: an ERPNext receipt is read-only here, and two entries on a day would be ambiguous. */
    const recName=d=>{const a=db.stock.filter(x=>x.chem===sel&&x.date===d&&!x.erp&&x.name);return a.length===1?a[0].name:''};
    $('#skLed').innerHTML=table([{h:'Date',f:r=>dmy(r.date)},{h:'Opening ('+u+')',n:1,f:r=>fmt(r.open)},{h:'Received',n:1,f:r=>r.rec?badge((r.rec>0?'+':'')+fmt(r.rec),'info'):'—'},{h:'Consumed',n:1,f:r=>r.con?fmt(r.con):'—'},{h:'Closing ('+u+')',n:1,f:r=>'<b>'+fmt(r.close)+'</b>'}].concat(CAN_DEL?[{h:'',f:r=>{const nm=recName(r.date);return nm?'<button class="btn sm bad" type="button" data-sdel="'+esc(nm)+'">Delete</button>':''}}]:[]),ledger(sel).reverse().slice(0,31),{max:1,empty:'No movements yet — opening stock '+fmt((CHEMS.find(c=>c.id===sel)||{}).open||0)+' '+u});bindDel($('#skLed'),'sdel','WOM Chemical Stock Entry','stock')};
  $('#skSave').onclick=()=>{if(!form.check()){toast('Please fill the required fields (*).',1);return}
    const x=form.vals(),q=N(x.qty);if(q<=0){toast('Enter a quantity above zero.',1);return}
    db.stock.push({date:x.date,chem:x.chem,type:'Receipt',qty:q,ref:'',remarks:x.remarks});save();toast(fmt(q)+' '+((CHEMS.find(c=>c.id===x.chem)||{}).uom||'')+' '+x.chem+' added — stock now '+fmt(stockNow(x.chem)));sel=x.chem;form.set('qty','');form.set('remarks','');form.refresh();draw()};
  draw()}

/* ============ Flow meters (zone by zone, as in the FM Mapping sheet; today only) ============ */
function pFlow(v){
  let zone=ZONES[0].z,cur={};const date=ENTRY_DATE;
  v.innerHTML=head('flow')+'<div class="card"><div class="toolbar"><div class="fld"><label for="fDate">Date (reading at 12:00)</label>'+dateInput('fDate')+'</div><div class="fld"><label for="fZone">Zone</label><select id="fZone"><option value="0">All zones — '+NET.length+' meters, like the Excel sheet</option>'+zoneOptions(zone)+'</select></div>'+
    '<div style="margin-left:auto" class="btnrow"><button class="btn pri" id="fSave" type="button">Save readings</button></div></div><div id="fSum"></div><div id="fTable"></div>'+todayNote+'</div>'+
    '<div class="card"><h3><span id="fResT">Water supplied from this zone today</span> <span class="b mute">calculated</span></h3><div id="fRes"></div></div>'+
    /* Recent readings: the same From / To list every other entry page has (user, 17-12-2026,
       "ye bna do isme jaise sb me vbni h"). Flow is the one page that never had one, because it
       enters a whole day at a time. Meter and Zone are its two filters. */
    '<div class="card"><div class="toolbar" style="align-items:center;margin-bottom:6px"><h3 style="margin:0">Recent readings</h3><button class="btn sm" id="flX" type="button" style="margin-left:auto">Download Excel</button></div>'+rfBar('flF',[{l:'Meter',o:NET.map(m=>({v:m.key,l:mShort(m)+(m.loc?' \u00b7 '+m.loc:'')}))},{l:'Zone',o:ZONES.map(z=>({v:String(z.z),l:'Zone '+z.z+' \u00b7 '+z.name}))}])+'<div id="flSum"></div><div id="flList"></div></div>';
  const ms=()=>{const keys=[];NODES.filter(n=>zone===0||n.zone===zone).forEach(n=>{if(keys.indexOf(n.meter)<0)keys.push(n.meter)});return keys.filter(k=>NET_BY[k]).sort((a,b)=>NET_IX[a]-NET_IX[b]).map(k=>NET_BY[k])};
  const load=()=>{cur={};const sv=db.flow[date]||{};ms().forEach(m=>{const s=sv[m.key],p=s?s.s:prevFlow(m.key,date);cur[m.key]={prev:p,manual:prevFlow(m.key,date)==null,e:s?s.e:'',st:s&&s.st?s.st:'Working',src:s?s.src:'',ph:!!(s&&s.photo),photo:s&&s.photo||''}})};
  const klOf=k=>{const c=cur[k];return c&&has(c.e)&&c.prev!=null?(N(c.e)-c.prev)*NET_BY[k].mf:null};
  const result=()=>{const fl=db.flow[date]||{},kl={};NET.forEach(m=>{const x=fl[m.key];kl[m.key]=x?(x.e-x.s)*m.mf:null});ms().forEach(m=>{kl[m.key]=klOf(m.key)});const r=chainCalc(kl),rows={};
    $('#fResT').textContent=zone===0?'Water supplied to each village today':'Water supplied from this zone today';
    NODES.filter(n=>zone===0||n.zone===zone).forEach(n=>{const k=titleCase(n.village);if(!(k in rows))rows[k]=0;rows[k]=rows[k]==null||r.sup[n.id]==null?null:rows[k]+r.sup[n.id]});
    $('#fRes').innerHTML=table([{h:'Village',f:x=>'<b>'+esc(x[0])+'</b>'},{h:'Supplied from this zone (KL)',n:1,f:x=>x[1]==null?'<span class="help">waiting for readings</span>':(x[1]<0?badge(fmt(x[1])+' — check meters','bad'):'<b>'+fmt(x[1])+'</b>')},{h:'Today',f:x=>x[1]==null?badge('no reading','mute'):x[1]>0?badge('supplied','ok'):badge('no supply','bad')}],Object.entries(rows))};
  const side=()=>{const list=ms(),done=list.filter(m=>klOf(m.key)!=null).length,roots=Array.from(new Set(NODES.filter(n=>(zone===0||n.zone===zone)&&n.lv===1).map(n=>n.meter))),zin=roots.every(k=>klOf(k)!=null)?sum(roots,k=>klOf(k)):null;
    $('#fSum').innerHTML='<div class="row k3" style="margin-bottom:10px">'+kpi(zone===0?'All zones':'Zone '+zone+' · '+esc((ZONES.find(z=>z.z===zone)||{}).name),zin==null?'—':fmt(zin),zone===0?'KL into all zones (first meter of each zone)':'KL into the zone (first meter'+(roots.length>1?'s':'')+': '+roots.map(k=>esc(mShort(NET_BY[k]))).join(', ')+')')+kpi('Readings entered',done+'<small>/ '+list.length+'</small>',zone===0?'meters in all zones':'meters in this zone')+kpi('Saved today (all zones)',Object.keys(db.flow[date]||{}).length+'<small>/ '+NET.length+'</small>','network meters')+'</div>';result()};
  const draw=()=>{
    $('#fTable').innerHTML=table([{h:'Meter (location)',f:m=>'<b>'+esc(mShort(m))+'</b> <span style="color:var(--muted)">('+esc(m.loc)+')</span>'+'<div class="help">'+esc(['Zone '+m.zone,m.dia,m.serial].filter(Boolean).join(' · '))+'</div>'},{h:'MF',n:1,f:m=>m.mf!==1?badge('×'+m.mf,'warn'):'1'},{h:'Start reading',n:1,f:m=>cur[m.key].manual?'<input type="number" step="any" style="width:120px" data-id="'+esc(m.key)+'" data-f="prev" value="'+esc(cur[m.key].prev==null?'':cur[m.key].prev)+'" placeholder="first reading" aria-label="Start reading '+esc(mShort(m))+'">':fmt(cur[m.key].prev)+'<div class="help">last end reading</div>'},
      {h:'End reading',n:1,f:m=>'<input type="number" step="any" style="width:130px" data-id="'+esc(m.key)+'" data-f="e" value="'+esc(cur[m.key].e)+'" aria-label="End reading '+esc(mShort(m))+'">'},{h:'Flow (KL)',n:1,f:m=>'<b data-kl="'+esc(m.key)+'">'+(klOf(m.key)==null?'—':fmt(klOf(m.key)))+'</b>'},
      {h:'Source',f:m=>'<span data-src="'+esc(m.key)+'">'+(cur[m.key].src?badge(cur[m.key].src,cur[m.key].src==='Photo'?'ok':'mute'):'<span class="help">—</span>')+'</span>'},
      {h:'Status',f:m=>'<select data-id="'+esc(m.key)+'" data-f="st" aria-label="Status '+esc(mShort(m))+'">'+['Working','Not working','Maintenance'].map(s=>'<option'+(cur[m.key].st===s?' selected':'')+'>'+s+'</option>').join('')+'</select>'},
      {h:'Photo',f:m=>'<button class="btn sm ghost" data-ph="'+esc(m.key)+'" type="button">'+(cur[m.key].ph?'✓ attached':'+ photo')+'</button>'}].concat((CAN_DEL||CAN_EDIT)?[{h:'',f:m=>{const r=(db.flow[date]||{})[m.key];return actCell('WOM Flow Reading',r&&r.nm,'fdel')}}]:[]),ms(),{max:1});bindDel($('#fTable'),'fdel','WOM Flow Reading','flow','The next reading of this meter keeps the figures it was saved with \u2014 check it after deleting.<br>The History page will still show who made this entry.');side();flList()};
  const sel=(attr,k)=>$$('['+attr+']',v).find(e=>e.getAttribute(attr)===k);
  const setSrc=(k,s)=>{cur[k].src=s;const e=sel('data-src',k);if(e)e.innerHTML=badge(s,s==='Photo'?'ok':'mute')};
  $('#fTable').addEventListener('input',e=>{const t=e.target,k=t.dataset.id;if(!k)return;if(t.dataset.f==='prev')cur[k].prev=has(t.value)?N(t.value):null;else cur[k][t.dataset.f]=t.value;if(t.dataset.f==='e'&&!cur[k].ph)setSrc(k,'Manual');const c=sel('data-kl',k);if(c){const x=klOf(k);c.textContent=x==null?'—':fmt(x);c.style.color=x!=null&&x<0?'var(--bad)':''}side()});
  $('#fTable').addEventListener('change',e=>{const t=e.target,k=t.dataset.id;if(k&&t.dataset.f==='st')cur[k].st=t.value});
  // usual daily flow of a meter (raw reading units), from its last 7 daily readings before this date
  const avgFlow=k=>{const a=Object.keys(db.flow).filter(d=>d<date&&db.flow[d][k]).sort().slice(-7).map(d=>db.flow[d][k]);return a.length?sum(a,x=>N(x.e)-N(x.s))/a.length:0};
  const ocrFlow=(k,f)=>{const m=NET_BY[k];toast(mShort(m)+': reading the number from the photo…');
    ocrMeter(f,cur[k].prev,avgFlow(k)).then(v=>{if(!cur[k])return;if(v==null){toast(mShort(m)+': no number could be read from the photo — type it.',1);return}
      const av=avgFlow(k);if(cur[k].prev!=null&&(v<cur[k].prev||(av>0&&v>cur[k].prev+av*5))){toast(mShort(m)+': the photo shows '+v+', '+(v<cur[k].prev?'lower than the start reading':'far above the expected reading')+' — not filled in, type the reading.',1);return}
      const typed=cur[k].e,fromPhoto=cur[k].ocrV!=null&&String(typed)===String(cur[k].ocrV),i=$$('input[data-f="e"]',$('#fTable')).find(x=>x.dataset.id===k);
      if((!has(typed)||fromPhoto)&&i){i.value=String(v);i.dispatchEvent(new Event('input',{bubbles:true}));cur[k].ocrV=v}
      toast(mShort(m)+': read '+v+' from the photo'+(has(typed)&&!fromPhoto&&N(typed)!==v?' · you typed '+typed:'')+' — check it before saving.')})
      .catch(()=>toast(mShort(m)+': the photo could not be read — type the reading.',1))};
  $('#fTable').addEventListener('click',e=>{const k=e.target.dataset.ph,b=e.target;if(!k)return;API.pick().then(f=>{if(!f)return;b.textContent='uploading…';ocrFlow(k,f);return API.upload(f).then(u=>{cur[k].photo=u;cur[k].ph=true;b.textContent='✓ attached';setSrc(k,'Photo')})}).catch(()=>{b.textContent=cur[k].ph?'✓ attached':'+ photo';toast('Photo upload failed — try again.',1)})});
  $('#fZone').onchange=e=>{zone=+e.target.value;load();draw()};
  $('#fSave').onclick=()=>{const m=ms().filter(x=>has(cur[x.key].e)),neg=m.filter(x=>klOf(x.key)<0&&cur[x.key].st==='Working');if(!m.length){toast('Enter at least one reading.',1);return}if(neg.length){toast(mShort(neg[0])+' is lower than before — fix it or set status to Maintenance.',1);return}
    db.flow[date]=db.flow[date]||{};m.forEach(x=>{const c=cur[x.key],o={s:c.prev==null?N(c.e):c.prev,e:N(c.e),src:c.src||'Manual'};if(c.st!=='Working')o.st=c.st;if(c.photo)o.photo=c.photo;db.flow[date][x.key]=o;
      const nd=Object.keys(db.flow).filter(d=>d>date&&db.flow[d][x.key]).sort()[0];if(nd)db.flow[nd][x.key].s=o.e});save();chainChanged();toast(m.length+' meter readings saved for '+(zone?'zone '+zone:'all zones'));load();draw()};
  // every saved reading as one flat row; db.flow is already in the page, so the server is not asked
  const flAll=()=>{const out=[];Object.keys(db.flow).forEach(d=>{const day=db.flow[d]||{};
    Object.keys(day).forEach(k=>{const m=NET_BY[k];if(!m)return;const x=day[k]||{};
      out.push({date:d,key:k,m:m,s:N(x.s),e:N(x.e),kl:(N(x.e)-N(x.s))*m.mf,st:x.st||'Working',src:x.src||'Manual',photo:x.photo||'',nm:x.nm||''})})});return out};
  let flShown=[];   // what the filter matched, every page of it - this is what Excel gets
  const flList=()=>{const only=rfv('flF','x'),zf=rfv('flF','y'),
      rows=rfRows('flF',flAll(),e=>e.date,e=>(!only||e.key===only)&&(!zf||String(e.m.zone)===zf))
        .sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:NET_IX[a.key]-NET_IX[b.key]);
    flShown=rows;
    const nd=new Set(rows.map(r=>r.date)).size,nm=new Set(rows.map(r=>r.key)).size;
    $('#flSum').innerHTML=rows.length?'<div class="hint info" style="margin-bottom:10px">'+rows.length+' reading'+(rows.length===1?'':'s')+
      ' \u00b7 '+nd+' day'+(nd===1?'':'s')+' \u00b7 '+nm+' meter'+(nm===1?'':'s')+
      /* the rows add up ALONG the chain, so this sum is not water supplied - say so plainly */
      ' \u00b7 these rows add to <b>'+fmt(sum(rows,r=>r.kl))+' KL</b>'+(nm>1?' \u2014 not water supplied: a meter further down the chain measures the same water again. For water supplied see the Water Distribution Report.':'')+'</div>':'';
    $('#flList').innerHTML=table([{h:'Date',f:e=>dmy(e.date)},
      {h:'Meter (location)',f:e=>'<b>'+esc(mShort(e.m))+'</b>'+(e.m.loc?' <span style="color:var(--muted)">('+esc(e.m.loc)+')</span>':'')},
      {h:'Zone',f:e=>e.m.zone==null?'\u2014':String(e.m.zone)},
      {h:'Start reading',n:1,f:e=>fmt(e.s)},{h:'End reading',n:1,f:e=>fmt(e.e)},
      {h:'Flow (KL)',n:1,f:e=>e.kl<0?badge(fmt(e.kl)+' \u2014 check meter','bad'):'<b>'+fmt(e.kl)+'</b>'},
      {h:'Status',f:e=>badge(e.st,e.st==='Working'?'ok':'warn')},
      {h:'Source',f:e=>e.photo?'<a href="'+esc(e.photo)+'" target="_blank" rel="noopener">'+badge('Photo','ok')+'</a>':badge(e.src,e.src==='Photo'?'ok':'mute')}]
      .concat((CAN_DEL||CAN_EDIT)?[{h:'',f:e=>actCell('WOM Flow Reading',e.nm,'fldel')}]:[]),
      rows,{page:10,ord:'flF',empty:rfEmpty('flF')});
    bindDel($('#flList'),'fldel','WOM Flow Reading','flow','The next reading of this meter keeps the figures it was saved with \u2014 check it after deleting.<br>The History page will still show who made this entry.')};
  $('#flX').onclick=()=>{if(!flShown.length){toast(rfNoDates('flF')?'Pick the From and To dates first.':'Nothing matches the filter.',1);return}
    downloadXlsx('Flow meter readings '+rfv('flF','from')+' to '+rfv('flF','to'),
      ['Date','Meter','Location','Zone','MF','Start reading','End reading','Flow (KL)','Status','Source'],
      flShown.map(e=>[dmy(e.date),mShort(e.m),e.m.loc||'',e.m.zone==null?'':e.m.zone,e.m.mf,e.s,e.e,r2(e.kl),e.st,e.photo?'Photo':e.src]))};
  rfBind('flF',flList);
  load();draw()}

/* ============ Water distribution report: village-wise water (KL) and LPCD from the daily Flow Meters readings ============ */
function pDist(v){
  const m1=mk(TODAY)+'-01',pm=mk(addDays(m1,-1));
  let mode='month',day=Object.keys(db.flow).filter(d=>d<=TODAY).sort().pop()||TODAY,ym=pm,from=pm+'-01',to=addDays(m1,-1),vid='',zone='',last=null,vdCtx=null,vdKind='pos';
  // the villages of the chosen zone (a village fed from more than one zone is in each of them)
  const VL=()=>zone?VILLAGES.filter(x=>x.zones.indexOf(+zone)>=0):VILLAGES;
  const vOpts=()=>'<option value="">All villages</option>'+VL().map(x=>'<option value="'+x.id+'"'+(x.id===vid?' selected':'')+'>'+esc(x.name)+'</option>').join('');
  v.innerHTML=head('dist')+'<div class="card"><div class="toolbar">'+
      '<div class="fld"><label for="dMode">Period</label><select id="dMode"><option value="day">Day</option><option value="month" selected>Month</option><option value="range">Date range</option></select></div>'+
      '<div class="fld" data-m="day" hidden><label for="dDay">Date</label><input type="date" id="dDay" value="'+day+'" max="'+TODAY+'"></div>'+
      '<div class="fld" data-m="month"><label for="dM">Month</label>'+monthInput('dM',ym)+'</div>'+
      '<div class="fld" data-m="range" hidden><label for="dF">From</label><input type="date" id="dF" value="'+from+'" max="'+TODAY+'"></div>'+
      '<div class="fld" data-m="range" hidden><label for="dT">To</label><input type="date" id="dT" value="'+to+'" max="'+TODAY+'"></div>'+
      '<div class="fld"><label for="dZ">Zone</label><select id="dZ"><option value="">All zones</option>'+ZONES.map(z=>'<option value="'+z.z+'">Zone '+z.z+' · '+esc(z.name)+'</option>').join('')+'</select></div>'+
      '<div class="fld"><label for="dV">Village</label><select id="dV">'+vOpts()+'</select></div>'+
      '<div style="margin-left:auto" class="btnrow"><button class="btn" id="vwXls" type="button">Download Excel</button></div>'+
    '</div><div id="vwInfo"></div><div id="vwKpi" class="row k4"></div><div id="vwTable"></div></div>'+
    '<div class="card"><details class="dd"><summary>Meter readings used — start → end for the period</summary><div id="vwMeters" style="margin-top:10px"></div></details></div>'+
    '<div class="modal-bg" id="vdM" hidden><div class="modal" role="dialog" aria-modal="true" aria-labelledby="vdT" style="max-width:1100px"><div class="toolbar" style="margin-bottom:10px;align-items:center"><h3 id="vdT" style="margin:0"></h3>'+
    '<button class="btn sm" id="vdX" type="button" style="margin-left:auto">Download Excel</button><button class="x" id="vdC" type="button" aria-label="Close" style="font-size:22px">×</button></div>'+
    '<div id="vdSeg" class="btnrow" style="margin-bottom:10px;flex-wrap:wrap"></div><div id="vdBody"></div></div></div>';
  const period=()=>mode==='day'?{f:day,t:day,label:dmy(day)}:mode==='month'?{f:ym+'-01',t:ym+'-'+pad(daysIn(ym)),label:monthName(ym)}:{f:from,t:to,label:dmy(from)+' to '+dmy(to)};
  // the dates of the period up to today
  const dates=P=>{const a=[];for(let d=P.f;d<=P.t&&d<=TODAY;d=addDays(d,1))a.push(d);return a};
  // a village's water each day from the zone flow chain: KL, 0 = no supply, null = a meter reading is missing
  // with a zone chosen: only what the village gets from that zone's chain points (null if one of them has no reading)
  const vNodes=x=>NODES.filter(n=>normName(n.village)===x.key&&(!zone||n.zone===+zone));
  const villageKLZ=(x,d)=>{const r=dayChain(d);let t=0;for(const n of vNodes(x)){const k=r.sup[n.id];if(k==null)return null;t+=k}return t};
  const vDays=(x,ds)=>ds.map(d=>({d,kl:zone?villageKLZ(x,d):villageKL(x.id,d)}));
  const klHead=()=>zone?'KL from zone '+zone:'KL';
  const vRow=(x,ds)=>{const a=vDays(x,ds),got=a.filter(e=>e.kl!=null),days=got.filter(e=>e.kl>0).length,kl=got.length?sum(got,e=>e.kl):null,pres=x.hsc*5,neg=got.filter(e=>e.kl<0);
    return {x,kl,days,miss:a.length-got.length,pres,l:days&&pres?kl*1000/pres/days:null,neg,negKL:sum(neg,e=>e.kl),posKL:sum(got.filter(e=>e.kl>0),e=>e.kl)}};
  // the days a village came out negative (a meter after it read more than its own meter)
  const negTxt=r=>r.neg.length?r.neg.length+' day'+(r.neg.length===1?'':'s')+' negative ('+fmt(r.negKL)+' KL)':'';
  const negDays=r=>{const a=r.neg.map(e=>dmy(e.d).slice(0,5)+' ('+fmt(e.kl)+')');return a.length>10?a.slice(0,10).join(', ')+' … +'+(a.length-10)+' more':a.join(', ')};
  const lpCls=l=>l==null?'':LIM('lpcdHigh')!=null&&l>LIM('lpcdHigh')?'hl-y':LIM('lpcdLow')!=null&&l<LIM('lpcdLow')?'hl-r':'';
  const klTxt=k=>k==null?'—':k<0?badge(fmt(k)+' — check meters','bad'):fmt(k);
  const status=(r,n)=>r.kl==null?badge('no readings','mute'):(!r.days?badge('no supply','bad'):badge('supplied '+r.days+' of '+n+' day'+(n===1?'':'s'),r.days===n?'ok':'warn')+(r.miss?' <span class="help">readings missing '+r.miss+' day'+(r.miss===1?'':'s')+'</span>':''))+
    (r.neg.length?' <span class="help" style="color:var(--bad)">'+negTxt(r)+'</span>':'');
  const statusTxt=(r,n)=>r.kl==null?'no readings':(!r.days?'no supply':'supplied '+r.days+' of '+n+' days'+(r.miss?', readings missing '+r.miss+' days':''))+(r.neg.length?', '+negTxt(r):'');
  // the meters a village's water is worked out from: its own meters and the ones subtracted from them
  const vMeters=x=>{const ks=new Set();vNodes(x).forEach(n=>{ks.add(n.meter);n.minus.forEach(o=>{const m=NODE_BY[o.id];if(m)ks.add(m.meter)})});
    return NET.filter(m=>ks.has(m.key)).concat(Array.from(ks).filter(k=>OFF_M.has(k)).map(k=>({key:k,kind:'vm',label:k,loc:'not in use',mf:1,zone:METER_ZONE[k],off:1})))};
  // supplied to a village = each of its chain points (meter − the meters after it), added: e.g. No. 2 − No. 1
  const vHow=x=>{const t=vNodes(x).map(n=>{const p=n.minus.map(o=>{const q=NODE_BY[o.id];return q?(o.t==='kl'?mShortK(q.meter):'supplied of '+titleCase(q.village)):''}).filter(Boolean);
      return mShortK(n.meter)+(p.length?' − '+p.join(' − '):'')});return t.map(y=>t.length>1&&y.indexOf(' − ')>=0?'('+y+')':y).join(' + ')};
  function meterTable(ds,list,tot){const se={};list.forEach(m=>{let t=0,any=false,s=null,e=null;ds.forEach(d=>{const x=(db.flow[d]||{})[m.key];if(x){t+=(x.e-x.s)*m.mf;any=true;if(s==null)s=x.s;e=x.e}});se[m.key]={s,e,kl:any?t:null}});
    $('#vwMeters').innerHTML=table([{h:'Meter (location)',f:m=>m._sub?esc(m.label):m._tot?'<b>'+esc(m.label)+'</b> <span style="color:var(--muted)">('+esc(m.how)+')</span>':'<b>'+esc(mShort(m))+'</b> <span style="color:var(--muted)">('+esc(m.loc)+')</span>'},{h:'Zone',f:m=>m._tot||m._sub?'':m.zone||'—'},
      {h:'Start reading',n:1,f:m=>m._tot||m._sub?'':se[m.key].s==null?'—':fmt(se[m.key].s)},{h:'End reading',n:1,f:m=>m._tot||m._sub?'':se[m.key].e==null?'—':fmt(se[m.key].e)},{h:'MF',n:1,f:m=>m._tot||m._sub?'':m.mf!==1?badge('×'+m.mf,'warn'):'1'},
      {h:'KL',n:1,f:m=>m._sub?(m.bad?'<b style="color:var(--bad)">'+fmt(m.kl)+'</b>':fmt(m.kl)):m._tot?'<b>'+klTxt(m.kl)+'</b>':m.off?'<b>0</b>':se[m.key].kl==null?'<span class="help">no readings</span>':'<b>'+fmt(se[m.key].kl)+'</b>'}],
      list.slice().sort((a,b)=>(a.zone||99)-(b.zone||99)).concat(tot&&tot.r&&tot.r.neg.length?[{_sub:1,label:'Days with water: '+tot.r.days+' day'+(tot.r.days===1?'':'s'),kl:tot.r.posKL},{_sub:1,bad:1,label:'Negative days: '+negDays(tot.r),kl:tot.r.negKL}]:[])
        .concat(tot?[Object.assign({_tot:1,_cls:'tot'},tot)]:[]),{max:1})}
  function draw(){
    $$('[data-m]',v).forEach(e=>e.hidden=e.dataset.m!==mode);
    if(mode==='range'&&from>to){hint($('#vwInfo'),'“From” date is after the “To” date.','warn');$('#vwKpi').innerHTML=$('#vwTable').innerHTML='';last=null;return}
    const P=period(),ds=dates(P),withR=ds.filter(d=>db.flow[d]&&Object.keys(db.flow[d]).length).length,n=ds.length,x=VILLAGES.find(y=>y.id===vid);
    hint($('#vwInfo'),!n?'This period is after today.':withR?'<b>Report:</b> '+esc(P.label)+(zone?' · zone '+esc(zone):'')+(x?' · '+esc(x.name):' · all villages')+' · daily Flow Meters readings on '+withR+' of '+n+' day'+(n===1?'':'s')+' · LPCD = KL × 1000 ÷ (HSC × 5) ÷ days supplied':'No daily Flow Meters readings in '+esc(P.label)+' yet.',withR?'info':'warn');
    if(!x){
      const VS=VL(),rows=VS.map(y=>vRow(y,ds)),ok=rows.filter(r=>r.kl!=null),sup=rows.filter(r=>r.days),tot=sum(ok,r=>r.kl),pd=sum(sup,r=>r.pres*r.days),avg=pd?sum(sup,r=>r.kl)*1000/pd:null;
      const ngR=rows.filter(r=>r.neg.length),ngD=sum(ngR,r=>r.neg.length),ngKL=sum(ngR,r=>r.negKL);$('#vwKpi').className='row k5';
      $('#vwKpi').innerHTML=kpi('Villages supplied',sup.length+'<small>/ '+VS.length+'</small>',ok.length<VS.length?(VS.length-ok.length)+' with no readings':'all villages have readings')+kpi('Water supplied',fmt(tot),zone?'KL from zone '+zone:'KL to villages')+kpi('Average LPCD',avg==null?'—':fmt(avg,0),'on the days supplied')+
        kpi('LPCD above '+C.lpcdHigh+' · below '+C.lpcdLow,rows.filter(r=>lpCls(r.l)==='hl-y').length+' · '+rows.filter(r=>lpCls(r.l)==='hl-r').length,'highlighted yellow · red')+
        kpi('Negative days (check meters)',ngD?'<span style="color:var(--bad)">'+fmt(ngKL)+'</span>':'0',ngD?ngR.length+' village'+(ngR.length===1?'':'s')+' · '+ngD+' day'+(ngD===1?'':'s')+' · in the KL':'no negative day',' KL');
      $$('#vwKpi > .kpi').forEach((k,i)=>{const o=i===1?'pos':i===4?'neg':'';if(o){k.dataset.open=o;k.tabIndex=0;k.setAttribute('role','button')}});vdCtx={ds,label:P.label+(zone?' · Zone '+zone:''),vs:VS};
      const T={tot:1,_cls:'tot',hsc:sum(rows,r=>r.x.hsc),pop:sum(rows,r=>r.x.pop),pres:sum(rows,r=>r.pres),kl:ok.length?tot:null,l:avg};
      $('#vwTable').innerHTML=table([{h:'Sr. no.',f:r=>r.tot?'':r.x.sr},{h:'Village',f:r=>r.tot?'<b>Total</b>':'<b style="white-space:nowrap">'+esc(r.x.name)+'</b>'},{h:'Zone',f:r=>r.tot?'':esc(r.x.zones.join(', '))},
        {h:'No. of HSC',n:1,f:r=>fmt(r.tot?r.hsc:r.x.hsc)},{h:'Census population (2011)',n:1,f:r=>fmt(r.tot?r.pop:r.x.pop)},{h:'Present population (HSC × 5)',n:1,f:r=>fmt(r.pres)},
        {h:'Days supplied',n:1,f:r=>r.tot?'':r.days+'<small class="help"> / '+n+'</small>'},{h:klHead(),n:1,f:r=>r.tot?'<b>'+klTxt(r.kl)+'</b>':klTxt(r.kl)},{h:'LPCD',n:1,cls:r=>lpCls(r.l),f:r=>r.l==null?'—':fmt(r.l,0)},{h:'Status',f:r=>r.tot?'':status(r,n)}],rows.concat([T]),{max:1});
      last={title:'Water Distribution Report '+(zone?'Zone '+zone+' ':'')+P.label,head:['Sr. no.','Village','Zone','No. of HSC','Census population (2011)','Present population (HSC × 5)','Days supplied',klHead(),'LPCD','Status'],
        rows:rows.map(r=>[r.x.sr,r.x.name,r.x.zones.join(', '),r.x.hsc,r.x.pop,r.pres,r.days,r.kl==null?'':Math.round(r.kl),r.l==null?'':Math.round(r.l),statusTxt(r,n)])
          .concat([(()=>{const t=['Total','','',T.hsc,T.pop,T.pres,'',ok.length?Math.round(tot):'',avg==null?'':Math.round(avg),''];t._tot=1;return t})()])};
      meterTable(ds,zone?NET.filter(m=>m.zone===+zone):NET);return}
    // one village: day by day
    const a=vDays(x,ds),r=vRow(x,ds),pres=r.pres;
    vdCtx=null;$('#vwKpi').className='row k4';$('#vwKpi').innerHTML=kpi(esc(x.name),fmt(pres),'present population (HSC '+fmt(x.hsc)+' × 5) · zone '+esc(x.zones.join(', ')||'—'))+kpi('Water supplied',klTxt(r.kl),'KL'+(zone?' from zone '+zone:'')+' in the period')+kpi('Average LPCD',r.l==null?'—':fmt(r.l,0),'on the days supplied')+
      kpi('Days supplied',r.days+'<small>/ '+n+'</small>',(r.miss?'readings missing on '+r.miss+' day'+(r.miss===1?'':'s'):'readings on every day')+(r.neg.length?' · <span style="color:var(--bad)">'+negTxt(r)+'</span>':''));
    const dl=e=>e.kl>0&&pres?e.kl*1000/pres:null,D={tot:1,_cls:'tot',kl:r.kl,l:r.l};
    $('#vwTable').innerHTML=table([{h:'Date',f:e=>e.tot?'<b>Total</b>':dmy(e.d)},{h:klHead(),n:1,f:e=>e.tot?'<b>'+klTxt(e.kl)+'</b>':klTxt(e.kl)},{h:'LPCD',n:1,cls:e=>lpCls(e.tot?e.l:dl(e)),f:e=>{const l=e.tot?e.l:dl(e);return l==null?'—':fmt(l,0)}},
      {h:'Status',f:e=>e.tot?status(r,n):e.kl==null?badge('no reading','mute'):e.kl>0?badge('supplied','ok'):e.kl<0?badge('check meters','bad'):badge('no supply','bad')}],a.concat([D]),{max:1});
    last={title:'Water Distribution Report '+x.name+' '+P.label,pre:[['Village',x.name],['Zone',x.zones.join(', ')],['No. of HSC',x.hsc],['Present population (HSC × 5)',pres],['Period',P.label]].concat(r.neg.length?[['Negative days',negDays(r)+' = '+fmt(r.negKL)+' KL']]:[]),head:['Date',klHead(),'LPCD','Status'],
      rows:a.map(e=>[dmy(e.d),e.kl==null?'':Math.round(e.kl),dl(e)==null?'':Math.round(dl(e)),e.kl==null?'no reading':e.kl>0?'supplied':e.kl<0?'check meters':'no supply'])
        .concat([(()=>{const t=['Total',r.kl==null?'':Math.round(r.kl),r.l==null?'':Math.round(r.l),statusTxt(r,n)];t._tot=1;return t})()])};
    meterTable(ds,vMeters(x),{label:'Supplied to '+x.name,how:vHow(x),kl:r.kl,r})}
  $('#dMode').onchange=e=>{mode=e.target.value;draw()};
  $('#dDay').onchange=e=>{if(e.target.value)day=e.target.value;else e.target.value=day;draw()};
  $('#dM').onchange=e=>{if(!ymOK(e.target.value)){e.target.value=ym;return}ym=e.target.value;draw()};
  $('#dF').onchange=e=>{from=e.target.value||from;draw()};$('#dT').onchange=e=>{to=e.target.value||to;draw()};
  $('#dV').onchange=e=>{vid=e.target.value;draw()};
  $('#dZ').onchange=e=>{zone=e.target.value;if(vid&&!VL().some(x=>x.id===vid))vid='';$('#dV').innerHTML=vOpts();draw()};
  $('#vwXls').onclick=()=>{if(last&&last.rows.length)downloadXlsx(last.title,last.head,last.rows,last.pre);else toast('Nothing to download for this selection.',1)};

  // the village-days behind the cards: supply (KL above 0) and negative (KL below 0), with how each day's KL is worked out
  const vHowDay=(x,d)=>{const dc=dayChain(d),kv=k=>OFF_M.has(k)?0:dc.kl[k];return vNodes(x).map(n=>{
      const p=n.minus.map(o=>{const q=NODE_BY[o.id];if(!q)return '';return o.t==='kl'?mShortK(q.meter)+' '+fmt(kv(q.meter)):'supplied of '+titleCase(q.village)+' '+fmt(dc.sup[o.id])}).filter(Boolean);
      return mShortK(n.meter)+' '+fmt(kv(n.meter))+(p.length?' − '+p.join(' − '):'')}).join(' + ')};
  const vdRows=(ds,k)=>{const out=[];(vdCtx&&vdCtx.vs||VILLAGES).forEach(x=>vDays(x,ds).forEach(e=>{if(e.kl!=null&&(k==='pos'?e.kl>0:k==='neg'?e.kl<0:e.kl!==0))out.push({d:e.d,x,kl:e.kl})}));
    return out.sort((a,b)=>a.x.sr-b.x.sr||a.d.localeCompare(b.d))};
  let vdList=[];
  const vdDraw=()=>{if(!vdCtx)return;const pos=vdRows(vdCtx.ds,'pos'),neg=vdRows(vdCtx.ds,'neg'),both=vdRows(vdCtx.ds,'all');vdList=vdKind==='pos'?pos:vdKind==='neg'?neg:both;
    $('#vdSeg').innerHTML=[['pos','Supply (KL above 0)',pos],['neg','Negative',neg],['all','Both',both]].map(([k,l,a])=>'<button class="btn sm'+(k===vdKind?' pri':'')+'" type="button" data-k="'+k+'" aria-pressed="'+(k===vdKind)+'">'+l+' · '+a.length+' days · '+fmt(sum(a.map(e=>e.kl)))+' KL</button>').join('');
    const T={tot:1,_cls:'tot',kl:sum(vdList.map(e=>e.kl))};
    $('#vdBody').innerHTML=table([{h:'Date',f:e=>e.tot?'<b>Total</b>':dmy(e.d)},{h:'Village',f:e=>e.tot?'':'<b>'+esc(e.x.name)+'</b>'},{h:'Zone',f:e=>e.tot?'':esc(e.x.zones.join(', '))},
      {h:'KL',n:1,f:e=>e.kl<0?'<b style="color:var(--bad)">'+fmt(e.kl)+'</b>':e.tot?'<b>'+fmt(e.kl)+'</b>':fmt(e.kl)},{h:'Worked out as',f:e=>e.tot?'':'<span class="help">'+esc(vHowDay(e.x,e.d))+'</span>'}],
      vdList.concat(vdList.length?[T]:[]),{empty:'No day in this period'})};
  const vdClose=()=>{$('#vdM').hidden=true;const k=$('#vwKpi [data-open="'+vdKind+'"]');if(k)k.focus()};
  const vdOpen=k=>{if(!vdCtx)return;vdKind=k;$('#vdT').textContent='Village days · '+vdCtx.label;$('#vdM').hidden=false;vdDraw();$('#vdC').focus()};
  $('#vwKpi').addEventListener('click',e=>{const k=e.target.closest('[data-open]');if(k)vdOpen(k.dataset.open)});
  $('#vwKpi').addEventListener('keydown',e=>{const k=e.target.closest('[data-open]');if(k&&(e.key==='Enter'||e.key===' ')){e.preventDefault();vdOpen(k.dataset.open)}});
  $('#vdSeg').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){vdKind=b.dataset.k;vdDraw()}});
  $('#vdC').onclick=vdClose;$('#vdM').addEventListener('click',e=>{if(e.target.id==='vdM')vdClose()});$('#vdM').addEventListener('keydown',e=>{if(e.key==='Escape')vdClose()});
  $('#vdX').onclick=()=>{if(!vdList.length){toast('Nothing to download.',1);return}
    const rows=vdList.map(e=>[dmy(e.d),e.x.name,e.x.zones.join(', '),Math.round(e.kl*100)/100,vHowDay(e.x,e.d)]),t=['Total','','',Math.round(sum(vdList.map(e=>e.kl))*100)/100,''];t._tot=1;
    downloadXlsx('Village days '+(vdKind==='pos'?'supply':vdKind==='neg'?'negative':'supply and negative')+' '+vdCtx.label,['Date','Village','Zone','KL','Worked out as'],rows.concat([t]))};
  draw()}

/* ============ Daily pressure & chlorine (consumer taps) ============ */
function pConsumer(v){
  v.innerHTML=head('consumer')+vlist()+'<div class="card"><h3>Daily pressure &amp; chlorine <span class="b mute">residual chlorine + pressure at the tap</span></h3><div id="cfForm"></div>'+
    '<h3 style="margin-top:20px">Readings <span class="b info" id="cfCnt"></span></h3><div class="tw"><table class="t"><thead><tr><th>Village</th><th>Gram panchayat</th><th>Consumer name</th><th class="n">Chlorine (ppm)</th><th class="n">Pressure (m)</th><th>Result</th><th></th></tr></thead><tbody id="cfBody"></tbody></table></div>'+
    '<div class="btnrow"><button class="btn" id="cfAdd" type="button">+ Add house</button><button class="btn ghost" id="cfAdd5" type="button">+ Add 5</button><button class="btn ghost" id="cfPasteB" type="button">Paste from Excel</button></div>'+
    '<div id="cfPaste" hidden><div class="fld"><label for="cfPasteT">Paste rows copied from Excel (tab-separated)</label><textarea id="cfPasteT" placeholder="S.No.  Block  Gram panchayat  Village  Consumer name  Measured value (ppm)  Remarks"></textarea><div class="help">Accepts your “Residual chlorine (tail end)” sheet, or simply: Village, Consumer, Chlorine, Pressure.</div></div><div class="btnrow"><button class="btn pri sm" id="cfPasteGo" type="button">Add rows</button></div></div>'+
    '<div class="actions"><button class="btn pri" id="cfSave" type="button">Save readings</button><span class="note">Pressure gauge in kg/cm²? Multiply by 10 to get metres (1 kg/cm² ≈ 10 m).</span></div>'+todayNote+'</div>'+
    '<div class="cols2"><div class="card"><h3>Recent days</h3><div id="cfList"></div></div><div class="card"><h3>This month</h3><div class="kv" id="cfMonth"></div><div id="cfLow" style="margin-top:12px"></div></div></div>';
  const form=mountForm($('#cfForm'),[{k:'date',l:'Test date',t:'date',lock:1},{k:'time',l:'Time',t:'time'},{k:'by',l:'Tested by',t:'text'},{k:'pl',l:'Pressure limit',t:'select',o:[{v:'7',l:'7 m'},{v:'10',l:'10 m'}],blank:false}],
    {date:TODAY,time:new Date().toTimeString().slice(0,5),by:frappe.session.user_fullname||'',pl:String(db.cfg.pl)},(f,k)=>{if(k==='pl'){db.cfg.pl=N(f.get('pl'));save();$$('#cfBody .cr').forEach(upd);month()}});
  const body=$('#cfBody');
  const row=r=>{r=r||{};return '<tr class="cr"><td><input class="c-v" list="vlist" value="'+esc(r.village||'')+'" placeholder="Village" style="min-width:150px" aria-label="Village"></td><td class="c-gp" style="white-space:nowrap">'+esc(r.gp||'')+'</td><td><input class="c-c" value="'+esc(r.cons||'')+'" placeholder="Consumer" style="min-width:130px" aria-label="Consumer name"></td><td class="n"><input class="c-cl" type="number" step="0.01" min="0" style="width:84px" value="'+esc(r.cl==null?'':r.cl)+'" aria-label="Chlorine"></td><td class="n"><input class="c-p" type="number" step="0.1" min="0" style="width:84px" value="'+esc(r.p==null?'':r.p)+'" aria-label="Pressure"></td><td class="c-res"></td><td><button class="x c-del" type="button" title="Remove">×</button></td></tr>'};
  function upd(tr){const vm=vByName($('.c-v',tr).value);$('.c-gp',tr).textContent=vm?vm.gp:'';const cl=$('.c-cl',tr).value,p=$('.c-p',tr).value,j=judgeC(cl,p);$('.c-res',tr).innerHTML=has(cl)||has(p)?badge(j.text,j.level):'<span class="help">—</span>';$('#cfCnt').textContent=$$('.cr',body).length+' houses'}
  const add=(n,r)=>{for(let i=0;i<n;i++){body.insertAdjacentHTML('beforeend',row(r));upd(body.lastElementChild)}};
  body.addEventListener('input',e=>{const tr=e.target.closest('tr');if(tr)upd(tr)});
  body.addEventListener('click',e=>{if(e.target.classList.contains('c-del')){e.target.closest('tr').remove();$('#cfCnt').textContent=$$('.cr',body).length+' houses'}});
  $('#cfAdd').onclick=()=>add(1);$('#cfAdd5').onclick=()=>add(5);$('#cfPasteB').onclick=()=>{$('#cfPaste').hidden=!$('#cfPaste').hidden};
  $('#cfPasteGo').onclick=()=>{let n=0;$$('.cr',body).forEach(tr=>{if(!$('.c-v',tr).value&&!$('.c-cl',tr).value&&!$('.c-p',tr).value)tr.remove()});
    $('#cfPasteT').value.split(/\r?\n/).forEach(line=>{if(!line.trim())return;let c=line.split('\t').map(s=>s.trim());if(c.length>=6&&/^\d+(\.0)?$/.test(c[0]))c=c.slice(1);
      const r=c.length>=5&&has(c[4])?{village:c[2],cons:c[3],cl:c[4]}:{village:c[0],cons:c[1],cl:c[2],p:c[3]};if(!r.village)return;const vm=vByName(r.village);r.gp=vm?vm.gp:(c.length>=5?c[1]:'');add(1,r);n++});
    toast(n?n+' rows added from the pasted text':'Nothing to add — paste some rows first',!n);if(n){$('#cfPasteT').value='';$('#cfPaste').hidden=true}};
  function month(){const ym=mk(TODAY),ts=db.ctest.filter(t=>mk(t.date)===ym),rows=[].concat.apply([],ts.map(t=>t.rows)),vil=new Set(rows.map(r=>r.village));
    $('#cfMonth').innerHTML='<div>Readings this month</div><div>'+rows.length+' <span class="help">(the department accepted ~150 per bill)</span></div><div>Villages covered</div><div>'+vil.size+' of '+VILLAGES.length+'</div><div>Chlorine below '+LIM('tapClMin')+' ppm</div><div>'+rows.filter(r=>clLowTap(r.cl)).length+'</div><div>Pressure below '+db.cfg.pl+' m</div><div>'+rows.filter(r=>has(r.p)&&N(r.p)<db.cfg.pl).length+'</div>';
    const md=monthData(ym),low=VILLAGES.filter(x=>md.vpf[x.id]).sort((a,b)=>md.vpf[b.id]-md.vpf[a.id]).slice(0,8);
    $('#cfLow').innerHTML=low.length?table([{h:'Village with low pressure',f:x=>esc(x.name)},{h:'Days below limit',n:1,f:x=>md.vpf[x.id]}],low):''}
  const list=()=>{$('#cfList').innerHTML=table([{h:'Date',f:q=>dmy(q.date)},{h:'Houses',n:1,f:q=>q.rows.length},{h:'Villages',f:q=>esc(Array.from(new Set(q.rows.map(r=>r.village))).join(', '))},{h:'Flagged',f:q=>{const b=q.rows.filter(r=>judgeC(r.cl,r.p).level!=='ok').length;return b?badge(b+' flagged','bad'):badge('all ok','ok')}}],sortBy(db.ctest,'date').reverse().slice(0,8))};
  $('#cfSave').onclick=()=>{
    const rows=$$('.cr',body).map(tr=>{const vn=$('.c-v',tr).value.trim(),cl=$('.c-cl',tr).value,p=$('.c-p',tr).value;if(!vn||!(has(cl)||has(p)))return null;return {village:vn,gp:$('.c-gp',tr).textContent,cons:$('.c-c',tr).value.trim(),cl:has(cl)?N(cl):null,p:has(p)?N(p):null}}).filter(Boolean);
    if(!rows.length){toast('Add at least one house with a village and a reading.',1);return}
    const x=form.vals();db.ctest.push({date:TODAY,time:x.time,by:x.by,rows});save();toast(rows.length+' readings saved · '+rows.filter(r=>judgeC(r.cl,r.p).level!=='ok').length+' flagged');body.innerHTML='';add(4);list();month()};
  add(4);list();month()}

/* ============ Power ============ */
function pPower(v){
  v.innerHTML=head('power')+
    '<div class="card"><h3>Monthly electricity bill</h3><div id="pbForm"></div>'+
    '<h3 style="margin-top:20px">Bills for this month <span class="b info" id="pbCnt"></span></h3>'+
    '<div class="tw"><table class="t"><thead><tr><th>Connection</th><th>Consumer no.</th><th class="n">Units as per bill</th><th class="n">Surcharge (\u20b9)</th><th class="n">PF surcharge (\u20b9)</th><th class="n">Other (\u20b9)</th><th>Document</th><th>Remarks</th><th></th></tr></thead><tbody id="pbRows"></tbody>'+
    '<tfoot><tr><th>Total</th><th></th><th class="n" id="pbTk">0</th><th class="n" id="pbTs">0</th><th class="n" id="pbTp">0</th><th class="n" id="pbTo">0</th><th></th><th></th><th></th></tr></tfoot></table></div>'+
    '<div class="btnrow"><button class="btn" id="pbAdd" type="button">+ Add another bill</button></div>'+
    '<div class="kv" id="pbKv"></div><div class="actions"><button class="btn pri" id="pbSave" type="button">Save bill</button></div><div id="pbList" style="margin-top:12px"></div></div>';
  const SITES=BOOT.power_meters||[],PM={};(BOOT.power_meter_list||[]).forEach(p=>PM[p.name]=p);const mfOf=s=>N((PM[s]||{}).mf)||1;
  // a month holds one row per electricity connection; its totals are the sum of those rows
  const PBK=['rate','fixed','remarks'];
  const PBCONN=BOOT.power_meters||[];
  const pbRow=r=>{r=r||{};return '<tr class="pbr">'+
    '<td><select class="pb-conn" style="min-width:185px" aria-label="Connection"><option value=""></option>'+PBCONN.map(s=>'<option value="'+esc(s)+'"'+(r.conn===s?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select></td>'+
    '<td><input class="pb-cno" value="'+esc(r.cno||'')+'" placeholder="fills in" style="width:130px" aria-label="Consumer number"></td>'+
    '<td class="n"><input class="pb-kwh" type="number" step="any" min="0" style="width:110px" value="'+esc(r.kwh==null||r.kwh===''?'':r.kwh)+'" aria-label="Units as per bill"></td>'+
    '<td class="n"><input class="pb-sur" type="number" step="any" min="0" style="width:100px" value="'+esc(r.sur==null||r.sur===''?'':r.sur)+'" aria-label="Surcharge"></td>'+
    '<td class="n"><input class="pb-pf" type="number" step="any" min="0" style="width:100px" value="'+esc(r.pf==null||r.pf===''?'':r.pf)+'" aria-label="PF surcharge"></td>'+
    '<td class="n"><input class="pb-oth" type="number" step="any" style="width:100px" value="'+esc(r.other==null||r.other===''?'':r.other)+'" aria-label="Other deductions"></td>'+
    '<td><input type="hidden" class="pb-doc" value="'+esc(r.doc||'')+'"><span class="pb-docv"></span></td>'+
    '<td><input class="pb-rem" value="'+esc(r.remarks||'')+'" placeholder="Remarks" style="min-width:110px" aria-label="Remarks"></td>'+
    '<td><button class="x pb-del" type="button" title="Remove this bill">\u00d7</button></td></tr>'};
  const PBCNO={},PBISCNO={};(BOOT.power_meter_list||[]).forEach(p=>{if(p.cno){PBCNO[p.name]=p.cno;PBISCNO[p.cno]=1}});
  const pbBody=()=>$('#pbRows');
  // the scanned bill itself; a PDF as readily as a photo, so API.pick (camera only) is not used here
  const pbPick=()=>new Promise(res=>{const i=document.createElement('input');i.type='file';
    i.accept='application/pdf,image/*';i.onchange=()=>res(i.files[0]||null);i.click()});
  const pbDoc=tr=>{const u=$('.pb-doc',tr).value;
    $('.pb-docv',tr).innerHTML=u?'<a href="'+esc(u)+'" target="_blank" rel="noopener">View bill</a> <button class="x pb-docx" type="button" title="Remove the document">\u00d7</button>'
      :'<button class="btn sm ghost pb-docadd" type="button">Attach</button>'};
  const pbAddRow=r=>{pbBody().insertAdjacentHTML('beforeend',pbRow(r));pbDoc(pbBody().lastElementChild)};
  const pbRows=()=>$$('.pbr',pbBody()).map(tr=>({conn:$('.pb-conn',tr).value,cno:$('.pb-cno',tr).value.trim(),
      kwh:N($('.pb-kwh',tr).value),sur:N($('.pb-sur',tr).value),pf:N($('.pb-pf',tr).value),
      other:N($('.pb-oth',tr).value),doc:$('.pb-doc',tr).value,remarks:$('.pb-rem',tr).value.trim()}))
    .filter(r=>r.conn||r.cno||r.kwh||r.sur||r.pf||r.other||r.doc||r.remarks);
  const pbVals=f=>{const L=pbRows();return {kwh:sum(L,r=>r.kwh),rate:N(f.get('brate')),fixed:N(f.get('bfixed')),
    sur:sum(L,r=>r.sur),pf:sum(L,r=>r.pf),other:sum(L,r=>r.other),remarks:f.get('bremarks')||'',lines:L}};
  const pbFoot=()=>{const L=pbRows();$('#pbTk').textContent=fmt(sum(L,r=>r.kwh),2);$('#pbTs').textContent=fmt(sum(L,r=>r.sur),2);
    $('#pbTp').textContent=fmt(sum(L,r=>r.pf),2);$('#pbTo').textContent=fmt(sum(L,r=>r.other),2);
    $('#pbCnt').textContent=L.length+(L.length===1?' bill':' bills')};
  const pbCalc=f=>{pbFoot();const ym=f.get('bm');if(!ymOK(ym)){$('#pbKv').innerHTML='';return}const p=powerMonth(ym,null,pbVals(f));
    $('#pbKv').innerHTML='<div>Raw water · OHT supply (ML)</div><div>'+fmt(r2(p.c4),2)+' · '+fmt(r2(p.c5),2)+'</div><div>Total monthly KWH (Y × '+fmt(r2(p.c6),2)+' + fixed '+fmt(p.c8,2)+')</div><div>'+fmt(p.c9,2)+'</div>'+
      '<div>Excess consumption (KWH)</div><div>'+fmt(p.c11,2)+'</div><div>Deduction @ energy charges</div><div>'+inr(p.c12)+'</div><div><b>Total deductions</b></div><div><b>'+inr(p.total,2)+'</b></div>'};
  const pbFill=(f,ym)=>{const b=(db.pbill||{})[ym],d={rate:db.cfg.unit,fixed:0,remarks:''};
    PBK.forEach(k=>f.set('b'+k,b&&b[k]!=null&&b[k]!==''?b[k]:d[k]));
    // a bill saved before connection rows existed still has its totals, so show it as one row
    const L=b&&b.lines&&b.lines.length?b.lines:(b?[{kwh:b.kwh,sur:b.sur,pf:b.pf,other:b.other}]:[{}]);
    pbBody().innerHTML='';L.forEach(pbAddRow)};
  const pbForm=mountForm($('#pbForm'),[{k:'bm',l:'Month',t:'month',req:1},{k:'brate',l:'Per unit charges as per actual bill (₹/kWh)',t:'number',step:'any',req:1},
    {k:'bfixed',l:'Monthly KWH for fixed components (submeter)',t:'number',step:'any',min:0},{k:'bremarks',l:'Remarks',t:'textarea',w:'full'}],{bm:mk(addDays(mk(TODAY)+'-01',-1))},(f,k)=>{if((k==='bm'||k===null)&&ymOK(f.get('bm')))pbFill(f,f.get('bm'));pbCalc(f)});
  pbBody().addEventListener('input',()=>pbCalc(pbForm));
  // the consumer number is the connection's, not the month's - fill it in, but never over a number typed by hand
  pbBody().addEventListener('change',e=>{const s=e.target.closest&&e.target.closest('.pb-conn');
    if(s){const c=$('.pb-cno',s.closest('tr')),want=PBCNO[s.value]||'',now=(c.value||'').trim();
      if(want&&(!now||PBISCNO[now]))c.value=want}
    pbCalc(pbForm)});
  pbBody().addEventListener('click',e=>{
    const add=e.target.closest&&e.target.closest('.pb-docadd');
    if(add){const tr=add.closest('tr');add.disabled=true;
      pbPick().then(f=>{if(!f){add.disabled=false;return}add.textContent='uploading\u2026';
        return API.upload(f).then(u=>{$('.pb-doc',tr).value=u;pbDoc(tr);pbCalc(pbForm);toast('Bill document attached')})})
        .catch(()=>{add.disabled=false;add.textContent='Attach';toast('The document could not be uploaded \u2014 try again.',1)});return}
    const rm=e.target.closest&&e.target.closest('.pb-docx');
    if(rm){const tr=rm.closest('tr');$('.pb-doc',tr).value='';pbDoc(tr);pbCalc(pbForm);return}
    if(e.target.classList.contains('pb-del')){e.target.closest('tr').remove();if(!$$('.pbr',pbBody()).length)pbAddRow();pbCalc(pbForm)}});
  $('#pbAdd').onclick=()=>{pbAddRow();pbCalc(pbForm)};
  // a WOM Power Bill is named after its month, and db.pbill is keyed by that same month, so ym is the record itself
  const pbList=()=>{const ks=Object.keys(db.pbill||{}).sort();$('#pbList').innerHTML=ks.length?arrTable(['Month','Bill KWH','Guarantee KWH','Excess KWH','Energy deduction (₹)','Surcharge (₹)','PF surcharge (₹)','Other (₹)','Total deductions (₹)'].concat(CAN_DEL?['']:[]),
    ks.map(ym=>{const p=powerMonth(ym);
      return [monthName(ym),
        fmt(p.c10),fmt(p.c9,2),fmt(p.c11,2),fmt(p.c12),fmt(p.sur),fmt(p.pf),fmt(p.other),fmt(p.total,2)].concat(CAN_DEL?[{html:'<button class="btn sm bad" type="button" data-bdel="'+esc(ym)+'">Delete</button>'}]:[])}),{page:0}):'';bindDel($('#pbList'),'bdel','WOM Power Bill','power')};
  $('#pbSave').onclick=()=>{const ym=pbForm.get('bm');if(!pbForm.check()||!ymOK(ym)){toast('Please fill the required fields (*).',1);return}
    const V=pbVals(pbForm);
    if(!V.lines.length){toast('Add at least one bill \u2014 fill a row in the table above.',1);return}
    const blank=V.lines.filter(r=>!r.conn);if(blank.length){toast('Choose the connection for every bill row.',1);return}
    const seen={},twice=V.lines.filter(r=>seen[r.conn]?true:(seen[r.conn]=1,false));
    if(twice.length){toast('\u201c'+twice[0].conn+'\u201d is listed twice \u2014 one row per connection.',1);return}
    db.pbill=db.pbill||{};db.pbill[ym]=V;save();
    toast(V.lines.length+' bill'+(V.lines.length>1?'s':'')+' saved for '+monthName(ym)+' \u2014 total '+fmt(V.kwh,2)+' units');
    pbForm.refresh();pbList()};
  pbList()}

/* ============ Complaints ============ */
function pComplaint(v){
  let filt='all';
  /* The CM Helpline paste importer is off the page (user, 17-12-2026: "isse ht do ... just hide this
     button"). The code stays whole - put CM_PASTE back to true and the button and its box return. */
  const CM_PASTE=false;
  /* Upload Excel: on only when WOM Settings -> Complaints -> "Excel upload button on the
     Complaints page" is ticked (user, 23-12-2026). The office turns it on and off itself. */
  const CM_XLS=!!N(SET_F.complaint_excel_upload);
  v.innerHTML=head('complaint')+'<div class="card"><h3>Register a complaint'+(CM_PASTE?' <span class="sp btnrow" style="margin:0"><button class="btn sm ghost" id="cImpB" type="button">Paste CM Helpline sheet</button></span>':'')+(CM_XLS?' <span class="sp btnrow" style="margin:0"><button class="btn sm" id="cxB" type="button">Upload Excel</button><button class="btn sm ghost" id="cxT" type="button">Blank sheet</button></span>':'')+'</h3>'+(CM_XLS?'<div id="cxBox"></div>':'')+
    (CM_PASTE?'<div id="cImp" hidden><div class="fld"><label for="cImpT">Paste rows from the daily CM Helpline sheet (tab-separated)</label><textarea id="cImpT" placeholder="Complaint ID   Name   Mobile   Village   Complaint date (dd-mm-yyyy)   Problem"></textarea></div><div class="btnrow"><button class="btn pri sm" id="cImpGo" type="button">Import complaints</button></div></div>':'')+
    '<div id="cForm"></div><div id="cHint"></div><div class="actions"><button class="btn pri" id="cSave" type="button">Save complaint</button></div></div>'+
    '<div class="card"><h3>Complaint register</h3>'+rfBar('cF',null,'Name, phone, complaint ID, village, block, problem\u2026')+'<div class="tabs" id="cTabs"></div><div id="cList"></div></div>'+
    /* what one complaint holds, the whole of it - opened by clicking its row in the register
       (user, 24-12-2026: "list me click kre toh open ho ki kya details h") */
    '<div class="modal-bg" id="cdM" hidden><div class="modal" role="dialog" aria-modal="true" aria-labelledby="cdT" style="max-width:720px">'+
      '<div class="toolbar" style="margin-bottom:12px;align-items:center"><h3 id="cdT" style="margin:0"></h3>'+
      '<button class="btn sm" id="cdX" type="button" style="margin-left:auto">Close</button></div><div id="cdBody"></div></div></div>';
  const F=[{k:'id',l:'Complaint / ticket ID',t:'text',req:1},{k:'src',l:'Source',t:'select',o:['CM Helpline','Phone','Village visit','Other'],blank:false},{k:'name',l:'Complainant name',t:'text',req:1},{k:'mobile',l:'Mobile number',t:'tel'},
    {k:'vid',l:'Village',t:'select',o:VILLAGES.map(x=>({v:x.id,l:x.name+' — '+x.gp})),req:1},{k:'type',l:'Complaint type',t:'select',o:[{v:'G',l:'G — General'},{v:'D',l:'D — Demand that cannot be fulfilled as per agreement'},{v:'T',l:'T — Third party damage'}],blank:false,req:1},
    {k:'cat',l:'Problem',t:'select',o:['No water supply','Low pressure','Water quality','Leakage','Meter issue','Extension demand','Other'],blank:false},{k:'cdate',l:'Complaint date',t:'date',req:1},{k:'recv',l:'Received by contractor',t:'date',req:1},{k:'res',l:'Resolved date',t:'date'},{k:'closed',l:'Closing date',t:'date'},
    {k:'status',l:'Status',t:'select',o:['Open','Assigned','Resolved','Closed'],blank:false},{k:'age',l:'Days to resolve / open',t:'calc'},{k:'detail',l:'Resolution details',t:'textarea',w:'full'}];
  const form=mountForm($('#cForm'),F,{id:'CMH-'+(2611000+db.complaints.length),src:'CM Helpline',type:'G',cat:'No water supply',cdate:TODAY,recv:TODAY,status:'Open'},(f,k)=>{
    if(k==='cdate'&&!f.get('recv'))f.set('recv',f.get('cdate'));
    const rc=f.get('recv');if(!rc){f.set('age','');return}const age=diffDays(rc,f.get('res')||TODAY);f.set('age',age+(age===1?' day':' days')+(f.get('res')?'':' (open)'));
    if(f.get('type')==='G')hint($('#cHint'),age>C.slaDays?'<b>Event above 48 hours</b> — counts towards the complaint-redressal deduction.':'Within the 48-hour limit ('+age+' day'+(age===1?'':'s')+').',age>C.slaDays?'bad':'ok');
    else hint($('#cHint'),'D and T type complaints are not counted for the 48-hour event (per the PDF note).','info')});
  const cdClose=()=>{$('#cdM').hidden=true};
  const cdOpen=i=>{const c=db.complaints[i];if(!c)return;const x=cVil(c),kv=(k,v)=>'<div>'+esc(k)+'</div><div>'+v+'</div>';
    $('#cdT').textContent='Complaint '+c.id;
    $('#cdBody').innerHTML='<div class="kv">'+
      kv('Source',esc(c.src||'\u2014'))+kv('Complainant',esc(c.name||'\u2014'))+kv('Mobile',esc(c.mobile||'\u2014'))+
      kv('Village',esc(x.name||'\u2014')+(x.out?' <span class="b bad">outside the 78</span>':x.gp?' <span class="mute">\u00b7 '+esc(x.gp)+'</span>':''))+
      kv('Block',esc(x.block||'\u2014'))+kv('Type',c.type==='G'?'G \u2014 General':esc(c.type||'\u2014'))+
      kv('Problem',esc(c.cat||'\u2014'))+kv('Complaint date',dmy(c.cdate))+kv('Received by contractor',dmy(c.recv))+
      kv('Resolved',dmy(c.res))+kv('Closed',dmy(c.closed))+kv('Status',badge(c.status,c.status==='Closed'?'ok':c.status==='Resolved'?'info':'warn'))+
      (c.type==='G'?kv('Event above 48 hours',events(c)?badge('1','bad'):badge('0','ok')):'')+'</div>'+
      '<div style="margin-top:16px"><div class="help" style="margin-bottom:5px">Details</div>'+
      '<div style="white-space:pre-wrap;font-size:13px;line-height:1.65;border:1px solid var(--line);border-radius:12px;padding:12px 14px;max-height:40vh;overflow:auto">'+
      (String(c.detail||'').trim()?esc(c.detail):'<span class="mute">nothing was written</span>')+'</div></div>'+
      /* A complaint is often settled in the village days before the office hears of it, and
         "Resolve today" can only write today. Here the real day is typed in. The 48 h event is
         worked out from received -> resolved, so it corrects itself the moment this is saved. */
      (cVil(c).out?'':'<div class="card" style="margin-top:16px;padding:14px 16px"><h3 style="margin:0 0 10px">Correct the dates</h3>'+
        '<div class="fgrid"><div class="fld"><label for="cdS">Status</label><select class="in" id="cdS">'+
          ['Open','Assigned','Resolved','Closed'].map(o=>'<option'+(o===c.status?' selected':'')+'>'+o+'</option>').join('')+'</select></div>'+
        '<div class="fld"><label for="cdR">Resolved on</label><input type="date" id="cdR" value="'+esc(c.res||'')+'" max="'+TODAY+'"'+(backMin()?' min="'+backMin()+'"':'')+'></div>'+
        '<div class="fld"><label for="cdC">Closed on</label><input type="date" id="cdC" value="'+esc(c.closed||'')+'" max="'+TODAY+'"'+(backMin()?' min="'+backMin()+'"':'')+'></div></div>'+
        '<div class="btnrow" style="margin:12px 0 0"><button class="btn pri sm" id="cdGo" type="button">Save the change</button></div>'+
        '<div class="help" style="margin-top:8px">Received by the contractor on '+dmy(c.recv)+'. The event above 48 hours is counted from that day to the day it was resolved.</div></div>');
    if($('#cdGo')){
      $('#cdGo').onclick=()=>{const st=$('#cdS').value,r=$('#cdR').value||'',cl=$('#cdC').value||'';
        if((st==='Resolved'||st==='Closed')&&!r){toast('Put in the day it was resolved.',1);return}
        if(r&&c.recv&&r<c.recv){toast('It cannot be resolved before '+dmy(c.recv)+', the day it reached the contractor.',1);return}
        if(cl&&r&&cl<r){toast('It cannot be closed before the day it was resolved.',1);return}
        if(cl&&!r){toast('Put in the day it was resolved before closing it.',1);return}
        c.res=r;c.closed=cl;c.status=st;if(st==='Open'||st==='Assigned'){c.res='';c.closed=''}
        save();draw();renderNav(cur());cdClose();
        toast('Complaint '+c.id+' \u2014 '+st.toLowerCase()+(c.res?' on '+dmy(c.res):''))}}
    $('#cdM').hidden=false;$('#cdX').focus()};
  const act=(i,w)=>{const c=db.complaints[i];if(w==='res'){c.res=TODAY;c.status='Resolved'}else{c.closed=TODAY;c.status='Closed';if(!c.res)c.res=TODAY}save();draw();renderNav(cur());toast('Complaint '+c.id+' '+(w==='res'?'marked resolved':'closed'))};
  const draw=()=>{
    // filter: From / To on the resolved date (complaint date while still open)
    const cd=c=>c.res||c.cdate,qw=rfQ('cF'),
      // everything of a complaint the search may land on: the man, his phone, the id, where he is,
      // what the trouble is, how it stands, and all four dates the way the page prints them
      hay=c=>{const x=cVil(c);return [c.id,c.src,c.name,c.mobile,x.block,x.gp,x.name,c.type,c.cat,c.status,
        dmy(c.cdate),dmy(c.recv),dmy(c.res),dmy(c.closed),c.detail].filter(Boolean).join(' ')},
      all=rfRows('cF',db.complaints.map((c,i)=>Object.assign({_i:i},c)),cd,c=>rfHit(qw,hay(c))),late=all.filter(c=>isOpen(c)&&events(c)).length,counts={all:all.length,open:all.filter(isOpen).length,late,closed:all.filter(c=>!isOpen(c)).length};
    $('#cTabs').innerHTML=[['all','All'],['open','Open'],['late','Overdue (>48 h)'],['closed','Resolved / closed']].map(t=>'<button class="tab'+(filt===t[0]?' on':'')+'" data-f="'+t[0]+'" type="button">'+t[1]+' · '+counts[t[0]]+'</button>').join('');
    $$('#cTabs .tab').forEach(b=>b.onclick=()=>{filt=b.dataset.f;draw()});
    const rows=all.filter(c=>filt==='all'||(filt==='open'&&isOpen(c))||(filt==='late'&&isOpen(c)&&events(c))||(filt==='closed'&&!isOpen(c))).sort((a,b)=>cd(a)>cd(b)?-1:cd(a)<cd(b)?1:a.recv>b.recv?-1:a.recv<b.recv?1:0);rows.forEach((c,n)=>{c._n=n+1;c._cls='clk';c._attr=' data-ci="'+c._i+'" title="Open the complaint"'});
    $('#cList').innerHTML=table([{h:'S.No.',n:1,f:c=>c._n},{h:'ID',f:c=>'<b>'+esc(c.id)+'</b><div class="help nw" title="'+esc(c.src||'')+'">'+esc(srcShort(c.src))+'</div>'},{h:'Name',f:c=>esc(c.name||'')},{h:'Phone',f:c=>esc(c.mobile||'')},{h:'Block',f:c=>esc(cVil(c).block||'')},{h:'Village',f:c=>{const x=cVil(c);return esc(x.name)+'<div class="help">'+(x.out?'outside the 78 villages':esc(x.gp))+'</div>'}},{h:'Type',f:c=>badge(c.type,c.type==='G'?'info':'mute')},{h:'Problem',f:c=>esc(c.cat)},{h:'Complaint',f:c=>dmy(c.cdate)},{h:'Received',f:c=>dmy(c.recv)},{h:'Resolved',f:c=>dmy(c.res)},
      {h:'Event above 48 hours',hh:'Event above<br>48 hours',w:'78px',f:c=>c.type!=='G'?'':events(c)?badge('1','bad'):badge('0','ok')},{h:'Status',f:c=>badge(c.status,c.status==='Closed'?'ok':c.status==='Resolved'?'info':'warn')},
      {h:'',w:'130px',f:c=>'<div class="cact">'+((cVil(c).out?'':isOpen(c)?'<button class="btn sm" data-a="res" data-i="'+c._i+'" type="button">Resolve today</button>':c.status==='Resolved'?'<button class="btn sm" data-a="close" data-i="'+c._i+'" type="button">Close</button>':'')+(eeBtn('WOM Complaint',c.id)+(CAN_DEL?'<button class="btn sm bad" data-cdel="'+esc(c.id)+'" type="button">Delete</button>':'')))+'</div>'}],rows,{page:10,ord:'cF',empty:rfEmpty('cF')});
    $$('#cList [data-a]').forEach(b=>b.onclick=()=>act(+b.dataset.i,b.dataset.a));bindDel($('#cList'),'cdel','WOM Complaint','complaint')};
  $('#cdX').onclick=cdClose;
  $('#cdM').addEventListener('click',e=>{if(e.target===$('#cdM'))cdClose()});
  /* hung on the list itself, not inside draw(), which runs again on every tab and every save.
     A click on a button is the button's own; anywhere else on the row opens the complaint. */
  $('#cList').addEventListener('click',e=>{if(e.target.closest('button,a,input,select'))return;
    const t=e.target.closest('[data-ci]');if(t)cdOpen(+t.dataset.ci)});
  /* Escape closes it. The page is rebuilt on every visit, so the listener is hung once on the
     window and asks each time whether this page's window is still there and open. */
  if(!window.__womCdEsc){window.__womCdEsc=1;
    document.addEventListener('keydown',e=>{const m=document.getElementById('cdM');
      if(e.key==='Escape'&&m&&!m.hidden)m.hidden=true})}
  const toIso=s=>{s=String(s||'').trim();let m=s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);if(m)return m[3]+'-'+pad(m[2])+'-'+pad(m[1]);m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?s:''};
  /* The sheet is read on the server and shown back BEFORE anything is written: how many rows will
     come in, and for each row left out, why. Only on Import is a complaint made. */
  const cxShow=(o,fn)=>{const bad=(o.rows||[]).filter(r=>!r.ok);
    $('#cxBox').innerHTML='<div class="hint '+(o.ok?'info':'bad')+'" style="margin:10px 0"><b>'+esc(fn)+'</b> \u2014 '+
        o.ok+' complaint'+(o.ok===1?'':'s')+' ready to import'+(o.skip?' \u00b7 '+o.skip+' row'+(o.skip===1?'':'s')+' will be left out':'')+
        '. Nothing is saved until you press Import.</div>'+
      (bad.length?table([{h:'Complaint ID',f:r=>esc(r.id)||'\u2014'},{h:'Village',f:r=>esc(r.village)||'\u2014'},
        {h:'Complaint date',f:r=>esc(r.cdate)||'\u2014'},{h:'Why it is left out',f:r=>esc(r.why)}],bad,{page:10}):'')+
      '<div class="btnrow" style="margin-top:10px">'+(o.ok?'<button class="btn pri sm" id="cxGo" type="button">Import '+o.ok+' complaint'+(o.ok===1?'':'s')+'</button>':'')+
        '<button class="btn sm" id="cxX" type="button">Cancel</button></div>';
    $('#cxX').onclick=()=>{$('#cxBox').innerHTML=''};
    if(o.ok)$('#cxGo').onclick=()=>{const b=$('#cxGo');b.disabled=true;b.textContent='importing\u2026';
      API.imp('save',{rows:JSON.stringify(o.rows.filter(r=>r.ok))})
        .then(r=>{toast(r.saved+' complaint'+(r.saved===1?'':'s')+' imported'+(r.skipped?' \u00b7 '+r.skipped+' left out':''),!r.saved);
          $('#cxBox').innerHTML='';API.next=['complaint'];API.reload&&API.reload()})
        .catch(e=>{b.disabled=false;b.textContent='Import';toast(mgErr(e)||'Not imported \u2014 check the sheet.',1)})}};
  if(CM_XLS){
    $('#cxB').onclick=()=>{API.pick('.xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').then(f=>{if(!f)return;
      const b=$('#cxB');b.disabled=true;b.textContent='reading\u2026';$('#cxBox').innerHTML='';
      return API.upload(f).then(u=>API.imp('read',{file_url:u})).then(o=>cxShow(o,f.name))
        .catch(e=>toast(mgErr(e)||'The sheet could not be read.',1))
        .finally(()=>{b.disabled=false;b.textContent='Upload Excel'})})};
    $('#cxT').onclick=()=>{const b=$('#cxT');b.disabled=true;
      API.imp('template').then(x=>saveXlsx(x,'Complaint upload sheet'))
        .catch(e=>toast(mgErr(e)||'The blank sheet could not be made.',1)).finally(()=>{b.disabled=false})}}
  if($('#cImpB'))$('#cImpB').onclick=()=>{$('#cImp').hidden=!$('#cImp').hidden};
  if($('#cImpGo'))$('#cImpGo').onclick=()=>{let n=0,skip=0;$('#cImpT').value.split(/\r?\n/).forEach(line=>{if(!line.trim())return;const c=line.split('\t').map(s=>s.trim()),vm=vByName(c[3]),d=toIso(c[4]);
      if(!c[0]||!vm||!d||db.complaints.some(x=>x.id===c[0])){skip++;return}
      db.complaints.push({id:c[0],src:'CM Helpline',name:c[1]||'',mobile:c[2]||'',vid:vm.id,type:'G',cat:c[5]||'No water supply',cdate:d,recv:d,res:'',closed:'',status:'Open',detail:''});n++});
    save();draw();renderNav(cur());toast(n+(n===1?' complaint':' complaints')+' imported'+(skip?' · '+skip+' skipped (unknown village, bad date or duplicate ID)':''),!n);if(n){$('#cImpT').value='';$('#cImp').hidden=true}};
  $('#cSave').onclick=()=>{if(!form.check()){toast('Please fill the required fields (*).',1);return}
    const x=form.vals();if(db.complaints.some(c=>c.id===x.id)){toast('Complaint ID already exists.',1);return}
    if(x.res&&x.res<x.recv){toast('Resolved date is before the received date.',1);return}
    db.complaints.push({id:x.id,src:x.src,name:x.name,mobile:x.mobile,vid:x.vid,type:x.type,cat:x.cat,cdate:x.cdate,recv:x.recv,res:x.res,closed:x.closed,status:x.status,detail:x.detail});save();
    toast('Complaint '+x.id+' saved');form.set('id','CMH-'+(2611000+db.complaints.length));form.set('name','');form.set('mobile','');form.set('detail','');form.refresh();draw();renderNav(cur())};
  rfBind('cF',draw);draw()}

/* ============ O&M bill: monthly / quarterly, Partial / Full ============ */
const bs={period:'month',ym:null,qk:null,verify:false,rate:null,kwh:null,pf:0,pressure:null,potable:0,percap:0,compPct:null,allow:null,mode:null};
const compPctOf=o=>o&&has(o.compPct)?N(o.compPct):LIM('compPct');
const fyQ=ym=>{const a=ym.split('-').map(Number),fy=a[1]>=4?a[0]:a[0]-1,q=a[1]>=4?Math.floor((a[1]-4)/3)+1:4;return fy+'-Q'+q};
const qMonths=qk=>{const fy=+qk.slice(0,4),q=+qk.slice(6),sm=q<4?4+(q-1)*3:1,y=q<4?fy:fy+1;return [0,1,2].map(i=>y+'-'+pad(sm+i))};
const qName=qk=>{const ms=qMonths(qk);return 'Q'+qk.slice(6)+' FY '+qk.slice(0,4)+'-'+String(+qk.slice(0,4)+1).slice(2)+' ('+monthName(ms[0]).split(' ')[0]+' – '+monthName(ms[2])+')'};
const qOpts=(fy,sel)=>[1,2,3,4].map(q=>fy+'-Q'+q).filter(q=>qMonths(q)[0]<=mk(TODAY)).map(q=>'<option value="'+q+'"'+(q===sel?' selected':'')+'>'+esc(qName(q))+'</option>').join('');
function billMonth(ym,opt){
  const md=monthData(ym),vr=villageRows(ym,md,opt.compPct),dim=daysIn(ym),gross=sum(vr,r=>r.amt),elig=vr.filter(r=>r.elig).length;
  const ev=sum(vr,r=>r.ev),cd=sum(vr,r=>r.cAmt),pc=compPctOf(opt),pr=has(opt.pressure)?N(opt.pressure):sum(vr,r=>r.pAmt),slbm=pr+N(opt.potable)+N(opt.percap)+cd;
  const P=powerMonth(ym,md),i={gross,rawKL:md.rawKL,wtpKL:md.wtpKL,ohtKL:md.ohtKL,fixedKwh:P.c8,presentPop:sum(vr.filter(r=>r.days>0),r=>r.present),days:md.wdays,actualKwh:P.c10,rate:P.rate,pfAdj:P.sur+P.pf+P.other,slbm,allow:opt.allow};
  return {verify:false,i,o:core(i),md,vr,dim,ev,cd,pr,elig,tl:md.rawKL&&md.wtpKL?(md.rawKL-md.wtpKL)/md.rawKL*100:null,slbmNote:'pressure ₹'+fmt(pr)+' + complaints ₹'+fmt(cd)+' ('+(pc==null?'set the complaint deduction % in Masters → Project settings':ev+' event'+(ev===1?'':'s')+' above 48 h × '+fmt(pc,1)+'% of the village amount')+') + manual items'}}
// the bill's formula steps (from the PDF), shown in the Formula pop-up
const billSteps=allow=>[
  ['1 · Village amounts','Monthly O&M × (days supplied ÷ days in month) × (village census pop ÷ '+fmt(C.totalPop)+') — supply days come from the flow meters; only villages with coverage ≥ '+C.minCoverage+'%'],
  ['2 · SLBM deductions','Pressure (Annexure 1 col. 13 = HSC with pressure < limit ÷ present population × village amount; or the figure typed) + potable water + per-capita supply + complaint redressal (step 2a)'],
  ['2a · Complaint redressal (Annexure 1 col. 15)','For each village: min( village amount , events × village amount × '+(compPctOf(bs)==null?'—':fmt(compPctOf(bs),1))+'% ), then added up — the min() means one village can never lose more than its own amount. “Village amount” is col. 8, the amount after the supply days. One event = one G-type complaint that took more than '+N(C.slaDays)+' days ('+fmt(N(C.slaDays)*24)+' hours) from the day it reached the contractor to the day it was resolved; it counts in the month it was resolved, not the month it came in.'],
  ['3 · UFW deduction (Annexure O2)','UFW % = (raw water drawn − water filled in all OHT incl. additional bulk supply) ÷ raw water drawn × 100 — the OHT water is the water supplied to all zones from the flow meters (same as Annexure O4 col. 5) · deduct only above '+allow+'% · amount = gross × (UFW % − '+allow+') ÷ 100'],
  ['4 · Power deduction (Annexure O4)','Guaranteed KWH = Y '+fmt(C.kwhPerMLD,2)+' × lower of raw water and OHT supply (ML) + fixed components · excess = bill KWH − guaranteed · amount = excess × unit rate + surcharge + PF surcharge + other deductions'],
  ['5 · Net payable','Gross − SLBM − UFW − power'],['6 · GST','Net × '+C.gst+'%'],['7 · Payable incl. GST','']];
// the bill needs intake readings: '' when the month / quarter on screen has some, otherwise its name
const billNoData=()=>{if(bs.verify)return '';const q=bs.period==='quarter',ms=q?qMonths(bs.qk):[bs.ym];return ms.some(m=>db.raw.some(e=>mk(e.date)===m))?'':(q?qName(bs.qk):monthName(bs.ym))};
function billRes(){
  let F='',h=bs.mode==='Full'?'<div class="hint warn" style="margin-bottom:14px"><b>Full O&amp;M:</b> its formulas have not been shared yet. The figures below use the Partial O&amp;M formulas from RA Bill 1 as a placeholder.</div>':'';
  const quarter=bs.period==='quarter'&&!bs.verify,noData=billNoData();
  if(noData){ // nothing to bill: just say so
    h+='<div class="card"><div class="hint warn"><b>No data for '+esc(noData)+'.</b> No intake, flow-meter or power readings are entered for this '+(quarter?'quarter':'month')+'.</div></div>';
    F=arrTable(['Step','Formula (from the PDF)'],billSteps(bs.allow==null?C.ufwAllow:bs.allow))}
  else if(quarter){
    const ms=qMonths(bs.qk),opt=Object.assign({},bs,{kwh:null,pf:0,pressure:null,potable:0,percap:0}),B=ms.map(m=>({m,b:billMonth(m,opt)}));
    const T=k=>sum(B,x=>x.b.o[k]),G=k=>sum(B,x=>x.b.i[k]);
    h+='<div class="row k4">'+kpi('Village amounts (gross)',inr(G('gross')),'three months')+kpi('SLBM deductions',inr(G('slbm')),'pressure + complaints')+kpi('UFW deduction',inr(T('ufwAmt')),'worked out month by month')+kpi('Power deduction',inr(T('powerAmt')),'worked out month by month')+'</div>'+
      '<div class="row k3">'+kpi('Net payable (before GST)',inr(T('net')))+kpi('GST @ '+C.gst+'%',inr(T('gstAmt')))+kpi('Quarterly payable incl. GST','<span style="color:var(--brand)">'+inr(T('payable'))+'</span>',qName(bs.qk))+'</div>';
    const rows=B.map(x=>{const b=x.b,any=b.md.raw.length>0;return [monthName(x.m)+(any?'':' (no data)'),fmt(b.i.gross),b.elig,fmt(b.i.slbm),fmt(b.o.ufwAmt)+' (UFW '+fmt(b.o.ufwPct,2)+'%)',fmt(b.o.powerAmt)+' ('+fmt(b.o.excess)+' kWh)',{html:b.tl!=null&&b.tl>C.treatAllow?badge(fmt(b.tl,1)+'%','warn'):(b.tl==null?'—':fmt(b.tl,1)+'%')},fmt(b.o.net),fmt(b.o.gstAmt),fmt(b.o.payable)]});
    const t=['Quarter total',fmt(G('gross')),'',fmt(G('slbm')),fmt(T('ufwAmt')),fmt(T('powerAmt')),'',fmt(T('net')),fmt(T('gstAmt')),fmt(T('payable'))];t._tot=1;rows.push(t);
    h+='<div class="card"><h3>Quarterly bill — '+esc(qName(bs.qk))+'</h3>'+arrTable(['Month','Village amount (₹)','Villages counted','SLBM (₹)','UFW (₹)','Power (₹)','Treatment loss','Net (₹)','GST (₹)','Payable (₹)'],rows)+
      '';F='<div class="hint info">A quarterly bill is three monthly calculations added together. Each month keeps its own supply days, UFW % and power guarantee, so every item has three monthly sheets. Billed kWh and manual deductions are entered month by month in Monthly mode.</div>';h+='</div>';
    F=arrTable(['Step','Formula (from the PDF)'],billSteps(bs.allow==null?C.ufwAllow:bs.allow))+F;
  } else {
    const B=bs.verify?(()=>{const i={gross:92117,rawKL:56955,wtpKL:49582,presentPop:26760,days:26,actualKwh:27421,rate:5.96,pfAdj:0,slbm:525};return {verify:true,i,o:core(i),dim:31,elig:30,tl:null,slbmNote:'pressure + complaint (PDF)'}})():billMonth(bs.ym,bs);
    const i=B.i,o=B.o,ok=(a,b)=>Math.abs(a-b)<=1.01,allow=i.allow==null?C.ufwAllow:i.allow;
    h+='<div class="row k4">'+kpi('Village amounts (gross)',inr(i.gross),B.verify?'PDF Annexure 1 total':B.elig+' villages supplied with coverage ≥ '+C.minCoverage+'%')+kpi('SLBM deductions',inr(i.slbm),B.slbmNote)+
      kpi('UFW deduction',inr(o.ufwAmt),'UFW '+fmt(o.ufwPct,2)+'% · after '+allow+'% allowance '+fmt(o.ufwAfter,2)+'%')+kpi('Power deduction',inr(o.powerAmt),'excess '+fmt(o.excess)+' kWh × ₹'+i.rate)+'</div>'+
      '<div class="row k3">'+kpi('Net payable (before GST)',inr(o.net),'gross − SLBM − UFW − power')+kpi('GST @ '+C.gst+'%',inr(o.gstAmt))+kpi('Payable amount incl. GST','<span style="color:var(--brand)">'+inr(o.payable)+'</span>',B.verify?'Jan 2023':monthName(bs.ym))+'</div>';
    const fIn=['O&M '+inr(C.monthlyOM,2)+' · '+B.dim+' days in month',B.slbmNote,B.ev+' event'+(B.ev===1?'':'s')+' above '+(N(C.slaDays)*24)+' h × '+(compPctOf(bs)==null?'—':fmt(compPctOf(bs),1))+'% of the village amount','raw water '+fmt(i.rawKL)+' KL · all OHT '+(i.ohtKL==null?'—':fmt(i.ohtKL))+' KL → UFW '+fmt(o.ufwPct,2)+'% → after allowance '+fmt(o.ufwAfter,2)+'%',
      'guaranteed '+fmt(o.guar,2)+' · bill '+fmt(i.actualKwh)+' · excess '+fmt(o.excess,2)+' KWH × ₹'+i.rate+' + ₹'+fmt(i.pfAdj||0),'','',''],
      fRes=[inr(i.gross),inr(i.slbm),inr(B.cd),inr(o.ufwAmt),inr(o.powerAmt,2),inr(o.net),inr(o.gstAmt),inr(o.payable)];
    F=arrTable(['Step','Formula (from the PDF)','Inputs','Result'],billSteps(allow).map((s,n)=>Object.assign([s[0],s[1],fIn[n],fRes[n]],n===7?{_tot:1}:{})))+
      (!B.verify&&B.tl!=null?'<div class="hint '+(B.tl>C.treatAllow?'warn':'info')+'">Treatment loss this month: <b>'+fmt(B.tl,1)+'%</b> (intake − clear water, allowance '+C.treatAllow+'%). The site discussion says loss above 5% is deducted; that formula is not in the PDF yet, so it is shown here but not deducted.</div>':'');
    if(B.verify){
      const rows=[['LPCD','82',fmt(o.lpcd,1),ok(82,Math.round(o.lpcd))],['UFW deduction (₹)','0',fmt(o.ufwAmt),ok(0,o.ufwAmt)],['Guaranteed kWh','20,502.53',fmt(o.guar,2),ok(20502.53,o.guar)],['Excess kWh','6,918.47',fmt(o.excess,2),ok(6918.47,o.excess)],['Power deduction (₹)','41,234',fmt(o.powerAmt),ok(41234,o.powerAmt)],['Net payable (₹)','50,358',fmt(o.net),ok(50358,o.net)],['GST 18% (₹)','9,064',fmt(o.gstAmt),ok(9064,o.gstAmt)],['Payable incl. GST (₹)','59,422',fmt(o.payable),ok(59422,o.payable)]];
      h+='<div class="card"><h3>Check against the PDF (RA Bill 1, January 2023) <span class="b '+(rows.every(r=>r[3])?'ok':'bad')+'">'+(rows.every(r=>r[3])?'all lines match':'mismatch')+'</span></h3>'+arrTable(['Line','PDF shows','Prototype calculates','Match'],rows.map(r=>[r[0],r[1],r[2],{html:badge(r[3]?'✓ match':'differs',r[3]?'ok':'bad')}]))+
        '<div class="hint info">Inputs used: intake 56,955 KL · WTP 49,582 KL · present population 26,760 · 26 days · billed energy 27,421 kWh @ ₹5.96 · gross village amount ₹92,117 · SLBM ₹525 — all read from the PDF.</div></div>'}
    else h+='<div class="card"><details class="dd"><summary>Village-wise bill sheet (Annexure 1) — '+B.vr.length+' villages</summary><div style="margin-top:10px">'+arrTable(['Village','Census pop.','Days supplied (meters)','Coverage %','Counted?','Water (KL)','HSC with pressure < '+fmt(db.cfg.pl,1)+' m','Events above 48 h','Amount (₹)','Pressure deduction (₹)','Complaint deduction (₹)'],B.vr.map(r=>[r.v.name,fmt(r.v.pop),r.days,r.pc+'%',{html:badge(r.elig?'Yes':(r.days?'coverage < '+C.minCoverage+'%':'no supply'),r.elig?'ok':'warn')},fmt(r.kl),r.pf,r.ev,fmt(r.amt),fmt(r.pAmt),fmt(r.cAmt)]))+'</div></details></div>';
  }
  $('#bRes').innerHTML=h;$('#bFb').innerHTML=F;
  if($('#bPr'))$('#bPr').placeholder='auto: '+fmt(pressDed(bs.ym));const q=bs.period==='quarter';
  $('#bMw').hidden=q;$('#bQw').hidden=!q;$('#bV').hidden=true||q;$('#bL').hidden=!bs.verify;$('#bIn').hidden=bs.verify;$('#bM').disabled=bs.verify;$('#bPer').disabled=bs.verify;$$('.monthOnly').forEach(e=>e.hidden=q)}
/* ---- Bill PDF ----
   The RA bill as one printable file, laid out like the RA Bill 1 PDF: Summary, Complaint Redressal Sheet, Annexures O2, O4
   and O5, then a Bill sheet (CPI) for each month. Months and pages are picked in a pop-up; the browser saves it as a PDF. */
const BP_PARTS=[['ded','Deduction Abstract'],['sum','Summary'],['comp','Complaint Redressal Sheet'],['o2','Annexure O2 · UFW sheet'],['o4','Annexure O4 · Power consumption'],['o5','Annexure O5 · Meter reading sheet'],['cpi','Bill sheet (CPI) of each month']];
const bpMonths=()=>monthsWithData().filter(m=>db.raw.some(e=>mk(e.date)===m));
// the month on screen keeps what is typed on the bill page; other months take only the worked-out deductions (as the quarterly bill does)
const bpOpt=m=>bs.period==='month'&&m===bs.ym?bs:Object.assign({},bs,{pressure:null,potable:0,percap:0});
function billPdfHTML(ms,parts,ra,yr){
  const pj=BOOT.project||{},mode=(bs.mode||'Partial')+' O&M',e=esc,n0=v=>fmt(v),n2=v=>fmt(v,2),nP=v=>isFinite(v)?String(Math.round(v)):'',pl=db.cfg.pl;
  const mon=(ym,o)=>new Date(ym+'-01T00:00:00').toLocaleString('en-US',o),short=ym=>mon(ym,{month:'short'})+'-'+ym.slice(2,4),mY=ym=>mon(ym,{month:'short'})+' '+ym.slice(0,4);
  const allow=bs.allow==null?C.ufwAllow:bs.allow,yrL=yr?yr+' year ':'',slaH=N(C.slaDays)*24;
  const omYear=has(C.revised)&&has(C.share)?N(C.revised)*N(C.share)/100:null,variation=has(SET_F.approved_variation_amount)&&N(SET_F.approved_variation_amount)?N(SET_F.approved_variation_amount):has(C.revised)&&has(C.contract)?N(C.revised)-N(C.contract):null; // the approved figure from WOM Settings; empty = revised − contract
  // one sheet cell: text is escaped unless o.raw; o.s = colspan, o.r = rowspan, o.c = classes
  const td=(v,o)=>{o=o||{};return '<td'+(o.s>1?' colspan="'+o.s+'"':'')+(o.r>1?' rowspan="'+o.r+'"':'')+(o.c?' class="'+o.c+'"':'')+'>'+(o.raw?v:e(v==null?'':String(v)))+'</td>'};
  const tr=(cells,cls)=>'<tr'+(cls?' class="'+cls+'"':'')+'>'+cells.join('')+'</tr>',row=(vals,cls)=>tr(vals.map(v=>td(v)),cls);
  const sheet=(w,body)=>'<table class="s"><colgroup>'+w.map(x=>'<col style="width:'+x+'%">').join('')+'</colgroup><tbody>'+body.join('')+'</tbody></table>';
  const bl=k=>Array.from({length:k},()=>td('')),nums=(k,cls)=>tr(Array.from({length:k},(_,i)=>td(i+1)),'n'+(cls?' '+cls:''));
  const title=e(pj.name||'')+(pj.piu?'&nbsp;&nbsp;&nbsp;&nbsp;('+e(pj.piu)+')':''),raH=e(mode)+(ra?'<br>'+e(ra):'');
  // the agreement block at the top of a sheet: [label, value, colspan, value is HTML, value class]
  const AGG=['Agg. Details',C.agreement||'',0,0,'red b'],RA=['RA Bill No., year',raH,0,1,'b'],CON=['Contract amount',has(C.contract)?n2(C.contract):'',0,0,'b'],
    VAR=['Total approved Variation Amount after completion of Scheme',variation==null?'':n2(variation),0,0,'b'],REV=['Revised contract amount after final variation of scheme',has(C.revised)?n2(C.revised):'',0,0,'b'],
    SHR=[yrL+'O&M share as per pro rata',has(C.share)?n2(C.share)+'%':'',0,0,'b'],POP=['Total Population',has(C.totalPop)?nP(C.totalPop):'',0,0,'b'],GAP=['','',0,0,''];
  const info=list=>[tr(list.map(x=>td(x[0][0],{s:x[1],c:'h'}))),tr(list.map(x=>td(x[0][1],{s:x[1],raw:x[0][3],c:x[0][4]})))];
  const page=(h,cls)=>'<section class="page'+(cls?' '+cls:'')+'">'+h+'</section>';
  const B=ms.map(m=>{const o=bpOpt(m);return {m,o,b:billMonth(m,o)}}),out=[],inP=m=>ms.indexOf(m)>=0;
  const full=b=>has(C.monthlyOM)&&N(C.totalPop)?sum(b.vr,r=>N(C.monthlyOM)*r.v.pop/N(C.totalPop)):0;
  // Deduction Abstract — the SLB deductions month by month (3 months to a page); first in the PDF
  if(parts.ded){const sv=k=>{const x=[].concat(...(BOOT.settings_form||[]).map(g=>g.fields||[])).find(y=>y.f===k);return x&&x.value!=null?String(x.value).trim():''};
    const amt=v=>v==null?'':'<div class="mv"><span>₹</span><span>'+(Math.abs(v)<0.005?'-':n2(v))+'</span></div>',up=ym=>mon(ym,{month:'short'}).toUpperCase()+'-'+ym.slice(0,4);
    const bill=e(mode)+(ra?' '+e(ra):'')+' ('+up(ms[0])+(ms.length>1?' to '+up(ms.at(-1)):'')+')';
    const info=[['Name of work',e(sv('name_of_work')||((pj.name||'')+(pj.piu?' ('+pj.piu+')':'')))],['Contractor',e(sv('contractor'))],['WORK ORDER NO:',e(sv('work_order'))],
      ['Amount of work including Variation (Rs)',has(C.revised)?n2(C.revised):''],['Bill Details',bill]];
    // the 10 SLB lines: [label, value of a month] — null = no input for it in the app (left blank)
    const L=[['Quality Issues',x=>N(x.o.potable)],['Per capita supply of water (Quantity Issues)',x=>N(x.o.percap)],['Pressure at consumer end (Pressure Issues)',x=>x.b.pr],
      ['Complaint redressal (Pending complaints)',x=>x.b.cd],['Nonfunctional SCADA / PLC system',null],['Unaccounted for Water (UFW)',x=>x.b.o.ufwAmt],['Manpower & Machinery',null],
      ['Deduction for Less Bulk Water Supply',null],['Deduction for Excess Electricity Consumption',x=>x.b.o.powerAmt],['Any other Deductions',null]];
    for(let k=0;k<B.length;k+=3){const G=B.slice(k,k+3),n=G.length;
      // amounts to the paisa, so the sheet adds up as printed: total = Σ lines, net = gross − total, GST on net (as the bill does)
      const V=G.map(x=>{const g=r2(x.b.i.gross),d=L.map(l=>l[1]?r2(l[1](x)):null),tot=r2(sum(d.filter(v=>v!=null),v=>v)),net=r2(g-tot),gst=r2(net*N(C.gst)/100);return {g,d,tot,net,gst,pay:r2(net+gst)}});
      const line=(a,b,vals,cls,lc)=>tr([td(a),td(b,{c:lc||''})].concat(vals.map(v=>td(amt(v),{raw:1}))),cls);
      const body=info.map(r=>tr([td(r[0],{s:2,c:'rt b'}),td(r[1],{s:n,c:'l',raw:1})]))
        .concat([tr([td('SLB',{r:2,c:'b'}),td('Details',{r:2,c:'b'})].concat(G.map(x=>td(short(x.m),{c:'b'})))),tr(G.map(()=>td('Amount',{c:'b'}))),
          line('','Gross amount for month (Rs.)',V.map(v=>v.g)),tr(bl(2+n),'gap'),
          tr([td(''),td('Deductions for Service Level Benchmark',{c:'b'})].concat(G.map(()=>td('Amount to be deducted in Rs.',{c:'b'}))))],
          L.map((l,j)=>line(j+1,l[0],V.map(v=>v.d.at(j)))),
          [line('','Total Deductions',V.map(v=>v.tot),'tot'),line('','Net Amount payable (Rs.)',V.map(v=>v.net),'tot'),line('','GST@'+N(C.gst)+'%',V.map(v=>v.gst)),
           line('','Withheld for not installing BMF & EMF',V.map(()=>null),'','b'),line('','Payable amount (including GST) (Rs.)',V.map(v=>v.pay),'tot')]);
      // month columns 15% of the page each (not stretched to fill it); the sheet is centred
      const tw=33+15*n;out.push(page('<div class="ded" style="width:'+tw+'%;margin:0 auto"><div class="dt">Deduction Abstract</div>'+sheet([5,28].concat(Array(n).fill(15)).map(x=>x/tw*100),body)+'</div>','a4'))}}
  // Summary — one row per month (cols 1–15)
  if(parts.sum){const f=[x=>full(x.b),x=>x.b.i.gross,x=>N(x.o.potable),x=>N(x.o.percap),x=>x.b.pr,x=>x.b.cd,x=>x.b.i.slbm,null,x=>x.b.o.ufwAmt,x=>x.b.i.gross-x.b.i.slbm-x.b.o.ufwAmt,x=>x.b.o.powerAmt,x=>x.b.o.net,x=>x.b.o.gstAmt,x=>x.b.o.payable];
    const hd=['Months','Total Amount of villages of one month','Total Amount of villages of one month considering water supplied days','Deduction for not providing potable water (Propose deduction as per agreement) (Rs.)',
      'Deduction for not providing per capita supply of water as per agreement (Propose deduction as per agreement) (Rs.)','Deduction for pressure at consumer end','Deduction for complaint redressal (Rs.)',
      'Total SLBM deductions except UFW','UFW Deduction after '+allow+'% allowable','Deduction for UFW (Rs.)','Gross Amount (Rs.)','Deduction for power consumption (electricity bill) (Rs.)','Net payable amount (Rs.)',
      'Add GST (@'+C.gst+'%) (Rs.)','Payable amount (including GST) (Rs.)'];
    const body=[tr([td(title,{s:15,c:'t',raw:1})])].concat(info([[AGG,2],[RA,2],[CON,2],[VAR,2],[GAP,1],[REV,2],[SHR,2],[POP,2]]),
      [tr([td('Summary',{s:15,c:'t2'})]),tr(hd.map(t=>td(t,{c:'h hb'}))),nums(15)],
      B.map(x=>row([mY(x.m)].concat(f.map(g=>g?n0(g(x)):n2(x.b.o.ufwAfter))))),[row(['Total'].concat(f.map(g=>g?n0(sum(B,g)):'')),'tot')]);
    out.push(page(sheet([4.2].concat(Array(14).fill(6.8)),body)))}
  // Complaint Redressal Sheet — complaints received in the chosen months
  // month wise: one sheet per month (resolved date); only complaints of villages in the master (an inactive village is not billed)
  if(parts.comp)ms.forEach(m=>{const cs=sortBy(db.complaints.filter(c=>c.res&&mk(c.res)===m&&vById(c.vid)),'res'),d=v=>v?dmy(v):'';
    const hd=['Sr. no.','Name','Phone No.','Complaint id','Block Name','Gram Panchayat','Village Name','Type of complaint (D/G/T)','Complaint Date (DD/MM/YYYY)','Complaint receiving date to contractor (DD/MM/YYYY)',
      'Complaint resolved date (DD/MM/YYYY)','Event above '+slaH+' hours (only G type complaint) (((Col.11-Col.10)-'+N(C.slaDays)+')/'+N(C.slaDays)+')','Closing date of complaint (DD/MM/YYYY)'];
    const body=[tr([td(title,{s:13,c:'t',raw:1})])].concat(info([[AGG,2],[RA,1],[CON,2],[VAR,2],[REV,2],[SHR,2],[POP,2]]),
      [tr([td('Complaint Redressal Sheet',{s:11,c:'t2'}),td('Month-',{c:'h'}),td(monthName(m),{c:'b'})]),tr(hd.map(t=>td(t,{c:'h hb'}))),nums(13)],
      cs.length?cs.map((c,i)=>{const x=vById(c.vid)||{};return row([i+1,c.name,c.mobile,c.id,x.block,x.gp,x.name,c.type,d(c.cdate),d(c.recv),d(c.res),c.type==='G'?events(c):'',d(c.closed)])})
        :[tr([td('No complaint was resolved in '+monthName(m),{s:13})])]);
    out.push(page(sheet([4,10,7.5,7.5,6.5,8,9,6,7.5,8,8,9,9],body)+'<div class="note"><p>Note:- Type of complaint</p><p>1) Demand that cannot be fulfilled as per agreement- D,&nbsp;&nbsp;&nbsp; 2) General- G,&nbsp;&nbsp;&nbsp; 3) Third party damage- T</p>'+
      '<p>*Event above '+slaH+'hours is calculated only if you have categorized the complaint as G type (General type).</p><p>** This sheet has to be prepared month wise.</p></div>','a4'))})
  // Annexure O2 — UFW sheet
  if(parts.o2){const H2=(t,o)=>td(t,Object.assign({c:'h'},o));
    const body=[tr([td(title,{s:8,c:'t',raw:1}),td('RA Bill No., year'),td(raH,{s:2,raw:1,c:'b'})]),tr([td('UFW Sheet',{s:11,c:'t2'})]),
      tr([H2('S.No.',{r:2}),H2('Month-Year',{r:2}),H2('Intake well EMF reading',{s:2}),H2('Total raw water drawn (in KL)',{r:2}),H2('WTP EMF reading',{s:2}),H2('Total Clear water Pumped (in KL)',{r:2}),
        H2('Total water filled in all OHT during the month including additional bulk supply if any (in KL)',{r:2}),H2('UFW ((Col.5-Col.9)/Col.5) *100 (%)',{r:2}),H2('Remark',{r:2})]),
      tr([H2('Start'),H2('End'),H2('Start'),H2('End')]),row([1,2,3,4,'5=Col.4-Col.3',6,7,'8=Col.7-Col.6',9,10,11],'n')]
      // col. 9 = the water supplied to all zones' villages from the flow meters (Annexure O4 col. 5 in KL)
      .concat(B.map((x,i)=>{const a=intakeSE(x.m),b=x.b,md=b.md;return tr([td(i+1),td(short(x.m)),td(nP(a.s)),td(nP(a.e)),td(nP(md.rawKL)),td(md.wtp.length?nP(md.wtpStart):''),td(md.wtp.length?nP(md.wtpEnd):''),td(nP(md.wtpKL)),
        td(md.ohtKL>0?nP(md.ohtKL):''),td(md.rawKL>0&&md.ohtKL>0?n2(b.o.ufwPct)+'%':''),td(missingRemark(x.m),{c:'l'})])}));
    out.push(page('<div class="ann">Annexure O2</div>'+sheet([4,7,8,8,9,8,8,9,12,9,18],body),'a4'))}
  // Annexure O4 — power consumption statement (cols 1–17)
  if(parts.o4){const P=B.map(x=>({m:x.m,p:powerMonth(x.m,x.b.md)})),f2=v=>isFinite(v)?r2(v).toFixed(2):'',rates=Array.from(new Set(P.map(x=>x.p.rate)));
    const hd=['S.No.','Month','No. of Days WTP is functional','Actual monthly raw water drawn from Intake as per EMF reading (ML)',
      "Actual water supplied to all OHT's + additional bulk supply in a month including allowable losses (Σactual water supplied at all OHT's including additional bulk supply in a month/1000/.95) (ML)",
      "Actual water supplied at OHT's which are under testing and commissioning including allowable losses (Σactual water supplied at OHT's which are under testing and commissioning in a month/1000/.95) (ML)",
      'Total (ML)','Min. of Col.4 and Col.7 (in ML)','Monthly KWH for variable components @present supply (KWH) (Y*Col.8)','Monthly KWH for fixed components (KWH) (G*Col.3)','Total monthly KWH (KWH) (Col.9+Col.10)',
      'Monthly KWH @ Actual bill (Incl. Intake, WTP, IPS etc)','Excess consumption (KWH) (Max.0 or(Col.12-Col.11))',null,'Deduction of PF surcharge','Any other deductions (if any)','Total deductions (Rs.)'];
    const ded='Deduction @ energy charges mentioned in bill (Excess KWH*per unit charges as per actual bill)'+(rates.length===1?' <span class="red">(@ Rs. '+e(n2(rates[0]))+')</span>':'');
    const prm=[['Intermediate demand of water (MLD)',has(C.demandMLD)?String(N(C.demandMLD)):''],['Approved power guarantee (KWH/day) Variable',has(C.approvedKwhDay)?String(N(C.approvedKwhDay)):''],
      ['Approved power guarantee (KWH/day) Fixed',String(N(C.fixedKwhDay))],['Power consumption per day per MLD (KWH/Day/MLD) Variable',has(C.kwhPerMLD)?n2(C.kwhPerMLD):'']];
    const body=[tr([td(title,{s:15,c:'t',raw:1}),td('RA Bill No., year'),td(raH,{raw:1,c:'b'})]),tr([td('Power Consumption Statement',{s:17,c:'t2'})])]
      .concat(prm.map(r=>tr(bl(13).concat([td(r[0],{s:3,c:'rt'}),td(r[1],{c:'red'})]))),
        [tr(hd.map(t=>t==null?td(ded,{c:'h',raw:1}):td(t,{c:'h'}))),nums(17)],
        P.map((x,i)=>{const p=x.p;return row([i+1,short(x.m),p.days,f2(p.c4),f2(p.c5),'',f2(p.c5),f2(p.c6),nP(p.c7),nP(p.c8),f2(p.c9),f2(p.c10),f2(p.c11),n0(p.c12),n0(p.pf),n0(p.sur+p.other),f2(p.total)])}),
        [tr(bl(15).concat([td('Total',{c:'b'}),td(f2(sum(P,x=>x.p.total)),{c:'b'})]))]);
    out.push(page('<div class="ann">Annexure O4</div>'+sheet([2.5,4,4,5.5,7.5,7.5,5,5.5,6,6,6.5,6.5,6,7.5,5,5,5.5],body)))}
  // Annexure O5 — meter reading sheet (water quantity)
  if(parts.o5){const H5=(t,o)=>td(t,Object.assign({c:'h'},o));
    const body=[tr([td(title,{s:7,c:'t',raw:1}),td('RA Bill No., year'),td(raH,{raw:1,c:'b'})]),tr([td('Meter reading Sheet (Water quantity)',{s:7,c:'b'}),td('Month-'),td(short(ms[ms.length-1]),{c:'b'})]),
      tr([H5('S. No.',{r:2}),H5('Month',{r:2}),H5('Intake EMF Meter reading',{s:3}),H5('WTP EMF Meter reading',{s:3}),H5('Remarks',{r:2})]),
      tr(['Starting reading of the month','End reading of the month','Quantity of water (KL)','Starting reading of the month','End reading of the month','Quantity of water (KL)'].map(t=>H5(t))),nums(9)]
      .concat(B.map((x,i)=>{const a=intakeSE(x.m),md=x.b.md;return tr([td(i+1),td(short(x.m)),td(nP(a.s)),td(nP(a.e)),td(nP(md.rawKL)),td(nP(md.wtpStart)),td(nP(md.wtpEnd)),td(nP(md.wtpKL)),td(missingRemark(x.m),{c:'l'})])}));
    out.push(page('<div class="ann">Annexure O5</div>'+sheet([6,8,12,12,10,12,12,12,16],body),'a4'))}
  // Annexure 1 — Bill sheet (CPI) of each month (cols 1–17)
  if(parts.cpi)B.forEach(x=>{const b=x.b,i=b.i,o=b.o,vr=b.vr,md=b.md,pct=compPctOf(x.o),amt7=r=>has(C.monthlyOM)&&N(C.totalPop)?N(C.monthlyOM)*r.v.pop/N(C.totalPop):0;
    const hd=[['Sr. no.'],['Village name'],['No. of HSC (present)','1'],['% Population served','2'],['Latest census population (i.e. 2011)','3'],['Present population with respect to HSC','4 = col (1) * 5'],
      ['No. of days water is supplied in village','5'],['Min. water to be supplied in village (@'+N(C.lpcdMin)+' lpcd)','6 = col (4) * '+N(C.lpcdMin)],['Amount of village','7 = col(3) / Latest census total population * Monthly O&M amount'],
      ['Amount of village considering water supplied days','8 = Col (2) * Col (5) * Col (7) / No of Days in the Month'],['No. of HSC getting water with pressure < '+N(pl)+'m.','9'],['No. of Event above '+slaH+' hours','10'],
      ['Deduction for not providing potable water (Propose deduction as per agreement) (Rs.)','11'],['Deduction for not providing per capita supply of water as per agreement (Propose deduction as per agreement) (Rs.)','12'],
      ['Deduction for pressure at consumer end','13 = col (9) / col (4) * col (8)'],['Deduction for UFW (Single value in last cell) (Rs.)','14'],
      ['Deduction for complaint redressal (Rs.)','15 = min col (8) or col (10) * col (8) * '+(pct==null?'—':N(pct))+'%)'],['Total SLBM deductions except UFW','16 = col (13) + col (15)'],
      ['Payable amount except UFW','17 = (Max. 0 or Col.8-Col.16) (Rs.)'],['Remark']];
    const top=[['Agg. Details',C.agreement||'',2,'red b'],['RA Bill No., year',raH,1,'b',1],['Contract amount',has(C.contract)?n2(C.contract):'',2,'b'],['Total approved Variation Amount after completion of Scheme',variation==null?'':n2(variation),2,'b'],
      ['Revised contract amount after final variation of scheme',has(C.revised)?n2(C.revised):'',2,'b'],[yrL+'O&M share as per pro rata',has(C.share)?n2(C.share)+'%':'',1,'b'],
      ['O&M amount of '+(yr?yr+' year':'the year')+' as per agreement',omYear==null?'':n2(omYear),1,'b'],['Monthly O&M amount',has(C.monthlyOM)?n2(C.monthlyOM):'',2,'b'],['No of Days in the Month',b.dim,1,'b'],
      ['No of Days Supplied',md.wdays,1,'b'],['Intake Discharge (m3)',nP(md.rawKL),1,'b'],['WTP Discharge (m3)',nP(md.wtpKL),1,'b'],['Latest census population (i.e. 2011)',has(C.totalPop)?nP(C.totalPop):'',1,'b'],
      ['Month',mon(x.m,{month:'long'}),1,'b'],['Year',x.m.slice(0,4),1,'b']];
    const z=v=>v?n2(v):'0.00',bulk=[['1','Additional Bulk supply (if any)','0','0.00'],['2','Total additional bulk supply (in KL)','','0.00'],['3','Grand Total (in KL)','','']];
    const body=[tr(top.map(t=>td(t[0],{s:t[2],c:'h'}))),tr(top.map(t=>td(t[1],{s:t[2],c:t[3],raw:t[4]}))),tr(bl(20),'gap'),
      tr(hd.map(h=>td(e(h[0])+(h[1]?'<br><br>'+e(h[1]):''),{c:'h hb',raw:1})))]
      .concat(vr.map((r,k)=>row([k+1,r.v.name,N(r.v.hsc).toFixed(2),r.pc+'%',nP(r.v.pop),nP(r.present),r.days,nP(r.present*N(C.lpcdMin)),nP(amt7(r)),nP(r.amt),r.pf,r.ev,'','',nP(r.pAmt),'',nP(r.cAmt),nP(r.pAmt+r.cAmt),
          nP(Math.max(0,r.amt-r.pAmt-r.cAmt)),r.elig?'':(r.days?'Coverage below '+C.minCoverage+'%':'No supply')])),
        [row(['','','','','Total',nP(i.presentPop),'','',nP(full(b)),nP(i.gross),sum(vr,r=>r.pf),sum(vr,r=>r.ev),nP(N(x.o.potable)),nP(N(x.o.percap)),nP(b.pr),nP(o.ufwAmt),nP(b.cd),nP(i.slbm),nP(Math.max(0,i.gross-i.slbm)),''],'tot'),
         tr(bl(4).concat([td('LPCD',{c:'b'}),td(nP(o.lpcd),{c:'b'})],bl(14))),
         tr(bl(4).concat([td('% Population served',{c:'b'}),td(N(C.totalPop)?n2(i.presentPop/N(C.totalPop)*100)+'%':'',{c:'b'})],bl(14))),
         tr(bl(16).concat([td('Net amount (Rs.)',{s:2,c:'b'}),td(n0(i.gross-i.slbm-o.ufwAmt),{c:'b'}),td('')])),tr(bl(20),'gap'),
         tr([td('Sr. no.',{c:'h hb'})].concat(bl(4),[td('Daily demand (in KL)',{c:'h hb'}),td('No. of days water is supplied',{c:'h hb'}),td('Monthly min. bulk supply (Col.7*W5) (in KL)',{c:'h hb'}),
           td('Monthly actual supply (in KL)',{c:'h hb'})],bl(2),[td('Amount (Col.9*W6) (in Rs.)',{c:'h hb'}),td('Deduction (Max. 0 or (Col.9-Col.10)*W6) (in Rs.)',{c:'h hb'}),td(''),
           td('Net amount (Col.13-Col.14) (in Rs.)',{c:'h hb'})],bl(5)))],
        bulk.map((r,k)=>{const v=()=>td(z(0),{c:k===2?'b':''});return tr([td(r[0]),td(r[1],{s:4}),td(r[2]),td(r[3]),v(),v()].concat(bl(2),[v(),v(),td(''),v()],bl(5)))}));
    const box=[['Gross amount (Rs.)',n0(i.gross)],['Total SLBM deductions except UFW (Rs.)',n0(i.slbm)],['Deduction for UFW (Rs.)',n0(o.ufwAmt)],['Deduction for power consumption (electricity bill) (Rs.)',n2(o.powerAmt)],
      ['Deductions (additional bulk supply) (in Rs.)','0'],['Any other Deductions (Rs.)','0'],['Net payable amount (Rs.)',n0(o.net)],['Add GST (as per agreement) (Rs.)',n0(o.gstAmt)],['Payable amount (including GST) (Rs.)',n0(o.payable)]];
    out.push(page('<div class="ann">Annexure 1</div><div class="ctr">'+title+'</div><div class="ctr">Bill sheet (CPI)</div>'+sheet([3,9].concat(Array(18).fill(4.9)),body)+
      '<div class="end"><div class="boxw"><table class="box"><tbody>'+box.map(r=>'<tr><td>'+e(r[0])+'</td><td>'+e(r[1])+'</td></tr>').join('')+'</tbody></table></div>'+
      '<p class="cnote">Note- Only Those Village population is considered where water is supplied to '+e(String(C.minCoverage))+'% and above '+e(String(C.minCoverage))+'% population.</p></div>'))});
  const docT='O&M '+(ra||'Bill')+' '+short(ms[0])+(ms.length>1?' to '+short(ms.at(-1)):'');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>'+e(docT)+'</title><style>'+
    '@page{size:A3 landscape;margin:8mm}@page a4{size:A4 landscape;margin:8mm}*{box-sizing:border-box}'+
    'body{margin:0;background:#fff;color:#000;font:10px/1.2 "Times New Roman",Times,serif}'+
    '.bar{position:sticky;top:0;z-index:1;background:#fff;border-bottom:1px solid #ccc;padding:8px 12px;font-family:Arial,sans-serif}.bar button{font:inherit;font-size:13px;padding:6px 14px;cursor:pointer}'+
    '.page{padding:14px 12px}.page.a4{page:a4}table.s{border-collapse:collapse;width:100%;table-layout:fixed}'+
    'table.s td{border:1px solid #000;padding:1px 2px;text-align:center;vertical-align:middle;overflow-wrap:break-word}'+
    'table.s td.h{font-weight:bold}table.s td.hb{vertical-align:bottom}table.s td.t{font-weight:bold;font-size:12px}table.s td.t2{font-weight:bold;font-size:13px}'+
    'table.s td.b,table.s tr.tot td,table.s tr.n td{font-weight:bold}table.s td.l{text-align:left}table.s td.rt{text-align:right}table.s tr.gap td{height:12px}.red,table.s td.red{color:#e00000}'+
    '.ann{text-align:right;font-weight:bold;font-size:12px;margin-bottom:4px}.ctr{text-align:center;font-weight:bold;font-size:11px}'+
    '.note{color:#e00000;font-size:9px;margin-top:3px}.note p{margin:1px 0}.end{page-break-inside:avoid}.boxw{display:flex;justify-content:flex-end;padding-right:4.9%;margin-top:10px}'+
    '.ded table.s td{font:11.5px/1.35 Calibri,Carlito,Arial,sans-serif;padding:2px 5px}.ded table.s td.b,.ded table.s tr.tot td{font-weight:bold}.ded .dt{text-align:center;font:bold 12.5px Calibri,Carlito,Arial,sans-serif;margin-bottom:4px}.ded .mv{display:flex;justify-content:space-between;gap:6px}table.box{border-collapse:collapse;width:26%}table.box td{border:1px solid #000;padding:1px 3px;font-weight:bold}table.box td+td{text-align:center;width:24%}.cnote{text-align:center;margin:10px 0 0}'+
    'tr{page-break-inside:avoid}@media print{.bar{display:none}.page{padding:0;page-break-after:always}.page:last-child{page-break-after:auto}}'+
    '</style></head><body><div class="bar"><button type="button" onclick="print()">Print / Save as PDF</button></div>'+out.join('')+
    '<script>addEventListener("load",function(){setTimeout(function(){print()},300)})<\/script></body></html>'}
// the Download PDF pop-up on the bill page: months (one, several or all, in a dropdown of checkboxes) and the pages to include
function bpWire(){const M=$('#bPm');if(!M)return;
  const P=$('#bPmp'),Bt=$('#bPmb'),boxes=()=>$$('#bPms input',M),every=()=>$$('#bPms input,#bPps input',M),all=$('#bPall'),mAll=$('#bPmAll'),
    shut=()=>{P.hidden=true;Bt.setAttribute('aria-expanded','false')},
    place=()=>{const r=Bt.getBoundingClientRect(),h=P.offsetHeight;let t=r.bottom+6;if(t+h>innerHeight-8&&r.top-6-h>8)t=r.top-6-h;P.style.top=t+'px';P.style.left=r.left+'px';P.style.width=r.width+'px'},
    label=()=>{const b=boxes(),on=b.filter(x=>x.checked),t=$('#bPmt');t.className=on.length?'':'none';
      t.textContent=!b.length?'No month has intake readings yet':!on.length?'Pick months':on.length===b.length&&b.length>1?'All months ('+b.length+')':on.length<=3?on.map(x=>monthName(x.value)).join(', '):on.length+' months selected'},
    sync=()=>{const b=every(),m=boxes();all.checked=b.length>0&&b.every(x=>x.checked);mAll.checked=m.length>0&&m.every(x=>x.checked);label()},
    close=()=>{shut();M.hidden=true;$('#bP').focus()};
  $('#bP').onclick=()=>{const nd=billNoData();if(nd){toast('No data for '+nd+'.',1);return} // no data means no data: no other months offered
    const ms=bpMonths(),pre=bs.period==='quarter'?qMonths(bs.qk):[bs.ym];shut();
    $('#bPms').innerHTML=ms.length?ms.map(m=>'<label class="wom-md-o"><input type="checkbox" value="'+m+'"'+(pre.indexOf(m)>=0?' checked':'')+'> '+esc(monthName(m))+'</label>').join(''):'<div class="hint info">No month has intake readings yet.</div>';
    mAll.parentElement.hidden=!ms.length;
    const H=$('#bPmh');H.className='help';H.innerHTML=ms.length?'Only months that have intake readings are listed.':'';
    try{const sv=JSON.parse(localStorage.getItem('wom.billpdf')||'{}');if(!$('#bPra').value)$('#bPra').value=sv.ra||'';if(!$('#bPyr').value)$('#bPyr').value=sv.yr||''}catch(e){}
    $('#bPps').innerHTML=BP_PARTS.map(p=>'<label style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" value="'+p[0]+'" checked> '+esc(p[1])+'</label>').join('');
    sync();M.hidden=false;$('#bPx').focus()};
  Bt.onclick=()=>{if(P.hidden){P.hidden=false;Bt.setAttribute('aria-expanded','true');place()}else shut()};
  $('.modal',M).addEventListener('scroll',()=>{if(!P.hidden)place()});
  all.onchange=()=>{every().forEach(x=>x.checked=all.checked);sync()};mAll.onchange=()=>{boxes().forEach(x=>x.checked=mAll.checked);sync()};
  $('#bPms').onchange=sync;$('#bPps').onchange=sync;
  $('#bPx').onclick=close;
  M.addEventListener('click',e=>{if(e.target===M)close();else if(!P.hidden&&!P.contains(e.target)&&!Bt.contains(e.target))shut()});
  M.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!P.hidden){shut();Bt.focus()}else close()});
  $('#bPgo').onclick=()=>{const ms=boxes().filter(x=>x.checked).map(x=>x.value).sort(),parts={};$$('#bPps input',M).forEach(x=>{if(x.checked)parts[x.value]=1});
    if(!ms.length){toast('Pick at least one month.',1);return}if(!Object.keys(parts).length){toast('Pick at least one page.',1);return}
    const w=popWin();if(!w){toast('The browser blocked the new window — allow pop-ups for this site.',1);return}
    const ra=$('#bPra').value.trim(),yr=$('#bPyr').value.trim();try{localStorage.setItem('wom.billpdf',JSON.stringify({ra,yr}))}catch(e){}
    w.document.open();w.document.write(billPdfHTML(ms,parts,ra,yr));w.document.close();close()}}
function billXlsx(){const nd=billNoData();if(nd){toast('No data for '+nd+'.',1);return}const pj=BOOT.project||{},top=[[pj.name||'',pj.piu||''],['O&M mode',bs.mode+' O&M']];
  if(bs.period==='quarter'){const ms=qMonths(bs.qk),opt=Object.assign({},bs,{kwh:null,pf:0,pressure:null,potable:0,percap:0}),B=ms.map(m=>({m,b:billMonth(m,opt)})),T=f=>r2(sum(B,x=>f(x.b)));
    const cols=[b=>b.i.gross,b=>b.pr,b=>b.cd,b=>b.i.slbm,b=>b.o.ufwAmt,b=>b.o.powerAmt,b=>b.o.net,b=>b.o.gstAmt,b=>b.o.payable];
    const rows=B.map(x=>[monthName(x.m)].concat(cols.map(f=>r2(f(x.b))))).concat([['Quarter total'].concat(cols.map(T))]);
    downloadXlsx('O&M Bill '+qName(bs.qk),['Month','Total amount of villages (₹)','Deduction for pressure (₹)','Deduction for complaint redressal (₹)','Total SLBM deductions (₹)','Deduction for UFW (₹)','Deduction for power consumption (₹)','Net payable (₹)','GST @ '+C.gst+'% (₹)','Payable incl. GST (₹)'],rows,top.concat([['Bill period',qName(bs.qk)]]));return}
  const b=billMonth(bs.ym,bs),i=b.i,o=b.o,allow=i.allow==null?C.ufwAllow:i.allow,pc=compPctOf(bs),vr=b.vr;
  const pre=top.concat([['Bill month',monthName(bs.ym)],[],
    ['Total amount of villages considering water supplied days (₹)',r2(i.gross)],['Deduction for pressure at consumer end (₹)',r2(b.pr)],
    ['Deduction for complaint redressal (₹)'+(pc==null?'':' — '+b.ev+' event(s) above 48 h × '+fmt(pc,1)+'% of the village amount'),r2(b.cd)],
    ['Deduction for not providing potable water (₹)',N(bs.potable)],['Deduction for not providing per capita supply (₹)',N(bs.percap)],['Total SLBM deductions except UFW (₹)',r2(i.slbm)],
    ['Total raw water drawn (KL)',r2(i.rawKL)],['Total water filled in all OHT incl. additional bulk supply (KL)',r2(i.ohtKL)],['UFW ((raw − OHT) ÷ raw × 100) (%)',r2(o.ufwPct)],['UFW after '+allow+'% allowance (%)',r2(o.ufwAfter)],['Deduction for UFW (₹)',r2(o.ufwAmt)],['Gross amount (₹)',r2(i.gross-i.slbm-o.ufwAmt)],
    ['Deduction for power consumption (electricity bill) (₹)',r2(o.powerAmt)],['Net payable amount (₹)',r2(o.net)],['Add GST @ '+C.gst+'% (₹)',r2(o.gstAmt)],['Payable amount including GST (₹)',r2(o.payable)],
    [],['Village-wise bill sheet (Annexure 1)']]);
  const rows=vr.map((r,n)=>[n+1,r.v.name,r.v.gp,r.v.hsc,r.pc,r.v.pop,r.present,r.days,r.elig?'Yes':'No',r2(r.amt),r.pf,r.ev,r.pAmt,r.cAmt,r2(Math.max(0,r.amt-r.pAmt-r.cAmt))]);
  rows.push(['','Total','','','','',sum(vr,r=>r.present),'','',r2(sum(vr,r=>r.amt)),sum(vr,r=>r.pf),sum(vr,r=>r.ev),sum(vr,r=>r.pAmt),sum(vr,r=>r.cAmt),r2(sum(vr,r=>Math.max(0,r.amt-r.pAmt-r.cAmt)))]);
  downloadXlsx('O&M Bill '+monthName(bs.ym),['Sr.','Village','Gram panchayat','HSC','Coverage %','Census population','Present population (HSC × 5)','Days water supplied','Counted (coverage ≥ '+C.minCoverage+'%)','Amount of village considering supply days (₹)','HSC with pressure < '+fmt(db.cfg.pl,1)+' m','Events above 48 hours','Deduction for pressure (₹)','Deduction for complaint redressal (₹)','Payable except UFW (₹)'],rows,pre)}
function pBill(v){
  const qs=Array.from(new Set(monthsWithData().map(fyQ))).sort();
  if(!bs.ym)bs.ym=mk(latestDate());if(!bs.qk)bs.qk=qs.filter(q=>qMonths(q).every(m=>db.raw.some(e=>mk(e.date)===m))).pop()||fyQ(bs.ym);
  if(bs.rate==null)bs.rate=db.cfg.unit;if(bs.compPct==null)bs.compPct=compPctOf(null);if(bs.allow==null)bs.allow=db.cfg.allow;if(!bs.mode)bs.mode=db.cfg.mode||'Partial';
  const inp=(id,l,val,ph,cls)=>'<div class="fld'+(cls?' '+cls:'')+'"><label for="'+id+'">'+l+'</label><input type="number" step="any" id="'+id+'" value="'+(val==null?'':val)+'" placeholder="'+(ph||'')+'"></div>';
  v.innerHTML=head('bill')+'<div class="card"><div class="toolbar">'+
    '<div class="fld"><label for="bMode">O&amp;M mode</label><select id="bMode"><option value="Partial">Partial O&amp;M (now)</option><option value="Full">Full O&amp;M (after completion)</option></select></div>'+
    '<div class="fld"><label for="bPer">Billing period</label><select id="bPer"><option value="month">Monthly</option><option value="quarter">Quarterly</option></select></div>'+
    '<div class="fld" id="bMw"><label for="bM">Month</label>'+monthInput('bM',bs.ym)+'</div>'+
    '<div class="fld" id="bQw"><label for="bFy">Financial year · Quarter</label><div style="display:flex;gap:6px"><input type="number" id="bFy" step="1" max="'+fyQ(mk(TODAY)).slice(0,4)+'" value="'+bs.qk.slice(0,4)+'" style="width:100px" aria-label="Financial year (start year)"><select id="bQ" aria-label="Quarter">'+qOpts(bs.qk.slice(0,4),bs.qk)+'</select></div></div>'+
    '<div style="margin-left:auto" class="btnrow"><button class="btn" id="bX" type="button">Download Excel</button><button class="btn" id="bP" type="button">Download PDF</button><button class="btn" id="bF" type="button">Formula</button><button class="btn" id="bV" type="button" hidden></button><button class="btn" id="bL" type="button" hidden>← Back to live data</button></div></div>'+
    '<div class="fgrid g4" id="bIn">'+inp('bAl','UFW allowance (%)',bs.allow,'')+inp('bCr','Complaint deduction per event (% of village amount)',bs.compPct,'')+
    inp('bPr','Pressure deduction (₹)',bs.pressure==null?'':bs.pressure,'','monthOnly')+inp('bPo','Potable water deduction (₹)',bs.potable||'','0','monthOnly')+inp('bPc','Per-capita supply deduction (₹)',bs.percap||'','0','monthOnly')+'</div></div><div id="bRes"></div>'+
    '<div class="modal-bg" id="bFm" hidden><div class="modal" role="dialog" aria-modal="true" aria-labelledby="bFmT" style="max-width:1000px"><div class="toolbar" style="margin-bottom:10px;align-items:center"><h3 id="bFmT" style="margin:0">How the bill is calculated</h3><button class="x" id="bFx" type="button" aria-label="Close" style="margin-left:auto;font-size:22px">×</button></div><div id="bFb"></div></div></div>'+
    '<div class="modal-bg" id="bPm" hidden><div class="modal" role="dialog" aria-modal="true" aria-labelledby="bPmT" style="max-width:720px"><div class="toolbar" style="margin-bottom:10px;align-items:center"><h3 id="bPmT" style="margin:0">Download bill PDF</h3><button class="x" id="bPx" type="button" aria-label="Close" style="margin-left:auto;font-size:22px">×</button></div>'+
    '<div style="display:grid;grid-template-columns:2fr 1fr;gap:10px"><div class="fld"><label for="bPra">RA Bill No.</label><input type="text" id="bPra" placeholder="Bill no. - 1"></div>'+
    '<div class="fld"><label for="bPyr">O&amp;M year</label><input type="text" id="bPyr" placeholder="e.g. 1st"></div></div>'+
    '<label style="display:flex;gap:6px;align-items:center;font-size:13px;font-weight:600;margin-top:14px"><input type="checkbox" id="bPall"> Select all (every month and every page)</label>'+
    '<h4 style="margin:14px 0 6px">Months</h4><div id="bPmh" style="margin:0 0 8px"></div><div><button type="button" class="wom-md-b" id="bPmb" aria-haspopup="true" aria-expanded="false" aria-controls="bPmp"><span id="bPmt"></span>'+ic('chev')+'</button>'+
    '<div class="wom-md-p" id="bPmp" hidden><label class="wom-md-o wom-md-all"><input type="checkbox" id="bPmAll"> Select all months</label><div id="bPms"></div></div></div>'+
    '<h4 style="margin:14px 0 6px">Pages</h4><div id="bPps" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px"></div>'+
    '<div class="actions"><button class="btn pri" id="bPgo" type="button">Make PDF</button></div></div></div>';
  $('#bMode').value=bs.mode;$('#bPer').value=bs.period;
  $('#bMode').onchange=e=>{bs.mode=e.target.value;db.cfg.mode=bs.mode;save();billRes()};
  $('#bPer').onchange=e=>{bs.period=e.target.value;billRes()};
  const FM=$('#bFm'),closeF=()=>{FM.hidden=true;$('#bF').focus()};
  $('#bF').onclick=()=>{FM.hidden=false;$('#bFx').focus()};$('#bX').onclick=billXlsx;bpWire();$('#bFx').onclick=closeF;
  FM.addEventListener('click',e=>{if(e.target===FM)closeF()});FM.addEventListener('keydown',e=>{if(e.key==='Escape')closeF()});
  $('#bM').onchange=e=>{if(!ymOK(e.target.value)){e.target.value=bs.ym;return}bs.ym=e.target.value;billRes()};$('#bQ').onchange=e=>{bs.qk=e.target.value;billRes()};
  $('#bFy').onchange=e=>{const fy=String(e.target.value||'').trim();if(!/^\d{4}$/.test(fy)||fy>fyQ(mk(TODAY)).slice(0,4)){e.target.value=bs.qk.slice(0,4);return}
    let q=fy+'-Q'+bs.qk.slice(6);if(qMonths(q)[0]>mk(TODAY))q=fyQ(mk(TODAY));bs.qk=q;$('#bQ').innerHTML=qOpts(fy,bs.qk);billRes()};
  $('#bIn').addEventListener('input',()=>{const g=id=>$('#'+id).value;bs.allow=has(g('bAl'))?N(g('bAl')):C.ufwAllow;bs.compPct=has(g('bCr'))?N(g('bCr')):compPctOf(null);bs.pressure=has(g('bPr'))?N(g('bPr')):null;bs.potable=N(g('bPo'));bs.percap=N(g('bPc'));billRes()});
  $('#bV').onclick=()=>{bs.verify=true;billRes()};$('#bL').onclick=()=>{bs.verify=false;billRes()};
  bs.verify=false;billRes()}

/* ============ Reports ============ */
// every report takes a period P = {mode, a, z, label}: a / z = first and last date (inclusive);
// p = the periods it offers (the first is the default): day, month, range (From – To), all, year, fy
const inR=(d,P)=>!!d&&d>=P.a&&d<=P.z;
const monthsOf=P=>{const out=[],e=mk(P.z<TODAY?P.z:TODAY);let m=mk(P.a);while(m<=e){out.push(m);m=mk(addDays(m+'-'+pad(daysIn(m)),1))}return out};
// a month-based report over the period: each month's rows one after another, with a Month column when there is more than one month
function byMonth(P,f){const outs=monthsOf(P).map(m=>({m,o:f(m)})),many=outs.length>1,rows=[];
  outs.forEach(x=>x.o.rows.forEach(r=>{const y=many?[monthName(x.m)].concat(r):r.slice();if(r._tot)y._tot=1;rows.push(y)}));
  const h=outs.length?outs[0].o.head:[];return {head:many?['Month'].concat(h):h,rows,pre:outs.length?outs[0].o.pre:null}}
function dailyDay(d){const raw=dayKL(db.raw,d),wtp=dayKL(db.wtp,d),w=db.wtp.find(x=>x.date===d),wd=w&&w.dosing||[],q=db.wq.filter(x=>x.date===d).slice(-1)[0]||{},qr=q.r||{},qc=q.c||{},qv=x=>[x.ph,x.tu,x.cl].map(y=>has(y)?y:'—').join(' · '),kwh=sum(db.power.filter(e=>e.date===d),e=>e.kwh),g=raw&&wtp?guarKwh(raw,wtp):null;
  const vk=VILLAGES.map(x=>villageKL(x.id,d)),fl=db.flow[d]||{};
  const r=[['Intake','Total of '+RAWN()+' (KL)',fmt(raw)]];RAW_METERS.forEach(m=>{const e=db.raw.find(x=>x.date===d&&x.meter===m.id);r.push(['Intake',m.id+' · '+m.kind,e?fmt(e.kl)+' KL · '+e.src:'not entered'])});
  r.push(['WTP','Clear water (KL)',wtp?fmt(wtp):'not entered'],['WTP','Loss (intake − clear), allowed '+C.treatAllow+'%',raw&&wtp?fmt((raw-wtp)/raw*100,1)+' %':'—'],
    ['WTP','Raw water pH · turbidity · chlorine',qv(qr)],['WTP','Clear water pH · turbidity · chlorine',qv(qc)+(has(qc.cl)||has(qc.tu)||has(qc.ph)?' — '+judgeWQ(qc,false).text:'')]);
  CHEMS.forEach(c=>{const x=wd.find(y=>y.chem===c.id);r.push(['Chemical dosing',c.id+' used · dose',x?fmt(x.qty)+' '+c.uom+' · '+(N(w.kl)?fmt(x.qty*1000/w.kl,1)+' ppm':'—'):'not entered'])});
  r.push(['Power','Consumed (kWh)',kwh?fmt(kwh):'not entered'],['Power','Guaranteed · excess (kWh)',g==null?'—':fmt(g)+' · '+(kwh?fmt(Math.max(0,kwh-g)):'—')],
    ['Flow meters','Meters reported',Object.keys(fl).length+' of '+NET.length],['Flow meters','Villages supplied · water',vk.filter(k=>k!=null&&k>0).length+' of '+VILLAGES.length+' · '+fmt(sum(vk.filter(k=>k!=null)))+' KL'],
    ['Complaints','Registered · resolved that day',db.complaints.filter(c=>c.cdate===d).length+' · '+db.complaints.filter(c=>c.res===d).length],['Complaints','Open beyond 48 hours (now)',overdueOpen()]);
  return {head:['Section','Item','Value'],rows:r}}
// the daily items for every day of the period that has any entry, one row per day, with a total
function dailyRows(P){const qv=x=>[x.ph,x.tu,x.cl].map(y=>has(y)?y:'—').join(' · '),inP=d=>inR(d,P),
    ds=Array.from(new Set([].concat(db.raw.map(e=>e.date),db.wtp.map(e=>e.date),db.wq.map(e=>e.date),db.power.map(e=>e.date),Object.keys(db.flow).filter(d=>Object.keys(db.flow[d]||{}).length),db.complaints.map(c=>c.cdate),db.complaints.map(c=>c.res)).filter(inP))).sort();
  const T={raw:0,wtp:0,kwh:0,g:0,ex:0,vkl:0,reg:0,res:0,ch:{}},rows=ds.map(d=>{const raw=dayKL(db.raw,d),wtp=dayKL(db.wtp,d),w=db.wtp.find(x=>x.date===d),wd=w&&w.dosing||[],q=db.wq.filter(x=>x.date===d).slice(-1)[0]||{},
      kwh=sum(db.power.filter(e=>e.date===d),e=>e.kwh),g=raw&&wtp?guarKwh(raw,wtp):null,ex=g!=null&&kwh?Math.max(0,kwh-g):null,vk=VILLAGES.map(x=>villageKL(x.id,d)).filter(k=>k!=null),vkl=sum(vk),
      reg=db.complaints.filter(c=>c.cdate===d).length,res=db.complaints.filter(c=>c.res===d).length;
    T.raw+=raw||0;T.wtp+=wtp||0;T.kwh+=kwh;T.g+=g||0;T.ex+=ex||0;T.vkl+=vkl;T.reg+=reg;T.res+=res;
    return [dmy(d),raw?fmt(raw):'',wtp?fmt(wtp):'',raw&&wtp?fmt((raw-wtp)/raw*100,1)+' %':'',qv(q.r||{}),qv(q.c||{})]
      .concat(CHEMS.map(c=>{const x=wd.find(y=>y.chem===c.id);if(x)T.ch[c.id]=(T.ch[c.id]||0)+N(x.qty);return x?fmt(x.qty):''}))
      .concat([kwh?fmt(kwh):'',g==null?'':fmt(g),ex==null?'':fmt(ex),Object.keys(db.flow[d]||{}).length,vk.filter(k=>k>0).length,vk.length?fmt(vkl):'',reg,res])});
  if(rows.length){const t=[P.mode==='month'?'Month total':'Total',fmt(T.raw),fmt(T.wtp),T.raw&&T.wtp?fmt((T.raw-T.wtp)/T.raw*100,1)+' %':'','','']
    .concat(CHEMS.map(c=>T.ch[c.id]?fmt(T.ch[c.id]):'')).concat([T.kwh?fmt(T.kwh):'',T.g?fmt(T.g):'',fmt(T.ex),'','',fmt(T.vkl),T.reg,T.res]);t._tot=1;rows.push(t)}
  return {head:['Date','Intake (KL)','Clear water (KL)','Loss (intake − clear), allowed '+C.treatAllow+'%','Raw water pH · turbidity · chlorine','Clear water pH · turbidity · chlorine']
    .concat(CHEMS.map(c=>c.id+' used ('+c.uom+')')).concat(['Power consumed (kWh)','Power guaranteed (kWh)','Power excess (kWh)','Flow meters reported (of '+NET.length+')','Villages supplied (of '+VILLAGES.length+')','Water to villages (KL)','Complaints registered','Complaints resolved']),rows}}
function cpiMonth(ym){const vr=villageRows(ym,monthData(ym)),rows=vr.map((r,i)=>[i+1,r.v.name,r.v.gp,fmt(r.v.hsc),fmt(r.v.pop),fmt(r.present),r.days,r.pc+' %',r.elig?'Yes':'No',fmt(r.minKL,1),fmt(r.kl),r.pf,r.ev,fmt(r.amt),fmt(r.pAmt),fmt(r.cAmt),fmt(Math.max(0,r.amt-r.pAmt-r.cAmt))]);
  const t=['','Total','','','','','','','','','','',sum(vr,r=>r.ev),fmt(sum(vr,r=>r.amt)),fmt(sum(vr,r=>r.pAmt)),fmt(sum(vr,r=>r.cAmt)),fmt(sum(vr,r=>Math.max(0,r.amt-r.pAmt-r.cAmt)))];t._tot=1;rows.push(t);
  return {head:['Sr.','Village','Gram panchayat','HSC','Census pop.','Present pop.','Days supplied (meters)','Coverage','Counted (≥'+C.minCoverage+'%)','Need KL/day @70','Water (KL)','HSC with pressure < '+fmt(db.cfg.pl,1)+' m','Events above 48 hours','Village amount (₹)','Deduction for pressure (₹)','Deduction for complaint redressal (₹)','Payable except UFW (₹)'],rows}}
function pressMonth(ym){const rs=pressRows(ym),pl=N(db.cfg.pl),clMin=LIM('tapClMin'),rows=rs.map((r,i)=>[i+1,r.v.name,fmt(r.v.hsc),fmt(r.present),r.days,fmt(r.amt),r.n,{html:r.low?badge(String(r.low),'bad'):'0'},fmt(r.min,1),
    {html:r.lowCl?badge(String(r.lowCl),'warn'):'0'},r.minCl==null?'—':fmt(r.minCl,2),fmt(r.ded)]);
  if(rows.length){const t=['','Total','','','',fmt(sum(rs,r=>r.amt)),sum(rs,r=>r.n),sum(rs,r=>r.low),'',sum(rs,r=>r.lowCl),'',fmt(sum(rs,r=>r.ded))];t._tot=1;rows.push(t)}
  return {head:['Sr.','Village','No. of HSC','Present population (col. 4)','Days supplied','Village amount (col. 8) (₹)','Houses checked','HSC with pressure < '+fmt(pl,1)+' m (col. 9)','Lowest pressure (m)',
    'Houses with chlorine < '+(clMin==null?'limit':fmt(clMin,1)+' ppm'),'Lowest chlorine (ppm)','Deduction for pressure (col. 13) (₹)'],rows}}
/* ---- Monthly Water Consumption Report (the department's sheet): intake raw water or WTP clear water, one row a day.
   A day with no reading stays blank ("Reading not entered"); the total adds only the days entered. ---- */
const plainNum=v=>has(v)?String(+(+v).toFixed(2)):'';
const WSHEET={raw:{t:'Intake monthly water report (raw water)',grp:'Raw Water Bulk Flowmeter Reading (From Intake Well)',col:'Total Water In KL (A)',w:[8,11,13,13,38,17]},
  wtp:{t:'WTP monthly water report (clear water)',grp:'Water Supply in WTP',col:'Total Clear Water (B)',w:[8,11,20,20,24,17]}};
// the heading: the scheme line of the report header in Masters → Project settings (else the project name)
const schemeHead=()=>{const fl=[].concat(...(BOOT.settings_form||[]).map(g=>g.fields||[])).find(x=>x.f==='lab_report_header'),
    ls=String(fl&&fl.value||'').split('\n').map(x=>x.trim()).filter(Boolean);return (ls.find(x=>/water supply/i.test(x))||(BOOT.project||{}).name||'').toUpperCase()};
function waterDays(kind,P){const last=P.z<TODAY?P.z:TODAY,out=[];
  for(let d=P.a;d<=last;d=addDays(d,1)){
    const es=kind==='wtp'?db.wtp.filter(e=>e.date===d&&has(e.start)&&has(e.end)):sortBy(db.raw.filter(e=>e.date===d),'meter');
    if(!es.length)out.push({d,miss:1});
    else es.forEach(e=>out.push(kind==='wtp'?{d,s:e.start,e:e.end,kl:N(e.kl),rm:e.remarks||''}
      :{d,s:e.prev,e:e.curr,kl:N(e.kl),rm:(RAW_METERS.length>1?e.meter+(e.remarks?' · ':''):'')+(e.remarks||'')}))}
  return out}
function waterSheet(kind,P){const W=WSHEET[kind],a=waterDays(kind,P);
  const rows=a.map((x,i)=>[i+1,dmy(x.d),x.miss?'':plainNum(x.s),x.miss?'':plainNum(x.e),x.miss?'':plainNum(x.kl),x.miss?'Reading not entered':x.rm]);
  if(rows.length){const t=['','Total','','',fmt(sum(a.filter(x=>!x.miss),x=>x.kl)),''];t._tot=1;rows.push(t)}
  return {head:['S.No.','Date','Start Reading','End Reading',W.col,'Remarks'],rows}}
// the printable sheet (the browser saves it as a PDF)
function waterSheetPdf(kind,P){const W=WSHEET[kind],a=waterDays(kind,P),e=esc;
  if(!a.some(x=>!x.miss)){toast('No '+(kind==='wtp'?'WTP':'intake')+' reading for '+P.label+'.',1);return}
  const w=popWin();if(!w){toast('The browser blocked the new window — allow pop-ups for this site.',1);return}
  const per=P.mode==='month'?'Month:- '+monthName(P.a.slice(0,7)).replace(' ','-'):'Period:- '+dmy(P.a)+' to '+dmy(P.z<TODAY?P.z:TODAY);
  const tot=sum(a.filter(x=>!x.miss),x=>x.kl);
  const body=a.map((x,i)=>'<tr><td class="c">'+(i+1)+'</td><td class="c d">'+dmy(x.d)+'</td><td class="c">'+(x.miss?'':plainNum(x.s))+'</td><td class="c">'+(x.miss?'':plainNum(x.e))+'</td><td class="c">'+
    (x.miss?'':plainNum(x.kl))+'</td><td class="rm">'+e(x.miss?'Reading not entered':x.rm)+'</td></tr>').join('');
  w.document.open();w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>'+e(W.t+' '+per.replace(/^.*?:- /,''))+'</title><style>'+
    '@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{margin:0;font-family:"Times New Roman",Times,serif;color:#000}'+
    '.bar{padding:8px 0}.bar button{font:inherit;padding:4px 12px}@media print{.bar{display:none}}'+
    'table{width:100%;border-collapse:collapse}td,th{border:1px solid #000;padding:1px 5px}'+
    '.h1{text-align:center;font-weight:bold;font-size:15px}.h2{text-align:center;font-weight:bold;font-size:19px;line-height:1.1}.h3{text-align:center;font-weight:bold;font-size:12px}'+
    'th,.grp{font-size:13px;font-weight:bold;text-align:center}.grp{background:#d9d9d9}td{font-size:17px;height:24px}.c{text-align:center}td.d,td.rm{font-size:11px}'+
    '.tot td{font-weight:bold;font-size:20px}.tot .l{font-family:Calibri,Arial,sans-serif;font-size:17px}'+
    '</style></head><body><div class="bar"><button type="button" onclick="print()">Print / Save as PDF</button></div><table><colgroup>'+W.w.map(x=>'<col style="width:'+x+'%">').join('')+'</colgroup><tbody>'+
    '<tr><td colspan="6" class="h1">'+e(schemeHead())+'</td></tr><tr><td colspan="6" class="h2">Monthly Water Consumption Report</td></tr><tr><td colspan="6" class="h3">'+e(per)+'</td></tr>'+
    '<tr><th rowspan="2">S.No.</th><th rowspan="2">Date</th><td colspan="4" class="grp">'+e(W.grp)+'</td></tr><tr><th>Start Reading</th><th>End Reading</th><th>'+e(W.col)+'</th><th>Remarks</th></tr>'+
    body+'<tr class="tot"><td colspan="4" class="c l">Total</td><td class="c">'+fmt(tot)+'</td><td></td></tr></tbody></table>'+
    '<script>addEventListener("load",function(){setTimeout(function(){print()},300)})<\/script></body></html>');w.document.close()}
const PMR=['month','range'];  // the periods of most reports
const REPORTS={
  daily:{t:'Daily O&M summary',p:['day','month','range'],f:P=>P.mode==='day'?dailyDay(P.a):dailyRows(P)},
  rawabs:{t:'Intake meter abstract',p:PMR,f:P=>{const rows=RAW_METERS.map(m=>{const a=sortBy(db.raw.filter(e=>e.meter===m.id&&inR(e.date,P)),'date');return [m.id,m.kind,a.length?fmt(a[0].prev):'—',a.length?fmt(a[a.length-1].curr):'—',fmt(sum(a,e=>e.kl)),a.filter(e=>e.kl>0).length,Array.from(new Set(a.map(e=>e.src))).join(', ')]});
    const t=['Total','','','',fmt(sum(db.raw.filter(e=>inR(e.date,P)),e=>e.kl)),'',''];t._tot=1;rows.push(t);return {head:['Meter','Type','Start reading','End reading','Quantity (KL)','Days pumped','Reading source'],rows}}},
  intakem:{t:WSHEET.raw.t,p:PMR,f:P=>waterSheet('raw',P),pdf:P=>waterSheetPdf('raw',P)},
  wtpm:{t:WSHEET.wtp.t,p:PMR,f:P=>waterSheet('wtp',P),pdf:P=>waterSheetPdf('wtp',P)},
  o5:{t:'Meter reading sheet (Annexure O5)',p:PMR,f:P=>{const raw=db.raw.filter(e=>inR(e.date,P)),wtp=sortBy(db.wtp.filter(e=>inR(e.date,P)&&N(e.kl)>0),'date'),ds=Array.from(new Set(raw.map(e=>e.date).concat(wtp.map(e=>e.date)))).sort();
    const rows=ds.map(d=>{const rt=dayKL(raw,d),w=wtp.find(x=>x.date===d);return [dmy(d)].concat(RAW_METERS.map(m=>{const e=raw.find(x=>x.date===d&&x.meter===m.id);return e?fmt(e.kl):''})).concat([fmt(rt),w?fmt(w.start):'',w?fmt(w.end):'',w?fmt(w.kl):'',w&&rt?fmt((rt-w.kl)/rt*100,1)+' %':''])});
    if(rows.length){const rk=sum(raw,e=>e.kl),wk=sum(wtp,e=>N(e.kl)),t=[P.mode==='month'?'Month total':'Total'].concat(RAW_METERS.map(m=>fmt(sum(raw.filter(e=>e.meter===m.id),e=>e.kl)))).concat([fmt(rk),wtp.length?fmt(wtp[0].start):'',wtp.length?fmt(wtp[wtp.length-1].end):'',fmt(wk),rk?fmt((rk-wk)/rk*100,1)+' %':'']);t._tot=1;rows.push(t)}
    return {head:['Date'].concat(RAW_METERS.map(m=>m.id+' (KL)')).concat(['Intake total (KL)','Clear-water start','Clear-water end','Clear water (KL)','Loss']),rows}}},
  o2:{t:'UFW sheet (Annexure O2)',p:['all','month','range','year','fy'],f:P=>{const ms=monthsWithData().filter(m=>db.raw.some(e=>mk(e.date)===m)&&m>=mk(P.a)&&m<=mk(P.z));
    const rows=ms.map((m,n)=>{const md=monthData(m),a=intakeSE(m),
      o=core({gross:0,rawKL:md.rawKL,wtpKL:md.wtpKL,ohtKL:md.ohtKL,presentPop:0,days:md.wdays,actualKwh:0,rate:0,slbm:0,allow:db.cfg.allow}),uf=md.rawKL>0&&md.ohtKL>0?o.ufwPct:null;
      return [n+1,monthName(m),fmt(a.s),fmt(a.e),fmt(md.rawKL),fmt(md.wtpStart),fmt(md.wtpEnd),fmt(md.wtpKL),md.ohtKL>0?fmt(md.ohtKL):'—',uf==null?'—':fmt(uf,2)+'%',uf==null?'—':fmt(o.ufwAfter,2)+'%',missingRemark(m)]});
    return {head:['S.No.','Month-Year','Intake well EMF start','Intake well EMF end','Total raw water drawn (KL) (col. 4 − col. 3)','WTP EMF start','WTP EMF end (KL)','Total clear water pumped (KL) (col. 7 − col. 6)',
      'Total water filled in all OHT during the month incl. additional bulk supply (KL)','UFW % ((col. 5 − col. 9) ÷ col. 5 × 100)','UFW deduction after '+db.cfg.allow+'% allowable','Remark'],rows}}},
  o4:{t:'Power consumption statement (Annexure O4)',p:['all','month','range','year','fy'],f:P=>{const ms=monthsWithData().filter(m=>db.raw.some(e=>mk(e.date)===m)&&m>=mk(P.a)&&m<=mk(P.z)),Q=ms.map(m=>({m,p:powerMonth(m)})),f2=x=>fmt(r2(x),2),T=k=>sum(Q,x=>x.p[k]);
    const rows=Q.map((x,n)=>{const p=x.p;return [n+1,monthName(x.m),p.days,f2(p.c4),f2(p.c5),f2(p.c6),f2(p.c7),f2(p.c8),f2(p.c9),f2(p.c10),f2(p.c11),fmt(p.c12),fmt(p.sur),fmt(p.pf),fmt(p.other),f2(p.total)]});
    if(rows.length){const t=['','Total','',f2(T('c4')),f2(T('c5')),f2(T('c6')),f2(T('c7')),f2(T('c8')),f2(T('c9')),f2(T('c10')),f2(T('c11')),fmt(T('c12')),fmt(T('sur')),fmt(T('pf')),fmt(T('other')),f2(T('total'))];t._tot=1;rows.push(t)}
    return {pre:[['Intermediate demand of water (MLD) (X)',fmt(C.demandMLD,2)],['Approved power guarantee (KWH/day) Variable (F)',fmt(C.approvedKwhDay)],['Approved power guarantee (KWH/day) Fixed',fmt(C.fixedKwhDay||0)],
        ['Power consumption per day per MLD (KWH/Day/MLD) Variable (Y = F ÷ X)',fmt(C.kwhPerMLD,2)]],
      head:['S.No.','Month','No. of days WTP is functional','Actual monthly raw water drawn from intake as per EMF reading (ML)','Actual water supplied to all OHTs + additional bulk supply (ML)','Min. of col. 4 and col. 5 (ML)',
        'Monthly KWH for variable components @ present supply (Y × col. 6)','Monthly KWH for fixed components as per submeter reading','Total monthly KWH (col. 7 + col. 8)','Monthly KWH @ actual bill (incl. intake, WTP, IPS)',
        'Excess consumption (KWH) (min. 0 or col. 10 − col. 9)','Deduction @ energy charges (excess KWH × per unit charges as per actual bill)','Deduction of surcharge on outstanding payment (₹)','Deduction of PF surcharge (₹)','Any other deductions (₹)','Total deductions (₹)'],rows}}},
  cpi:{t:'Village-wise sheet (Annexure 1)',p:PMR,f:P=>byMonth(P,cpiMonth)},
  vsup:{t:'Village supply days (from flow meters)',p:PMR,f:P=>{const ds=Object.keys(db.flow).filter(d=>inR(d,P)),vd={},vkl={};
    ds.forEach(d=>{const r=dayChain(d);VILLAGES.forEach(x=>{const k=r.vk[x.key];if(k!=null&&k>0){vd[x.id]=(vd[x.id]||0)+1;vkl[x.id]=(vkl[x.id]||0)+k}})});
    return {head:['Sr.','Village','Zone(s)','HSC','Present pop.','Days supplied','Days without supply','Total water (KL)','LPCD on supply days'],rows:VILLAGES.map(x=>{const days=vd[x.id]||0,kl=vkl[x.id]||0;return [x.sr,x.name,x.zones.join(', '),x.hsc,x.hsc*5,days,ds.length-days,fmt(kl),days&&x.hsc?fmt(kl*1000/(x.hsc*5)/days,0):'—']})}}},
  press:{t:'Pressure & chlorine report (village taps)',p:PMR,f:P=>byMonth(P,pressMonth)},
  comp:{t:'Complaint redressal sheet',p:PMR,f:P=>({head:['Sr.','Name','Phone','Complaint ID','Block','Gram panchayat','Village','Type','Complaint date','Received by contractor','Resolved date','Event above 48 h (G only)','Closing date'],rows:sortBy(db.complaints.filter(c=>inR(c.res,P)),'res').map((c,i)=>{const x=cVil(c);return [i+1,c.name,c.mobile,c.id,x.block,x.gp,x.name,c.type,dmy(c.cdate),dmy(c.recv),dmy(c.res),c.type==='G'?events(c):'—',dmy(c.closed)]})})},
  wq:{t:'WTP water quality (raw & clear)',p:PMR,f:P=>({head:['Date','Time','Raw pH','Raw turbidity (NTU)','Raw chlorine (ppm)','Clear pH','Clear turbidity (NTU)','Clear chlorine (ppm)','Result (clear water)'],rows:db.wq.filter(w=>inR(w.date,P)).map(w=>{const r=w.r||{},c=w.c||{},v=x=>has(x)?x:'';return [dmy(w.date),w.time||'',v(r.ph),v(r.tu),v(r.cl),v(c.ph),v(c.tu),v(c.cl),judgeWQ(c,false).text]})})},
  lab:{t:'WTP lab analysis report',p:['day','month','range'],  // the lab's Analysis Report form (saved lab reports); PDF = the form, one page per day
    f:P=>labLoad().then(()=>API.lab('reports_full',{from_date:P.a,to_date:P.z})).then(o=>{const S=Object.keys(LAB.samples),PL=LAB.plabels;
      if(P.mode!=='day'){const tot=sum(o.params,p=>p.one_value?1:S.length),sk=Object.keys(LAB.sign).slice(1);
        return {head:[LAB.date,LAB.head.ref_no,'Values',LAB.head.chemist,LAB.head.plant_incharge].concat(sk.map(k=>LAB.sign[k])),
          rows:o.docs.map(d=>[dmy(d.date),d.ref_no||'',sum(Object.values(d.results),x=>Object.values(x).filter(y=>String(y||'').trim()).length)+' / '+tot,d.chemist||'',d.plant_incharge||''].concat(sk.map(k=>d[k]||'')))}}
      const L=labLetters(),doc=o.docs[0],rows=[];
      if(doc)labSecs(o.params).forEach(sc=>{rows.push([String(sc.no||''),sc.name||''].concat(Array(S.length+4).fill('')));sc.items.forEach(p=>{const x=doc.results[p.name]||{};
        rows.push([p.code||'',p.name,p.unit||''].concat(p.one_value?[x.single_value||''].concat(Array(S.length-1).fill('')):S.map(s=>x[s]||'')).concat([p.acceptable||'',p.rejection||'',p.remarks||'']))})});
      return {head:[PL.code,PL.parameter_name,PL.unit].concat(S.map((s,i)=>L[i]+' · '+LAB.samples[s])).concat([PL.acceptable,PL.rejection,PL.remarks]),rows,
        pre:doc?[[LAB.head.ref_no,doc.ref_no||'—'],[LAB.head.chemist,doc.chemist||'—'],[LAB.head.plant_incharge,doc.plant_incharge||'—']].concat(Object.keys(LAB.from).map(k=>[LAB.from[k],doc[k]||'—'])):null}}),
    pdf:P=>labPdfOpen(P.a,P.z)},
  chem:{t:'Chemical consumption',p:PMR,f:P=>({head:['Chemical','Days dosed','Used (kg)','Average dose (ppm)','Received / adjusted (kg)','Closing stock (kg)'],rows:CHEMS.map(c=>{const ls=db.wtp.filter(l=>inR(l.date,P)),dd=ls.filter(l=>(l.dosing||[]).some(x=>x.chem===c.id&&x.qty>0)),used=sum(ls,l=>sum((l.dosing||[]).filter(x=>x.chem===c.id),x=>x.qty)),kl=sum(dd,l=>N(l.kl)),rec=sum(db.stock.filter(s=>s.chem===c.id&&inR(s.date,P)),s=>s.type==='Adjustment (−)'?-s.qty:s.qty),led=ledger(c.id).filter(r=>r.date<=P.z);
    return [c.id,dd.length,fmt(used),kl?fmt(used*1000/kl,1):'—',fmt(rec),fmt(led.length?led[led.length-1].close:c.open)]})})},
  ledger:{t:'Chemical stock ledger',p:PMR,f:P=>{const rows=[];CHEMS.forEach(c=>ledger(c.id).filter(r=>inR(r.date,P)).forEach(r=>rows.push({d:r.date,a:[dmy(r.date),c.id,fmt(r.open),r.rec?fmt(r.rec):'',fmt(r.con),fmt(r.close)]})));rows.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);return {head:['Date','Chemical','Opening (kg)','Received / adjusted (kg)','Consumed (kg)','Closing (kg)'],rows:rows.map(x=>x.a)}}}
};
function pReports(v){
  let rid='daily',date=latestDate(),ym=mk(latestDate()),yr=+TODAY.slice(0,4),per=REPORTS.daily.p[0],last,seq=0;
  const PER={day:'Day',month:'Month',range:'Date range (From – To)',all:'All months',year:'Year (Jan–Dec)',fy:'Financial year (Apr–Mar)'};
  v.innerHTML=head('reports')+'<div class="card"><div class="toolbar"><div class="fld"><label for="rSel">Report</label><select id="rSel">'+Object.keys(REPORTS).map(k=>'<option value="'+k+'">'+REPORTS[k].t+'</option>').join('')+'</select></div>'+
    '<div class="fld"><label for="rPer">Period</label><select id="rPer"></select></div>'+
    '<div class="fld" id="rDw"><label for="rD">Date</label><input type="date" id="rD" value="'+date+'" max="'+TODAY+'"></div>'+
    '<div class="fld" id="rMw"><label for="rM">Month</label>'+monthInput('rM',ym)+'</div>'+
    '<div class="fld" id="rFw"><label for="rF">From</label><input type="date" id="rF" max="'+TODAY+'" value="'+TODAY.slice(0,8)+'01"></div>'+
    '<div class="fld" id="rTw"><label for="rT">To</label><input type="date" id="rT" max="'+TODAY+'" value="'+TODAY+'"></div>'+
    '<div class="fld" id="rPYw"><label for="rPY">Year</label><input type="number" id="rPY" step="1" style="width:110px" value="'+yr+'" max="'+TODAY.slice(0,4)+'"></div>'+
    '<div style="margin-left:auto" class="btnrow"><button class="btn" id="rXls" type="button">Download Excel</button><button class="btn" id="rPdf" type="button" hidden>Download PDF</button></div></div><div id="rOut"></div></div>';
  // the chosen period; null = From / To not filled (no data)
  const period=()=>{if(per==='day')return {mode:'day',a:date,z:date,label:dmy(date)};
    if(per==='month')return {mode:'month',a:ym+'-01',z:ym+'-'+pad(daysIn(ym)),label:monthName(ym)};
    if(per==='range'){let f=$('#rF').value,t=$('#rT').value;if(!f||!t)return null;if(f>t)[f,t]=[t,f];return {mode:'range',a:f,z:t,label:dmy(f)+' to '+dmy(t)}}
    if(per==='year')return {mode:'year',a:yr+'-01-01',z:yr+'-12-31',label:String(yr)};
    if(per==='fy')return {mode:'fy',a:yr+'-04-01',z:(yr+1)+'-03-31',label:'FY '+yr+'-'+String(yr+1).slice(2)};
    return {mode:'all',a:'2000-01-01',z:TODAY,label:'all months'}};
  const draw=()=>{const R=REPORTS[rid];if(R.p.indexOf(per)<0)per=R.p[0];
    $('#rPer').innerHTML=R.p.map(k=>'<option value="'+k+'"'+(k===per?' selected':'')+'>'+PER[k]+'</option>').join('');
    $('#rDw').hidden=per!=='day';$('#rMw').hidden=per!=='month';$('#rFw').hidden=$('#rTw').hidden=per!=='range';$('#rPYw').hidden=!(per==='year'||per==='fy');$('#rPdf').hidden=!R.pdf;
    const P=period(),h3='<h3 style="margin-bottom:10px">'+R.t+(P?' <span class="b mute">'+esc(P.label)+'</span>':'')+'</h3>',tok=++seq;
    if(!P){last=null;$('#rOut').innerHTML=h3+'<div class="empty">Pick the From and To dates</div>';return}
    const show=x=>{last=x;$('#rOut').innerHTML=h3+(x.pre?'<div class="kv" style="max-width:720px;margin-bottom:12px">'+x.pre.map(y=>'<div>'+esc(y[0])+'</div><div><b>'+esc(y[1])+'</b></div>').join('')+'</div>':'')+arrTable(x.head,x.rows).replace('<table class="t">','<table class="t wrap rc">')};
    const res=R.f(P);
    if(res&&typeof res.then==='function'){last=null;$('#rOut').innerHTML=h3+'<div class="empty">Loading…</div>';  // reports read from the server (lab reports)
      res.then(x=>{if(tok===seq&&cur()==='reports')show(x)}).catch(()=>{if(tok===seq)$('#rOut').innerHTML=h3+'<div class="hint bad">The report could not be loaded — try again.</div>'})}
    else show(res)};
  $('#rPdf').onclick=()=>{const R=REPORTS[rid],P=period();if(!P){toast('Pick the From and To dates.',1);return}if(R.pdf)R.pdf(P)};
  $('#rSel').onchange=e=>{rid=e.target.value;draw()};
  $('#rPer').onchange=e=>{const old=per;per=e.target.value;if(per==='month'&&old==='day'&&ymOK(mk(date))){ym=mk(date);$('#rM').value=ym}
    if(per==='year'||per==='fy'){yr=per==='fy'?+fyQ(mk(TODAY)).slice(0,4):+TODAY.slice(0,4);$('#rPY').value=yr}draw()};
  $('#rD').onchange=e=>{if(!e.target.value||e.target.value>TODAY){e.target.value=date;return}date=e.target.value;draw()};
  $('#rM').onchange=e=>{if(!ymOK(e.target.value)){e.target.value=ym;return}ym=e.target.value;draw()};
  $('#rF').onchange=draw;$('#rT').onchange=draw;
  $('#rPY').onchange=e=>{const y=parseInt(e.target.value,10);if(!(y>=1000&&y<=+TODAY.slice(0,4))){e.target.value=yr;return}yr=y;draw()};
  $('#rXls').onclick=()=>{if(!last||!last.rows.length){toast('Nothing to download for this selection.',1);return}downloadXlsx(REPORTS[rid].t+' '+(($('#rOut h3 .b')||{}).textContent||''),last.head,last.rows,last.pre)};
  draw()}

/* ============ Pressure check: pressure and residual chlorine at house taps in a village ============ */
// village-wise for a month, as in Annexure 1: houses checked, HSC with pressure below the limit (col. 9), lowest pressure,
// village amount (col. 8) and the deduction for pressure at consumer end (col. 13 = col. 9 ÷ present population × col. 8)
function pressRows(ym){const vr=villageRows(ym,monthData(ym)),chk={};
  db.ctest.filter(t=>mk(t.date)===ym).forEach(t=>(t.rows||[]).forEach((x,i)=>{const v=vByName(x.village||t.village);if(!v||!has(x.p))return;
    const o=chk[v.id]=chk[v.id]||{n:new Set(),min:null,cl:new Set(),minCl:null},h=normName(x.name)||t.date+'|'+i,clMin=LIM('tapClMin');o.n.add(h);o.min=o.min==null?N(x.p):Math.min(o.min,N(x.p));
    if(has(x.cl)){o.minCl=o.minCl==null?N(x.cl):Math.min(o.minCl,N(x.cl));if(clMin!=null&&N(x.cl)<clMin)o.cl.add(h)}}));
  return vr.filter(r=>chk[r.v.id]).map(r=>{const c=chk[r.v.id];return {v:r.v,present:r.present,days:r.days,amt:r.amt,n:c.n.size,low:r.pf,min:c.min,lowCl:c.cl.size,minCl:c.minCl,ded:r.pAmt}})}
function pressDed(ym){return sum(villageRows(ym,monthData(ym)),r=>r.pAmt)}
function pPressure(v){
  const D=ENTRY_DATE,pl=N(db.cfg.pl),clMin=LIM('tapClMin');let vid=VILLAGES[0].id,rows=[];
  const blank=()=>({name:'',mobile:'',p:'',unit:'m',cl:'',photo:''});rows.push(blank());
  // the scheme and "sample collected from" used last (from the saved checks), and every value used so far for the list
  const used=k=>{const a=[];db.ctest.slice().sort((x,y)=>(x.date+(x.time||'')).localeCompare(y.date+(y.time||''))).forEach(t=>(t.rows||[]).forEach(r=>{if(r[k])a.push(r[k])}));return a};
  const lastOf=k=>{const a=used(k);return a.length?a[a.length-1]:''},optsOf=k=>Array.from(new Set(used(k))).map(x=>'<option value="'+esc(x)+'">').join('');
  const pm=r=>has(r.p)?N(r.p)*(r.unit==='kg'?10:1):null; // 1 kg/cm² ≈ 10 m
  const result=r=>{const p=pm(r);if(p==null)return '<span class="help">—</span>';
    return p<pl?badge('Low pressure','bad'):badge('OK','ok')};
  v.innerHTML=head('pressure')+'<div class="card"><div class="toolbar">'+
    '<div class="fld"><label for="prDate">Date</label>'+dateInput('prDate')+'</div>'+
    '<div class="fld"><label for="prVil">Village</label><select id="prVil">'+VILLAGES.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join('')+'</select></div>'+
    '<div class="fld"><label for="prBy">Tested by</label><input id="prBy" value="'+esc(frappe.session.user_fullname||'')+'"></div>'+
    '<div class="fld"><label for="prSch">Name of scheme</label><input id="prSch" list="prSchL" value="'+esc(lastOf('scheme'))+'"><datalist id="prSchL">'+optsOf('scheme')+'</datalist></div>'+
    '<div class="fld"><label for="prFrom">Sample collected from</label><input id="prFrom" list="prFromL" value="'+esc(lastOf('from'))+'"><datalist id="prFromL">'+optsOf('from')+'</datalist></div>'+
    '<div class="fld"><label>Pressure limit</label><div style="padding:8px 0">'+badge(fmt(pl,1)+' m','mute')+'</div></div></div>'+
    '<div id="prTable"></div><div class="btnrow" style="margin-top:12px;align-items:center"><button class="btn" id="prAdd" type="button">+ Add house</button>'+
    '<button class="btn pri" id="prSave" type="button">Save check</button><span class="help" id="prSum" style="margin-left:auto"></span></div></div>'+
    '<div class="card"><div class="toolbar" style="align-items:center;margin-bottom:6px"><h3 style="margin:0">Houses tested</h3><button class="btn sm" id="phX" type="button" style="margin-left:auto">Download Excel</button></div>'+
    rfBar('phF',[{l:'Village',o:VILLAGES.map(x=>({v:x.name,l:x.name}))},{l:'Result',o:[{v:'low',l:'Below '+fmt(pl,1)+' m'}]}])+'<div id="phList"></div></div>';
  const T=$('#prTable');
  const side=()=>{const f=rows.filter(r=>has(r.p)),low=f.filter(r=>pm(r)<pl).length;$('#prSum').textContent=f.length?low+' of '+f.length+' below '+fmt(pl,1)+' m':''};
  const draw=()=>{T.innerHTML='<div class="tw"><table class="t"><thead><tr><th>House / consumer / OHT</th><th>Mobile</th><th class="n">Pressure</th><th>Unit</th><th class="n">Chlorine (ppm)</th><th>Photo</th><th>Result</th><th></th></tr></thead><tbody>'+
    rows.map((r,i)=>'<tr data-i="'+i+'"><td><input data-f="name" value="'+esc(r.name)+'" placeholder="House '+(i+1)+'" style="width:100%;min-width:150px" aria-label="House, consumer or OHT"></td>'+
      '<td><input data-f="mobile" type="tel" inputmode="numeric" value="'+esc(r.mobile||'')+'" style="width:130px" aria-label="Mobile"></td>'+
      '<td class="n"><input type="number" step="any" min="0" data-f="p" value="'+esc(r.p)+'" style="width:96px" aria-label="Pressure"></td>'+
      '<td><select data-f="unit" aria-label="Unit" style="min-width:92px"><option value="m"'+(r.unit==='m'?' selected':'')+'>m</option><option value="kg"'+(r.unit==='kg'?' selected':'')+'>kg/cm²</option></select></td>'+
      '<td class="n"><input type="number" step="any" min="0" data-f="cl" value="'+esc(r.cl)+'" style="width:86px" aria-label="Chlorine"></td>'+
      '<td><button class="btn sm ghost" data-ph="'+i+'" type="button" style="white-space:nowrap">'+(r.photo?'✓ attached':'+ photo')+'</button></td>'+
      '<td data-res="'+i+'">'+result(r)+'</td><td><button class="x" data-del="'+i+'" type="button" aria-label="Remove house">×</button></td></tr>').join('')+'</tbody></table></div>';side()};
  const edit=e=>{const t=e.target,tr=t.closest&&t.closest('tr[data-i]');if(!tr||!t.dataset.f)return;const r=rows[+tr.dataset.i];r[t.dataset.f]=t.value;
    const c=$('[data-res="'+tr.dataset.i+'"]',T);if(c)c.innerHTML=result(r);side()};
  T.addEventListener('input',edit);T.addEventListener('change',edit);
  T.addEventListener('click',e=>{const d=e.target.dataset;if(d.del!=null){rows.splice(+d.del,1);if(!rows.length)rows.push(blank());draw();return}
    if(d.ph==null)return;const r=rows[+d.ph],b=e.target;API.pick().then(f=>{if(!f)return;b.textContent='uploading…';return API.upload(f).then(u=>{r.photo=u;b.textContent='✓ attached'})})
      .catch(()=>{b.textContent=r.photo?'✓ attached':'+ photo';toast('Photo upload failed — try again.',1)})});
  $('#prAdd').onclick=()=>{rows.push(blank());draw();const ins=$$('input[data-f="name"]',T);ins[ins.length-1].focus()};
  $('#prVil').onchange=e=>{vid=e.target.value};
  $('#prSave').onclick=()=>{const f=rows.filter(r=>has(r.p)||has(r.cl));if(!f.length){toast('Enter the pressure or the chlorine (FRC) for at least one house.',1);return}
    const now=new Date(),hms=now.toTimeString().slice(0,8).replace(/:/g,''),dd=D.slice(8,10)+D.slice(5,7)+D.slice(2,4),sch=$('#prSch').value.trim(),from=$('#prFrom').value.trim();
    const vn=FM.villages[VILLAGES.indexOf(vById(vid))].name,rec={date:D,time:now.toTimeString().slice(0,5),by:$('#prBy').value.trim(),village:vn,remarks:'',
      rows:f.map((r,i)=>({village:vn,name:r.name.trim()||'House '+(rows.indexOf(r)+1),mobile:String(r.mobile||'').trim(),scheme:sch,from,sid:'WOM-'+dd+'-'+hms+'-'+pad(i+1),
        p:has(r.p)?Math.round(pm(r)*100)/100:null,cl:has(r.cl)?N(r.cl):null,photo:r.photo||''}))};
    db.ctest.push(rec);save();const low=rec.rows.filter(x=>x.p!=null&&x.p<pl).length;
    toast('Pressure & chlorine check saved — '+rec.rows.length+' house'+(rec.rows.length>1?'s':'')+(low?' · '+low+' below '+fmt(pl,1)+' m':''));rows=[blank()];draw();hl()};
  // every tested house, in the department's beneficiary test sheet columns (S.No. is the app's own); newest first
  const hRows=()=>{const out=[],y=rfv('phF','y');rfRows('phF',db.ctest,t=>t.date,t=>{const x=rfv('phF','x');return !x||normName(t.village)===normName(x)})
      .forEach(t=>(t.rows||[]).forEach(r=>{if(y!=='low'||(has(r.p)&&N(r.p)<pl))out.push({t,r})}));
    return out.sort((a,b)=>(b.t.date+' '+(b.t.time||'')).localeCompare(a.t.date+' '+(a.t.time||'')))};
  const hV=h=>vByName(h.t.village)||{};
  // h = heading, x = the value (Excel), w = how it shows on the page (default: the value)
  const hCols=[{h:'S.No.',n:1,x:(h,i)=>i+1},{h:'Name of Scheme',x:h=>h.r.scheme||''},{h:'Date of Sample Collection',x:h=>dmy(h.t.date)},{h:'Sample Id',x:h=>h.r.sid||'',w:h=>'<span class="mono">'+esc(h.r.sid||'')+'</span>'},
    {h:'Name of Engineer',x:h=>h.t.by||''},{h:'Sample Collected from',x:h=>h.r.from||''},{h:'Block',x:h=>hV(h).block||''},{h:'Gram Panchayat',x:h=>hV(h).gp&&hV(h).gp!=='—'?hV(h).gp:''},
    {h:'Village',x:h=>titleCase(h.t.village),w:h=>'<b>'+esc(titleCase(h.t.village))+'</b>'},{h:'Name of Beneficiary',x:h=>h.r.name||''},{h:'Beneficiary Mobile No.',x:h=>h.r.mobile||''},
    {h:'Pressure (m)',n:1,x:h=>has(h.r.p)?N(h.r.p):'',w:h=>has(h.r.p)?(N(h.r.p)<pl?badge(fmt(N(h.r.p),1),'bad'):fmt(N(h.r.p),1)):'<span class="help">—</span>'},
    {h:'FRC Test Photo from Field',x:h=>h.r.photo||'',w:h=>h.r.photo?'<a href="'+esc(h.r.photo)+'" target="_blank" rel="noopener">View</a>':''},
    {h:'FRC Test Result from Field',n:1,x:h=>has(h.r.cl)?N(h.r.cl):''}];
  const hl=()=>{const a=hRows().map((h,i)=>Object.assign({i,_n:i+1},h));
    const seen={};  // one check is one village visit with many houses, so Delete shows on its first house only
    $('#phList').innerHTML=table(hCols.map(c=>({h:c.h,n:c.n,f:h=>c.w?c.w(h):esc(String(c.x(h,(h._n||1)-1)))})).concat((CAN_DEL||CAN_EDIT)?[{h:'',f:h=>{const nm=h.t&&h.t.name;if(!nm||seen[nm])return '';seen[nm]=1;return actCell('WOM Pressure Check',nm,'vdel','Delete visit')}}]:[]),a,{ord:'phF',empty:rfEmpty('phF')}).replace('<table class="t">','<table class="t fit">');bindDel($('#phList'),'vdel','WOM Pressure Check','pressure','The whole visit goes \u2014 every house tested in that village on that date.<br>The History page will still show who made it.')};
  $('#phX').onclick=()=>{const a=hRows();if(!a.length){toast('Nothing to download for this selection.',1);return}
    downloadXlsx('Houses tested '+dmy(rfv('phF','from'))+' to '+dmy(rfv('phF','to')),hCols.map(c=>c.h),a.map((h,i)=>hCols.map(c=>c.x(h,i))))};
  draw();rfBind('phF',hl);hl()}

/* ============ WTP lab report: the lab's daily Analysis Report form (characteristics from WOM Lab Parameter) ============ */
let LAB=null;
const LAB_CSS='<style>.wom-app .lab td{padding:5px 8px}.wom-app .lab th{white-space:normal;vertical-align:bottom}.wom-app .lab input.lab-v{width:100%;min-width:78px}'+
  '.wom-app .lab td.lab-c{color:var(--muted);font-size:12px}.wom-app .lab tr.lab-sec td{background:var(--brand-soft);color:var(--brand);font-weight:700;letter-spacing:.04em}'+
  '.wom-app .lab td.lab-t{background:var(--soft)}.wom-app .lab-gap{margin-top:16px}</style>';
function labDl(r){if(!r||!r.b64)return;saveXlsx(r.b64,String(r.file||'Lab report').replace(/[\\/:*?"<>|]+/g,' ').trim())}
/* ---- the lab's Analysis Report form as a printable PDF: one A4 page per saved report ---- */
const labLoad=()=>LAB?Promise.resolve(LAB):API.lab('meta').then(m=>{LAB=m;return m});
const labSecs=ps=>{const secs=[];ps.forEach(p=>{const k=p.section_no+'|'+p.section;if(!secs.length||secs[secs.length-1].k!==k)secs.push({k,no:p.section_no,name:p.section,items:[]});secs[secs.length-1].items.push(p)});return secs};
// sample letters as printed on the form ("A. Raw water from" → A), in the order of the samples
const labLetters=()=>{const S=Object.keys(LAB.samples),F=Object.values(LAB.from);return S.map((s,i)=>((F[i]||'').match(/^\s*([A-Z])\s*\./)||[])[1]||LAB.samples[s])};
function labPdfHTML(o){
  const S=Object.keys(LAB.samples),L=labLetters(),PL=LAB.plabels,secs=labSecs(o.params),e=x=>esc(x==null?'':String(x)),
    fill=(v,w)=>'<span class="fv" style="min-width:'+(w||120)+'px">'+(e(v)||'&nbsp;')+'</span>',
    fk=Object.keys(LAB.from),sk=Object.keys(LAB.sign),page=d=>{const res=d.results||{};
    const body=secs.map(sc=>'<tr class="sec"><td>'+e(sc.no)+'</td><td colspan="'+(S.length+5)+'">'+e(sc.name)+'</td></tr>'+sc.items.map(p=>{const x=res[p.name]||{};
      return '<tr><td class="c">'+e(p.code)+'</td><td>'+e(p.name)+'</td><td class="c">'+e(p.unit)+'</td>'+(p.one_value?'<td class="c v" colspan="'+S.length+'">'+e(x.single_value)+'</td>':S.map(s=>'<td class="c v">'+e(x[s])+'</td>').join(''))+
        '<td class="c">'+e(p.acceptable)+'</td><td class="c">'+e(p.rejection)+'</td><td class="c">'+e(p.remarks)+'</td></tr>'}).join('')).join('');
    return '<div class="pg"><div class="hd">'+(o.header||[]).map(x=>'<div>'+e(x)+'</div>').join('')+'<div class="ttl">ANALYSIS REPORT</div></div>'+
      '<table class="kv"><tr><td>'+e(LAB.head.ref_no)+' '+fill(d.ref_no,60)+'</td><td class="r">'+e(LAB.date)+' '+fill(dmy(d.date),110)+'</td></tr>'+
      '<tr><td>'+e(LAB.head.chemist)+' '+fill(d.chemist,200)+'</td><td class="r">'+e(LAB.head.plant_incharge)+' '+fill(d.plant_incharge,180)+'</td></tr></table>'+
      '<div class="ps">1. '+e(LAB.sec.sb_samples)+'-</div>'+fk.map(k=>'<div class="fr">'+e(LAB.from[k])+' '+fill(d[k],300)+'</div>').join('')+
      '<table class="g"><thead><tr><th rowspan="2">'+e(PL.code)+'</th><th rowspan="2">'+e(PL.parameter_name)+'</th><th rowspan="2">'+e(PL.unit)+'</th><th colspan="'+S.length+'">Result Sample Number</th>'+
        '<th colspan="2">Recommendations as per Drinking Water Specification IS</th><th rowspan="2">'+e(PL.remarks)+'</th></tr><tr>'+L.map(x=>'<th class="sm">'+e(x)+'</th>').join('')+
        '<th>'+e(PL.acceptable)+'</th><th>'+e(PL.rejection)+'</th></tr></thead><tbody>'+body+'</tbody></table>'+
      '<div class="note"><b>'+e(LAB.sign[sk[0]])+':-</b> '+e(d[sk[0]])+'</div>'+
      '<table class="sig"><tr>'+sk.slice(1).map((k,i,a)=>'<td class="'+(i===0?'l':i===a.length-1?'r':'c')+'"><div class="sv">'+(e(d[k])||'&nbsp;')+'</div><b>'+e(LAB.sign[k])+'</b></td>').join('')+'</tr></table></div>'};
  const t=o.docs.length===1?dmy(o.docs[0].date):dmy(o.docs[0].date)+' to '+dmy(o.docs[o.docs.length-1].date);
  return '<!doctype html><html><head><meta charset="utf-8"><title>'+e('WTP Lab Report '+t)+'</title><style>'+
    '@page{size:A4 portrait;margin:9mm}*{box-sizing:border-box}body{margin:0;font-family:"Times New Roman",Times,serif;font-size:11px;color:#000}'+
    '.pg{page-break-after:always;break-after:page}.pg:last-child{page-break-after:auto;break-after:auto}'+
    '.hd{text-align:center;font-weight:bold;font-size:13px;line-height:1.35;text-transform:uppercase}.ttl{margin-top:3px;font-size:13px;text-decoration:underline}'+
    '.kv{width:100%;margin:8px 0 2px;border-collapse:collapse}.kv td{padding:3px 0}.kv .r{text-align:right}'+
    '.fv{display:inline-block;border-bottom:1px dotted #000;padding:0 4px;text-align:left;font-weight:bold}.ps{margin:4px 0 2px}.fr{padding:2px 0 2px 10px}'+
    '.g{width:100%;border-collapse:collapse;margin-top:6px}.g th,.g td{border:1px solid #000;padding:2px 4px;font-size:10.5px}.g th{font-weight:bold;text-align:center}.g th.sm{width:46px}'+
    '.g .c{text-align:center}.g .v{font-weight:bold}.g tr.sec td{font-weight:bold;background:#f2f2f2}.note{margin:8px 0 26px;min-height:16px}'+
    '.sig{width:100%;border-collapse:collapse}.sig td{width:33%;vertical-align:bottom;font-size:11px}.sig .c{text-align:center}.sig .r{text-align:right}.sv{min-height:16px;margin-bottom:2px}'+
    '</style></head><body>'+o.docs.map(page).join('')+'<script>addEventListener("load",function(){setTimeout(function(){print()},300)})<\/script></body></html>'}
// open the form PDF of the reports saved from a to z (z empty = that one day) in a new window
function labPdfOpen(a,z){const w=popWin();if(!w){toast('The browser blocked the new window — allow pop-ups for this site.',1);return}
  w.document.write('<p style="font-family:sans-serif">Loading…</p>');
  labLoad().then(()=>API.lab('reports_full',{from_date:a,to_date:z||a})).then(o=>{if(!o||!o.docs.length){w.close();toast('No lab report saved '+(z&&z!==a?'from '+dmy(a)+' to '+dmy(z):'on '+dmy(a))+'.',1);return}
    w.document.open();w.document.write(labPdfHTML(o));w.document.close()}).catch(()=>{w.close()})}
function pLab(v){
  const D=ENTRY_DATE,me=PAGES.find(p=>p.id==='wtpl'),live=()=>cur()==='wtpl'&&ENTRY_DATE===D;
  v.innerHTML='<div class="card"><div class="empty">Loading…</div></div>';
  labLoad().then(()=>API.lab('get_report',{report_date:D})).then(r=>{if(live())draw(r||{})})
    .catch(()=>{if(live())v.innerHTML='<div class="card"><div class="hint bad">The lab report could not be loaded — try again.</div></div>'});
  function draw(r){
    const doc=r.doc,base=doc||r.base||{},res=(doc&&doc.results)||{},S=Object.keys(LAB.samples),PL=LAB.plabels,WQ=r.wq||{},secs=[];let nPre=0;
    LAB.params.forEach(p=>{const k=p.section_no+'|'+p.section;if(!secs.length||secs[secs.length-1].k!==k)secs.push({k,no:p.section_no,name:p.section,items:[]});secs[secs.length-1].items.push(p)});
    const inp=(p,s,val,span)=>'<td'+(span?' colspan="'+span+'"':'')+(s==='treated'?' class="lab-t"':'')+'><input class="lab-v" data-p="'+esc(p.name)+'" data-s="'+s+'" value="'+esc(val||'')+'" aria-label="'+esc(p.name+' · '+(span?LAB.one:LAB.samples[s]))+'"></td>';
    const body=secs.map(sc=>'<tr class="lab-sec"><td>'+esc(sc.no||'')+'</td><td colspan="'+(S.length+5)+'">'+esc(sc.name||'')+'</td></tr>'+
      sc.items.map(p=>{const x=Object.assign({},res[p.name]||{}),wp=WQ[p.name]||{};Object.keys(wp).forEach(s=>{if(!String(x[s]||'').trim()){x[s]=wp[s];nPre++}});return '<tr><td>'+esc(p.code||'')+'</td><td><b>'+esc(p.name)+'</b></td><td class="lab-c">'+esc(p.unit||'')+'</td>'+
        (p.one_value?inp(p,'single_value',x.single_value,S.length):S.map(s=>inp(p,s,x[s])).join(''))+
        '<td class="lab-c">'+esc(p.acceptable||'')+'</td><td class="lab-c">'+esc(p.rejection||'')+'</td><td class="lab-c">'+esc(p.remarks||'')+'</td></tr>'}).join('')).join('');
    v.innerHTML=LAB_CSS+'<div class="card"><div class="toolbar" style="margin-bottom:12px;align-items:center"><h3 style="font-size:16px;margin:0">'+esc(me.t)+'</h3>'+
      (doc?badge('Saved'+(doc.recorded_by?' · '+doc.recorded_by:''),'ok'):badge('Not saved yet','mute'))+'<span style="margin-left:auto;display:flex;gap:8px;align-items:center">'+(doc?'<button class="btn sm" id="lPdf" type="button">Download PDF</button>':'')+dateChip()+'</span></div>'+
      '<div id="lHead"></div><div id="lFrom" class="lab-gap"></div>'+
      '<div class="fgrid lab-gap"><div class="sec">'+esc(LAB.sec.sb_results)+'</div></div><div class="tw lab-gap"><table class="t lab"><thead><tr><th>'+esc(PL.code)+'</th><th>'+esc(PL.parameter_name)+'</th><th>'+esc(PL.unit)+'</th>'+
        S.map(s=>'<th>'+esc(LAB.samples[s])+'</th>').join('')+'<th>'+esc(PL.acceptable)+'</th><th>'+esc(PL.rejection)+'</th><th>'+esc(PL.remarks)+'</th></tr></thead><tbody>'+body+'</tbody></table></div>'+
      '<div id="lSign" class="lab-gap"></div>'+
      '<div class="actions"><button class="btn pri" id="lSave" type="button">Save '+esc(me.t.toLowerCase())+'</button></div></div>'+
      '<div class="card"><h3>Saved lab reports</h3><div class="toolbar rf" id="lF"><div class="fld"><label>From</label><input type="date" data-rf="from" max="'+TODAY+'" value="'+TODAY.slice(0,8)+'01"></div>'+
        '<div class="fld"><label>To</label><input type="date" data-rf="to" max="'+TODAY+'" value="'+TODAY+'"></div><div class="fld"><button class="btn sm" type="button" data-rf="clear">Clear</button></div>'+
        '<div class="fld"><button class="btn pri sm" id="lXl" type="button">Download Excel</button></div><div class="fld"><button class="btn sm" id="lPdfAll" type="button">Download PDF (all days)</button></div></div><div id="lList"></div></div>';
    const txt=(o,keys)=>keys.map(k=>({k,l:o[k],t:'text'}));
    /* pH, turbidity and residual chlorine of this day's own Water Quality entry are put in the EMPTY
       boxes only (lab_v9 sends them as r.wq). Nothing is written until Save is pressed, and typing
       over them is free - what stands in the box is what gets saved. */
    if(nPre){const tb=v.querySelector('.tw.lab-gap');
      if(tb)tb.insertAdjacentHTML('beforebegin','<div class="hint" style="margin-top:12px">'+nPre+' value'+(nPre===1?'':'s')+' filled in from this day\u2019s Water Quality entry \u2014 change them if they are not right. Nothing is saved until you press Save.</div>')}
    const hf=mountForm($('#lHead'),[{sec:LAB.sec.sb_head}].concat(txt(LAB.head,Object.keys(LAB.head))),base);
    const ff=mountForm($('#lFrom'),[{sec:LAB.sec.sb_samples}].concat(txt(LAB.from,Object.keys(LAB.from))),base);
    const sk=Object.keys(LAB.sign);
    const gf=mountForm($('#lSign'),[{sec:LAB.sec.sb_sign},{k:sk[0],l:LAB.sign[sk[0]],t:'textarea',w:'full'}].concat(txt(LAB.sign,sk.slice(1))),base);
    $('#lSave').onclick=()=>{
      const x=Object.assign({date:D},hf.vals(),ff.vals(),gf.vals(),{results:{}});
      $$('.lab-v',v).forEach(e=>{const k=e.dataset.p;(x.results[k]=x.results[k]||{})[e.dataset.s]=e.value.trim()});
      if(!$$('.lab-v',v).some(e=>e.value.trim())){toast('Enter at least one result.',1);return}
      const b=$('#lSave');b.disabled=true;
      API.lab('save_report',{data:JSON.stringify(x)}).then(()=>{toast(me.t+' saved for '+dmy(D));if(live())pLab(v)}).catch(()=>{b.disabled=false})};
    const lRange=()=>{if(rfNoDates('lF'))return null;const f=rfv('lF','from'),t=rfv('lF','to');return f<t?[f,t]:[t,f]};
    function list(){const r=lRange();if(!r){$('#lList').innerHTML=table([],[],{empty:rfEmpty('lF')});return}
      API.lab('list_reports',{from_date:r[0],to_date:r[1]}).then(o=>{if(!live())return;const tot=(o&&o.total)||0;
        $('#lList').innerHTML=table([{h:LAB.date,f:e=>dmy(e.report_date)},{h:LAB.head.ref_no,f:e=>esc(e.ref_no||'')},{h:LAB.head.register_page,f:e=>esc(e.register_page||'')},
          {h:'Values',n:1,f:e=>fmt(e.filled)+' / '+fmt(tot)},{h:LAB.head.chemist,f:e=>esc(e.chemist||'')},{h:LAB.head.plant_incharge,f:e=>esc(e.plant_incharge||'')},
          {h:LAB.sign.sqc,f:e=>esc(e.sqc||'')},{h:'Recorded by',f:e=>esc(e.recorded_by||'')},
          {h:'',f:e=>'<button class="btn sm" type="button" data-pdf="'+esc(e.report_date)+'">PDF</button> '+(e.report_date===D?badge('Open','ok'):(canBackDate()||e.report_date===TODAY)?'<button class="btn sm" type="button" data-open="'+esc(e.report_date)+'">Open</button>':'')+(e.name?' '+eeBtn('WOM Lab Report',e.name):'')+(CAN_DEL&&e.name?' <button class="btn sm bad" type="button" data-ldel="'+esc(e.name)+'">Delete</button>':'')}],
          (o&&o.rows)||[],{page:10,empty:'No lab report saved in this period'});bindDel($('#lList'),'ldel','WOM Lab Report','wtpl')}).catch(()=>{})}
    rfBind('lF',list);
    $('#lList').addEventListener('click',e=>{const p=e.target.closest('[data-pdf]');if(p){labPdfOpen(p.dataset.pdf);return}const b=e.target.closest('[data-open]');if(!b)return;ENTRY_DATE=b.dataset.open;route()});
    if($('#lPdf'))$('#lPdf').onclick=()=>labPdfOpen(D);
    $('#lPdfAll').onclick=()=>{const r=lRange();if(!r){toast('Pick the From and To dates.',1);return}labPdfOpen(r[0],r[1])};
    $('#lXl').onclick=()=>{const r=lRange();if(!r){toast('Pick the From and To dates.',1);return}
      const b=$('#lXl');b.disabled=true;API.lab('download_range',{from_date:r[0],to_date:r[1]}).then(labDl).catch(()=>{}).then(()=>{b.disabled=false})};
    list()}
}

/* ============ Pump running (Intake / WTP): which pumps run at a time, with the KWH, KVAH and flow meter readings ============ */
// pumps, their kW and the most kW running together come from the WOM Pump Station master
let PUMPS=null;
/* the ticked pumps are exactly the ones already running */
const sameAsNow=(run,was)=>!!was.length&&run.length===was.length&&run.every(p=>was.indexOf(p)>=0);
function pPump(v,site){
  const D=ENTRY_DATE,id=cur(),me=PAGES.find(p=>p.id===id),live=()=>cur()===id&&ENTRY_DATE===D;
  v.innerHTML='<div class="card"><div class="empty">Loading…</div></div>';
  (PUMPS?Promise.resolve(PUMPS):API.pump('stations').then(o=>{if(o&&o.ready)PUMPS=o;return o})).then(o=>{if(!live())return;
    const sts=o&&o.ready?o.stations.filter(s=>s.site===site):[];
    if(!sts.length){v.innerHTML='<div class="card"><div class="hint warn">'+(o&&o.ready?'No '+esc(site)+' pump station in the master.':'Pumps are not set up yet.')+'</div></div>';return}
    draw(o,sts)}).catch(()=>{if(live())v.innerHTML='<div class="card"><div class="hint bad">The pumps could not be loaded — try again.</div></div>'});
  function draw(o,sts){
    let st=sts[0];const L=o.labels,NUMS=o.nums||[];  // the readings (KWH, KVAH, PF, Flow meter) come from the doctype
    v.innerHTML='<div class="card"><div class="toolbar" style="margin-bottom:12px;align-items:center"><h3 style="font-size:16px;margin:0">'+esc(me.t)+'</h3><button class="btn sm" id="puHelp" type="button" style="margin-left:auto">Pump details</button><span style="margin-left:10px">'+dateChip()+'</span></div>'+
      (sts.length>1?'<div class="fld" style="max-width:320px;margin-bottom:10px"><label for="puSt">'+esc(L.station)+'</label><select id="puSt">'+sts.map((s,i)=>'<option value="'+i+'">'+esc(s.name)+'</option>').join('')+'</select></div>':'')+
      '<div id="puGap"></div><div id="puForm"></div></div><div class="card"><div class="toolbar" style="align-items:center;margin-bottom:6px"><h3 style="margin:0">Entries</h3><button class="btn sm" id="puRep" type="button" style="margin-left:auto">Report</button></div>'+
      rfBar('puF')+'<div id="puList"></div></div>'+
      '<div class="modal-bg" id="puRm" hidden><div class="modal" role="dialog" aria-modal="true" aria-labelledby="puRt" style="max-width:1100px"><div class="toolbar" style="margin-bottom:10px;align-items:center"><h3 id="puRt" style="margin:0">'+esc(me.t)+' report</h3>'+
      '<button class="x" id="puRc" type="button" aria-label="Close" style="margin-left:auto;font-size:22px">×</button></div><div id="puRb"></div></div></div>'+
      '<div class="modal-bg" id="puGm" hidden><div class="modal" role="dialog" aria-modal="true" aria-labelledby="puGt" style="max-width:620px"><div class="toolbar" style="margin-bottom:10px;align-items:center"><h3 id="puGt" style="margin:0">Days with no entry</h3>'+
      '<button class="x" id="puGc" type="button" aria-label="Close" style="margin-left:auto;font-size:22px">\u00d7</button></div><div id="puGb"></div></div></div>'+
      '<div class="modal-bg" id="puHm" hidden><div class="modal" role="dialog" aria-modal="true" aria-labelledby="puHt" style="max-width:720px"><div class="toolbar" style="margin-bottom:10px;align-items:center"><h3 id="puHt" style="margin:0">Pump details</h3>'+
      '<button class="x" id="puHc" type="button" aria-label="Close" style="margin-left:auto;font-size:22px">×</button></div>'+
      '<div class="toolbar" style="margin-bottom:14px;gap:8px"><button class="btn sm" id="puHhi" type="button">हिंदी</button><button class="btn sm" id="puHen" type="button">English</button></div><div id="puHb"></div></div></div>'+
      '<div class="modal-bg" id="puEm" hidden><div class="modal" role="dialog" aria-modal="true" aria-labelledby="puEt" style="max-width:720px"><div class="toolbar" style="margin-bottom:10px;align-items:center"><h3 id="puEt" style="margin:0">Correct this entry</h3>'+
      '<button class="x" id="puEx" type="button" aria-label="Close" style="margin-left:auto;font-size:22px">\u00d7</button></div>'+
      '<div id="puEhead" class="help" style="margin-bottom:12px"></div><div id="puEb"></div>'+
      '<div class="hint info" style="margin-top:12px">The date, the pump house and which pumps were running are not changed here \u2014 for those, delete the entry and put it in again. Who recorded it stays as it is, and the Entry History page keeps the change.</div>'+
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px"><button class="btn" id="puEc" type="button">Cancel</button><button class="btn pri" id="puEs" type="button">Save changes</button></div></div></div>';
    const kwOf=lab=>(st.pumps.find(p=>p.label===lab)||{}).kw||0,picked=()=>$$('#puPumps input:checked',v).map(x=>x.value),kwNow=()=>sum(picked(),kwOf);
    const nowHM=()=>new Date().toTimeString().slice(0,5);
    // tick the pumps that run from now on: the running entry gets this time as its Stop and the ticked pumps start a new entry
    /* Whole stretches of this log have gone missing without anyone noticing - nothing stood at the
       Intake pump house between 14-07 and 30-11. The screen now says so as soon as it opens, for the
       station on show. Today is left out: it is still being worked (user, 30-12-2026). */
    let gapO=null;
    const nDays=n=>n+' day'+(n===1?'':'s');
    const gapTxt=r=>dmy(r.from)+(r.to!==r.from?' \u2013 '+dmy(r.to):'')+' ('+nDays(r.days)+')';
    const gaps=()=>{const b=$('#puGap');if(!b)return;b.innerHTML='';
      API.pump('missing_days',{station:st.name}).then(o=>{if(!live()||!$('#puGap'))return;gapO=o;
        const rs=(o&&o.ranges)||[];if(!rs.length){$('#puGap').innerHTML='';return}
        const head=rs.slice(0,2).map(gapTxt).join(' \u00b7 '),more=rs.length-2;
        $('#puGap').innerHTML='<div class="hint warn pu-gap"><b>'+nDays(o.days)+' with no entry</b>'+
          '<span class="g">'+esc(head)+(more>0?' \u00b7 +'+more+' more':'')+'</span>'+
          '<button class="btn sm" id="puGall" type="button">See all</button></div>';
        $('#puGall').onclick=()=>{
          $('#puGb').innerHTML='<div class="help" style="margin-bottom:10px">'+esc(st.name)+' \u00b7 first entry '+dmy(o.first)+' \u00b7 checked up to '+dmy(o.last)+' (today is left out)</div>'+
            '<div class="gap-list">'+rs.map(r=>'<div class="gap-row"><b>'+esc(gapTxt(r).replace(/ \(\d+ days?\)$/,''))+'</b><span>'+nDays(r.days)+'</span></div>').join('')+'</div>';
          $('#puGm').hidden=false};
      }).catch(()=>{})};
    $('#puGc').onclick=()=>{$('#puGm').hidden=true};
    $('#puGm').addEventListener('click',e=>{if(e.target.id==='puGm')$('#puGm').hidden=true});
    $('#puGm').addEventListener('keydown',e=>{if(e.key==='Escape')$('#puGm').hidden=true});
    const form=()=>{$('#puForm').innerHTML='<div class="empty">Loading…</div>';
      API.pump('state_at',{station:st.name,date:D,time:D===TODAY?nowHM():''}).then(c=>{if(live())drawForm(c||null)})
        .catch(()=>{if(live())$('#puForm').innerHTML='<div class="hint bad">The pumps could not be loaded — try again.</div>'})};
    const drawForm=c0=>{let cur=c0,was=cur?cur.running:[],tEd=false;
      /* The banner, drawn again whenever the time box moves. `at` is empty while the box still holds
         the clock, and holds the time he typed once he has gone back to an earlier moment. */
      const ban=(c,at)=>{const w=c?c.running:[];
        return c&&w.length?'<div class="hint ok pu-now"><span>'+(at?'At '+esc(at):'Running')+'</span><b>'+esc(w.join(' + '))+'</b><span>· '+fmt(c.running_kw)+' kW · '+(c.stop_time?'ran '+esc(c.entry_time)+'–'+esc(c.stop_time):'since '+(c.entry_date!==D?dmy(c.entry_date)+' ':'')+esc(c.entry_time))+'</span></div>'
          :'<div class="hint pu-now pu-off">'+(at?'No pump was running at '+esc(at):'No pump running')+'</div>'};
      $('#puForm').innerHTML='<div id="puNow">'+ban(cur,'')+'</div>'+
        '<div id="puPumps" class="pu-grid" style="--pu-n:'+(Math.max(st.pumps.length,NUMS.length)+1)+'">'+st.pumps.map(p=>'<label class="pu-tile"><input type="checkbox" value="'+esc(p.label)+'"'+(was.indexOf(p.label)>=0?' checked':'')+'><b>'+esc(p.label)+'</b><span>'+fmt(p.kw)+' kW</span><i></i></label>').join('')+'<div id="puKw" class="pu-kw"></div>'+
        '<div class="fld pu-c1"><label for="puTh">Time</label>'+timeBox('id="puT"',(D===TODAY?nowHM():''),'puTh','Time')+'</div>'+
        NUMS.map(k=>'<div class="fld pu-rd"><label for="pu_'+k+'">'+esc(L[k])+'</label><input type="number" step="any" min="0"'+(k==='pf'?' max="1"':'')+' id="pu_'+k+'"></div>').join('')+'</div>'+
        '<div class="fld pu-rd" style="margin-top:12px"><label for="puR">'+esc(L.remarks)+'</label><input type="text" id="puR"></div>'+
        '<div class="actions"><button class="btn pri" id="puSave" type="button">Save</button></div>';
      const upd=()=>{const k=kwNow(),over=k>st.max_kw,run=picked();
        $$('#puPumps .pu-tile',v).forEach(tl=>{const x=tl.querySelector('input'),on=x.checked,w=was.indexOf(x.value)>=0,dis=!on&&k+kwOf(x.value)>st.max_kw;  // a pump that would pass the kW limit cannot be ticked
          x.disabled=dis;tl.title=dis?'More than '+fmt(st.max_kw)+' kW cannot run together':'';tl.className='pu-tile'+(on?' on':'')+(on!==w?' chg':'')+(dis?' dis':'');tl.querySelector('i').textContent=on?(w?'Running':'Start'):(w?'Stop':'Off')});
        const kb=$('#puKw');kb.className='pu-kw'+(over?' bad':'');kb.innerHTML='<small>'+esc(L.running_kw)+'</small><b>'+fmt(k)+' / '+fmt(st.max_kw)+' kW</b>'+(over?'<small>more than '+fmt(st.max_kw)+' kW cannot run together</small>':'');
        $$('.pu-rd',v).forEach(x=>x.style.display=run.length?'':'none');
        const b=$('#puSave');b.disabled=over;
        /* the pumps untouched: this Save writes a reading on the run going on, it does not switch anything */
        b.textContent=!run.length&&was.length?'Stop all pumps':sameAsNow(run,was)?'Save reading':'Save'};
      $$('#puPumps .pu-tile input',v).forEach(x=>x.onchange=()=>{if(D===TODAY&&!tEd)tbSet($('#puT'),nowHM());upd()});
      /* He forgot the 10:00 reading and types it at 11:15. Until now the tiles went on showing
         P2 + P3 since 11:00, so his Save read as "Stop P2" - and the save was refused anyway. Now
         the moment he puts 10:00 in the box the page asks the server what was running then, and the
         tiles come back to P3 with the button reading "Save reading" (user, 29-12-2026). */
      let tReq=0;
      const reTime=()=>{const t=$('#puT')&&$('#puT').value;if(!t)return;
        const n=++tReq,at=(D===TODAY&&t===nowHM())?'':t;
        API.pump('state_at',{station:st.name,date:D,time:t}).then(c=>{
          if(!live()||n!==tReq||!$('#puNow'))return;  // an older answer must not overwrite a newer one
          cur=c||null;was=cur?cur.running:[];
          $('#puNow').innerHTML=ban(cur,at);
          $$('#puPumps .pu-tile input',v).forEach(x=>{x.disabled=false;x.checked=was.indexOf(x.value)>=0});
          upd()}).catch(()=>{})};
      $('#puT').onchange=()=>{tEd=true;reTime()};upd();
      $('#puSave').onclick=()=>{const run=picked();if(D===TODAY&&!tEd)tbSet($('#puT'),nowHM());const t=$('#puT').value;
        if(!t){toast('Enter the time.',1);return}
        if(kwNow()>st.max_kw){toast('More than '+fmt(st.max_kw)+' kW cannot run together.',1);return}
        if(!was.length&&!run.length){toast('Tick the pumps that are running.',1);return}
        if(cur&&sameAsNow(run,was)){
          /* The pumps are not being touched - this is the hourly flow meter reading. The entry going
             on is stopped at this time, and a new one starts at the same time with the same pumps;
             KWH, KVAH and PF are left blank on purpose and the server carries them over from the
             entry it just closed (user, 25-12-2026). The run itself never breaks. */
          const rd={};NUMS.forEach(k=>{const z=$('#pu_'+k).value.trim();if(z!=='')rd[k]=z});
          if(!Object.keys(rd).length){toast('The pumps have not changed — put in the flow meter reading.',1);return}
          if(NUMS.some(k=>has(rd[k])&&N(rd[k])<0)){toast('Readings cannot be negative.',1);return}
          if(has(rd.pf)&&!(N(rd.pf)>0&&N(rd.pf)<=1)){toast('PF must be more than 0 and at most 1.',1);return}
          if(cur.entry_date===D&&t<=cur.entry_time){toast('The time must be after '+cur.entry_time+'.',1);return}
          const bb=$('#puSave');bb.disabled=true;
          API.pump('save_flow',{data:JSON.stringify(Object.assign({date:D,time:t,station:st.name,remarks:$('#puR').value.trim()},rd))})
            .then(r=>{const c=(r&&r.carried)||[];
              toast((r&&r.inside?'Reading put in at '+t+' \u00b7 inside the '+r.started_at+'\u2013'+r.stop_time+' run \u00b7 '+was.join(' + ')
                :'Reading saved at '+t+' \u00b7 '+was.join(' + ')+' keep running')+(c.length?' \u00b7 '+c.map(k=>L[k]).join(', ')+' carried over':''));
              if(live()){form();list();gaps()}})
            .catch(e=>{bb.disabled=false;toast(mgErr(e)||'The reading was not saved.',1)});
          return}
        if(cur&&cur.entry_date===D&&t<=cur.entry_time){toast('The time must be after '+cur.entry_time+'.',1);return}
        const x={date:D,time:t,station:st.name,running:run,remarks:run.length?$('#puR').value.trim():''};NUMS.forEach(k=>x[k]=run.length?$('#pu_'+k).value.trim():'');
        if(NUMS.some(k=>has(x[k])&&N(x[k])<0)){toast('Readings cannot be negative.',1);return}
        if(has(x.pf)&&!(N(x.pf)>0&&N(x.pf)<=1)){toast('PF must be more than 0 and at most 1.',1);return}
        const b=$('#puSave');b.disabled=true;
        API.pump('switch',{data:JSON.stringify(x)}).then(()=>{toast(run.length?me.t+' saved — '+run.join(' + ')+' from '+t:'All pumps stopped at '+t);if(live()){form();list();gaps()}}).catch(()=>{b.disabled=false})}};
    let puRows=[];  // the rows as the list last drew them, so Edit can open the one clicked
    const list=()=>{if(rfNoDates('puF')){puRows=[];$('#puList').innerHTML=table([],[],{empty:rfEmpty('puF')});return}let f=rfv('puF','from'),t=rfv('puF','to');if(f>t)[f,t]=[t,f];
      API.pump('list_entries',{station:st.name,from_date:f,to_date:t}).then(rows=>{if(!live())return;rows=rows||[];puRows=rows;  // newest first, as the server sends them; the Order box turns them round
        $('#puList').innerHTML=table([{h:L.entry_date,f:e=>dmy(e.entry_date)},{h:L.entry_time,f:e=>esc(e.entry_time)}].concat(o.has_stop?[{h:L.stop_time,f:e=>e.stop_time?esc(e.stop_time):'<span style="color:var(--muted)">—</span>'},{h:L.hours,n:1,f:e=>e.hours==null?'—':fmt(e.hours,2)}]:[])
          .concat(st.pumps.map(p=>({h:p.label+' ('+fmt(p.kw)+' kW)',f:e=>e.running.indexOf(p.label)>=0?badge('Running','ok'):'<span style="color:var(--muted)">—</span>'})))
          .concat([{h:L.running_kw,n:1,f:e=>fmt(e.running_kw)}].concat(NUMS.map(k=>({h:L[k],n:1,f:e=>e[k]==null?'—':fmt(e[k],k==='pf'?3:e[k]%1?2:0)}))).concat([{h:L.remarks,f:e=>esc(e.remarks||'')},{h:L.recorded_by,f:e=>esc(e.recorded_by||'')}]))
          .concat([{h:'',f:e=>'<span class="pu-act" style="display:inline-flex;gap:6px;align-items:center">'+(o.has_stop&&!e.stop_time&&(o.can_manage||e.entry_date>=addDays(TODAY,-1))?'<button class="btn sm" type="button" data-stop="'+esc(e.name)+'">Stop</button>':'')+(o.can_manage?'<button class="btn sm" type="button" data-edit="'+esc(e.name)+'">Edit</button>':'')+(CAN_DEL?'<button class="btn sm bad" type="button" data-del="'+esc(e.name)+'">Delete</button>':'')+'</span>'}]),rows,{page:10,ord:'puF',empty:rfEmpty('puF')||'No entry yet'})}).catch(()=>{})};
    $$('#puF input[data-rf]',v).forEach(x=>x.value=D);rfBind('puF',list);gaps();
    $('#puList').addEventListener('click',e=>{
      const eb=e.target.closest('[data-edit]');if(eb){puEdit(eb.dataset.edit);return}
      const sb=e.target.closest('[data-stop]');if(sb){const box=sb.closest('.pu-act');box.innerHTML=timeBox('class="pu-stop"',new Date().toTimeString().slice(0,5),null,L.stop_time)+'<button class="btn pri sm" type="button" data-stopsave="'+esc(sb.dataset.stop)+'">Save</button>';box.querySelector('.tb-h').focus();return}
      const ss=e.target.closest('[data-stopsave]');if(ss){const tv=ss.parentNode.querySelector('.pu-stop').value;if(!tv){toast('Enter the stop time.',1);return}ss.disabled=true;
        API.pump('set_stop',{name:ss.dataset.stopsave,stop_time:tv}).then(r=>{toast('Stop time saved'+(r&&r.hours!=null?' — '+fmt(r.hours,2)+' h':''));list()}).catch(()=>{ss.disabled=false});return}
      const b=e.target.closest('[data-del]');if(!b)return;const tr=b.closest('tr'),c0=tr&&tr.querySelector('td');
      askDelete(c0?(c0.textContent||'').trim():'').then(ok=>{if(!ok)return;b.disabled=true;
        API.admin('delete_entry',{doctype:'WOM Pump Running',name:b.dataset.del})
          .then(()=>{toast('Entry deleted');list()}).catch(()=>{b.disabled=false})})});
    if($('#puSt'))$('#puSt').onchange=e=>{st=sts[+e.target.value];form();list()};
    // Delete is shown to a System Manager alone (user, 05-12-2026); pump_v9 refuses anyone else on the server too
    // report: energy by TOD slot — the pumps of an entry run until the next entry (or until now); kWh = running kW × hours
    let rv='day',rd=D,rmo=mk(D),rLast=null,rSeq=0;
    // report: each entry's pumps run from its Start to its Stop (a Stop not after the Start = the next day); kWh = Running kW × hours,
    // split at the TOD times and at midnight; pump-wise hours; entries without a Stop time are not counted
    const tm=x=>{const p=String(x).split(':');return (+p[0])*60+(+p[1]||0)},
      slotOf=(tod,m)=>tod.findIndex(s=>{const f=tm(s.from),t=tm(s.to);return f<t?(m>=f&&m<t):f>t?(m>=f||m<t):false}),
      ld=t=>{const x=new Date(t);return x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate())},hm=t=>{const x=new Date(t);return pad(x.getHours())+':'+pad(x.getMinutes())},
      spanOf=e=>{if(!e.stop_time)return null;const s=new Date(e.date+'T'+e.time+':00').getTime();let z=new Date(e.date+'T'+e.stop_time+':00').getTime();if(z<=s)z+=86400000;return {e,s,z,kw:N(e.running_kw),run:e.running||[]}};
    // per day of a..z: pieces (each entry's hours that day, by TOD), TOD hours / kWh, pump hours, hours any pump ran
    // hours that fall in no TOD slot (the TOD master need not cover the whole day) go to one more slot, "Other hours",
    // at index tod.length, so the day's kWh is always every hour the pumps ran
    const zeros=tod=>Array(tod.length+1).fill(0),
      todX=tod=>{let gap=false;for(let m=0;m<1440&&!gap;m++)gap=slotOf(tod,m)<0;return gap?tod.concat([{name:'Other hours',other:1}]):tod},
      todTime=s=>s.other?'rest of the day':s.from+' – '+s.to;
    const splitDays=(spans,tod,a,z)=>{const bounds=Array.from(new Set([0,1440].concat(tod.map(s=>tm(s.from)),tod.map(s=>tm(s.to))))).sort((x,y)=>x-y),out={};
      const day=d=>out[d]=out[d]||{pieces:new Map(),th:zeros(tod),kwh:zeros(tod),p:{},iv:[]};
      spans.forEach(sp=>{let x=sp.s;while(x<sp.z){const d=ld(x),d0=new Date(d+'T00:00:00').getTime(),m=(x-d0)/60000,nb=bounds.find(v=>v>m+1e-9),y=Math.min(sp.z,d0+nb*60000),h=(y-x)/3600000,i=slotOf(tod,m),j=i>=0?i:tod.length;
        if(d>=a&&d<=z){const o=day(d);let pc=o.pieces.get(sp);if(!pc){pc={sp,h:0,th:zeros(tod)};o.pieces.set(sp,pc)}pc.h+=h;
          pc.th[j]+=h;o.th[j]+=h;o.kwh[j]+=sp.kw*h;sp.run.forEach(p=>o.p[p]=(o.p[p]||0)+h);if(sp.kw>0)o.iv.push([x,y])}
        x=y}});
      Object.values(out).forEach(o=>{o.iv.sort((p,q)=>p[0]-q[0]);let u=0,cs=null,ce=null;o.iv.forEach(([s0,e0])=>{if(cs==null||s0>ce){if(cs!=null)u+=ce-cs;cs=s0;ce=e0}else ce=Math.max(ce,e0)});if(cs!=null)u+=ce-cs;o.u=u/3600000});
      return out};
    const pumpPre=(P,hOf,extra)=>P.map(p=>{const h=hOf(p.label);return [p.label+' ('+fmt(p.kw)+' kW)',fmt(h,2)+' h · '+fmt(h*p.kw,2)+' kWh']}).concat(extra);
    // the TOD hours and kWh (from the fixed TOD times) and the pump hours, for the summary and the Excel
    // tod here is todX(tod): the TOD slots, plus "Other hours" when they leave part of the day out
    const todPre=(tod,h,k)=>tod.map((s,i)=>[s.name+' ('+todTime(s)+')',fmt(h[i],2)+' h · '+fmt(k[i],2)+' kWh']);
    const ui=(tod,th,tk,ph,u,n,nl)=>({kwh:sum(tk),hours:u,count:n,countLabel:nl,tod:tod.map((s,i)=>[s.name,todTime(s),fmt(th[i],2),fmt(tk[i],2)]),
      pumps:st.pumps.map(p=>[p.label,fmt(p.kw),fmt(ph(p.label),2),fmt(ph(p.label)*p.kw,2)])});
    const repDay=(ents,tod,d)=>{const P=st.pumps,S=splitDays(ents.map(spanOf).filter(Boolean),tod,d,d)[d],open=ents.filter(e=>e.date===d&&!e.stop_time);
      if(!S&&!open.length)return {head:[],rows:[]};
      const pcs=S?Array.from(S.pieces.values()).sort((p,q)=>p.sp.s-q.sp.s):[],rows=[],d0=new Date(d+'T00:00:00').getTime(),d1=d0+86400000;let n=0;
      pcs.forEach(pc=>{const sp=pc.sp;
        rows.push([++n,sp.s<d0?'00:00 (cont.)':sp.e.time,sp.z>d1?'24:00 (cont.)':hm(sp.z),sp.run.join(' + '),fmt(sp.kw),fmt(pc.h,2),fmt(sp.kw*pc.h,2)])});
      open.forEach(e=>rows.push([++n,e.time,'—',(e.running||[]).join(' + '),fmt(e.running_kw),'—','no stop time']));
      if(S){const t=['Total','','','','',fmt(sum(pcs,pc=>pc.h),2),fmt(sum(S.kwh),2)];t._tot=1;rows.push(t)}
      const tx=todX(tod),th=S?S.th:zeros(tod),tk=S?S.kwh:zeros(tod),ph=l=>S?(S.p[l]||0):0;
      return {head:['S.No.','Start','Stop','Pumps','kW','Hours','kWh'],rows,ui:ui(tx,th,tk,ph,S?S.u:0,pcs.length,'Runs'),
        pre:pumpPre(P,ph,[['Pumps ran (any pump)',fmt(S?S.u:0,2)+' h']]).concat(todPre(tx,th,tk)).concat(open.length?[['Entries without a Stop time (not counted)',String(open.length)]]:[])}};
    const repMonth=(ents,tod,a,z)=>{const P=st.pumps,D=splitDays(ents.map(spanOf).filter(Boolean),tod,a,z),days=Object.keys(D).sort(),open=ents.filter(e=>e.date>=a&&e.date<=z&&!e.stop_time).length,T=k=>sum(days,d=>k(D[d]));
      const rows=days.map((d,i)=>[i+1,dmy(d),fmt(D[d].u,2),fmt(sum(D[d].kwh),2)]);
      if(rows.length){const t=['Total','',fmt(T(o=>o.u),2),fmt(T(o=>sum(o.kwh)),2)];t._tot=1;rows.push(t)}
      const tx=todX(tod),th=tx.map((s,i)=>T(o=>o.th[i])),tk=tx.map((s,i)=>T(o=>o.kwh[i])),ph=l=>T(o=>o.p[l]||0);
      return {head:['S.No.','Date','Hours (any pump)','kWh'],rows,ui:ui(tx,th,tk,ph,T(o=>o.u),days.length,'Days'),
        pre:pumpPre(P,ph,[]).concat(todPre(tx,th,tk)).concat(open?[['Entries without a Stop time (not counted)',String(open)]]:[])}};
    // cards, the two small tables, then the main table
    const repHTML=x=>{if(!x.rows.length)return arrTable(x.head,x.rows);const u=x.ui,small=(t,h,r)=>'<div><div class="sec" style="margin:0 0 6px">'+t+'</div>'+arrTable(h,r,{page:0}).replace('<table class="t">','<table class="t rc">').replace('tw maxh','tw')+'</div>';
      return '<div class="row k3" style="margin-bottom:12px">'+kpi('Total kWh',fmt(u.kwh,2),'kW × hours')+kpi('Pumps ran',fmt(u.hours,2),'hours, any pump',' h')+kpi(u.countLabel,String(u.count),'')+'</div>'+
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;margin-bottom:14px">'+small('By TOD',['TOD','Time','Hours','kWh'],u.tod)+small('By pump',['Pump','kW','Hours','kWh'],u.pumps)+'</div>'+
        arrTable(x.head,x.rows).replace('<table class="t">','<table class="t rc">')};
    const repRun=()=>{$('#puRdw').hidden=rv!=='day';$('#puRmw').hidden=rv!=='month';
      const a=rv==='day'?rd:rmo+'-01',z=rv==='day'?rd:rmo+'-'+pad(daysIn(rmo)),tok=++rSeq;rLast=null;$('#puRo').innerHTML='<div class="empty">Loading…</div>';
      API.pump('report_data',{station:st.name,from_date:addDays(a,-1),to_date:z}).then(o=>{if(tok!==rSeq)return;  // from the day before: a run can go past midnight
        if(!o||!o.tod||!o.tod.length){$('#puRo').innerHTML='<div class="hint warn">TOD slots are not set up yet.</div>';return}
        const ents=o.entries||[];rLast=rv==='day'?repDay(ents,o.tod,a):repMonth(ents,o.tod,a,z);
        rLast.title=me.t+' report '+(rv==='day'?dmy(a):monthName(rmo));
        $('#puRo').innerHTML=repHTML(rLast)})
        .catch(()=>{if(tok===rSeq)$('#puRo').innerHTML='<div class="hint bad">The report could not be loaded — try again.</div>'})};
    const repClose=()=>{$('#puRm').hidden=true;rSeq++;$('#puRep').focus()};
    $('#puRep').onclick=()=>{
      $('#puRb').innerHTML='<div class="toolbar rf" style="margin-bottom:10px"><div class="fld"><label for="puRv">View</label><select id="puRv"><option value="day">Day</option><option value="month">Month (day by day)</option></select></div>'+
        '<div class="fld" id="puRdw"><label for="puRd">Date</label><input type="date" id="puRd" max="'+TODAY+'" value="'+rd+'"></div><div class="fld" id="puRmw"><label for="puRmo">Month</label>'+monthInput('puRmo',rmo)+'</div>'+
        '<div class="fld" style="margin-left:auto"><button class="btn sm" id="puRx" type="button">Download Excel</button></div></div><div id="puRo"></div>';
      $('#puRv').value=rv;$('#puRv').onchange=e=>{rv=e.target.value;repRun()};
      $('#puRd').onchange=e=>{if(!e.target.value||e.target.value>TODAY){e.target.value=rd;return}rd=e.target.value;repRun()};
      $('#puRmo').onchange=e=>{if(!ymOK(e.target.value)){e.target.value=rmo;return}rmo=e.target.value;repRun()};
      $('#puRx').onclick=()=>{if(!rLast||!rLast.rows.length){toast('Nothing to download for this selection.',1);return}downloadXlsx(rLast.title,rLast.head,rLast.rows,rLast.pre)};
      $('#puRm').hidden=false;$('#puRc').focus();repRun()};
    $('#puRc').onclick=repClose;
    // what the colours mean, in Hindi and in English. The tile colour says what the pump is now; the word
    // in its corner says what Save will do to it, which is why red can sit on a pump that is still running.
    const puSw=c=>'<span style="display:inline-block;width:15px;height:15px;border-radius:5px;vertical-align:-3px;margin-right:8px;background:'+(c==='w'?'var(--panel)':c==='g'?'color-mix(in srgb,var(--ok) 85%,#000)':'color-mix(in srgb,var(--bad) 85%,#000)')+';border:1.5px solid '+(c==='w'?'var(--line2)':'transparent')+'"></span>';
    const puRow=(c,n,w,now,aft)=>'<tr style="border-top:1px solid var(--line2)"><td style="padding:9px 8px;white-space:nowrap">'+puSw(c)+n+'</td><td style="padding:9px 8px;white-space:nowrap"><b>'+w+'</b></td><td style="padding:9px 8px">'+now+'</td><td style="padding:9px 8px">'+aft+'</td></tr>';
    const puHead=h=>'<tr style="text-align:left;color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.04em"><th style="padding:0 8px 6px;font-weight:600">'+h[0]+'</th><th style="padding:0 8px 6px;font-weight:600">'+h[1]+'</th><th style="padding:0 8px 6px;font-weight:600">'+h[2]+'</th><th style="padding:0 8px 6px;font-weight:600">'+h[3]+'</th></tr>';
    const puH4='style="margin:18px 0 6px;font-size:14px"',puP='style="margin:0 0 8px;line-height:1.6"',puOL='style="margin:0;padding-left:20px;line-height:1.9"';
    const puHelpEN=()=>'<p '+puP+'>Clicking a pump changes nothing straight away. You only choose what should happen — it happens when you press <b>Save</b>.</p>'+
      '<table style="width:100%;border-collapse:collapse;font-size:13.5px;margin-top:12px">'+puHead(['Colour','Tile says','Right now','After you press Save'])+
      puRow('g','Green','Running','the pump is running','it keeps running')+
      puRow('g','Green','Start','the pump is off','it <b>starts</b>')+
      puRow('r','Red','Stop','the pump is <b>still running</b>','it <b>stops</b>')+
      puRow('w','White','Off','the pump is off','it stays off')+'</table>'+
      '<div class="hint warn" style="margin-top:14px">Red does not mean the pump is already off. It means the pump is <b>still running</b>, and it will stop when you press Save.</div>'+
      '<h4 '+puH4+'>A small example</h4>'+
      '<p '+puP+'>P1 and P3 are running. You want to stop P3 and start P2.</p>'+
      '<ol '+puOL+'><li>Click <b>P3</b> — it turns red and says <b>Stop</b>.</li><li>Click <b>P2</b> — it turns green and says <b>Start</b>.</li><li>Fill in the time, then press <b>Save</b>.</li><li>From that time on, <b>P1 + P2</b> are running.</li></ol>'+
      '<p style="margin:14px 0 0;color:var(--muted);line-height:1.6">A faded pump cannot be ticked — running it as well would cross the kW limit of the station.</p>';
    const puHelpHI=()=>'<p '+puP+'>पंप पर क्लिक करने से तुरंत कुछ नहीं होता। आप सिर्फ यह चुनते हैं कि क्या करना है — होता तब है जब आप <b>Save</b> दबाते हैं।</p>'+
      '<table style="width:100%;border-collapse:collapse;font-size:13.5px;margin-top:12px">'+puHead(['रंग','टाइल पर','अभी','Save दबाने के बाद'])+
      puRow('g','हरा','Running','पंप चल रहा है','चलता रहेगा')+
      puRow('g','हरा','Start','पंप बंद है','<b>चालू हो जाएगा</b>')+
      puRow('r','लाल','Stop','पंप <b>अभी भी चल रहा है</b>','<b>बंद हो जाएगा</b>')+
      puRow('w','सफ़ेद','Off','पंप बंद है','बंद ही रहेगा')+'</table>'+
      '<div class="hint warn" style="margin-top:14px">लाल रंग का मतलब यह नहीं कि पंप बंद हो चुका है। मतलब यह है कि पंप <b>अभी भी चल रहा है</b>, और Save दबाते ही बंद होगा।</div>'+
      '<h4 '+puH4+'>एक छोटा उदाहरण</h4>'+
      '<p '+puP+'>अभी P1 और P3 चल रहे हैं। आपको P3 बंद करना है और P2 चालू करना है।</p>'+
      '<ol '+puOL+'><li><b>P3</b> पर क्लिक करें — वह लाल हो जाएगा और <b>Stop</b> लिखा आएगा।</li><li><b>P2</b> पर क्लिक करें — वह हरा हो जाएगा और <b>Start</b> लिखा आएगा।</li><li>समय भरें, फिर <b>Save</b> दबाएँ।</li><li>उस समय से <b>P1 + P2</b> चलेंगे।</li></ol>'+
      '<p style="margin:14px 0 0;color:var(--muted);line-height:1.6">धुँधला पंप चुना नहीं जा सकता — उसे भी चलाने पर स्टेशन की kW सीमा पार हो जाएगी।</p>';
    let puLang='hi';
    const puHelpDraw=()=>{$('#puHb').innerHTML=puLang==='hi'?puHelpHI():puHelpEN();
      $('#puHhi').className='btn sm'+(puLang==='hi'?' pri':'');$('#puHen').className='btn sm'+(puLang==='en'?' pri':'')};
    $('#puHhi').onclick=()=>{puLang='hi';puHelpDraw()};
    $('#puHen').onclick=()=>{puLang='en';puHelpDraw()};
    /* A manager correcting an entry already saved (user, 29-12-2026: "edit ka bhi de do ki role
       Water Supply OM Manager edit or delete both"). The time, the stop time, the readings and the
       remarks only; the server refuses anyone else and checks every one of them again. */
    let puEf=null,puEn='';
    const puEclose=()=>{$('#puEm').hidden=true;puEn='';puEf=null};
    function puEdit(name){const r=(puRows||[]).find(x=>x.name===name);if(!r)return;puEn=name;
      $('#puEhead').textContent=st.name+' \u00b7 '+dmy(r.entry_date)+' \u00b7 '+((r.running||[]).join(' + ')||'no pump')+' \u00b7 '+fmt(r.running_kw)+' kW \u00b7 '+(r.recorded_by||'');
      const fl=[{k:'entry_time',l:L.entry_time,t:'time',req:1}]
        .concat(o.has_stop?[{k:'stop_time',l:L.stop_time,t:'time',help:'Leave it empty while the pumps are still running.'}]:[])
        .concat(NUMS.map(k=>({k:k,l:L[k],t:'text',ph:'not entered'})))
        .concat([{k:'remarks',l:L.remarks,t:'textarea',w:'full'}]);
      const init={entry_time:r.entry_time||'',stop_time:r.stop_time||'',remarks:r.remarks||''};
      NUMS.forEach(k=>{init[k]=numTxt(r[k])});
      puEf=mountForm($('#puEb'),fl,init);numBind($('#puEb'),NUMS);
      $('#puEm').hidden=false;$('#puEx').focus()}
    $('#puEx').onclick=puEclose;$('#puEc').onclick=puEclose;
    $('#puEm').addEventListener('click',e=>{if(e.target.id==='puEm')puEclose()});
    $('#puEm').addEventListener('keydown',e=>{if(e.key==='Escape')puEclose()});
    $('#puEs').onclick=()=>{if(!puEf||!puEn)return;
      if(!puEf.check()){toast('Put in the time.',1);return}
      const b=$('#puEs');b.disabled=true;
      API.pump('update_entry',{name:puEn,data:JSON.stringify(numOut(puEf.vals(),NUMS))})
        .then(()=>{b.disabled=false;toast('Entry corrected');puEclose();form();list()})
        .catch(()=>{b.disabled=false})};
    $('#puHelp').onclick=()=>{puHelpDraw();$('#puHm').hidden=false;$('#puHc').focus()};
    $('#puHc').onclick=()=>{$('#puHm').hidden=true;$('#puHelp').focus()};
    $('#puRm').addEventListener('click',e=>{if(e.target.id==='puRm')repClose()});
    $('#puRm').addEventListener('keydown',e=>{if(e.key==='Escape')repClose()});
    form();list()}
}

/* ============ pages, nav, router ============ */
/* Deleting an entry is decided by a role, not written into the code: a holder of "WOM Entry Delete",
   and a System Manager, may delete (user, 05-12-2026), and so may a Water Supply O&M manager, the
   same man who may correct an entry (user, 29-12-2026). entry_admin_v2 checks the same three on the
   server, so hiding the button is only the polite half of it. */
const CAN_DEL=(function(){const R=(window.frappe&&frappe.user_roles)||[];
  return ['System Manager','WOM Entry Delete','Water Supply OM Manager'].some(function(r){return R.indexOf(r)>=0})})();
/* Correcting an entry is a manager's to do (user, 29-12-2026). entry_admin_v3 checks the same two on
   the server; hiding the button is only the polite half of it. The DocType travels on the button, so
   one window serves every list, and the record's own name is all it needs besides. */
const CAN_EDIT=(function(){const R=(window.frappe&&frappe.user_roles)||[];
  return ['System Manager','Water Supply OM Manager'].some(function(r){return R.indexOf(r)>=0})})();
const eeBtn=(dt,nm)=>CAN_EDIT&&nm?'<button class="btn sm" type="button" data-ee="'+esc(nm)+'" data-eedt="'+esc(dt)+'">Edit</button>':'';
const delBtn=(attr,nm,label)=>CAN_DEL&&nm?'<button class="btn sm bad" type="button" data-'+attr+'="'+esc(nm)+'">'+esc(label||'Delete')+'</button>':'';
const actCell=(dt,nm,attr,label)=>{const a=eeBtn(dt,nm),b=delBtn(attr,nm,label);
  return a||b?'<span class="rowact">'+a+b+'</span>':''};
/* The window itself. The server says which boxes to show - it reads them off the DocType - so a
   field the office adds later turns up here by itself, and nothing here needs to know the screen. */
function eeOpen(dt,nm){if(!dt||!nm)return;
  API.admin('edit_form',{doctype:dt,name:nm}).then(o=>{if(!o)return;
    const num={Float:1,Currency:1,Percent:1,Int:1},txt={'Small Text':1,Text:1,'Long Text':1};
    const nk=(o.fields||[]).filter(f=>num[f.t]).map(f=>f.k);  // the boxes that hold a figure
    const fl=(o.fields||[]).map(f=>{const has=f.o&&f.o.length;
      let t=f.t==='Time'?'time':f.t==='Date'?'date':f.t==='Datetime'?'datetime-local':
        f.t==='Check'?'select':(f.t==='Select'||f.t==='Link')?(has?'select':'text'):
        num[f.t]?'text':txt[f.t]?'textarea':'text';
      const g={k:f.k,l:f.l,t:t,req:f.req?1:0};
      if(f.help)g.help=f.help;
      if(num[f.t])g.ph='not entered';
      if(f.t==='Check'){g.o=[{v:'0',l:'No'},{v:'1',l:'Yes'}];g.blank=false}
      else if(t==='select')g.o=f.o;
      if(txt[f.t])g.w='full';
      return g});
    const w=document.createElement('div');w.className='modal-bg';
    w.innerHTML='<div class="modal" role="dialog" aria-modal="true" aria-labelledby="eeT" style="max-width:760px">'+
      '<div class="toolbar" style="margin-bottom:4px;align-items:center"><h3 id="eeT" style="margin:0">Correct this '+esc(o.label)+'</h3>'+
      '<button class="x" data-eex="1" type="button" aria-label="Close" style="margin-left:auto;font-size:22px">\u00d7</button></div>'+
      '<div class="help" style="margin-bottom:12px">'+esc(o.name)+'</div><div class="eeB"></div>'+
      ((o.tables||[]).length?'<div class="hint info" style="margin-top:12px">'+esc((o.tables||[]).join(', '))+' \u2014 those rows are not changed here. Use the screen they were typed on.</div>':'')+
      '<div class="hint warn" style="margin-top:10px">Saved exactly as typed \u2014 the app does not work out the figures that follow from these. A reading box left empty means <b>not entered</b>. Who made the entry stays as it is, and the Entry History page keeps the change.</div>'+
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px"><button class="btn" data-eex="1" type="button">Cancel</button><button class="btn pri" data-eesave="1" type="button">Save changes</button></div></div>';
    ROOT.appendChild(w);
    const vi=Object.assign({},o.values||{});nk.forEach(k=>{vi[k]=numTxt(vi[k])});
    const fm=mountForm(w.querySelector('.eeB'),fl,vi);numBind(w.querySelector('.eeB'),nk);
    const key=e=>{if(e.key==='Escape')close()};
    function close(){document.removeEventListener('keydown',key);w.remove()}
    document.addEventListener('keydown',key);
    w.addEventListener('click',e=>{if(e.target===w||(e.target.closest&&e.target.closest('[data-eex]')))close()});
    w.querySelector('[data-eesave]').onclick=()=>{
      if(!fm.check()){toast('Fill the boxes marked with a star.',1);return}
      const b=w.querySelector('[data-eesave]');b.disabled=true;
      API.admin('update_entry',{doctype:dt,name:nm,data:JSON.stringify(numOut(fm.vals(),nk))})
        .then(()=>{toast('Entry corrected');close();try{API.next=[curId]}catch(x){}API.reload&&API.reload()})
        .catch(()=>{b.disabled=false})};
    const first=w.querySelector('.eeB input,.eeB select,.eeB textarea');if(first)first.focus()}).catch(()=>{})}
ROOT.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('[data-ee]');
  if(b)eeOpen(b.dataset.eedt,b.dataset.ee)});
/* Ask in the page's own dialog, not the browser's grey box. Resolves true only when the man says yes;
   Escape, the backdrop and Cancel all mean no (user, 05-12-2026). */
function askBox(o){o=o||{};return new Promise(function(resolve){
  const w=document.createElement('div');w.className='modal-bg';
  w.innerHTML='<div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="akT" style="max-width:430px">'+
    '<h3 id="akT" style="margin:0 0 10px">'+esc(o.title||'Are you sure?')+'</h3>'+
    '<div style="font-size:14px;line-height:1.55;color:var(--muted)">'+(o.body||'')+'</div>'+
    (o.note?'<div class="hint '+(o.level||'warn')+'" style="margin:12px 0 0">'+o.note+'</div>':'')+
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:20px">'+
      '<button class="btn" data-ak="0" type="button">'+esc(o.no||'Cancel')+'</button>'+
      '<button class="btn '+(o.danger?'bad':'pri')+'" data-ak="1" type="button">'+esc(o.yes||'Yes')+'</button>'+
    '</div></div>';
  const key=function(e){if(e.key==='Escape')done(false)};
  function done(v){document.removeEventListener('keydown',key);w.remove();resolve(v)}
  w.addEventListener('click',function(e){const b=e.target.closest&&e.target.closest('[data-ak]');
    if(b){done(b.dataset.ak==='1');return}if(e.target===w)done(false)});
  document.addEventListener('keydown',key);
  (document.querySelector('.wom-app')||document.body).appendChild(w);
  const y=w.querySelector('[data-ak="1"]');if(y)y.focus()})}
/* What a delete asks, wherever it is asked from: the row being removed, and that the trail stays. */
function askDelete(what,note){return askBox({title:'Delete this entry?',
  body:(what?'<b style="color:var(--ink)">'+esc(what)+'</b> \u2014 it ':'It ')+'will be removed for good.',
  note:note||'The History page will still show who made it and who changed it.',
  yes:'Delete',danger:1})}
/* The Delete button on a list. The record goes on the server and the screen is drawn again from the
   server, so the page's own copy of the data can never fall out of step with it. */
function bindDel(el,attr,doctype,back,note){if(!el||el._delBound)return;el._delBound=1;
  el.addEventListener('click',function(e){const b=e.target.closest&&e.target.closest('[data-'+attr+']');if(!b)return;
    const tr=b.closest&&b.closest('tr'),c=tr&&tr.querySelector('td');
    askDelete(c?(c.textContent||'').trim():'',note).then(function(ok){if(!ok)return;
      b.disabled=true;
      API.admin('delete_entry',{doctype:doctype,name:b.dataset[attr]})
        .then(function(){toast('Entry deleted');if(back){API.next=[back];API.reload&&API.reload()}})
        .catch(function(){b.disabled=false})})})}

/* Entry History: who made a record and who changed it afterwards.
   This is Frappe's own trail - the same one a document's Activity panel shows. A record's own owner and
   creation time give the Created line; every later change comes from the Version row Frappe writes, so
   each one names the field with the value before and the value after. Nothing can be passed off as
   someone else's work: the name is the login the system stamped on it, not a typed-in name.
   history_v2 reads every DocType of the app's own module, so one added later appears by itself
   history_v3 leaves out a field whose value before and after mean the same (empty → empty)
   history_v4 does not spell out a table row by row: "Results changed", not the same line fifteen times
   (user, 05-12-2026). */
function pHistory(v){
  const id=cur(),live=()=>cur()===id;let M=null,LAST=null,seq=0,VIEW='tl',SHOW=40;
  const HEAD=['When','Who','Action','Entry','Record','What changed','Source'];
  const when=t=>!t?'':dmy(String(t).slice(0,10))+' '+String(t).slice(11,16);
  const rowOf=r=>[when(r.at),r.who_name||r.who||'',r.action,r.label,r.name,r.what||'',r.source||''];
  const COLS=[{h:'When',f:r=>when(r.at)},{h:'Who',f:r=>'<b>'+esc(r.who_name||r.who||'')+'</b>'},
    {h:'Action',f:r=>badge(r.action,r.action==='Created'?'ok':'info')},
    {h:'Entry',f:r=>esc(r.label)},{h:'Record',f:r=>'<span class="mono">'+esc(r.name)+'</span>'},
    {h:'What changed',f:r=>r.what?esc(r.what):'<span style="color:var(--muted)">—</span>'},
    {h:'Source',f:r=>r.source?badge(r.source,'mute'):''}];

  /* ---- the Activity look. One line an event, the days headed the way the Activity panel heads them. */
  const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const initials=x=>{const w=String(x||'?').trim().split(/[\s.@_-]+/).filter(Boolean).slice(0,2);
    return (w.map(t=>t.charAt(0)).join('')||'?').toUpperCase()};
  /* the same man keeps the same colour, which is what makes a long list readable at a glance */
  const hue=x=>{const t=String(x||'');let h=0;for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))%360;return h};
  const atDate=t=>{const x=String(t||'');return new Date(+x.slice(0,4),(+x.slice(5,7)||1)-1,+x.slice(8,10)||1,+x.slice(11,13)||0,+x.slice(14,16)||0)};
  const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const ago=t=>{const d=(Date.now()-atDate(t).getTime())/1000;if(d<90)return 'just now';
    const m=Math.round(d/60);if(m<60)return m+' min ago';
    const h=Math.round(d/3600);if(h<24)return h+(h===1?' hour ago':' hours ago');
    const dd=Math.round(d/86400);if(dd<31)return dd+(dd===1?' day ago':' days ago');
    const mo=Math.round(dd/30);return mo<12?mo+(mo===1?' month ago':' months ago'):Math.round(dd/365)+' yr ago'};
  const dayHead=k=>{const t=new Date();return k===ymd(t)?'Today':k===ymd(new Date(Date.now()-864e5))?'Yesterday':DAYS[atDate(k+' 00:00').getDay()]+', '+dmy(k)};
  /* the style goes in once and stays; it belongs to this page alone */
  function css(){if(document.getElementById('womHistCss'))return;const st=document.createElement('style');st.id='womHistCss';
    st.textContent='.tl{padding-left:2px}'+
      '.tl-day{font-size:11.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:var(--muted);margin:20px 0 10px}'+
      '.tl>.tl-day:first-child{margin-top:2px}'+
      '.tl-ev{display:flex;gap:12px;position:relative;padding-bottom:16px}'+
      '.tl-ev:before{content:"";position:absolute;left:15px;top:36px;bottom:2px;width:2px;background:var(--line);border-radius:2px}'+
      '.tl-ev:last-child:before{display:none}'+
      '.tl-av{flex:none;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;'+
        'font-size:11px;font-weight:700;color:#fff;letter-spacing:.3px;position:relative;z-index:1}'+
      '.tl-b{flex:1;min-width:0}'+
      '.tl-h{display:flex;flex-wrap:wrap;align-items:baseline;gap:5px;font-size:13.5px;line-height:1.55;color:var(--ink2);padding-top:5px}'+
      '.tl-h b{color:var(--ink);font-weight:650}'+
      '.tl-k{font-weight:600;color:var(--ink)}'+
      '.tl-id{font-family:var(--mono);font-size:11.5px;color:var(--muted)}'+
      '.tl-t{margin-left:auto;font-size:11.5px;color:var(--muted);white-space:nowrap;padding-left:10px}'+
      '.tl-w{margin-top:7px;background:var(--soft);border:1px solid var(--line);border-radius:8px;padding:7px 10px;'+
        'font-size:12.5px;line-height:1.6;color:var(--ink2);word-break:break-word}'+
      '.tl-src{display:inline-block;margin-top:7px;font-size:11px;color:var(--muted)}';
    document.head.appendChild(st)}
  const evHTML=r=>{const who=r.who_name||r.who||'',made=r.action==='Created';
    return '<div class="tl-ev"><span class="tl-av" style="background:hsl('+hue(who)+',48%,42%)">'+esc(initials(who))+'</span>'+
      '<div class="tl-b"><div class="tl-h"><b>'+esc(who)+'</b> '+(made?'made':'changed')+
      ' <span class="tl-k">'+esc(r.label)+'</span> <span class="tl-id">'+esc(r.name)+'</span>'+
      '<span class="tl-t" title="'+esc(when(r.at))+'">'+esc(ago(r.at))+'</span></div>'+
      (r.what?'<div class="tl-w">'+esc(r.what)+'</div>':'')+
      (r.source?'<span class="tl-src">'+esc(r.source)+'</span>':'')+'</div></div>'};
  function timeline(rows){const n=Math.min(SHOW,rows.length);let out='<div class="tl">',day='';
    for(let i=0;i<n;i++){const r=rows[i],k=String(r.at||'').slice(0,10);
      if(k!==day){day=k;out+='<div class="tl-day">'+esc(dayHead(k))+'</div>'}
      out+=evHTML(r)}
    out+='</div>';
    if(rows.length>n)out+='<div style="text-align:center;padding-top:4px"><button class="btn sm" id="hMore" type="button">Show 40 more · '+(rows.length-n)+' left</button></div>';
    return out}

  v.innerHTML='<div class="card"><div class="empty">Loading…</div></div>';
  API.hist('meta').then(m=>{if(!live())return;M=m;draw()})
    .catch(()=>{if(live())v.innerHTML='<div class="card"><div class="hint bad">The entry history could not be loaded — try again.</div></div>'});
  function draw(){css();
    v.innerHTML='<div class="card"><div class="toolbar" style="margin-bottom:12px;align-items:center"><h3 style="font-size:16px;margin:0">Entry history</h3>'+
      '<span id="hV" style="margin-left:auto;display:inline-flex;gap:6px"><button class="btn sm pri" data-v="tl" type="button">Activity</button>'+
      '<button class="btn sm" data-v="tb" type="button">Table</button></span>'+
      '<button class="btn sm" id="hOrd" type="button">Newest first</button>'+
      '<button class="btn sm" id="hX" type="button">Download Excel</button></div>'+
      '<div class="hint info" style="margin-bottom:10px">The times below are when the work was done in the system — when a record was made or changed — not the day the entry is about.</div>'+
      rfBar('hF',[{l:'Entry',o:(M.kinds||[]).map(k=>({v:k.k,l:k.label}))},{l:'Who',o:(M.people||[]).map(p=>({v:p.id,l:p.name}))}])+
      '<div id="hOut"></div></div>';
    rfBind('hF',run);
    RUNS.hF=paint;  // the heading only turns the rows round - no need to ask the server again
    $$('#hV [data-v]').forEach(b=>b.onclick=()=>{VIEW=b.dataset.v;SHOW=40;paint()});
    $('#hOrd').onclick=()=>ordFlip('hF');
    $('#hX').onclick=()=>{if(!LAST||!LAST.rows.length){toast('Nothing to download for this selection.',1);return}
      downloadXlsx('Entry history '+rfv('hF','from')+' to '+rfv('hF','to'),HEAD,LAST.rows.map(rowOf))};
    run()}
  /* the switch and "show more" only redraw the list; the days already fetched are not asked for again */
  function paint(){const b=$('#hBody');if(!b||!LAST)return;const rows=rfDesc('hF')?(LAST.rows||[]):(LAST.rows||[]).slice().reverse(),none='Nothing was made or changed in these days';
    const ob=$('#hOrd');if(ob){ob.textContent=rfDesc()?'Newest first':'Oldest first';ob.hidden=VIEW==='tb'}
    b.innerHTML=VIEW==='tb'?table(COLS,LAST.rows||[],{page:25,ord:'hF',empty:none}):(rows.length?timeline(rows):'<div class="empty">'+none+'</div>');
    const mb=$('#hMore');if(mb)mb.onclick=()=>{SHOW+=40;paint()};
    $$('#hV [data-v]').forEach(x=>x.classList.toggle('pri',x.dataset.v===VIEW))}
  function run(){const out=$('#hOut');if(!out)return;LAST=null;SHOW=40;
    if(rfNoDates('hF')){out.innerHTML='<div class="empty">'+rfEmpty('hF')+'</div>';return}
    let f=rfv('hF','from'),t=rfv('hF','to');if(f>t)[f,t]=[t,f];
    const tok=++seq;out.innerHTML='<div class="empty">Loading…</div>';
    API.hist('events',{from_date:f,to_date:t,kind:rfv('hF','x')||'',user:rfv('hF','y')||''}).then(o=>{if(tok!==seq||!live())return;LAST=o;
      const rows=o.rows||[],made=rows.filter(r=>r.action==='Created').length,chg=rows.length-made,
        people=new Set(rows.map(r=>r.who_name||r.who)).size;
      out.innerHTML='<div class="row k4" style="margin-bottom:12px">'+kpi('Events',String(rows.length),dmy(f)+' – '+dmy(t))+
        kpi('Created',String(made),'new records')+kpi('Changed',String(chg),'later edits')+kpi('People',String(people),'did them')+'</div>'+
        ((o.capped||[]).length?'<div class="hint warn">Only the newest '+o.per_dt+' of '+o.capped.join(', ')+' are shown — pick a shorter date range to see the rest.</div>':'')+
        '<div id="hBody"></div>';
      paint()})
      .catch(()=>{if(tok===seq&&live())out.innerHTML='<div class="hint bad">The entry history could not be loaded — try again.</div>'})}
}

const PAGES=[
  {id:'dash',t:'Dashboard',g:'Overview',i:'grid',f:pDash,dt:'—',freq:'',src:''},
  {id:'intake',t:'Intake Water',sub:'Intake Details',g:'Site daily entry',i:'drop',f:pIntake,dt:'Intake Water Meter Reading',freq:'Daily · intake operator',src:'Photo of the meter (or type the number), recorded by and remarks — for each of the 4 intake meters. Date and time are saved automatically.'},
  {id:'intakepump',psite:'Intake',t:'Pump Running',sub:'Intake Details',g:'Site daily entry',i:'drop',f:v=>pPump(v,'Intake'),dt:'WOM Pump Running',freq:'',src:''},
  {id:'wtpq',t:'Water Quality',sub:'WTP',g:'Site daily entry',i:'filter',f:v=>pWtp(v,'wq'),dt:'WTP Water Quality',freq:'Daily · lab in-charge',src:'Raw and clear water side by side: pH, turbidity and chlorine. The raw water flow is fetched from Intake Water; the clear water meter reading is typed here and gives today’s clear water and the loss against intake.'},
  {id:'wtpc',t:'Chemical Dosing',sub:'WTP',g:'Site daily entry',i:'box',f:v=>pWtp(v,'chem'),dt:'WTP Chemical Dosing',freq:'Daily · lab in-charge',src:'Chemicals used today with the live WTP store stock. + Add chemical opens a popup to pick any chemical (or create one) and add stock received.'},
  {id:'wtpl',t:'Lab Report',sub:'WTP',g:'Site daily entry',i:'filter',f:pLab,dt:'WOM Lab Report',freq:'',src:''},
  {id:'wtppump',psite:'WTP',t:'WTP Pump Running',sub:'WTP',g:'Site daily entry',i:'filter',f:v=>pPump(v,'WTP'),dt:'WOM Pump Running',freq:'',src:''},
  {id:'flow',t:'Flow Meters',g:'Site daily entry',i:'gauge',f:pFlow,dt:'Flow Meter Reading',freq:'Daily 12:00 · '+NET.length+' meters',src:'Zone by zone, as in the FM Mapping sheet: bulk water meters (No.), OHT meters and village meters with their location. Reading × MF (×10 for the 250 mm meter).'},
  {id:'pressure',t:'Pressure & Chlorine',g:'Site daily entry',i:'press',f:pPressure,dt:'Pressure & Chlorine',freq:'',src:''},
  {id:'complaint',t:'Complaints',g:'Office entry',i:'chat',f:pComplaint,dt:'Water Supply Complaint',freq:'Per complaint',src:'CM Helpline sheet import or manual entry. G-type complaints open more than 48 hours are highlighted and deducted.'},
  {id:'power',t:'Power Consumption',g:'Office entry',i:'zap',f:pPower,dt:'Power Meter Reading',freq:'Daily / from the bill',src:'Annexure O4 — guaranteed vs actual kWh and the excess-energy deduction.'},
  {id:'dist',t:'Water Distribution Report',g:'Billing & reports',i:'pin',f:pDist,dt:'Flow Meter Reading',freq:'Any day, month or date range',src:'From the daily Flow Meters readings: water (KL) for every village each day through the zone flow chain (supplied = meter KL − meters after it), added up over the period; LPCD = KL × 1000 ÷ (HSC × 5) ÷ days supplied. Pick one village to see it day by day.'},
  {id:'bill',t:'O&M Bill',g:'Billing & reports',i:'card',f:pBill,dt:'O&M Bill (monthly / quarterly)',freq:'Monthly · Quarterly',src:'Partial or Full O&M mode, built from Annexures O2, O4, O5, 1 and the complaint sheet.'},
  {id:'reports',t:'Reports',g:'Billing & reports',i:'bars',f:pReports,dt:'O&M Reports (query reports)',freq:'Daily · Monthly',src:'Built from the saved entries: village-wise water, supply days and losses come from the meter readings.'},
  {id:'hist',t:'Entry History',g:'Audit',i:'bars',f:pHistory,dt:'—',freq:'Any date range',src:'Every record made and every change to it afterwards — who, when, and for a change the field with the value before and after. It is the system’s own trail, so nothing can be passed off as someone else’s work. The “WOM Entry History” role decides who sees this page.'},
  {id:'masters',t:'Masters',g:'Setup',i:'layers',f:pMasters,dt:'O&M Project / Zone / Village / Flow Chain / Meter / Chemical',freq:'One-time',src:''},
  {id:'stock',t:'Chemical Stock',g:'Setup',i:'box',f:pStock,dt:'WTP Chemical Stock Entry + Ledger',freq:'On receipt',src:'WTP store room, managed by the lab in-charge. Receipts add stock; WTP dosing deducts it automatically. New chemicals added in the dosing tab appear here.'},
];
// the O&M bill is for managers only (user, 02-12-2026): a Water Supply OM User does not see the page (nor its PDF / Excel)
if(!BOOT.can_manage){const bi=PAGES.findIndex(p=>p.id==='bill');if(bi>=0)PAGES.splice(bi,1)}
/* Entry History is for a System Manager or a holder of the WOM Entry History role - nobody else gets the
   page, whatever else he may do here (user, 05-12-2026). The server refuses it as well. */
const CAN_HIST=(function(){const R=(window.frappe&&frappe.user_roles)||[];
  return ['System Manager','WOM Entry History'].some(function(r){return R.indexOf(r)>=0})})();
if(!CAN_HIST){const hi=PAGES.findIndex(p=>p.id==='hist');if(hi>=0)PAGES.splice(hi,1)}
/* The intake pumps and the WTP pumps each have their own role (user, 12-12-2026). The role name is made
   from the site in the pump station master - "WOM Intake Pump Operator", "WOM WTP Pump Operator" - so a
   pump house added to the master tomorrow brings its own role with it. A man holding one of them is shown
   that pump house alone; a man holding none is shown both, exactly as before. A manager or a Water Supply
   OM User is never held back. pump_v11 refuses the other pump house on the server too. */
(function(){const R=(window.frappe&&frappe.user_roles)||[];
  if(['System Manager','Water Supply OM Manager','Water Supply OM User'].some(r=>R.indexOf(r)>=0))return;
  const role=s=>'WOM '+s+' Pump Operator',mine=PAGES.filter(p=>p.psite&&R.indexOf(role(p.psite))>=0).map(p=>p.psite);
  if(!mine.length)return;  // he was given no pump house of his own: both stay, as they always did
  for(let i=PAGES.length-1;i>=0;i--){const p=PAGES[i];if(p.psite&&mine.indexOf(p.psite)<0)PAGES.splice(i,1)}})();
/* An operator (a user whose only Water Supply O&M role is one of the WOM … Operator roles) works on his own
   entries: the Dashboard plus the pages whose DocType his role may create. Everything else - the other site
   entries, Billing & reports and Setup - is taken out of the menu, so he is not shown a form he cannot save
   (user, 02-12-2026). A manager or a Water Supply OM User keeps the whole menu. */
(function(){const R=(window.frappe&&frappe.user_roles)||[];
  if(['System Manager','Water Supply OM Manager','Water Supply OM User'].some(r=>R.indexOf(r)>=0))return;
  const CAN=(window.frappe&&frappe.boot&&frappe.boot.user&&frappe.boot.user.can_create)||[],
    DT={intake:'WOM Intake Reading',intakepump:'WOM Pump Running',wtpq:'WOM Water Quality Test',
      wtpc:'WOM WTP Entry',wtpl:'WOM Lab Report',wtppump:'WOM Pump Running',flow:'WOM Flow Reading',
      pressure:'WOM Pressure Check',complaint:'WOM Complaint',power:'WOM Power Reading',
      stock:'WOM Chemical Stock Entry'};
  for(let i=PAGES.length-1;i>=0;i--){const p=PAGES[i];
    if(p.id==='dash'){if(!dashAny())PAGES.splice(i,1);continue}  // nothing on it for him
    if(p.id==='hist')continue;  // already decided by the role above
    if(CAN.indexOf(DT[p.id])<0)PAGES.splice(i,1)}})();
/* ---- searchable dropdowns ----
   A <select> with many options (villages, meters, chemicals) opens a small filter panel instead of
   the native list, so an entry can be found by typing any part of its name. Short lists stay native. */
const SS_MIN=8;
let ssBox=null,ssSel=null,ssOpts=[],ssIdx=-1,ssTap=0;
const ssBig=el=>!!el&&el.tagName==='SELECT'&&!el.disabled&&!el.multiple&&el.options.length>=SS_MIN;
function ssClose(){if(ssBox)ssBox.remove();ssBox=null;ssSel=null;ssOpts=[];ssIdx=-1}
function ssPlace(){if(!ssBox||!ssSel)return;const r=ssSel.getBoundingClientRect(),w=Math.max(r.width,220),h=ssBox.offsetHeight;
  let left=Math.min(r.left,window.innerWidth-w-8);if(left<8)left=8;
  let top=r.bottom+4;if(top+h>window.innerHeight-8)top=Math.max(8,r.top-h-4);
  ssBox.style.left=left+'px';ssBox.style.top=top+'px';ssBox.style.width=w+'px'}
function ssMark(label,q){const i=q?label.toLowerCase().indexOf(q):-1;
  return i<0?esc(label):esc(label.slice(0,i))+'<b>'+esc(label.slice(i,i+q.length))+'</b>'+esc(label.slice(i+q.length))}
function ssPaint(){const q=ssBox.querySelector('.wom-ss-q').value.trim().toLowerCase();
  ssOpts=Array.from(ssSel.options).map((o,i)=>({i:i,label:o.text,on:o.selected,dis:o.disabled}))
    .filter(o=>!o.dis&&(!q||o.label.toLowerCase().indexOf(q)>=0));
  if(ssIdx<0||!ssOpts[ssIdx])ssIdx=Math.max(0,ssOpts.findIndex(o=>o.on));
  ssBox.querySelector('.wom-ss-list').innerHTML=ssOpts.length
    ?ssOpts.map((o,k)=>'<div class="wom-ss-o'+(o.on?' cur':'')+(k===ssIdx?' on':'')+'" role="option" data-k="'+k+'">'+ssMark(o.label,q)+'</div>').join('')
    :'<div class="wom-ss-none">Nothing matches</div>';
  const el=ssBox.querySelector('.wom-ss-o.on');if(el&&el.scrollIntoView)el.scrollIntoView({block:'nearest'})}
function ssPick(k){const o=ssOpts[k],sel=ssSel;if(!o||!sel)return;ssClose();
  if(sel.selectedIndex!==o.i){sel.selectedIndex=o.i;sel.dispatchEvent(new Event('input',{bubbles:true}));sel.dispatchEvent(new Event('change',{bubbles:true}))}
  sel.focus()}
function ssOpen(sel,first){if(ssSel===sel){ssClose();return}ssClose();ssSel=sel;
  ssBox=document.createElement('div');ssBox.className='wom-ss';
  ssBox.innerHTML='<input class="wom-ss-q" type="text" placeholder="Search…" autocomplete="off" aria-label="Search '+esc(sel.getAttribute('aria-label')||'list')+'"><div class="wom-ss-list" role="listbox"></div>';
  ROOT.appendChild(ssBox);const q=ssBox.querySelector('.wom-ss-q');if(first)q.value=first;
  ssPaint();ssPlace();q.focus();
  q.addEventListener('input',()=>{ssIdx=-1;ssPaint();ssPlace()});
  q.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();const s=ssSel;ssClose();if(s)s.focus()}
    else if(e.key==='ArrowDown'){e.preventDefault();ssIdx=Math.min(ssOpts.length-1,ssIdx+1);ssPaint()}
    else if(e.key==='ArrowUp'){e.preventDefault();ssIdx=Math.max(0,ssIdx-1);ssPaint()}
    else if(e.key==='Enter'){e.preventDefault();ssPick(ssIdx)}});
  ssBox.querySelector('.wom-ss-list').addEventListener('mousedown',e=>{const d=e.target.closest('.wom-ss-o');if(!d)return;e.preventDefault();ssPick(Number(d.dataset.k))})}
ROOT.addEventListener('mousedown',e=>{const s=e.target.closest&&e.target.closest('select');
  if(ssBox&&!e.target.closest('.wom-ss')&&s!==ssSel)ssClose();
  if(ssBig(s)){e.preventDefault();ssTap=Date.now();ssOpen(s)}},true);
ROOT.addEventListener('click',e=>{const s=e.target.closest&&e.target.closest('select');
  if(ssBig(s)){e.preventDefault();if(!ssBox&&Date.now()-ssTap>400)ssOpen(s)}},true);
ROOT.addEventListener('keydown',e=>{if(ssBox||!ssBig(e.target))return;
  const ch=e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey;
  if(ch||e.key==='Enter'||e.key===' '||e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();ssOpen(e.target,ch?e.key:'')}});
ROOT.addEventListener('scroll',()=>{if(ssBox)ssPlace()},true);
window.addEventListener('resize',()=>{if(ssBox)ssClose()});
let curId=(API.next||[])[0]||'dash';
const cur=()=>curId;
function go(id){curId=id;route()}
ROOT.addEventListener('change',e=>{if(!e.target.classList||!e.target.classList.contains('wom-entry-date'))return;const d=e.target.value,mn=backMin();if(!d||d>TODAY||!canBackDate()||(mn&&d<mn)){e.target.value=ENTRY_DATE;if(d&&mn&&d<mn)toast('Entry is allowed only back to '+dmy(mn)+'.',1);return}ENTRY_DATE=d;route()});
ROOT.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[href^="#"]');if(!a)return;const id=a.getAttribute('href').slice(1);if(PAGES.some(p=>p.id===id)){e.preventDefault();go(id)}});
function renderNav(id){let g='',s='';$('#nav').innerHTML=PAGES.map(p=>{let h='';if(p.g!==g){g=p.g;s='';h+='<div class="grp">'+p.g+'</div>'}
  if(p.sub&&p.sub!==s)h+='<button type="button" class="par'+(PAGES.some(x=>x.sub===p.sub&&x.id===id)?' on':'')+(NAV_OPEN[p.sub]?' open':'')+'" data-sub="'+esc(p.sub)+'" aria-expanded="'+!!NAV_OPEN[p.sub]+'">'+ic(p.i)+'<span>'+p.sub+'</span>'+ic('chev')+'</button>';s=p.sub||'';const c=p.id==='complaint'?overdueOpen():0;
  return h+'<a href="#'+p.id+'" class="'+(p.id===id?'on':'')+(p.sub?' sub'+(NAV_OPEN[p.sub]?'':' shut'):'')+'">'+(p.sub?'<i class="dot"></i>':ic(p.i))+'<span>'+p.t+'</span>'+(c?'<span class="cnt" title="Open beyond 48 hours">'+c+'</span>':'')+'</a>'}).join('')}
// a group with sub pages (WTP) is a dropdown: its name opens / closes it, and it opens by itself when one of its pages is shown
const NAV_OPEN={};
$('#nav').addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.par[data-sub]');if(!b)return;NAV_OPEN[b.dataset.sub]=!NAV_OPEN[b.dataset.sub];renderNav(cur())});
function route(){ssClose();const p=PAGES.find(x=>x.id===cur())||PAGES[0];if(p.sub)NAV_OPEN[p.sub]=true;$('#crumb').textContent=p.g+(p.sub?' · '+p.sub:'');$('#title').textContent=p.t;renderNav(p.id);
  $('#side').classList.remove('open');$('#scrim').classList.remove('show');try{p.f($('#view'))}catch(e){$('#view').innerHTML='<div class="card"><div class="hint bad">This page failed to render: '+esc(e.message)+'</div></div>';console.error(e)}ROOT.scrollTo(0,0)}
$('#logo').innerHTML=ic('drop');$('#womUser').textContent=frappe.session.user_fullname||'';$('#womProj').textContent=[(BOOT.project||{}).name,(BOOT.project||{}).piu].filter(Boolean).join(' · ');
$('#burger').onclick=()=>{$('#side').classList.add('open');$('#scrim').classList.add('show')};
$('#scrim').onclick=()=>{$('#side').classList.remove('open');$('#scrim').classList.remove('show')};
route();
}


const API = {
	call(method, args) {
		return new Promise((resolve, reject) =>
			frappe.call({ method: API_BASE + method, args: args || {}, type: "POST", callback: (r) => resolve(r && r.message), error: reject })
		);
	},
	xlsx(args) {
		return new Promise((resolve, reject) =>
			frappe.call({ method: "water_supply_om.export_v2.make_xlsx_file", args, type: "POST", callback: (r) => resolve(r && r.message), error: reject })
		);
	},
	admin(method, args) {
		return new Promise((resolve, reject) =>
			frappe.call({ method: "water_supply_om.entry_admin_v3." + method, args: args || {}, type: "POST", callback: (r) => resolve(r && r.message), error: reject })
		);
	},
	hist(method, args) {
		return new Promise((resolve, reject) =>
			frappe.call({ method: "water_supply_om.history_v4." + method, args: args || {}, type: "POST", callback: (r) => resolve(r && r.message), error: reject })
		);
	},
	lab(method, args) {
		return new Promise((resolve, reject) =>
			frappe.call({ method: "water_supply_om.lab_v9." + method, args: args || {}, type: "POST", callback: (r) => resolve(r && r.message), error: reject })
		);
	},
	imp(method, args) {
		return new Promise((resolve, reject) =>
			frappe.call({ method: "water_supply_om.complaint_import_v3." + method, args: args || {}, type: "POST", callback: (r) => resolve(r && r.message), error: reject })
		);
	},
	mast(method, args) {
		return new Promise((resolve, reject) =>
			frappe.call({ method: "water_supply_om.masters_v2." + method, args: args || {}, type: "POST", callback: (r) => resolve(r && r.message), error: reject })
		);
	},
	pump(method, args) {
		return new Promise((resolve, reject) =>
			frappe.call({ method: "water_supply_om.pump_v17." + method, args: args || {}, type: "POST", callback: (r) => resolve(r && r.message), error: reject })
		);
	},
	readMeter(args) {
		return new Promise((resolve, reject) =>
			frappe.call({ method: "water_supply_om.ai_read.read_meter", args, type: "POST", callback: (r) => resolve(r && r.message), error: reject })
		);
	},
	upload(file) {
		const fd = new FormData();
		fd.append("file", file, file.name || "meter-photo.jpg");
		fd.append("is_private", "1");
		fd.append("folder", "Home/Attachments");
		return fetch("/api/method/upload_file", { method: "POST", body: fd, credentials: "same-origin", headers: { "X-Frappe-CSRF-Token": frappe.csrf_token } })
			.then((r) => r.json())
			.then((j) => {
				if (!j.message || !j.message.file_url) throw new Error("upload failed");
				return j.message.file_url;
			});
	},
	pick(accept) {
		// accept defaults to a photo, and only a photo asks for the camera
		const want = accept || "image/*";
		return new Promise((resolve) => {
			const i = document.createElement("input");
			i.type = "file";
			i.accept = want;
			if (want.indexOf("image/") === 0) i.setAttribute("capture", "environment");
			i.onchange = () => resolve(i.files[0] || null);
			i.click();
		});
	},
	reload: null,
};

// The screen is a layer directly under <body>, so the desk's own containers can never shift or clip it.
let shell = null;

function start(host) {
	host.innerHTML = '<div class="wom-app"><div class="wom-state">Loading…</div></div>';
	API.call("bootstrap")
		.then((boot) => {
			if (shell) shell.remove();
			shell = document.createElement("div");
			shell.className = "wom-app wom-shell";
			shell.innerHTML = WOM_HTML;
			host.innerHTML = "";
			document.body.appendChild(shell);
			setChrome(document.body.classList.contains("wom-active"));
			womApp(shell, boot, API);
		})
		.catch(() => {
			host.innerHTML = '<div class="wom-app"><div class="wom-state">Water Supply O&amp;M could not be loaded.</div></div>';
		});
}

const setChrome = (on) => {
	document.body.classList.toggle("wom-active", on);
	if (shell) shell.hidden = !on;
};

frappe.pages["water_supply_om"].on_page_load = function (wrapper) {
	if (!document.getElementById("wom-style")) {
		const st = document.createElement("style");
		st.id = "wom-style";
		st.textContent = WOM_CSS;
		document.head.appendChild(st);
	}
	if (!document.getElementById("wom-font")) { // Geist + JetBrains Mono, as in the Water Tanker app (used only inside .wom-app)
		const link = document.createElement("link");
		link.id = "wom-font";
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Geist:wght@300;400;450;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap";
		document.head.appendChild(link);
	}
	const page = frappe.ui.make_app_page({ parent: wrapper, title: "Water Supply O&M", single_column: true });
	const host = document.createElement("div");
	page.main[0].appendChild(host);
	API.reload = () => start(host);
	$(wrapper).on("show", () => setChrome(true));
	$(wrapper).on("hide", () => setChrome(false));
	frappe.router.on("change", () => {
		if ((frappe.get_route() || [])[0] !== "water_supply_om") setChrome(false);
	});
	setChrome(true);
	start(host);
};

frappe.pages["water_supply_om"].on_page_show = function () {
	setChrome(true);
};
})();
