/* UNDER - Extras de la tienda (Empretienda), cargados desde el <head>:
   1) "Completá tu look" en el carrito lateral.
   2) Bloque "Local en Mar del Plata".
   3) "Artículos similares" en la ficha de producto (al final del archivo).

   1) "Completá tu look" en el carrito lateral de Empretienda.
   Sugiere prendas que combinan con lo que hay en el carrito:
   - arriba (remeras, camisas)  -> 2 abrigos (buzo + campera) y 2 de abajo (pantalón + bermuda)
   - abrigo (buzos, camperas)   -> 2 de arriba (remera + camisa) y 2 de abajo
   - abajo (pantalones, bermudas) -> 2 de arriba y 2 abrigos
   Solo muestra prendas con stock que no estén en el carrito. "Añadir" pide talle si hay más de uno. */

/* Cuotas sin interés (texto único para ficha, carrito y tarjetas): 3 cuotas siempre; 6 cuotas solo desde $200.000
   (así está configurado en Mercado Pago: por debajo de ese monto las 6 cuotas llevan interés). */
window.undCuotas = function (monto) {
  var MIN6 = 200000;
  var f = function (n) { return '$' + Math.round(n).toLocaleString('es-AR'); };
  var con6 = monto >= MIN6;
  return {
    html: con6 ? '3 y 6 cuotas sin interés de <b>' + f(monto / 3) + '</b> y <b>' + f(monto / 6) + '</b>' : '3 cuotas sin interés de <b>' + f(monto / 3) + '</b>',
    plano: con6 ? '3 y 6 cuotas sin interés de ' + f(monto / 3) + ' y ' + f(monto / 6) : '3 cuotas sin interés de ' + f(monto / 3),
    nota: con6 ? '' : '6 cuotas sin interés en compras desde ' + f(MIN6)
  };
};

(function () {
  var CATEGORIAS ={ remeras: 'remera', camisas: 'camisa', abrigos: 'abrigo', pantalones: 'pantalon', bermudas: 'bermuda' };
  var GRUPOS = { arriba: ['remera', 'camisa'], abrigo: ['buzo', 'campera'], abajo: ['pantalon', 'bermuda'] };
  var CACHE = 'und_look_v2';

  var css = [
    '.und-look{display:block!important;list-style:none;margin:18px 0 0;padding:16px 0 0;border-top:1px solid #eee}',
    '.und-look__t{margin:0 0 10px;font:500 12px "Work Sans",sans-serif;letter-spacing:.8px;text-transform:uppercase;color:#111}',
    '.und-look__i{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #f0f0f0}',
    '.und-look__i:last-child{border-bottom:0}',
    '.und-look__i img{width:84px;height:108px;object-fit:cover;background:#f2f2f2;flex:0 0 84px}',
    '.und-look__d{flex:1;min-width:0}',
    '.und-look__n{display:block;font:500 11px "Work Sans",sans-serif;letter-spacing:.3px;text-transform:uppercase;color:#111;text-decoration:none;line-height:1.3}',
    '.und-look__p{display:block;margin-top:3px;font:400 11px "Work Sans",sans-serif;color:#666}',
    '.und-look__b{flex:0 0 auto;height:32px;padding:0 14px;border:0;border-radius:6px;background:#111;color:#fff;font:500 10px "Work Sans",sans-serif;letter-spacing:1px;text-transform:uppercase;cursor:pointer}',
    '.und-look__s{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}',
    '.und-look__s button{min-width:34px;height:30px;padding:0 8px;border:1px solid #d6d6d6;border-radius:2px;background:#fff;font:400 11px "Work Sans",sans-serif;color:#111;cursor:pointer}',
    '.und-look__s button:disabled{opacity:.35;text-decoration:line-through;cursor:default}',
    '.und-look__e{margin-top:6px;font:400 11px "Work Sans",sans-serif;color:#c0392b}'
  ].join('');

  function addStyle() {
    if (document.getElementById('und-look-css')) return;
    var s = document.createElement('style');
    s.id = 'und-look-css';
    s.textContent = css;
    document.head.appendChild(s);
  }

  function categorias() {
    var lista = window.categorias_flatten || [];
    var porLink = {};
    lista.forEach(function (c) { porLink[c.c_link] = c; });
    var out = {};
    Object.keys(CATEGORIAS).forEach(function (link) {
      var c = porLink[link];
      if (!c) return;
      var ids = [c.idCategorias];
      lista.forEach(function (h) { if (h.c_padre === c.idCategorias) ids.push(h.idCategorias); });
      out[link] = ids;
    });
    return out;
  }

  function tipo(link, nombre) {
    if (link === 'abrigos') return /campera/i.test(nombre) ? 'campera' : 'buzo';
    return CATEGORIAS[link];
  }

  function grupoDe(t) {
    for (var g in GRUPOS) if (GRUPOS[g].indexOf(t) >= 0) return g;
    return null;
  }

  // Ruta completa de una categoría (ej. "remeras/henley") para armar el link del producto.
  function ruta(idCat, link) {
    var lista = window.categorias_flatten || [];
    var c = lista.filter(function (x) { return x.idCategorias === idCat; })[0];
    if (!c) return link;
    var padre = c.c_padre && lista.filter(function (x) { return x.idCategorias === c.c_padre; })[0];
    return padre ? padre.c_link + '/' + c.c_link : c.c_link;
  }

  function traer(link, ids) {
    var q = 'filter_page=0&filter_order=0' + ids.map(function (id) { return '&filter_categories%5B%5D=' + id; }).join('');
    return fetch('/v4/product/category?' + q, { headers: { 'X-CSRF-TOKEN': window.csrf_token } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        return (j.data || []).map(function (p) {
          var stock = (p.stock || []).map(function (s) {
            var v = (s.valoratributo || [])[0];
            return {
              id: s.idStock,
              talle: v ? v.valor.vat_valor : '',
              hay: !!(s.s_ilimitado || s.s_cantidad > 0),
              precio: s.s_oferta && s.s_precio_oferta ? s.s_precio_oferta : s.s_precio
            };
          });
          return {
            id: p.idProductos,
            nombre: p.p_nombre,
            link: '/' + ruta(p.Categorias_idCategorias, link) + '/' + p.p_link,
            cat: link,
            img: p.imagenes && p.imagenes[0] ? (window.cdn || '') + p.imagenes[0].i_link : '',
            tipo: tipo(link, p.p_nombre),
            stock: stock
          };
        });
      });
  }

  var pool = null;
  function productos() {
    if (pool) return pool;
    try {
      var c = JSON.parse(sessionStorage.getItem(CACHE) || 'null');
      if (c && Date.now() - c.t < 30 * 60 * 1000) return (pool = Promise.resolve(c.p));
    } catch (e) {}
    var cats = categorias();
    if (!Object.keys(cats).length) {
      // Páginas sin el listado de categorías (checkout): usar la última lista guardada, aunque sea vieja.
      try {
        var v = JSON.parse(localStorage.getItem(CACHE + '_ls') || 'null');
        if (v && v.p) return Promise.resolve(v.p);
      } catch (e) {}
      // Sin lista guardada: el listado de categorías está dentro del HTML del inicio.
      pool = fetch('/')
        .then(function (r) { return r.text(); })
        .then(function (t) {
          var m = t.match(/var categorias_flatten = (\[[\s\S]*?\]);/);
          var arr = m ? JSON.parse(m[1]) : null;
          if (!arr || !arr.length) return [];
          window.categorias_flatten = arr;
          pool = null;
          return productos();
        })
        .catch(function () { return []; });
      return pool;
    }
    pool = Promise.all(Object.keys(cats).map(function (l) { return traer(l, cats[l]).catch(function () { return []; }); }))
      .then(function (listas) {
        var todos = [].concat.apply([], listas).filter(function (p) {
          return p.stock.some(function (s) { return s.hay; });
        });
        try { sessionStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), p: todos })); } catch (e) {}
        try { localStorage.setItem(CACHE + '_ls', JSON.stringify({ t: Date.now(), p: todos })); } catch (e) {}
        return todos;
      });
    return pool;
  }
  // Para que otras partes del archivo (Artículos similares) usen la misma lista de productos.
  window.undProductos = productos;
  window.undGrupoDe = grupoDe;
  // Bloque "Completá tu look" listo para poner en otras páginas (checkout). Devuelve una promesa con el elemento o null.
  window.undLookPanel = function (ids) {
    addStyle();
    return productos().then(function (todos) {
      var sug = elegir(todos, ids);
      if (!sug.length) return null;
      var d = document.createElement('div');
      d.className = 'und-look';
      d.innerHTML = '<p class="und-look__t">Completá tu look</p>';
      sug.forEach(function (p) { d.appendChild(fila(p)); });
      return d;
    });
  };

  function elegir(todos, enCarrito) {
    var porId = {};
    todos.forEach(function (p) { porId[p.id] = p; });
    var presentes = {};
    enCarrito.forEach(function (id) {
      var p = porId[id];
      if (p) presentes[grupoDe(p.tipo)] = true;
    });
    if (!Object.keys(presentes).length) return [];
    var faltan = Object.keys(GRUPOS).filter(function (g) { return !presentes[g]; });
    var resto = Object.keys(GRUPOS).filter(function (g) { return presentes[g]; });
    var tipos = [];
    faltan.concat(resto).forEach(function (g) { tipos = tipos.concat(GRUPOS[g]); });
    var usados = {};
    var out = [];
    tipos.forEach(function (t) {
      if (out.length >= 4) return;
      var cand = todos.filter(function (p) { return p.tipo === t && enCarrito.indexOf(p.id) < 0 && !usados[p.id]; });
      if (!cand.length) return;
      var p = cand[Math.floor(Math.random() * cand.length)];
      usados[p.id] = true;
      out.push(p);
    });
    return out;
  }

  function precio(n) {
    return '$' + Math.round(n).toLocaleString('es-AR');
  }

  function agregar(p, s, fila) {
    var body = 'product=' + p.id + '&stock=' + s.id + '&atributos-0=' + encodeURIComponent(s.talle) + '&quantity=1';
    var x = new XMLHttpRequest();
    x.open('POST', '/v4/cart/add');
    x.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded; charset=UTF-8');
    x.setRequestHeader('X-CSRF-TOKEN', window.csrf_token);
    x.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    x.onload = function () {
      var r = {};
      try { r = JSON.parse(x.responseText); } catch (e) {}
      if (x.status === 200 && r.data && (typeof window.build_cart === 'function' || typeof window.undAlAgregar === 'function')) {
        if (typeof window.build_cart === 'function') window.build_cart(r.data, false, []);
        else window.undAlAgregar(r.data);
      } else {
        var e = fila.querySelector('.und-look__e') || document.createElement('div');
        e.className = 'und-look__e';
        e.textContent = (r.message && r.message.description) || 'No se pudo agregar. Probá de nuevo.';
        fila.querySelector('.und-look__d').appendChild(e);
      }
    };
    x.send(body);
  }

  function fila(p) {
    var li = document.createElement('div');
    li.className = 'und-look__i';
    var desde = Math.min.apply(null, p.stock.filter(function (s) { return s.hay; }).map(function (s) { return s.precio; }));
    li.innerHTML = '<a href="' + p.link + '"><img src="' + p.img + '" alt=""></a>' +
      '<div class="und-look__d"><a class="und-look__n" href="' + p.link + '"></a><span class="und-look__p">' + precio(desde) + '</span></div>' +
      '<button type="button" class="und-look__b">Añadir</button>';
    li.querySelector('.und-look__n').textContent = p.nombre;
    li.querySelector('.und-look__b').onclick = function () {
      var conStock = p.stock.filter(function (s) { return s.hay; });
      if (p.stock.length === 1) return agregar(p, p.stock[0], li);
      var d = li.querySelector('.und-look__d');
      var t = d.querySelector('.und-look__s');
      if (t) return t.remove();
      t = document.createElement('div');
      t.className = 'und-look__s';
      p.stock.forEach(function (s) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = s.talle;
        b.disabled = !s.hay;
        b.onclick = function () { agregar(p, s, li); };
        t.appendChild(b);
      });
      d.appendChild(t);
      if (!conStock.length) t.remove();
    };
    return li;
  }

  var ultimo = null;
  function render(carrito) {
    var ul = document.querySelector('#cart-sidenav .cart-sidenav__content');
    if (!ul) return;
    var viejo = ul.querySelector('.und-look');
    if (viejo) viejo.remove();
    var ids = Object.keys((carrito && carrito.productos) || {}).map(function (k) { return carrito.productos[k].id; });
    if (!ids.length) return;
    var marca = ids.slice().sort().join(',');
    productos().then(function (todos) {
      if (ul.querySelector('.und-look')) return;
      var sug = (ultimo && ultimo.marca === marca) ? ultimo.sug : elegir(todos, ids);
      ultimo = { marca: marca, sug: sug };
      if (!sug.length) return;
      var li = document.createElement('li');
      li.className = 'und-look';
      li.innerHTML = '<p class="und-look__t">Completá tu look</p>';
      sug.forEach(function (p) { li.appendChild(fila(p)); });
      ul.appendChild(li);
    });
  }

  function iniciar() {
    if (typeof window.build_cart !== 'function' || window.build_cart.__undLook) return false;
    addStyle();
    var original = window.build_cart;
    var envuelta = function (carrito) {
      var r = original.apply(this, arguments);
      try { render(carrito); } catch (e) {}
      return r;
    };
    envuelta.__undLook = true;
    window.build_cart = envuelta;
    productos();
    // El carrito puede venir armado antes de que este script cargue: dibujar al abrirlo.
    document.addEventListener('show', function (e) {
      if (e.target && e.target.id === 'cart-sidenav' && !document.querySelector('#cart-sidenav .und-look')) render(window.ca_carrito);
    });
    render(window.ca_carrito);
    return true;
  }

  var intentos = 40;
  (function esperar() {
    if (!iniciar() && --intentos) setTimeout(esperar, 250);
  })();
})();

