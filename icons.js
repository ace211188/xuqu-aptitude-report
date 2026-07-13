/* ============================================================
 * icons.js — 手工 SVG 插畫組（取代 emoji，貼近 Canva 版型）
 * 全部用品牌色，可自由縮放、微調。
 * ============================================================ */
const ICONS = {
  /* 金色皇冠 */
  crown: `<svg viewBox="0 0 64 48" class="i-crown"><defs>
      <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#F3D27A"/><stop offset="1" stop-color="#C99A3E"/></linearGradient></defs>
    <path d="M8 40 L6 14 L20 26 L32 8 L44 26 L58 14 L56 40 Z" fill="url(#gold)" stroke="#B4832F" stroke-width="1.5" stroke-linejoin="round"/>
    <circle cx="6" cy="12" r="3.4" fill="#F3D27A" stroke="#B4832F" stroke-width="1"/>
    <circle cx="58" cy="12" r="3.4" fill="#F3D27A" stroke="#B4832F" stroke-width="1"/>
    <circle cx="32" cy="6" r="3.8" fill="#F3D27A" stroke="#B4832F" stroke-width="1"/>
    <rect x="8" y="39" width="48" height="5" rx="2" fill="#C99A3E" stroke="#B4832F" stroke-width="1"/>
    <circle cx="20" cy="33" r="2.2" fill="#E9C43D"/><circle cx="32" cy="30" r="2.4" fill="#E15B4C"/><circle cx="44" cy="33" r="2.2" fill="#E9C43D"/>
  </svg>`,

  /* 桂冠（左右兩束葉，包住徽章） */
  laurel: (side) => {
    const leaves = [];
    const dir = side === "left" ? 1 : -1;
    for (let i = 0; i < 7; i++) {
      const t = i / 6, ang = -70 + t * 120;
      const cx = 30 - dir * (18 + Math.sin(t * Math.PI) * 4);
      const cy = 60 - t * 46;
      leaves.push(`<ellipse cx="${cx}" cy="${cy}" rx="7" ry="3.4"
        transform="rotate(${dir * (ang + 90)} ${cx} ${cy})" fill="#C9A96A" opacity="${0.55 + t * 0.4}"/>`);
    }
    return `<svg viewBox="0 0 60 70" class="i-laurel ${side}">
      <path d="M30 62 Q${30 - dir * 26} 40 30 12" fill="none" stroke="#C9A96A" stroke-width="2"/>
      ${leaves.join("")}</svg>`;
  },

  /* 星星（實心金） */
  star: (s = 16) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" class="i-star">
    <path d="M12 2 L15 9 L22 9.5 L16.5 14 L18.5 21 L12 17 L5.5 21 L7.5 14 L2 9.5 L9 9 Z" fill="#E5B93C" stroke="#C99A3E" stroke-width=".8" stroke-linejoin="round"/></svg>`,

  /* 閃芒（四角星，放推薦樂器旁） */
  sparkle: (s = 22, c = "#E9C43D") => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" class="i-spk">
    <path d="M12 1 C12.6 7 14 9.4 23 12 C14 14.6 12.6 17 12 23 C11.4 17 10 14.6 1 12 C10 9.4 11.4 7 12 1Z" fill="${c}"/></svg>`,

  /* 水彩葉束（優勢/建議卡角落點綴） */
  sprig: `<svg viewBox="0 0 70 70" class="i-sprig">
    <path d="M14 60 Q34 44 56 14" fill="none" stroke="#9FBF86" stroke-width="2.4" stroke-linecap="round"/>
    ${[0,1,2,3,4].map(i=>{const t=i/4;const x=14+t*42;const y=60-t*46;
      return `<ellipse cx="${x-6}" cy="${y-2}" rx="9" ry="4.6" transform="rotate(${-40+t*10} ${x-6} ${y-2})" fill="#B7D3A0" opacity=".9"/>
              <ellipse cx="${x+6}" cy="${y+3}" rx="8" ry="4.2" transform="rotate(${140-t*10} ${x+6} ${y+3})" fill="#9FBF86" opacity=".85"/>`;}).join("")}
  </svg>`,

  /* 燈泡（老師建議） */
  bulb: `<svg viewBox="0 0 48 48" class="i-bulb">
    <path d="M24 5 C15 5 9 11 9 19 c0 5 3 9 6 12 1.5 1.4 2 2.6 2.2 4.4 h13.6 C31 38 31.5 36.8 33 35.4 36 32 39 28 39 19 39 11 33 5 24 5Z" fill="#FBE08A" stroke="#E0A93B" stroke-width="1.6"/>
    <path d="M18 40 h12 M19.5 44 h9" stroke="#B98a2f" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M24 14 c-3 0-5 2-5 5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>
    <g stroke="#E5B93C" stroke-width="2" stroke-linecap="round"><path d="M24 1 v-0"/><path d="M42 10 l3-2"/><path d="M6 10 l-3-2"/><path d="M43 24 h3"/><path d="M2 24 h3"/></g>
  </svg>`,

  /* 五線譜飄帶（標題左側） */
  staff: `<svg viewBox="0 0 150 60" class="i-staff">
    <g stroke="#C9A96A" stroke-width="1" opacity=".55" fill="none">
      <path d="M4 14 Q75 4 146 14"/><path d="M4 24 Q75 14 146 24"/><path d="M4 34 Q75 24 146 34"/><path d="M4 44 Q75 34 146 44"/><path d="M4 54 Q75 44 146 54"/></g>
    <g fill="#B07A46"><circle cx="40" cy="30" r="4"/><rect x="43" y="12" width="1.6" height="18"/>
      <circle cx="70" cy="24" r="4"/><rect x="73" y="8" width="1.6" height="18"/>
      <circle cx="100" cy="34" r="4"/><rect x="103" y="16" width="1.6" height="18"/>
      <path d="M43 12 Q52 8 73 8" stroke="#B07A46" stroke-width="2.4" fill="none"/></g>
  </svg>`,

  /* 頁尾音符＋緞帶 */
  ribbon: `<svg viewBox="0 0 40 24" width="34" height="20"><path d="M6 20 V6 l16-3 v14" fill="none" stroke="#C9A96A" stroke-width="2"/>
    <circle cx="6" cy="20" r="3.4" fill="#E5893C"/><circle cx="22" cy="17" r="3.4" fill="#E5893C"/></svg>`,

  /* 小幼苗（建議慢慢培養） */
  sprout: `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 21 V11" stroke="#6AA55A" stroke-width="2" stroke-linecap="round"/>
    <path d="M12 13 C12 9 8 8 5 9 5 13 8 14 12 13Z" fill="#9FBF86"/>
    <path d="M12 11 C12 7 16 6 19 7 19 11 16 12 12 11Z" fill="#B7D3A0"/></svg>`,

  /* ---- 樂器線稿 icon ---- */
  piano: (c) => `<svg viewBox="0 0 32 32"><rect x="3" y="9" width="26" height="15" rx="2.5" fill="#fff" stroke="${c}" stroke-width="1.8"/>
    <g fill="${c}"><rect x="8" y="9" width="2.4" height="9" rx="1"/><rect x="14" y="9" width="2.4" height="9" rx="1"/><rect x="20" y="9" width="2.4" height="9" rx="1"/></g>
    <line x1="3" y1="19" x2="29" y2="19" stroke="${c}" stroke-width="1.2"/></svg>`,
  violin: (c) => `<svg viewBox="0 0 32 32"><path d="M20 5 l4 4 -3 3" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>
    <line x1="21" y1="9" x2="13" y2="17" stroke="${c}" stroke-width="1.8"/>
    <path d="M13 15 c-4-1-7 2-7 6 0 3 2 5 5 5 4 0 6-3 5-7" fill="none" stroke="${c}" stroke-width="1.8"/>
    <path d="M9 19 c-2 1-2 5 1 6" fill="none" stroke="${c}" stroke-width="1.4"/></svg>`,
  flute: (c) => `<svg viewBox="0 0 32 32"><rect x="4" y="14" width="24" height="4" rx="2" transform="rotate(-18 16 16)" fill="none" stroke="${c}" stroke-width="1.8"/>
    <g fill="${c}"><circle cx="12" cy="17.5" r="1.3"/><circle cx="16" cy="16.2" r="1.3"/><circle cx="20" cy="15" r="1.3"/></g></svg>`,
  drums: (c) => `<svg viewBox="0 0 32 32"><ellipse cx="16" cy="12" rx="11" ry="4" fill="#fff" stroke="${c}" stroke-width="1.8"/>
    <path d="M5 12 v7 c0 2.2 5 4 11 4 s11-1.8 11-4 v-7" fill="none" stroke="${c}" stroke-width="1.8"/>
    <g stroke="${c}" stroke-width="1.5"><path d="M8 12 l4 6"/><path d="M24 12 l-4 6"/></g>
    <line x1="9" y1="6" x2="18" y2="11" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>
    <line x1="23" y1="6" x2="17" y2="11" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/></svg>`,
};
window.ICONS = ICONS;
