/* Envoi des demandes : Web3Forms si une clé est renseignée (hébergement GitHub Pages), sinon Netlify Forms (formulaire « demande »). Repli : e-mail pré-rempli. */
(function () {
  'use strict';
  var W3F_KEY = '0579a3a9-466d-4ab2-8aef-3fb06678eb91';
  var useW3F = /^[0-9a-f-]{36}$/i.test(W3F_KEY);
  var KNOWN = { nom: 1, email: 1, telephone: 1, message: 1 };
  function labelOf(el) {
    var id = el.id, l = id && document.querySelector('label[for="' + id + '"]');
    if (!l) l = el.closest('label');
    return (l ? l.textContent : el.name).replace(/\s+/g, ' ').trim();
  }
  function recap(vals, state) {
    var out = [];
    if (!vals.rows && state) { var sel = Object.keys(state).filter(function (k) { var v = state[k]; return v !== '' && v != null && typeof v !== 'object'; }).map(function (k) { return k + ' = ' + state[k]; }); if (sel.length) out.push('Sélection : ' + sel.join(', ')); }
    if (vals.chosenLine) out.push('Choix : ' + vals.chosenLine + (vals.totalLabel ? ' — ' + vals.totalLabel : ''));
    (vals.rows || []).forEach(function (r) { out.push(r.label + ' : ' + r.value); });
    (vals.lines || []).forEach(function (l) { out.push('• ' + [l.label, l.detail, l.price].filter(function (x) { return x != null && x !== ''; }).join(' — ')); });
    if (vals.reqLabel) out.push('Demandes : ' + vals.reqLabel);
    if (vals.occLabel) out.push('Occasion : ' + vals.occLabel);
    if (vals.escLabel) out.push('Départ : ' + vals.escLabel);
    if (vals.total && vals.total.value) out.push((document.documentElement.lang === 'en' ? 'Indicative total: ' : 'Total indicatif : ') + vals.total.value);
    return out.join('\n');
  }
  // Save the date : réponse à l'invitation (même envoi, avec les choix faits dans la fenêtre)
  window.mpRsvp = function (e, done) {
    var btn = e && e.currentTarget, scope = (btn && btn.closest('[role="dialog"], form, section')) || document;
    var en = document.documentElement.lang === 'en', o = { page: location.pathname }, out = [];
    var fields = scope.querySelectorAll('input[name], textarea[name], select[name]');
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      if (f.required && !String(f.value || '').trim()) { f.reportValidity ? f.reportValidity() : f.focus(); return; }
      if (f.type === 'email' && f.value && !f.checkValidity()) { f.reportValidity(); return; }
      var v = String(f.value || '').trim(); if (!v) continue;
      if (/^(nom|last-name)$/.test(f.name)) o.nom = v; else if (f.type === 'email' || /^e-?mail/.test(f.name)) o.email = v; else if (f.type === 'tel' || /^(telephone|phone)/.test(f.name)) o.telephone = v;
      out.push(labelOf(f) + ' : ' + v);
    }
    var pick = function (sel) { return Array.prototype.map.call(scope.querySelectorAll(sel), function (b) { return b.textContent.trim(); }).filter(Boolean); };
    var seats = pick('[role="radio"][aria-checked="true"]'), topics = pick('button[aria-pressed="true"]');
    var checks = Array.prototype.map.call(scope.querySelectorAll('label input[type="checkbox"]'), function (c) { return (c.checked ? '☑ ' : '☐ ') + c.closest('label').textContent.replace(/\s+/g, ' ').trim(); });
    if (seats.length) out.push((en ? 'Seats: ' : 'Places : ') + seats.join(', '));
    if (topics.length) out.push((en ? 'Interests: ' : 'Centres d’intérêt : ') + topics.join(', '));
    out = out.concat(checks);
    if (btn) btn.disabled = true;
    var txt = out.join('\n'), subject = 'Save the date 27/01 · ' + (o.nom || '') + (seats.join('').indexOf('2') >= 0 || /deux|two|guest|accompagn/i.test(seats.join('')) ? ' · 2 places' : ' · 1 place');
    var fail = function () {
      if (btn) btn.disabled = false;
      location.href = 'mailto:reservations@marinette.paris?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(txt);
    };
    if (!useW3F) return fail();
    var fd = new FormData();
    [['access_key', W3F_KEY], ['subject', subject], ['from_name', 'Site marinette.paris · Soirée'], ['page', location.origin + location.pathname], ['nom', o.nom || ''], ['email', o.email || ''], ['telephone', o.telephone || ''], ['details', txt]]
      .forEach(function (p) { fd.append(p[0], p[1]); });
    if (o.email) fd.append('replyto', o.email);
    fetch('https://api.web3forms.com/submit', { method: 'POST', body: fd })
      .then(function (res) { return res.json().then(function (j) { if (!res.ok || !j.success) throw new Error(j.message || res.status); }); })
      .then(function () { if (btn) btn.disabled = false; done && done(); })
      .catch(fail);
  };
  window.MP_EXTEND = function (page) {
    return function (L, vals) {
      var send = function (e) {
        if (e && e.preventDefault) e.preventDefault();
        var btn = e && e.currentTarget;
        var scope = (btn && btn.closest && btn.closest('form, main, section, aside')) || document;
        if (scope.tagName !== 'FORM' && btn && btn.closest('section')) scope = btn.closest('section');
        if (!scope.querySelector('[name="email"]')) scope = document;
        var fields = scope.querySelectorAll('input[name], textarea[name], select[name]');
        var data = { 'form-name': 'demande', page: page, nom: '', email: '', telephone: '', message: '', details: '', 'bot-field': '' };
        var extra = [];
        for (var i = 0; i < fields.length; i++) {
          var f = fields[i];
          if (f.name === 'bot-field') continue;
          if (f.required && !f.value.trim()) { f.reportValidity ? f.reportValidity() : f.focus(); return; }
          if (f.type === 'email' && f.value && !f.checkValidity()) { f.reportValidity(); return; }
          if ((f.type === 'radio' || f.type === 'checkbox') && !f.checked) continue;
          var v = (f.value || '').trim(); if (!v || v === 'on') continue;
          if (KNOWN[f.name]) data[f.name] = data[f.name] ? data[f.name] + '\n' + v : v;
          else extra.push(labelOf(f) + ' : ' + v);
        }
        if (!data.email && !data.telephone) {
          var em = document.querySelector('[name="email"]');
          if (em) { em.required = true; em.reportValidity(); return; }
        }
        var r = recap(vals, L.state);
        data.details = extra.concat(r ? ['', r] : []).join('\n');
        if (btn) btn.disabled = true;
        var body = Object.keys(data).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(data[k]); }).join('&');
        var req = useW3F
          ? (function () {
              var fd = new FormData(), o = { access_key: W3F_KEY, subject: 'Demande Marinette Paris' + (data.nom ? ' · ' + data.nom : '') + ' · ' + page, from_name: 'Site marinette.paris',
                page: location.origin + page, nom: data.nom, email: data.email, telephone: data.telephone, message: data.message, details: data.details };
              if (data.email) o.replyto = data.email;
              Object.keys(o).forEach(function (k) { fd.append(k, o[k] || ''); });
              return fetch('https://api.web3forms.com/submit', { method: 'POST', body: fd });
            })()
              .then(function (res) { return res.json().then(function (j) { if (!res.ok || !j.success) throw new Error(j.message || res.status); return res; }); })
          : fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body });
        req
          .then(function (res) {
            if (!res.ok) throw new Error(res.status);
            try { Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf('mp:') === 0) sessionStorage.removeItem(k); }); } catch (x) {}
            location.href = document.documentElement.lang === 'en' ? '/en/thank-you/' : '/merci/';
          })
          .catch(function () {
            if (btn) btn.disabled = false;
            var en = document.documentElement.lang === 'en';
            var txt = ['Page : ' + page, (en ? 'Name: ' : 'Nom : ') + data.nom, (en ? 'Phone: ' : 'Téléphone : ') + data.telephone, '', data.message, '', data.details].join('\n');
            location.href = 'mailto:reservations@marinette.paris?subject=' + encodeURIComponent(en ? 'Marinette Paris request' : 'Demande Marinette Paris') + '&body=' + encodeURIComponent(txt);
          });
      };
      return { mpSend: send };
    };
  };
})();
