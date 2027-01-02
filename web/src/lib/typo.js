// French typography at display time: an ordinary space inside « » or before : ; ! ? becomes a no-break space,
// so that no quotation mark or punctuation sign is left alone at the start (or end) of a line. The stored text is unchanged.
export const noBreak = (text) => (text || '')
  .replace(/« /g, '«\u00a0')
  .replace(/ »/g, '\u00a0»')
  .replace(/ (?=[:;!?]+(?:[\s»)\]]|$))/g, '\u00a0');
