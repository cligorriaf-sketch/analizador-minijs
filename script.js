// ============================================================================
// 1. CONTROLADOR DE NAVEGACIÓN Y PESTAÑAS DE DOCUMENTACIÓN
// ============================================================================
document.getElementById('tabCompiladorBtn').addEventListener('click', () => {
    alternarModulosVistas('modulo-compilador', 'tabCompiladorBtn');
});

document.getElementById('tabDocumentacionBtn').addEventListener('click', () => {
    alternarModulosVistas('modulo-documentacion', 'tabDocumentacionBtn');
});

function alternarModulosVistas(moduloTargetId, botonTargetId) {
    document.querySelectorAll('.pestaña-contenido').forEach(vista => vista.classList.remove('activa'));
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    
    document.getElementById(moduloTargetId).classList.add('activa');
    document.getElementById(botonTargetId).classList.add('active');
}

// ============================================================================
// 2. ARRANQUE DEL COMPILADOR DE CONTROL
// ============================================================================
document.getElementById('btnAnalizar').addEventListener('click', ejecutarCompilador);

function inicializarCeldasMatriz() {
    document.querySelectorAll('#tablaLL1 td').forEach(td => td.classList.remove('celda-activa'));
    
    document.getElementById('m-P-let').innerText = "P → S P'";
    document.getElementById('m-P-if').innerText = "P → S P'";
    document.getElementById('m-P-ID').innerText = "P → S P'";
    
    document.getElementById('m-P_prime-let').innerText = "P' → S P'";
    document.getElementById('m-P_prime-if').innerText = "P' → S P'";
    document.getElementById('m-P_prime-ID').innerText = "P' → S P'";
    document.getElementById('m-P_prime-close_brace').innerText = "P' → ε";
    document.getElementById('m-P_prime-EOF').innerText = "P' → ε";
    
    document.getElementById('m-S-let').innerText = "S → D";
    document.getElementById('m-S-if').innerText = "S → IF";
    document.getElementById('m-S-ID').innerText = "S → A";
    
    document.getElementById('m-D-let').innerText = "D → let ID = X ;";
    document.getElementById('m-A-ID').innerText = "A → ID = X ;";
    document.getElementById('m-IF-if').innerText = "IF → if(C){P}E";
    
    document.getElementById('m-E-let').innerText = "E → ε";
    document.getElementById('m-E-if').innerText = "E → ε";
    document.getElementById('m-E-else').innerText = "E → else{P}";
    document.getElementById('m-E-close_brace').innerText = "E → ε";
    document.getElementById('m-E-EOF').innerText = "E → ε";
    
    document.getElementById('m-C-ID').innerText = "C → ID OP_REL TERM";
    document.getElementById('m-TERM-ID').innerText = "TERM → ID";
    document.getElementById('m-TERM-NUM').innerText = "TERM → NUM";
    
    document.getElementById('m-X-ID').innerText = "X → TERM X'";
    document.getElementById('m-X-NUM').innerText = "X → TERM X'";
    
    document.getElementById('m-X_prime-arit').innerText = "X' → OP_ARIT X";
    document.getElementById('m-X_prime-semicolon').innerText = "X' → ε";
}

