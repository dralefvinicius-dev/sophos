/*
 * Plano de estudo: a parte que lê a coleção e grava os limites.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Tudo que o plano muda passa por `api.backend`, e o valor de antes fica guardado
 * dentro da própria coleção, junto com o plano: vai na cópia de segurança e na
 * sincronização. Nenhum cartão é remarcado nem apagado.
 */
import { completarDatas, montarBusca } from "./cores-da-memoria.js";
import * as contas from "./plano-contas.js";
import { minutosDoRitmo, ritmoDe } from "./tempo-contas.js";

const CHAVE = "sophosPlano";
const NOME_DESFAZER = "Plano de estudo";
const DIAS_DE_CARGA = 14;
/** O motor só lembra das últimas 30 ações: com mais decks que isto, a mudança é juntada em partes para o Desfazer voltar tudo. */
const POR_VEZ = 15;
/** Ordem dos cartões no baralho filtrado e na fila de revisões (números do Anki). */
const FILTRO = { falhas: 4, entrada: 5, esquecendo: 8, atrasoRelativo: 10 };
const FILA = { esquecendo: 7, atrasoRelativo: 12 };
const quieto = { alertOnError: false };

const vazio = () => ({ v: 1, recs: [], provas: [], base: {}, soltos: {}, ordem: {}, filtrados: {}, avisos: [], dia: null, total: null, freio: null, freados: {} });
const doMotor = (v) => v ?? null;
const paraMotor = (v) => v ?? undefined;
const CAMPOS = { review: "reviewLimit", new: "newLimit" };

