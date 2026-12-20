/** A chart and two controls, drawn with the same print marks as the cover series. */
export function BriefArt() {
  return <svg className="plate" viewBox="0 0 440 300" aria-hidden="true" fill="none">
    <defs>
      <pattern id="grid" width="8" height="8" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="3" r="1" fill="currentColor"/>
      </pattern>
      <pattern id="shadow" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
        <path d="M0 0V5" stroke="currentColor" strokeWidth="2"/>
      </pattern>
    </defs>
    <circle cx="272" cy="137" r="115" fill="var(--red)"/>
    <path d="M30 57h373v185H30z" fill="url(#grid)" opacity=".5"/>
    <g stroke="currentColor">
      <path d="M28 35h15m-7 -7v14m355 0h15m-7 -7v14M31 258h15m-7 -7v14m353 -8h15m-7 -7v14"/>
      <path d="M69 24v251M350 23v251M23 217H410" strokeDasharray="3 5"/>
      <g transform="rotate(-7 186 142)" strokeWidth="2.6">
        <path d="M90 57h230v191H90z" fill="url(#shadow)"/>
        <path d="M79 46h230v191H79z" fill="var(--paper)"/>
        <path d="M79 46h230v27H79z" fill="currentColor"/>
        {[93,105,117].map(x=><circle key={x} cx={x} cy="59" r="3" fill="var(--paper)" stroke="none"/>)}
        <path d="M100 94v119h184M100 122h183M100 163h183M144 94v119M192 94v119M240 94v119" strokeWidth="1" opacity=".35"/>
        <path d="M102 184L280 116M102 201L280 89" strokeWidth="5"/>
        <path d="M102 201L280 89" strokeWidth="6" stroke="var(--red)"/>
        <circle cx="171" cy="157" r="8" fill="var(--paper)" strokeWidth="4"/>
      </g>
      <g strokeWidth="3">
        <path d="M217 174h160v84H217z" fill="url(#shadow)"/>
        <path d="M208 165h160v84H208z" fill="var(--paper)"/>
        <path d="M226 191h124m-124 31h124" strokeWidth="4"/>
        <circle cx="307" cy="191" r="11" fill="var(--red)"/>
        <circle cx="258" cy="222" r="11" fill="currentColor"/>
      </g>
    </g>
  </svg>;
}