function analizadorLexico(codigo) {
    const palabrasReservadas = ['let', 'if', 'else'];
    const tokens = [];
    const errores = [];
    const simbolos = new Map();
    
    let lineas = codigo.split('\n');
    
    for (let i = 0; i < lineas.length; i++) {
        let lineaTexto = lineas[i];
        let nLinea = i + 1;
        let j = 0;
        
        while (j < lineaTexto.length) {
            let car = lineaTexto[j];
            if (/\s/.test(car)) { j++; continue; }
            
            // AUTOMATA DE RECONOCIMIENTO DE IDENTIFICADORES Y PALABRAS RESERVADAS
            if (/[a-zA-Z_]/.test(car)) {
                let lexema = '';
                while (j < lineaTexto.length && /[a-zA-Z0-9_]/.test(lineaTexto[j])) {
                    lexema += lineaTexto[j];
                    j++;
                }
                if (palabrasReservadas.includes(lexema)) {
                    tokens.push({ tipo: lexema, lexema, linea: nLinea });
                } else {
                    tokens.push({ tipo: 'ID', lexema, linea: nLinea });
                    if(!simbolos.has(lexema)) simbolos.set(lexema, nLinea);
                }
                continue;
            }
            
            // AUTOMATA DE RECONOCIMIENTO DE LITERALES NUMÉRICOS CON PUNTO FLOTANTE
            if (/[0-9]/.test(car)) {
                let lexema = '';
                while (j < lineaTexto.length && /[0-9\.]/.test(lineaTexto[j])) {
                    lexema += lineaTexto[j];
                    j++;
                }
                if (/^[0-9]+(\.[0-9]+)?$/.test(lexema)) {
                    tokens.push({ tipo: 'NUM', lexema, linea: nLinea });
                } else {
                    errores.push({ tipo: 'Léxico', mensaje: `Estructura numérica inválida o punto flotante mal formado: "${lexema}"`, linea: nLinea });
                }
                continue;
            }
            
            // AUTOMATA OPERADORES RELACIONALES Y ASIGNACIÓN
            if (car === '=' || car === '<' || car === '>') {
                let lexema = car;
                if (lineaTexto[j + 1] === '=') { lexema += '='; j++; }
                j++;
                let tipo = lexema === '==' ? 'OP_REL' : (lexema === '=' ? '=' : 'OP_REL');
                tokens.push({ tipo, lexema, linea: nLinea });
                continue;
            }
            
            // OPERADORES ARITMÉTICOS
            if (['+', '-', '*', '/'].includes(car)) {
                tokens.push({ tipo: 'OP_ARIT', lexema: car, linea: nLinea });
                j++;
                continue;
            }
            
            // DELIMITADORES DE ALCANCE Y LÍNEA
            if (['{', '}', '(', ')', ';'].includes(car)) {
                tokens.push({ tipo: car, lexema: car, linea: nLinea });
                j++;
                continue;
            }
            
            errores.push({ tipo: 'Léxico', mensaje: `Símbolo desconocido o carácter ilegal "${car}"`, linea: nLinea });
            j++;
        }
    }
    return { tokens, errores, simbolos, totalLineas: lineas.length };
}

class ParserSintactico {
    constructor(tokens) {
        this.tokens = tokens;
        this.pos = 0;
        this.errores = [];
    }
    getTokenActual() { return this.tokens[this.pos] || { tipo: 'EOF', lexema: '$', linea: 'N/A' }; }

    consumir(tipoEsperado) {
        let t = this.getTokenActual();
        let tTipo = t.tipo.toLowerCase().replace('del_pm', ';').replace('op_asig', '=');
        if (tTipo === tipoEsperado.toLowerCase() || t.tipo === tipoEsperado) { 
            this.pos++; 
            return { etiqueta: t.lexema, terminal: true, hijos: [] }; 
        } else {
            this.errores.push({ tipo: 'Sintáctico', mensaje: `Incongruencia de Token. Se esperaba "${tipoEsperado}" pero se recibió "${t.lexema}"`, linea: t.linea });
            throw new Error("ErrorSintactico");
        }
    }
    analizar() { try { return this.PROGRAMA(); } catch (e) { return null; } }

    PROGRAMA() {
        let nodoRaiz = { etiqueta: "P", terminal: false, hijos: [] };
        let nodoActual = nodoRaiz;
        while (this.pos < this.tokens.length && this.getTokenActual().tipo !== '}') {
            nodoActual.hijos.push(this.SENTENCIA());
            let tSiguiente = this.getTokenActual().tipo;
            if (this.pos < this.tokens.length && tSiguiente !== '}') {
                let nodoPPrime = { etiqueta: "P'", terminal: false, hijos: [] };
                nodoActual.hijos.push(nodoPPrime);
                nodoActual = nodoPPrime; 
            }
        }
        if (this.getTokenActual().tipo === '}' || this.getTokenActual().tipo === '$') {
             nodoActual.hijos.push({ etiqueta: "ε", terminal: true, hijos: [] });
        }
        return nodoRaiz;
    }

    SENTENCIA() {
        let t = this.getTokenActual();
        let tipo = t.tipo.toUpperCase();
        let nodo = { etiqueta: "S", terminal: false, hijos: [] };
        if (tipo === 'LET') nodo.hijos.push(this.DECLARACION());
        else if (tipo === 'ID') nodo.hijos.push(this.ASIGNACION());
        else if (tipo === 'IF') nodo.hijos.push(this.SI());
        else { this.errores.push({ tipo: 'Sintáctico', mensaje: `Estructura inválida o sentencia irreconocible al inicio de línea "${t.lexema}"`, linea: t.linea }); this.pos++; throw new Error("ErrorSintactico"); }
        return nodo;
    }

