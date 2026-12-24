/**
 * Agenda sacramental · Barrio Heidelberg 2
 * Aplicación web de Google Apps Script. Los datos se guardan en esta misma hoja,
 * en las pestañas "app_agendas", "app_personas" y "app_config" (una fila por documento).
 * Las pestañas de AppSheet no se tocan.
 * No edites esas pestañas a mano: usa la aplicación.
 * Quién puede entrar se decide en la pestaña "app_acceso" (un correo por fila); esa sí se edita a mano.
 *
 * La línea siguiente limita el permiso del script a esta hoja:
 * @OnlyCurrentDoc
 */

// ID de cliente de Google (Google Cloud → Clientes). Necesario para la app instalable.
var CLIENT_ID = '245234515168-cok9e46l8gjvi7p8rhju5mo4qfluln9m.apps.googleusercontent.com';

var TABS = ['agendas', 'personas', 'config'];
var PREFIJO = 'app_'; // pestañas app_agendas, app_personas, app_config
var HEAD = ['id', 'datos', 'actualizado', 'usuario'];

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Agenda sacramental HD2')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/** Crea las pestañas si faltan. Ejecútalo una vez desde el editor para dar permisos. */
function preparar() {
  var ss = SpreadsheetApp.getActive();
  TABS.forEach(function (t) {
    var sh = ss.getSheetByName(PREFIJO + t);
    if (!sh) sh = ss.insertSheet(PREFIJO + t);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
    sh.getRange('A:B').setNumberFormat('@'); // ids como texto (si no, 2026-12-27 se vuelve fecha)
  });
  return 'Listo';
}

function hoja_(t) {
  var sh = SpreadsheetApp.getActive().getSheetByName(PREFIJO + t);
  if (!sh) { preparar(); sh = SpreadsheetApp.getActive().getSheetByName(PREFIJO + t); }
  return sh;
}

function id_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  return String(v);
}

function leerTodo_() {
  var docs = {};
  TABS.forEach(function (t) {
    var sh = hoja_(t), n = sh.getLastRow();
    if (n < 2) return;
    sh.getRange(2, 1, n - 1, 2).getValues().forEach(function (r) {
      if (!r[0]) return;
      try { docs[t + '/' + id_(r[0])] = JSON.parse(r[1]); } catch (e) {}
    });
  });
  return docs;
}

function usuario_() {
  try { return Session.getActiveUser().getEmail() || ''; } catch (e) { return ''; }
}

/* ---------- Acceso: solo los correos de la pestaña "app_acceso" ----------
   No hace falta (ni conviene) compartir la hoja con quien usa la aplicación.
   Si la pestaña aún no existe, entran los editores de la hoja, como antes. */
var ACCESO = PREFIJO + 'acceso';
function conAcceso_() {
  var c = CacheService.getScriptCache(), v = c.get('acceso');
  if (v) return JSON.parse(v);
  var sh = SpreadsheetApp.getActive().getSheetByName(ACCESO), l;
  if (!sh) l = editores_();
  else {
    var n = sh.getLastRow();
    l = n < 2 ? [] : sh.getRange(2, 1, n - 1, 1).getValues()
      .map(function (r) { return String(r[0]).trim().toLowerCase(); }).filter(String);
  }
  c.put('acceso', JSON.stringify(l), 60); // un cambio en la lista tarda como mucho un minuto
  return l;
}
function editores_() {
  var ss = SpreadsheetApp.getActive();
  var l = ss.getEditors().map(function (u) { return u.getEmail().toLowerCase(); });
  var d = ss.getOwner(); // null en unidades compartidas
  if (d) l.push(d.getEmail().toLowerCase());
  return l.filter(function (x, i) { return x && l.indexOf(x) === i; });
}
/** Crea la pestaña de acceso con quienes hoy son editores, para que nadie se quede fuera. */
function prepararAcceso_() {
  var ss = SpreadsheetApp.getActive();
  if (ss.getSheetByName(ACCESO)) return;
  var filas = [['correo', 'nombre (opcional)']].concat(editores_().map(function (e) { return [e, '']; }));
  var sh = ss.insertSheet(ACCESO);
  sh.getRange('A:B').setNumberFormat('@');
  sh.getRange(1, 1, filas.length, 2).setValues(filas);
  sh.getRange(1, 1, 1, 2).setFontWeight('bold');
  sh.setFrozenRows(1);
}
function permitido_(email) {
  return !!email && conAcceso_().indexOf(String(email).trim().toLowerCase()) >= 0;
}
function exigirHtml_() {
  if (!permitido_(usuario_())) throw new Error('Sin permiso: pide que añadan tu correo a la lista de acceso.');
}

/** Llamadas desde la página de Apps Script (google.script.run). */
function cargar(rev) { exigirHtml_(); return cargarSiCambia_(rev); }
function sincronizar(ops) { exigirHtml_(); return sincronizar_(ops, usuario_()); }