/* UNDER - Bloque "Local en Mar del Plata" (mapa, Cómo llegar, Consultar horario).
   Va en la ficha de producto (debajo de las preguntas frecuentes) y en el inicio (debajo de los productos). */
(function () {
  // Se busca por el nombre del negocio en Google para que el mapa muestre "Under Indumentaria Streetwear" junto al pin.
  var DIRECCION = 'Under Indumentaria Streetwear, Rawson 1550, Mar del Plata';
  var WHATSAPP = '5492233040391';

  var css = [
    '.und-loc{margin:28px 0 8px;font-family:"Work Sans",sans-serif;color:#111}',
    '.und-loc__k{display:flex;align-items:center;gap:10px;margin:0 0 10px;font-size:11px;font-weight:500;letter-spacing:1.5px;text-transform:uppercase;color:#555}',
    '.und-loc__k:before{content:"";width:22px;height:2px;background:#18834A}',
    '.und-loc__h{margin:0 0 10px!important;font-family:Montserrat,sans-serif!important;font-size:20px!important;font-weight:600!important;line-height:1.15!important;letter-spacing:.3px!important;text-transform:uppercase!important;color:#111!important}',
    '.und-loc__p{margin:0 0 18px;font-size:13px;line-height:1.55;color:#555}',
    '.und-loc__c{border:1px solid #e5e5e5;border-radius:14px;overflow:hidden;background:#fff}',
    '.und-loc__m{display:block;width:100%;height:200px;border:0}',
    '.und-loc__b{padding:14px 16px 16px}',
    '.und-loc__z{margin:0 0 4px;font-size:10px;font-weight:500;letter-spacing:1.5px;text-transform:uppercase;color:#18834A}',
    '.und-loc__a{margin:0 0 14px;font-family:Montserrat,sans-serif;font-size:16px;font-weight:600;text-transform:uppercase;color:#111}',
    '.und-loc__r{display:flex;gap:8px}',
    '.und-loc__r a{flex:1 1 0;min-width:0;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:40px;padding:0 8px;border-radius:999px;font-size:10px;font-weight:500;letter-spacing:.4px;text-transform:uppercase;white-space:nowrap;text-decoration:none!important}',
    '.und-loc--home .und-loc__r a{flex:0 0 auto;padding:0 18px}',
    '.und-loc__1{background:#111;color:#fff!important}',
    '.und-loc__2{border:1px solid #ddd;color:#111!important;background:#fff}',
    '.und-loc--home{max-width:1100px;margin:40px auto 56px;padding:0 16px}',
    '@media(min-width:960px){.und-loc--home{display:grid;grid-template-columns:1fr 1.2fr;gap:48px;align-items:center}.und-loc--home .und-loc__h{font-size:28px!important}.und-loc--home .und-loc__m{height:260px}}'
  ].join('');

  function html(home) {
    var q = encodeURIComponent(DIRECCION);
    return '<div class="und-loc__t"><p class="und-loc__k">Local en Mar del Plata</p>' +
      '<h2 class="und-loc__h">Venís, te lo probás,<br>te lo llevás puesto</h2>' +
      '<p class="und-loc__p">Estamos en Rawson 1550, a media cuadra del Paseo Aldrey. Si dudás entre dos talles, lo resolvés en dos minutos.</p></div>' +
      '<div class="und-loc__c"><iframe class="und-loc__m" loading="lazy" title="Mapa del local UNDER" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?q=' + q + '&z=16&output=embed"></iframe>' +
      '<div class="und-loc__b"><p class="und-loc__z">Mar del Plata</p><p class="und-loc__a">Rawson 1550</p>' +
      '<div class="und-loc__r"><a class="und-loc__1" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + q + '">Cómo llegar &rarr;</a>' +
      '<a class="und-loc__2" target="_blank" rel="noopener" href="https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent('¡Hola! Quería consultar el horario del local.') + '"><i class="fab fa-whatsapp"></i>Consultar horario</a></div></div></div>';
  }

  function poner() {
    if (document.querySelector('.und-loc')) return true;
    var home = location.pathname === '/' || location.pathname === '';
    var ancla = home ? [].slice.call(document.querySelectorAll('section.block-products-feed')).pop() : document.querySelector('.under-faq');
    if (!ancla) return false;
    if (!document.getElementById('und-loc-css')) {
      var s = document.createElement('style');
      s.id = 'und-loc-css';
      s.textContent = css;
      document.head.appendChild(s);
    }
    var d = document.createElement('div');
    d.className = 'und-loc' + (home ? ' und-loc--home' : '');
    d.innerHTML = html(home);
    ancla.after(d);
    return true;
  }

  var intentos = 40;
  (function esperar() {
    if (!poner() && --intentos) setTimeout(esperar, 250);
  })();
})();

/* UNDER - "Artículos similares" en la ficha de producto (fila deslizable a todo el ancho, debajo del producto).
   Orden: mismo tipo (ej. otras remeras), después misma categoría, después mismo grupo (arriba / abrigo / abajo).
   Solo con stock y sin repetir el producto que se está viendo. Máximo 10. */
(function () {
  var css = [
    // Margen negativo: la ficha ya deja su propio espacio abajo; así el espacio queda en la mitad (55 px compu, 57 px celular).
    '.und-sim{margin:-15px 0 32px;font-family:"Work Sans",sans-serif}',
    '.und-sim__h{display:flex;align-items:center;justify-content:space-between;padding:0 16px;margin:0 0 14px}',
    '.und-sim__t{margin:0!important;font-family:Montserrat,sans-serif!important;font-size:14px!important;font-weight:500!important;letter-spacing:.5px!important;text-transform:uppercase!important;color:#111!important}',
    '.und-sim__n{display:flex;gap:6px}',
    '.und-sim__n button{width:34px;height:34px;border:1px solid #ddd;border-radius:50%;background:#fff;color:#111;font-size:16px;line-height:1;cursor:pointer}',
    '.und-sim__l{display:flex;gap:2px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;scrollbar-width:none}',
    '.und-sim__l::-webkit-scrollbar{display:none}',
    '.und-sim__c{flex:0 0 calc((100% - 8px)/5);scroll-snap-align:start;color:#111;text-decoration:none!important}',
    '.und-sim__c img{display:block;width:100%;aspect-ratio:3/4;object-fit:cover;background:#f2f2f2}',
    '.und-sim__x{display:block;padding:10px 10px 0;font-size:11px;font-weight:500;letter-spacing:.4px;text-transform:uppercase;line-height:1.3}',
    '.und-sim__p{display:block;padding:3px 10px 0;font-size:11px;color:#666}',
    '@media(max-width:959px){.und-sim{margin-top:-18px}.und-sim__c{flex-basis:44%}.und-sim__n{display:none}}'
  ].join('');

  function precio(n) { return '$' + Math.round(n).toLocaleString('es-AR'); }

  function elegir(todos, actual) {
    var yo = todos.filter(function (p) { return p.id === actual; })[0];
    if (!yo) return [];
    var grupo = window.undGrupoDe ? window.undGrupoDe(yo.tipo) : null;
    var otros = todos.filter(function (p) { return p.id !== actual; });
    function mezclar(a) { return a.sort(function () { return Math.random() - .5; }); }
    var out = [];
    [
      function (p) { return p.tipo === yo.tipo; },
      function (p) { return p.cat === yo.cat; },
      function (p) { return grupo && window.undGrupoDe(p.tipo) === grupo; }
    ].forEach(function (f) {
      mezclar(otros.filter(function (p) { return f(p) && out.indexOf(p) < 0; })).forEach(function (p) { if (out.length < 10) out.push(p); });
    });
    return out;
  }

  function poner() {
    var seccion = document.querySelector('section.product-vip');
    var input = document.querySelector('input[name="product"]');
    if (!seccion || !input || typeof window.undProductos !== 'function') return false;
    if (document.querySelector('.und-sim')) return true;
    var actual = +input.value;
    window.undProductos().then(function (todos) {
      if (document.querySelector('.und-sim')) return;
      var lista = elegir(todos, actual);
      if (!lista.length) return;
      if (!document.getElementById('und-sim-css')) {
        var s = document.createElement('style');
        s.id = 'und-sim-css';
        s.textContent = css;
        document.head.appendChild(s);
      }
      var d = document.createElement('div');
      d.className = 'und-sim';
      d.innerHTML = '<div class="und-sim__h"><h2 class="und-sim__t">Artículos similares</h2>' +
        '<div class="und-sim__n"><button type="button" aria-label="Anterior">&#8249;</button><button type="button" aria-label="Siguiente">&#8250;</button></div></div>' +
        '<div class="und-sim__l"></div>';
      var l = d.querySelector('.und-sim__l');
      lista.forEach(function (p) {
        var hay = p.stock.filter(function (s) { return s.hay; });
        var a = document.createElement('a');
        a.className = 'und-sim__c';
        a.href = p.link;
        a.innerHTML = '<img loading="lazy" alt="" src="' + p.img + '"><span class="und-sim__x"></span><span class="und-sim__p">' +
          precio(Math.min.apply(null, hay.map(function (s) { return s.precio; }))) + '</span>';
        a.querySelector('.und-sim__x').textContent = p.nombre;
        l.appendChild(a);
      });
      var b = d.querySelectorAll('.und-sim__n button');
      b[0].onclick = function () { l.scrollBy({ left: -l.clientWidth * .8 }); };
      b[1].onclick = function () { l.scrollBy({ left: l.clientWidth * .8 }); };
      seccion.after(d);
    });
    return true;
  }

  var intentos = 40;
  (function esperar() {
    if (!poner() && --intentos) setTimeout(esperar, 250);
  })();
})();

