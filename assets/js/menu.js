const abas = document.querySelectorAll('.aba');
const paineis = document.querySelectorAll('.painel');

abas.forEach(aba => {
    aba.addEventListener('click', () => {
        abas.forEach(a => a.classList.toggle('ativa', a === aba));
        paineis.forEach(p => p.classList.toggle('ativo', p.id === 'painel-' + aba.dataset.aba));
    });
});

document.querySelectorAll('.opcoes').forEach(grupo => {
    grupo.addEventListener('click', evento => {
        const botao = evento.target.closest('.opcao');
        if (!botao) return;
        grupo.querySelectorAll('.opcao').forEach(o => o.classList.toggle('ativa', o === botao));
        if (grupo.dataset.alvo) {
            document.getElementById(grupo.dataset.alvo).classList.toggle('oculto', botao.dataset.valor === 'sem');
        }
    });
});

document.querySelectorAll('.botao-lado').forEach(botao => {
    botao.addEventListener('click', () => {
        const pretas = botao.classList.toggle('pretas');
        botao.querySelector('.lado-texto').textContent = pretas ? 'Pretas' : 'Brancas';
    });
});
