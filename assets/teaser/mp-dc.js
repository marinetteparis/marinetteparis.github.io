/* Marinette Paris — mini runtime : rend les maquettes .dc (gabarit + class Component) avec React 18. */
(function (root) {
  'use strict';
  var DEAD = '/__x/';
  var RE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var ONE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
  var EVENTS = { onclick: 'onClick', onchange: 'onChange', oninput: 'onInput', onsubmit: 'onSubmit', onkeydown: 'onKeyDown', onmouseenter: 'onMouseEnter', onmouseleave: 'onMouseLeave', onfocus: 'onFocus', onblur: 'onBlur', ontoggle: 'onToggle' };
  var RENAME = { 'class': 'className', 'for': 'htmlFor', tabindex: 'tabIndex', colspan: 'colSpan', rowspan: 'rowSpan', readonly: 'readOnly', maxlength: 'maxLength', autocomplete: 'autoComplete', inputmode: 'inputMode', srcset: 'srcSet', crossorigin: 'crossOrigin', datetime: 'dateTime', enterkeyhint: 'enterKeyHint', allowfullscreen: 'allowFullScreen', frameborder: 'frameBorder', referrerpolicy: 'referrerPolicy', fetchpriority: 'fetchPriority', novalidate: 'noValidate', autofocus: 'autoFocus', playsinline: 'playsInline', autoplay: 'autoPlay' };
  var BOOL = { checked: 1, disabled: 1, open: 1, selected: 1, required: 1, hidden: 1, multiple: 1, readOnly: 1, autoFocus: 1, noValidate: 1, loop: 1, muted: 1, allowFullScreen: 1, playsInline: 1, autoPlay: 1, controls: 1 };

  function camel(s) { return s.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); }); }
  function lookup(path, scope) { var parts = path.split('.'), o = scope; for (var i = 0; i < parts.length; i++) { if (o == null) return undefined; o = o[parts[i]]; } return o; }
  function bind(str, scope) {
    var m = str.match(ONE);
    if (m) return lookup(m[1], scope);
    if (str.indexOf('{{') < 0) return str;
    return str.replace(RE, function (_, p) { var v = lookup(p, scope); return v == null ? '' : String(v); });
  }
  function parseStyle(s) {
    var o = {};
    String(s).split(';').forEach(function (d) {
      var i = d.indexOf(':'); if (i < 0) return;
      var k = d.slice(0, i).trim(), v = d.slice(i + 1).trim(); if (!k) return;
      o[k.indexOf('--') === 0 ? k : camel(k)] = v;
    });
    return o;
  }
  function clean(v) {
    if (Array.isArray(v)) return v.filter(function (x) { return !(x && typeof x === 'object' && x.href === DEAD); }).map(clean);
    return v;
  }

  function make(React, Lib) {
    var h = React.createElement;
    function kids(node, scope) {
      var out = [];
      var cn = node.childNodes;
      for (var i = 0; i < cn.length; i++) {
        var r = conv(cn[i], scope, i);
        if (r == null || r === false) continue;
        if (Array.isArray(r)) out.push.apply(out, r); else out.push(r);
      }
      return out;
    }
    function conv(n, scope, key) {
      if (n.nodeType === 3) { var t = n.nodeValue; return t.indexOf('{{') >= 0 ? bind(t, scope) : t; }
      if (n.nodeType !== 1) return null;
      var tag = n.localName || n.tagName.toLowerCase();
      if (tag === 'sc-if') { var v = bind(n.getAttribute('value') || '', scope); return v ? h(React.Fragment, { key: key }, kids(n, scope)) : null; }
      if (tag === 'sc-for') {
        var list = bind(n.getAttribute('list') || '', scope) || [], as = n.getAttribute('as') || 'item';
        return h(React.Fragment, { key: key }, list.map(function (item, i) { var s = Object.create(scope); s[as] = item; s.$index = i; return h(React.Fragment, { key: i }, kids(n, s)); }));
      }
      if (tag === 'x-import' || tag === 'dc-import') {
        var path = n.getAttribute('component-from-global-scope') || '';
        var C = path.split('.').reduce(function (o, k) { return o && o[k]; }, Lib);
        if (!C) return null;
        var p = { key: key };
        for (var a = 0; a < n.attributes.length; a++) {
          var at = n.attributes[a]; if (at.name === 'component-from-global-scope' || at.name.indexOf('hint-') === 0) continue;
          var nm = EVENTS[at.name.toLowerCase()] || camel(at.name);
          var bv = clean(bind(at.value, scope));
          if (nm === 'style' && typeof bv === 'string') bv = parseStyle(bv);
          if (nm === 'class') nm = 'className';
          p[nm] = bv;
        }
        if (p.href === DEAD) return null;
        var ch = kids(n, scope);
        if (ch.length === 1 && typeof ch[0] === 'string') ch = [ch[0].trim()];
        ch = ch.filter(function (c) { return !(typeof c === 'string' && !c.trim()); });
        return h.apply(null, [C, p].concat(ch));
      }
      var props = { key: key }, hasChange = false;
      for (var b = 0; b < n.attributes.length; b++) {
        var att = n.attributes[b], name = att.name;
        var val = bind(att.value, scope);
        var ln = name.toLowerCase();
        if (EVENTS[ln]) { props[EVENTS[ln]] = val; if (ln === 'onchange' || ln === 'oninput') hasChange = true; continue; }
        if (name === 'style') { props.style = parseStyle(val == null ? '' : val); continue; }
        name = RENAME[name] || name;
        if (name.indexOf('-') > 0 && name.indexOf('aria-') !== 0 && name.indexOf('data-') !== 0) name = camel(name);
        if (BOOL[name]) { val = (val === '' || val === name || val === true || val === 'true'); if (!val) continue; }
        props[name] = val;
      }
      if (tag === 'a' && props.href === DEAD) return null;
      if ((tag === 'input' || tag === 'textarea' || tag === 'select') && !hasChange) {
        if ('value' in props) { props.defaultValue = props.value; delete props.value; }
        if ('checked' in props) { props.defaultChecked = props.checked; delete props.checked; }
      }
      if (tag === 'textarea') { props.defaultValue = n.textContent; return h(tag, props); }
      if (tag === 'img' || tag === 'input' || tag === 'br' || tag === 'hr' || tag === 'source' || tag === 'meta' || tag === 'link') return h(tag, props);
      return h.apply(null, [tag, props].concat(kids(n, scope)));
    }

    function DCLogic(props) { this.props = props || {}; this.state = {}; }
    DCLogic.prototype.setState = function (o) {
      var p = typeof o === 'function' ? o(this.state, this.props) : o;
      this.state = Object.assign({}, this.state, p);
      if (this.__save) this.__save();
      if (this.__host) this.__host.forceUpdate();
    };
    DCLogic.prototype.renderVals = function () { return {}; };

    function mountable(tpl, Logic, cfg) {
      cfg = cfg || {};
      function Host(props) {
        React.Component.call(this, props);
        var L = new Logic(cfg.props || {});
        if (cfg.persist && root.sessionStorage) {
          try {
            var saved = JSON.parse(root.sessionStorage.getItem('mp:' + cfg.persist) || 'null');
            if (saved && (!('moment' in L.state) || saved.moment === L.state.moment)) L.state = Object.assign({}, L.state, saved);
          } catch (e) {}
          L.__save = function () { try { root.sessionStorage.setItem('mp:' + cfg.persist, JSON.stringify(L.state)); } catch (e) {} };
        }
        L.__host = this; this.L = L;
      }
      Host.prototype = Object.create(React.Component.prototype);
      Host.prototype.constructor = Host;
      Host.prototype.componentDidMount = function () { if (this.L.__save) this.L.__save(); if (this.L.componentDidMount) this.L.componentDidMount(); };
      Host.prototype.componentDidUpdate = function (pp, ps) { if (this.L.componentDidUpdate) this.L.componentDidUpdate(pp, ps); };
      Host.prototype.componentWillUnmount = function () { if (this.L.componentWillUnmount) this.L.componentWillUnmount(); };
      Host.prototype.render = function () {
        var vals = this.L.renderVals() || {};
        for (var k in vals) vals[k] = clean(vals[k]);
        if (cfg.extend) Object.assign(vals, cfg.extend(this.L, vals));
        return h(React.Fragment, null, kids(tpl, vals));
      };
      return Host;
    }
    return { DCLogic: DCLogic, mountable: mountable, h: h };
  }

  root.MPDC = { make: make, DEAD: DEAD };

  if (root.document && root.ReactDOM && !root.MPDC_NO_AUTO) {
    var R = make(root.React, root);
    root.DCLogic = R.DCLogic;
    root.MPDC.boot = function (Logic) {
      document.querySelectorAll('[data-dc-root]').forEach(function (el) {
        var tpl = document.getElementById(el.getAttribute('data-dc-root')).content;
        var Cls = (root.MPDC_PAGES || {})[el.getAttribute('data-dc-root')];
        if (!Cls) return;
        var cfg = (root.MPDC_CFG || {})[el.getAttribute('data-dc-root')] || {};
        var Host = R.mountable(tpl, Cls, cfg);
        var r = null;
        var n = 0;
        var draw = function () { if (r) r.unmount(); el.textContent = ''; r = root.ReactDOM.createRoot(el); r.render(R.h(Host, { key: n++ })); };
        draw();
        root.addEventListener('hashchange', draw);
      });
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
