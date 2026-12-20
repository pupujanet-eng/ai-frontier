/** Two-colour technical plate. Only used on issues whose subject is robotics. */
export function CoverArt() {
  return <svg className="plate" viewBox="0 0 440 300" fill="none" aria-hidden="true">
    <defs>
      <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
        <path d="M0 0V4" stroke="currentColor" strokeWidth="1.7"/>
      </pattern>
      <pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r=".85" fill="currentColor"/>
      </pattern>
      <linearGradient id="shade">
        <stop stopColor="#eee9d9"/><stop offset=".45" stopColor="#fffdf6"/><stop offset="1" stopColor="#b7c1ae"/>
      </linearGradient>
    </defs>
    <path fill="url(#dots)" opacity=".35" d="M24 44h390v196H24z"/>
    <circle cx="237" cy="134" r="113" fill="var(--red)"/>
    <g stroke="currentColor" strokeWidth=".7" opacity=".46">
      {Array.from({length: 10}, (_, i) => <path key={i} d={`M${22+i*29} ${226-i*5}l133 55M${21+i*16} ${226+i*7}l255 -47`}/>)}
      <path d="M20 176H421M96 35V277M322 20V274" strokeDasharray="3 5"/>
      <path d="M24 40h12m-6 -6v12m370 140h12m-6 -6v12M391 47h12m-6 -6v12"/>
    </g>
    <path fill="url(#hatch)" d="m247 233 108 -9 74 18 -111 17zM70 242l53 -6 77 17 -80 4z"/>
    <g stroke="currentColor" strokeWidth="2" strokeLinejoin="round" fill="var(--paper)">
      <path d="M249 221v11a61 18 0 0 0 122 0v-11" fill="currentColor"/>
      <ellipse cx="310" cy="221" rx="61" ry="18"/>
      <path d="m262 219 8 -35h80l8 35c-4 19 -92 19 -96 0z" fill="url(#shade)"/>
      <ellipse cx="310" cy="184" rx="40" ry="12" fill="currentColor"/>
      <path d="M273 186v-32q0 -32 33 -37l24 4q18 6 18 34v29q-35 16 -75 2z" fill="url(#shade)"/>
      <path d="M289 173 196 65l27 -35 108 104q19 27 -10 43z" fill="url(#shade)"/>
      <path d="m210 74 90 101 20 1 -96 -108" fill="url(#hatch)"/>
      <path d="M323 141 220 39l-11 14 105 109" strokeWidth="1"/>
      <circle cx="324" cy="151" r="31" fill="url(#shade)"/>
      <circle cx="324" cy="151" r="23" fill="currentColor"/>
      <circle cx="324" cy="151" r="16"/>
      <circle cx="324" cy="151" r="8" fill="url(#hatch)"/>
      <path d="M118 111 Q133 58 181 45 C218 -5 265 45 295 92" strokeWidth="5" fill="none"/>
      <path d="M105 94 190 25q22 -17 46 7l-1 41 -114 55z" fill="url(#shade)"/>
      <path d="m115 107 92 -60 17 22 -103 59z" fill="url(#hatch)"/>
      <path d="m132 85 42 -31m-37 36 40 -29" strokeWidth="1"/>
      <circle cx="219" cy="50" r="32"/>
      <circle cx="219" cy="50" r="25" fill="url(#hatch)"/>
      <circle cx="219" cy="50" r="18" fill="currentColor"/>
      <circle cx="219" cy="50" r="8"/>
      <path d="M79 140v-27q1 -32 32 -29l14 4v51z" fill="url(#shade)"/>
      <circle cx="113" cy="113" r="25"/>
      <circle cx="113" cy="113" r="18" fill="currentColor"/>
      <circle cx="113" cy="113" r="10" fill="url(#shade)"/>
      <path d="M75 137q24 9 48 0v11q-24 10 -48 0z" fill="currentColor"/>
      <path d="M81 150v12h34v-12" fill="url(#hatch)"/>
      <path d="M69 157h57v12H69z"/>
      <path d="M70 169 57 185v25h8v-21l21 -20zM111 169l20 20v21h8v-25l-13 -16z" fill="currentColor"/>
      <path d="m75 218 22 -9 24 9 -24 10z" fill="#f8b28a"/>
      <path d="m75 218 22 10v25l-22 -10z" fill="var(--red)"/>
      <path d="m97 228 24 -10v25l-24 10z" fill="url(#hatch)"/>
    </g>
    <path stroke="currentColor" d="M61 216v22M135 216v22M71 184h56" strokeDasharray="2 3"/>
  </svg>;
}
