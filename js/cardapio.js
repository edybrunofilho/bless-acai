/* Página principal: cardápio, "Monte o seu açaí", shakes, pedido e envio no WhatsApp. */
(() => {
  const { $, $$, norm, esc, brl, toast, api, savePending, loadPending, clearPending, whatsappUrl, kmLabel, taxaTexto, totalLabel, pedidoTotalLabel, pagamentoTexto, enderecoTexto, temEstoque, carregarEstoque } = BA;

  const PAY_OPTS = [
    { id: 'Pix', icon: '💠', hint: 'Pague na hora, pelo app do banco' },
    { id: 'Cartão (crédito/débito)', icon: '💳', hint: 'Crédito ou débito' },
    { id: 'Dinheiro', icon: '💵', hint: 'Pague em espécie' }
  ];

  const cart = []; // { key, id, nome, quantidade, preco, detalhes, stocks[] }
  let estoque = {};
  let pagamento = '';          // nenhum por padrão: o cliente precisa escolher
  let fulfillment = 'entrega'; // 'entrega' | 'retirada'
  let entregaAtual = null;
  let entregaTimer = null;
  let ruasData = { ruas: [], bairros: [] };
  let ruasIdx = [];
  let ruasPromise = null;
  let ruaEscolhida = '';
  let blockLeave = false;
  let whatsappOpened = false;
  let shakeTam = SHAKE_TAMANHOS[0].id;

  const B = { base: null, frutas: new Set(), acomps: new Set(), adics: new Set(), qty: 1, obs: '' };

  /* ---------- helpers ---------- */
  const byId = (list, id) => list.find((x) => x.id === id);
  const ok = (id) => temEstoque(id, estoque);

  function cartCount() { return cart.reduce((n, i) => n + i.quantidade, 0); }
  function cartTotals() {
    let sub = 0;
    cart.forEach((i) => { sub += i.preco * i.quantidade; });
    return { sub: Math.round(sub * 100) / 100, hasConsulte: false };
  }

  function keepFocus(fn) {
    const a = document.activeElement;
    const sel = a && a.dataset && (a.dataset.add ? `[data-add="${a.dataset.add}"]` : null);
    const wrap = a && a.closest && a.closest('[data-key]');
    const delta = a && a.dataset && a.dataset.delta;
    fn();
    let el = null;
    if (wrap && delta) el = document.querySelector(`[data-key="${CSS.escape(wrap.dataset.key)}"] [data-delta="${delta}"]`);
    else if (sel) el = document.querySelector(sel);
    if (el && el !== document.activeElement) el.focus({ preventScroll: true });
  }

  function addOrBump(item) {
    const bad = (item.stocks || []).find((id) => !ok(id));
    if (bad) { toast('Este item está em falta.'); return false; }
    const found = cart.find((c) => c.key === item.key);
    if (found) found.quantidade = Math.min(99, found.quantidade + (item.quantidade || 1));
    else cart.push(Object.assign({ quantidade: 1 }, item));
    renderAll();
    bump();
    return true;
  }
  function setQty(key, qty) {
    qty = Math.max(0, Math.min(99, qty));
    const i = cart.findIndex((c) => c.key === key);
    if (i < 0) return;
    if (qty === 0) cart.splice(i, 1);
    else cart[i].quantidade = qty;
    keepFocus(renderAll);
  }
  function bump() {
    const b = $('#openCart');
    b.classList.remove('bump');
    void b.offsetWidth;
    b.classList.add('bump');
  }

  function qtyHTML(key, q, label) {
    return `<div class="qty-wrap" data-key="${esc(key)}" role="group" aria-label="${esc(label || 'Quantidade')}">
      <button class="qty-btn" type="button" data-delta="-1" aria-label="Diminuir">−</button>
      <span class="qty-num" aria-live="polite">${q}</span>
      <button class="qty-btn" type="button" data-delta="1" aria-label="Aumentar">+</button>
    </div>`;
  }

  function img(src, alt, w, h, cls) {
    return `<img${cls ? ` class="${cls}"` : ''} src="${esc(src)}" alt="${esc(alt)}" width="${w}" height="${h}" loading="lazy" decoding="async">`;
  }

  /* ---------- MONTE O SEU AÇAÍ ---------- */
  function optRadio(name, o, checked, extra) {
    const falta = !ok(o.id);
    return `<label class="opt${falta ? ' em-falta' : ''}">
      <input type="radio" name="${name}" value="${o.id}" ${checked ? 'checked' : ''} ${falta ? 'disabled' : ''}>
      <span class="opt-body"><strong>${esc(o.nome)}</strong>${falta ? '<em class="falta">Em falta</em>' : `<em>${extra}</em>`}</span>
    </label>`;
  }
  function optCheck(group, o, checked) {
    const falta = !ok(o.id);
    const preco = o.preco != null ? `+ ${brl(o.preco)}` : '';
    return `<label class="opt chk${falta ? ' em-falta' : ''}">
      <input type="checkbox" data-group="${group}" value="${o.id}" ${checked ? 'checked' : ''} ${falta ? 'disabled' : ''}>
      <span class="opt-body"><strong><span aria-hidden="true">${o.emoji || ''}</span> ${esc(o.nome)}</strong>${falta ? '<em class="falta">Em falta</em>' : (preco ? `<em>${preco}</em>` : '')}</span>
    </label>`;
  }

  function renderBuilder() {
    const el = $('#builder');
    el.innerHTML = `
      <div class="step">
        <div class="step-head">${img('img/copos3.webp', 'Copos de açaí de 300, 500 e 700ml', 720, 540, 'step-photo')}
          <div><h3><span class="n">1</span> Tamanho</h3><p>Copo ou marmita: escolha uma base.</p></div></div>
        <fieldset class="opts opts-base"><legend class="sr">Tamanho do açaí</legend>
          ${ACAI_BASES.map((b) => optRadio('base', b, B.base === b.id, brl(b.preco))).join('')}
        </fieldset>
      </div>
      <div class="step">
        <div class="step-head">${img('img/frutas.webp', 'Banana, morango e uva', 720, 540, 'step-photo')}
          <div><h3><span class="n">2</span> Frutas</h3><p>Sem custo extra. Marque as que quiser.</p></div></div>
        <fieldset class="opts"><legend class="sr">Frutas</legend>
          ${ACAI_FRUTAS.map((o) => optCheck('frutas', o, B.frutas.has(o.id))).join('')}
        </fieldset>
      </div>
      <div class="step">
        <div class="step-head">${img('img/acomp.webp', 'Acompanhamentos em potinhos', 720, 540, 'step-photo')}
          <div><h3><span class="n">3</span> Acompanhamentos</h3><p>Sem custo extra. Marque os que quiser.</p></div></div>
        <fieldset class="opts"><legend class="sr">Acompanhamentos</legend>
          ${ACAI_ACOMPANHAMENTOS.map((o) => optCheck('acomps', o, B.acomps.has(o.id))).join('')}
        </fieldset>
      </div>
      <div class="step">
        <div class="step-head">${img('img/adicionais.webp', 'Creme de Kit Kat, Bis e bolacha Oreo', 720, 540, 'step-photo')}
          <div><h3><span class="n">4</span> Adicionais</h3><p>Estes têm um valor a mais.</p></div></div>
        <fieldset class="opts"><legend class="sr">Adicionais</legend>
          ${ACAI_ADICIONAIS.map((o) => optCheck('adics', o, B.adics.has(o.id))).join('')}
        </fieldset>
      </div>
      <div class="step step-last">
        <h3><span class="n">5</span> Quantidade e observações</h3>
        <div class="qty-row"><span id="bQtyLabel">Quantos iguais a este?</span><div id="bQty"></div></div>
        <label class="field">Observações (opcional)
          <textarea id="bObs" maxlength="200" placeholder="Ex.: sem granola, calda à parte…">${esc(B.obs)}</textarea>
        </label>
      </div>
      <div class="build-bar" id="buildBar">
        <details class="bb-details" id="bbDetails">
          <summary><span id="bbDesc"></span><span class="chev" aria-hidden="true"></span></summary>
          <ul id="bbLines" class="bb-lines"></ul>
        </details>
        <div class="bb-row">
          <div class="bb-total"><small>Total</small><strong id="bbTotal">R$ 0,00</strong></div>
          <button class="add-btn big" id="addBuild" type="button" disabled>Escolha o tamanho</button>
        </div>
        <button class="link-btn" id="bbCart" type="button" hidden></button>
      </div>`;
    updateBuilder();
  }

  function buildUnit() {
    const base = byId(ACAI_BASES, B.base);
    if (!base) return 0;
    let u = base.preco;
    B.adics.forEach((id) => { const a = byId(ACAI_ADICIONAIS, id); if (a) u += a.preco; });
    return Math.round(u * 100) / 100;
  }
  const names = (list, set) => list.filter((x) => set.has(x.id)).map((x) => x.nome);

  function buildDetalhes() {
    const fr = names(ACAI_FRUTAS, B.frutas);
    const ac = names(ACAI_ACOMPANHAMENTOS, B.acomps);
    const ad = ACAI_ADICIONAIS.filter((x) => B.adics.has(x.id)).map((x) => `${x.nome} (+${brl(x.preco)})`);
    const parts = [
      'Frutas: ' + (fr.length ? fr.join(', ') : 'nenhuma'),
      'Acompanhamentos: ' + (ac.length ? ac.join(', ') : 'nenhum'),
      'Adicionais: ' + (ad.length ? ad.join(', ') : 'nenhum')
    ];
    const obs = B.obs.trim().replace(/\s*·\s*/g, ' - ');
    if (obs) parts.push('Obs.: ' + obs);
    return parts.join(' · ');
  }

  function updateBuilder() {
    const base = byId(ACAI_BASES, B.base);
    const unit = buildUnit();
    const total = Math.round(unit * B.qty * 100) / 100;
    $('#bQty').innerHTML = qtyHTML('build-qty', B.qty, 'Quantidade de açaís');
    $('#bbTotal').textContent = brl(total);
    const btn = $('#addBuild');
    btn.disabled = !base;
    btn.textContent = base ? 'Adicionar ao pedido' : 'Escolha o tamanho';
    const bits = [];
    if (base) {
      bits.push(base.nome);
      if (B.frutas.size) bits.push(B.frutas.size + (B.frutas.size === 1 ? ' fruta' : ' frutas'));
      if (B.acomps.size) bits.push(B.acomps.size + (B.acomps.size === 1 ? ' acomp.' : ' acomps.'));
      if (B.adics.size) bits.push(B.adics.size + (B.adics.size === 1 ? ' adicional' : ' adicionais'));
      if (B.qty > 1) bits.push(B.qty + '×');
    }
    $('#bbDesc').textContent = base ? bits.join(' · ') : 'Escolha o tamanho para começar';
    const lines = [];
    if (base) {
      lines.push(`<li><span>${esc(base.nome)}</span><span>${brl(base.preco)}</span></li>`);
      const fr = names(ACAI_FRUTAS, B.frutas), ac = names(ACAI_ACOMPANHAMENTOS, B.acomps);
      lines.push(`<li><span>Frutas: ${esc(fr.join(', ') || 'nenhuma')}</span><span>grátis</span></li>`);
      lines.push(`<li><span>Acompanhamentos: ${esc(ac.join(', ') || 'nenhum')}</span><span>grátis</span></li>`);
      ACAI_ADICIONAIS.filter((x) => B.adics.has(x.id)).forEach((x) => lines.push(`<li><span>${esc(x.nome)}</span><span>+ ${brl(x.preco)}</span></li>`));
      if (!B.adics.size) lines.push('<li><span>Adicionais: nenhum</span><span>—</span></li>');
      lines.push(`<li class="sub"><span>Cada açaí</span><span>${brl(unit)}</span></li>`);
      if (B.qty > 1) lines.push(`<li class="sub"><span>× ${B.qty} unidades</span><span>${brl(total)}</span></li>`);
    }
    $('#bbLines').innerHTML = lines.join('');
    const n = cartCount();
    const bc = $('#bbCart');
    bc.hidden = n === 0;
    bc.textContent = `Ver meu pedido (${n} ${n === 1 ? 'item' : 'itens'}) →`;
  }

  function addBuildToCart() {
    const base = byId(ACAI_BASES, B.base);
    if (!base) { toast('Escolha o tamanho do açaí.'); return; }
    const stocks = [base.id].concat([...B.frutas], [...B.acomps], [...B.adics]);
    const miss = stocks.find((id) => !ok(id));
    if (miss) { toast('Algum item escolhido está em falta. Revise sua escolha.'); return; }
    const detalhes = buildDetalhes();
    const key = 'monte:' + base.id + ':' + [...B.frutas].sort() + ':' + [...B.acomps].sort() + ':' + [...B.adics].sort() + ':' + norm(B.obs.trim());
    const added = addOrBump({
      key, id: 'monte-' + base.id, nome: 'Monte o seu açaí — ' + base.nome,
      preco: buildUnit(), quantidade: B.qty, detalhes, stocks
    });
    if (!added) return;
    toast('Açaí adicionado ao pedido ✓');
    B.base = null; B.frutas.clear(); B.acomps.clear(); B.adics.clear(); B.qty = 1; B.obs = '';
    renderBuilder();
    $('#bbDesc').textContent = '✓ Adicionado! Monte outro ou veja seu pedido.';
  }

  function preselectBase(id) {
    if (!ok(id)) { toast('Este tamanho está em falta.'); return; }
    B.base = id;
    renderBuilder();
    document.getElementById('montar').scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast(byId(ACAI_BASES, id).nome + ' selecionado. Agora escolha os acompanhamentos.');
  }

  /* ---------- SHAKES ---------- */
  function renderShakeBox() {
    $('#shakeBox').innerHTML = `
      <fieldset class="seg-group shake-sizes" id="shakeSizes"><legend class="sr">Tamanho do shake</legend><div class="seg">
        ${SHAKE_TAMANHOS.map((t) => `<label class="seg-opt"><input type="radio" name="shakeTam" value="${t.id}" ${t.id === shakeTam ? 'checked' : ''}><span><b>${t.ml}ml</b><i>${brl(t.preco)}</i></span></label>`).join('')}
      </div></fieldset>
      <div class="grid" id="shakeCards"></div>`;
    renderShakeCards();
  }
  function renderShakeCards() {
    const t = byId(SHAKE_TAMANHOS, shakeTam);
    $('#shakeCards').innerHTML = SHAKE_SABORES.map((s) => {
      const key = `shake:${s.id}:${t.id}`;
      const inCart = cart.find((c) => c.key === key);
      const falta = !ok(s.id);
      const btn = falta ? '<button class="add-btn" type="button" disabled>Em falta</button>'
        : inCart ? qtyHTML(key, inCart.quantidade, 'Quantidade de ' + s.nome)
        : `<button class="add-btn" type="button" data-shake="${s.id}" aria-label="Adicionar ${esc(s.nome)} ${t.ml}ml">Adicionar</button>`;
      return `<article class="card${falta ? ' em-falta' : ''}">
        ${img(s.foto, 'Shake de açaí sabor ' + s.nome, 480, 480, 'card-photo')}
        <div class="card-body">
          <h3>${esc(s.nome)}</h3>
          <p class="desc">${esc(s.descricao)}</p>
          <div class="card-foot"><div class="price"><small>${t.ml}ml</small> ${brl(t.preco)}</div>${btn}</div>
        </div></article>`;
    }).join('');
  }
  function addShake(id) {
    const s = byId(SHAKE_SABORES, id), t = byId(SHAKE_TAMANHOS, shakeTam);
    if (!s || !t) return;
    addOrBump({ key: `shake:${s.id}:${t.id}`, id: `${s.id}-${t.ml}`, nome: 'Shake de Açaí — ' + s.nome, preco: t.preco, quantidade: 1, detalhes: t.ml + 'ml', stocks: [s.id] });
  }

  /* ---------- COPO e MARMITA ---------- */
  function renderCopoMarmita() {
    const copos = ACAI_BASES.filter((b) => b.id.startsWith('copo'));
    $('#copoBox').innerHTML = `<article class="card wide">
      ${img('img/copos3.webp', 'Copos de açaí de 300, 500 e 700ml', 720, 540, 'card-photo')}
      <div class="card-body">
        <ul class="size-list">${copos.map((c) => `<li><span class="pill-size">${c.curto}</span><strong class="price">${brl(c.preco)}</strong>
          <button class="add-btn" type="button" data-base="${c.id}" ${ok(c.id) ? '' : 'disabled'} aria-label="Montar ${esc(c.nome)}">${ok(c.id) ? 'Montar' : 'Em falta'}</button></li>`).join('')}</ul>
        <p class="desc">Cremoso, saboroso, do seu jeito: escolha frutas, acompanhamentos e adicionais.</p>
      </div></article>`;
    const m = byId(ACAI_BASES, 'marmita-1kg');
    $('#marmitaBox').innerHTML = `<article class="card wide">
      ${img('img/marmita.webp', 'Marmita de açaí de 1kg com morango e banana', 720, 540, 'card-photo')}
      <div class="card-body">
        <div class="marmita-row"><span class="pill-size">1kg</span><strong class="price big">${brl(m.preco)}</strong></div>
        <p class="desc">Monte a sua com frutas, acompanhamentos e adicionais do jeito que você gosta.</p>
        <button class="add-btn big" type="button" data-base="${m.id}" ${ok(m.id) ? '' : 'disabled'}>${ok(m.id) ? 'Montar minha marmita' : 'Em falta'}</button>
      </div></article>`;
  }

  /* ---------- CARRINHO ---------- */
  function renderCart() {
    const list = $('#cartList');
    if (!cart.length) {
      list.innerHTML = '<div class="cart-empty"><span aria-hidden="true">🍇</span><strong>Seu pedido está vazio</strong><p>Monte um açaí ou escolha um shake para começar.</p><button class="ghost-btn" type="button" id="goMenu">Ver o cardápio</button></div>';
    } else {
      list.innerHTML = cart.map((it) => `<div class="cart-item">
          <div>
            <h3>${esc(it.nome)}</h3>
            ${it.detalhes ? `<div class="det">${esc(it.detalhes).split(' · ').join('<br>')}</div>` : ''}
            ${qtyHTML(it.key, it.quantidade, 'Quantidade de ' + it.nome)}
          </div>
          <div class="line-price">${brl(it.preco * it.quantidade)}</div>
        </div>`).join('');
    }
    const { sub, hasConsulte } = cartTotals();
    const dist = entregaAtual && entregaAtual.distanceKm != null ? ' · ' + kmLabel(entregaAtual.distanceKm) : '';
    $('#totals').innerHTML = `
      <div class="row"><span>Itens</span><span>${brl(sub)}</span></div>
      <div class="row"><span>${fulfillment === 'retirada' ? 'Retirada na loja' : 'Taxa de entrega' + dist}</span><span>${fulfillment === 'retirada' ? 'sem taxa' : esc(taxaTexto(entregaAtual))}</span></div>
      <div class="row total"><span>Total</span><span>${esc(totalLabel(sub, hasConsulte, fulfillment === 'retirada' ? { retirada: true, taxa: 0 } : entregaAtual))}</span></div>`;
    renderEntregaBox();
    $('#confirmOrder').disabled = cart.length === 0;
    $('#orderFields').style.display = cart.length ? 'grid' : 'none';
    const n = cartCount();
    const c = $('#cartCount');
    c.textContent = n;
    c.classList.toggle('show', n > 0);
    $('#openCart').setAttribute('aria-label', n ? `Abrir meu pedido, ${n} ${n === 1 ? 'item' : 'itens'}` : 'Abrir meu pedido');
    $('#obCount').textContent = n;
    $('#obTotal').textContent = brl(sub);
    updateOrderBar();
    renderPay();
    renderTroco();
    renderFulfillment();
  }

  let inBuilder = false;
  function updateOrderBar() {
    const bar = $('#orderBar');
    const show = cart.length > 0 && !inBuilder && !$('#drawer').classList.contains('open') && !$('#sendScreen').classList.contains('open');
    if (show) { bar.hidden = false; requestAnimationFrame(() => bar.classList.add('show')); }
    else { bar.classList.remove('show'); setTimeout(() => { if (!bar.classList.contains('show')) bar.hidden = true; }, 250); }
  }

  function renderPay() {
    const box = $('#payOpts');
    if (!box.dataset.built) {
      box.dataset.built = '1';
      box.innerHTML = PAY_OPTS.map((p) => `<label class="pay-card" data-pay="${esc(p.id)}">
        <input type="radio" name="pagamento" value="${esc(p.id)}">
        <span class="pay-icon" aria-hidden="true">${p.icon}</span>
        <span class="pay-txt"><strong>${esc(p.id)}</strong><small>${esc(p.hint)}</small></span>
      </label>`).join('');
    }
    $$('.pay-card', box).forEach((l) => {
      const on = l.dataset.pay === pagamento;
      l.classList.toggle('on', on);
      l.querySelector('input').checked = on;
    });
  }
  function renderTroco() {
    $('#trocoWrap').hidden = pagamento !== 'Dinheiro';
    $('#trocoField').hidden = !(pagamento === 'Dinheiro' && trocoOpt() === 'com');
  }
  const trocoOpt = () => ($('input[name="trocoOpt"]:checked') || {}).value || 'sem';

  function renderFulfillment() {
    const ret = fulfillment === 'retirada';
    $('#enderecoBox').hidden = ret;
    $('#retiradaNote').hidden = !ret;
    $('#lojaEnd').textContent = STORE_ADDRESS;
  }

  function renderAll() {
    renderShakeCards();
    renderCart();
    if ($('#bbCart')) updateBuilder();
  }

  function openCart() {
    ensureRuas();
    $('#overlay').hidden = false;
    document.body.classList.add('lock');
    requestAnimationFrame(() => {
      $('#overlay').classList.add('open');
      $('#drawer').classList.add('open');
      $('#drawer').focus({ preventScroll: true });
    });
    $('#drawer').setAttribute('aria-hidden', 'false');
    updateOrderBar();
  }
  function closeCart(force) {
    if (blockLeave && !force) return;
    $('#overlay').classList.remove('open');
    $('#drawer').classList.remove('open');
    $('#drawer').setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lock');
    setTimeout(() => { $('#overlay').hidden = true; }, 280);
    updateOrderBar();
    $('#openCart').focus({ preventScroll: true });
  }

  /* ---------- RUAS ---------- */
  function ensureRuas() {
    if (ruasPromise) return ruasPromise;
    ruasPromise = fetch('ruas.json').then((r) => r.json()).then((d) => {
      ruasData = d || { ruas: [], bairros: [] };
      ruasIdx = (ruasData.ruas || []).map((r) => ({ r, full: norm(r.nome), nk: nameKey(r.nome) }));
      const dl = $('#bairroList');
      if (dl && (ruasData.bairros || []).length) dl.innerHTML = ruasData.bairros.map((x) => `<option value="${esc(x)}"></option>`).join('');
    }).catch((e) => { console.warn('Não foi possível carregar ruas.json', e); ruasPromise = null; });
    return ruasPromise;
  }
  const STREET_PREFIX = /^(rua|r|av|avenida|travessa|tr|alameda|praca|estrada|rodovia|beco|viela|via|largo|acesso|corredor)\s+/;
  function nameKey(nome) { return norm(nome).replace(STREET_PREFIX, ''); }
  function filterRuas(q) {
    const nq = norm(q).replace(STREET_PREFIX, '').trim();
    if (nq.length < 2) return [];
    const starts = [], mid = [];
    for (const x of ruasIdx) {
      if (x.nk.startsWith(nq) || x.full.startsWith(nq)) starts.push(x.r);
      else if (x.nk.includes(nq) || x.full.includes(nq)) mid.push(x.r);
      if (starts.length >= 30) break;
    }
    return starts.concat(mid).slice(0, 30);
  }

  function bindCombo() {
    const input = $('#rua');
    const list = $('#ruaList');
    let idx = -1;
    let items = [];
    const close = () => { list.hidden = true; idx = -1; input.setAttribute('aria-expanded', 'false'); };
    const paint = () => {
      list.innerHTML = items.map((r, i) => {
        const extra = r.bairro || (r.bairros ? r.bairros.join(', ') : '');
        return `<button type="button" role="option" id="rua-opt-${i}" data-i="${i}" aria-selected="${i === idx}" class="${i === idx ? 'active' : ''}">${esc(r.nome)}${extra ? `<div class="muted">${esc(extra)}</div>` : ''}</button>`;
      }).join('');
      if (idx >= 0) input.setAttribute('aria-activedescendant', 'rua-opt-' + idx); else input.removeAttribute('aria-activedescendant');
    };
    const open = async () => {
      await ensureRuas();
      items = filterRuas(input.value);
      if (!items.length) {
        if (input.value.trim().length < 2) { close(); return; }
        list.innerHTML = '<div class="muted">Nenhuma rua encontrada. Você pode usar o nome que digitou.</div>';
      } else paint();
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    };
    input.addEventListener('input', () => { ruaEscolhida = ''; idx = -1; open(); });
    input.addEventListener('focus', () => { if (input.value.length >= 2) open(); else ensureRuas(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); idx = Math.min(items.length - 1, idx + 1); paint(); const a = $('.active', list); if (a) a.scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(0, idx - 1); paint(); const a = $('.active', list); if (a) a.scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter' && idx >= 0 && items[idx]) { e.preventDefault(); escolherRua(items[idx]); close(); }
      else if (e.key === 'Escape' && !list.hidden) { e.stopPropagation(); close(); }
    });
    list.addEventListener('mousedown', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      e.preventDefault();
      if (items[btn.dataset.i]) escolherRua(items[btn.dataset.i]);
      close();
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('#ruaCombo')) close(); });
    input.addEventListener('blur', () => {
      const v = input.value.trim();
      if (v && fulfillment === 'entrega') calcularEntrega(v);
    });
  }
  function escolherRua(r) {
    $('#rua').value = r.nome;
    ruaEscolhida = r.nome;
    clearInvalid($('#rua'));
    if (r.bairro && !$('#bairro').value) $('#bairro').value = r.bairro;
    calcularEntrega(r.nome);
  }

  function renderEntregaBox() {
    const box = $('#entregaBox');
    if (!box) return;
    if (fulfillment === 'retirada' || !($('#rua').value || '').trim()) { box.hidden = true; return; }
    box.hidden = false;
    box.classList.toggle('fora', !!(entregaAtual && entregaAtual.foraDaArea));
    if (!entregaAtual) { box.innerHTML = 'Calculando a distância e a taxa de entrega…'; return; }
    if (entregaAtual.error) { box.innerHTML = esc(entregaAtual.error); return; }
    const metodo = entregaAtual.metodo === 'osrm' ? 'pela rota de carro' : 'estimada (linha reta com correção)';
    let html = '';
    if (entregaAtual.foraDaArea) {
      html += '<strong>Fora da área de entrega, combine pelo WhatsApp.</strong>';
      if (entregaAtual.distanceKm != null) html += ' Distância aproximada: ' + kmLabel(entregaAtual.distanceKm) + '.';
    } else {
      html += 'Cerca de <span class="km">' + kmLabel(entregaAtual.distanceKm) + '</span> ' + metodo + '. ';
      html += 'Taxa de entrega: <span class="km">' + esc(taxaTexto(entregaAtual)) + '</span>.';
    }
    html += '<div class="nota-taxa">Estimativa pela rua. O número do endereço não altera o cálculo.</div>';
    box.innerHTML = html;
  }

  async function calcularEntrega(nome) {
    nome = (nome || $('#rua').value || '').trim();
    if (!nome) { entregaAtual = null; renderCart(); return; }
    if (entregaAtual && entregaAtual.consultada === norm(nome) && !entregaAtual.error) return;
    entregaAtual = null;
    renderEntregaBox();
    try {
      const data = await api('/api/entrega?rua=' + encodeURIComponent(nome));
      const atual = ($('#rua').value || '').trim();
      if (atual && norm(atual) !== norm(nome) && norm(nome) !== norm(ruaEscolhida)) return;
      entregaAtual = Object.assign({ consultada: norm(nome) }, data);
    } catch (e) {
      entregaAtual = { error: e.status == null ? 'Sem conexão com o servidor. A taxa será confirmada pelo WhatsApp.' : (e.message || 'Não consegui calcular a taxa agora.') };
    }
    renderCart();
  }

  /* ---------- FORMULÁRIO ---------- */
  function collectCustomer() {
    const ret = fulfillment === 'retirada';
    return {
      nome: $('#nome').value.trim(),
      telefone: $('#telefone').value.trim(),
      rua: ret ? '' : $('#rua').value.trim(),
      numero: ret ? '' : $('#numero').value.trim(),
      bairro: ret ? '' : $('#bairro').value.trim(),
      complemento: ret ? '' : $('#complemento').value.trim()
    };
  }
  function markInvalid(el, msg) {
    el.setAttribute('aria-invalid', 'true');
    const f = el.closest('.field') || el.parentElement;
    if (f) f.classList.add('invalid');
    showError(msg, el);
  }
  function clearInvalid(el) {
    el.removeAttribute('aria-invalid');
    const f = el.closest('.field');
    if (f) f.classList.remove('invalid');
  }
  function showError(msg, el) {
    const e = $('#formError');
    e.textContent = msg;
    e.hidden = false;
    if (el && el.scrollIntoView) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (el.focus) el.focus({ preventScroll: true }); }
  }
  function hideError() { $('#formError').hidden = true; }

  function validateForm() {
    $$('[aria-invalid]').forEach(clearInvalid);
    $('#payFieldset').classList.remove('invalid');
    hideError();
    if (!cart.length) { showError('Escolha pelo menos um item.'); return false; }
    const c = collectCustomer();
    if (!c.nome) { markInvalid($('#nome'), 'Preencha o seu nome.'); return false; }
    if (!c.telefone) { markInvalid($('#telefone'), 'Preencha o telefone.'); return false; }
    if (fulfillment === 'entrega') {
      if (!c.rua) { markInvalid($('#rua'), 'Escolha ou digite a rua.'); return false; }
      if (!c.numero) { markInvalid($('#numero'), 'Preencha o número do endereço.'); return false; }
    }
    if (!pagamento) {
      $('#payFieldset').classList.add('invalid');
      showError('Escolha a forma de pagamento: Pix, Cartão ou Dinheiro.', $('#payFieldset'));
      return false;
    }
    if (pagamento === 'Dinheiro' && trocoOpt() === 'com' && !$('#troco').value.trim()) {
      markInvalid($('#troco'), 'Diga para quanto você precisa de troco, ou marque "Não preciso de troco".');
      return false;
    }
    return true;
  }

  async function confirmarPedido() {
    if (!validateForm()) return;
    const falta = cart.find((it) => (it.stocks || []).some((id) => !ok(id)));
    if (falta) { showError('Tire do pedido os itens que estão em falta: ' + falta.nome); return; }
    const btn = $('#confirmOrder');
    btn.disabled = true;
    btn.textContent = 'Enviando…';
    const comTroco = pagamento === 'Dinheiro' && trocoOpt() === 'com';
    const body = {
      items: cart.map((it) => ({ id: it.id, nome: it.nome, quantidade: it.quantidade, preco: it.preco, detalhes: it.detalhes || '', consulte: false })),
      customer: collectCustomer(),
      fulfillment,
      paymentMethod: pagamento,
      troco: comTroco ? $('#troco').value.trim() : '',
      semTroco: pagamento === 'Dinheiro' && !comTroco
    };
    try {
      const order = await api('/api/orders', { method: 'POST', body });
      const pending = Object.assign({}, order, { whatsappOpened: false });
      savePending(pending);
      whatsappOpened = false;
      mostrarTelaEnvio(pending);
      closeCart(true);
    } catch (e) {
      showError(e.status == null
        ? 'Não consegui gravar o pedido. Verifique sua conexão e tente de novo.'
        : e.message);
    } finally {
      btn.disabled = cart.length === 0;
      btn.textContent = 'Confirmar pedido';
    }
  }

  function mostrarTelaEnvio(order) {
    blockLeave = !order.whatsappOpened;
    whatsappOpened = Boolean(order.whatsappOpened);
    const el = $('#sendScreen');
    const c = order.customer || {};
    const ret = order.entrega && order.entrega.retirada;
    const itens = (order.items || []).map((it) => {
      const preco = it.preco == null || it.consulte ? 'consulte' : brl(it.preco * (it.quantidade || 1));
      return `<li><strong>${it.quantidade}× ${esc(it.nome)}</strong> — ${preco}${it.detalhes ? `<br><small>${esc(it.detalhes).split(' · ').join('<br>')}</small>` : ''}</li>`;
    }).join('');
    $('#sendAlert').textContent = whatsappOpened
      ? 'Pedido pronto. Se ainda não mandou, toque em Abrir WhatsApp de novo ou em Já enviei.'
      : 'Falta enviar seu pedido no WhatsApp';
    $('#sendCode').textContent = order.code;
    $('#sendSummary').innerHTML = `
      <ul class="send-items">${itens}</ul>
      <p><strong>${ret ? 'Entrega:' : 'Taxa de entrega:'}</strong> ${ret ? 'retirada na loja' : esc(taxaTexto(order.entrega)) + (order.entrega && order.entrega.distanceKm != null ? ' · ' + kmLabel(order.entrega.distanceKm) : '')}</p>
      <p><strong>Total:</strong> ${esc(pedidoTotalLabel(order))}</p>
      <p><strong>Nome:</strong> ${esc(c.nome || '')}<br>
         <strong>Telefone:</strong> ${esc(c.telefone || '')}<br>
         ${ret ? `<strong>Retirada:</strong> ${esc(STORE_ADDRESS)}` : `<strong>Endereço:</strong> ${esc(enderecoTexto(c))}${c.complemento ? '<br><strong>Complemento:</strong> ' + esc(c.complemento) : ''}`}</p>
      <p><strong>Pagamento:</strong> ${esc(pagamentoTexto(order))}</p>`;
    $('#btnJaEnviei').hidden = !whatsappOpened;
    $('#btnReabrir').hidden = !whatsappOpened;
    el.classList.add('open');
    document.body.classList.add('lock');
    updateOrderBar();
    if (location.hash !== '#enviar') history.pushState({ send: true, code: order.code }, '', location.pathname + '#enviar');
  }

  function abrirWhatsApp() {
    const order = loadPending();
    if (!order) return;
    if (!order.paymentMethod) { toast('Pedido sem forma de pagamento. Refaça o pedido.'); return; }
    window.open(whatsappUrl(order), '_blank', 'noopener');
    order.whatsappOpened = true;
    whatsappOpened = true;
    blockLeave = false;
    savePending(order);
    $('#sendAlert').textContent = 'Se o WhatsApp abriu, toque em Já enviei quando terminar.';
    $('#btnJaEnviei').hidden = false;
    $('#btnReabrir').hidden = false;
    api('/api/orders/' + encodeURIComponent(order.code) + '/enviado', { method: 'POST' }).catch(() => {});
  }

  function jaEnviei() {
    const order = loadPending();
    if (!order || !order.whatsappOpened) { toast('Primeiro toque em Pedir pelo WhatsApp.'); return; }
    const code = order.code;
    clearPending();
    blockLeave = false;
    $('#sendScreen').classList.remove('open');
    document.body.classList.remove('lock');
    cart.splice(0, cart.length);
    renderAll();
    toast('Pedido ' + code + ' enviado. Acompanhe pelo código.');
    setTimeout(() => { location.href = 'acompanhar.html?codigo=' + encodeURIComponent(code); }, 600);
  }

  function maybeRestoreSend() {
    const p = loadPending();
    if (p && p.code) mostrarTelaEnvio(p);
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', (e) => {
    const sh = e.target.closest('[data-shake]');
    if (sh) { addShake(sh.dataset.shake); return; }
    const bs = e.target.closest('[data-base]');
    if (bs && !bs.disabled) { preselectBase(bs.dataset.base); return; }
    const qb = e.target.closest('.qty-btn');
    if (qb) {
      const key = (qb.closest('[data-key]') || {}).dataset && qb.closest('[data-key]').dataset.key;
      const d = Number(qb.dataset.delta);
      if (key === 'build-qty') { B.qty = Math.max(1, Math.min(99, B.qty + d)); keepFocus(updateBuilder); }
      else if (key) { const cur = cart.find((c) => c.key === key); setQty(key, (cur ? cur.quantidade : 0) + d); }
      return;
    }
    if (e.target.closest('#addBuild')) { addBuildToCart(); return; }
    if (e.target.closest('#bbCart') || e.target.closest('#orderBar')) { openCart(); return; }
    if (e.target.closest('#goMenu')) { closeCart(true); document.getElementById('montar').scrollIntoView({ behavior: 'smooth' }); }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'base') { B.base = t.value; updateBuilder(); }
    else if (t.dataset && t.dataset.group) {
      const set = { frutas: B.frutas, acomps: B.acomps, adics: B.adics }[t.dataset.group];
      if (t.checked) set.add(t.value); else set.delete(t.value);
      updateBuilder();
    }
    else if (t.name === 'shakeTam') { shakeTam = t.value; renderShakeCards(); }
    else if (t.name === 'pagamento') { pagamento = t.value; renderPay(); renderTroco(); $('#payFieldset').classList.remove('invalid'); hideError(); }
    else if (t.name === 'trocoOpt') { renderTroco(); if (t.value === 'com') $('#troco').focus(); }
    else if (t.name === 'fulfillment') {
      fulfillment = t.value;
      if (fulfillment === 'retirada') entregaAtual = { retirada: true, taxa: 0, foraDaArea: false };
      else { entregaAtual = null; const v = $('#rua').value.trim(); if (v) calcularEntrega(v); }
      hideError();
      renderCart();
    }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'bObs') B.obs = e.target.value;
    if (e.target.closest && e.target.closest('#orderFields')) { clearInvalid(e.target); if (e.target.id !== 'rua') hideError(); }
  });

  $('#openCart').addEventListener('click', openCart);
  $('#closeCart').addEventListener('click', () => closeCart());
  $('#overlay').addEventListener('click', () => closeCart());
  $('#confirmOrder').addEventListener('click', confirmarPedido);
  $('#btnEnviarWa').addEventListener('click', abrirWhatsApp);
  $('#btnReabrir').addEventListener('click', abrirWhatsApp);
  $('#btnJaEnviei').addEventListener('click', jaEnviei);

  window.addEventListener('beforeunload', (e) => {
    const p = loadPending();
    if (blockLeave && p && !p.whatsappOpened) { e.preventDefault(); e.returnValue = 'Falta enviar seu pedido no WhatsApp'; }
  });
  window.addEventListener('popstate', () => {
    const p = loadPending();
    if (p && !p.whatsappOpened) { mostrarTelaEnvio(p); toast('Falta enviar seu pedido no WhatsApp'); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const p = loadPending();
    if (p && !p.whatsappOpened) { e.preventDefault(); toast('Falta enviar seu pedido no WhatsApp'); return; }
    if ($('#drawer').classList.contains('open')) closeCart();
  });

  /* ---------- abas e barra de pedido (observam a rolagem) ---------- */
  const secs = ['montar', 'shake', 'copo', 'marmita'].map((id) => document.getElementById(id));
  const io = new IntersectionObserver((entries) => {
    const vis = entries.filter((en) => en.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (vis) $$('.tab').forEach((t) => { const on = t.dataset.sec === vis.target.id; t.classList.toggle('active', on); if (on) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
  }, { rootMargin: '-35% 0px -45% 0px', threshold: [0, 0.15] });
  secs.forEach((s) => io.observe(s));
  const ioB = new IntersectionObserver((en) => { inBuilder = en[0].isIntersecting; updateOrderBar(); }, { rootMargin: '0px 0px -10% 0px' });
  ioB.observe($('#builder'));

  /* ---------- início ---------- */
  renderBuilder();
  renderShakeBox();
  renderCopoMarmita();
  renderAll();
  bindCombo();
  maybeRestoreSend();
  if ('requestIdleCallback' in window) requestIdleCallback(ensureRuas); else setTimeout(ensureRuas, 2500);
  carregarEstoque().then((st) => {
    estoque = st || {};
    ['frutas', 'acomps', 'adics'].forEach((g) => { const set = B[g]; [...set].forEach((id) => { if (!ok(id)) set.delete(id); }); });
    if (B.base && !ok(B.base)) B.base = null;
    renderBuilder();
    renderCopoMarmita();
    renderAll();
  });
})();
