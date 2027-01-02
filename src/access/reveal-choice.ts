// At extreme zoom, a few command decks need vertical reflow instead of
// clipping. Follow the selected action inside that deck only; never move the
// outer game viewport or the host page, or change the scanner's choice order.
export function revealConstrainedChoice(el:HTMLElement):void {
  const deck=el.closest<HTMLElement>('#layout[data-reader="false"]:is([data-screen="settings"],[data-screen="game-pause"]) > #panel');
  if(!deck||!['auto','scroll'].includes(getComputedStyle(deck).overflowY)||deck.scrollHeight<=deck.clientHeight+1)return;
  const a=el.getBoundingClientRect(),d=deck.getBoundingClientRect(),top=d.top+deck.clientTop,bottom=top+deck.clientHeight;
  if(a.top<top||a.height>deck.clientHeight)deck.scrollTop+=a.top-top;
  else if(a.bottom>bottom)deck.scrollTop+=a.bottom-bottom;
}