/* UNDER - Colores en la ficha de producto: cada color es un producto aparte (mismo nombre, cambia la última palabra).
   Muestra los colores arriba del talle; al elegir otro aparece una tarjeta con su foto, talles con stock y
   "Agregar al carrito", sin salir de la página. */
(function () {
  var COLORES = {
    natural: '#e8e1d2', beige: '#cdb99a', gris: '#8e9296', negro: '#111111', negra: '#111111', blanco: '#ffffff', blanca: '#ffffff',
    marron: '#6b4a34', verde: '#3f5a43', azul: '#27406b', celeste: '#9cc3e0', bordo: '#6d1f2b', rojo: '#b3262b', topo: '#8b7d72',
    sage: '#9caf94', crema: '#f1e8d2', camel: '#b88a55', arena: '#d8c7a3', oliva: '#6b6b3a', rosa: '#e6b4bd', naranja: '#d9732b',
    amarillo: '#e4c33c', celestes: '#9cc3e0', khaki: '#a89c6e', chocolate: '#4a2f22', oxido: '#a0522d'
  };
  var css = [
    '.und-col{margin:18px 0 6px;font-family:"Work Sans",sans-serif}',
    '.und-col__l{margin:0 0 14px;font-size:14px;font-weight:400;color:#111}',
    '.und-col__s{display:flex;flex-wrap:wrap;gap:14px}',
    '.und-col__s button{position:relative;width:20px;height:20px;padding:0;border:1px solid rgba(0,0,0,.12);border-radius:0;cursor:pointer;background-size:cover;background-position:center}',
    '.und-col__s button.on::after{content:"";position:absolute;left:0;right:0;bottom:-7px;height:1px;background:#111}',
    '.und-col__p{display:flex;gap:14px;margin-top:14px;padding:14px;border:1px solid #e5e5e5;border-radius:12px;background:#fff}',
    '.und-col__p img{width:72px;height:96px;object-fit:cover;background:#f2f2f2;flex:0 0 72px}',
    '.und-col__d{flex:1;min-width:0}',
    '.und-col__n{display:block;font-size:12px;font-weight:500;letter-spacing:.4px;text-transform:uppercase;color:#111;text-decoration:none}',
    '.und-col__pr{display:block;margin:3px 0 10px;font-size:12px;color:#666}',
    '.und-col__t{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}',
    '.und-col__t button{min-width:36px;height:32px;padding:0 8px;border:1px solid #d6d6d6;border-radius:2px;background:#fff;font:400 12px "Work Sans",sans-serif;color:#111;cursor:pointer}',
    '.und-col__t button.on{border-color:#111;box-shadow:inset 0 0 0 1px #111}',
    '.und-col__t button:disabled{opacity:.35;text-decoration:line-through;cursor:default}',
    '.und-col__a{height:40px;padding:0 18px;border:0;border-radius:6px;background:#18834A;color:#fff;font:600 11px "Work Sans",sans-serif;letter-spacing:1px;text-transform:uppercase;cursor:pointer}',
    '.und-col__a:disabled{opacity:.5;cursor:default}',
    '.und-col__m{margin-top:8px;font-size:11px;color:#c0392b}',
    // Celular: fila de colores dentro de la barra fija de abajo (la arma el script de Etiquetas HTML).
    '@media(max-width:959px){.und-bar .und-bc{justify-content:flex-start;align-items:center;gap:12px}',
    '.und-bar .und-bc a{position:relative;display:block;width:20px;height:20px;border:1px solid rgba(0,0,0,.12);background-size:cover;background-position:center}',
    '.und-bar .und-bc a.on::after{content:"";position:absolute;left:0;right:0;bottom:-6px;height:1px;background:#111}',
    '.und-bar .und-bc span{margin-right:4px;font-size:13px;font-weight:500;color:#111;text-transform:none;letter-spacing:0}',
    'body:has(.und-bar.on .und-bc) .chat{transform:translateY(-124px)}',
    'body:has(.und-bar.pick .und-bc) .chat{transform:translateY(-212px)}}'
  ].join('');

  window.undColores = COLORES;
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  // Separa "Bermuda Sastrera Noma gris topo" en base ("bermuda sastrera noma") y color ("gris topo").
  // Los colores son palabras finales conocidas (hasta 3). Sin color en el nombre, el color es "Original".
  var VOCAB = Object.keys(COLORES).concat(['oxido', 'oscuro', 'claro', 'militar', 'lavado', 'lavada']);
  function partes(n) {
    var w = String(n).trim().split(/\s+/);
    var k = w.length;
    while (k > 1 && w.length - k < 3 && VOCAB.indexOf(norm(w[k - 1])) >= 0) k--;
    return { base: norm(w.slice(0, k).join(' ')), color: w.slice(k).join(' ') };
  }
  function hexDe(c) {
    var n = norm(c);
    return COLORES[n] || COLORES[n.split(' ').pop()] || COLORES[n.split(' ')[0]];
  }
  window.undPartes = partes;
  window.undHex = hexDe;
  function base(n) { return partes(n).base; }
  function color(n) { return partes(n).color || 'Original'; }
  function precio(n) { return '$' + Math.round(n).toLocaleString('es-AR'); }

  function agregar(p, s, btn, msg) {
    btn.disabled = true;
    var x = new XMLHttpRequest();
    x.open('POST', '/v4/cart/add');
    x.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded; charset=UTF-8');
    x.setRequestHeader('X-CSRF-TOKEN', window.csrf_token);
    x.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    x.onload = function () {
      var r = {};
      try { r = JSON.parse(x.responseText); } catch (e) {}
      btn.disabled = false;
      if (x.status === 200 && r.data && typeof window.build_cart === 'function') {
        msg.textContent = '';
        window.build_cart(r.data, false, []);
        try { UIkit.offcanvas('#cart-sidenav').show(); } catch (e) {}
      } else {
        msg.textContent = (r.message && r.message.description) || 'No se pudo agregar. Probá de nuevo.';
      }
    };
    x.onerror = function () { btn.disabled = false; msg.textContent = 'No se pudo agregar. Probá de nuevo.'; };
    x.send('product=' + p.id + '&stock=' + s.id + '&atributos-0=' + encodeURIComponent(s.talle) + '&quantity=1');
  }

  function tarjeta(p) {
    var d = document.createElement('div');
    d.className = 'und-col__p';
    var hay = p.stock.filter(function (s) { return s.hay; });
    d.innerHTML = '<a href="' + p.link + '"><img alt="" src="' + p.img + '"></a><div class="und-col__d">' +
      '<a class="und-col__n" href="' + p.link + '"></a><span class="und-col__pr"></span><div class="und-col__t"></div>' +
      '<button type="button" class="und-col__a" disabled>Agregar al carrito</button><div class="und-col__m"></div></div>';
    d.querySelector('.und-col__n').textContent = p.nombre;
    d.querySelector('.und-col__pr').textContent = hay.length ? precio(Math.min.apply(null, hay.map(function (s) { return s.precio; }))) : 'Sin stock';
    var sel = null;
    var btn = d.querySelector('.und-col__a');
    var msg = d.querySelector('.und-col__m');
    var tl = d.querySelector('.und-col__t');
    p.stock.forEach(function (s) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = s.talle;
      b.disabled = !s.hay;
      b.onclick = function () {
        [].forEach.call(tl.children, function (o) { o.classList.remove('on'); });
        b.classList.add('on');
        sel = s;
        btn.disabled = false;
        msg.textContent = '';
      };
      tl.appendChild(b);
    });
    btn.onclick = function () { if (sel) agregar(p, sel, btn, msg); };
    return d;
  }

  function poner() {
    var form = document.querySelector('section.product-vip form');
    var input = document.querySelector('input[name="product"]');
    var campo = form && form.querySelector('.field--atributos-0');
    if (!form || !input || !campo || typeof window.undProductos !== 'function') return false;
    if (document.querySelector('.und-col')) return true;
    var actual = +input.value;
    window.undProductos().then(function (todos) {
      if (document.querySelector('.und-col')) return;
      var yo = todos.filter(function (p) { return p.id === actual; })[0];
      if (!yo) return;
      var lista = todos.filter(function (p) { return p.cat === yo.cat && base(p.nombre) === base(yo.nombre); });
      if (lista.length < 2) return;
      if (!document.getElementById('und-col-css')) {
        var st = document.createElement('style');
        st.id = 'und-col-css';
        st.textContent = css;
        document.head.appendChild(st);
      }
      var w = document.createElement('div');
      w.className = 'und-col';
      w.innerHTML = '<p class="und-col__l"></p><div class="und-col__s"></div><div class="und-col__slot"></div>';
      var etiqueta = w.querySelector('.und-col__l');
      var fila = w.querySelector('.und-col__s');
      var slot = w.querySelector('.und-col__slot');
      etiqueta.textContent = color(yo.nombre);
      lista.forEach(function (p) {
        var b = document.createElement('button');
        b.type = 'button';
        b.title = color(p.nombre);
        b.setAttribute('aria-label', color(p.nombre));
        var hex = hexDe(color(p.nombre));
        if (hex) b.style.backgroundColor = hex; else b.style.backgroundImage = 'url(' + p.img + ')';
        if (p.id === actual) b.classList.add('on');
        b.onclick = function () {
          [].forEach.call(fila.children, function (o) { o.classList.remove('on'); });
          b.classList.add('on');
          slot.innerHTML = '';
          etiqueta.textContent = color(p.nombre);
          if (p.id !== actual) slot.appendChild(tarjeta(p));
        };
        fila.appendChild(b);
      });
      campo.closest('.uk-grid-small').before(w);

      function enBarra() {
        var b = document.querySelector('.und-bar');
        if (!b || b.querySelector('.und-bc')) return;
        var btn = [].filter.call(b.children, function (e) { return e.tagName === 'BUTTON'; })[0];
        if (!btn) return;
        var r = document.createElement('div');
        r.className = 'und-bc';
        var n = document.createElement('span');
        n.textContent = color(yo.nombre);
        r.appendChild(n);
        lista.forEach(function (p) {
          var a = document.createElement('a');
          a.href = p.link;
          a.title = color(p.nombre);
          a.setAttribute('aria-label', color(p.nombre));
          var hex = hexDe(color(p.nombre));
          if (hex) a.style.backgroundColor = hex; else a.style.backgroundImage = 'url(' + p.img + ')';
          if (p.id === actual) a.className = 'on';
          r.appendChild(a);
        });
        btn.before(r);
      }
      enBarra();
      new MutationObserver(enBarra).observe(document.body, { childList: true, subtree: true });
    });
    return true;
  }

  var intentos = 40;
  (function esperar() {
    if (!poner() && --intentos) setTimeout(esperar, 250);
  })();
})();

/* UNDER - Colores en las tarjetas de producto (categorías, inicio): cuadraditos de color debajo de los precios.
   Al tocar un color cambia en el lugar la foto, el nombre, el precio y el link de la tarjeta. */