    DECLARACION() {
        let nodo = { etiqueta: "D", terminal: false, hijos: [] };
        nodo.hijos.push(this.consumir('let'));
        nodo.hijos.push(this.consumir('ID'));
        nodo.hijos.push(this.consumir('='));
        nodo.hijos.push(this.EXPRESION());
        nodo.hijos.push(this.consumir(';'));
        return nodo;
    }

    ASIGNACION() {
        let nodo = { etiqueta: "A", terminal: false, hijos: [] };
        nodo.hijos.push(this.consumir('ID'));
        nodo.hijos.push(this.consumir('='));
        nodo.hijos.push(this.EXPRESION());
        nodo.hijos.push(this.consumir(';'));
        return nodo;
    }

    SI() {
        let nodo = { etiqueta: "IF", terminal: false, hijos: [] };
        nodo.hijos.push(this.consumir('if'));
        nodo.hijos.push(this.consumir('('));
        nodo.hijos.push(this.CONDICION());
        nodo.hijos.push(this.consumir(')'));
        nodo.hijos.push(this.consumir('{'));
        nodo.hijos.push(this.PROGRAMA());
        nodo.hijos.push(this.consumir('}'));
        
        let nodoE = { etiqueta: "E", terminal: false, hijos: [] };
        let tSiguiente = this.getTokenActual().tipo.toUpperCase();
        if (tSiguiente === 'ELSE') {
            nodoE.hijos.push(this.consumir('else'));
            nodoE.hijos.push(this.consumir('{'));
            nodoE.hijos.push(this.PROGRAMA());
            nodoE.hijos.push(this.consumir('}'));
        } else {
            nodoE.hijos.push({ etiqueta: "ε", terminal: true, hijos: [] });
        }
        nodo.hijos.push(nodoE);
        return nodo;
    }

    CONDICION() {
        let nodo = { etiqueta: "C", terminal: false, hijos: [] };
        nodo.hijos.push(this.consumir('ID'));
        nodo.hijos.push(this.consumir('OP_REL'));
        let nodoTerm = { etiqueta: "TERM", terminal: false, hijos: [] };
        if (this.getTokenActual().tipo === 'ID') nodoTerm.hijos.push(this.consumir('ID'));
        else nodoTerm.hijos.push(this.consumir('NUM'));
        nodo.hijos.push(nodoTerm);
        return nodo;
    }

    EXPRESION() {
        let nodo = { etiqueta: "X", terminal: false, hijos: [] };
        let nodoTerm = { etiqueta: "TERM", terminal: false, hijos: [] };
        if (this.getTokenActual().tipo === 'ID') nodoTerm.hijos.push(this.consumir('ID'));
        else nodoTerm.hijos.push(this.consumir('NUM'));
        nodo.hijos.push(nodoTerm);
        nodo.hijos.push(this.EXPRESION_PRIME());
        return nodo;
    }

    EXPRESION_PRIME() {
        let nodo = { etiqueta: "X'", terminal: false, hijos: [] };
        if (this.getTokenActual().tipo === 'OP_ARIT') {
            nodo.hijos.push(this.consumir('OP_ARIT'));
            nodo.hijos.push(this.EXPRESION());
        } else {
            nodo.hijos.push({ etiqueta: "ε", terminal: true, hijos: [] });
        }
        return nodo;
    }
}

