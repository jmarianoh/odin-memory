const { engines } = require('./package.json');
const result = process.versions;

function writeOut(message, isError = false) {
    process[isError ? 'stderr' : 'stdout'].write(`${message}\n`);
}

function printStyled(colorCode, message, isError = false) {
    const styledMessage = `\x1b[47m\x1b[${colorCode}m${message}\x1b[0m`;
    if (isError) {
        writeErr(styledMessage, true);
        return;
    }
    writeOut(styledMessage);
}

function parseEngineRequirement(engineStr) {
    const match = engineStr.match(/^(>=|<=|>|<|~|\^|=)?(\d+)/);
    if (!match) return { operator: '=', major: NaN };
    return {
        operator: match[1] || '=',
        major: parseInt(match[2], 10),
    };
}

function isVersionValid(currentVersion, engineStr) {
    const currentMajor = parseInt(currentVersion.split('.')[0], 10);
    const { operator, major: requiredMajor } = parseEngineRequirement(engineStr);

    switch (operator) {
        case '>=':
            return currentMajor >= requiredMajor;
        case '>':
            return currentMajor > requiredMajor;
        case '<=':
            return currentMajor <= requiredMajor;
        case '<':
            return currentMajor < requiredMajor;
        default:
            return currentMajor === requiredMajor;
    }
}

if (result && result.node) {
    if (isVersionValid(result.node, engines.node)) {
        printStyled('32', `-------******* OK para continuar con la versión de node: ${result.node} *******-------`);
    } else {
        const { major } = parseEngineRequirement(engines.node);
        printStyled(
            '31',
            `-------******* Instalacion de paquetes (npm install) o levantamiento de proyecto (npm start) falla debido a la versión de Node, Por favor utilizar la versión de Node ${engines.node} *******-------`,
            true,
        );
        printStyled('33', `-------******* Tu version actual de Node es: ${result.node} *******-------`, true);
        printStyled('33', `-------******* Utiliza nvm install ${major} && nvm use ${major}  *******-------`, true);
        process.exit(1);
    }
} else {
    printStyled('31', '-------******* Ocurrio un error al intentar revisar la versión de Node *******-------', true);
    process.exit(1);
}