(function () {
  var css = [
    '.und-cs{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin:12px 0 6px}',
    '.und-cs button{position:relative;width:14px;height:14px;padding:0;border:1px solid rgba(0,0,0,.15);border-radius:0;cursor:pointer;background-size:cover;background-position:center}',
    '.und-cs button.on::after{content:"";position:absolute;left:0;right:0;bottom:-5px;height:1px;background:#111}'
  ].join('');

  // Tarjetas del listado (categorías) y del inicio: mismo armado, cambia el prefijo de las clases.
  var TARJETAS = '.products-feed__product-wrapper, .block-products-feed__product-wrapper';
  function nrm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function bas(n) { return window.undPartes(n).base; }
  function col(n) { return window.undPartes(n).color || 'Original'; }
  function fmt(n) { return '$' + n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function num(t) {
    var m = String(t || '').match(/\$\s*([\d.]+(?:,\d+)?)/);
    return m ? parseFloat(m[1].replace(/\./g, '').replace(',', '.')) : NaN;
  }

  // El texto de cuotas de la plantilla dice "6 cuotas sin interés" para todo: se reemplaza según el monto (6 cuotas solo desde $200.000).
  function ajustarCuotas(card) {
    if (card.__undQ) return;
    var el = card.querySelector('[class*="__product-additional"]');
    var m = el && el.textContent.match(/(\d+)\s*cuotas[^$]*\$\s*([\d.]+(?:,\d+)?)/);
    if (!m) return;
    card.__undQ = true;
    el.textContent = window.undCuotas(+m[1] * num('$' + m[2])).plano;
  }

  function armar(card, todos) {
    ajustarCuotas(card);
    if (card.__und) return;
    var link = card.querySelector('a[class*="__product-link"]');
    var media = card.querySelector('[class*="__product-media"]');
    if (!link || !media) return;
    var path = new URL(link.getAttribute('href'), location.href).pathname.replace(/\/$/, '');
    var yo = todos.filter(function (p) { return p.link === path; })[0];
    if (!yo) return;
    var lista = todos.filter(function (p) { return p.cat === yo.cat && bas(p.nombre) === bas(yo.nombre); });
    card.__und = true;
    if (lista.length < 2) return;

    var nombre = card.querySelector('[class*="__product-name"]');
    var precio = card.querySelector('[class*="__product-price"]');
    var cuotas = card.querySelector('[class*="__product-additional"]');
    var transf = card.querySelector('[class*="__product-tranfer-discount"]');
    var imgOrig = link.querySelector('img');
    var nameEl = nombre && (nombre.querySelector('a') || nombre);
    var o = {
      media: [].slice.call(media.childNodes),
      nombre: nameEl && nameEl.textContent,
      href: nameEl && nameEl.getAttribute && nameEl.getAttribute('href'),
      precio: precio && precio.innerHTML,
      cuotas: cuotas && cuotas.innerHTML,
      transf: transf && transf.innerHTML
    };
    var p0 = num(precio && precio.textContent), t0 = num(transf && transf.textContent);
    var razon = p0 && t0 ? t0 / p0 : 0;
    var nCuotas = cuotas ? (cuotas.textContent.match(/(\d+)\s*cuotas/) || [])[1] : null;

    function poner(p) {
      if (p.id === yo.id) {
        media.replaceChildren.apply(media, o.media);
        if (nameEl) { nameEl.textContent = o.nombre; if (o.href) nameEl.setAttribute('href', o.href); }
        if (precio) precio.innerHTML = o.precio;
        if (cuotas) cuotas.innerHTML = o.cuotas;
        if (transf) transf.innerHTML = o.transf;
        return;
      }
      var a = document.createElement('a');
      a.className = link.className;
      a.href = p.link;
      var im = document.createElement('img');
      im.className = imgOrig ? imgOrig.className : '';
      im.alt = '';
      im.src = p.img;
      a.appendChild(im);
      media.replaceChildren(a);
      if (nameEl) { nameEl.textContent = p.nombre; if (o.href) nameEl.setAttribute('href', p.link); }
      var hay = p.stock.filter(function (s) { return s.hay; });
      var min = Math.min.apply(null, hay.map(function (s) { return s.precio; }));
      if (precio) precio.textContent = fmt(min);
      if (cuotas && nCuotas) cuotas.textContent = window.undCuotas(min).plano;
      if (transf && razon) {
        var fuerte = transf.querySelector('strong');
        if (fuerte) fuerte.textContent = fmt(min * razon); else transf.textContent = fmt(min * razon) + ' con transferencia';
      }
    }

    var fila = document.createElement('div');
    fila.className = 'und-cs';
    lista.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.title = col(p.nombre);
      b.setAttribute('aria-label', col(p.nombre));
      var hex = window.undHex(col(p.nombre));
      if (hex) b.style.backgroundColor = hex; else b.style.backgroundImage = 'url(' + p.img + ')';
      if (p.id === yo.id) b.classList.add('on');
      function elegir() {
        if (b.classList.contains('on')) return;
        [].forEach.call(fila.children, function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        poner(p);
      }
      b.onmouseenter = elegir;
      b.onclick = function (e) {
        e.preventDefault();
        e.stopPropagation();
        location.assign(p.link);
      };
      fila.appendChild(b);
    });
    var ancla = transf || cuotas || precio || nombre;
    if (ancla) ancla.after(fila);
  }

  function correr() {
    if (typeof window.undProductos !== 'function') return;
    var tarjetas = document.querySelectorAll(TARJETAS);
    if (!tarjetas.length) return;
    if (!document.getElementById('und-cs-css')) {
      var st = document.createElement('style');
      st.id = 'und-cs-css';
      st.textContent = css;
      document.head.appendChild(st);
    }
    window.undProductos().then(function (todos) {
      [].forEach.call(document.querySelectorAll(TARJETAS), function (c) { armar(c, todos); });
    });
  }

  var t = null;
  function programar() { clearTimeout(t); t = setTimeout(correr, 300); }
  var intentos = 40;
  (function esperar() {
    if (typeof window.undProductos === 'function') {
      correr();
      new MutationObserver(programar).observe(document.body, { childList: true, subtree: true });
    } else if (--intentos) setTimeout(esperar, 250);
  })();
})();

/* UNDER - Checkout: "Completá tu look" debajo de "Mi compra". El checkout no tiene el carrito lateral, así que
   los productos del carrito se piden a /v4/cart y, al añadir una prenda, se recarga la página para que el resumen se actualice. */
(function () {
  var css = [
    '.und-look--co{box-sizing:border-box;width:auto;display:block!important;margin-top:0!important;padding:20px 26px 24px!important;border:0!important;border-top:1px solid #eee!important;border-radius:0;background:transparent;list-style:none}',
    '.und-look--co .und-look__t{margin:0 0 6px;font:600 14px Montserrat,sans-serif;letter-spacing:.2px;text-transform:none;color:#111}',
    '.und-look--co .und-look__i{gap:14px;padding:14px 0;border-bottom:1px solid #f0f0f0}',
    '.und-look--co .und-look__i img{width:64px;height:84px;flex:0 0 64px;border-radius:6px}',
    '.und-look--co .und-look__n{font:500 12px "Work Sans",sans-serif;letter-spacing:.3px;color:#111!important}',
    '.uk-offcanvas .und-look--co{border:0!important;border-top:1px solid #eee!important;border-radius:0;margin-top:0!important}',
    '.und-look--co .und-look__p{margin-top:4px;font-size:12px}',
    '.und-look--co .und-look__b{height:34px;padding:0 16px;border-radius:999px;font-size:10px}',
    '.und-look--co .und-look__s button{border-radius:999px;min-width:38px}'
  ].join('');

  // El resumen aparece dos veces: uno para pantallas grandes y otro dentro del panel "Ver mi compra" del celular.
  function poner() {
    var conts = [].filter.call(document.querySelectorAll('.checkout__detail-container'), function (e) { return !e.__undCo; });
    if (!conts.length || typeof window.undLookPanel !== 'function') return false;
    conts.forEach(function (e) { e.__undCo = true; });
    fetch('/v4/cart', { headers: { 'X-CSRF-TOKEN': window.csrf_token, 'X-Requested-With': 'XMLHttpRequest' } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var prods = (j.data && j.data.productos) || {};
        var ids = Object.keys(prods).map(function (k) { return prods[k].id; });
        if (!ids.length) return;
        window.undAlAgregar = function () { location.reload(); };
        if (!document.getElementById('und-co-css')) {
          var s = document.createElement('style');
          s.id = 'und-co-css';
          s.textContent = css;
          document.head.appendChild(s);
        }
        conts.forEach(function (cont) {
          window.undLookPanel(ids).then(function (el) {
            if (!el) return;
            var cs = getComputedStyle(cont);
            el.classList.add('und-look--co');
            el.style.setProperty('margin-left', cs.marginLeft, 'important');
            el.style.setProperty('margin-right', cs.marginRight, 'important');
            cont.after(el);
          });
        });
      })
      .catch(function () {});
    return true;
  }

  var intentos = 60;
  (function esperar() {
    if (!/^\/checkout/.test(location.pathname)) return;
    if (!poner() && --intentos) setTimeout(esperar, 250);
  })();
})();

/* UNDER - Carrito vacío: el botón "Volver a la tienda" lleva al inicio (por defecto solo cerraba el panel). */
(function () {
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('#cart-sidenav .cart-sidenav__button-link');
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    location.assign('/');
  }, true);
})();

/* UNDER - Cartel "¡Agregado al carrito!" (#und-toast, lo arma el script de Etiquetas HTML): suma el total del carrito
   y un botón gris "VER CARRITO" que abre el carrito lateral. */
(function () {
  var st = document.createElement('style');
  st.textContent =
    '#und-toast{flex-wrap:wrap;width:340px;padding:16px;border-radius:2px}' +
    '#und-toast img+div{flex:1;min-width:0;padding-right:22px}' +
    '#und-toast .v{display:none}' +
    '#und-toast .und-tot{flex:0 0 100%;display:flex;justify-content:space-between;margin-top:14px;padding-top:12px;border-top:1px solid #e5e5e5;font-size:14px;font-weight:700;color:#111}' +
    '#und-toast .und-btn{flex:0 0 100%;box-sizing:border-box;margin-top:12px;padding:12px;background:#2e6044;color:#fff;border-radius:8px;text-align:center;font-size:12px;letter-spacing:.14em;text-transform:uppercase;cursor:pointer;transition:background .2s}' +
    '#und-toast .und-btn:hover{background:#1f4530}' +
    '@media(max-width:639px){#und-toast{width:auto}}';
  document.head.appendChild(st);

  function aumentar(e) {
    var tot = document.createElement('div');
    tot.className = 'und-tot';
    tot.innerHTML = '<span>Total</span><span></span>';
    var btn = document.createElement('div');
    btn.className = 'und-btn';
    btn.textContent = 'Ver carrito';
    btn.onclick = function () { var v = e.querySelector('.v'); if (v) v.click(); };
    e.appendChild(tot);
    e.appendChild(btn);
    fetch('/v4/cart', { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var ps = Object.keys(j.data.productos).map(function (k) { return j.data.productos[k]; });
        var n = 0, t = 0;
        ps.forEach(function (p) { n += +p.cantidad || 0; t += (+p.cantidad || 0) * (+p.precio_unitario || 0); });
        tot.firstChild.textContent = 'Total (' + n + (n === 1 ? ' producto' : ' productos') + '):';
        tot.lastChild.textContent = '$' + Math.round(t).toLocaleString('es-AR');
      })
      .catch(function () { tot.style.display = 'none'; });
  }

  new MutationObserver(function () {
    var e = document.getElementById('und-toast');
    if (e && !e.querySelector('.und-tot')) aumentar(e);
  }).observe(document.documentElement, { childList: true, subtree: true });
})();

