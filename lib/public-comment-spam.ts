export type CommentSpamReason = 'enlaces' | 'repeticion' | 'duplicado' | 'limite' | 'ataque';

export const COMMENT_SPAM_MESSAGES: Record<CommentSpamReason, string> = {
  enlaces: 'El texto tiene demasiados enlaces. Deja solo los que sean necesarios.',
  repeticion: 'El texto repite lo mismo muchas veces. Cuéntanos con tus propias palabras.',
  duplicado: 'Ya enviaste ese texto recientemente. Si corresponde a otro negocio, añade los detalles de tu experiencia.',
  ataque: 'Describe lo ocurrido sin atacar directamente a la persona.',
  limite: 'Llegaste al límite de publicaciones por hoy. Vuelve a intentarlo más tarde.',
};

function normalize(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/[\u200B-\u200D\uFEFF]/gu, '');
}

function words(text: string) {
  return normalize(text).match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
}

export function commentSpamReason(text: string, recent: readonly (string | null)[] = []): CommentSpamReason | null {
  const cleaned = normalize(text);
  if ((cleaned.match(/(?:https?:\/\/|www\.)[^\s<>]+/giu)?.length ?? 0) >= 4) return 'enlaces';
  if (/^(.)(?:\s*\1){9,}$/su.test(cleaned.trim())) return 'repeticion';
  const tokens = words(text);
  if (tokens.length >= 6 && new Set(tokens).size === 1) return 'repeticion';
  // Don't reject common short replies, questions, rating-only reviews or general criticism.
  const key = tokens.join(' ');
  if (/^(?:eres (?:un[ao]? )?(?:idiota|imb[eé]cil|est[uú]pido|est[uú]pida)|you (?:are )?(?:an? )?(?:idiot|moron))$/u.test(key)) return 'ataque';
  if (key.length >= 20 && recent.some(entry => entry !== null && words(entry).join(' ') === key)) return 'duplicado';
  return null;
}

export function commentSpamMessage(code?: string) {
  if (!code?.startsWith('spam-')) return undefined;
  const reason = code.slice(5) as CommentSpamReason;
  return Object.prototype.hasOwnProperty.call(COMMENT_SPAM_MESSAGES, reason)
    ? COMMENT_SPAM_MESSAGES[reason]
    : undefined;
}
