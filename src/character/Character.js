// =============================================================================
// Character.js  —  thin compatibility shim.
// =============================================================================
// The character system now has TWO selectable bodies (mannequin + human) managed
// by CharacterManager. The original single-body `Character` export lives on as a
// re-export of the mannequin (the default body and precision guarantee) so that
// any code still importing `{ Character }` keeps working unchanged while main.js
// migrates to CharacterManager.
//
//   import { Character } from './character/Character.js';   // -> mannequin
//   import { CharacterManager } from './character/CharacterManager.js';  // both
// =============================================================================

export { CharacterMannequin as Character } from './CharacterMannequin.js';
export { CharacterMannequin } from './CharacterMannequin.js';
export { CharacterHuman } from './CharacterHuman.js';
export { CharacterManager } from './CharacterManager.js';