/* UNDER - Carrito lateral: "Iniciá el pago con:" con dos tarjetas (tarjeta / transferencia en verde, con el ahorro).
   Las dos funcionan como el botón "Iniciar compra" original, que queda oculto. La línea "O $X con Transferencia" se oculta
   porque la tarjeta de transferencia ya la dice. */
(function () {
  var st = document.createElement('style');
  st.textContent =
    '.cart-sidenav__item.und-trf{display:none!important}' +
    '.und-pay ~ .cart-sidenav__item--button-area .und-ini{display:none!important}' +
    '.cart-sidenav__item.und-pay{display:block!important;list-style:none;padding:6px 0 0!important}' +
    '.und-pay__h{margin:0 0 8px;font-size:11px;font-weight:600;letter-spacing:.18em;text-transform:uppercase;color:#555}' +
    '.und-pc{display:block;box-sizing:border-box;margin:0 0 10px;padding:14px 16px;border:1.5px solid #111;border-radius:14px;background:#fff!important;color:#111!important;cursor:pointer;transition:transform .15s,box-shadow .15s}' +
    '.und-pc:hover{transform:translateY(-1px);box-shadow:0 6px 16px rgba(0,0,0,.15)}' +
    '.und-pc__r{display:flex;justify-content:space-between;align-items:center;gap:10px}' +
    '.und-pc__t{display:block;font-size:15px;font-weight:700;letter-spacing:.04em;text-transform:uppercase}' +
    '.und-pc__p{font-size:24px;font-weight:700;line-height:1.1;text-align:right}' +
    '.und-pc__p s{display:block;font-size:12px;font-weight:500;opacity:.7}' +
    '.und-pc__s{display:block;margin-top:2px;font-size:12px;opacity:.8}' +
    '.und-pc__s b{opacity:1}' +
    '.und-pc__g{display:flex;justify-content:space-between;margin-top:12px;padding-top:11px;border-top:1px solid rgba(128,128,128,.35);font-size:11px;font-weight:700;letter-spacing:.18em;text-transform:uppercase}' +
    '.und-pc--t{border-color:#2e6044;background:#2e6044!important;color:#fff!important}' +
    '.und-pc--t .und-pc__g{border-top-color:rgba(255,255,255,.35)}' +
    '.und-pc__b{display:inline-block;margin-left:6px;padding:2px 7px;border-radius:5px;background:rgba(255,255,255,.22);font-size:11px;font-weight:700;letter-spacing:0;vertical-align:middle}';
  document.head.appendChild(st);

  function num(s) { return +(s || '').replace(/[^\d,]/g, '').replace(',', '.') || 0; }
  function money(n) { return '$' + Math.round(n).toLocaleString('es-AR'); }

  function armar() {
    var ul = document.querySelector('.cart-sidenav__content');
    if (!ul || ul.querySelector('.und-pay')) return;
    var precios = ul.querySelectorAll('.cart-sidenav__detail-price');
    var btn = [].filter.call(ul.querySelectorAll('.cart-sidenav__item--button-area button'), function (b) { return /iniciar compra/i.test(b.textContent); })[0];
    if (!precios.length || !btn) return;
    btn.classList.add('und-ini');
    var sub = num(precios[0].textContent);
    var total = num(precios[precios.length - 1].textContent);
    var k = +window.transfer_discount || 0;
    var ahorro = sub * k / 100;
    var cq = window.undCuotas(total);
    var cuotasTxt = cq.html + (cq.nota ? '<br>' + cq.nota : '');

    var li = document.createElement('li');
    li.className = 'cart-sidenav__item und-pay';
    var html = '<p class="und-pay__h">Iniciá el pago con:</p>' +
      '<div class="und-pc" data-k="t"><div class="und-pc__r"><div><span class="und-pc__t">Pago con tarjeta</span>' +
      '<span class="und-pc__s">' + cuotasTxt + '</span></div>' +
      '<div class="und-pc__p">' + money(total) + '</div></div>' +
      '<div class="und-pc__g"><span>Iniciar compra</span><span>→</span></div></div>';
    if (k) {
      html += '<div class="und-pc und-pc--t" data-k="x"><div class="und-pc__r"><div><span class="und-pc__t">Transferencia<span class="und-pc__b">-' + k + '%</span></span>' +
        '<span class="und-pc__s">Ahorrás <b>' + money(ahorro) + '</b> · elegila en «Pago»</span></div>' +
        '<div class="und-pc__p"><s>' + money(total) + '</s>' + money(total - ahorro) + '</div></div>' +
        '<div class="und-pc__g"><span>Iniciar compra</span><span>→</span></div></div>';
    }
    li.innerHTML = html;
    [].forEach.call(li.querySelectorAll('.und-pc'), function (c) {
      c.onclick = function () { btn.click(); };
    });
    btn.closest('li').before(li);
  }

  new MutationObserver(armar).observe(document.documentElement, { childList: true, subtree: true });
  armar();
})();

/* UNDER - Ficha de producto: bloque de precios ordenado (precio final, MEJOR PRECIO por transferencia, cuotas, retiro y envío gratis).
   Lee los datos de los elementos nativos de la plantilla (que quedan ocultos pero siguen actualizándose al cambiar de talle). */
