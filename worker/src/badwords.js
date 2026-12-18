// Nickname filter: common swear words, slurs and adverts in Chinese, Japanese and English.
// It only has to stop the obvious cases; the owner can still delete a row (see README, "Deleting a name").

// Found anywhere in the name, after it is flattened: lower case, katakana as hiragana,
// common letter swaps undone (0→o, 1→i, 3→e, 4→a, 5→s, 7→t, @→a, $→s), spaces and symbols removed.
const PARTS = [
  // English
  'fuck', 'shit', 'cunt', 'bitch', 'nigger', 'nigga', 'faggot', 'whore', 'slut', 'porn', 'penis', 'vagina',
  'asshole', 'bastard', 'pussy', 'retard', 'hitler', 'nazi', 'motherf',
  // Cantonese / Chinese
  '屌', '撚', '閪', '𨳒', '𨶙', '𨳊', '戇鳩', '仆街', '冚家', '冚家鏟', '含家鏟', '幹你', '干你', '操你', '肏', '他媽', '他妈', '王八蛋',
  '婊子', '雞巴', '鸡巴', '屄', '傻逼', '傻屄', '支那', '黑鬼',
  // Japanese (hiragana covers katakana too)
  'ちんこ', 'ちんぽ', 'まんこ', 'せっくす', '死ね', '殺す', 'きちがい', '気違い', 'がいじ',
];
// Only as a whole word: short English words that are also inside ordinary names (Cassie, Dickson, grape).
const WORDS = ['ass', 'fag', 'rape', 'dick', 'cock', 'tit', 'tits', 'sex', 'kys', 'wtf', 'stfu', 'sb', 'diu', 'on9'];
// No adverts or links in names
const LINK = /https?:|www\.|\.(com|net|org|io|jp|hk|tw|cn|xyz)\b/i;
const SWAP = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };

export function badName(name) {
  const low = name.normalize('NFKC').toLowerCase();
  if (LINK.test(low)) return true;
  const flat = low.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[013457@$]/g, c => SWAP[c]).replace(/[\s\p{P}\p{S}_]/gu, '');
  if (PARTS.some(w => flat.includes(w))) return true;
  return low.split(/[^\p{L}\p{N}]+/u).some(w => WORDS.includes(w));
}