/* ---------- API para la app instalable (fetch desde otra web) ---------- */
function doPost(e) {
  var r;
  try {
    var b = JSON.parse(e.postData.contents);
    var email = verificarToken_(b.token);
    if (!email) r = { error: 'sesion' };
    else if (!permitido_(email)) r = { error: 'permiso', email: email };
    else if (b.accion === 'sincronizar') r = sincronizar_(b.ops || [], email);
    else r = cargarSiCambia_(b.rev);
    if (email) r.usuario = email;
  } catch (err) {
    r = { error: 'servidor', detalle: String(err) };
  }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function verificarToken_(token) {
  if (!token) return null;
  var c = CacheService.getScriptCache(), k = 'tk' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token));
  var v = c.get(k);
  if (v) return v;
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return null;
  var t = JSON.parse(res.getContentText());
  if (t.aud !== CLIENT_ID || String(t.email_verified) !== 'true' || Number(t.exp) * 1000 < Date.now()) return null;
  var seg = Math.min(3600, Math.floor(Number(t.exp) - Date.now() / 1000));
  if (seg > 30) c.put(k, t.email, seg);
  return t.email;
}

/* ---------- Versión de los datos: evita leer la hoja si nada cambió ---------- */
function rev_() { return PropertiesService.getScriptProperties().getProperty('rev') || '0'; }
function subirRev_() { var r = String(Date.now()); PropertiesService.getScriptProperties().setProperty('rev', r); return r; }
function cargarSiCambia_(rev) {
  var actual = rev_();
  if (rev && rev === actual && actual !== '0') return { sinCambios: true, rev: actual };
  return cargar_();
}

/** Devuelve todos los datos. La primera vez, si la app está vacía, trae los de AppSheet. */
function cargar_() {
  var docs = leerTodo_(), msg = '';
  var vacia = !Object.keys(docs).some(function (k) { return k.indexOf('agendas/') === 0; });
  if (vacia && SpreadsheetApp.getActive().getSheetByName('Agendas')) {
    msg = importar_();
    docs = leerTodo_();
  }
  var r = rev_(); if (r === '0') r = subirRev_();
  return { docs: docs, hora: new Date().toISOString(), msg: msg, rev: r };
}

/** Menú en la hoja para volver a importar a mano. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Agenda app')
    .addItem('Traer novedades de AppSheet', 'menuImportar_')
    .addToUi();
}
function menuImportar_() {
  SpreadsheetApp.getActive().toast(importarDeAppSheet(), 'Agenda app', 8);
}

/**
 * Aplica los cambios pendientes de un dispositivo y devuelve todos los datos.
 * ops: [{op:'set'|'update'|'delete', path:'agendas/2026-12-27', data:{...}}]
 * "update" solo cambia los campos enviados, así dos personas pueden editar
 * partes distintas de la misma agenda sin pisarse.
 */
function sincronizar_(ops, quien) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var porTab = {};
    (ops || []).forEach(function (o) {
      var p = String(o.path || '').split('/');
      if (p.length !== 2 || TABS.indexOf(p[0]) < 0 || !p[1]) return;
      (porTab[p[0]] = porTab[p[0]] || []).push({ op: o.op, id: p[1], data: o.data });
    });
    var ahora = new Date();
    Object.keys(porTab).forEach(function (t) {
      var sh = hoja_(t), n = sh.getLastRow();
      var filas = n > 1 ? sh.getRange(2, 1, n - 1, 2).getValues() : [];
      var idx = {};
      filas.forEach(function (r, i) { if (r[0]) idx[id_(r[0])] = i; });
      var borrar = [];
      porTab[t].forEach(function (o) {
        var i = idx[o.id];
        var actual = null;
        if (i !== undefined && filas[i][1]) { try { actual = JSON.parse(filas[i][1]); } catch (e) {} }
        var nuevo;
        if (o.op === 'delete') {
          if (i !== undefined) borrar.push(i + 2);
          delete idx[o.id];
          return;
        } else if (o.op === 'update') {
          if (!actual) return; // ya no existe (alguien la borró)
          nuevo = actual;
          for (var k in o.data) nuevo[k] = o.data[k];
        } else {
          nuevo = o.data || {};
        }
        var fila = [o.id, JSON.stringify(nuevo), ahora, quien];
        if (i !== undefined) {
          sh.getRange(i + 2, 1, 1, 4).setValues([fila]);
          filas[i] = fila;
        } else {
          sh.appendRow(fila);
          filas.push(fila);
          idx[o.id] = filas.length - 1;
        }
      });
      borrar.sort(function (a, b) { return b - a; }).forEach(function (r) { sh.deleteRow(r); });
    });
    SpreadsheetApp.flush();
    if (Object.keys(porTab).length) subirRev_();
  } finally {
    lock.releaseLock();
  }
  return cargar_();
}

/** Ejecuta esta función desde el editor después de pegar código nuevo: pide los permisos y crea la lista de acceso. */
function autorizar() {
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
  UrlFetchApp.fetch('https://www.google.com', { muteHttpExceptions: true });
  preparar();
  prepararAcceso_();
}
