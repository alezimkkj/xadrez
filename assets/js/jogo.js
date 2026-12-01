const tabuleiro = document.getElementById('tabuleiro');
const menu = document.querySelector('.menu');
const btnIniciar = document.getElementById('btn-iniciar');
const btnDesistir = document.getElementById('btn-desistir');
const telaResultado = document.getElementById('resultado');
const resultadoPecas = document.getElementById('resultado-pecas');
const resultadoTitulo = document.getElementById('resultado-titulo');
const resultadoMotivo = document.getElementById('resultado-motivo');
const resultadoIniciar = document.getElementById('resultado-iniciar');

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
    return { modo: aba, ladoJogador: pretas ? 'pretas' : 'brancas' };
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
}

// resultado: 'brancas' | 'pretas' | 'empate'. Também será usado por xeque-mate, tempo esgotado etc.
function encerrarPartida(resultado, motivo) {
    if (partida.estado !== 'jogando') return;
    partida.estado = 'encerrada';
    partida.resultado = resultado;
    atualizarControles();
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

window.xadrez = { partida, iniciarJogo, encerrarPartida, desistir };
