// Demo do RachaScore sem backend: intercepta o fetch pro Supabase e responde
// com um "mini PostgREST" em memória (persistido no localStorage do navegador).
// Só pra demo/prints — não faz parte do app.
;(function () {
  const BASE = 'https://demo.supabase.co'
  const DB_KEY = 'rachascore-demo-db-v1'
  const SESSION_KEY = 'sb-demo-auth-token'
  const USER_ID = 'u-org'
  const now = Date.now()
  const iso = (ms) => new Date(ms).toISOString()
  const dia = 24 * 3600 * 1000

  // armazenamento em memória: cada abertura da demo começa do zero (e funciona
  // mesmo em iframe sandbox, onde o localStorage de verdade dá erro)
  const mem = new Map()
  const storage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
    clear: () => mem.clear(),
    key: (i) => [...mem.keys()][i] ?? null,
    get length() {
      return mem.size
    },
  }
  Object.defineProperty(window, 'localStorage', { value: storage, configurable: true })
  // tutorial já visto? (?tour=off na URL do iframe pula todos — usado nos prints)
  if (location.search.includes('tour=off')) {
    for (const t of ['inicio', 'grupo', 'racha', 'placar-volei', 'placar-futebol']) storage.setItem(`rachascore-tour:${t}`, 'visto')
  }

  // ---------- dados de exemplo ----------
  function seed() {
    const nomes = [
      'Você', 'Bruno Lima', 'Carla Souza', 'Diego Alves', 'Elisa Rocha', 'Fábio Nunes',
      'Gabi Torres', 'Hugo Martins', 'Iara Costa', 'João Pedro', 'Karen Dias', 'Léo Ramos',
    ]
    const jogadores = nomes.map((nome, i) => ({
      id: `j${i}`,
      nome,
      user_id: i === 0 ? USER_ID : i < 8 ? `u${i}` : null,
      email: null,
      convite_token: null,
      created_at: iso(now - 90 * dia),
    }))
    const grupos = [
      { id: 'g1', nome: 'Vôlei de Quinta', dono_id: USER_ID, convite_token: 'tok-g1', created_at: iso(now - 90 * dia) },
      { id: 'g2', nome: 'Futebol da Firma', dono_id: 'u3', convite_token: 'tok-g2', created_at: iso(now - 120 * dia) },
    ]
    const membros_grupo = [
      ...jogadores.map((j) => ({ grupo_id: 'g1', jogador_id: j.id, is_admin: j.id === 'j0', created_at: iso(now - 80 * dia) })),
      ...jogadores.slice(0, 10).map((j) => ({ grupo_id: 'g2', jogador_id: j.id, is_admin: false, created_at: iso(now - 80 * dia) })),
    ]
    const rachas = [
      { id: 'r1', grupo_id: 'g1', modalidade: 'volei', modo: 'rapido', tamanho_equipe: 4, config: { num_sets: 1, pontos_set: 21 }, data_hora: iso(now + 2 * 3600 * 1000), local: 'Arena Beira-Mar', limite_jogadores: 10, finalizado: false, created_at: iso(now - 3 * dia) },
      { id: 'r2', grupo_id: 'g1', modalidade: 'volei', modo: 'torneio', tamanho_equipe: 4, config: { num_sets: 3, pontos_set: 15 }, data_hora: iso(now - 7 * dia), local: 'Arena Beira-Mar', limite_jogadores: 12, finalizado: true, created_at: iso(now - 10 * dia) },
      { id: 'r3', grupo_id: 'g1', modalidade: 'futebol', modo: 'rapido', tamanho_equipe: 5, config: { minutos: 10, gols: 2 }, data_hora: iso(now - 14 * dia), local: 'Quadra do Clube', limite_jogadores: null, finalizado: true, created_at: iso(now - 15 * dia) },
    ]
    const presencas_racha = []
    jogadores.forEach((j, i) => {
      const status = i < 10 ? 'confirmado' : i === 10 ? 'espera' : 'ausente'
      presencas_racha.push({ racha_id: 'r1', jogador_id: j.id, status, time_id: null, created_at: iso(now - 2 * dia), pediu_vaga_em: iso(now - 2 * dia + i * 60000) })
      presencas_racha.push({ racha_id: 'r2', jogador_id: j.id, status: i < 8 ? 'confirmado' : 'ausente', time_id: i < 8 ? (i % 2 ? 'tB2' : 'tA2') : null, created_at: iso(now - 9 * dia), pediu_vaga_em: iso(now - 9 * dia) })
      presencas_racha.push({ racha_id: 'r3', jogador_id: j.id, status: i < 10 ? 'confirmado' : 'ausente', time_id: null, created_at: iso(now - 15 * dia), pediu_vaga_em: iso(now - 15 * dia) })
    })
    const times = [
      { id: 'tA', racha_id: 'r1', nome: 'Time Bruno', sorteio: true, created_at: iso(now - dia) },
      { id: 'tB', racha_id: 'r1', nome: 'Time Carla', sorteio: true, created_at: iso(now - dia) },
      { id: 'tA2', racha_id: 'r2', nome: 'Tubarões', sorteio: true, created_at: iso(now - 8 * dia) },
      { id: 'tB2', racha_id: 'r2', nome: 'Gaivotas', sorteio: true, created_at: iso(now - 8 * dia) },
      { id: 'tA3', racha_id: 'r3', nome: 'Coletes', sorteio: true, created_at: iso(now - 14 * dia) },
      { id: 'tB3', racha_id: 'r3', nome: 'Sem colete', sorteio: true, created_at: iso(now - 14 * dia) },
    ]
    // time do sorteio do r1
    ;['j1', 'j3', 'j5', 'j7'].forEach((id) => (presencas_racha.find((p) => p.racha_id === 'r1' && p.jogador_id === id).time_id = 'tA'))
    ;['j2', 'j4', 'j6', 'j0'].forEach((id) => (presencas_racha.find((p) => p.racha_id === 'r1' && p.jogador_id === id).time_id = 'tB'))

    const partidas = [
      { id: 'p1', racha_id: 'r1', time_a_id: 'tA', time_b_id: 'tB', status: 'finalizada', placar_a: 0, placar_b: 1, vencedor_id: 'tB', cronometro_segundos: 1140, cronometro_rodando: false, cronometro_atualizado_em: null, created_at: iso(now - 40 * 60000) },
      { id: 'p5', racha_id: 'r1', time_a_id: 'tA', time_b_id: 'tB', status: 'finalizada', placar_a: 1, placar_b: 0, vencedor_id: 'tA', cronometro_segundos: 1500, cronometro_rodando: false, cronometro_atualizado_em: null, created_at: iso(now - 25 * 60000) },
      { id: 'p2', racha_id: 'r1', time_a_id: 'tA', time_b_id: 'tB', status: 'em_andamento', placar_a: 0, placar_b: 0, vencedor_id: null, cronometro_segundos: 0, cronometro_rodando: false, cronometro_atualizado_em: null, created_at: iso(now - 10 * 60000) },
      { id: 'p3', racha_id: 'r2', time_a_id: 'tA2', time_b_id: 'tB2', status: 'finalizada', placar_a: 2, placar_b: 1, vencedor_id: 'tA2', cronometro_segundos: 2280, cronometro_rodando: false, cronometro_atualizado_em: null, created_at: iso(now - 7 * dia) },
      { id: 'p4', racha_id: 'r3', time_a_id: 'tA3', time_b_id: 'tB3', status: 'em_andamento', placar_a: 2, placar_b: 1, vencedor_id: null, cronometro_segundos: 412, cronometro_rodando: false, cronometro_atualizado_em: null, created_at: iso(now - 14 * dia) },
    ]
    const sets = [
      { id: 's1', partida_id: 'p1', numero: 1, placar_a: 18, placar_b: 21, vencedor_id: 'tB', created_at: iso(now - 40 * 60000) },
      { id: 's6', partida_id: 'p5', numero: 1, placar_a: 21, placar_b: 16, vencedor_id: 'tA', created_at: iso(now - 25 * 60000) },
      { id: 's2', partida_id: 'p2', numero: 1, placar_a: 7, placar_b: 5, vencedor_id: null, created_at: iso(now - 10 * 60000) },
      { id: 's3', partida_id: 'p3', numero: 1, placar_a: 15, placar_b: 12, vencedor_id: 'tA2', created_at: iso(now - 7 * dia) },
      { id: 's4', partida_id: 'p3', numero: 2, placar_a: 13, placar_b: 15, vencedor_id: 'tB2', created_at: iso(now - 7 * dia) },
      { id: 's5', partida_id: 'p3', numero: 3, placar_a: 15, placar_b: 10, vencedor_id: 'tA2', created_at: iso(now - 7 * dia) },
    ]
    const escalacoes_partida = []
    ;['p1', 'p2'].forEach((pid) => {
      ;['j1', 'j3', 'j5', 'j7'].forEach((jid) => escalacoes_partida.push({ partida_id: pid, jogador_id: jid, time_id: 'tA' }))
      ;['j2', 'j4', 'j6', 'j0'].forEach((jid) => escalacoes_partida.push({ partida_id: pid, jogador_id: jid, time_id: 'tB' }))
    })
    ;['j0', 'j2', 'j4', 'j6', 'j8'].forEach((jid) => escalacoes_partida.push({ partida_id: 'p4', jogador_id: jid, time_id: 'tA3' }))
    ;['j1', 'j3', 'j5', 'j7', 'j9'].forEach((jid) => escalacoes_partida.push({ partida_id: 'p4', jogador_id: jid, time_id: 'tB3' }))

    const motivos = ['pinga', 'lob', 'corte', 'bloqueio', 'saque', 'erro_adversario']
    const eventos_ponto = []
    let n = 0
    const ev = (partida_id, set_id, time_id, jogador_id, motivo, extra = {}) =>
      eventos_ponto.push({ id: `e${n++}`, partida_id, set_id, time_id, jogador_id, assistencia_jogador_id: null, motivo, tipo_erro: null, created_at: iso(now - 30 * 60000 + n * 1000), ...extra })
    const timeA = ['j1', 'j3', 'j5', 'j7']
    const timeB = ['j2', 'j4', 'j6', 'j0']
    for (let i = 0; i < 18; i++) ev('p1', 's1', 'tA', timeA[i % 4], motivos[i % 5])
    for (let i = 0; i < 21; i++) ev('p1', 's1', 'tB', timeB[i % 4], motivos[(i + 2) % 5])
    for (let i = 0; i < 7; i++) ev('p2', 's2', 'tA', timeA[i % 4], motivos[i % 5])
    for (let i = 0; i < 5; i++) ev('p2', 's2', 'tB', timeB[i % 4], motivos[(i + 1) % 5])
    ev('p4', null, 'tA3', 'j0', null, { assistencia_jogador_id: 'j2' })
    ev('p4', null, 'tA3', 'j4', null)
    ev('p4', null, 'tB3', 'j3', null, { assistencia_jogador_id: 'j5' })

    const avaliacoes = []
    jogadores.slice(1, 8).forEach((j, i) =>
      avaliacoes.push({ racha_id: 'r2', avaliador_jogador_id: 'j0', avaliado_jogador_id: j.id, nota: 3 + (i % 3), created_at: iso(now - 6 * dia) }),
    )

    return { grupos, jogadores, membros_grupo, rachas, presencas_racha, times, partidas, sets, escalacoes_partida, eventos_ponto, cartoes: [], avaliacoes }
  }

  let db
  try {
    db = JSON.parse(localStorage.getItem(DB_KEY)) || seed()
  } catch {
    db = seed()
  }
  const salvar = () => {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db))
    } catch {}
  }
  salvar()

  // sessão fake (supabase-js lê do localStorage)
  if (!localStorage.getItem(SESSION_KEY)) {
    const user = { id: USER_ID, aud: 'authenticated', role: 'authenticated', email: 'voce@exemplo.com', user_metadata: { nome: 'Você' }, app_metadata: {}, created_at: iso(now) }
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ access_token: 'demo', token_type: 'bearer', expires_in: 3600 * 24 * 365, expires_at: Math.floor(now / 1000) + 3600 * 24 * 365, refresh_token: 'demo', user }),
    )
  }

  // realtime: websocket que nunca conecta (sem ruído de reconexão)
  const RealWS = window.WebSocket
  window.WebSocket = function (url, p) {
    if (String(url).startsWith(BASE.replace('https', 'wss'))) {
      const fake = { readyState: 0, send() {}, close() {}, addEventListener() {}, removeEventListener() {} }
      return fake
    }
    return new RealWS(url, p)
  }

  // ---------- mini PostgREST ----------
  const FK_PADRAO = { jogadores: 'jogador_id', times: 'time_id', partidas: 'partida_id', rachas: 'racha_id', grupos: 'grupo_id', sets: 'set_id' }
  const uid = () => Math.random().toString(36).slice(2, 10)

  function splitTop(s) {
    const out = []
    let depth = 0
    let cur = ''
    for (const c of s) {
      if (c === '(') depth++
      if (c === ')') depth--
      if (c === ',' && depth === 0) {
        out.push(cur.trim())
        cur = ''
      } else cur += c
    }
    if (cur.trim()) out.push(cur.trim())
    return out
  }

  function parseSelect(sel) {
    return splitTop(sel || '*').map((item) => {
      const m = item.match(/^(?:([\w]+):)?([\w]+)(?:!([\w]+))?\((.*)\)$/s)
      if (m) return { embed: true, alias: m[1] || m[2], table: m[2], hint: m[3], sub: parseSelect(m[4]) }
      const [a, col] = item.includes(':') ? item.split(':') : [item, item]
      return { embed: false, alias: a, col }
    })
  }

  function tabela(nome) {
    if (nome === 'classificacao_racha') return classificacao()
    return db[nome] || (db[nome] = [])
  }

  function projetar(row, spec, origem) {
    const out = {}
    for (const s of spec) {
      if (s.embed) {
        let fk = FK_PADRAO[s.table]
        if (s.hint && s.hint.endsWith('_fkey')) fk = s.hint.replace(new RegExp(`^${origem}_`), '').replace(/_fkey$/, '')
        const alvo = tabela(s.table).find((r) => r.id === row[fk])
        out[s.alias] = alvo ? projetar(alvo, s.sub, s.table) : null
      } else if (s.col === '*') Object.assign(out, row)
      else out[s.alias] = row[s.col]
    }
    return out
  }

  function valor(v) {
    if (v === 'null') return null
    if (v === 'true') return true
    if (v === 'false') return false
    return v
  }

  function casa(row, path, expr) {
    const partes = path.split('.')
    let v = row
    for (const p of partes) v = v == null ? undefined : v[p]
    const i = expr.indexOf('.')
    let op = expr.slice(0, i)
    let arg = expr.slice(i + 1)
    let neg = false
    if (op === 'not') {
      neg = true
      const j = arg.indexOf('.')
      op = arg.slice(0, j)
      arg = arg.slice(j + 1)
    }
    let r
    const cmp = (x) => (typeof v === 'number' ? Number(x) : x)
    switch (op) {
      case 'eq': r = String(v) === String(valor(arg)) || v === valor(arg); break
      case 'neq': r = String(v) !== String(valor(arg)); break
      case 'gt': r = v > cmp(arg); break
      case 'gte': r = v >= cmp(arg); break
      case 'lt': r = v < cmp(arg); break
      case 'lte': r = v <= cmp(arg); break
      case 'is': r = valor(arg) === null ? v == null : v === valor(arg); break
      case 'in': {
        const lista = arg.replace(/^\(|\)$/g, '').split(',').map((x) => x.replace(/^"|"$/g, ''))
        r = lista.includes(String(v))
        break
      }
      default: r = true
    }
    return neg ? !r : r
  }

  const RESERVADOS = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'])

  function filtrar(rows, params, origem, spec) {
    // embeds primeiro (filtros podem usar partidas.racha_id)
    let lista = rows.map((r) => ({ raw: r, view: projetar(r, spec, origem) }))
    for (const [k, v] of params) {
      if (RESERVADOS.has(k)) continue
      lista = lista.filter(({ raw, view }) => (k.includes('.') ? casa(view, k, v) : casa(raw, k, v)))
    }
    // inner joins sem match saem
    for (const s of spec) if (s.embed && s.hint === 'inner') lista = lista.filter(({ view }) => view[s.alias] != null)
    return lista
  }

  function ordenar(lista, order) {
    if (!order) return lista
    const regras = order.split(',').map((o) => {
      const [col, dir] = o.split('.')
      return { col, desc: dir === 'desc' }
    })
    return [...lista].sort((a, b) => {
      for (const { col, desc } of regras) {
        const x = a.raw[col]
        const y = b.raw[col]
        if (x === y) continue
        const c = x == null ? 1 : y == null ? -1 : x < y ? -1 : 1
        return desc ? -c : c
      }
      return 0
    })
  }

  function resp(status, body, headers = {}) {
    return new Response(body === null ? null : JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json', ...headers },
    })
  }

  function defaults(nome, row) {
    const base = { created_at: new Date().toISOString(), ...row }
    if (!['membros_grupo', 'presencas_racha', 'escalacoes_partida', 'avaliacoes'].includes(nome) && !base.id) base.id = `${nome.slice(0, 2)}-${uid()}`
    if (nome === 'partidas') Object.assign(base, { status: 'agendada', placar_a: 0, placar_b: 0, vencedor_id: null, cronometro_segundos: 0, cronometro_rodando: false, cronometro_atualizado_em: null, ...row })
    if (nome === 'sets') Object.assign(base, { placar_a: 0, placar_b: 0, vencedor_id: null, ...row })
    if (nome === 'rachas') Object.assign(base, { finalizado: false, ...row })
    if (nome === 'times') Object.assign(base, { sorteio: false, ...row })
    return base
  }

  const CHAVES = {
    membros_grupo: ['grupo_id', 'jogador_id'],
    presencas_racha: ['racha_id', 'jogador_id'],
    escalacoes_partida: ['partida_id', 'jogador_id'],
    avaliacoes: ['racha_id', 'avaliador_jogador_id', 'avaliado_jogador_id'],
  }

  function rest(method, nome, params, headers, body) {
    const spec = parseSelect(params.get('select'))
    const accept = headers.get('accept') || ''
    const prefer = headers.get('prefer') || ''
    const umSo = accept.includes('vnd.pgrst.object')
    const devolve = prefer.includes('return=representation')

    let afetadas
    if (method === 'GET' || method === 'HEAD') {
      let lista = ordenar(filtrar(tabela(nome), params, nome, spec), params.get('order'))
      const total = lista.length
      const off = Number(params.get('offset') || 0)
      const lim = params.get('limit') ? Number(params.get('limit')) : undefined
      lista = lista.slice(off, lim !== undefined ? off + lim : undefined)
      const range = { 'content-range': `${off}-${off + Math.max(lista.length - 1, 0)}/${prefer.includes('count') ? total : '*'}` }
      if (method === 'HEAD') return resp(200, null, range)
      const dados = lista.map((x) => x.view)
      if (umSo) {
        if (dados.length !== 1) return resp(406, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned', details: `${dados.length} rows`, hint: null })
        return resp(200, dados[0], range)
      }
      return resp(200, dados, range)
    }

    if (method === 'POST') {
      const linhas = (Array.isArray(body) ? body : [body]).map((r) => defaults(nome, r))
      const chave = CHAVES[nome]
      const t = tabela(nome)
      afetadas = linhas.map((l) => {
        const existente = chave ? t.find((r) => chave.every((c) => r[c] === l[c])) : null
        if (existente && prefer.includes('merge-duplicates')) return Object.assign(existente, l)
        t.push(l)
        return l
      })
    } else if (method === 'PATCH') {
      afetadas = filtrar(tabela(nome), params, nome, spec).map(({ raw }) => Object.assign(raw, body))
    } else if (method === 'DELETE') {
      const alvo = new Set(filtrar(tabela(nome), params, nome, spec).map((x) => x.raw))
      afetadas = [...alvo]
      db[nome] = tabela(nome).filter((r) => !alvo.has(r))
    }
    salvar()
    if (!devolve) return resp(204, null)
    const dados = afetadas.map((r) => projetar(r, spec, nome))
    return resp(method === 'POST' ? 201 : 200, umSo ? dados[0] : dados)
  }

  function classificacao() {
    const linhas = {}
    for (const t of db.times) linhas[t.id] = { racha_id: t.racha_id, time_id: t.id, time_nome: t.nome, jogos: 0, vitorias: 0, empates: 0, derrotas: 0, feitos: 0, sofridos: 0, saldo: 0, pontos: 0 }
    for (const p of db.partidas.filter((x) => x.status === 'finalizada')) {
      const a = linhas[p.time_a_id]
      const b = linhas[p.time_b_id]
      if (!a || !b) continue
      a.jogos++, b.jogos++
      a.feitos += p.placar_a, a.sofridos += p.placar_b, b.feitos += p.placar_b, b.sofridos += p.placar_a
      if (p.vencedor_id === a.time_id) a.vitorias++, b.derrotas++, (a.pontos += 3)
      else if (p.vencedor_id === b.time_id) b.vitorias++, a.derrotas++, (b.pontos += 3)
      else a.empates++, b.empates++, a.pontos++, b.pontos++
    }
    return Object.values(linhas).map((l) => ({ ...l, saldo: l.feitos - l.sofridos }))
  }

  function rpc(nome, args) {
    const meuJogador = db.jogadores.find((j) => j.user_id === USER_ID)
    switch (nome) {
      case 'criar_grupo': {
        const g = defaults('grupos', { nome: args.p_nome, dono_id: USER_ID, convite_token: uid() })
        db.grupos.push(g)
        db.membros_grupo.push({ grupo_id: g.id, jogador_id: meuJogador.id, is_admin: true, created_at: g.created_at })
        salvar()
        return resp(200, g.id)
      }
      case 'atualizar_presenca': {
        const racha = db.rachas.find((r) => r.id === args.p_racha_id)
        let p = db.presencas_racha.find((x) => x.racha_id === args.p_racha_id && x.jogador_id === args.p_jogador_id)
        if (!p) db.presencas_racha.push((p = { racha_id: args.p_racha_id, jogador_id: args.p_jogador_id, status: 'ausente', time_id: null, created_at: new Date().toISOString(), pediu_vaga_em: new Date().toISOString() }))
        const confirmados = db.presencas_racha.filter((x) => x.racha_id === racha.id && x.status === 'confirmado').length
        if (args.p_quer_jogar) {
          p.pediu_vaga_em = new Date().toISOString()
          p.status = racha.limite_jogadores && confirmados >= racha.limite_jogadores ? 'espera' : 'confirmado'
        } else {
          const liberouVaga = p.status === 'confirmado'
          p.status = 'ausente'
          if (liberouVaga) {
            const prox = db.presencas_racha.filter((x) => x.racha_id === racha.id && x.status === 'espera').sort((a, b) => a.pediu_vaga_em.localeCompare(b.pediu_vaga_em))[0]
            if (prox) prox.status = 'confirmado'
          }
        }
        salvar()
        return resp(200, null)
      }
      case 'medias_avaliacao_grupo': {
        const rachasGrupo = new Map(db.rachas.filter((r) => r.grupo_id === args.p_grupo_id).map((r) => [r.id, r]))
        const acc = {}
        for (const a of db.avaliacoes.filter((x) => rachasGrupo.has(x.racha_id))) {
          const mod = rachasGrupo.get(a.racha_id).modalidade
          const k = `${a.avaliado_jogador_id}|${mod}`
          acc[k] = acc[k] || { jogador_id: a.avaliado_jogador_id, modalidade: mod, soma: 0, total_avaliacoes: 0 }
          acc[k].soma += a.nota
          acc[k].total_avaliacoes++
        }
        return resp(200, Object.values(acc).map(({ soma, ...r }) => ({ ...r, nota_media: Math.round((soma / r.total_avaliacoes) * 10) / 10 })))
      }
      case 'avaliar_jogadores': {
        for (const n of args.p_notas || []) {
          const k = { racha_id: args.p_racha_id, avaliador_jogador_id: meuJogador.id, avaliado_jogador_id: n.jogador_id ?? n.avaliado_jogador_id }
          const ex = db.avaliacoes.find((a) => CHAVES.avaliacoes.every((c) => a[c] === k[c]))
          if (ex) ex.nota = n.nota
          else db.avaliacoes.push({ ...k, nota: n.nota, created_at: new Date().toISOString() })
        }
        salvar()
        return resp(200, null)
      }
      case 'adicionar_membro_grupo': {
        const j = defaults('jogadores', { nome: args.p_nome, email: args.p_email, user_id: null })
        db.jogadores.push(j)
        db.membros_grupo.push({ grupo_id: args.p_grupo_id, jogador_id: j.id, is_admin: false, created_at: j.created_at })
        salvar()
        return resp(200, j.id)
      }
      case 'gerar_convite_jogador':
        return resp(200, uid())
      default:
        return resp(200, null)
    }
  }

  const realFetch = window.fetch.bind(window)
  window.fetch = async function (input, init = {}) {
    const url = typeof input === 'string' ? input : input.url
    if (!url.startsWith(BASE)) return realFetch(input, init)
    const u = new URL(url)
    const method = (init.method || (input instanceof Request ? input.method : 'GET')).toUpperCase()
    const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined))
    let body = init.body
    if (typeof body === 'string' && body) body = JSON.parse(body)
    await new Promise((r) => setTimeout(r, 60))

    if (u.pathname.startsWith('/auth/v1/')) {
      const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
      if (u.pathname.endsWith('/user')) return resp(200, s?.user)
      if (u.pathname.endsWith('/logout')) return resp(204, null)
      return resp(200, s)
    }
    if (u.pathname.startsWith('/rest/v1/rpc/')) return rpc(u.pathname.split('/').pop(), body || {})
    if (u.pathname.startsWith('/rest/v1/')) {
      try {
        return rest(method, u.pathname.split('/').pop(), u.searchParams, headers, body)
      } catch (e) {
        console.error('[demo] erro no mock', e)
        return resp(400, { message: String(e) })
      }
    }
    return resp(404, { message: 'demo: rota não mockada' })
  }
})()
