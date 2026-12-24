/* Loads the game's rules without a browser */
for (const f of ['util', 'roster', 'sim', 'powers', 'ai']) require('../js/' + f);
module.exports = globalThis.BP;
