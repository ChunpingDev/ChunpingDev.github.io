function oneTap() {
  let first = null,
    source = -1;
  return {
    begin(i) {
      source = i;
      first = null;
    },
    queue(i, kbd) {
      if (i === source || first !== null) return false;
      first = { i, kbd };
      return true;
    },
    take() {
      const pending = first;
      first = null;
      source = -1;
      return pending;
    },
  };
}
function tier(size) {
  return size >= 9 ? 3 : size >= 6 ? 2 : size >= 4 ? 1 : 0;
}
function payout(stars, unused, first) {
  return (10 + 5 * stars + 2 * unused) * (first ? 2 : 1);
}
if (typeof module !== 'undefined') module.exports = { oneTap, tier, payout };
