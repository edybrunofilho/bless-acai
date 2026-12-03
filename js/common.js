/* Funções usadas em todas as páginas. */
(function (global) {
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];

  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function brl(n) {
    const v = Number(n);
    if (n == null || Number.isNaN(v)) return 'consulte';
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function toast(msg) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 3200);
  }

  async function api(path, opts) {
    const o = Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {});
    if (o.pin) {
      o.headers = Object.assign({}, o.headers, { 'X-Admin-Pin': o.pin });
      delete o.pin;
    }
    if (o.body && typeof o.body !== 'string') o.body = JSON.stringify(o.body);
    const res = await fetch(path, o);
    let data = null;
    try { data = await res.json(); } catch { data = {}; }
    if (!res.ok) {
      const err = new Error(data.error || 'Erro de conexão');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  const PENDING_KEY = 'ba_pending_order';
  function savePending(order) { localStorage.setItem(PENDING_KEY, JSON.stringify(order)); }
  function loadPending() {
    try {
      const raw = localStorage.getItem(PENDING_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }
  function clearPending() { localStorage.removeItem(PENDING_KEY); }

  function pagamentoTexto(order) {
    let pag = order.paymentMethod || '';
    if (pag === 'Dinheiro') pag += order.troco ? ' (troco para ' + order.troco + ')' : ' (não precisa de troco)';
    return pag;
  }

  function enderecoTexto(c) {
    return [c.rua, c.numero ? 'nº ' + c.numero : '', c.bairro].filter(Boolean).join(', ');
  }

  /* detalhes do item: partes separadas por " · " */
  function linhaItem(it) {
    const q = it.quantidade || 1;
    const preco = it.preco == null || it.consulte ? 'consulte' : brl(it.preco * q);
    return { q, preco };
  }

  function montarMensagemWhatsApp(order) {
    const nomeLoja = typeof STORE_NAME !== 'undefined' ? STORE_NAME : 'Bless Açaí';
    const retirada = Boolean(order.entrega && order.entrega.retirada);
    const linhas = ['*' + nomeLoja + '* — novo pedido', '*Código:* ' + order.code, '', '*Itens:*'];
    (order.items || []).forEach((it) => {
      const { q, preco } = linhaItem(it);
      linhas.push(`• ${q}× ${it.nome} — ${preco}`);
      if (it.detalhes) String(it.detalhes).split(' · ').forEach((d) => linhas.push('    – ' + d));
    });
    linhas.push('');
    linhas.push('*Subtotal:* ' + brl(order.subtotal || 0) + (order.hasConsulte ? ' + itens a consultar' : ''));
    if (retirada) {
      linhas.push('*Entrega:* retirada na loja (sem taxa)');
    } else {
      linhas.push('*Taxa de entrega:* ' + taxaTexto(order.entrega));
      if (order.entrega && order.entrega.distanceKm != null) {
        linhas.push('*Distância:* cerca de ' + kmLabel(order.entrega.distanceKm) + ' (estimada pela rua)');
      }
    }
    linhas.push('*Total:* ' + pedidoTotalLabel(order));
    const c = order.customer || {};
    linhas.push('');
    linhas.push('*Nome:* ' + (c.nome || '________'));
    linhas.push('*Telefone:* ' + (c.telefone || '________'));
    if (retirada) {
      linhas.push('*Retirada na loja:* ' + (typeof STORE_ADDRESS !== 'undefined' ? STORE_ADDRESS : ''));
    } else {
      linhas.push('*Rua:* ' + (c.rua || '________'));
      linhas.push('*Número:* ' + (c.numero || '________'));
      linhas.push('*Bairro:* ' + (c.bairro || '________'));
      if (c.complemento) linhas.push('*Complemento / referência:* ' + c.complemento);
    }
    linhas.push('*Pagamento:* ' + pagamentoTexto(order));
    return linhas.join('\n');
  }

  function whatsappUrl(order) {
    const num = (typeof WHATSAPP_NUMBER !== 'undefined' ? WHATSAPP_NUMBER : '').replace(/\D/g, '');
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(montarMensagemWhatsApp(order));
  }

  function kmLabel(km) {
    const n = Number(km);
    if (Number.isNaN(n)) return '—';
    return n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km';
  }

  function taxaTexto(entrega) {
    if (!entrega) return 'a calcular';
    if (entrega.retirada) return 'sem taxa (retirada)';
    if (entrega.foraDaArea) return 'fora da área de entrega — combine pelo WhatsApp';
    if (entrega.taxa == null) return 'a combinar';
    return brl(entrega.taxa);
  }

  function totalLabel(sub, hasConsulte, entrega) {
    const fee = entrega && !entrega.foraDaArea && entrega.taxa != null ? Number(entrega.taxa) : null;
    const items = Number(sub) || 0;
    if (fee != null) {
      const t = brl(items + fee);
      return hasConsulte ? t + ' + itens a consultar' : t;
    }
    const taxaTxt = entrega && entrega.foraDaArea ? 'taxa a combinar' : 'taxa de entrega';
    if (hasConsulte && items > 0) return brl(items) + ' + itens a consultar + ' + taxaTxt;
    if (hasConsulte) return 'a consultar + ' + taxaTxt;
    return brl(items) + ' + ' + taxaTxt;
  }

  function pedidoTotalLabel(order) {
    return totalLabel(order.subtotal || 0, order.hasConsulte, order.entrega);
  }

  /* ----- Estoque ----- */
  const ESTOQUE_KEY = 'ba_estoque';

  function catalogoEstoque() {
    const items = [];
    (typeof ESTOQUE_GRUPOS !== 'undefined' ? ESTOQUE_GRUPOS : []).forEach((g) => {
      g.itens.forEach((i) => items.push({ id: i.id, nome: i.nome, grupo: g.grupo, emoji: i.emoji || '' }));
    });
    return items;
  }

  function temEstoque(id, stock) {
    if (!stock || stock[id] === undefined) return true;
    return stock[id] !== false;
  }

  function loadEstoqueLocal() {
    try {
      const raw = localStorage.getItem(ESTOQUE_KEY);
      const data = raw ? JSON.parse(raw) : {};
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    } catch { return {}; }
  }
  function saveEstoqueLocal(stock) {
    try { localStorage.setItem(ESTOQUE_KEY, JSON.stringify(stock || {})); } catch (e) { /* sem espaço */ }
  }

  async function carregarEstoque() {
    try {
      const data = await api('/api/estoque');
      const stock = (data && data.estoque && typeof data.estoque === 'object') ? data.estoque : {};
      saveEstoqueLocal(stock);
      return stock;
    } catch (e) {
      return loadEstoqueLocal();
    }
  }

  async function salvarEstoque(stock, pin) {
    saveEstoqueLocal(stock);
    return api('/api/estoque', { method: 'POST', pin: pin, body: { estoque: stock } });
  }

  global.BA = {
    $, $$, norm, esc, brl, toast, api,
    savePending, loadPending, clearPending,
    montarMensagemWhatsApp, whatsappUrl, totalLabel,
    kmLabel, taxaTexto, pedidoTotalLabel, pagamentoTexto, enderecoTexto, linhaItem,
    ESTOQUE_KEY, catalogoEstoque, temEstoque,
    loadEstoqueLocal, saveEstoqueLocal, carregarEstoque, salvarEstoque
  };
})(window);
