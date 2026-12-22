// Backward-compatible facade for CommonJS tests and legacy imports.
// Runtime code is modularized under shooter/config.js, shooter/simulation.js,
// shooter/renderer.js, and shooter/main.js.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = require('./shooter/main.js');
}
