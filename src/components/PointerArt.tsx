/** An approval slip and the cursor about to commit the change. */
export function PointerArt() {
  return <svg viewBox="0 0 440 300" className="plate" fill="none" aria-hidden="true">
    <defs>
      <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
        <path d="M0 0V5" stroke="currentColor" strokeWidth="2.2"/>
      </pattern>
      <pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r=".9" fill="currentColor"/>
      </pattern>
    </defs>
    <path fill="url(#dots)" opacity=".45" d="M22 62h390v184H22z"/>
    <circle cx="262" cy="131" r="117" fill="var(--red)"/>
    <g stroke="currentColor" strokeWidth="1.2">
      <path d="M26 39h14m-7 -7v14m369 200h14m-7 -7v14M393 35h14m-7 -7v14M32 263h14m-7 -7v14"/>
      <path d="M23 212h390M103 24v253M45 80h360M333 20v260" strokeDasharray="3 6"/>
    </g>
    <g transform="rotate(-8 175 157)" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round">
      <path d="M87 56h207v200H87z" fill="url(#hatch)"/>
      <path d="M75 45h207v200H75z" fill="var(--paper)"/>
      <path d="M75 45h207v29H75z" fill="currentColor"/>
      {[90,102,114].map(x=><circle key={x} cx={x} cy="59" r="3" fill="var(--paper)" stroke="none"/>)}
      <path d="M94 98h95" strokeWidth="10"/>
      <path d="M95 120h164m-164 11h135m-135 11h153m-153 11h91" strokeWidth="3"/>
      <path d="M95 174h31v31H95z"/>
      <path d="m99 186 9 10 23 -26" stroke="var(--red)" strokeWidth="5"/>
      <path d="M155 174h105v31H155z" fill="var(--red)" stroke="var(--red)"/>
      <path d="M182 190h52m-10 -9 10 9 -10 9" stroke="var(--paper)" strokeWidth="3.5"/>
      <path d="M95 226h164" strokeDasharray="3 4" strokeWidth="1.5"/>
    </g>
    <g stroke="currentColor" strokeLinejoin="round">
      <path d="M241 180 374 198 328 218 368 260 341 285 302 241 278 283Z" fill="url(#hatch)" strokeWidth="3"/>
      <path d="M235 172 368 190 322 210 362 252 335 277 296 233 272 275Z" fill="var(--paper)" strokeWidth="4"/>
      <path d="M249 184 331 194 306 205 348 251 336 263 293 217 275 249Z" fill="currentColor"/>
      <path d="m207 157 -15 -12m40 2 -2 -23m31 26 18 -17m-71 62 -17 12" strokeWidth="4"/>
    </g>
  </svg>;
}