function simularTrazaPilaLL1(tokens) {
    let pila = ['$', 'P'];
    let entrada = tokens.map(t => ({ idMatriz: t.tipo, lexema: t.lexema }));
    entrada.push({ idMatriz: '$', lexema: '$' });
    
    let pasos = [];
    let indice = 0;
    let iteracion = 1;
    const terminales = ['$', 'let', 'if', 'else', 'ID', 'NUM', '(', ')', '{', '}', 'OP_ARIT', 'OP_REL', ';', '='];

    while (pila.length > 0 && iteracion < 500) {
        let X = pila[pila.length - 1]; 
        let infoToken = entrada[indice] || { idMatriz: '$', lexema: '$' };
        let a = infoToken.idMatriz;
        let cadenaEntradaRestante = entrada.slice(indice).map(t => t.lexema).join(' ');

        pasos.push({ paso: iteracion++, pila: [...pila].join(' '), entrada: cadenaEntradaRestante, accion: '' });

        if (X === a) {
            pasos[pasos.length - 1].accion = `Match Terminal: "${infoToken.lexema}"`;
            pila.pop();
            indice++;
        } else if (terminales.includes(X)) {
            pasos[pasos.length - 1].accion = `Fallo Analítico Automático`;
            break;
        } else {
            let produccion = null;
            let celdaId = "";

            if (X === 'P') {
                if (['let', 'if', 'ID'].includes(a)) { produccion = ["P'", "S"]; celdaId = `m-P-${a}`; }
            } else if (X === "P'") {
                if (['let', 'if', 'ID'].includes(a)) { produccion = ["P'", "S"]; celdaId = `m-P_prime-${a}`; }
                else if (a === '}') { produccion = []; celdaId = "m-P_prime-close_brace"; }
                else if (a === '$') { produccion = []; celdaId = "m-P_prime-EOF"; }
            } else if (X === 'S') {
                if (a === 'let') { produccion = ['D']; celdaId = "m-S-let"; }
                else if (a === 'if') { produccion = ['IF']; celdaId = "m-S-if"; }
                else if (a === 'ID') { produccion = ['A']; celdaId = "m-S-ID"; }
            } else if (X === 'D') {
                if (a === 'let') { produccion = [';', 'X', '=', 'ID', 'let']; celdaId = "m-D-let"; }
            } else if (X === 'A') {
                if (a === 'ID') { produccion = [';', 'X', '=', 'ID']; celdaId = "m-A-ID"; }
            } else if (X === 'IF') {
                if (a === 'if') { produccion = ['E', '}', 'P', '{', ')', 'C', '(', 'if']; celdaId = "m-IF-if"; }
            } else if (X === 'E') {
                if (a === 'else') { produccion = ['}', 'P', '{', 'else']; celdaId = "m-E-else"; }
                else if (['let', 'if', 'ID'].includes(a)) { produccion = []; celdaId = `m-E-${a}`; }
                else if (a === '}') { produccion = []; celdaId = "m-E-close_brace"; }
                else if (a === '$') { produccion = []; celdaId = "m-E-EOF"; }
            } else if (X === 'C') {
                if (a === 'ID') { produccion = ['TERM', 'OP_REL', 'ID']; celdaId = "m-C-ID"; }
            } else if (X === 'TERM') {
                if (a === 'ID') { produccion = ['ID']; celdaId = "m-TERM-ID"; }
                else if (a === 'NUM') { produccion = ['NUM']; celdaId = "m-TERM-NUM"; }
            } else if (X === 'X') {
                if (['ID', 'NUM'].includes(a)) { produccion = ["X'", "TERM"]; celdaId = `m-X-${a}`; }
            } else if (X === "X'") {
                if (a === 'OP_ARIT') { produccion = ['X', 'OP_ARIT']; celdaId = "m-X_prime-arit"; }
                else if (a === ';') { produccion = []; celdaId = "m-X_prime-semicolon"; }
            }

            if (produccion !== null) {
                pila.pop();
                for (let k = 0; k < produccion.length; k++) { pila.push(produccion[k]); }
                let prodString = produccion.length === 0 ? "ε" : [...produccion].reverse().join(' ');
                pasos[pasos.length - 1].accion = `Aplicar M[${X}, ${a}]: ${X} → ${prodString}`;
                let elementoCelda = document.getElementById(celdaId);
                if (elementoCelda) elementoCelda.classList.add('celda-activa');
            } else {
                pasos[pasos.length - 1].accion = `Error de Predicción`;
                break;
            }
        }
    }
    return pasos;
}

function generarHTMLArbol(nodo) {
    if (!nodo) return "";
    let claseNode = nodo.terminal ? "circle-node terminal-node" : "circle-node";
    let html = `<li><div class="${claseNode}">${nodo.etiqueta}</div>`;
    if (nodo.hijos && nodo.hijos.length > 0) {
        html += "<ul>";
        html += nodo.hijos.map(hijo => generarHTMLArbol(hijo)).join('');
        html += "</ul>";
    }
    html += "</li>";
    return html;
}

