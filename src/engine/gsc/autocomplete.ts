import { tokenizeGsc } from './lexer';
import { parseGsc } from './parser';

export interface AutocompleteSuggestion {
  label: string;
  insertText: string;
  category: string;
  description: string;
}

const BASE_SUGGESTIONS: AutocompleteSuggestion[] = [
  { label: 'self', insertText: 'self ', category: 'Keyword', description: 'Entidad/jugador actual' },
  { label: 'level', insertText: 'level ', category: 'Keyword', description: 'Objeto global de la partida' },
  { label: 'thread', insertText: 'thread ', category: 'Keyword', description: 'Ejecuta una función en paralelo' },
  { label: 'wait', insertText: 'wait 0.05;', category: 'Keyword', description: 'Pausa de 1 server frame (20Hz)' },
  { label: 'waittill', insertText: 'waittill("spawned_player");', category: 'Snippet', description: 'Espera un evento de entidad' },
  { label: 'endon', insertText: 'endon("disconnect");', category: 'Snippet', description: 'Detiene el hilo al ocurrir el evento' },
  { label: 'notify', insertText: 'notify("");', category: 'Snippet', description: 'Emite un evento' },
  { label: 'for', insertText: 'for(i = 0; i < ; i++)\n{\n    \n}', category: 'Snippet', description: 'Bucle for estándar' },
  { label: 'foreach', insertText: 'foreach(player in level.players)\n{\n    \n}', category: 'Snippet', description: 'Itera sobre jugadores' },
  { label: 'iPrintLn', insertText: 'iPrintLn("");', category: 'HUD', description: 'Mensaje en feed inferior' },
  { label: 'iPrintLnBold', insertText: 'iPrintLnBold("");', category: 'HUD', description: 'Mensaje grande centrado' },
  { label: 'createFontString', insertText: 'createFontString("objective", 1.4);', category: 'HUD Util', description: 'Texto HUD (req. _hud_util)' },
  { label: 'setPoint', insertText: 'setPoint("CENTER", "CENTER", 0, 0);', category: 'HUD Util', description: 'Posiciona elemento HUD' },
  { label: 'setText', insertText: 'setText("");', category: 'HUD', description: 'Asigna texto a HUD' },
  { label: 'setShader', insertText: 'setShader("white", 100, 20);', category: 'HUD', description: 'Dibuja rectángulo/shader' },
  { label: 'newClientHudElem', insertText: 'newClientHudElem(self);', category: 'HUD', description: 'Crea HUD privado para un jugador' },
  { label: 'adsButtonPressed', insertText: 'adsButtonPressed()', category: 'Botón', description: 'Apuntar (LT / Clic Der)' },
  { label: 'meleeButtonPressed', insertText: 'meleeButtonPressed()', category: 'Botón', description: 'Cuchillo (RS / V)' },
  { label: 'useButtonPressed', insertText: 'useButtonPressed()', category: 'Botón', description: 'Usar / Recargar (X / F)' },
  { label: 'attackButtonPressed', insertText: 'attackButtonPressed()', category: 'Botón', description: 'Disparar (RT / Clic Izq)' },
  { label: 'actionSlotOneButtonPressed', insertText: 'actionSlotOneButtonPressed()', category: 'Botón', description: 'Cruceta Arriba' },
  { label: 'actionSlotTwoButtonPressed', insertText: 'actionSlotTwoButtonPressed()', category: 'Botón', description: 'Cruceta Abajo' },
  { label: 'isHost', insertText: 'isHost()', category: 'Jugador', description: 'Verdadero si es anfitrión' },
  { label: 'isAlive', insertText: 'isAlive()', category: 'Jugador', description: 'Verifica si sigue vivo' },
  { label: 'isDefined', insertText: 'isDefined()', category: 'Motor', description: 'Verifica variable definida' },
  { label: 'enableInvulnerability', insertText: 'enableInvulnerability();', category: 'Jugador', description: 'Activa God Mode' },
  { label: 'disableInvulnerability', insertText: 'disableInvulnerability();', category: 'Jugador', description: 'Desactiva God Mode' },
  { label: 'giveWeapon', insertText: 'giveWeapon("");', category: 'Armas', description: 'Entrega un arma (ej. dsr50_mp)' },
  { label: 'switchToWeapon', insertText: 'switchToWeapon("");', category: 'Armas', description: 'Cambia al arma indicada' },
  { label: 'giveMaxAmmo', insertText: 'giveMaxAmmo();', category: 'Armas', description: 'Llena la munición del arma' },
  { label: 'setMoveSpeedScale', insertText: 'setMoveSpeedScale(1.5);', category: 'Jugador', description: 'Escala velocidad de movimiento' },
  { label: 'setDvar', insertText: 'setDvar("", "");', category: 'Sistema', description: 'Modifica un DVAR de la partida' },
  { label: '#include _utility', insertText: '#include maps\\mp\\_utility;', category: 'Include', description: 'Utilidades principales MP/ZM' },
  { label: '#include common_utility', insertText: '#include common_scripts\\utility;', category: 'Include', description: 'Flags y array_thread' },
  { label: '#include _hud_util', insertText: '#include maps\\mp\\gametypes\\_hud_util;', category: 'Include', description: 'createFontString y setPoint' },
  { label: '#include _zm_utility', insertText: '#include maps\\mp\\zombies\\_zm_utility;', category: 'Include', description: 'Utilidades de Zombies T6' },
];

export function getAutocompleteSuggestions(
  currentCode: string,
  cursorOffset: number,
  otherCodes: string[] = []
): { prefix: string; suggestions: AutocompleteSuggestion[] } {
  const safeCursor = Math.max(0, Math.min(cursorOffset, currentCode.length));
  let start = safeCursor - 1;
  while (start >= 0) {
    const ch = currentCode[start];
    if (/[A-Za-z0-9_#]/.test(ch)) start--;
    else break;
  }
  const prefix = currentCode.slice(start + 1, safeCursor);

  const userFns = new Set<string>();
  const fastFnRegex = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*\([^)]*\)\s*(?:\r?\n\s*)?\{/gm;
  for (const src of [currentCode, ...otherCodes]) {
    if (src.length > 60_000) {
      let match: RegExpExecArray | null;
      fastFnRegex.lastIndex = 0;
      while ((match = fastFnRegex.exec(src)) !== null) {
        const name = match[1];
        if (name && name !== 'if' && name !== 'for' && name !== 'while' && name !== 'switch' && name !== 'foreach') {
          userFns.add(name);
          if (userFns.size > 400) break;
        }
      }
    } else {
      const parsed = parseGsc(tokenizeGsc(src).tokens);
      for (const fn of parsed.functions) {
        userFns.add(fn.name);
      }
    }
  }

  const userSuggestions: AutocompleteSuggestion[] = [...userFns].sort().map((name) => ({
    label: `${name}()`,
    insertText: `${name}()`,
    category: 'Proyecto',
    description: 'Función definida en tu proyecto',
  }));

  const all = [...userSuggestions, ...BASE_SUGGESTIONS];
  if (!prefix) {
    return { prefix: '', suggestions: all.slice(0, 14) };
  }

  const lower = prefix.toLowerCase();
  const filtered = all
    .filter((s) => s.label.toLowerCase().startsWith(lower) || s.insertText.toLowerCase().includes(lower))
    .sort((a, b) => Number(b.label.toLowerCase().startsWith(lower)) - Number(a.label.toLowerCase().startsWith(lower)))
    .slice(0, 14);

  return { prefix, suggestions: filtered };
}
