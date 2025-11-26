document.addEventListener('DOMContentLoaded', () => {
    // --- CONFIGURAÇÕES E ESTADO INICIAL ---
    const HORA_INICIO_EXPEDIENTE = 7;
    const HORA_FIM_EXPEDIENTE = 17;
    const TOTAL_GUICHES = 3;
    const PROBABILIDADE_NO_SHOW = 0.05; // 5%

    // Estado do sistema
    let sistemaIniciado = false;
    let horaAtual = new Date();
    horaAtual.setHours(HORA_INICIO_EXPEDIENTE, 0, 0, 0);

    let filas = {
        SP: [], // Senha Prioritária
        SE: [], // Senha Exame
        SG: [], // Senha Geral
    };

    let contadoresDiarios = { SP: 1, SE: 1, SG: 1 };
    let ultimaChamadaTipo = null; // Controla a alternância SP -> (SE|SG)
    let ultimasSenhasChamadas = [];
    let guiches = Array(TOTAL_GUICHES).fill(null).map(() => ({ status: 'livre', senhaAtual: null, tempoLiberacao: null }));
    
    // --- ELEMENTOS DO DOM ---
    const relogioDisplay = document.getElementById('relogio-sistema');
    const expedienteDisplay = document.getElementById('status-expediente');
    const btnSenhaPrioritaria = document.getElementById('btn-senha-prioritaria');
    const btnSenhaGeral = document.getElementById('btn-senha-geral');
    const btnSenhaExame = document.getElementById('btn-senha-exame');
    const btnChamarProximo = document.getElementById('btn-chamar-proximo');
    const senhaGeradaDisplay = document.getElementById('senha-gerada');
    const senhaAtualDisplay = document.getElementById('senha-atual-display');
    const guicheAtualDisplay = document.getElementById('guiche-atual-display');
    const listaUltimasChamadasDisplay = document.getElementById('lista-ultimas-chamadas');
    const guichesStatusDisplays = document.querySelectorAll('.guiche');

    // --- FUNÇÕES PRINCIPAIS ---

    /**
     * Formata um número para ter sempre dois dígitos (ex: 1 -> "01")
     */
    const pad = (num) => num.toString().padStart(2, '0');

    /**
     * Gera o número da senha no formato YYMMDD-PPSQ
     */
    function gerarNumeroSenha(tipo) {
        const agora = new Date();
        const yy = agora.getFullYear().toString().slice(-2);
        const mm = pad(agora.getMonth() + 1);
        const dd = pad(agora.getDate());
        const sq = contadoresDiarios[tipo].toString().padStart(4, '0');
        return `${yy}${mm}${dd}-${tipo}${sq}`;
    }

    /**
     * Emite uma nova senha, adiciona à fila correspondente e atualiza a UI.
     */
    function emitirSenha(tipo) {
        if (!sistemaIniciado) {
            alert('O expediente de trabalho ainda não começou (07:00 - 17:00).');
            return;
        }

        const numeroSenha = gerarNumeroSenha(tipo);
        const novaSenha = {
            numero: numeroSenha,
            tipo: tipo,
            horaEmissao: new Date(horaAtual.getTime()),
        };

        filas[tipo].push(novaSenha);
        contadoresDiarios[tipo]++;

        senhaGeradaDisplay.textContent = `Sua senha: ${numeroSenha}`;
        console.log(`Nova senha emitida: ${numeroSenha}`, novaSenha);
    }

    /**
     * Lógica para chamar o próximo cliente de acordo com as regras de prioridade.
     */
    function chamarProximo() {
        if (!sistemaIniciado) {
            alert('O expediente está encerrado.');
            return;
        }

        const guicheLivreIndex = guiches.findIndex(g => g.status === 'livre');
        if (guicheLivreIndex === -1) {
            alert('Todos os guichês estão ocupados no momento.');
            return;
        }

        let senhaChamada = null;

        // Regra de alternância: SP -> (SE|SG)
        if (ultimaChamadaTipo !== 'SP' && filas.SP.length > 0) {
            senhaChamada = filas.SP.shift();
        } else {
            if (filas.SE.length > 0) {
                senhaChamada = filas.SE.shift();
            } else if (filas.SG.length > 0) {
                senhaChamada = filas.SG.shift();
            } else if (filas.SP.length > 0) { // Caso só tenha SP na fila
                senhaChamada = filas.SP.shift();
            }
        }

        if (!senhaChamada) {
            alert('Não há senhas na fila para chamar.');
            return;
        }

        // Simula 5% de "no-show" (desistência)
        if (Math.random() < PROBABILIDADE_NO_SHOW) {
            console.log(`DESISTÊNCIA (NO-SHOW): Senha ${senhaChamada.numero} descartada.`);
            // Tenta chamar o próximo imediatamente
            chamarProximo();
            return;
        }

        ultimaChamadaTipo = senhaChamada.tipo;
        iniciarAtendimento(senhaChamada, guicheLivreIndex);
    }

    /**
     * Inicia o atendimento em um guichê, calculando o tempo de retenção.
     */
    function iniciarAtendimento(senha, guicheIndex) {
        const guiche = guiches[guicheIndex];
        guiche.status = 'ocupado';
        guiche.senhaAtual = senha;

        let tempoAtendimentoMinutos;
        // Cálculo do Tempo Médio (TM) com variação aleatória
        switch (senha.tipo) {
            case 'SP': // 15 min +/- 5 min
                tempoAtendimentoMinutos = 15 + (Math.random() * 10 - 5);
                break;
            case 'SG': // 5 min +/- 3 min
                tempoAtendimentoMinutos = 5 + (Math.random() * 6 - 3);
                break;
            case 'SE': // 95% -> 1 min, 5% -> 5 min
                tempoAtendimentoMinutos = Math.random() < 0.95 ? 1 : 5;
                break;
        }

        const tempoLiberacao = new Date(horaAtual.getTime());
        tempoLiberacao.setMinutes(horaAtual.getMinutes() + tempoAtendimentoMinutos);
        guiche.tempoLiberacao = tempoLiberacao;

        console.log(`Iniciando atendimento: ${senha.numero} no Guichê ${guicheIndex + 1}. Liberação prevista: ${tempoLiberacao.toLocaleTimeString()}`);

        // Atualiza painel de chamada principal
        senhaAtualDisplay.textContent = senha.numero;
        guicheAtualDisplay.textContent = guicheIndex + 1;

        // Adiciona às últimas chamadas
        ultimasSenhasChamadas.unshift({ numero: senha.numero, guiche: guicheIndex + 1 });
        if (ultimasSenhasChamadas.length > 5) {
            ultimasSenhasChamadas.pop();
        }

        atualizarDisplays();
    }

    /**
     * Atualiza todos os displays da UI com o estado atual do sistema.
     */
    function atualizarDisplays() {
        // Relógio e Status
        relogioDisplay.textContent = horaAtual.toLocaleTimeString();
        const hora = horaAtual.getHours();
        sistemaIniciado = hora >= HORA_INICIO_EXPEDIENTE && hora < HORA_FIM_EXPEDIENTE;
        expedienteDisplay.textContent = sistemaIniciado ? 'Aberto' : 'Fechado';

        // Habilita/Desabilita botões
        const botoesSenha = [btnSenhaPrioritaria, btnSenhaGeral, btnSenhaExame];
        botoesSenha.forEach(btn => btn.disabled = !sistemaIniciado);
        btnChamarProximo.disabled = !sistemaIniciado;

        // Display de últimas chamadas
        listaUltimasChamadasDisplay.innerHTML = '';
        if (ultimasSenhasChamadas.length === 0) {
            listaUltimasChamadasDisplay.innerHTML = '<li>-</li>';
        } else {
            ultimasSenhasChamadas.forEach(s => {
                const li = document.createElement('li');
                li.textContent = `Senha: ${s.numero} - Guichê: ${s.guiche}`;
                listaUltimasChamadasDisplay.appendChild(li);
            });
        }

        // Display dos guichês
        guichesStatusDisplays.forEach((display, index) => {
            const guiche = guiches[index];
            if (guiche.status === 'livre') {
                display.textContent = `Guichê ${index + 1}: Livre`;
                display.classList.remove('ocupado');
            } else {
                display.textContent = `Guichê ${index + 1}: Ocupado (${guiche.senhaAtual.numero})`;
                display.classList.add('ocupado');
            }
        });
    }

    /**
     * Simula a passagem do tempo e verifica a liberação dos guichês.
     */
    function tick() {
        // Acelera o tempo para simulação (1 segundo real = 1 minuto no sistema)
        horaAtual.setMinutes(horaAtual.getMinutes() + 1);

        // Verifica se guichês podem ser liberados
        guiches.forEach((guiche, index) => {
            if (guiche.status === 'ocupado' && horaAtual >= guiche.tempoLiberacao) {
                console.log(`Guichê ${index + 1} liberado. Atendimento de ${guiche.senhaAtual.numero} finalizado.`);
                guiche.status = 'livre';
                guiche.senhaAtual = null;
                guiche.tempoLiberacao = null;
            }
        });

        // Verifica o fim do expediente
        if (horaAtual.getHours() >= HORA_FIM_EXPEDIENTE && sistemaIniciado) {
            encerrarExpediente();
        }

        atualizarDisplays();
    }

    /**
     * Encerra o expediente, limpando as filas.
     */
    function encerrarExpediente() {
        console.log("--- EXPEDIENTE ENCERRADO ---");
        console.log(`Senhas descartadas: SP: ${filas.SP.length}, SE: ${filas.SE.length}, SG: ${filas.SG.length}`);
        
        // Limpa as filas
        filas.SP = [];
        filas.SE = [];
        filas.SG = [];

        // Limpa displays
        senhaAtualDisplay.textContent = '-';
        guicheAtualDisplay.textContent = '-';
        senhaGeradaDisplay.textContent = '';

        // Força a atualização final do display
        sistemaIniciado = false;
        atualizarDisplays();

        // Para o relógio da simulação
        clearInterval(intervaloSimulacao);
        alert("Expediente encerrado. Todas as senhas restantes na fila foram descartadas.");
    }

    // --- EVENT LISTENERS ---
    btnSenhaPrioritaria.addEventListener('click', () => emitirSenha('SP'));
    btnSenhaGeral.addEventListener('click', () => emitirSenha('SG'));
    btnSenhaExame.addEventListener('click', () => emitirSenha('SE'));
    btnChamarProximo.addEventListener('click', chamarProximo);

    // --- INICIALIZAÇÃO ---
    atualizarDisplays();
    // Inicia a simulação do tempo (1000ms = 1 segundo real)
    const intervaloSimulacao = setInterval(tick, 1000); 

    // NOTA SOBRE RELATÓRIOS:
    // A geração de relatórios (diário/mensal) exigiria persistência de dados,
    // o que está fora do escopo de uma simulação simples em HTML/JS.
    // Para implementar isso, seria necessário um backend (Node.js) e um banco de dados (MySQL),
    // conforme sugerido na descrição do projeto. Os dados coletados (como o objeto 'senha'
    // com hora de emissão, atendimento, etc.) seriam enviados para o backend e armazenados.
    // Os `console.log` atuais servem como uma base para os dados que seriam registrados.
});