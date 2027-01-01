/* Short training sessions are not chapter navigation.
   No generated fragments, scroll anchors or synthetic minimum heights. */
window.russianTrainerNavigation = {
  finish(index, source, section, heading) {
    if (/^#s\d+$/.test(location.hash)) {
      try { history.replaceState(history.state, '', location.pathname + location.search); } catch {}
    }
    if (source === 'initial' || !heading) return;
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
    if (index === 0 && new URLSearchParams(location.search).get('embed') !== '1') {
      window.scrollTo({top:0,behavior:'instant'});
      return;
    }
    const bounds = heading.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > innerHeight) {
      heading.scrollIntoView({block:'nearest',behavior:'instant'});
    }
  }
};
