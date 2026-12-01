const tabuleiro = document.getElementById('tabuleiro');
const menu = document.querySelector('.menu');
const btnIniciar = document.getElementById('btn-iniciar');
const btnDesistir = document.getElementById('btn-desistir');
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

const TEXTOS_RESULTADO = {
    brancas: { titulo: 'Vitória das brancas', pecas: ['rb'] },
    pretas: { titulo: 'Vitória das pretas', pecas: ['rp'] },
    empate: { titulo: 'Empate', pecas: ['rb', 'rp'] }
};

const partida = {
    estado: 'aguardando', // aguardando | jogando | encerrada
    modo: null,           // 'bot' | 'player'
    ladoJogador: null,    // 'brancas' | 'pretas'
    turno: null,
    resultado: null,
    minutos: null,        // null = sem tempo
    tempos: null,         // { brancas, pretas } em ms restantes
    ultimoTick: null,
    posicao: criarPosicaoInicial()
};

function descreverPeca(codigo) {
    const { nome, feminino } = NOMES_PECAS[codigo[0]];
    const preta = codigo[1] === 'p';
    const cor = feminino ? (preta ? 'preta' : 'branca') : (preta ? 'preto' : 'branco');
    return nome + ' ' + cor;
}

function renderizarTabuleiro() {
    tabuleiro.querySelectorAll('.casa').forEach(casa => casa.remove());

    const casas = document.createDocumentFragment();
    partida.posicao.forEach((fileira, linha) => {
        fileira.forEach((codigo, coluna) => {
            const casa = document.createElement('div');
            casa.className = 'casa ' + ((linha + coluna) % 2 === 0 ? 'clara' : 'escura');
            casa.dataset.linha = linha;
            casa.dataset.coluna = coluna;

            if (codigo) {
                const imagem = document.createElement('img');
                imagem.src = PASTA_IMAGENS + codigo + '.png';
                imagem.alt = descreverPeca(codigo);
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

    return { modo: aba, ladoJogador: pretas ? 'pretas' : 'brancas', minutos };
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

// Começa uma partida nova (vale para a primeira vez e depois de vitória, derrota ou empate).
function iniciarJogo() {
    esconderResultado();
    partida.posicao = criarPosicaoInicial();
    Object.assign(partida, lerConfiguracao(), {
        estado: 'jogando',
        turno: 'brancas',
        resultado: null
    });
    renderizarTabuleiro();
    atualizarControles();
    iniciarRelogio();
    atualizarRelogios();
}

// resultado: 'brancas' | 'pretas' | 'empate'. Também será usado por xeque-mate, tempo esgotado etc.
function encerrarPartida(resultado, motivo) {
    if (partida.estado !== 'jogando') return;
    partida.estado = 'encerrada';
    partida.resultado = resultado;
    pararRelogio();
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

btnIniciar.addEventListener('click', iniciarJogo);
resultadoIniciar.addEventListener('click', iniciarJogo);
btnDesistir.addEventListener('click', desistir);

renderizarTabuleiro();
atualizarControles();

window.xadrez = { partida, iniciarJogo, encerrarPartida, desistir, trocarTurno };
