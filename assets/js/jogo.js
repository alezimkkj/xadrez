const tabuleiro = document.getElementById('tabuleiro');
const menu = document.querySelector('.menu');
const btnIniciar = document.getElementById('btn-iniciar');
const btnDesistir = document.getElementById('btn-desistir');
const btnVoltar = document.getElementById('btn-voltar');
const telaResultado = document.getElementById('resultado');
const resultadoPecas = document.getElementById('resultado-pecas');
const resultadoTitulo = document.getElementById('resultado-titulo');
const resultadoMotivo = document.getElementById('resultado-motivo');
const resultadoIniciar = document.getElementById('resultado-iniciar');
const relogios = {
    brancas: {
        caixa: document.getElementById('relogio-brancas'),
        tempo: document.getElementById('tempo-brancas')
    },
    pretas: {
        caixa: document.getElementById('relogio-pretas'),
        tempo: document.getElementById('tempo-pretas')
    }
};
 
const INTERVALO_RELOGIO_MS = 100;
const LIMITE_ALERTA_MS = 30000;
let intervaloRelogio = null;
 
const PASTA_IMAGENS = 'assets/images/';
 
// Tipos: t torre, h cavalo, b bispo, q dama, r rei, p peão
// Cores: b branca, p preta  (o nome do arquivo é tipo + cor, ex.: "tp.png")
const NOMES_PECAS = {
    t: { nome: 'Torre', feminino: true },
    h: { nome: 'Cavalo', feminino: false },
    b: { nome: 'Bispo', feminino: false },
    q: { nome: 'Dama', feminino: true },
    r: { nome: 'Rei', feminino: false },
    p: { nome: 'Peão', feminino: false }
};
 
const FILEIRA_PRINCIPAL = ['t', 'h', 'b', 'q', 'r', 'b', 'h', 't'];
 
function criarPosicaoInicial() {
    const vazia = () => Array(8).fill(null);
    return [
        FILEIRA_PRINCIPAL.map(tipo => tipo + 'p'),
        Array(8).fill('pp'),
        vazia(),
        vazia(),
        vazia(),
        vazia(),
        Array(8).fill('pb'),
        FILEIRA_PRINCIPAL.map(tipo => tipo + 'b')
    ];
}
 
// ---------------------------------------------------------------------------
// Regras do xadrez
// A posição é uma matriz 8x8 (linha 0 = fileira 8, linha 7 = fileira 1).
// "cor" nas funções abaixo é 'b' (brancas) ou 'p' (pretas), igual ao 2º caractere do código da peça.
// Um "estado" é qualquer objeto com { posicao, roques, passant } (a própria `partida` serve).
// ---------------------------------------------------------------------------
 
