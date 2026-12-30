/* Landing : envoi du formulaire « Être informé de l’ouverture ». */
(function () {
  'use strict';
  var C = window.__MP_CONTACT || { mode: 'api' };
  var t0 = Date.now();
  var ERR = { required: 'Indiquez votre nom et votre e-mail.', email: 'Vérifiez votre adresse e-mail.', send: 'L’envoi n’a pas abouti. Écrivez-nous directement à reservations@marinette.paris.' };
  window.__MP_TEASER = function (L) {
    var S = L.state || {};
    return {
      formErr: S.formErr || '',
      send: function (e) {
        var btn = e && e.currentTarget;
        var name = document.getElementById('tz-name'), mail = document.getElementById('tz-mail'), msg = document.getElementById('tz-msg');
        var n = name.value.trim(), m = mail.value.trim(), x = msg ? msg.value.trim() : '';
        if (!n || !m) { L.setState({ formErr: ERR.required }); (n ? mail : name).focus(); return; }
        if (!mail.checkValidity() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) { L.setState({ formErr: ERR.email }); mail.focus(); return; }
        if (btn) btn.disabled = true;
        var ok = function () { L.setState({ sent: true, formErr: '' }); };
        var ko = function () { if (btn) btn.disabled = false; L.setState({ formErr: ERR.send }); };
        var p;
        if (C.mode === 'w3f') {
          var fd = new FormData();
          var quand = new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
          [['access_key', C.key], ['subject', 'Nouvelle inscription · Être informé de l’ouverture · ' + n], ['from_name', 'Marinette Paris · Site'],
            ['Demande', 'Être informé de l’ouverture'], ['Prénom et nom', n], ['Adresse e-mail', m], ['Message', x || '(aucun message)'], ['Reçue le', quand],
            ['Répondre', 'Répondez simplement à cet e-mail : la réponse part directement à ' + n + '.'], ['replyto', m], ['botcheck', '']]
            .forEach(function (kv) { fd.append(kv[0], kv[1]); });
          if (Date.now() - t0 < 3000) return ok();
          p = fetch('https://api.web3forms.com/submit', { method: 'POST', body: fd }).then(function (r) { return r.json(); });
        } else {
          p = fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: n, email: m, message: x, t: Date.now() - t0, website: '' }) }).then(function (r) { return r.json(); });
        }
        p.then(function (j) { if (j && (j.ok || j.success)) ok(); else ko(); }, ko);
      }
    };
  };
})();