function ejecutarCompilador() {
    inicializarCeldasMatriz();
    const input = document.getElementById('codigoInput').value;
    const modo = document.getElementById('modoAnalisis').value; 
    
    const resultadoLexico = analizadorLexico(input);
    let todosLosErrores = [...resultadoLexico.errores];
    document.getElementById('totalLineas').innerText = resultadoLexico.totalLineas;
    
    let bufferTokens = '';
    resultadoLexico.tokens.forEach(t => {
        bufferTokens += `<tr><td>${t.lexema}</td><td><span style="color:#2980b9; font-weight:bold;">${t.tipo}</span></td><td>${t.linea}</td></tr>`;
    });
    document.querySelector('#tablaTokens tbody').innerHTML = bufferTokens;

    let bufferSimbolos = '';
    resultadoLexico.simbolos.forEach((linea, id) => {
        bufferSimbolos += `<tr><td>${id}</td><td>Línea ${linea}</td></tr>`;
    });
    document.querySelector('#tablaSimbolos tbody').innerHTML = bufferSimbolos;

    const divErrores = document.getElementById('consolaErrores');
    const contenedorSintactico = document.getElementById('seccionesSintacticasContenedor');
    divErrores.className = "";

    if (modo === "lexico") {
        contenedorSintactico.style.display = "none"; 
        document.getElementById('totalErrores').innerText = todosLosErrores.length;
        if (todosLosErrores.length > 0) {
            divErrores.classList.add('console-error');
            divErrores.innerHTML = todosLosErrores.map(e => `[Error ${e.tipo}] Línea ${e.linea}: ${e.mensaje}`).join('\n');
        } else {
            divErrores.classList.add('console-success');
            divErrores.innerHTML = "✔ [Análisis Léxico Exitoso]. Estructura de tokens mapeada.";
        }
    } else {
        contenedorSintactico.style.display = "grid"; 
        
        const parser = new ParserSintactico(resultadoLexico.tokens);
        const nodoRaizArbol = parser.analizar();
        todosLosErrores = [...resultadoLexico.errores, ...parser.errores];
        document.getElementById('totalErrores').innerText = todosLosErrores.length;

        const divArbol = document.getElementById('arbolSintactico');
        const conwayContenedor = document.getElementById('conwayContenedor');
        const conwayPlaceholder = document.getElementById('conwayPlaceholder');
        const tbodyPila = document.querySelector('#tablaTrazaPila tbody');

        if (todosLosErrores.length > 0) {
            divErrores.classList.add('console-error');
            divErrores.innerHTML = todosLosErrores.map(e => `[Error ${e.tipo}] Línea ${e.linea}: ${e.mensaje}`).join('\n');
            divArbol.innerHTML = "<span class='tree-placeholder' style='color:#e74c3c;'>Incapacidad de construir grafos por fallas sintácticas.</span>";
            tbodyPila.innerHTML = "<tr><td colspan='4' class='tree-placeholder' style='color:#e74c3c;'>Fallo estructural en el autómata de pila.</td></tr>";
            conwayContenedor.style.display = "none";  
            conwayPlaceholder.style.display = "block"; 
        } else {
            divErrores.classList.add('console-success');
            divErrores.innerHTML = "✔ ¡Código fuente analizado con éxito! Sistema formal sintáctico libre de errores.";
            
            if (nodoRaizArbol) {
                divArbol.innerHTML = "<ul>" + generarHTMLArbol(nodoRaizArbol) + "</ul>";
            }

            const registrosPila = simularTrazaPilaLL1(resultadoLexico.tokens);
            let bufferPila = '';
            
            let usoDeclaracion = false;
            let usoAsignacion = false;
            let usoIf = false;
            let usoElse = false;
            let usoOperadorAritmetico = false;

            registrosPila.forEach(r => {
                bufferPila += `<tr>
                    <td><b>${r.paso}</b></td>
                    <td style="color:#c0392b; font-weight:bold;">${r.pila}</td>
                    <td style="color:#7f8c8d;">${r.entrada}</td>
                    <td style="color:#27ae60; font-weight:bold;">${r.accion}</td>
                </tr>`;

                if (r.pila.includes("D") || r.accion.includes("S → D")) usoDeclaracion = true;
                if (r.pila.includes("A") || r.accion.includes("S → A")) usoAsignacion = true;
                if (r.pila.includes("IF") || r.accion.includes("S → IF")) usoIf = true;
                if (r.accion.includes("E → else")) usoElse = true;
                if (r.pila.includes("OP_ARIT") || r.accion.includes("X' → OP_ARIT")) usoOperadorAritmetico = true;
            });
            
            tbodyPila.innerHTML = bufferPila;
            conwayContenedor.style.display = "grid"; 
            conwayPlaceholder.style.display = "none";  

            conwayContenedor.innerHTML = `
                <details class="diagrama-card" open>
                    <summary>📋 Regla Sintáctica de Reducción: &lt;DECLARACION&gt;</summary>
                    <div class="conway-placeholder-box">
                        <pre class="diagrama-conway">${usoDeclaracion ? `<span class="cw-active">──► [ let ] ──► [ ID ] ──► [ = ] ──► ( EXPRESION ) ──► [ ; ] ──►</span>` : `<span class="cw-inactive">──► [ let ] ──► [ ID ] ──► [ = ] ──► ( EXPRESION ) ──► [ ; ] ──►</span>`}</pre>
                    </div>
                </details>

                <details class="diagrama-card" open>
                    <summary>📝 Regla Sintáctica de Reducción: &lt;ASIGNACION&gt;</summary>
                    <div class="conway-placeholder-box">
                        <pre class="diagrama-conway">${usoAsignacion ? `<span class="cw-active">──► [ ID ] ──► [ = ] ──► ( EXPRESION ) ──► [ ; ] ──►</span>` : `<span class="cw-inactive">──► [ ID ] ──► [ = ] ──► ( EXPRESION ) ──► [ ; ] ──►</span>`}</pre>
                    </div>
                </details>

                <details class="diagrama-card" open>
                    <summary>📐 Evaluación Operacional: &lt;EXPRESION&gt;</summary>
                    <div class="conway-placeholder-box">
                        <pre class="diagrama-conway">──► ( TERMINO ) ──┬─${usoOperadorAritmetico ? `<span class="cw-inactive">─────────────────────────────►</span>` : `<span class="cw-active">─────────────────────────────►</span>`}
                                      └─${usoOperadorAritmetico ? `<span class="cw-active">─► [ OP_ARIT ] ──► ( EXPRESION ) ─►</span>` : `<span class="cw-inactive">─► [ OP_ARIT ] ──► ( EXPRESION ) ─►</span>`}┘</pre>
                    </div>
                </details>

                <details class="diagrama-card" open>
                    <summary>🔀 Estructura Bifurcada: &lt;SI_IF&gt;</summary>
                    <div class="conway-placeholder-box">
                        <pre class="diagrama-conway">${usoIf ? `<span class="cw-active">──► [ if ] ──► [ ( ] ──► ( CONDICION ) ──► [ ) ] ──► [ { ] ──► ( PROGRAMA ) ──► [ } ] ──►</span>` : `<span class="cw-inactive">──► [ if ] ──► [ ( ] ──► ( CONDICION ) ──► [ ) ] ──► [ { ] ──► ( PROGRAMA ) ──► [ } ] ──►</span>`}┬─${usoElse ? `<span class="cw-inactive">────────────────────────────────────────────►</span>` : (usoIf ? `<span class="cw-active">────────────────────────────────────────────►</span>` : `<span class="cw-inactive">────────────────────────────────────────────►</span>`)}
                                                                                                                                                 └─${usoElse ? `<span class="cw-active">─► [ else ] ──► [ { ] ──► ( PROGRAMA ) ──► [ } ] ─►</span>` : `<span class="cw-inactive">─► [ else ] ──► [ { ] ──► ( PROGRAMA ) ──► [ } ] ─►</span>`}┘</pre>
                    </div>
                </details>
            `;
        }
    }
}

