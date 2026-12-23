/**
 * Copia los datos de las pestañas de AppSheet (Agendas, Personas, Himnos,
 * Discursos, Relevos_Sostenimientos, Anuncios) a las pestañas de la aplicación.
 * Solo AÑADE lo que la aplicación aún no tiene: no pisa lo que ya se editó en ella.
 * Las pestañas de AppSheet solo se leen, nunca se cambian.
 * Ejecútalo desde el editor (menú ▶ Ejecutar) o con el botón de la app.
 */
function importarDeAppSheet() {
  exigirHtml_();
  return importar_();
}

function importar_() {
  var ss = SpreadsheetApp.getActive();
  var tz = ss.getSpreadsheetTimeZone();

  function filas(nombre) {
    var sh = ss.getSheetByName(nombre);
    if (!sh || sh.getLastRow() < 2) return [];
    var v = sh.getDataRange().getValues(), h = v[0];
    return v.slice(1).filter(function (r) {
      return r.some(function (x) { return x !== '' && x !== null; });
    }).map(function (r) {
      var o = {}; h.forEach(function (k, i) { o[k] = r[i]; }); return o;
    });
  }
  function txt(v) {
    if (v === null || v === undefined) return '';
    var s = String(v).trim();
    if (s.indexOf('==') === 0) s = s.slice(1);
    return s;
  }
  function num(v) {
    if (v === '' || v === null || v === undefined) return null;
    var n = parseInt(parseFloat(v), 10); return isNaN(n) ? null : n;
  }
  function dia(v) {
    return (v instanceof Date) ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : null;
  }
  function si(v) {
    return v === true || ['true', 'yes', 'sí', 'si', '1'].indexOf(String(v).trim().toLowerCase()) >= 0;
  }
  function sinHtml(s) {
    return s.replace(/<li>/g, '\n- ').replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
  }

  var personas = {};
  filas('Personas').forEach(function (p) {
    var id = txt(p['ID_Discursante']); if (!id) return;
    var nombre = txt(p['Nombre completo']) || [txt(p['Nombre']), txt(p['Apellidos'])].filter(String).join(' ');
    var roles = [['preside', 'Preside'], ['dirige', 'DirigeReunion'], ['santacena', 'SantaCena'], ['musica', 'Dirige_Musica'], ['piano', 'Toca_Piano']]
      .filter(function (r) { return si(p[r[1]]); }).map(function (r) { return r[0]; });
    personas[id] = { nombre: nombre, cargo: txt(p['Cargo']), roles: roles };
  });

  var himnos = {};
  filas('Himnos').forEach(function (h) { var n = num(h['Himno #']); if (n) himnos[String(n)] = txt(h['Titulo']); });

  var tipos = { 'Presentacion Primaria': 'Presentación de la Primaria', 'Conferencia General': 'Conferencia General',
    'Conferencia de Estaca': 'Conferencia de Estaca', 'Conferencia de Barrio': 'Conferencia de Barrio',
    'Ayuno y testimonio': 'Ayuno y testimonio', 'Normal': 'Normal' };

  var relevos = {};
  filas('Relevos_Sostenimientos').forEach(function (r) {
    var d = dia(r['Fecha']); if (!d) return;
    (relevos[d] = relevos[d] || []).push({ tipo: txt(r['Relevo/Sostenimento']) || 'Sostenimiento', persona: txt(r['Nombre']), llamamiento: txt(r['Llamamiento']) });
  });
  var discursos = {};
  filas('Discursos').forEach(function (d) {
    var f = dia(d['Fecha_Discurso']); if (!f || !d['ID_Persona']) return;
    (discursos[f] = discursos[f] || []).push({ persona: txt(d['ID_Persona']), tema: txt(d['Tema_Discurso']), orden: num(d['Orden_Discurso']) || 9 });
  });
  var anuncios = filas('Anuncios').filter(function (a) { return a['Anuncio']; })
    .map(function (a) { return [dia(a['Fecha_Inicio']), dia(a['Fecha_Fin']), txt(a['Anuncio'])]; });

  var saltar = { 'ID_Agenda': 1, 'Fecha': 1, 'Barrio': 1, 'Finalizada': 1, 'Asistencia Total': 1, 'Llamamientos/sostenimientos': 1 };
  var agendas = {};
  filas('Agendas').forEach(function (a) {
    var f = dia(a['Fecha']); if (!f) return;
    var lleno = Object.keys(a).some(function (k) {
      return !saltar[k] && k.indexOf('Pestaña') !== 0 && k.indexOf('Seccion') !== 0 && a[k] !== '' && a[k] !== null && a[k] !== 0 && a[k] !== false;
    });
    if (!lleno) return;
    var disc = [];
    ['1er', '2er', '3er', '4er'].forEach(function (k, i) {
      var pid = txt(a[k + ' Discursante']);
      if (pid) disc.push({ persona: pid, tema: txt(a[k + ' Discursante Tema']), orden: i + 1 });
    });
    if (!disc.length && discursos[f]) disc = discursos[f].sort(function (x, y) { return x.orden - y.orden; });
    var rel = relevos[f] || [];
    var asuntos = txt(a['Asuntos del barrio']), extra = txt(a['Llamamientos/sostenimientos']);
    if (!rel.length && extra && extra.indexOf('No hay relevos') < 0) asuntos = (asuntos + '\n' + sinHtml(extra)).trim();
    var an = txt(a['Anuncios']);
    if (!an) an = anuncios.filter(function (x) { return x[0] && x[1] && x[0] <= f && f <= x[1]; })
      .map(function (x) { return '- ' + x[2]; }).join('\n');
    agendas[f] = {
      fecha: f, tipo: tipos[txt(a['Tipo_Reunión'])] || 'Normal',
      preside: txt(a['Preside']), dirige: txt(a['Dirige']), reconocimiento: txt(a['Reconocimiento de autoridades']),
      pianista: txt(a['Pianista']), director: txt(a['Director']),
      oracionApertura: txt(a['Primera_Oracion']), oracionCierre: txt(a['Ultima_Oracion']),
      himnoApertura: num(a['Himno_Apertura']), himnoSacramental: num(a['Himno sacramental']),
      himnoIntermedio: num(a['Himno intermedio']), himnoFinal: num(a['Himno final']),
      anuncios: an, asuntos: asuntos, relevos: rel,
      prepara: txt(a['Prepara_SantaCena']), bendice: txt(a['Bendice_SantaCena']), reparte: txt(a['Reparte_SantaCena']),
      testimonios: txt(a['Testimonios/Otros']), discursos: disc, notas: txt(a['Notas extras']),
      asistenciaPresencial: num(a['Asistencia_presencial']), asistenciaOnline: num(a['AsistenciaOnLine']),
      finalizada: si(a['Finalizada'])
    };
  });

  // Añadir solo lo que falta
  var ya = leerTodo_(), ops = [], n = { agendas: 0, personas: 0, himnos: 0 };
  Object.keys(personas).forEach(function (id) {
    if (!ya['personas/' + id]) { ops.push({ op: 'set', path: 'personas/' + id, data: personas[id] }); n.personas++; }
  });
  Object.keys(agendas).forEach(function (f) {
    if (!ya['agendas/' + f]) { ops.push({ op: 'set', path: 'agendas/' + f, data: agendas[f] }); n.agendas++; }
  });
  var cfg = ya['config/himnos'] || { lista: {}, archivados: {} };
  Object.keys(himnos).forEach(function (k) { if (!cfg.lista[k]) { cfg.lista[k] = himnos[k]; n.himnos++; } });
  if (n.himnos && !ya['config/himnos']) ops.push({ op: 'set', path: 'config/himnos', data: cfg });
  else if (n.himnos) {
    var shc = hoja_('config'), vc = shc.getRange(1, 1, shc.getLastRow(), 1).getValues();
    for (var i = 1; i < vc.length; i++) if (vc[i][0] === 'himnos') shc.getRange(i + 1, 2).setValue(JSON.stringify(cfg));
  }

  // Escritura en bloque (más rápida que fila a fila)
  preparar();
  var ahora = new Date(), quien = usuario_() || 'app', porTab = {};
  ops.forEach(function (o) {
    var p = o.path.split('/');
    (porTab[p[0]] = porTab[p[0]] || []).push([p[1], JSON.stringify(o.data), ahora, quien + ' (importado)']);
  });
  Object.keys(porTab).forEach(function (t) {
    var sh = hoja_(t);
    sh.getRange(sh.getLastRow() + 1, 1, porTab[t].length, 4).setValues(porTab[t]);
  });

  if (ops.length || n.himnos) subirRev_();
  var msg = 'Importado de AppSheet: ' + n.agendas + ' agendas, ' + n.personas + ' personas, ' + n.himnos + ' himnos nuevos.';
  Logger.log(msg);
  return msg;
}
