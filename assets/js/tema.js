const botaoTema = document.querySelector('.tema-botao');

botaoTema.addEventListener('click', () => {
    const novoTema = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro';
    document.documentElement.dataset.tema = novoTema;
    try {
        localStorage.setItem('tema', novoTema);
    } catch (e) {}
});
