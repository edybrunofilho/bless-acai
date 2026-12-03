(() => {
  const { $, brl, esc, toast, api, kmLabel, taxaTexto, pedidoTotalLabel, pagamentoTexto, enderecoTexto } = BA;
  const STEPS = ['Recebido', 'Em preparo', 'Saiu para entrega', 'Entregue'];

  function pillClass(prefix, value) {
    return prefix + '-' + String(value).replace(/\s+/g, '');
  }

  function render(order) {
    const c = order.customer || {};
    const idx = STEPS.indexOf(order.status);
    const cancel = order.status === 'Cancelado';
    const steps = STEPS.map((s, i) => {
      let cls = '';
      if (cancel) cls = '';
      else if (s === order.status) cls = 'on';
      else if (idx > i) cls = 'done';
      return `<li class="${cls}"><span class="dot"></span>${s}</li>`;
    }).join('');
    const itens = (order.items || []).map((it) => {
      const p = it.preco == null || it.consulte ? 'consulte' : brl(it.preco * (it.quantidade || 1));
      return `<li>${it.quantidade}× ${esc(it.nome)}${it.detalhes ? `<br><small>${esc(it.detalhes)}</small>` : ''} — ${p}</li>`;
    }).join('');
    const pag = esc(pagamentoTexto(order));
    $('#resultado').innerHTML = `
      <div class="track-box">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center">
          <h2 class="code">${order.code}</h2>
          <span class="pill ${pillClass('st', order.status)}">${order.status}</span>
        </div>
        <p style="margin-top:8px">Pagamento: <span class="pill ${pillClass('pay', order.paymentStatus)}">${order.paymentStatus}</span> · ${pag}</p>
        ${cancel ? '<p class="warn-banner">Este pedido foi cancelado.</p>' : `<ul class="timeline">${steps}</ul>`}
        <h3 style="margin:18px 0 8px">Itens</h3>
        <ul style="padding-left:18px;color:var(--muted)">${itens}</ul>
        <p style="margin-top:10px"><strong>${order.entrega && order.entrega.retirada ? 'Entrega:' : 'Taxa de entrega:'}</strong> ${order.entrega && order.entrega.retirada ? 'retirada na loja' : taxaTexto(order.entrega)}${order.entrega && order.entrega.distanceKm != null ? ' · ' + kmLabel(order.entrega.distanceKm) : ''}</p>
        <p><strong>Total:</strong> ${pedidoTotalLabel(order)}</p>
        <p style="margin-top:8px;color:var(--muted)">${esc(enderecoTexto(c))}</p>
      </div>`;
  }

  async function buscar(code) {
    code = String(code || '').trim().toUpperCase();
    if (!code) { toast('Digite o código do pedido.'); return; }
    $('#resultado').innerHTML = '<p class="muted-line">Buscando…</p>';
    try {
      const order = await api('/api/orders/' + encodeURIComponent(code));
      render(order);
    } catch (e) {
      $('#resultado').innerHTML = `<div class="empty-state" role="alert"><strong>${e.status === 404 ? 'Não achei esse código.' : 'Não consegui consultar agora.'}</strong><span>${e.status === 404 ? 'Confira o código e tente de novo.' : esc(e.message)}</span></div>`;
    }
  }

  $('#form').addEventListener('submit', (e) => {
    e.preventDefault();
    const code = $('#codigo').value;
    history.replaceState(null, '', 'acompanhar.html?codigo=' + encodeURIComponent(code.trim().toUpperCase()));
    buscar(code);
  });

  const q = new URLSearchParams(location.search).get('codigo');
  if (q) {
    $('#codigo').value = q.toUpperCase();
    buscar(q);
  }
})();
