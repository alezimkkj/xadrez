const BOT_VALOR_PECA = { p: 100, h: 320, b: 330, t: 500, q: 900, r: 0 };
const BOT_PONTOS_MATE = 100000;

const BOT_DIFICULDADES = {
    facil: { profundidade: 1, chanceErro: 0.35 },
    medio: { profundidade: 2, chanceErro: 0.10 },
    dificil: { profundidade: 3, chanceErro: 0 }
};

function botTodosLances(estado, cor) {
    const capturas = [];
    const quietos = [];
    for (let l = 0; l < 8; l++) {
        for (let c = 0; c < 8; c++) {
            const codigo = estado.posicao[l][c];
            if (!codigo || codigo[1] !== cor) continue;
            for (const lance of movimentosLegais(estado, l, c)) {
                (lance.captura ? capturas : quietos).push(lance);
            }
        }
    }
    return capturas.concat(quietos);
}

function botAvaliar(posicao, corBot) {
    let total = 0;
    for (const fileira of posicao) {
        for (const codigo of fileira) {
            if (!codigo) continue;
            const valor = BOT_VALOR_PECA[codigo[0]];
            total += codigo[1] === corBot ? valor : -valor;
        }
    }
    return total;
}

function botPontuarSemLances(estado, corDaVez, corBot, distancia) {
    if (!emXeque(estado, corDaVez)) return 0;
    return corDaVez === corBot ? -(BOT_PONTOS_MATE - distancia) : BOT_PONTOS_MATE - distancia;
}

function botBuscar(estado, profundidade, alfa, beta, corDaVez, corBot, distancia) {
    if (profundidade === 0) {
        if (emXeque(estado, corDaVez) && !temMovimentoLegal(estado, corDaVez)) {
            return botPontuarSemLances(estado, corDaVez, corBot, distancia);
        }
        return botAvaliar(estado.posicao, corBot);
    }

    const lances = botTodosLances(estado, corDaVez);
    if (lances.length === 0) return botPontuarSemLances(estado, corDaVez, corBot, distancia);

    const proxima = oposta(corDaVez);
    if (corDaVez === corBot) {
        let melhor = -Infinity;
        for (const lance of lances) {
            const nota = botBuscar(aplicarMovimento(estado, lance), profundidade - 1, alfa, beta, proxima, corBot, distancia + 1);
            if (nota > melhor) melhor = nota;
            if (melhor > alfa) alfa = melhor;
            if (alfa >= beta) break;
        }
        return melhor;
    }

    let pior = Infinity;
    for (const lance of lances) {
        const nota = botBuscar(aplicarMovimento(estado, lance), profundidade - 1, alfa, beta, proxima, corBot, distancia + 1);
        if (nota < pior) pior = nota;
        if (pior < beta) beta = pior;
        if (alfa >= beta) break;
    }
    return pior;
}

function escolherLanceBot(estado, cor, dificuldade) {
    const { profundidade, chanceErro } = BOT_DIFICULDADES[dificuldade] || BOT_DIFICULDADES.facil;
    const lances = botTodosLances(estado, cor);
    if (lances.length === 0) return null;

    if (Math.random() < chanceErro) return lances[Math.floor(Math.random() * lances.length)];

    let melhor = -Infinity;
    let candidatos = [];
    for (const lance of lances) {
        const nota = botBuscar(aplicarMovimento(estado, lance), profundidade - 1, melhor - 1, Infinity, oposta(cor), cor, 1);
        if (nota > melhor) {
            melhor = nota;
            candidatos = [lance];
        } else if (nota === melhor) {
            candidatos.push(lance);
        }
    }
    return candidatos[Math.floor(Math.random() * candidatos.length)];
}