(function () {
  var st = document.createElement('style');
  st.textContent =
    '#und-pp~.product-vip__price,#und-pp~.product-vip__show-payment-offers-discount,#und-pp~.product-vip__payment-offers-container{display:none!important}' +
    '#und-pp{margin:12px 0 18px;color:#111}' +
    '.product-vip__fields .under-beneficios{display:none!important}' +
    '#und-pp .l{font-size:14px;color:#555}#und-pp .l b{margin-left:4px;color:#111}' +
    '#und-pp .bd{display:inline-block;margin-top:8px;padding:3px 9px;border-radius:3px;background:#2e6044;color:#fff;font-size:11px;font-weight:800;letter-spacing:.07em}' +
    '#und-pp .r{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 12px;margin-top:2px}' +
    '#und-pp .big{font:800 40px/1.15 Montserrat,sans-serif;letter-spacing:-.5px;color:#111}' +
    '#und-pp .off{font-size:16px;font-weight:700;color:#2e6044}' +
    '#und-pp .s{margin-top:2px;font-size:13px;color:#444}#und-pp .s b{color:#2e6044}' +
    '#und-pp .c{margin-top:12px;padding-top:12px;border-top:1px solid #e8e8e8;font-size:13px;color:#444}#und-pp .c b{color:#111}#und-pp .c small{display:block;margin-top:2px;font-size:12px;color:#777}' +
    '#und-pp .pay{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}' +
    '#und-pp .pay span{display:flex;align-items:center;justify-content:center;width:46px;height:30px;border:1px solid #e3e3e3;border-radius:6px;background:#fff}' +
    '#und-pp .pay img{max-width:34px;max-height:20px;width:auto;height:auto}' +
    '#und-pp .box{margin-top:14px;padding:2px 16px;border:1px solid #e3e3e3;border-radius:14px}' +
    '#und-pp .row{display:flex;align-items:flex-start;gap:12px;padding:13px 0;border-bottom:1px solid #eee;font-size:13px;line-height:1.4;color:#555}' +
    '#und-pp .row:last-child{border-bottom:0}' +
    '#und-pp .row svg{flex:0 0 22px;width:22px;height:22px;margin-top:1px;fill:none;stroke:#111;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}' +
    '#und-pp .row b{color:#2e6044}#und-pp .row b.k{color:#111}' +
    '#und-pp .wa{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:14px;padding:13px 16px;border:1.5px solid #2e6044;border-radius:10px;background:#fff;color:#2e6044;font:700 14px/1.2 "Work Sans",sans-serif;text-decoration:none}' +
    '#und-pp .wa:hover{background:#2e6044;color:#fff}#und-pp .wa svg{width:20px;height:20px;fill:currentColor}#und-pp .wa small{display:block;margin-top:3px;font-weight:500;font-size:12px}' +
    '@media(max-width:639px){#und-pp .big{font-size:34px}}';
  document.head.appendChild(st);

  var ICO_LOCAL = '<svg viewBox="0 0 24 24"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>';
  var ICO_TARJETA = '<svg viewBox="0 0 24 24"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/></svg>';
  var ICO_ENVIO ='<svg viewBox="0 0 24 24"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>';

  // Logos de los medios de pago que muestra "Ver cuotas y descuentos" (Mercado Pago: tarjetas, Maestro, Pago Fácil, Rapipago).
  var MEDIOS = [['visa', 'Visa'], ['mastercard', 'Mastercard'], ['maestro', 'Maestro'], ['cabal', 'Cabal'], ['pagofacil', 'Pago Fácil'], ['rapipago', 'Rapipago']];

  function num(s) { return +(String(s || '').replace(/[^\d,]/g, '').replace(',', '.')) || 0; }
  function money(n) { return '$' + Math.round(n).toLocaleString('es-AR'); }

  var ultimo = '', programado = false;
  function render() {
    programado = false;
    var precio = document.querySelector('.product-vip__price');
    var valor = document.querySelector('.product-vip__price-value');
    if (!precio || !valor) return;
    // Con precio tachado el valor trae "<del>viejo</del> actual": hay que leer solo el actual.
    var vc = valor.cloneNode(true);
    [].forEach.call(vc.querySelectorAll('del,s'), function (d) { d.remove(); });
    var lista = num(vc.textContent);
    var fin = num((document.querySelector('.final-price') || {}).textContent);
    if (!lista) return;
    var conTransf = fin > 0 && fin < lista;
    var cuo = (document.querySelector('.product-vip__promo-installments-value') || document.querySelector('.product-vip__promo-installments') || {}).textContent || '';
    var m = cuo.match(/(\d+)\s*cuotas?[^$]*\$\s*([\d.,]+)/i);
    var anuncio = (document.querySelector('.header-announcement__text') || {}).textContent || '';
    // Los mensajes de la barra se pegan sin espacio ("$99.999" + "3 CUOTAS..."): hay que leer solo miles con punto, no cualquier dígito que siga.
    var g = anuncio.match(/GRATIS DESDE \$(\d{1,3}(?:\.\d{3})*)/i);
    var umbral = g ? num(g[1].replace(/\./g, '')) : 0;
    var key = [lista, fin, m ? m[1] + m[2] : '', umbral].join('|');
    var el = document.getElementById('und-pp');
    if (el && key === ultimo) return;
    if (!el) {
      el = document.createElement('div');
      el.id = 'und-pp';
      precio.before(el);
    }
    ultimo = key;
    var pct = conTransf ? Math.round((1 - fin / lista) * 100) : 0;
    var h = '<div class="l">Precio final <b>' + money(lista) + '</b></div>';
    if (conTransf) {
      h += '<span class="bd">' + (window.undBF && window.undBF.activo() ? 'BLACK FRIDAY' : 'MEJOR PRECIO') + '</span>' +
        '<div class="r"><span class="big">' + money(fin) + '</span><span class="off">' + pct + '% OFF</span></div>' +
        '<div class="s">por transferencia · ahorrás <b>' + money(lista - fin) + '</b></div>';
    }
    h += '<div class="pay">' + MEDIOS.map(function (x) {
      return '<span><img src="https://dk0k1i3js6c49.cloudfront.net/applications/logos/payment-icons/' + x[0] + '.png" alt="' + x[1] + '" loading="lazy"></span>';
    }).join('') + '</div>';
    h += '<div class="box"><div class="row">' + ICO_LOCAL + '<div><b>Retirá gratis en Mar del Plata</b><br>Rawson 1550 · listo 24 hs después del pago</div></div>';
    if (m) {
      var cq = window.undCuotas(lista);
      h += '<div class="row">' + ICO_TARJETA + '<div>' + cq.html + (cq.nota ? '<br>' + cq.nota : '') + '</div></div>';
    }
    if (umbral) {
      h += '<div class="row">' + ICO_ENVIO + '<div>' + (lista >= umbral
        ? '<b>¡Tenés envío gratis!</b> a domicilio en este producto'
        : '<b>Envío gratis</b> a domicilio desde <b class="k">' + money(umbral) + '</b> · te faltan <b class="k">' + money(umbral - lista) + '</b>') + '</div></div>';
    }
    h += '</div>';
    // Compra por WhatsApp en todas las fichas: evita el formulario del checkout (DNI y domicilio) cuando alguien prefiere coordinar por mensaje.
    {
      var tit = ((document.querySelector('.product-vip__title') || {}).textContent || 'este producto').replace(/\s+/g, ' ').trim();
      var msj = 'Hola! Quiero comprar: ' + tit + '. ¿Me confirmás talle disponible y cómo pago?';
      h += '<a class="wa" href="https://wa.me/5492233040391?text=' + encodeURIComponent(msj) + '" target="_blank" rel="noopener">' +
        '<svg viewBox="0 0 24 24"><path d="M4 3h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-5 4V4a1 1 0 0 1 1-1z"/></svg>' +
        '<span>Comprar por WhatsApp<small>Coordinás por mensaje' + (conTransf ? ' · ' + pct + '% OFF por transferencia' : '') + '</small></span></a>';
    }
    el.innerHTML = h;
  }

  new MutationObserver(function () {
    if (programado) return;
    programado = true;
    requestAnimationFrame(render);
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  render();
})();

/* UNDER - Inicio: fila de reels de Instagram (embed oficial de Instagram) debajo del carrusel principal.
   Para agregar o quitar un reel: editar la lista REELS (es el código que va después de /reel/ en el link). El reel
   arranca silenciado y suena al primer toque en el ▶ (lo decide el navegador). Cada reel carga recién cuando llega a la pantalla. */
(function () {
  if (location.pathname !== '/') return;
  var REELS = ['DeFxAqWg7TC', 'Dd6rMXWycwM', 'DcHuaMhA0AX', 'Db1Sy3zykHF', 'DbjmdyxABJh', 'DXnRLxJAG4T', 'DcMvChthI52', 'DdCBJvCy-9R'];
  var PERFIL = 'https://www.instagram.com/under.ind_/';
  var ALTO = 597; // alto que informa Instagram para un embed de 326 px de ancho

  var st = document.createElement('style');
  st.textContent =
    '.und-ig{max-width:1500px;margin:36px auto 28px;padding:0 16px}' +
    '.und-ig__h{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin:0 0 14px}' +
    '.und-ig__t{margin:0;font:700 22px/1.2 Montserrat,sans-serif;letter-spacing:.02em;text-transform:uppercase;color:#111}' +
    '.und-ig__s{display:block;margin-top:4px;font:400 13px "Work Sans",sans-serif;color:#555}' +
    '.und-ig__s a{color:#111;font-weight:600;text-decoration:underline}' +
    '.und-ig__n{display:none;gap:8px}' +
    '.und-ig__n button{width:38px;height:38px;border:1px solid #ccc;border-radius:50%;background:#fff;font-size:18px;line-height:1;cursor:pointer;color:#111}' +
    '.und-ig__n button:hover{background:#111;color:#fff}' +
    '.und-ig__k{display:flex;gap:16px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:10px;scrollbar-width:thin}' +
    '.und-ig__c{flex:0 0 326px;width:326px;min-height:' + ALTO + 'px;scroll-snap-align:start;border-radius:8px;background:#f3f3f3}' +
    '.und-ig__c iframe{display:block;width:326px;height:' + ALTO + 'px;border:0;border-radius:8px}' +
    '@media(min-width:960px){.und-ig__n{display:flex}}' +
    '@media(max-width:639px){.und-ig__t{font-size:18px}}';
  document.head.appendChild(st);

  function cargar(card) {
    if (card.__und) return;
    card.__und = true;
    var f = document.createElement('iframe');
    f.src = 'https://www.instagram.com/reel/' + card.dataset.id + '/embed/';
    f.title = 'Reel de Instagram de UNDER';
    f.setAttribute('allowfullscreen', '');
    f.setAttribute('scrolling', 'no');
    f.allow = 'autoplay; encrypted-media; fullscreen; clipboard-write';
    card.appendChild(f);
  }

  function armar() {
    if (document.querySelector('.und-ig')) return true;
    var ancla = document.querySelector('section.block-carrousel') || document.querySelector('section.block-products-feed');
    if (!ancla) return false;
    var sec = document.createElement('section');
    sec.className = 'und-ig';
    sec.innerHTML =
      '<div class="und-ig__h"><div><h2 class="und-ig__t">UNDER en Instagram</h2>' +
      '<span class="und-ig__s">Mirá las prendas en movimiento · <a href="' + PERFIL + '" target="_blank" rel="noopener">@under.ind_</a></span></div>' +
      '<div class="und-ig__n"><button type="button" aria-label="Anterior">‹</button><button type="button" aria-label="Siguiente">›</button></div></div>' +
      '<div class="und-ig__k"></div>';
    var pista = sec.querySelector('.und-ig__k');
    REELS.forEach(function (id) {
      var c = document.createElement('div');
      c.className = 'und-ig__c';
      c.dataset.id = id;
      pista.appendChild(c);
    });
    var bs = sec.querySelectorAll('.und-ig__n button');
    bs[0].onclick = function () { pista.scrollBy({ left: -342 * 2, behavior: 'smooth' }); };
    bs[1].onclick = function () { pista.scrollBy({ left: 342 * 2, behavior: 'smooth' }); };
    ancla.after(sec);

    var cards = [].slice.call(pista.children);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { cargar(e.target); io.unobserve(e.target); } });
      }, { rootMargin: '0px 400px 400px 400px' });
      cards.forEach(function (c) { io.observe(c); });
    } else {
      cards.forEach(cargar);
    }
    return true;
  }

  // Instagram avisa el alto real del reel: se ajusta cada tarjeta para que no quede barra de scroll ni espacio sobrante.
  window.addEventListener('message', function (e) {
    var h = '';
    try { h = new URL(e.origin).hostname; } catch (x) { return; }
    if (!/(^|\.)instagram\.com$/.test(h)) return;
    var d = e.data;
    try { if (typeof d === 'string') d = JSON.parse(d); } catch (x) { return; }
    if (!d || d.type !== 'MEASURE' || !d.details || !d.details.height) return;
    [].forEach.call(document.querySelectorAll('.und-ig__c iframe'), function (f) {
      if (f.contentWindow === e.source) {
        f.style.height = d.details.height + 'px';
        f.parentNode.style.minHeight = d.details.height + 'px';
      }
    });
  });

  var intentos = 0;
  (function reintentar() {
    try { if (armar() || ++intentos > 30) return; } catch (x) { return; }
    setTimeout(reintentar, 300);
  })();
})();

/* UNDER - Ficha de producto: banner negro con cuenta regresiva hasta las 15 h (hora de Argentina) de cada día:
   comprando antes se despacha el mismo día (envíos a todo el país; no promete entrega, solo despacho); de las 15 h a las 00 h no hay contador y dice que se despacha mañana mismo; a las 00 h vuelve a empezar. */
(function () {
  var HORA_CORTE = 15;
  var st = document.createElement('style');
  st.textContent =
    '.und-dsp{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 10px;margin:0 0 14px;padding:10px 14px;border-radius:14px;background:#d1241b;color:#fff}' +
    '.und-dsp__k{flex:0 0 100%;display:block;font-size:9px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:rgba(255,255,255,.8);white-space:nowrap}' +
    '.und-dsp__t{flex:1;min-width:0}' +
    '.und-dsp__m{display:block;font-size:13px;line-height:1.3}' +
    '.und-dsp__m b{font-size:13px;letter-spacing:.03em}' +
    '.und-dsp__c{display:flex;align-items:center;gap:3px;flex:0 0 auto}' +
    '.und-dsp__c i{min-width:30px;padding:6px 4px;border-radius:6px;background:#fff;color:#111;font:800 22px/1 Montserrat,sans-serif;font-style:normal;text-align:center}' +
    '.und-dsp__c u{text-decoration:none;font-weight:800;color:#fff}' +
    '.cart-sidenav__item.und-dsp-li{display:block!important;list-style:none;padding:10px 0!important}' +
    '.und-dsp-li .und-dsp{margin:0;color:#fff!important}.und-dsp-li .und-dsp__k{color:rgba(255,255,255,.8)!important}.und-dsp-li .und-dsp__c i{color:#111!important}.und-dsp-li .und-dsp__c u{color:#fff!important}' +
    '@media(max-width:639px){.und-dsp__c i{min-width:26px;font-size:19px}}';
  document.head.appendChild(st);

  function dos(n) { return (n < 10 ? '0' : '') + n; }

  function restante() {
    var ar = new Date(Date.now() - 3 * 3600 * 1000); // Argentina = UTC-3, sin horario de verano
    var corte = Date.UTC(ar.getUTCFullYear(), ar.getUTCMonth(), ar.getUTCDate(), HORA_CORTE);
    var hoy = ar.getTime() < corte;
    if (!hoy) corte += 24 * 3600 * 1000;
    return { ms: corte - ar.getTime(), hoy: hoy };
  }

  function pintar(el) {
    var r = restante();
    var s = Math.floor(r.ms / 1000);
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), seg = s % 60;
    var c = el.querySelector('.und-dsp__c');
    var txt = dos(h) + ':' + dos(m) + ':' + dos(seg);
    // Después de las 15 h (hasta las 00 h) no hay cuenta regresiva: solo el mensaje de despacho para mañana.
    c.style.display = r.hoy ? '' : 'none';
    if (r.hoy && c.dataset.v !== txt) {
      c.dataset.v = txt;
      c.innerHTML = '<i>' + dos(h) + '</i><u>:</u><i>' + dos(m) + '</i><u>:</u><i>' + dos(seg) + '</i>';
    }
    var hoy = r.hoy ? '1' : '0';
    if (el.dataset.hoy !== hoy) {
      el.dataset.hoy = hoy;
      el.querySelector('.und-dsp__m').innerHTML = r.hoy
        ? 'Comprá antes de las ' + HORA_CORTE + 'hs y tu pedido se despacha <b>HOY MISMO</b>'
        : 'Aprovechá, comprá ahora y despachamos tu pedido <b>MAÑANA MISMO</b>';
    }
  }

  function crear() {
    var el = document.createElement('div');
    el.className = 'und-dsp';
    el.innerHTML = '<span class="und-dsp__k">Despacho en el día · A todo el país</span><div class="und-dsp__t"><span class="und-dsp__m"></span></div><div class="und-dsp__c"></div>';
    return el;
  }

  function asegurar() {
    // Ficha de producto: justo debajo del bloque de precios.
    var pp = document.getElementById('und-pp');
    if (pp && !(pp.nextElementSibling && pp.nextElementSibling.classList.contains('und-dsp'))) pp.after(crear());
    // Carrito lateral: debajo de la barra de envío gratis (el carrito se vuelve a dibujar al cambiar, por eso se revisa siempre).
    var env = document.querySelector('.cart-sidenav__content .und-env');
    if (env && !document.querySelector('.cart-sidenav__content .und-dsp')) {
      var li = document.createElement('li');
      li.className = 'cart-sidenav__item und-dsp-li';
      li.appendChild(crear());
      env.after(li);
    }
    [].forEach.call(document.querySelectorAll('.und-dsp'), pintar);
  }

  var pendiente = false;
  setInterval(asegurar, 1000);
  new MutationObserver(function () {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(function () { pendiente = false; asegurar(); });
  }).observe(document.documentElement, { childList: true, subtree: true });
})();