// MANIPULADORES DE PRE-CARGA DE CÓDIGO FUENTE
document.getElementById('btnEjemploBasico').addEventListener('click', () => {
    document.getElementById('codigoInput').value = "let x = 10;\nlet y = 5.5;\nif (x > y) {\n    let resultado = x + y;\n}";
    ejecutarCompilador();
});

document.getElementById('btnEjemploErrores').addEventListener('click', () => {
    document.getElementById('codigoInput').value = "let x = 10.5.5;\nif (x @ y) {\n    resultado = 20\n}";
    ejecutarCompilador();
});

document.getElementById('btnEjemploExpresion').addEventListener('click', () => {
    document.getElementById('codigoInput').value = "let total = 5 + 10 * 3 / valor;";
    ejecutarCompilador();
});

document.getElementById('btnLimpiar').addEventListener('click', () => {
    document.getElementById('codigoInput').value = "";
    inicializarCeldasMatriz();
    document.getElementById('totalLineas').innerText = "0";
    document.getElementById('totalErrores').innerText = "0";
    document.querySelector('#tablaTokens tbody').innerHTML = '';
    document.querySelector('#tablaSimbolos tbody').innerHTML = '';
    document.getElementById('consolaErrores').className = "console-neutral";
    document.getElementById('consolaErrores').innerText = "Ningún análisis ejecutado aún.";
    document.getElementById('arbolSintactico').innerHTML = "<span class='tree-placeholder'>El árbol de derivación aparecerá tras un análisis sintáctico exitoso.</span>";
    document.querySelector('#tablaTrazaPila tbody').innerHTML = "<tr><td colspan='4' class='tree-placeholder'>La traza analítica de autómatas se computará tras compilar.</td></tr>";
    document.getElementById('conwayContenedor').style.display = "none";
    document.getElementById('conwayPlaceholder').style.display = "block";
});