const DIRECOES_TORRE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIRECOES_BISPO = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const SALTOS_CAVALO = [[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];
const TIPOS_PROMOCAO = ['q', 't', 'b', 'h'];
 
const dentro = (l, c) => l >= 0 && l < 8 && c >= 0 && c < 8;
const oposta = cor => (cor === 'b' ? 'p' : 'b');
const ladoDaCor = cor => (cor === 'b' ? 'brancas' : 'pretas');
const linhaBase = cor => (cor === 'b' ? 7 : 0);
 
function criarRoques() {
    return { b: { k: true, q: true }, p: { k: true, q: true } };
}
 
function pecaEm(posicao, l, c) {
    return dentro(l, c) ? posicao[l][c] : null;
}
 
// Primeira peça encontrada andando em linha reta a partir de (l, c), sem contar a própria casa.
function primeiraPecaNaLinha(posicao, l, c, dl, dc) {
    for (let i = 1; i < 8; i++) {
        const peca = pecaEm(posicao, l + dl * i, c + dc * i);
        if (peca) return peca;
        if (!dentro(l + dl * i, c + dc * i)) return null;
    }
    return null;
}
 
// A casa (l, c) está sob ataque de alguma peça da cor `porCor`?
function casaAtacada(posicao, l, c, porCor) {
    const direcaoPeao = porCor === 'b' ? 1 : -1; // o peão atacante está "atrás" da casa atacada
    for (const dc of [-1, 1]) {
        if (pecaEm(posicao, l + direcaoPeao, c + dc) === 'p' + porCor) return true;
    }
    for (const [dl, dc] of SALTOS_CAVALO) {
        if (pecaEm(posicao, l + dl, c + dc) === 'h' + porCor) return true;
    }
    for (const [dl, dc] of [...DIRECOES_TORRE, ...DIRECOES_BISPO]) {
        if (pecaEm(posicao, l + dl, c + dc) === 'r' + porCor) return true;
    }
    for (const [dl, dc] of DIRECOES_TORRE) {
        const peca = primeiraPecaNaLinha(posicao, l, c, dl, dc);
        if (peca === 't' + porCor || peca === 'q' + porCor) return true;
    }
    for (const [dl, dc] of DIRECOES_BISPO) {
        const peca = primeiraPecaNaLinha(posicao, l, c, dl, dc);
        if (peca === 'b' + porCor || peca === 'q' + porCor) return true;
    }
    return false;
}
 
function encontrarRei(posicao, cor) {
    for (let l = 0; l < 8; l++) {
        for (let c = 0; c < 8; c++) {
            if (posicao[l][c] === 'r' + cor) return [l, c];
        }
    }
    return null;
}
 
function emXeque(estado, cor) {
    const rei = encontrarRei(estado.posicao, cor);
    return rei !== null && casaAtacada(estado.posicao, rei[0], rei[1], oposta(cor));
}
 
// Lances "pseudo-legais": respeitam o movimento da peça, mas ainda podem deixar o próprio rei em xeque.
function movimentosPseudoLegais(estado, l, c) {
    const { posicao } = estado;
    const codigo = posicao[l][c];
    if (!codigo) return [];
 
    const tipo = codigo[0];
    const cor = codigo[1];
    const inimiga = oposta(cor);
    const lista = [];
    const adicionar = (pl, pc, extra) => lista.push({
        de: [l, c],
        para: [pl, pc],
        captura: false,
        passant: false,
        roque: null,
        promocao: false,
        ...extra
    });
    const andarOuCapturar = (pl, pc) => {
        if (!dentro(pl, pc)) return false;
        const alvo = posicao[pl][pc];
        if (alvo && alvo[1] === cor) return false;
        adicionar(pl, pc, { captura: Boolean(alvo) });
        return !alvo; // true = a casa estava vazia, o movimento em linha pode continuar
    };
 
    if (tipo === 'p') {
        const direcao = cor === 'b' ? -1 : 1;
        const linhaInicial = cor === 'b' ? 6 : 1;
        const promocao = l + direcao === (cor === 'b' ? 0 : 7);
 
        if (!posicao[l + direcao][c]) {
            adicionar(l + direcao, c, { promocao });
            if (l === linhaInicial && !posicao[l + 2 * direcao][c]) adicionar(l + 2 * direcao, c);
        }
        for (const dc of [-1, 1]) {
            const pl = l + direcao;
            const pc = c + dc;
            if (!dentro(pl, pc)) continue;
            const alvo = posicao[pl][pc];
            if (alvo && alvo[1] === inimiga) {
                adicionar(pl, pc, { captura: true, promocao });
            } else if (!alvo && estado.passant && estado.passant[0] === pl && estado.passant[1] === pc) {
                adicionar(pl, pc, { captura: true, passant: true });
            }
        }
    } else if (tipo === 'h') {
        SALTOS_CAVALO.forEach(([dl, dc]) => andarOuCapturar(l + dl, c + dc));
    } else if (tipo === 'r') {
        for (const [dl, dc] of [...DIRECOES_TORRE, ...DIRECOES_BISPO]) andarOuCapturar(l + dl, c + dc);
 
        // Roque: rei e torre sem ter se movido, caminho livre, rei fora de xeque e sem passar por casa atacada.
        const direitos = estado.roques[cor];
        if (l === linhaBase(cor) && c === 4 && !casaAtacada(posicao, l, c, inimiga)) {
            const livre = (...colunas) => colunas.every(coluna => !posicao[l][coluna]);
            const segura = (...colunas) => colunas.every(coluna => !casaAtacada(posicao, l, coluna, inimiga));
            if (direitos.k && posicao[l][7] === 't' + cor && livre(5, 6) && segura(5, 6)) {
                adicionar(l, 6, { roque: 'k' });
            }
            if (direitos.q && posicao[l][0] === 't' + cor && livre(1, 2, 3) && segura(2, 3)) {
                adicionar(l, 2, { roque: 'q' });
            }
        }
    } else {
        const direcoes = tipo === 't' ? DIRECOES_TORRE
            : tipo === 'b' ? DIRECOES_BISPO
            : [...DIRECOES_TORRE, ...DIRECOES_BISPO];
        for (const [dl, dc] of direcoes) {
            for (let i = 1; i < 8; i++) {
                if (!andarOuCapturar(l + dl * i, c + dc * i)) break;
            }
        }
    }
    return lista;
}
 
// Devolve um novo estado com o lance aplicado (não altera o original).
function aplicarMovimento(estado, lance, tipoPromocao = 'q') {
    const posicao = estado.posicao.map(fileira => fileira.slice());
    const roques = { b: { ...estado.roques.b }, p: { ...estado.roques.p } };
    const [dl, dc] = lance.de;
    const [pl, pc] = lance.para;
    const codigo = posicao[dl][dc];
    const tipo = codigo[0];
    const cor = codigo[1];
    const capturada = posicao[pl][pc];
 
    posicao[dl][dc] = null;
    posicao[pl][pc] = lance.promocao ? tipoPromocao + cor : codigo;
    if (lance.passant) posicao[dl][pc] = null;
    if (lance.roque === 'k') {
        posicao[pl][5] = posicao[pl][7];
        posicao[pl][7] = null;
    } else if (lance.roque === 'q') {
        posicao[pl][3] = posicao[pl][0];
        posicao[pl][0] = null;
    }
 
    if (tipo === 'r') {
        roques[cor] = { k: false, q: false };
    } else if (tipo === 't' && dl === linhaBase(cor)) {
        if (dc === 0) roques[cor].q = false;
        if (dc === 7) roques[cor].k = false;
    }
    if (capturada && capturada[0] === 't' && pl === linhaBase(capturada[1])) {
        if (pc === 0) roques[capturada[1]].q = false;
        if (pc === 7) roques[capturada[1]].k = false;
    }
 
    const passant = tipo === 'p' && Math.abs(pl - dl) === 2 ? [(pl + dl) / 2, pc] : null;
    return { posicao, roques, passant };
}
 
// Lances legais da peça em (l, c): os pseudo-legais que não deixam o próprio rei em xeque.
function movimentosLegais(estado, l, c) {
    const codigo = estado.posicao[l][c];
    if (!codigo) return [];
    const cor = codigo[1];
    return movimentosPseudoLegais(estado, l, c).filter(lance => !emXeque(aplicarMovimento(estado, lance), cor));
}
 
function temMovimentoLegal(estado, cor) {
    for (let l = 0; l < 8; l++) {
        for (let c = 0; c < 8; c++) {
            const codigo = estado.posicao[l][c];
            if (codigo && codigo[1] === cor && movimentosLegais(estado, l, c).length > 0) return true;
        }
    }
    return false;
}
 
function materialInsuficiente(posicao) {
    const pecas = [];
    posicao.forEach((fileira, l) => fileira.forEach((codigo, c) => {
        if (codigo && codigo[0] !== 'r') pecas.push({ tipo: codigo[0], casaClara: (l + c) % 2 === 0 });
    }));
    if (pecas.length === 0) return true;                                  // rei x rei
    if (pecas.length === 1) return pecas[0].tipo === 'h' || pecas[0].tipo === 'b'; // rei + cavalo/bispo x rei
    // só bispos, todos em casas da mesma cor
    return pecas.every(p => p.tipo === 'b' && p.casaClara === pecas[0].casaClara);
}
 
// Identifica a posição para a regra de tripla repetição. A casa de en passant só entra
// quando existe uma captura en passant legal, como manda a regra.
function chavePosicao(estado, corDaVez) {
    const pecas = estado.posicao.map(fileira => fileira.map(codigo => codigo || '--').join('')).join('/');
    const roques = ['b', 'p'].map(cor => (estado.roques[cor].k ? 'k' : '') + (estado.roques[cor].q ? 'q' : '')).join('|');
    let passant = '-';
    if (estado.passant) {
        const [pl, pc] = estado.passant;
        const linhaPeao = pl - (corDaVez === 'b' ? -1 : 1);
        const existe = [pc - 1, pc + 1].some(coluna =>
            pecaEm(estado.posicao, linhaPeao, coluna) === 'p' + corDaVez &&
            movimentosLegais(estado, linhaPeao, coluna).some(lance => lance.passant));
        if (existe) passant = pl + ',' + pc;
    }
    return [pecas, corDaVez, roques, passant].join(' ');
}
 
const TEXTOS_RESULTADO = {
    brancas: { titulo: 'Vitória das brancas', pecas: ['rb'] },
    pretas: { titulo: 'Vitória das pretas', pecas: ['rp'] },
    empate: { titulo: 'Empate', pecas: ['rb', 'rp'] }
};
 
const partida = {
    estado: 'aguardando', // aguardando | jogando | encerrada
    modo: null,           // 'bot' | 'player'
    dificuldade: null,    // 'facil' | 'medio' | 'dificil' (só no modo bot)
    ladoJogador: null,    // 'brancas' | 'pretas'
    turno: null,
    resultado: null,
    minutos: null,        // null = sem tempo
    tempos: null,         // { brancas, pretas } em ms restantes
    ultimoTick: null,
    posicao: criarPosicaoInicial(),
    roques: criarRoques(),
    passant: null,        // casa [linha, coluna] "pulada" por um peão que andou duas casas
    meioLances: 0,        // lances sem captura nem movimento de peão (regra dos 50 lances)
    historico: new Map(), // chave da posição -> quantas vezes ocorreu
    ultimoLance: null,    // { de, para }
    pilhaDesfazer: [],
    selecionada: null,    // [linha, coluna] da peça selecionada
    destinos: [],         // lances legais da peça selecionada
    promocaoPendente: null
};
 
// O bot (assets/js/bot.js) joga o lado oposto ao do jogador nas partidas contra o bot.
const BOT_IMPLEMENTADO = true;
const ATRASO_BOT_MS = 500;
let temporizadorBot = null;
 
function corDoTurno() {
    return partida.turno === 'brancas' ? 'b' : 'p';
}
 
function podeMoverLado(lado) {
    return !(BOT_IMPLEMENTADO && partida.modo === 'bot' && lado !== partida.ladoJogador);
}
 
function reiniciarRegras() {
    partida.roques = criarRoques();
    partida.passant = null;
    partida.meioLances = 0;
    partida.ultimoLance = null;
    partida.pilhaDesfazer = [];
    partida.selecionada = null;
    partida.destinos = [];
    partida.promocaoPendente = null;
    partida.historico = new Map([[chavePosicao(partida, 'b'), 1]]);
}
 
function descreverPeca(codigo) {
    const { nome, feminino } = NOMES_PECAS[codigo[0]];
    const preta = codigo[1] === 'p';
    const cor = feminino ? (preta ? 'preta' : 'branca') : (preta ? 'preto' : 'branco');
    return nome + ' ' + cor;
}
 
const mesmaCasa = (a, b) => Boolean(a) && Boolean(b) && a[0] === b[0] && a[1] === b[1];
 
function destinoEm(linha, coluna) {
    return partida.destinos.find(lance => lance.para[0] === linha && lance.para[1] === coluna) || null;
}
 
function renderizarTabuleiro() {
    tabuleiro.querySelectorAll('.casa').forEach(casa => casa.remove());
 
    const corVez = partida.turno ? corDoTurno() : null;
    const vezHumana = partida.estado === 'jogando' && podeMoverLado(partida.turno);
    const reiEmXeque = corVez && emXeque(partida, corVez) ? encontrarRei(partida.posicao, corVez) : null;
 
    const casas = document.createDocumentFragment();
    partida.posicao.forEach((fileira, linha) => {
        fileira.forEach((codigo, coluna) => {
            const casa = document.createElement('div');
            casa.className = 'casa ' + ((linha + coluna) % 2 === 0 ? 'clara' : 'escura');
            casa.dataset.linha = linha;
            casa.dataset.coluna = coluna;
 
            const posicaoCasa = [linha, coluna];
            const ultimo = partida.ultimoLance;
            if (ultimo && (mesmaCasa(ultimo.de, posicaoCasa) || mesmaCasa(ultimo.para, posicaoCasa))) {
                casa.classList.add('ultimo-lance');
            }
            if (mesmaCasa(partida.selecionada, posicaoCasa)) casa.classList.add('selecionada');
            if (mesmaCasa(reiEmXeque, posicaoCasa)) casa.classList.add('xeque');
            const destino = destinoEm(linha, coluna);
            if (destino) casa.classList.add(destino.captura ? 'destino-captura' : 'destino');
            if (vezHumana && codigo && codigo[1] === corVez) casa.classList.add('movel');
 
            if (codigo) {
                const imagem = document.createElement('img');
                imagem.src = PASTA_IMAGENS + codigo + '.png';
                imagem.alt = descreverPeca(codigo);
                imagem.draggable = false;
                casa.appendChild(imagem);
            }
            casas.appendChild(casa);
        });
    });
    tabuleiro.prepend(casas);
}
 
function lerConfiguracao() {
    const aba = document.querySelector('.aba.ativa').dataset.aba;
    const painel = document.getElementById('painel-' + aba);
    const pretas = painel.querySelector('.botao-lado').classList.contains('pretas');
 
    let minutos = null;
    const grupoTempo = painel.querySelector('.opcoes[data-alvo]');
    if (grupoTempo.querySelector('.opcao.ativa').dataset.valor === 'com') {
        const opcaoMinutos = document.getElementById(grupoTempo.dataset.alvo).querySelector('.opcao.ativa');
        minutos = Number(opcaoMinutos.dataset.minutos);
    }
 
    const opcaoDificuldade = aba === 'bot' ? painel.querySelector('.opcao.ativa[data-dificuldade]') : null;
    const dificuldade = opcaoDificuldade ? opcaoDificuldade.dataset.dificuldade : null;

    return { modo: aba, ladoJogador: pretas ? 'pretas' : 'brancas', minutos, dificuldade };
}
 
function formatarTempo(ms) {
    const totalSegundos = Math.ceil(Math.max(ms, 0) / 1000);
    const minutos = Math.floor(totalSegundos / 60);
    const segundos = String(totalSegundos % 60).padStart(2, '0');
    return minutos + ':' + segundos;
}
 
function atualizarRelogios() {
    const comTempo = partida.minutos !== null;
    ['brancas', 'pretas'].forEach(lado => {
        const { caixa, tempo } = relogios[lado];
        caixa.hidden = !comTempo;
        if (!comTempo) return;
        const restante = partida.tempos[lado];
        tempo.textContent = formatarTempo(restante);
        caixa.classList.toggle('ativo', partida.estado === 'jogando' && partida.turno === lado);
        caixa.classList.toggle('acabando', restante <= LIMITE_ALERTA_MS);
    });
}
 
function pararRelogio() {
    clearInterval(intervaloRelogio);
    intervaloRelogio = null;
}
 
// Desconta do jogador da vez o tempo que passou desde a última checagem.
function descontarTempo() {
    const agora = Date.now();
    partida.tempos[partida.turno] -= agora - partida.ultimoTick;
    partida.ultimoTick = agora;
}
 
function tique() {
    if (partida.estado !== 'jogando') return;
    descontarTempo();
    if (partida.tempos[partida.turno] <= 0) {
        partida.tempos[partida.turno] = 0;
        fimDeTempo(partida.turno);
        return;
    }
    atualizarRelogios();
}
 
function fimDeTempo(lado) {
    const vencedor = lado === 'brancas' ? 'pretas' : 'brancas';
    const motivo = partida.modo === 'bot' && lado === partida.ladoJogador
        ? 'Seu tempo acabou.'
        : 'O tempo das ' + lado + ' acabou.';
    encerrarPartida(vencedor, motivo);
}
 
function iniciarRelogio() {
    pararRelogio();
    if (partida.minutos === null) return;
    partida.tempos = {
        brancas: partida.minutos * 60000,
        pretas: partida.minutos * 60000
    };
    partida.ultimoTick = Date.now();
    intervaloRelogio = setInterval(tique, INTERVALO_RELOGIO_MS);
}
 
// Passa a vez ao outro lado. As jogadas vão chamar isto depois de cada lance.
function trocarTurno() {
    if (partida.estado !== 'jogando') return;
    if (partida.minutos !== null) descontarTempo();
    partida.turno = partida.turno === 'brancas' ? 'pretas' : 'brancas';
    atualizarRelogios();
}
 
// Durante a partida o menu de configuração fica travado,
// assim o modo e o lado escolhidos no início não mudam no meio do jogo.
function atualizarControles() {
    const jogando = partida.estado === 'jogando';
    menu.classList.toggle('em-jogo', jogando);
    menu.querySelector('.abas').inert = jogando;
    menu.querySelectorAll('.painel').forEach(painel => { painel.inert = jogando; });
    btnDesistir.disabled = !jogando;
    btnVoltar.disabled = quantosLancesDesfazer() === 0;
}
 
function esconderResultado() {
    telaResultado.hidden = true;
}
 
function mostrarResultado(resultado, motivo) {
    const textos = TEXTOS_RESULTADO[resultado];
 
    resultadoPecas.replaceChildren(...textos.pecas.map(codigo => {
        const peca = document.createElement('span');
        peca.className = 'resultado-peca';
        const imagem = document.createElement('img');
        imagem.src = PASTA_IMAGENS + codigo + '.png';
        imagem.alt = '';
        peca.appendChild(imagem);
        return peca;
    }));
    resultadoTitulo.textContent = textos.titulo;
    resultadoMotivo.textContent = motivo;
    telaResultado.dataset.resultado = resultado;
    telaResultado.hidden = false;
    resultadoIniciar.focus();
}
 
// ---------------------------------------------------------------------------
// Vez do bot
// ---------------------------------------------------------------------------

function cancelarBot() {
    clearTimeout(temporizadorBot);
    temporizadorBot = null;
}

// Se for a vez do bot, agenda o lance dele (com um pequeno atraso para não parecer instantâneo).
function agendarBot() {
    cancelarBot();
    if (partida.estado !== 'jogando' || partida.modo !== 'bot' || partida.turno === partida.ladoJogador) return;
    temporizadorBot = setTimeout(jogarVezDoBot, ATRASO_BOT_MS);
}

function jogarVezDoBot() {
    temporizadorBot = null;
    if (partida.estado !== 'jogando' || partida.modo !== 'bot' || partida.turno === partida.ladoJogador) return;
    const lance = escolherLanceBot(partida, corDoTurno(), partida.dificuldade);
    if (lance) executarLance(lance); // promoção do bot: dama (padrão de executarLance)
}

// Começa uma partida nova (vale para a primeira vez e depois de vitória, derrota ou empate).
function iniciarJogo() {
    cancelarBot();
    esconderResultado();
    cancelarInteracao();
    partida.posicao = criarPosicaoInicial();
    Object.assign(partida, lerConfiguracao(), {
        estado: 'jogando',
        turno: 'brancas',
        resultado: null
    });
    reiniciarRegras();
    renderizarTabuleiro();
    atualizarControles();
    iniciarRelogio();
    atualizarRelogios();
    agendarBot();
}
 
// resultado: 'brancas' | 'pretas' | 'empate'. Também será usado por xeque-mate, tempo esgotado etc.
function encerrarPartida(resultado, motivo) {
    if (partida.estado !== 'jogando') return;
    partida.estado = 'encerrada';
    partida.resultado = resultado;
    cancelarBot();
    pararRelogio();
    cancelarInteracao();
    renderizarTabuleiro();
    atualizarControles();
    atualizarRelogios();
    mostrarResultado(resultado, motivo);
}
 
function desistir() {
    if (partida.estado !== 'jogando') return;
 
    if (partida.modo === 'bot') {
        const vencedor = partida.ladoJogador === 'brancas' ? 'pretas' : 'brancas';
        encerrarPartida(vencedor, 'Você desistiu da partida contra o bot.');
    } else {
        encerrarPartida('empate', 'Empate por desistência.');
    }
}
 
// ---------------------------------------------------------------------------
// Fim de jogo e execução dos lances
// ---------------------------------------------------------------------------
 
function verificarFimDeJogo(chave) {
    const cor = corDoTurno();
 
    if (!temMovimentoLegal(partida, cor)) {
        if (emXeque(partida, cor)) {
            encerrarPartida(ladoDaCor(oposta(cor)), 'Xeque-mate das ' + ladoDaCor(oposta(cor)) + '.');
        } else {
            encerrarPartida('empate', 'Empate por afogamento: ' + (cor === 'b' ? 'as brancas não têm' : 'as pretas não têm') + ' lance legal.');
        }
        return;
    }
    if (materialInsuficiente(partida.posicao)) {
        encerrarPartida('empate', 'Empate por material insuficiente.');
    } else if (partida.meioLances >= 100) {
        encerrarPartida('empate', 'Empate pela regra dos 50 lances.');
    } else if (partida.historico.get(chave) >= 3) {
        encerrarPartida('empate', 'Empate por tripla repetição de posição.');
    }
}
 
// `lance` vem de movimentosLegais(). `tipoPromocao` só importa quando o lance é uma promoção.
function executarLance(lance, tipoPromocao = 'q') {
    if (partida.estado !== 'jogando') return;
    const codigo = partida.posicao[lance.de[0]][lance.de[1]];
    const novo = aplicarMovimento(partida, lance, tipoPromocao);
 
    const { posicao, roques, passant, meioLances, ultimoLance, turno } = partida;
    partida.pilhaDesfazer.push({ posicao, roques, passant, meioLances, ultimoLance, turno });
 
    partida.posicao = novo.posicao;
    partida.roques = novo.roques;
    partida.passant = novo.passant;
    partida.meioLances = codigo[0] === 'p' || lance.captura ? 0 : partida.meioLances + 1;
    partida.ultimoLance = { de: lance.de, para: lance.para };
    partida.selecionada = null;
    partida.destinos = [];
 
    trocarTurno();
 
    const chave = chavePosicao(partida, corDoTurno());
    partida.historico.set(chave, (partida.historico.get(chave) || 0) + 1);
 
    renderizarTabuleiro();
    atualizarControles();
    verificarFimDeJogo(chave);
    agendarBot();
}
 
function quantosLancesDesfazer() {
    if (partida.estado !== 'jogando') return 0;
    const contraBot = BOT_IMPLEMENTADO && partida.modo === 'bot';
    const quantos = contraBot && partida.turno === partida.ladoJogador ? 2 : 1;
    return partida.pilhaDesfazer.length >= quantos ? quantos : 0;
}
 
function desfazerUmLance() {
    const chave = chavePosicao(partida, corDoTurno());
    const vezes = partida.historico.get(chave) - 1;
    if (vezes > 0) {
        partida.historico.set(chave, vezes);
    } else {
        partida.historico.delete(chave);
    }
 
    if (partida.minutos !== null) descontarTempo();
    Object.assign(partida, partida.pilhaDesfazer.pop());
}
 
function voltarMovimento() {
    const quantos = quantosLancesDesfazer();
    if (quantos === 0) return false;
 
    cancelarBot();
    cancelarInteracao();
    for (let i = 0; i < quantos; i++) desfazerUmLance();
 
    renderizarTabuleiro();
    atualizarRelogios();
    atualizarControles();
    return true;
}
 
// Para uso externo (o bot, por exemplo): joga de [linha, coluna] para [linha, coluna] se for legal.
function jogarLance(de, para, tipoPromocao = 'q') {
    if (partida.estado !== 'jogando' || partida.promocaoPendente) return false;
    const codigo = partida.posicao[de[0]][de[1]];
    if (!codigo || codigo[1] !== corDoTurno()) return false;
    const lance = movimentosLegais(partida, de[0], de[1]).find(l => mesmaCasa(l.para, para));
    if (!lance) return false;
    executarLance(lance, tipoPromocao);
    return true;
}
 
// ---------------------------------------------------------------------------
// Promoção do peão
// ---------------------------------------------------------------------------
 
const telaPromocao = document.getElementById('promocao');
const promocaoOpcoes = document.getElementById('promocao-opcoes');
 
function abrirPromocao(lance) {
    const cor = corDoTurno();
    partida.promocaoPendente = lance;
    promocaoOpcoes.replaceChildren(...TIPOS_PROMOCAO.map(tipo => {
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'promocao-peca';
        botao.setAttribute('aria-label', descreverPeca(tipo + cor));
        botao.title = descreverPeca(tipo + cor);
        const imagem = document.createElement('img');
        imagem.src = PASTA_IMAGENS + tipo + cor + '.png';
        imagem.alt = '';
        botao.appendChild(imagem);
        botao.addEventListener('click', () => {
            fecharPromocao();
            executarLance(lance, tipo);
        });
        return botao;
    }));
    telaPromocao.hidden = false;
    promocaoOpcoes.firstElementChild.focus();
}
 
function fecharPromocao() {
    partida.promocaoPendente = null;
    telaPromocao.hidden = true;
}
 
// Clicar fora da caixa cancela a promoção e devolve o peão à casa de origem.
telaPromocao.addEventListener('click', evento => {
    if (evento.target === telaPromocao) fecharPromocao();
});
 
// ---------------------------------------------------------------------------
// Seleção, pontilhado e arrastar peças com o mouse (ou toque)
// ---------------------------------------------------------------------------
 
const LIMIAR_ARRASTO_PX = 4;
let arrasto = null; // { id, origem, x0, y0, iniciou, jaSelecionada, fantasma }
 
function casaDoPonto(x, y) {
    const retangulo = tabuleiro.getBoundingClientRect();
    const lado = tabuleiro.clientWidth / 8; // clientWidth não conta a borda
    const coluna = Math.floor((x - retangulo.left - tabuleiro.clientLeft) / lado);
    const linha = Math.floor((y - retangulo.top - tabuleiro.clientTop) / lado);
    return dentro(linha, coluna) ? [linha, coluna] : null;
}
 
function elementoDaCasa(linha, coluna) {
    return tabuleiro.querySelector('.casa[data-linha="' + linha + '"][data-coluna="' + coluna + '"]');
}
 
function podeInteragir() {
    return partida.estado === 'jogando' && !partida.promocaoPendente && podeMoverLado(partida.turno);
}
 
function selecionar(linha, coluna) {
    partida.selecionada = [linha, coluna];
    partida.destinos = movimentosLegais(partida, linha, coluna);
    renderizarTabuleiro();
}
 
function desselecionar() {
    partida.selecionada = null;
    partida.destinos = [];
    renderizarTabuleiro();
}
 
function tentarLance(lance) {
    if (lance.promocao) {
        abrirPromocao(lance);
    } else {
        executarLance(lance);
    }
}
 
function iniciarArrasto() {
    const [linha, coluna] = arrasto.origem;
    const casa = elementoDaCasa(linha, coluna);
    const imagem = casa && casa.querySelector('img');
    if (!imagem) return;
 
    const fantasma = imagem.cloneNode();
    fantasma.className = 'peca-arrastada';
    fantasma.style.width = fantasma.style.height = imagem.getBoundingClientRect().width + 'px';
    document.body.appendChild(fantasma);
 
    casa.classList.add('arrastando');
    tabuleiro.classList.add('arrastando');
    arrasto.fantasma = fantasma;
    arrasto.iniciou = true;
}
 
function moverArrasto(x, y) {
    const fantasma = arrasto.fantasma;
    const metade = fantasma.offsetWidth / 2;
    fantasma.style.transform = 'translate(' + (x - metade) + 'px, ' + (y - metade) + 'px) scale(1.08)';
 
    tabuleiro.querySelectorAll('.alvo-arrasto').forEach(casa => casa.classList.remove('alvo-arrasto'));
    const casa = casaDoPonto(x, y);
    if (casa && destinoEm(casa[0], casa[1])) elementoDaCasa(casa[0], casa[1]).classList.add('alvo-arrasto');
}
 
function limparArrasto() {
    if (!arrasto) return;
    if (arrasto.fantasma) arrasto.fantasma.remove();
    tabuleiro.classList.remove('arrastando');
    tabuleiro.querySelectorAll('.arrastando, .alvo-arrasto').forEach(casa => casa.classList.remove('arrastando', 'alvo-arrasto'));
    if (tabuleiro.hasPointerCapture(arrasto.id)) tabuleiro.releasePointerCapture(arrasto.id);
    arrasto = null;
}
 
// Usada quando a partida acaba ou recomeça: some com seleção, pontilhado, peça arrastada e promoção aberta.
function cancelarInteracao() {
    limparArrasto();
    fecharPromocao();
    partida.selecionada = null;
    partida.destinos = [];
}
 
tabuleiro.addEventListener('pointerdown', evento => {
    if (evento.button !== 0 || !podeInteragir()) return;
    const casa = casaDoPonto(evento.clientX, evento.clientY);
    if (!casa) return;
    const [linha, coluna] = casa;
 
    // Clique numa casa pontilhada: joga a peça selecionada para lá.
    const lance = destinoEm(linha, coluna);
    if (lance) {
        evento.preventDefault();
        tentarLance(lance);
        return;
    }
 
    // Clique numa peça da vez: seleciona e já deixa pronta para ser arrastada.
    const codigo = partida.posicao[linha][coluna];
    if (codigo && codigo[1] === corDoTurno()) {
        evento.preventDefault();
        const jaSelecionada = mesmaCasa(partida.selecionada, casa);
        if (!jaSelecionada) selecionar(linha, coluna);
        arrasto = {
            id: evento.pointerId,
            origem: casa,
            x0: evento.clientX,
            y0: evento.clientY,
            iniciou: false,
            jaSelecionada,
            fantasma: null
        };
        tabuleiro.setPointerCapture(evento.pointerId);
        return;
    }
 
    if (partida.selecionada) desselecionar();
});
 
tabuleiro.addEventListener('pointermove', evento => {
    if (!arrasto || evento.pointerId !== arrasto.id) return;
    if (!arrasto.iniciou) {
        if (Math.hypot(evento.clientX - arrasto.x0, evento.clientY - arrasto.y0) < LIMIAR_ARRASTO_PX) return;
        iniciarArrasto();
        if (!arrasto.iniciou) return;
    }
    moverArrasto(evento.clientX, evento.clientY);
});
 
tabuleiro.addEventListener('pointerup', evento => {
    if (!arrasto || evento.pointerId !== arrasto.id) return;
    const atual = arrasto;
    limparArrasto();
 
    if (atual.iniciou) {
        // Soltou fora de uma casa válida: a peça volta e continua selecionada.
        const casa = casaDoPonto(evento.clientX, evento.clientY);
        const lance = casa && destinoEm(casa[0], casa[1]);
        if (lance) tentarLance(lance);
    } else if (atual.jaSelecionada) {
        desselecionar(); // clicou de novo na peça já selecionada
    }
});
 
tabuleiro.addEventListener('pointercancel', evento => {
    if (arrasto && evento.pointerId === arrasto.id) limparArrasto();
});
 
document.addEventListener('keydown', evento => {
    if (evento.key !== 'Escape' || partida.estado !== 'jogando') return;
    if (partida.promocaoPendente) {
        fecharPromocao();
    } else {
        limparArrasto();
        if (partida.selecionada) desselecionar();
    }
});
 
btnIniciar.addEventListener('click', iniciarJogo);
resultadoIniciar.addEventListener('click', iniciarJogo);
btnDesistir.addEventListener('click', desistir);
btnVoltar.addEventListener('click', voltarMovimento);
 
reiniciarRegras();
renderizarTabuleiro();
atualizarControles();
 
window.xadrez = {
    partida, iniciarJogo, encerrarPartida, desistir, trocarTurno,
    movimentosLegais, executarLance, jogarLance, voltarMovimento
};
 