/* UNDER - Ficha de producto: al hacer clic en una foto se abre a pantalla completa y las fotos se recorren HACIA ABAJO
   (una debajo de otra, cada una entera en pantalla), empezando por la que se tocó. Un clic sobre la foto amplía al doble
   (el mouse la recorre), Esc / × / clic afuera para cerrar. La plantilla tenía el cursor de mano pero el clic no hacía nada. */
(function () {
  var SEL = '.product-vip__images-grid-mini-image';
  var st = document.createElement('style');
  st.textContent =
    SEL + '{cursor:zoom-in}' +
    '.und-zm{position:fixed;inset:0;z-index:2147483000;background:#fff;opacity:0;transition:opacity .18s}' +
    '.und-zm.on{opacity:1}' +
    '.und-zm__l{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;scroll-snap-type:y proximity;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}' +
    '.und-zm__s{height:100vh;overflow:hidden;display:flex;align-items:center;justify-content:center;scroll-snap-align:start;cursor:zoom-in}' +
    '.und-zm__s.z{cursor:zoom-out}' +
    '.und-zm__i{display:block;max-width:100vw;height:100vh;width:auto;object-fit:contain;user-select:none;-webkit-user-drag:none;transition:transform .2s}' +
    '.und-zm__x{position:absolute;top:14px;right:14px;z-index:2;width:44px;height:44px;display:flex;align-items:center;justify-content:center;border:0;border-radius:50%;background:rgba(17,17,17,.08);color:#111;font-size:26px;line-height:1;cursor:pointer;transition:background .15s}' +
    '.und-zm__x:hover{background:rgba(17,17,17,.2)}' +
    '.und-zm__c{position:absolute;bottom:14px;left:50%;z-index:2;transform:translateX(-50%);padding:4px 12px;border-radius:99px;background:rgba(17,17,17,.08);font:600 12px "Work Sans",sans-serif;color:#111;pointer-events:none}' +
    '@media(max-width:639px){.und-zm__s{height:auto;min-height:0;display:block}.und-zm__i{width:100vw;height:auto;max-height:none}.und-zm__s:first-child{padding-top:56px}}';
  document.head.appendChild(st);

  var caja = null, hojas = [], actual = 0;

  function urlDe(im) { return im.getAttribute('data-src') || im.currentSrc || im.src || ''; }

  function cerrar() {
    if (!caja) return;
    var c = caja;
    caja = null;
    c.classList.remove('on');
    document.removeEventListener('keydown', teclas, true);
    document.documentElement.style.overflow = '';
    setTimeout(function () { c.remove(); }, 200);
  }

  function teclas(e) {
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); }
    else if (caja && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      var l = caja.querySelector('.und-zm__l');
      l.scrollBy({ top: (e.key === 'ArrowDown' ? 1 : -1) * innerHeight, behavior: 'smooth' });
    }
  }

  function quitarZoom(s) {
    s.classList.remove('z');
    var i = s.querySelector('img');
    i.style.transform = '';
    i.style.transformOrigin = '';
    s.__zoom = false;
  }

  function abrir(urls, inicio) {
    if (caja) return;
    caja = document.createElement('div');
    caja.className = 'und-zm';
    caja.setAttribute('role', 'dialog');
    caja.setAttribute('aria-label', 'Fotos ampliadas');
    var lista = document.createElement('div');
    lista.className = 'und-zm__l';
    hojas = urls.map(function (u, n) {
      var s = document.createElement('div');
      s.className = 'und-zm__s';
      var i = document.createElement('img');
      i.className = 'und-zm__i';
      i.alt = '';
      i.decoding = 'async';
      i.src = u;
      s.appendChild(i);
      s.onclick = function (e) {
        if (s.__zoom) { quitarZoom(s); return; }
        var r = i.getBoundingClientRect();
        s.__r = r;
        i.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%';
        i.style.transform = 'scale(2)';
        s.__zoom = true;
        s.classList.add('z');
      };
      s.onmousemove = function (e) {
        if (!s.__zoom || !s.__r) return;
        var r = s.__r;
        var ox = Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100));
        var oy = Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100));
        i.style.transformOrigin = ox + '% ' + oy + '%';
      };
      lista.appendChild(s);
      return s;
    });
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'und-zm__x';
    x.setAttribute('aria-label', 'Cerrar');
    x.innerHTML = '&times;';
    x.onclick = cerrar;
    caja.appendChild(lista);
    caja.appendChild(x);
    var cont = null;
    if (urls.length > 1) {
      cont = document.createElement('span');
      cont.className = 'und-zm__c';
      caja.appendChild(cont);
    }
    document.body.appendChild(caja);
    document.documentElement.style.overflow = 'hidden';
    function marcar() {
      var n = Math.round(lista.scrollTop / Math.max(1, hojas[0].offsetHeight));
      n = Math.max(0, Math.min(hojas.length - 1, n));
      if (cont) cont.textContent = (n + 1) + ' / ' + hojas.length;
    }
    lista.addEventListener('scroll', marcar, { passive: true });
    hojas[inicio].scrollIntoView({ block: 'start' });
    marcar();
    requestAnimationFrame(function () { caja && caja.classList.add('on'); });
    document.addEventListener('keydown', teclas, true);
  }

  document.addEventListener('click', function (e) {
    var im = e.target.closest && e.target.closest(SEL);
    if (!im || caja) return;
    var ul = im.closest('ul');
    var todas = ul ? [].slice.call(ul.querySelectorAll(SEL)) : [im];
    var urls = [];
    todas.forEach(function (x) { var u = urlDe(x); if (u && urls.indexOf(u) < 0) urls.push(u); });
    var u0 = urlDe(im);
    if (!u0) return;
    e.preventDefault();
    e.stopPropagation();
    abrir(urls, Math.max(0, urls.indexOf(u0)));
  }, true);
})();

/* UNDER - Sello de reseñas de Google en todas las páginas, justo arriba del pie de página.
   OJO: la nota y la cantidad se cargan a mano (Google no las entrega sin API). Leídos de la ficha de Google el 28/10/2026: 5,0 y 19 opiniones.
   Para actualizar: cambiar NOTA y TOTAL. */
(function () {
  var NOTA = 5.0;
  var TOTAL = 19;
  var URL = 'https://share.google/o9QIaORLxTG39wtmZ';

  var st = document.createElement('style');
  st.textContent =
    '.und-gr{border-top:1px solid #e8e8e8;background:#fff;padding:22px 16px;text-align:center}' +
    '.und-gr a{display:inline-flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 12px;color:#111;text-decoration:none}' +
    '.und-gr__e{font-size:22px;letter-spacing:2px;color:#f5b400;line-height:1}' +
    '.und-gr__n{font:800 20px/1 Montserrat,sans-serif;color:#111}' +
    '.und-gr__t{font:400 14px "Work Sans",sans-serif;color:#444}' +
    '.und-gr__v{font:600 13px "Work Sans",sans-serif;color:#111;text-decoration:underline;text-underline-offset:3px}' +
    '.und-gr a:hover .und-gr__v{color:#2e6044}' +
    '@media(max-width:639px){.und-gr{padding:18px 12px}.und-gr__e{font-size:20px}.und-gr__t{font-size:13px}}';
  document.head.appendChild(st);

  function armar() {
    if (document.querySelector('.und-gr')) return true;
    var pie = document.querySelector('footer.footer') || document.querySelector('footer');
    if (!pie) return false;
    var llenas = Math.max(0, Math.min(5, Math.round(NOTA)));
    var estrellas = '★★★★★'.slice(0, llenas) + '☆☆☆☆☆'.slice(0, 5 - llenas);
    var nota = String(NOTA.toFixed(1)).replace('.', ',');
    var d = document.createElement('div');
    d.className = 'und-gr';
    d.innerHTML =
      '<a href="' + URL + '" target="_blank" rel="noopener" aria-label="Calificación ' + nota + ' de 5 en Google, ' + TOTAL + ' opiniones. Ver opiniones">' +
      '<span class="und-gr__e" aria-hidden="true">' + estrellas + '</span>' +
      '<span class="und-gr__n">' + nota + '</span>' +
      '<span class="und-gr__t">' + TOTAL + ' opiniones en Google</span>' +
      '<span class="und-gr__v">Ver opiniones &rarr;</span></a>';
    pie.before(d);
    return true;
  }

  var intentos = 0;
  (function reintentar() {
    try { if (armar() || ++intentos > 30) return; } catch (x) { return; }
    setTimeout(reintentar, 300);
  })();
})();

/* UNDER - Black Friday / Cyber Monday 2026: del 23/11 al 30/11 (23:59 hs Argentina). Pasada la fecha, todo desaparece solo.
   Para cambiar fechas o textos, editar solo las constantes de abajo. No inventa descuentos: usa el % de transferencia configurado en Empretienda. */
window.undBF = (function () {
  var INICIO = Date.UTC(2026, 10, 23, 3, 0, 0);          // 23/11 00:00 AR
  var FIN = Date.UTC(2026, 10, 30, 26, 59, 59);          // 30/11 23:59:59 AR
  var api = { activo: function () { var n = Date.now(); return n >= INICIO && n <= FIN; } };

  var st = document.createElement('style');
  st.textContent =
    '.und-bf{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 10px;margin:0 0 14px;padding:12px 14px;border-radius:14px;background:#111;color:#fff}' +
    '.und-bf__k{flex:0 0 100%;font-size:10px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#f5c542}' +
    '.und-bf__m{flex:1;min-width:0;font-size:13px;line-height:1.3}.und-bf__m b{letter-spacing:.03em}' +
    '.und-bf__c{display:flex;align-items:center;gap:3px;flex:0 0 auto}' +
    '.und-bf__c i{min-width:30px;padding:6px 4px;border-radius:6px;background:#f5c542;color:#111;font:800 20px/1 Montserrat,sans-serif;font-style:normal;text-align:center}' +
    '.und-bf__c i small{display:block;margin-top:2px;font:600 8px/1 "Work Sans",sans-serif;letter-spacing:.08em;text-transform:uppercase}' +
    '.und-bf__c u{text-decoration:none;font-weight:800;color:#f5c542}' +
    '.cart-sidenav__item.und-bf-li{display:block!important;list-style:none;padding:10px 0!important}.und-bf-li .und-bf{margin:0}' +
    '@media(max-width:639px){.und-bf__c i{min-width:26px;font-size:17px}}';
  document.head.appendChild(st);

  function dos(n) { return (n < 10 ? '0' : '') + n; }

  function pintar(el) {
    var s = Math.max(0, Math.floor((FIN - Date.now()) / 1000));
    var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), seg = s % 60;
    var txt = [d, h, m, seg].join(':');
    if (el.dataset.v === txt) return;
    el.dataset.v = txt;
    el.querySelector('.und-bf__c').innerHTML = '<i>' + dos(d) + '<small>días</small></i><u>:</u><i>' + dos(h) + '<small>hs</small></i><u>:</u><i>' + dos(m) + '<small>min</small></i><u>:</u><i>' + dos(seg) + '<small>seg</small></i>';
  }

  function crear() {
    var k = +window.transfer_discount || 0;
    var el = document.createElement('div');
    el.className = 'und-bf';
    el.innerHTML = '<span class="und-bf__k">Black Friday · Cyber Monday</span><div class="und-bf__m">' +
      (k ? '<b>' + k + '% OFF</b> pagando por transferencia + ' : '') + 'cuotas sin interés. <b>Termina el 30/11</b></div><div class="und-bf__c"></div>';
    return el;
  }

  function asegurar() {
    if (!api.activo()) { [].forEach.call(document.querySelectorAll('.und-bf,.und-bf-li'), function (e) { e.remove(); }); return; }
    var pp = document.getElementById('und-pp');
    if (pp && !(pp.previousElementSibling && pp.previousElementSibling.classList.contains('und-bf'))) pp.before(crear());
    var env = document.querySelector('.cart-sidenav__content .und-env');
    if (env && !document.querySelector('.cart-sidenav__content .und-bf')) {
      var li = document.createElement('li');
      li.className = 'cart-sidenav__item und-bf-li';
      li.appendChild(crear());
      env.after(li);
    }
    [].forEach.call(document.querySelectorAll('.und-bf'), pintar);
  }

  setInterval(asegurar, 1000);
  new MutationObserver(function () { requestAnimationFrame(asegurar); }).observe(document.documentElement, { childList: true, subtree: true });
  return api;
})();