export function criarMotor(api) {
    const { backend, db } = api;

    async function ler() {
        try {
            const { json } = await backend.getConfigJson({ val: CHAVE }, quieto);
            return { ...vazio(), ...JSON.parse(new TextDecoder().decode(json)) };
        } catch {
            return vazio();
        }
    }
    const gravar = (estado) => backend.setConfigJson({ key: CHAVE, valueJson: new TextEncoder().encode(JSON.stringify(estado)), undoable: true }, quieto);

    /** Uma leitura da coleção: baralhos, atrasados, o que vence e os cartões novos. */
    async function fotografar() {
        const sim = (chave) => backend.getConfigJson({ val: chave }, quieto).then((r) => JSON.parse(new TextDecoder().decode(r.json)) === true, () => false);
        const [tempo, raiz, nomes, cfg, juntos] = await Promise.all([
            backend.schedTimingToday({}, quieto),
            backend.deckTree({ now: 0n }, quieto),
            backend.getDeckNames({ skipEmptyDefault: false, includeFiltered: true }, quieto),
            sim("fsrs"),
            sim("applyAllParentLimits"),
        ]);
        const hoje = tempo.daysElapsed, viraEm = Number(tempo.nextDayAt);
        const hojeISO = contas.dataDeHoje(viraEm);
        const nome = new Map(nomes.entries.map((e) => [String(e.id), e.name]));
        const filhos = new Map(), pai = new Map(), raizes = [];
        (function andar(no, acima) {
            for (const f of no.children) {
                if (f.filtered) continue;
                const d = String(f.deckId);
                filhos.set(d, []);
                pai.set(d, acima);
                if (acima) filhos.get(acima).push(d);
                else raizes.push(d);
                andar(f, d);
            }
        })(raiz, null);
        const abaixo = (d) => (filhos.has(d) ? [d, ...filhos.get(d).flatMap(abaixo)] : []);
        const acima = (d) => (pai.get(d) ? [pai.get(d), ...acima(pai.get(d))] : []);

        const [linhas, novas] = await Promise.all([
            db.all(`select d, v, count(*) from (select case when odid then odid else did end d,
                max(case when odid and odue then odue else due end, ?1 - 1) v from cards
                where type=2 and queue in (2,-2,-3) and case when odid and odue then odue else due end < ?1 + ?2) group by d, v`, hoje, DIAS_DE_CARGA),
            db.all("select id, case when odid then odid else did end from cards where type=0 and queue<>-1"),
        ]);
        const atrasados = new Map(), vencemHoje = new Map(), vencem = new Map();
        for (const [d, v, n] of linhas) {
            const did = String(d), k = Number(v) - hoje;
            if (k < 0) atrasados.set(did, n);
            else {
                if (k === 0) vencemHoje.set(did, n);
                if (!vencem.has(did)) vencem.set(did, Array(DIAS_DE_CARGA).fill(0));
                vencem.get(did)[k] = n;
            }
        }
        const baralhoDoNovo = new Map(novas.map(([id, d]) => [String(id), String(d)]));
        const somar = (mapa, d) => abaixo(d).reduce((t, x) => t + (mapa.get(x) ?? 0), 0);
        const vencemEm = (dids) => dids.reduce((t, d) => t.map((n, k) => n + (vencem.get(d)?.[k] ?? 0)), Array(DIAS_DE_CARGA).fill(0));
        return { hoje, hojeISO, viraEm, fsrs: cfg, juntos, nome, raizes, arvore: { abaixo, acima }, atrasados, vencemHoje, baralhoDoNovo, somar, vencemEm };
    }

    /** O ritmo da pessoa nos últimos 90 dias. Só conta os dias em que ela estudou. */
    let ritmoGuardado = null;
    async function medirRitmo(foto) {
        if (ritmoGuardado?.hoje === foto.hoje) return ritmoGuardado;
        const desde = (foto.viraEm - 90 * 86400) * 1000;
        const [rev, novos] = await Promise.all([
            db.all(`select case when c.odid then c.odid else c.did end d, cast((?1 - r.id/1000)/86400 as int) dia, sum(r.type=1), sum(r.time)
                from revlog r join cards c on c.id=r.cid where r.id>?2 and r.ease>0 and r.type in (1,2) group by d, dia`, foto.viraEm, desde),
            db.all(`select cast((?1 - p.ini/1000)/86400 as int) dia, count(*), sum((select sum(time) from revlog x where x.cid=p.cid and x.type=0)), sum((select count(*) from revlog x where x.cid=p.cid and x.type=0 and x.ease>0))
                from (select cid, min(id) ini from revlog where ease>0 group by cid) p where p.ini>?2 group by dia`, foto.viraEm, desde),
        ]);
        const revisoes = (dids) => {
            const daqui = new Set(dids), dias = new Set();
            let n = 0, ms = 0;
            for (const [d, dia, q, t] of rev) {
                if (!daqui.has(String(d))) continue;
                n += q;
                ms += t;
                dias.add(dia);
            }
            return { porDia: dias.size ? n / dias.size : 0, segundos: ritmoDe({ msRevisoes: ms, revisoes: n }).revisao };
        };
        const total = novos.reduce((t, [, n]) => t + n, 0);
        ritmoGuardado = {
            hoje: foto.hoje,
            revisoes,
            novosPorDia: novos.length >= 5 ? total / novos.length : null,
            segundosNovo: ritmoDe({ msNovos: novos.reduce((t, [, , ms]) => t + (ms ?? 0), 0), novos: novos.reduce((t, [, , , q]) => t + Number(q ?? 0), 0) }).novo,
        };
        return ritmoGuardado;
    }

    const buscaDaProva = (p, foto) =>
        p.tipo === "baralhos"
            ? p.dids.filter((d) => foto.nome.has(d)).map((d) => montarBusca("", foto.nome.get(d)).trim()).join(" or ")
            : p.tags.map((t) => `"tag:${t.replace(/["\\*_]/g, "\\$&")}"`).join(" or ");
    const buscar = async (search) =>
        (await backend.searchCards({ search, order: { value: { case: "none", value: {} } } }, quieto)).ids.map(String);

    /** Junta as provas: quantos novos cada uma ainda tem, sem contar cartão repetido. */
    async function analisar(provas, foto) {
        const escopos = new Map(), revisar = new Map();
        for (const p of provas) {
            const busca = buscaDaProva(p, foto);
            if (p.tipo === "baralhos") {
                const dids = new Set(p.dids.flatMap(foto.arvore.abaixo));
                escopos.set(p.id, new Set([...foto.baralhoDoNovo].filter(([, d]) => dids.has(d)).map(([id]) => id)));
                revisar.set(p.id, { dids: [...dids] });
            } else {
                escopos.set(p.id, new Set(busca ? (await buscar(`(${busca}) is:new -is:suspended`)) : []));
                const ids = new Set(busca ? await buscar(`(${busca}) is:review -is:suspended`) : []);
                const linhas = ids.size ? await db.all(`select id, case when odid and odue then odue else due end v from cards where type=2 and queue in (2,-2,-3) and v < ?`, foto.hoje + DIAS_DE_CARGA) : [];
                const vencem = Array(DIAS_DE_CARGA).fill(0);
                let atras = 0;
                for (const [id, v] of linhas) {
                    if (!ids.has(String(id))) continue;
                    if (v < foto.hoje) atras++;
                    else vencem[v - foto.hoje]++;
                }
                revisar.set(p.id, { vencem, atrasados: atras });
            }
        }
        const partes = contas.repartirNovos(provas, escopos, foto.hojeISO);
        const ritmo = await medirRitmo(foto);
        const limiteNovos = ritmo.novosPorDia ?? 20;
        const res = new Map();
        for (const p of provas) {
            const f = contas.faseDaProva(p, foto.hojeISO), { todos, proprios } = partes.get(p.id);
            const r = revisar.get(p.id);
            const vencem = r.vencem ?? foto.vencemEm(r.dids);
            const atrasados = r.atrasados ?? r.dids.reduce((t, d) => t + (foto.atrasados.get(d) ?? 0), 0);
            const noRitmo = f.fase === "aprender" ? proprios.size : todos.size;
            res.set(p.id, { ...f, novos: todos.size, proprios: proprios.size, repetidos: f.fase === "aprender" ? todos.size - proprios.size : 0, necessario: contas.contaDaProva(noRitmo, f.aprender, limiteNovos).porDia, vencem, atrasados, segundos: ritmo.revisoes(r.dids ?? [...foto.nome.keys()]) });
        }
        // o ritmo é um só: o que as outras provas já usam não sobra para esta
        for (const p of provas) {
            const a = res.get(p.id);
            const outros = provas.filter((o) => o.id !== p.id).reduce((t, o) => t + (res.get(o.id).fase === "aprender" ? o.porDia ?? res.get(o.id).necessario : 0), 0);
            const livre = Math.max(0, limiteNovos - outros);
            const conta = contas.contaDaProva(a.fase === "aprender" ? a.proprios : a.novos, a.aprender, livre);
            Object.assign(a, { cabe: conta.cabe, fora: conta.fora, livre: Math.floor(livre), ritmoNovos: Math.round(limiteNovos), outros, medido: ritmo.novosPorDia !== null });
        }
        return { porProva: res, partes, ritmo };
    }

    const necessarios = (analise) => new Map([...analise.porProva].map(([id, a]) => [id, a.fase === "aprender" ? a.necessario : 0]));
    /** Refaz a conta das provas que dividem cartões com a que mudou. */
    async function vizinhas(eram, provas, foto) {
        if (JSON.stringify(eram) === JSON.stringify(provas)) return { provas, mudaram: [] };
        const antes = necessarios(await analisar(eram, foto)), depois = necessarios(await analisar(provas, foto));
        const novas = contas.ajustarVizinhas(eram, provas, antes, depois);
        return { provas: novas, mudaram: novas.filter((p, i) => p !== provas[i]).map((p) => ({ nome: p.nome, de: provas.find((x) => x.id === p.id).porDia, para: p.porDia })) };
    }

    /** A carga dos próximos dias. Com várias provas, as revisões em comum contam uma vez. */
    function carga(a, porDia, ritmo) {
        const dias = contas.cargaPorDia(a.vencem, a.proprios, a.fase === "aprender" ? porDia : 0, a.aprender);
        return dias.map((x) => ({ ...x, total: x.novos + x.revisoes, minutos: (x.novos * ritmo.segundosNovo + x.revisoes * a.segundos.segundos) / 60 }));
    }

    /** Minutos por dia: `comeco`, a média das duas primeiras semanas; `fim`, perto da prova, quando as revisões já juntaram. */
    function tempo(a, porDia, ritmo) {
        const g = carga(a, porDia, ritmo), media = (l) => l.reduce((t, x) => t + x, 0) / l.length, comeco = media(g.map((x) => x.minutos));
        const s = { novo: ritmo.segundosNovo, revisao: a.segundos.segundos };
        return { comeco, fim: Math.max(comeco, minutosDoRitmo(porDia, s, a.aprender) + (media(a.vencem) * s.revisao) / 60), s };
    }

    // --- gravar os limites

    async function aplicarLimites(estado, alvo, foto, ponto) {
        let gravados = 0;
        // o freio fica por cima do plano: sai antes da conta e volta depois, e por isso os dois não se misturam
        const nivel = estado.freio && !estado.freio.liberado ? estado.freio.nivel : null, recuperando = new Set(estado.recs.flatMap((r) => foto.arvore.abaixo(r.did)));
        const dids = new Set([...alvo.keys(), ...Object.keys(estado.base), ...Object.keys(estado.soltos), ...Object.keys(estado.freados), ...(nivel === null ? [] : foto.raizes.flatMap(foto.arvore.abaixo))]);
        for (const d of dids) {
            const deck = await backend.getDeck({ did: BigInt(d) }, quieto).catch(() => null);
            if (deck?.kind.case !== "normal") {
                delete estado.base[d];
                delete estado.soltos[d];
                delete estado.freados[d];
                continue;
            }
            const inicial = JSON.stringify([deck.kind.value.newLimit, deck.kind.value.reviewLimit]), freado = estado.freados[d];
            delete estado.freados[d];
            if (freado && doMotor(deck.kind.value.newLimit) === freado.posto) deck.kind.value.newLimit = paraMotor(freado.era);
            const normal = deck.kind.value, quer = alvo.get(d) ?? {}, c = deck.common;
            const feitos = c && c.lastDayStudied === foto.hoje ? Math.max(0, c.reviewStudied) + Math.max(0, c.newStudied) : 0;
            let novo = quer.new;
            if (novo === undefined && quer.newMin) {
                const era = estado.base[d]?.new ? estado.base[d].new.era : doMotor(normal.newLimit);
                const normalDele = era ?? (await presetDe(d)).config.newPerDay;
                if (normalDele < quer.newMin && !(quer.zeroFica && normalDele === 0)) novo = quer.newMin;
            }
            const pedido = { review: quer.review === undefined ? undefined : quer.review + feitos, new: novo };
            for (const campo of ["review", "new"]) {
                const atual = doMotor(normal[CAMPOS[campo]]);
                const r = contas.decidirCampo(atual, estado.base[d]?.[campo], pedido[campo], !!estado.soltos[d]?.[campo]);
                (estado.base[d] ??= {})[campo] = r.guardado;
                (estado.soltos[d] ??= {})[campo] = r.solto || undefined;
                if (r.valor !== atual) normal[CAMPOS[campo]] = paraMotor(r.valor);
            }
            for (const lista of [estado.base, estado.soltos]) if (!lista[d].review && !lista[d].new) delete lista[d];
            if (nivel !== null && !recuperando.has(d)) {
                const era = doMotor(normal.newLimit), posto = contas.comFreio(era ?? (await presetDe(d)).config.newPerDay, nivel);
                estado.freados[d] = { era, posto };
                normal.newLimit = posto;
            }
            if (JSON.stringify([normal.newLimit, normal.reviewLimit]) !== inicial) {
                await backend.updateDeck(deck, quieto);
                if (++gravados % POR_VEZ === 0) await backend.mergeUndoEntries({ val: ponto }, quieto);
            }
        }
    }
    /** Os novos que cada baralho tinha quando o dia começou: os que restam e os que já foram vistos hoje. Assim a divisão não muda no meio do dia. */
    async function novosDoDia(foto) {
        const restam = new Map(), mais = (d, q) => restam.set(d, (restam.get(d) ?? 0) + q);
        for (const d of foto.baralhoDoNovo.values()) mais(d, 1);
        const vistos = await db.all("select case when odid then odid else did end d, count(*) from cards where id in (select cid from revlog where ease>0 group by cid having min(id)>=?) group by d", (foto.viraEm - 86400) * 1000);
        for (const [d, q] of vistos) mais(String(d), Number(q));
        return restam;
    }
    async function presetDe(d) {
        const u = await backend.getDeckConfigsForUpdate({ did: BigInt(d) }, quieto);
        return u.allConfig.map((x) => x.config).find((c) => c.id === u.currentDeck.configId);
    }

    /**
     * A ordem das revisões só existe no preset. Na fila atrasada, o manual do Anki
     * recomenda mostrar primeiro o que você está mais perto de esquecer: com FSRS,
     * chance de lembrar crescente; sem FSRS, atraso relativo.
     */
    async function aplicarOrdem(estado, foto) {
        const algum = estado.recs[0]?.did ?? foto.raizes[0];
        if (!algum || (!estado.recs.length && !Object.keys(estado.ordem).length)) return;
        const usados = new Set();
        for (const r of estado.recs) {
            for (const d of foto.arvore.abaixo(r.did)) {
                const deck = await backend.getDeck({ did: BigInt(d) }, quieto);
                if (deck.kind.case === "normal") usados.add(String(deck.kind.value.configId));
            }
        }
        const u = await backend.getDeckConfigsForUpdate({ did: BigInt(algum) }, quieto);
        const quer = u.fsrs ? FILA.esquecendo : FILA.atrasoRelativo, mudados = [];
        const presets = u.allConfig.map((x) => x.config);
        for (const c of presets) {
            const id = String(c.id), g = estado.ordem[id];
            if (!g && !usados.has(id)) continue;
            const r = contas.decidirCampo(c.config.reviewOrder, g, usados.has(id) ? quer : undefined, !!g?.solto);
            if (r.guardado) estado.ordem[id] = r.guardado;
            else if (r.solto) estado.ordem[id] = { solto: true, posto: c.config.reviewOrder };
            else delete estado.ordem[id];
            if (r.valor !== c.config.reviewOrder) {
                c.config.reviewOrder = r.valor;
                mudados.push(c);
            }
        }
        for (const id of Object.keys(estado.ordem)) if (!presets.some((c) => String(c.id) === id)) delete estado.ordem[id];
        if (!mudados.length) return;
        // o último da lista passa a ser o preset do baralho: tem de ser o que ele já usa
        const dele = presets.find((c) => c.id === u.currentDeck.configId);
        await backend.updateDeckConfigs({
            targetDeckId: BigInt(algum), configs: [...mudados.filter((c) => c !== dele), dele], removedConfigIds: [], mode: 0,
            cardStateCustomizer: u.cardStateCustomizer, limits: u.currentDeck.limits, newCardsIgnoreReviewLimit: u.newCardsIgnoreReviewLimit,
            fsrs: u.fsrs, applyAllParentLimits: u.applyAllParentLimits, fsrsReschedule: false, fsrsHealthCheck: u.fsrsHealthCheck,
        }, quieto);
    }

    // --- baralhos filtrados: os novos de uma prova por etiqueta e a reta final

    async function apagarFiltrado(did) {
        const deck = await backend.getDeck({ did: BigInt(did) }, quieto).catch(() => null);
        // apagar um baralho filtrado devolve os cartões; um baralho comum nunca é apagado aqui
        if (deck?.kind.case === "filtered") await backend.removeDecks({ dids: [BigInt(did)] }, quieto);
    }
    async function montarFiltrado(did, nome, termos) {
        const existe = did && (await backend.getDeck({ did: BigInt(did) }, quieto).catch(() => null))?.kind.case === "filtered";
        const atual = await backend.getCurrentDeck({}, quieto);
        if (existe) await backend.emptyFilteredDeck({ did: BigInt(did) }, quieto);
        const f = await backend.getOrCreateFilteredDeck({ did: existe ? BigInt(did) : 0n }, quieto);
        const molde = f.config.searchTerms[0];
        f.name = nome;
        f.allowEmpty = true;
        f.config.reschedule = true;
        f.config.searchTerms = termos.map((t) => Object.assign(molde.clone(), t));
        const { id } = await backend.addOrUpdateFilteredDeck(f, quieto);
        await backend.setCurrentDeck({ did: atual.id }, quieto);
        return String(id);
    }
    const nomeLimpo = (p) => p.nome.replaceAll("::", " ").trim();

    async function aplicarFiltrados(estado, foto, analise) {
        const recuperando = estado.recs.filter((r) => foto.nome.has(r.did)).map((r) => ` -${montarBusca("", foto.nome.get(r.did)).trim()}`).join("");
        for (const [id, guardado] of Object.entries(estado.filtrados)) {
            const p = estado.provas.find((x) => x.id === id);
            const fase = p && analise.porProva.get(id).fase;
            for (const tipo of ["novos", "reta"]) {
                const serve = p && (tipo === "reta" ? fase === "reta" : fase === "aprender" && p.tipo === "etiquetas");
                if (guardado[tipo] && !serve) {
                    await apagarFiltrado(guardado[tipo]);
                    delete guardado[tipo];
                }
            }
            if (!guardado.novos && !guardado.reta) delete estado.filtrados[id];
        }
        const ordemDeEntrada = [...estado.provas].sort((a, b) => analise.porProva.get(a.id).aprender - analise.porProva.get(b.id).aprender);
        const antes = [];
        for (const p of ordemDeEntrada) {
            const a = analise.porProva.get(p.id), busca = buscaDaProva(p, foto), g = estado.filtrados[p.id] ?? {};
            if (!busca) continue;
            if (a.fase === "reta") {
                const total = Math.round(Math.min(200, Math.max(40, a.segundos.porDia))), esquecendo = Math.ceil(total * 0.7);
                const base = `(${busca}) is:review -rated:1`;
                g.reta = await montarFiltrado(g.reta, `Reta final: ${nomeLimpo(p)}`, [
                    { search: base, limit: esquecendo, order: foto.fsrs ? FILTRO.esquecendo : FILTRO.atrasoRelativo },
                    { search: `${base} prop:lapses>0`, limit: total - esquecendo, order: FILTRO.falhas },
                ]);
            } else if (p.tipo === "etiquetas" && a.fase === "aprender") {
                const feitos = (await buscar(`(${busca}) introduced:1`)).length;
                const faltam = Math.max(0, p.porDia - feitos);
                if (faltam) g.novos = await montarFiltrado(g.novos, `Novos: ${nomeLimpo(p)}`, [{ search: `(${busca}) is:new${antes.map((b) => ` -(${b})`).join("")}${recuperando}`, limit: faltam, order: FILTRO.entrada }]);
            }
            if (g.novos || g.reta) estado.filtrados[p.id] = g;
            antes.push(busca);
        }
    }

    // --- o ciclo do plano: roda ao abrir o app e ao voltar aos baralhos

    async function executar(mudar, { forcar = false, soLer = false } = {}) {
        const estado = await ler();
        let foto = await fotografar();
        const antes = JSON.stringify(estado);
        if (mudar) {
            const eram = structuredClone(estado.provas);
            await mudar(estado, foto);
            estado.provas = (await vizinhas(eram, estado.provas, foto)).provas;
        }
        if (!soLer) {
            // quem já está em recuperação tem a sua cota: não conta para parar os outros
            const emRecuperacao = new Set(estado.recs.flatMap((r) => foto.arvore.abaixo(r.did))), atrasados = [...foto.atrasados].reduce((t, [d, q]) => t + (emRecuperacao.has(d) ? 0 : q), 0);
            const era = estado.freio;
            estado.freio = estado.semFreio ? null : contas.passoDoFreio(era, atrasados, foto.hoje);
            if (era && !era.liberado && !estado.freio && !estado.semFreio) estado.avisos.push({ id: `${Date.now()}-freio`, texto: "Fila em dia: os cartões novos voltaram ao número de antes." });
        }
        const avisar = (texto) => estado.avisos.push({ id: `${Date.now()}-${estado.avisos.length}`, texto });

        for (const r of [...estado.recs]) {
            const existe = foto.raizes.includes(r.did) || foto.arvore.abaixo(r.did).length;
            const fila = existe ? foto.somar(foto.atrasados, r.did) : 0;
            if (!soLer) r.fila[foto.hoje] ??= fila;
            if (fila && existe) continue;
            if (soLer) continue;
            estado.recs.splice(estado.recs.indexOf(r), 1);
            if (existe) avisar(`${r.nome}: fila em dia! Seus limites voltaram ao que eram.`);
        }
        for (const p of [...estado.provas]) {
            if (soLer || contas.faseDaProva(p, foto.hojeISO).fase !== "passou") continue;
            estado.provas.splice(estado.provas.indexOf(p), 1);
            avisar(`A prova ${p.nome} passou. Seus limites voltaram ao que eram.`);
        }
        const analise = await analisar(estado.provas, foto);
        const virouODia = estado.dia !== foto.hoje;
        const temPlano = estado.recs.length || estado.provas.length || estado.total || estado.freio || Object.keys(estado.freados).length || Object.keys(estado.base).length || Object.keys(estado.ordem).length || Object.keys(estado.filtrados).length;
        const chave = (e) => JSON.stringify([e.recs.map((r) => r.did), e.provas, e.total, e.freio]), mudouPlano = chave(estado) !== chave(JSON.parse(antes));
        // matéria nova ou apagada: o total se divide de novo
        const mudouRaizes = !!estado.total && JSON.stringify(estado.raizes) !== JSON.stringify(foto.raizes);
        // o limite passou a valer para a matéria inteira (ou deixou de valer): a parte dos decks de dentro é outra
        const mudouJuntos = estado.provas.length > 0 && !!estado.juntos !== foto.juntos;
        let mexeu = false;

        if (!soLer && ((temPlano && virouODia) || mudouPlano || mudouRaizes || mudouJuntos || forcar)) {
            if (foto.fsrs) {
                for (const p of estado.provas.filter((x) => analise.porProva.get(x.id).fase === "reta")) {
                    await completarDatas(api, await buscar(`(${buscaDaProva(p, foto)}) is:review`));
                }
            }
            const { val: ponto } = await backend.addCustomUndoEntry({ val: NOME_DESFAZER }, quieto);
            const provas = estado.provas.map((p) => ({ ...p, dids: p.dids.filter((d) => foto.nome.has(d)) }));
            const alvo = contas.limitesDoPlano({ recs: estado.recs, provas, partes: analise.partes, arvore: foto.arvore, atrasados: foto.atrasados, vencemHoje: foto.vencemHoje, baralhoDoNovo: foto.baralhoDoNovo, hojeISO: foto.hojeISO, juntos: foto.juntos, total: estado.total, raizes: foto.raizes, restam: estado.total ? await novosDoDia(foto) : undefined });
            estado.raizes = estado.total ? foto.raizes : undefined;
            estado.juntos = foto.juntos || undefined;
            mexeu = true;
            await aplicarOrdem(estado, foto);
            await aplicarLimites(estado, alvo, foto, ponto);
            await aplicarFiltrados(estado, foto, analise);
            estado.dia = temPlano ? foto.hoje : null;
            await gravar(estado);
            await backend.mergeUndoEntries({ val: ponto }, quieto);
            foto = await fotografar();
        } else if (JSON.stringify(estado) !== antes) {
            await gravar(estado);
        }
        return { estado, foto, analise, mexeu };
    }

    // uma operação por vez, para duas telas não gravarem por cima uma da outra
    let fila = Promise.resolve();
    const naFila = (fn) => (fila = fila.then(fn, fn));

    return {
        /** Extensão desligada: devolve tudo ao que era, mas guarda o plano para quando voltar. */
        desligar: () => naFila(async () => {
            const estado = await ler(), { recs, provas, total } = estado;
            if (!recs.length && !provas.length && !total && !estado.freio) return;
            const { val: ponto } = await backend.addCustomUndoEntry({ val: NOME_DESFAZER }, quieto);
            const foto = await fotografar();
            Object.assign(estado, { recs: [], provas: [], total: null, freio: null, dia: null });
            await aplicarOrdem(estado, foto);
            await aplicarLimites(estado, new Map(), foto, ponto);
            await aplicarFiltrados(estado, foto, { porProva: new Map() });
            await gravar({ ...estado, recs, provas, total });
            await backend.mergeUndoEntries({ val: ponto }, quieto);
        }),
        atualizar: (opcoes) => naFila(() => executar(null, opcoes)),
        mudar: (fn, opcoes) => naFila(() => executar(fn, opcoes)),
        /** Conta de uma prova ainda não salva, junto com as que já existem. */
        async simular(prova, dados) {
            const { porDia: _, ...semCota } = prova;
            const nova = [...dados.estado.provas.filter((p) => p.id !== prova.id), semCota];
            const { provas, mudaram } = await vizinhas(dados.estado.provas, nova, dados.foto);
            const analise = await analisar(provas, dados.foto);
            return { ...analise.porProva.get(prova.id), ritmoGeral: analise.ritmo, mudaram };
        },
        async limitesDeRevisao(did) {
            const u = await backend.getDeckConfigsForUpdate({ did: BigInt(did) }, quieto);
            return u.currentDeck.limits.review ?? u.allConfig.map((x) => x.config).find((c) => c.id === u.currentDeck.configId).config.reviewsPerDay;
        },
        /** As etiquetas em uso, com as de cima: "direito::civil" traz também "direito". */
        async etiquetas() {
            const todas = new Set();
            for (const [t] of await db.all("select distinct tags from notes where tags<>''")) {
                for (const etiqueta of t.split(" ").filter(Boolean)) {
                    const partes = etiqueta.split("::");
                    partes.forEach((_, i) => todas.add(partes.slice(0, i + 1).join("::")));
                }
            }
            return [...todas].sort((a, b) => a.localeCompare(b, "pt-BR"));
        },
        medirRitmo,
        carga,
        tempo,
    };
}