// ============================================================================
// 3. INTERFACES COMPARATIVAS INDUSTRIALES (Selector de la Documentación)
// ============================================================================
document.getElementById('selectorIdiomaDoc').addEventListener('change', function() {
    const seleccion = this.value;
    
    const descPipeline = document.getElementById('descPipeline');
    const titFaseA = document.getElementById('titFaseA');
    const descFaseA = document.getElementById('descFaseA');
    const listaFaseA = document.getElementById('listaFaseA');
    
    const titFaseB = document.getElementById('titFaseB');
    const descFaseB = document.getElementById('descFaseB');
    const listaFaseB = document.getElementById('listaFaseB');
    
    const titFaseC = document.getElementById('titFaseC');
    const descFaseC = document.getElementById('descFaseC');
    const listaFaseC = document.getElementById('listaFaseC');

    if (seleccion === 'minijs') {
        descPipeline.innerHTML = "Esta aplicación simula el ciclo de vida completo del front-end de un compilador formal para el subconjunto de lenguaje <b>MiniJS</b>. El procesamiento del código fuente se divide en tres fases críticas secuenciales:";
        
        titFaseA.innerText = "A. Fase de Análisis Léxico (Tokenización / Escáner)";
        descFaseA.innerHTML = "El código fuente ingresado en el editor se procesa carácter por carácter mediante autómatas finitos lógicos programados en el script. Esta fase se encarga de:";
        listaFaseA.innerHTML = `
            <li><b>Eliminar Espacios y Saltos de Línea:</b> Limpia el flujo de entrada ignorando espacios en blanco.</li>
            <li><b>Agrupación de Lexemas:</b> Clasifica cadenas bajo patrones gramaticales en estructuras atómicas (Tokens).</li>
            <li><b>Construcción de la Tabla de Símbolos:</b> Identifica identificadores únicos y registra su línea de aparición.</li>`;
            
        titFaseB.innerText = "B. Fase de Análisis Sintáctico (Parser Predictivo Híbrido)";
        descFaseB.innerHTML = "Una vez generada la cadena de tokens, la aplicación ejecuta dos verificaciones sintácticas en paralelo para validar las reglas de la Gramática Libre de Contexto factorizada:";
        listaFaseB.innerHTML = `
            <li><b>Parser Sintáctico Recursivo (Top-Down):</b> Utiliza funciones jerárquicas recursivas que simulan la derivación matemática.</li>
            <li><b>Simulador de Autómata de Pila LL(1):</b> Ejecuta un algoritmo determinista utilizando una estructura de datos de tipo Pila (LIFO) y una Tabla de Predicciones M[N, T].</li>`;
            
        titFaseC.innerText = "C. Fase de Renderizado y Mapeo Visual Diferencial";
        descFaseC.innerHTML = "Si el código carece de errores léxicos y sintácticos, la aplicación transforma los datos abstractos en componentes visuales interactivos mediante la interfaz:";
        listaFaseC.innerHTML = `
            <li><b>Iluminación Dinámica de la Matriz:</b> Tiñe de color verde las celdas exactas correspondientes a las producciones.</li>
            <li><b>Árbol de Derivación Sintáctica:</b> Recorre de forma recursiva el árbol de sintaxis abstracta (AST) para dibujar bloques CSS.</li>
            <li><b>Diagramas de Sintaxis de Conway:</b> Resalta visualmente las rutas de rieles exactas que recorrió el código fuente.</li>`;

    } else if (seleccion === 'java') {
        descPipeline.innerHTML = "En la infraestructura industrial de <b>Java</b>, el front-end de un procesador de lenguajes no suele programarse manualmente desde cero, sino mediante generadores robustos dirigidos por gramáticas:";
        
        titFaseA.innerText = "A. Lexer Orientado a Objetos (JavaCC / ANTLR Lexer)";
        descFaseA.innerHTML = "El flujo de caracteres es absorbido por una corriente de entrada (`CharStream`). Las expresiones regulares se compilan en métodos optimizados dentro de un archivo de Java:";
        listaFaseA.innerHTML = `
            <li><b>Clases Envolventes de Tokens:</b> Cada lexema se encapsula en una instancia de la clase <code>org.antlr.v4.runtime.Token</code> que almacena metadatos y canales.</li>
            <li><b>Manejo de Garbage Collector:</b> Los espacios en blanco son direccionados a canales ocultos (Hidden Channels) para liberar estrés del recolector de basura de la JVM.</li>
            <li><b>Symbol Table Concurrente:</b> Los identificadores se indexan utilizando implementaciones seguras para hilos como <code>ConcurrentHashMap</code>.</li>`;
            
        titFaseB.innerText = "B. Parsers Avanzados LL(*) y Generación de Listeners/Visitors";
        descFaseB.innerHTML = "Java utiliza parsers potentes basados en algoritmos con Lookahead adaptativo de profundidad de tokens de longitud variable:";
        listaFaseB.innerHTML = `
            <li><b>Clases Predictivas:</b> Se compilan árboles de predicción que toman decisiones contextuales dinámicas basándose en el historial de ejecución.</li>
            <li><b>Mecanismo de Desacoplamiento:</b> En lugar de modificar el núcleo del parser, Java hereda clases de tipo <code>BaseListener</code> o <code>BaseVisitor</code> para disparar acciones semánticas externas.</li>`;
            
        titFaseC.innerText = "C. Volcado a Bytecode y Herramientas Visuales (ANTLR-GUI)";
        descFaseC.innerHTML = "La salida sintáctica en Java comúnmente no dibuja HTML/CSS intermedio, sino que procesa estructuras abstractas nativas de ejecución:";
        listaFaseC.innerHTML = `
            <li><b>Árboles Estructurales de Memoria:</b> Mapea tokens a objetos de tipo <code>ParseTree</code> inspeccionables mediante visores Swing o JavaFX.</li>
            <li><b>Generación de Código Intermedio:</b> Valida tipos semánticos y prepara el camino para emitir código intermedio (Bytecode) compatible con el entorno JVM.</li>`;

    } else if (seleccion === 'cpp') {
        descPipeline.innerHTML = "En sistemas de alto rendimiento y bajo nivel con <b>C++</b>, la velocidad de compilación y la optimización del uso de memoria en el Heap son de máxima prioridad crítica:";
        
        titFaseA.innerText = "A. Escáner de Alto Rendimiento (Flex / Lex)";
        descFaseA.innerHTML = "Flex traduce las expresiones regulares en matrices estáticas binarias de salto directo hiperveloces escritas en C puro:";
        listaFaseA.innerHTML = `
            <li><b>Punteros Crudos de Memoria:</b> Manipula arreglos continuos de caracteres utilizando punteros rápidos evitando copias innecesarias en memoria RAM.</li>
            <li><b>Integración Directa:</b> El analizador léxico expone una función global llamada <code>yylex()</code> que se comunica mediante macros de preprocesador directamente con el parser.</li>
            <li><b>Tablas de Símbolos Eficientes:</b> Los tokens únicos son organizados mediante <code>std::unordered_map</code> usando hashes de cadenas para búsquedas en tiempo constante $O(1)$.</li>`;
            
        titFaseB.innerText = "B. Parser LALR(1) / Descenso Recursivo de Producción (Bison / Yacc)";
        descFaseB.innerHTML = "Los compiladores industriales de C++ (como GCC o Clang) utilizan algoritmos de Desplazamiento-Reducción o parsers de diseño manual altamente optimizados:";
        listaFaseB.innerHTML = `
            <li><b>Tablas Compactas de Estado:</b> Automatiza las transiciones de estados mediante autómatas de empuje miniaturizados con tablas indexadas compactas.</li>
            <li><b>Manejo Estricto de Errores:</b> Implementa macros de recuperación en caliente (Panic Mode) para saltarse fragmentos dañados sin abortar la ejecución entera.</li>`;
            
        titFaseC.innerText = "C. Construcción del AST mediante Punteros Inteligentes";
        descFaseC.innerHTML = "Una vez aprobada la validación gramatical, el compilador distribuye la jerarquía en estructuras abstractas sólidas:";
        listaFaseC.innerHTML = `
            <li><b>Gestión Segura de Memoria:</b> Construye los nodos jerárquicos del Árbol de Sintaxis Abstracta (AST) encapsulando los punteros en objetos <code>std::unique_ptr</code> o <code>std::shared_ptr</code>.</li>
            <li><b>Fase de Optimización de Grafos:</b> Convierte el árbol sintáctico estructurado en un Grafo Acíclico Dirigido (DAG) listo para pasar al motor de optimización de registros LLVM.</li>`;
    }
});

// Inicialización estructural al cargar el script
inicializarCeldasMatriz();