/* UNDER - Inicio: sección "Armá tu combo" (bermuda sastrera + remera Henley) debajo del carrusel principal.
   Se eligen color y talle de cada prenda y un solo botón agrega las dos al carrito. Los precios salen de la tienda (no hay que editarlos acá);
   el total muestra la suma al 20% de transferencia/efectivo. Envío gratis a todo el país: lo calcula Empretienda con el precio de lista.
   Para cambiar qué prendas entran: editar SLOTS (esTipo recibe el producto de window.undProductos). */
(function () {
  if (location.pathname !== '/') return;
  var DESC = 0.8; // 20% por transferencia / efectivo
  var SLOTS = [
    { id: 'b', titulo: '1. Elegí tu bermuda', esTipo: function (p) { return p.tipo === 'bermuda'; } },
    { id: 'h', titulo: '2. Elegí tu Henley', esTipo: function (p) { return /^\/remeras\/henley\//.test(p.link); } }
  ];
  var sel = {}; // por slot: { p: producto, s: stock elegido }

  var st = document.createElement('style');
  st.textContent =
    '.und-cb{max-width:1500px;margin:36px auto 28px;padding:0 16px;font-family:"Work Sans",sans-serif;color:#111}' +
    '.und-cb__t{margin:0;font:700 22px/1.2 Montserrat,sans-serif;letter-spacing:.02em;text-transform:uppercase}' +
    '.und-cb__s{display:block;margin:4px 0 16px;font-size:13px;color:#555}' +
    '.und-cb__g{display:grid;grid-template-columns:1fr 1fr;gap:28px}' +
    '.und-cb__h{margin:0 0 10px;font:600 12px "Work Sans",sans-serif;letter-spacing:.8px;text-transform:uppercase}' +
    '.und-cb__k{display:flex;gap:10px;overflow-x:auto;padding:3px 3px 8px;scrollbar-width:thin}' +
    '.und-cb__c{flex:0 0 150px;border:1px solid #e3e3e3;border-radius:10px;background:#fff;padding:0 0 8px;text-align:left;cursor:pointer;overflow:hidden;font:inherit;color:inherit}' +
    '.und-cb__c img{display:block;width:100%;aspect-ratio:3/4;object-fit:cover;background:#f2f2f2}' +
    '.und-cb__c b{display:block;margin:8px 10px 0;font:500 11px/1.3 "Work Sans",sans-serif;letter-spacing:.3px;text-transform:uppercase}' +
    '.und-cb__c i{display:block;margin:3px 10px 0;font:400 11px "Work Sans",sans-serif;font-style:normal;color:#666}' +
    '.und-cb__c.on{border-color:#2e6044;box-shadow:0 0 0 2px #2e6044}' +
    '.und-cb__z{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}' +
    '.und-cb__z button{min-width:40px;height:34px;padding:0 10px;border:1px solid #d6d6d6;border-radius:4px;background:#fff;font:400 12px "Work Sans",sans-serif;color:#111;cursor:pointer}' +
    '.und-cb__z button.on{background:#111;border-color:#111;color:#fff}' +
    '.und-cb__z button:disabled{opacity:.35;text-decoration:line-through;cursor:default}' +
    '.und-cb__f{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-top:20px;padding:16px 18px;border-radius:14px;background:#f6f6f4}' +
    '.und-cb__tot{font-size:13px;line-height:1.5;color:#444}' +
    '.und-cb__tot strong{display:block;font:700 24px/1.2 Montserrat,sans-serif;color:#111}' +
    '.und-cb__tot em{font-style:normal;color:#2e6044;font-weight:600}' +
    '.und-cb__go{height:48px;padding:0 28px;border:0;border-radius:999px;background:#2e6044;color:#fff;font:600 12px "Work Sans",sans-serif;letter-spacing:1px;text-transform:uppercase;cursor:pointer}' +
    '.und-cb__go:disabled{background:#bdbdbd;cursor:default}' +
    '.und-cb__e{width:100%;font-size:12px;color:#c0392b}' +
    '@media(max-width:959px){.und-cb__g{grid-template-columns:1fr;gap:20px}.und-cb__t{font-size:18px}.und-cb__go{width:100%}}';
  document.head.appendChild(st);

  function plata(n) { return '$' + Math.round(n).toLocaleString('es-AR'); }
  function hay(p) { return p.stock.filter(function (s) { return s.hay; }); }
  function precioDe(p) { return Math.min.apply(null, hay(p).map(function (s) { return s.precio; })); }

  // Nombre corto del color: se saca la parte del nombre que repiten todos los productos del grupo.
  function cortos(lista) {
    var ps = lista.map(function (p) { return p.nombre.split(/\s+/); });
    var n = 0;
    while (ps.every(function (w) { return w.length > n + 1 && w[n].toLowerCase() === ps[0][n].toLowerCase(); })) n++;
    return lista.map(function (p, i) { return ps[i].slice(n).join(' ') || p.nombre; });
  }

  function armar(todos) {
    var ancla = document.querySelector('section.block-carrousel') || document.querySelector('section.block-products-feed');
    if (!ancla) return false;
    var grupos = SLOTS.map(function (sl) { return todos.filter(sl.esTipo); });
    if (grupos.some(function (g) { return !g.length; })) return true;

    var sec = document.createElement('section');
    sec.className = 'und-cb';
    sec.innerHTML =
      '<h2 class="und-cb__t">Armá tu combo</h2>' +
      '<span class="und-cb__s">Bermuda sastrera + remera Henley · envío gratis a todo el país</span>' +
      '<div class="und-cb__g"></div>' +
      '<div class="und-cb__f"><div class="und-cb__tot"></div><button type="button" class="und-cb__go">Agregar combo al carrito</button><div class="und-cb__e"></div></div>';
    var cuadro = sec.querySelector('.und-cb__g');
    var tot = sec.querySelector('.und-cb__tot');
    var go = sec.querySelector('.und-cb__go');
    var err = sec.querySelector('.und-cb__e');

    function resumen() {
      var ok = SLOTS.every(function (sl) { return sel[sl.id] && sel[sl.id].s; });
      var lista = 0;
      SLOTS.forEach(function (sl) { if (sel[sl.id]) lista += sel[sl.id].s ? sel[sl.id].s.precio : precioDe(sel[sl.id].p); });
      var cu = window.undCuotas ? window.undCuotas(lista).html : '';
      tot.innerHTML = '<strong>' + plata(lista * DESC) + '</strong>por transferencia o efectivo · <em>envío gratis</em><br>' +
        'Precio de lista ' + plata(lista) + (cu ? ' · ' + cu : '');
      go.disabled = !ok;
      go.textContent = ok ? 'Agregar combo al carrito' : 'Elegí color y talle de cada prenda';
    }

    SLOTS.forEach(function (sl, i) {
      var lista = grupos[i];
      var nombres = cortos(lista);
      var col = document.createElement('div');
      col.innerHTML = '<h3 class="und-cb__h"></h3><div class="und-cb__k"></div><div class="und-cb__z"></div>';
      col.querySelector('.und-cb__h').textContent = sl.titulo;
      var fila = col.querySelector('.und-cb__k');
      var talles = col.querySelector('.und-cb__z');

      function pintarTalles() {
        talles.innerHTML = '';
        var cur = sel[sl.id];
        cur.p.stock.forEach(function (s) {
          var b = document.createElement('button');
          b.type = 'button';
          b.textContent = s.talle;
          b.disabled = !s.hay;
          if (cur.s === s) b.className = 'on';
          b.onclick = function () { cur.s = s; pintarTalles(); resumen(); };
          talles.appendChild(b);
        });
      }

      lista.forEach(function (p, j) {
        var c = document.createElement('button');
        c.type = 'button';
        c.className = 'und-cb__c';
        c.innerHTML = '<img alt=""><b></b><i></i>';
        c.querySelector('img').src = p.img;
        c.querySelector('b').textContent = nombres[j];
        c.querySelector('i').textContent = plata(precioDe(p) * DESC) + ' transf.';
        c.onclick = function () {
          [].forEach.call(fila.children, function (x) { x.classList.remove('on'); });
          c.classList.add('on');
          var anterior = sel[sl.id] && sel[sl.id].s;
          sel[sl.id] = { p: p, s: null };
          // Si el talle elegido también existe en el nuevo color, se conserva.
          if (anterior) sel[sl.id].s = p.stock.filter(function (s) { return s.hay && s.talle === anterior.talle; })[0] || null;
          pintarTalles();
          resumen();
        };
        fila.appendChild(c);
        if (j === 0) { c.classList.add('on'); sel[sl.id] = { p: p, s: null }; }
      });
      pintarTalles();
      cuadro.appendChild(col);
    });

    function pedir(p, s) {
      return new Promise(function (res, rej) {
        var x = new XMLHttpRequest();
        x.open('POST', '/v4/cart/add');
        x.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded; charset=UTF-8');
        x.setRequestHeader('X-CSRF-TOKEN', window.csrf_token);
        x.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
        x.onload = function () {
          var r = {};
          try { r = JSON.parse(x.responseText); } catch (e) {}
          if (x.status === 200 && r.data) res(r.data);
          else rej(new Error((r.message && r.message.description) || 'No se pudo agregar ' + p.nombre + '.'));
        };
        x.onerror = function () { rej(new Error('Sin conexión. Probá de nuevo.')); };
        x.send('product=' + p.id + '&stock=' + s.id + '&atributos-0=' + encodeURIComponent(s.talle) + '&quantity=1');
      });
    }

    go.onclick = function () {
      err.textContent = '';
      go.disabled = true;
      go.textContent = 'Agregando…';
      var a = sel.b, b = sel.h;
      pedir(a.p, a.s).then(function () { return pedir(b.p, b.s); }).then(function (d) {
        if (typeof window.build_cart === 'function') window.build_cart(d, false, []);
        else if (typeof window.undAlAgregar === 'function') window.undAlAgregar(d);
        try { if (window.UIkit && document.getElementById('cart-sidenav')) window.UIkit.offcanvas('#cart-sidenav').show(); } catch (e) {}
        resumen();
      }).catch(function (e) {
        err.textContent = e.message;
        resumen();
      });
    };

    resumen();
    ancla.after(sec);
    return true;
  }

  var intentos = 0;
  (function reintentar() {
    if (document.querySelector('.und-cb')) return;
    if (!window.undProductos || !(document.querySelector('section.block-carrousel') || document.querySelector('section.block-products-feed'))) {
      if (++intentos > 40) return;
      return setTimeout(reintentar, 300);
    }
    window.undProductos().then(function (t) { armar(t); }).catch(function () {});
  })();
})();
